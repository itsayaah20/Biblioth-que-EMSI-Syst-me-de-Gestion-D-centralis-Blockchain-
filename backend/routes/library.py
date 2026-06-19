# Routes REST — Gestion de la bibliothèque
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, field_validator

from services import blockchain

router = APIRouter()


# ─── Modèles Pydantic ─────────────────────────────────────────────────────────

class BookCreate(BaseModel):
    title:  str
    author: str
    isbn:   str

    @field_validator("title", "author", "isbn")
    @classmethod
    def champ_non_vide(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Ce champ ne peut pas être vide")
        return v.strip()


class MemberCreate(BaseModel):
    address: str
    name:    str

    @field_validator("name")
    @classmethod
    def nom_non_vide(cls, v: str) -> str:
        if not v or not v.strip():
            raise ValueError("Le nom ne peut pas être vide")
        return v.strip()

    @field_validator("address")
    @classmethod
    def adresse_valide(cls, v: str) -> str:
        if not v.startswith("0x") or len(v) != 42:
            raise ValueError("Adresse Ethereum invalide")
        return v


class BorrowRequest(BaseModel):
    book_id:        int
    member_address: str

    @field_validator("book_id")
    @classmethod
    def id_positif(cls, v: int) -> int:
        if v <= 0:
            raise ValueError("L'identifiant du livre doit être positif")
        return v


class ReturnRequest(BaseModel):
    book_id:        int
    member_address: str

    @field_validator("book_id")
    @classmethod
    def id_positif(cls, v: int) -> int:
        if v <= 0:
            raise ValueError("L'identifiant du livre doit être positif")
        return v


# ─── Stats ────────────────────────────────────────────────────────────────────

@router.get("/stats", summary="Statistiques globales de la bibliothèque")
def get_stats():
    try:
        return blockchain.obtenir_statistiques()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ─── Endpoints Livres ─────────────────────────────────────────────────────────

@router.get("/books", summary="Obtenir tous les livres")
def get_all_books():
    try:
        return blockchain.obtenir_tous_les_livres()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/books/available", summary="Obtenir les livres disponibles")
def get_available_books():
    try:
        return blockchain.obtenir_livres_disponibles()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/books/{book_id}", summary="Obtenir un livre par ID")
def get_book(book_id: int):
    try:
        return blockchain.obtenir_livre(book_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/books/{book_id}/history", summary="Historique d'emprunt d'un livre")
def get_book_history(book_id: int):
    try:
        return blockchain.obtenir_historique_livre(book_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/books", summary="Ajouter un livre (owner uniquement)")
def add_book(body: BookCreate):
    try:
        result = blockchain.ajouter_livre(body.title, body.author, body.isbn)
        return {"message": "Livre ajouté avec succès", **result}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# ─── Endpoints Membres ────────────────────────────────────────────────────────

@router.get("/members", summary="Liste de tous les membres inscrits")
def get_all_members():
    try:
        return blockchain.obtenir_tous_membres()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/members/{address}", summary="Obtenir un membre par adresse wallet")
def get_member(address: str):
    try:
        return blockchain.obtenir_membre(address)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/members", summary="Inscrire un nouveau membre")
def register_member(body: MemberCreate):
    try:
        result = blockchain.inscrire_membre(body.address, body.name)
        return {"message": "Membre inscrit avec succès", **result}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


# ─── Endpoints Emprunt / Retour ───────────────────────────────────────────────

@router.post("/borrow", summary="Emprunter un livre")
def borrow_book(body: BorrowRequest):
    try:
        result = blockchain.emprunter_livre(body.book_id, body.member_address)
        return {"message": "Livre emprunté avec succès", **result}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/return", summary="Retourner un livre")
def return_book(body: ReturnRequest):
    try:
        result = blockchain.retourner_livre(body.book_id, body.member_address)
        return {"message": "Livre retourné avec succès", **result}
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))
