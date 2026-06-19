"""Modèles SQLAlchemy — User, OTPCode, AuditLog."""
from datetime import datetime
from sqlalchemy import Column, String, DateTime, Integer, Boolean
from database import Base


class User(Base):
    """Utilisateur Web2 — chaque compte est lié à une adresse Ethereum dérivée."""
    __tablename__ = "users"

    id            = Column(String, primary_key=True)
    name          = Column(String, nullable=False)
    email         = Column(String, unique=True, nullable=False, index=True)
    password_hash = Column(String, nullable=False)
    eth_address   = Column(String, unique=True, nullable=False, index=True)
    is_active     = Column(Boolean, default=True)
    created_at    = Column(DateTime, default=datetime.utcnow)
    last_login    = Column(DateTime, nullable=True)


class OTPCode(Base):
    """Codes OTP pour la réinitialisation de mot de passe."""
    __tablename__ = "otp_codes"

    id         = Column(Integer, primary_key=True, autoincrement=True)
    email      = Column(String, nullable=False, index=True)
    code_hash  = Column(String, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    attempts   = Column(Integer, default=0)
    used       = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    ip_address = Column(String, nullable=True)


class BookMetadata(Base):
    """Métadonnées enrichies d'un livre (off-chain, indexées par bookId blockchain)."""
    __tablename__ = "book_metadata"

    book_id     = Column(Integer, primary_key=True)   # = id on-chain
    description = Column(String, default="")
    category    = Column(String, default="Général", index=True)
    cover_path  = Column(String, default="")          # ex. "/uploads/covers/1.jpg"
    year        = Column(Integer, nullable=True)
    language    = Column(String, default="Français")
    pages       = Column(Integer, nullable=True)
    created_at  = Column(DateTime, default=datetime.utcnow)
    updated_at  = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class AuditLog(Base):
    """Journal d'audit — toutes les actions importantes (auth, blockchain)."""
    __tablename__ = "audit_logs"

    id         = Column(Integer, primary_key=True, autoincrement=True)
    user_id    = Column(String, nullable=True)
    action     = Column(String, nullable=False)
    tx_hash    = Column(String, nullable=True)
    detail     = Column(String, nullable=True)
    ip_address = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
