"""Routes catalogue enrichi — métadonnées + upload couvertures + filtres catégories."""
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Request
from sqlalchemy.orm import Session

from database import get_db
from models import User, AuditLog
from auth.security import get_current_user
from services.catalog import (
    CATEGORIES, LANGUAGES,
    save_cover_image, delete_cover_image,
    upsert_metadata, get_metadata, get_enriched_catalog,
    get_category_stats,
)
from services.blockchain import ajouter_livre, obtenir_livre, contrat

router = APIRouter(prefix="/catalog", tags=["Catalogue enrichi"])


# ─── Lecture publique ────────────────────────────────────────────────────────

@router.get("/categories")
def list_categories():
    """Liste des catégories prédéfinies."""
    return {"categories": CATEGORIES, "languages": LANGUAGES}


@router.get("/category-stats")
def category_stats(db: Session = Depends(get_db)):
    """Nombre de livres par catégorie."""
    return get_category_stats(db)


@router.get("/books")
def list_enriched_books(
    category: Optional[str] = None,
    language: Optional[str] = None,
    available_only: bool = False,
    db: Session = Depends(get_db),
):
    """Catalogue complet enrichi avec filtres optionnels."""
    books = get_enriched_catalog(db)
    if category:
        books = [b for b in books if b.get("category") == category]
    if language:
        books = [b for b in books if b.get("language") == language]
    if available_only:
        books = [b for b in books if b.get("isAvailable")]
    return books


@router.get("/books/{book_id}")
def get_book_detail(book_id: int, db: Session = Depends(get_db)):
    """Détails complets d'un livre (on-chain + off-chain)."""
    try:
        book = obtenir_livre(book_id)
    except Exception:
        raise HTTPException(404, "Livre introuvable")

    meta = get_metadata(db, book_id) or {}
    book.update({
        "description": meta.get("description", ""),
        "category":    meta.get("category", "Général"),
        "cover_path":  meta.get("cover_path", ""),
        "year":        meta.get("year"),
        "language":    meta.get("language", "Français"),
        "pages":       meta.get("pages"),
    })
    return book


# ─── Admin uniquement (owner) ────────────────────────────────────────────────

def require_admin(user: User = Depends(get_current_user)) -> User:
    """RBAC simple : à terme on aura is_admin en DB. Pour Phase 1, e-mail admin."""
    from os import getenv
    admin_emails = getenv("ADMIN_EMAILS", "").lower().split(",")
    if user.email.lower() not in [e.strip() for e in admin_emails if e.strip()]:
        raise HTTPException(403, "Accès réservé à l'administration")
    return user


