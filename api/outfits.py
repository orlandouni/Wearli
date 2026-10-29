from datetime import datetime
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import text

from auth import usuario_actual
from database import engine
from prendas import COLUMNAS, PrendaOut, a_prenda_out, limpiar

router = APIRouter(prefix="/outfits", tags=["outfits"])

Usuario = Annotated[dict, Depends(usuario_actual)]


class OutfitIn(BaseModel):
    nombre: str | None = None
    prenda_ids: list[UUID] = Field(min_length=1)
    climas: list[str] = []
    ocasiones: list[str] = []


class OutfitOut(BaseModel):
    id: UUID
    nombre: str | None
    climas: list[str]
    ocasiones: list[str]
    creado_en: datetime
    prendas: list[PrendaOut]


def cargar_outfits(conn, usuario_id, outfit_id: UUID | None = None) -> list[OutfitOut]:
    """Trae los outfits del usuario con sus prendas (dos consultas y se juntan en Python)."""
    filtro = "and id = :outfit_id" if outfit_id else ""
    outfits = conn.execute(
        text(
            "select id, nombre, climas, ocasiones, creado_en from outfits "
            f"where usuario_id = :usuario_id {filtro} order by creado_en desc"
        ),
        {"usuario_id": usuario_id, "outfit_id": outfit_id},
    ).mappings().all()

    columnas_prenda = ", ".join(f"p.{c.strip()}" for c in COLUMNAS.split(","))
    filas = conn.execute(
        text(
            f"select op.outfit_id, {columnas_prenda} from outfit_prendas op "
            "join prendas p on p.id = op.prenda_id "
            "join outfits o on o.id = op.outfit_id "
            "where o.usuario_id = :usuario_id"
        ),
        {"usuario_id": usuario_id},
    ).mappings().all()

    prendas_por_outfit: dict[UUID, list[PrendaOut]] = {}
    for fila in filas:
        datos = dict(fila)
        prendas_por_outfit.setdefault(datos.pop("outfit_id"), []).append(a_prenda_out(datos))

    return [OutfitOut(**o, prendas=prendas_por_outfit.get(o["id"], [])) for o in outfits]


@router.post("", response_model=OutfitOut, status_code=status.HTTP_201_CREATED)
def crear_outfit(datos: OutfitIn, usuario: Usuario):
    ids = list(set(datos.prenda_ids))
    with engine.begin() as conn:
        # Todas las prendas tienen que ser del usuario: si no, alguien podría meter prendas ajenas.
        propias = conn.execute(
            text("select count(*) from prendas where id = any(:ids) and usuario_id = :usuario_id"),
            {"ids": ids, "usuario_id": usuario["id"]},
        ).scalar_one()
        if propias != len(ids):
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Alguna prenda no existe o no es tuya")

        outfit_id = conn.execute(
            text(
                "insert into outfits (usuario_id, nombre, climas, ocasiones) "
                "values (:usuario_id, :nombre, :climas, :ocasiones) returning id"
            ),
            {
                "usuario_id": usuario["id"],
                "nombre": datos.nombre,
                "climas": limpiar(datos.climas),
                "ocasiones": limpiar(datos.ocasiones),
            },
        ).scalar_one()

        # Pasar una lista de diccionarios ejecuta el insert una vez por cada prenda.
        conn.execute(
            text("insert into outfit_prendas (outfit_id, prenda_id) values (:outfit_id, :prenda_id)"),
            [{"outfit_id": outfit_id, "prenda_id": p} for p in ids],
        )

        return cargar_outfits(conn, usuario["id"], outfit_id)[0]


@router.get("", response_model=list[OutfitOut])
def listar_outfits(usuario: Usuario):
    with engine.connect() as conn:
        return cargar_outfits(conn, usuario["id"])


@router.delete("/{outfit_id}", status_code=status.HTTP_204_NO_CONTENT)
def borrar_outfit(outfit_id: UUID, usuario: Usuario):
    # outfit_prendas se borra solo gracias a "on delete cascade" del schema.
    with engine.begin() as conn:
        borrado = conn.execute(
            text("delete from outfits where id = :id and usuario_id = :usuario_id returning id"),
            {"id": outfit_id, "usuario_id": usuario["id"]},
        ).scalar_one_or_none()
    if borrado is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Outfit no encontrado")