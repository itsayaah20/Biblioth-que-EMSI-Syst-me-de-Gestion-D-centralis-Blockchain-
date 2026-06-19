"""Routes d'authentification utilisateur Web2.

Synchronisation Web2 → Web3 : chaque inscription déclenche registerMemberFor()
sur le smart contract, rendant l'utilisateur visible côté admin.
"""
import uuid
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from database import get_db
from models import User, AuditLog
from schemas import (
    UserRegister, UserLogin, ForgotRequest, ForgotVerify, ForgotReset,
    UserOut, LoginResponse,
)
from auth.security import hash_password, verify_password, create_access_token, get_current_user
from services.wallet_factory import derive_user_address
from services.blockchain import register_member_for, ensure_member_registered
from services.otp import request_otp, verify_otp, consume_otp

router = APIRouter(prefix="/auth", tags=["Authentification"])


@router.post("/register", response_model=UserOut, status_code=201)
def register(body: UserRegister, request: Request, db: Session = Depends(get_db)):
    """Inscription Web2 + auto-inscription on-chain."""
    email_norm = body.email.lower().strip()

    if db.query(User).filter(User.email == email_norm).first():
        raise HTTPException(409, "Un compte existe déjà avec cette adresse e-mail")

    # 1. Dériver l'adresse Ethereum déterministe
    eth_address, _ = derive_user_address(email_norm)

    # 2. Inscrire le membre sur la blockchain AVANT la DB (rollback safe)
    try:
        receipt = register_member_for(eth_address, body.name)
    except Exception as e:
        msg = str(e)
        # Si déjà membre on-chain (cas d'un re-register après suppression DB)
        if "Deja membre" in msg or "already" in msg.lower():
            pass  # on continue, l'utilisateur existe déjà côté chaîne
        else:
            raise HTTPException(500, f"Échec d'inscription blockchain : {msg}")

    # 3. Créer en DB
    user = User(
        id            = str(uuid.uuid4()),
        name          = body.name,
        email         = email_norm,
        password_hash = hash_password(body.password),
        eth_address   = eth_address,
    )
    db.add(user)
    db.add(AuditLog(
        user_id=user.id, action="register",
        tx_hash=receipt.get("transactionHash") if isinstance(receipt, dict) else None,
        ip_address=request.client.host,
    ))
    db.commit()
    db.refresh(user)

    return UserOut(id=user.id, name=user.name, email=user.email, eth_address=user.eth_address)


@router.post("/login", response_model=LoginResponse)
def login(body: UserLogin, request: Request, db: Session = Depends(get_db)):
    """Connexion par e-mail + mot de passe."""
    email_norm = body.email.lower().strip()
    user = db.query(User).filter(User.email == email_norm).first()
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(401, "Identifiants incorrects")
    if not user.is_active:
        raise HTTPException(403, "Compte désactivé")

    user.last_login = datetime.utcnow()
    db.add(AuditLog(user_id=user.id, action="login", ip_address=request.client.host))

    # Synchronisation blockchain : si le contrat a été redéployé ou que le
    # membre a été désactivé, on le ré-inscrit automatiquement.
    sync_result = ensure_member_registered(user.eth_address, user.name)
    if sync_result.get("status") in ("registered", "reactivated"):
        db.add(AuditLog(
            user_id=user.id,
            action=f"blockchain_sync:{sync_result['status']}",
            tx_hash=sync_result.get("tx_hash"),
            ip_address=request.client.host,
        ))
    db.commit()

    token = create_access_token({"sub": user.id, "email": user.email})
    return LoginResponse(
        access_token=token,
        user=UserOut(id=user.id, name=user.name, email=user.email, eth_address=user.eth_address),
    )


@router.post("/sync-all")
def sync_all_members(request: Request, db: Session = Depends(get_db)):
    """
    Synchronise tous les utilisateurs DB qui ne sont pas (ou plus) inscrits sur la blockchain.
    Utile après un redéploiement du smart contract.
    Réservé à un admin (header X-Wallet-Address vérifié == owner).
    """
    from services.blockchain import contrat
    wallet = request.headers.get("X-Wallet-Address", "").strip().lower()
    if not wallet:
        raise HTTPException(401, "Header X-Wallet-Address manquant")
    try:
        owner = contrat.functions.owner().call().lower()
    except Exception as e:
        raise HTTPException(500, f"Impossible de lire l'owner : {e}")
    if wallet != owner:
        raise HTTPException(403, "Réservé à l'owner du contrat")

    users = db.query(User).filter(User.is_active == True).all()
    results = []
    for u in users:
        r = ensure_member_registered(u.eth_address, u.name)
        results.append({
            "email":       u.email,
            "eth_address": u.eth_address,
            "status":      r.get("status"),
            "tx_hash":     r.get("tx_hash"),
        })
    return {"synced": len([r for r in results if r["status"] in ("registered", "reactivated")]),
            "already": len([r for r in results if r["status"] == "already_member"]),
            "details": results}


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(get_current_user)):
    """Retourne l'utilisateur connecté (vérifie le token JWT)."""
    return UserOut(id=user.id, name=user.name, email=user.email, eth_address=user.eth_address)


# ─── Mot de passe oublié — flux 3 étapes ──────────────────────────────────────

@router.post("/forgot/request")
def forgot_request(body: ForgotRequest, request: Request, db: Session = Depends(get_db)):
    """Étape 1 — Génère un code OTP et l'envoie par e-mail (démo : retourné)."""
    try:
        result = request_otp(db, body.email, request.client.host)
        return {
            "message":   "Si un compte existe avec cette adresse, un code à six chiffres vous a été envoyé.",
            "demo_code": result.get("demo_code"),  # null en production
        }
    except ValueError as e:
        raise HTTPException(429, str(e))


@router.post("/forgot/verify")
def forgot_verify(body: ForgotVerify, db: Session = Depends(get_db)):
    """Étape 2 — Vérifie que le code est correct (sans le consommer)."""
    try:
        verify_otp(db, body.email, body.code)
        return {"valid": True}
    except ValueError as e:
        raise HTTPException(400, str(e))


@router.post("/forgot/reset")
def forgot_reset(body: ForgotReset, request: Request, db: Session = Depends(get_db)):
    """Étape 3 — Consomme le code et change le mot de passe."""
    try:
        consume_otp(db, body.email, body.code)
    except ValueError as e:
        raise HTTPException(400, str(e))

    user = db.query(User).filter(User.email == body.email.lower().strip()).first()
    if not user:
        raise HTTPException(404, "Compte introuvable")

    user.password_hash = hash_password(body.password)
    db.add(AuditLog(user_id=user.id, action="password_reset", ip_address=request.client.host))
    db.commit()
    return {"message": "Mot de passe réinitialisé avec succès"}
