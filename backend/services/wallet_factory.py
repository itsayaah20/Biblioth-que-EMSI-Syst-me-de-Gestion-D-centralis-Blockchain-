"""Génération d'adresses Ethereum déterministes par utilisateur (HD wallet)."""
import os
import hashlib
from eth_account import Account
from dotenv import load_dotenv

load_dotenv()

Account.enable_unaudited_hdwallet_features()

MASTER_SEED = os.getenv("WALLET_MASTER_SEED", "")
if not MASTER_SEED:
    raise RuntimeError("WALLET_MASTER_SEED manquant dans .env")


def derive_user_address(email: str) -> tuple[str, str]:
    """
    Dérive une adresse Ethereum unique et reproductible pour un e-mail.

    Retourne (address, private_key_hex).
    L'index est dérivé d'un hash SHA256(seed:email) pour garantir l'unicité
    sans avoir à stocker une table de correspondance.
    """
    h = hashlib.sha256(f"{MASTER_SEED}:{email.lower().strip()}".encode()).digest()
    index = int.from_bytes(h[:4], "big") % (2**31)
    path  = f"m/44'/60'/0'/0/{index}"

    account = Account.from_mnemonic(MASTER_SEED, account_path=path)
    return account.address, account.key.hex()
