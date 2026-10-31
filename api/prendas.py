from datetime import datetime
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from pydantic import BaseModel
from sqlalchemy import text

import almacenamiento
import fondo
from auth import usuario_actual
from database import engine

router = APIRouter(prefix="/prendas", tags=["prendas"])

TIPOS_PERMITIDOS = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}
TAMANO_MAXIMO = 10 * 1024 * 1024  # 10 MB

Usuario = Annotated[dict, Depends(usuario_actual)]


class PrendaOut(BaseModel):
    id: UUID
    nombre: str | None
    foto_url: str
    categoria: str
    color: str | None
    climas: list[str]
    ocasiones: list[str]
    estilos: list[str]
    creado_en: datetime


def a_prenda_out(fila) -> PrendaOut:
    datos = dict(fila)
    datos["foto_url"] = almacenamiento.url_publica(datos.pop("foto_path"))
    return PrendaOut(**datos)


def limpiar(valores: list[str]) -> list[str]:
    """Pasa a minúsculas, quita espacios y repetidos. Acepta "frio,calor" o varios campos."""
    resultado = []
    for valor in valores:
        for parte in valor.split(","):
            parte = parte.strip().lower()
            if parte and parte not in resultado:
                resultado.append(parte)
    return resultado


async def guardar_foto(foto: UploadFile, usuario_id, sin_fondo: bool = False) -> str:
    """Revisa tipo y tamaño, guarda la foto (sin fondo si se pide) y devuelve su ruta."""
    extension = TIPOS_PERMITIDOS.get(foto.content_type)
    if extension is None:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "La foto debe ser JPG, PNG o WEBP")

    contenido = await foto.read()
    if len(contenido) > TAMANO_MAXIMO:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "La foto no puede pasar de 10 MB")

    return await guardar_contenido(contenido, extension, usuario_id, sin_fondo)


async def guardar_contenido(contenido: bytes, extension: str, usuario_id, sin_fondo: bool) -> str:
    if sin_fondo:
        try:
            # La IA tarda unos segundos. run_in_threadpool la corre en otro hilo
            # para que la API pueda seguir atendiendo otras peticiones mientras tanto.
            contenido = await run_in_threadpool(fondo.quitar_fondo, contenido)
        except Exception:
            raise HTTPException(
                status.HTTP_422_UNPROCESSABLE_CONTENT,
                "No se pudo quitar el fondo de esta foto. Prueba con otra o desmarca la opción.",
            )
        extension = "png"  # PNG guarda la transparencia; JPG no puede

    # Nombre aleatorio: así nadie puede adivinar la URL de la foto de otro usuario.
    ruta = f"{usuario_id}/{uuid4()}.{extension}"
    almacenamiento.guardar_archivo(ruta, contenido)
    return ruta


COLUMNAS = "id, nombre, foto_path, categoria, color, climas, ocasiones, estilos, creado_en"


@router.post("", response_model=PrendaOut, status_code=status.HTTP_201_CREATED)
async def crear_prenda(
    usuario: Usuario,
    foto: Annotated[UploadFile, File()],
    categoria: Annotated[str, Form()],
    nombre: Annotated[str | None, Form()] = None,
    color: Annotated[str | None, Form()] = None,
    climas: Annotated[list[str], Form()] = [],
    ocasiones: Annotated[list[str], Form()] = [],
    estilos: Annotated[list[str], Form()] = [],
    quitar_fondo: Annotated[bool, Form()] = False,
):
    ruta = await guardar_foto(foto, usuario["id"], quitar_fondo)

    try:
        with engine.begin() as conn:
            fila = conn.execute(
                text(
                    "insert into prendas (usuario_id, nombre, foto_path, categoria, color, climas, ocasiones, estilos) "
                    "values (:usuario_id, :nombre, :foto_path, :categoria, :color, :climas, :ocasiones, :estilos) "
                    f"returning {COLUMNAS}"
                ),
                {
                    "usuario_id": usuario["id"],
                    "nombre": nombre,
                    "foto_path": ruta,
                    "categoria": categoria.strip().lower(),
                    "color": color.strip().lower() if color else None,
                    "climas": limpiar(climas),
                    "ocasiones": limpiar(ocasiones),
                    "estilos": limpiar(estilos),
                },
            ).mappings().one()
    except Exception:
        # Si falla la base de datos, no dejamos la foto huérfana en disco.
        almacenamiento.borrar_archivo(ruta)
        raise

    return a_prenda_out(fila)


