# Service blockchain — connexion Web3 et interactions avec le contrat
import json
import os
from pathlib import Path

from dotenv import load_dotenv
from web3 import Web3
from web3.exceptions import ContractLogicError

load_dotenv()

# ─── Connexion à Ganache ──────────────────────────────────────────────────────

GANACHE_URL      = os.getenv("GANACHE_URL", "http://127.0.0.1:7545")
CONTRACT_ADDRESS = os.getenv("CONTRACT_ADDRESS", "")
PRIVATE_KEY      = os.getenv("PRIVATE_KEY", "")

w3 = Web3(Web3.HTTPProvider(GANACHE_URL))

if not w3.is_connected():
    raise ConnectionError(f"Impossible de se connecter à Ganache : {GANACHE_URL}")

# ─── Chargement de l'ABI ──────────────────────────────────────────────────────

ABI_PATH = Path(__file__).parent.parent / "abi" / "LibrarySystem.json"

if not ABI_PATH.exists():
    raise FileNotFoundError(
        f"ABI introuvable : {ABI_PATH}\n"
        "Copiez build/contracts/LibrarySystem.json → backend/abi/LibrarySystem.json"
    )

with open(ABI_PATH) as f:
    artifact = json.load(f)
    abi = artifact["abi"]

# ─── Instance du contrat ──────────────────────────────────────────────────────

checksum_address   = Web3.to_checksum_address(CONTRACT_ADDRESS)
contrat            = w3.eth.contract(address=checksum_address, abi=abi)
compte_signataire  = w3.eth.account.from_key(PRIVATE_KEY)


# ─── Utilitaire : signer et envoyer une transaction ──────────────────────────

def signer_et_envoyer(tx_non_signee: dict) -> dict:
    tx_non_signee["nonce"]   = w3.eth.get_transaction_count(compte_signataire.address)
    tx_non_signee["chainId"] = w3.eth.chain_id
    tx_signee = w3.eth.account.sign_transaction(tx_non_signee, PRIVATE_KEY)
    hash_tx   = w3.eth.send_raw_transaction(tx_signee.raw_transaction)
    recu      = w3.eth.wait_for_transaction_receipt(hash_tx)
    return {"transactionHash": recu.transactionHash.hex(), "status": recu.status}


# ─── Sérialiseurs ─────────────────────────────────────────────────────────────

def _livre_vers_dict(livre) -> dict:
    return {
        "id":           int(livre[0]),
        "title":        livre[1],
        "author":       livre[2],
        "isbn":         livre[3],
        "isAvailable":  livre[4],
        "borrowedBy":   livre[5],
        "borrowedAt":   int(livre[6]),
    }


def _membre_vers_dict(membre) -> dict:
    return {
        "wallet":          membre[0],
        "name":            membre[1],
        "isRegistered":    membre[2],
        "borrowedBookId":  int(membre[3]),
        "hasBorrowedBook": membre[4],
    }


