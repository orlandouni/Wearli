from datetime import datetime, timedelta, timezone
from typing import Annotated
from uuid import UUID

import jwt
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from pwdlib import PasswordHash
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from config import settings
from database import engine

router = APIRouter(prefix="/auth", tags=["auth"])

# Argon2: algoritmo recomendado hoy para guardar contraseñas.
password_hash = PasswordHash.recommended()

# Le dice a FastAPI que el token llega en la cabecera "Authorization: Bearer ..."
# y que se consigue en /auth/login (así funciona el botón "Authorize" de /docs).
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


class RegistroIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8)
    nombre: str | None = None


class UsuarioOut(BaseModel):
    id: UUID
    email: str
    nombre: str | None


class TokenOut(BaseModel):
    access_token: str
    token_type: str = "bearer"


def crear_token(usuario_id: str) -> str:
    expira = datetime.now(timezone.utc) + timedelta(minutes=settings.jwt_expira_minutos)
    datos = {"sub": usuario_id, "exp": expira}
    return jwt.encode(datos, settings.jwt_secret, algorithm="HS256")


def usuario_actual(token: Annotated[str, Depends(oauth2_scheme)]) -> dict:
    """Dependencia: devuelve el usuario del token o responde 401."""
    error = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Token inválido o caducado",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        datos = jwt.decode(token, settings.jwt_secret, algorithms=["HS256"])
    except jwt.InvalidTokenError:
        raise error

    with engine.connect() as conn:
        fila = conn.execute(
            text("select id, email, nombre from usuarios where id = :id"),
            {"id": datos["sub"]},
        ).mappings().first()

    if fila is None:
        raise error
    return dict(fila)


@router.post("/registro", response_model=UsuarioOut, status_code=status.HTTP_201_CREATED)
def registro(datos: RegistroIn):
    try:
        # engine.begin() abre una transacción y hace commit al salir del bloque.
        with engine.begin() as conn:
            fila = conn.execute(
                text(
                    "insert into usuarios (email, password_hash, nombre) "
                    "values (:email, :hash, :nombre) "
                    "returning id, email, nombre"
                ),
                {
                    "email": datos.email.lower(),
                    "hash": password_hash.hash(datos.password),
                    "nombre": datos.nombre,
                },
            ).mappings().one()
    except IntegrityError:
        # La columna email es unique: si ya existe, Postgres rechaza el insert.
        raise HTTPException(status.HTTP_409_CONFLICT, "Ese email ya está registrado")
    return dict(fila)


@router.post("/login", response_model=TokenOut)
def login(form: Annotated[OAuth2PasswordRequestForm, Depends()]):
    # OAuth2 llama "username" al campo; nosotros metemos ahí el email.
    with engine.connect() as conn:
        fila = conn.execute(
            text("select id, password_hash from usuarios where email = :email"),
            {"email": form.username.lower()},
        ).mappings().first()

    if fila is None or not password_hash.verify(form.password, fila["password_hash"]):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Email o contraseña incorrectos")

    return TokenOut(access_token=crear_token(str(fila["id"])))


@router.get("/yo", response_model=UsuarioOut)
def yo(usuario: Annotated[dict, Depends(usuario_actual)]):
    return usuario