@router.get("", response_model=list[PrendaOut])
def listar_prendas(
    usuario: Usuario,
    categoria: str | None = None,
    clima: str | None = None,
    ocasion: str | None = None,
):
    # Los filtros son opcionales: "cast(:x as text) is null" ignora el que no venga.
    with engine.connect() as conn:
        filas = conn.execute(
            text(
                f"select {COLUMNAS} from prendas "
                "where usuario_id = :usuario_id "
                "and (cast(:categoria as text) is null or categoria = :categoria) "
                "and (cast(:clima as text) is null or :clima = any(climas)) "
                "and (cast(:ocasion as text) is null or :ocasion = any(ocasiones)) "
                "order by creado_en desc"
            ),
            {
                "usuario_id": usuario["id"],
                "categoria": categoria.lower() if categoria else None,
                "clima": clima.lower() if clima else None,
                "ocasion": ocasion.lower() if ocasion else None,
            },
        ).mappings().all()
    return [a_prenda_out(f) for f in filas]


@router.put("/{prenda_id}", response_model=PrendaOut)
async def editar_prenda(
    prenda_id: UUID,
    usuario: Usuario,
    categoria: Annotated[str, Form()],
    foto: Annotated[UploadFile | None, File()] = None,
    nombre: Annotated[str | None, Form()] = None,
    color: Annotated[str | None, Form()] = None,
    climas: Annotated[list[str], Form()] = [],
    ocasiones: Annotated[list[str], Form()] = [],
    estilos: Annotated[list[str], Form()] = [],
    quitar_fondo: Annotated[bool, Form()] = False,
):
    with engine.connect() as conn:
        ruta_vieja = conn.execute(
            text("select foto_path from prendas where id = :id and usuario_id = :usuario_id"),
            {"id": prenda_id, "usuario_id": usuario["id"]},
        ).scalar_one_or_none()
    if ruta_vieja is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Prenda no encontrada")

    # La foto es opcional: si no mandas una nueva, se queda la de antes.
    # (Un input de archivo vacío llega con filename "", por eso revisamos también eso.)
    # Si no hay foto nueva pero pides quitar el fondo, se lo quitamos a la foto que ya tenía.
    if foto and foto.filename:
        ruta_nueva = await guardar_foto(foto, usuario["id"], quitar_fondo)
    elif quitar_fondo:
        original = almacenamiento.leer_archivo(ruta_vieja)
        ruta_nueva = await guardar_contenido(original, "png", usuario["id"], sin_fondo=True)
    else:
        ruta_nueva = None

    try:
        with engine.begin() as conn:
            fila = conn.execute(
                text(
                    "update prendas set nombre = :nombre, foto_path = :foto_path, categoria = :categoria, "
                    "color = :color, climas = :climas, ocasiones = :ocasiones, estilos = :estilos "
                    f"where id = :id returning {COLUMNAS}"
                ),
                {
                    "id": prenda_id,
                    "nombre": nombre or None,
                    "foto_path": ruta_nueva or ruta_vieja,
                    "categoria": categoria.strip().lower(),
                    "color": color.strip().lower() if color else None,
                    "climas": limpiar(climas),
                    "ocasiones": limpiar(ocasiones),
                    "estilos": limpiar(estilos),
                },
            ).mappings().one()
    except Exception:
        if ruta_nueva:
            almacenamiento.borrar_archivo(ruta_nueva)
        raise

    # Solo cuando la base de datos ya guardó el cambio borramos la foto vieja.
    if ruta_nueva:
        almacenamiento.borrar_archivo(ruta_vieja)
    return a_prenda_out(fila)


@router.delete("/{prenda_id}", status_code=status.HTTP_204_NO_CONTENT)
def borrar_prenda(prenda_id: UUID, usuario: Usuario):
    with engine.begin() as conn:
        ruta = conn.execute(
            text("delete from prendas where id = :id and usuario_id = :usuario_id returning foto_path"),
            {"id": prenda_id, "usuario_id": usuario["id"]},
        ).scalar_one_or_none()
        # Los outfits que se quedaron sin ninguna prenda ya no sirven: los borramos también.
        conn.execute(
            text(
                "delete from outfits o where o.usuario_id = :usuario_id "
                "and not exists (select 1 from outfit_prendas op where op.outfit_id = o.id)"
            ),
            {"usuario_id": usuario["id"]},
        )

    # Si no es tuya o no existe, respondemos 404 igual: no revelamos prendas ajenas.
    if ruta is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Prenda no encontrada")
    almacenamiento.borrar_archivo(ruta)