"""Schémas Pydantic — validation des entrées/sorties API."""
from pydantic import BaseModel, EmailStr, field_validator


class UserRegister(BaseModel):
    name: str
    email: EmailStr
    password: str

    @field_validator("name")
    @classmethod
    def name_non_empty(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 2:
            raise ValueError("Le nom doit contenir au moins 2 caractères")
        return v

    @field_validator("password")
    @classmethod
    def password_strong(cls, v: str) -> str:
        errs = []
        if len(v) < 8:                  errs.append("8 caractères minimum")
        if not any(c.isupper() for c in v): errs.append("une majuscule")
        if not any(c.islower() for c in v): errs.append("une minuscule")
        if not any(c in "@-_" for c in v):  errs.append("un caractère @ - _")
        if errs:
            raise ValueError("Mot de passe invalide : " + ", ".join(errs))
        return v


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class ForgotRequest(BaseModel):
    email: EmailStr


class ForgotVerify(BaseModel):
    email: EmailStr
    code: str

    @field_validator("code")
    @classmethod
    def code_format(cls, v: str) -> str:
        v = v.strip()
        if len(v) != 6 or not v.isdigit():
            raise ValueError("Le code doit contenir exactement 6 chiffres")
        return v


class ForgotReset(BaseModel):
    email:    EmailStr
    code:     str
    password: str

    @field_validator("password")
    @classmethod
    def password_strong(cls, v: str) -> str:
        errs = []
        if len(v) < 8:                       errs.append("8 caractères minimum")
        if not any(c.isupper() for c in v):  errs.append("une majuscule")
        if not any(c.islower() for c in v):  errs.append("une minuscule")
        if not any(c in "@-_" for c in v):   errs.append("un caractère @ - _")
        if errs:
            raise ValueError("Mot de passe invalide : " + ", ".join(errs))
        return v


class UserOut(BaseModel):
    id: str
    name: str
    email: str
    eth_address: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserOut
