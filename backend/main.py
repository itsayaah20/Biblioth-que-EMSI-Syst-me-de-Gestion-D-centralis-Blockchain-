"""Point d'entrée FastAPI — Bibliothèque EMSI dApp Backend.

Architecture hybride Web2 ↔ Web3 :
- /auth/*      → Inscription/login utilisateurs Web2 + synchronisation blockchain
- /me/*        → Actions utilisateur (emprunt, retour, réservation) → onChain
- /books, /stats, /members → API admin lecture seule
"""
import os
from pathlib import Path
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import ORJSONResponse
from fastapi.staticfiles import StaticFiles
from dotenv import load_dotenv

from database import init_db
from routes.library      import router as library_router
from routes.auth         import router as auth_router
from routes.library_user import router as user_router
from routes.catalog      import router as catalog_router

load_dotenv()
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Initialise la base de données au démarrage."""
    init_db()
    yield


app = FastAPI(
    title="Bibliothèque EMSI — API",
    description=(
        "API REST hybride pour la gestion documentaire décentralisée.\n\n"
        "**Stack** : FastAPI · Web3.py · Ganache · Solidity · SQLite + JWT\n\n"
        "Le backend signe les transactions blockchain au nom des utilisateurs Web2 "
        "via les fonctions déléguées `*For()` du smart contract."
    ),
    version="2.0.0",
    default_response_class=ORJSONResponse,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        FRONTEND_URL,
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(user_router)
app.include_router(catalog_router)
app.include_router(library_router, tags=["Bibliothèque (admin)"])

# Servir les images de couvertures uploadées
UPLOAD_DIR = Path(__file__).parent / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_DIR)), name="uploads")


@app.get("/", tags=["Système"])
def health_check():
    """Statut du service + connexion Ganache + adresse du contrat."""
    from web3 import Web3
    ganache_url = os.getenv("GANACHE_URL", "http://127.0.0.1:7545")
    w3 = Web3(Web3.HTTPProvider(ganache_url))
    connected = w3.is_connected()
    return {
        "status":            "ok",
        "api_version":       "2.0.0",
        "ganache_url":       ganache_url,
        "ganache_connected": connected,
        "latest_block":      w3.eth.block_number if connected else None,
        "contract_address":  os.getenv("CONTRACT_ADDRESS", "non configurée"),
    }