@router.post("/books", status_code=201)
def admin_create_book(
    request: Request,
    title:       str = Form(...),
    author:      str = Form(...),
    isbn:        str = Form(...),
    description: str = Form(""),
    category:    str = Form("Général"),
    language:    str = Form("Français"),
    year:        Optional[int] = Form(None),
    pages:       Optional[int] = Form(None),
    cover:       Optional[UploadFile] = File(None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Création complète d'un livre : on-chain + métadonnées + upload image."""
    if category not in CATEGORIES:
        raise HTTPException(400, f"Catégorie invalide. Choix : {', '.join(CATEGORIES)}")

    # 1. Création on-chain
    try:
        receipt = ajouter_livre(title.strip(), author.strip(), isbn.strip())
    except Exception as e:
        raise HTTPException(500, f"Échec blockchain : {e}")

    # 2. Récupérer le nouvel ID (bookCount post-add)
    from services.blockchain import contrat
    new_id = int(contrat.functions.bookCount().call())

    # 3. Upload image (optionnel)
    cover_path = ""
    if cover and cover.filename:
        cover_path = save_cover_image(new_id, cover)

    # 4. Sauver les métadonnées off-chain
    upsert_metadata(
        db, new_id,
        description=description.strip(),
        category=category, language=language,
        year=year, pages=pages, cover_path=cover_path,
    )

    db.add(AuditLog(
        user_id=admin.id, action=f"admin_create_book:{new_id}",
        tx_hash=receipt.get("transactionHash"),
        ip_address=request.client.host,
    ))
    db.commit()

    return {
        "id": new_id, "title": title, "author": author,
        "category": category, "cover_path": cover_path,
        "tx_hash": receipt.get("transactionHash"),
    }


@router.put("/books/{book_id}/metadata")
def admin_update_metadata(
    book_id: int,
    request: Request,
    description: Optional[str]  = Form(None),
    category:    Optional[str]  = Form(None),
    language:    Optional[str]  = Form(None),
    year:        Optional[int]  = Form(None),
    pages:       Optional[int]  = Form(None),
    cover:       Optional[UploadFile] = File(None),
    admin: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    """Met à jour les métadonnées off-chain d'un livre (titre/auteur restent on-chain)."""
    if category and category not in CATEGORIES:
        raise HTTPException(400, f"Catégorie invalide. Choix : {', '.join(CATEGORIES)}")

    updates = {
        "description": description, "category": category,
        "language": language, "year": year, "pages": pages,
    }

    if cover and cover.filename:
        # Supprimer l'ancienne image
        old = get_metadata(db, book_id)
        if old and old.get("cover_path"):
            delete_cover_image(old["cover_path"])
        updates["cover_path"] = save_cover_image(book_id, cover)

    meta = upsert_metadata(db, book_id, **{k: v for k, v in updates.items() if v is not None})

    db.add(AuditLog(
        user_id=admin.id, action=f"admin_update_book:{book_id}",
        ip_address=request.client.host,
    ))
    db.commit()
    return meta.__dict__


# ─── Admin Web3 (authentification par adresse wallet = owner du contrat) ─────
# L'admin connecté via MetaMask n'a pas de JWT. On vérifie que le wallet
# envoyé dans le header est bien le propriétaire du smart contract.

def require_web3_owner(request: Request) -> str:
    """Vérifie que le header X-Wallet-Address correspond à l'owner du contrat."""
    wallet = request.headers.get("X-Wallet-Address", "").strip().lower()
    if not wallet:
        raise HTTPException(401, "Header X-Wallet-Address manquant")
    try:
        owner = contrat.functions.owner().call().lower()
    except Exception as e:
        raise HTTPException(500, f"Impossible de lire l'owner : {e}")
    if wallet != owner:
        raise HTTPException(403, "Seul le propriétaire du contrat peut effectuer cette action")
    return wallet


@router.put("/web3/books/{book_id}/metadata")
def web3_admin_update_metadata(
    book_id: int,
    request: Request,
    description: Optional[str]  = Form(None),
    category:    Optional[str]  = Form(None),
    language:    Optional[str]  = Form(None),
    year:        Optional[int]  = Form(None),
    pages:       Optional[int]  = Form(None),
    cover:       Optional[UploadFile] = File(None),
    db: Session = Depends(get_db),
):
    """Upload/édition de métadonnées par l'admin Web3 (authentifié via wallet owner)."""
    owner_addr = require_web3_owner(request)

    if category and category not in CATEGORIES:
        raise HTTPException(400, f"Catégorie invalide. Choix : {', '.join(CATEGORIES)}")

    # Vérifier que le livre existe on-chain
    try:
        from services.blockchain import obtenir_livre as _ob
        _ob(book_id)
    except Exception:
        raise HTTPException(404, "Livre introuvable on-chain")

    updates = {
        "description": description, "category": category,
        "language": language, "year": year, "pages": pages,
    }

    if cover and cover.filename:
        old = get_metadata(db, book_id)
        if old and old.get("cover_path"):
            delete_cover_image(old["cover_path"])
        updates["cover_path"] = save_cover_image(book_id, cover)

    meta = upsert_metadata(db, book_id, **{k: v for k, v in updates.items() if v is not None})

    db.add(AuditLog(
        user_id=None, action=f"web3_admin_update_book:{book_id}",
        detail=f"wallet={owner_addr}",
        ip_address=request.client.host,
    ))
    db.commit()
    return {
        "book_id":     meta.book_id,
        "description": meta.description,
        "category":    meta.category,
        "cover_path":  meta.cover_path,
        "year":        meta.year,
        "language":    meta.language,
        "pages":       meta.pages,
    }
