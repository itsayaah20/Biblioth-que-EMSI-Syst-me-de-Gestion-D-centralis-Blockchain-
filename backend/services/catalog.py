"""Service de gestion du catalogue enrichi (métadonnées off-chain + blockchain)."""
from pathlib import Path
from typing import Optional
import shutil
import uuid

from sqlalchemy.orm import Session
from fastapi import UploadFile, HTTPException

from models import BookMetadata
from services.blockchain import obtenir_tous_les_livres, ajouter_livre

# ─── Constantes ───────────────────────────────────────────────────────────────

CATEGORIES = [
    "Roman", "Science", "Histoire", "Programmation",
    "Intelligence Artificielle", "Blockchain", "Cybersécurité",
    "Développement Web", "Mathématiques", "Philosophie", "Général",
]

LANGUAGES = ["Français", "Anglais", "Arabe", "Espagnol", "Allemand"]

UPLOAD_DIR = Path(__file__).parent.parent / "uploads" / "covers"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/jpg"}
MAX_IMAGE_SIZE_MB   = 5


# ─── Gestion des images ──────────────────────────────────────────────────────

def save_cover_image(book_id: int, file: UploadFile) -> str:
    """Sauvegarde une image de couverture localement. Retourne le chemin relatif."""
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(400, f"Type non supporté. Acceptés : {', '.join(ALLOWED_IMAGE_TYPES)}")

    # Vérifier taille
    file.file.seek(0, 2)  # fin
    size = file.file.tell()
    file.file.seek(0)
    if size > MAX_IMAGE_SIZE_MB * 1024 * 1024:
        raise HTTPException(400, f"Image trop volumineuse (max {MAX_IMAGE_SIZE_MB} Mo)")

    # Extension à partir du content-type
    ext_map = {
        "image/jpeg": "jpg", "image/jpg": "jpg",
        "image/png":  "png", "image/webp": "webp",
    }
    ext = ext_map[file.content_type]
    filename = f"book_{book_id}_{uuid.uuid4().hex[:8]}.{ext}"
    dest = UPLOAD_DIR / filename

    with dest.open("wb") as out:
        shutil.copyfileobj(file.file, out)

    return f"/uploads/covers/{filename}"


def delete_cover_image(cover_path: str) -> None:
    """Supprime un fichier de couverture s'il existe."""
    if not cover_path:
        return
    filename = Path(cover_path).name
    fp = UPLOAD_DIR / filename
    if fp.exists():
        try:
            fp.unlink()
        except OSError:
            pass


# ─── Gestion des métadonnées ─────────────────────────────────────────────────

def upsert_metadata(db: Session, book_id: int, **fields) -> BookMetadata:
    """Crée ou met à jour les métadonnées d'un livre."""
    meta = db.query(BookMetadata).filter(BookMetadata.book_id == book_id).first()
    if not meta:
        meta = BookMetadata(book_id=book_id)
        db.add(meta)
    for k, v in fields.items():
        if v is not None and hasattr(meta, k):
            setattr(meta, k, v)
    db.commit()
    db.refresh(meta)
    return meta


def get_metadata(db: Session, book_id: int) -> Optional[dict]:
    """Récupère les métadonnées d'un livre sous forme de dict."""
    meta = db.query(BookMetadata).filter(BookMetadata.book_id == book_id).first()
    if not meta:
        return None
    return _meta_to_dict(meta)


def get_all_metadata(db: Session) -> dict[int, dict]:
    """Retourne {book_id: metadata} pour tous les livres ayant des méta."""
    rows = db.query(BookMetadata).all()
    return {m.book_id: _meta_to_dict(m) for m in rows}


def _meta_to_dict(m: BookMetadata) -> dict:
    return {
        "book_id":     m.book_id,
        "description": m.description or "",
        "category":    m.category or "Général",
        "cover_path":  m.cover_path or "",
        "year":        m.year,
        "language":    m.language or "Français",
        "pages":       m.pages,
    }


def get_enriched_catalog(db: Session) -> list:
    """Catalogue blockchain + métadonnées off-chain fusionnées."""
    books = obtenir_tous_les_livres()
    metas = get_all_metadata(db)
    for b in books:
        meta = metas.get(b["id"], {})
        b.update({
            "description": meta.get("description", ""),
            "category":    meta.get("category", "Général"),
            "cover_path":  meta.get("cover_path", ""),
            "year":        meta.get("year"),
            "language":    meta.get("language", "Français"),
            "pages":       meta.get("pages"),
        })
    return books


# ─── Stats catégories ────────────────────────────────────────────────────────

def get_category_stats(db: Session) -> list:
    """Retourne le nombre de livres par catégorie."""
    catalog = get_enriched_catalog(db)
    counts = {}
    for b in catalog:
        cat = b.get("category", "Général")
        counts[cat] = counts.get(cat, 0) + 1
    return [{"category": k, "count": v} for k, v in sorted(counts.items())]
