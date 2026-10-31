from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from pydantic import BaseModel, EmailStr, Field
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

import almacenamiento
from auth import password_hash, usuario_actual
from database import engine
from prendas import guardar_foto

router = APIRouter(prefix="/perfil", tags=["perfil"])

Usuario = Annotated[dict, Depends(usuario_actual)]


class PerfilOut(BaseModel):
    id: UUID
    email: str
    nombre: str | None
    foto_url: str | None
    dias_olvidada: int
    creado_en: datetime


class DatosIn(BaseModel):
    nombre: str | None = None
    dias_olvidada: int = Field(ge=1, le=365)


class EmailIn(BaseModel):
    email: EmailStr
    password: str


class PasswordIn(BaseModel):
    actual: str
    nueva: str = Field(min_length=8)


class BorrarCuentaIn(BaseModel):
    password: str


def cargar_perfil(conn, usuario_id) -> PerfilOut:
    fila = conn.execute(
        text("select id, email, nombre, foto_path, dias_olvidada, creado_en from usuarios where id = :id"),
        {"id": usuario_id},
    ).mappings().one()
    datos = dict(fila)
    ruta = datos.pop("foto_path")
    return PerfilOut(**datos, foto_url=almacenamiento.url_publica(ruta) if ruta else None)


def comprobar_password(conn, usuario_id, password: str) -> None:
    """Para cambios delicados (email, contraseña, borrar cuenta) pedimos la contraseña otra vez."""
    guardado = conn.execute(
        text("select password_hash from usuarios where id = :id"), {"id": usuario_id}
    ).scalar_one()
    if not password_hash.verify(password, guardado):
        # 400 y no 401: el token sí es válido, lo que está mal es la contraseña escrita.
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "La contraseña no es correcta")


@router.get("", response_model=PerfilOut)
def ver_perfil(usuario: Usuario):
    with engine.connect() as conn:
        return cargar_perfil(conn, usuario["id"])


@router.put("", response_model=PerfilOut)
def editar_datos(datos: DatosIn, usuario: Usuario):
    with engine.begin() as conn:
        conn.execute(
            text("update usuarios set nombre = :nombre, dias_olvidada = :dias where id = :id"),
            {"id": usuario["id"], "nombre": (datos.nombre or "").strip() or None, "dias": datos.dias_olvidada},
        )
        return cargar_perfil(conn, usuario["id"])


@router.put("/email", response_model=PerfilOut)
def cambiar_email(datos: EmailIn, usuario: Usuario):
    try:
        with engine.begin() as conn:
            comprobar_password(conn, usuario["id"], datos.password)
            conn.execute(
                text("update usuarios set email = :email where id = :id"),
                {"id": usuario["id"], "email": datos.email.lower()},
            )
            return cargar_perfil(conn, usuario["id"])
    except IntegrityError:
        raise HTTPException(status.HTTP_409_CONFLICT, "Ese email ya está registrado")


@router.put("/password", status_code=status.HTTP_204_NO_CONTENT)
def cambiar_password(datos: PasswordIn, usuario: Usuario):
    with engine.begin() as conn:
        comprobar_password(conn, usuario["id"], datos.actual)
        conn.execute(
            text("update usuarios set password_hash = :hash where id = :id"),
            {"id": usuario["id"], "hash": password_hash.hash(datos.nueva)},
        )


@router.put("/foto", response_model=PerfilOut)
async def cambiar_foto(foto: Annotated[UploadFile, File()], usuario: Usuario):
    ruta_nueva = await guardar_foto(foto, usuario["id"])
    try:
        with engine.begin() as conn:
            ruta_vieja = conn.execute(
                text("select foto_path from usuarios where id = :id"), {"id": usuario["id"]}
            ).scalar_one()
            conn.execute(
                text("update usuarios set foto_path = :ruta where id = :id"),
                {"id": usuario["id"], "ruta": ruta_nueva},
            )
            perfil = cargar_perfil(conn, usuario["id"])
    except Exception:
        almacenamiento.borrar_archivo(ruta_nueva)
        raise
    if ruta_vieja:
        almacenamiento.borrar_archivo(ruta_vieja)
    return perfil


@router.delete("/foto", response_model=PerfilOut)
def quitar_foto(usuario: Usuario):
    with engine.begin() as conn:
        ruta = conn.execute(
            text("select foto_path from usuarios where id = :id"), {"id": usuario["id"]}
        ).scalar_one()
        conn.execute(text("update usuarios set foto_path = null where id = :id"), {"id": usuario["id"]})
        perfil = cargar_perfil(conn, usuario["id"])
    if ruta:
        almacenamiento.borrar_archivo(ruta)
    return perfil


# POST y no DELETE porque mandamos la contraseña en el cuerpo, y DELETE con cuerpo da problemas.
@router.post("/borrar", status_code=status.HTTP_204_NO_CONTENT)
def borrar_cuenta(datos: BorrarCuentaIn, usuario: Usuario):
    with engine.begin() as conn:
        comprobar_password(conn, usuario["id"], datos.password)
        # "on delete cascade" en el schema borra también sus prendas, outfits y usos.
        conn.execute(text("delete from usuarios where id = :id"), {"id": usuario["id"]})
    # Todas sus fotos (prendas y perfil) están en la carpeta con su id.
    almacenamiento.borrar_carpeta(str(usuario["id"]))