def _historique_vers_dict(h) -> dict:
    borrowed_at  = int(h[1])
    returned_at  = int(h[2])
    duration_days = None
    if returned_at > 0:
        duration_days = max(0, (returned_at - borrowed_at) // 86400)
    return {
        "borrower":    h[0],
        "borrowedAt":  borrowed_at,
        "returnedAt":  returned_at,
        "isReturned":  returned_at > 0,
        "durationDays": duration_days,
    }


# ─── Fonctions de lecture ─────────────────────────────────────────────────────

def obtenir_tous_les_livres() -> list:
    livres = contrat.functions.getAllBooks().call()
    return [_livre_vers_dict(l) for l in livres]


def obtenir_livres_disponibles() -> list:
    ids = contrat.functions.getAvailableBooks().call()
    return [_livre_vers_dict(contrat.functions.getBook(i).call()) for i in ids]


def obtenir_livre(book_id: int) -> dict:
    try:
        livre = contrat.functions.getBook(book_id).call()
        return _livre_vers_dict(livre)
    except ContractLogicError as e:
        raise ValueError(f"Livre introuvable (id={book_id}) : {e}")


def obtenir_membre(adresse: str) -> dict:
    checksum = Web3.to_checksum_address(adresse)
    membre   = contrat.functions.getMember(checksum).call()
    return _membre_vers_dict(membre)


def obtenir_historique_livre(book_id: int) -> list:
    try:
        historique = contrat.functions.getBookHistory(book_id).call()
        return [_historique_vers_dict(h) for h in historique]
    except ContractLogicError as e:
        raise ValueError(f"Historique introuvable (id={book_id}) : {e}")


def obtenir_tous_membres() -> list:
    """Récupère tous les membres via les events MemberRegistered."""
    event_filter = contrat.events.MemberRegistered.create_filter(
        from_block=0, to_block="latest"
    )
    events = event_filter.get_all_entries()

    seen    = set()
    membres = []
    for ev in events:
        addr = ev["args"]["wallet"]
        if addr in seen:
            continue
        seen.add(addr)
        try:
            m = contrat.functions.getMember(addr).call()
            if m[2]:  # isRegistered
                membres.append(_membre_vers_dict(m))
        except Exception:
            pass
    return membres


def obtenir_statistiques() -> dict:
    """Retourne les statistiques globales de la bibliothèque."""
    livres       = obtenir_tous_les_livres()
    total        = len(livres)
    disponibles  = sum(1 for l in livres if l["isAvailable"])
    empruntes    = total - disponibles
    nb_membres   = int(contrat.functions.memberCount().call())

    # Taux d'utilisation par livre
    details = []
    for l in livres:
        try:
            hist = contrat.functions.getBookHistory(l["id"]).call()
            details.append({
                "id":           l["id"],
                "title":        l["title"],
                "isAvailable":  l["isAvailable"],
                "totalBorrows": len(hist),
            })
        except Exception:
            details.append({
                "id": l["id"], "title": l["title"],
                "isAvailable": l["isAvailable"], "totalBorrows": 0,
            })

    return {
        "totalBooks":       total,
        "availableBooks":   disponibles,
        "borrowedBooks":    empruntes,
        "totalMembers":     nb_membres,
        "utilizationRate":  round(empruntes / total * 100, 1) if total else 0,
        "booksDetails":     details,
    }


# ─── Fonctions d'écriture ─────────────────────────────────────────────────────

def ajouter_livre(titre: str, auteur: str, isbn: str) -> dict:
    tx = contrat.functions.addBook(titre, auteur, isbn).build_transaction(
        {"from": compte_signataire.address}
    )
    return signer_et_envoyer(tx)


def inscrire_membre(adresse: str, nom: str) -> dict:
    # Note : msg.sender sera le compte signataire (owner).
    # En production, utiliser MetaMask côté client.
    tx = contrat.functions.registerMember(nom).build_transaction(
        {"from": compte_signataire.address}
    )
    return signer_et_envoyer(tx)


def emprunter_livre(book_id: int, adresse_membre: str) -> dict:
    tx = contrat.functions.borrowBook(book_id).build_transaction(
        {"from": compte_signataire.address}
    )
    return signer_et_envoyer(tx)


def retourner_livre(book_id: int, adresse_membre: str) -> dict:
    tx = contrat.functions.returnBook(book_id).build_transaction(
        {"from": compte_signataire.address}
    )
    return signer_et_envoyer(tx)


# ─── Fonctions déléguées (Web2 → on-chain au nom d'un utilisateur) ────────────

def register_member_for(user_address: str, name: str) -> dict:
    """Inscrit un utilisateur Web2 sur la blockchain (owner-only)."""
    addr = Web3.to_checksum_address(user_address)
    tx = contrat.functions.registerMemberFor(addr, name).build_transaction({
        "from": compte_signataire.address,
        "gas":  250_000,
    })
    return signer_et_envoyer(tx)


def borrow_book_for(user_address: str, book_id: int) -> dict:
    """Emprunte un ouvrage au nom d'un utilisateur Web2."""
    addr = Web3.to_checksum_address(user_address)
    tx = contrat.functions.borrowBookFor(addr, book_id).build_transaction({
        "from": compte_signataire.address,
        "gas":  300_000,
    })
    return signer_et_envoyer(tx)


def return_book_for(user_address: str, book_id: int) -> dict:
    """Retourne un ouvrage au nom d'un utilisateur Web2."""
    addr = Web3.to_checksum_address(user_address)
    tx = contrat.functions.returnBookFor(addr, book_id).build_transaction({
        "from": compte_signataire.address,
        "gas":  250_000,
    })
    return signer_et_envoyer(tx)


def reserve_book_for(user_address: str, book_id: int) -> dict:
    """Réserve un ouvrage au nom d'un utilisateur Web2."""
    addr = Web3.to_checksum_address(user_address)
    tx = contrat.functions.reserveBookFor(addr, book_id).build_transaction({
        "from": compte_signataire.address,
        "gas":  300_000,
    })
    return signer_et_envoyer(tx)


def cancel_reservation_for(user_address: str, book_id: int) -> dict:
    """Annule une réservation au nom d'un utilisateur Web2."""
    addr = Web3.to_checksum_address(user_address)
    tx = contrat.functions.cancelReservationFor(addr, book_id).build_transaction({
        "from": compte_signataire.address,
        "gas":  250_000,
    })
    return signer_et_envoyer(tx)


def get_member_borrow_history(user_address: str) -> list:
    """Retourne tous les emprunts d'un utilisateur en parcourant les historiques."""
    addr = Web3.to_checksum_address(user_address)
    livres = obtenir_tous_les_livres()
    history = []
    for b in livres:
        try:
            hist = contrat.functions.getBookHistory(b["id"]).call()
            for h in hist:
                if h[0].lower() == addr.lower():
                    borrowed = int(h[1])
                    returned = int(h[2])
                    history.append({
                        "bookId":     b["id"],
                        "bookTitle":  b["title"],
                        "bookAuthor": b["author"],
                        "borrowedAt": borrowed,
                        "returnedAt": returned,
                        "isReturned": returned > 0,
                    })
        except Exception:
            pass
    history.sort(key=lambda x: x["borrowedAt"], reverse=True)
    return history


def get_member_data(user_address: str) -> dict:
    """Retourne les données on-chain d'un membre."""
    addr = Web3.to_checksum_address(user_address)
    m = contrat.functions.getMember(addr).call()
    return _membre_vers_dict(m)


def ensure_member_registered(user_address: str, name: str) -> dict:
    """
    Garantit qu'un utilisateur est inscrit comme membre sur la blockchain.

    - Si déjà membre actif on-chain → retour immédiat (no-op)
    - Si non membre → appelle registerMemberFor automatiquement
    - Si membre désactivé (isRegistered == false) → le réactive via setMemberActive

    Utilisé lors du login pour synchroniser DB ↔ chaîne après un redéploiement.
    """
    addr = Web3.to_checksum_address(user_address)
    try:
        m = contrat.functions.getMember(addr).call()
        # m = (wallet, name, isRegistered, borrowedBookId, hasBorrowedBook)
        on_chain_name = m[1]
        is_registered = m[2]

        if is_registered:
            return {"status": "already_member", "name": on_chain_name}

        # Si nom non vide → déjà existant, juste désactivé
        if on_chain_name and on_chain_name.strip():
            # Réactiver via setMemberActive(true)
            tx = contrat.functions.setMemberActive(addr, True).build_transaction({
                "from": compte_signataire.address,
                "gas":  150_000,
            })
            receipt = signer_et_envoyer(tx)
            return {"status": "reactivated", "tx_hash": receipt.get("transactionHash")}

        # Sinon, inscription complète
        tx = contrat.functions.registerMemberFor(addr, name).build_transaction({
            "from": compte_signataire.address,
            "gas":  250_000,
        })
        receipt = signer_et_envoyer(tx)
        return {"status": "registered", "tx_hash": receipt.get("transactionHash")}

    except Exception as e:
        return {"status": "error", "error": str(e)}
