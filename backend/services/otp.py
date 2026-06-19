"""Service OTP — génération, vérification, expiration, anti-bruteforce.

Mode actuel : démo (le code est retourné par l'API au lieu d'être envoyé par e-mail).
Pour activer SMTP/SendGrid, voir services/mailer.py et décommenter l'appel.
"""
import secrets
import hashlib
from datetime import datetime, timedelta
from sqlalchemy.orm import Session

from models import OTPCode, User

OTP_TTL_MIN     = 15
OTP_MAX_TRIES   = 5
RATE_LIMIT_HOUR = 3


def _hash_code(code: str) -> str:
    return hashlib.sha256(code.encode()).hexdigest()


def request_otp(db: Session, email: str, ip: str | None) -> dict:
    """
    Génère un nouveau code OTP pour un utilisateur.

    Retourne {"sent": True} en production, {"sent": True, "demo_code": "123456"}
    en mode démo (le frontend l'affiche dans la bannière dorée).
    """
    email_norm = email.lower().strip()
    user = db.query(User).filter(User.email == email_norm).first()

    # Anti-énumération : on répond pareil si le compte n'existe pas
    if not user:
        return {"sent": True}

    # Rate limit : 3 demandes par heure max
    one_hour_ago = datetime.utcnow() - timedelta(hours=1)
    recent = db.query(OTPCode).filter(
        OTPCode.email == email_norm,
        OTPCode.created_at >= one_hour_ago,
    ).count()
    if recent >= RATE_LIMIT_HOUR:
        raise ValueError("Trop de demandes. Veuillez patienter une heure avant de réessayer.")

    # Invalider les anciens codes actifs
    db.query(OTPCode).filter(
        OTPCode.email == email_norm, OTPCode.used == False
    ).update({"used": True})

    # Générer un nouveau code à 6 chiffres
    code = f"{secrets.randbelow(900_000) + 100_000}"

    entry = OTPCode(
        email      = email_norm,
        code_hash  = _hash_code(code),
        expires_at = datetime.utcnow() + timedelta(minutes=OTP_TTL_MIN),
        ip_address = ip,
    )
    db.add(entry)
    db.commit()

    # TODO production : send_otp_email(user.email, user.name, code)
    # Pour l'instant on retourne le code (démo)
    print(f"[OTP démo] {email_norm} → {code}")
    return {"sent": True, "demo_code": code}


def verify_otp(db: Session, email: str, code: str) -> bool:
    """Vérifie qu'un code est valide (sans le consommer)."""
    email_norm = email.lower().strip()
    otp = db.query(OTPCode).filter(
        OTPCode.email == email_norm,
        OTPCode.used == False,
    ).order_by(OTPCode.created_at.desc()).first()

    if not otp:
        raise ValueError("Aucune demande de réinitialisation en cours")
    if datetime.utcnow() > otp.expires_at:
        otp.used = True
        db.commit()
        raise ValueError("Le code a expiré (validité 15 minutes)")
    if otp.attempts >= OTP_MAX_TRIES:
        otp.used = True
        db.commit()
        raise ValueError("Trop de tentatives — recommencez la procédure")

    otp.attempts += 1
    db.commit()

    if otp.code_hash != _hash_code(code.strip()):
        raise ValueError("Code incorrect")

    return True


def consume_otp(db: Session, email: str, code: str) -> None:
    """Vérifie et marque le code comme utilisé (consommation atomique)."""
    verify_otp(db, email, code)
    email_norm = email.lower().strip()
    otp = db.query(OTPCode).filter(
        OTPCode.email == email_norm, OTPCode.used == False
    ).order_by(OTPCode.created_at.desc()).first()
    if otp:
        otp.used = True
        db.commit()
