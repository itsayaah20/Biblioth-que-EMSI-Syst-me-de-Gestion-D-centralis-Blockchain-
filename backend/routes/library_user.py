"""Routes utilisateur Web2 — actions blockchain au nom de l'utilisateur.

Toutes les actions ici sont signées par la clé owner du backend mais
émettent l'adresse de l'utilisateur dans les events blockchain.
"""
from fastapi import APIRouter, Depends, HTTPException, Request
from sqlalchemy.orm import Session

from database import get_db
from models import User, AuditLog
from auth.security import get_current_user
from services.blockchain import (
    borrow_book_for, return_book_for,
    reserve_book_for, cancel_reservation_for,
    get_member_data, get_member_borrow_history,
    obtenir_tous_les_livres, ensure_member_registered,
)

router = APIRouter(prefix="/me", tags=["Espace utilisateur"])


@router.get("/profile")
def get_profile(user: User = Depends(get_current_user)):
    """Profil complet + données on-chain du membre."""
    try:
        member_data = get_member_data(user.eth_address)
    except Exception:
        member_data = None

    return {
        "id":          user.id,
        "name":        user.name,
        "email":       user.email,
        "eth_address": user.eth_address,
        "created_at":  user.created_at.isoformat() if user.created_at else None,
        "last_login":  user.last_login.isoformat() if user.last_login else None,
        "onchain":     member_data,
    }


@router.get("/history")
def get_history(user: User = Depends(get_current_user)):
    """Historique complet d'emprunts de l'utilisateur (depuis la blockchain)."""
    try:
        return get_member_borrow_history(user.eth_address)
    except Exception as e:
        raise HTTPException(500, f"Erreur de lecture blockchain : {e}")


@router.get("/books")
def get_books_with_status(user: User = Depends(get_current_user)):
    """Catalogue + statut emprunteur pour l'utilisateur courant."""
    books = obtenir_tous_les_livres()
    onchain = get_member_data(user.eth_address)
    return {
        "books": books,
        "member": onchain,
    }


@router.post("/borrow/{book_id}")
def user_borrow(book_id: int,
                request: Request,
                user: User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    """Emprunt → onChain via borrowBookFor()."""
    # Filet de sécurité : si le membre n'est pas (ou plus) inscrit on-chain,
    # on l'enregistre automatiquement avant l'emprunt
    ensure_member_registered(user.eth_address, user.name)

    try:
        receipt = borrow_book_for(user.eth_address, book_id)
    except Exception as e:
        msg = str(e)
        # Extraire la raison du revert si possible
        if "reason" in msg:
            try:
                import json
                # Le message peut contenir un dict Python avec 'reason'
                start = msg.find("{")
                if start != -1:
                    parsed = eval(msg[start:])  # OK car source = nous-mêmes
                    if isinstance(parsed, dict) and "reason" in parsed:
                        msg = parsed["reason"]
            except Exception:
                pass
        raise HTTPException(400, f"Emprunt refusé : {msg}")

    db.add(AuditLog(
        user_id=user.id, action=f"borrow:{book_id}",
        tx_hash=receipt.get("transactionHash"),
        ip_address=request.client.host,
    ))
    db.commit()
    return {"message": "Ouvrage emprunté avec succès", **receipt}


@router.post("/return/{book_id}")
def user_return(book_id: int,
                request: Request,
                user: User = Depends(get_current_user),
                db: Session = Depends(get_db)):
    """Retour → onChain via returnBookFor()."""
    ensure_member_registered(user.eth_address, user.name)
    try:
        receipt = return_book_for(user.eth_address, book_id)
    except Exception as e:
        msg = str(e)
        try:
            start = msg.find("{")
            if start != -1:
                parsed = eval(msg[start:])
                if isinstance(parsed, dict) and "reason" in parsed:
                    msg = parsed["reason"]
        except Exception:
            pass
        raise HTTPException(400, f"Retour refusé : {msg}")

    db.add(AuditLog(
        user_id=user.id, action=f"return:{book_id}",
        tx_hash=receipt.get("transactionHash"),
        ip_address=request.client.host,
    ))
    db.commit()
    return {"message": "Ouvrage retourné avec succès", **receipt}


@router.post("/reserve/{book_id}")
def user_reserve(book_id: int,
                 request: Request,
                 user: User = Depends(get_current_user),
                 db: Session = Depends(get_db)):
    """Réservation → onChain via reserveBookFor()."""
    try:
        receipt = reserve_book_for(user.eth_address, book_id)
    except Exception as e:
        raise HTTPException(400, f"Réservation refusée : {str(e)}")

    db.add(AuditLog(
        user_id=user.id, action=f"reserve:{book_id}",
        tx_hash=receipt.get("transactionHash"),
        ip_address=request.client.host,
    ))
    db.commit()
    return {"message": "Réservation enregistrée", **receipt}


@router.delete("/reserve/{book_id}")
def user_cancel_reservation(book_id: int,
                            request: Request,
                            user: User = Depends(get_current_user),
                            db: Session = Depends(get_db)):
    """Annulation de réservation → onChain via cancelReservationFor()."""
    try:
        receipt = cancel_reservation_for(user.eth_address, book_id)
    except Exception as e:
        raise HTTPException(400, f"Annulation refusée : {str(e)}")

    db.add(AuditLog(
        user_id=user.id, action=f"cancel_reservation:{book_id}",
        tx_hash=receipt.get("transactionHash"),
        ip_address=request.client.host,
    ))
    db.commit()
    return {"message": "Réservation annulée", **receipt}
