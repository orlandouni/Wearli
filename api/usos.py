from datetime import date, timedelta
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import text

from auth import usuario_actual
from database import engine

router = APIRouter(tags=["diario"])

Usuario = Annotated[dict, Depends(usuario_actual)]


class UsoIn(BaseModel):
    fecha: date | None = None  # si no viene, hoy
    outfit_id: UUID | None = None
    prenda_ids: list[UUID] = []
    nota: str | None = None
    valoracion: int | None = Field(default=None, ge=1, le=5)


class UsoOut(BaseModel):
    id: UUID
    fecha: date
    outfit_id: UUID | None
    nota: str | None
    valoracion: int | None


class Dia(BaseModel):
    fecha: date
    veces: int


class Historial(BaseModel):
    total: int
    ultima_vez: date | None
    dias: list[Dia]  # días con uso en el último año, para el calendario
    recientes: list[UsoOut]


@router.post("/usos", response_model=UsoOut, status_code=status.HTTP_201_CREATED)
def registrar_uso(datos: UsoIn, usuario: Usuario):
    """Apunta que te pusiste un outfit y/o unas prendas en una fecha."""
    if datos.outfit_id is None and not datos.prenda_ids:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Indica un outfit o al menos una prenda")

    with engine.begin() as conn:
        prenda_ids = set(datos.prenda_ids)

        if datos.outfit_id:
            del_outfit = conn.execute(
                text(
                    "select op.prenda_id from outfits o "
                    "left join outfit_prendas op on op.outfit_id = o.id "
                    "where o.id = :outfit_id and o.usuario_id = :usuario_id"
                ),
                {"outfit_id": datos.outfit_id, "usuario_id": usuario["id"]},
            ).scalars().all()
            if not del_outfit:
                raise HTTPException(status.HTTP_404_NOT_FOUND, "Outfit no encontrado")
            # Las prendas del outfit también cuentan como usadas ese día.
            prenda_ids |= {p for p in del_outfit if p is not None}

        if prenda_ids:
            propias = conn.execute(
                text("select count(*) from prendas where id = any(:ids) and usuario_id = :usuario_id"),
                {"ids": list(prenda_ids), "usuario_id": usuario["id"]},
            ).scalar_one()
            if propias != len(prenda_ids):
                raise HTTPException(status.HTTP_400_BAD_REQUEST, "Alguna prenda no existe o no es tuya")

        uso = conn.execute(
            text(
                "insert into usos (usuario_id, fecha, outfit_id, nota, valoracion) "
                "values (:usuario_id, :fecha, :outfit_id, :nota, :valoracion) "
                "returning id, fecha, outfit_id, nota, valoracion"
            ),
            {
                "usuario_id": usuario["id"],
                "fecha": datos.fecha or date.today(),
                "outfit_id": datos.outfit_id,
                "nota": datos.nota,
                "valoracion": datos.valoracion,
            },
        ).mappings().one()

        if prenda_ids:
            conn.execute(
                text("insert into uso_prendas (uso_id, prenda_id) values (:uso_id, :prenda_id)"),
                [{"uso_id": uso["id"], "prenda_id": p} for p in prenda_ids],
            )

    return UsoOut(**uso)


@router.delete("/usos/{uso_id}", status_code=status.HTTP_204_NO_CONTENT)
def borrar_uso(uso_id: UUID, usuario: Usuario):
    with engine.begin() as conn:
        borrado = conn.execute(
            text("delete from usos where id = :id and usuario_id = :usuario_id returning id"),
            {"id": uso_id, "usuario_id": usuario["id"]},
        ).scalar_one_or_none()
    if borrado is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Registro no encontrado")


def construir_historial(conn, condicion: str, parametros: dict) -> Historial:
    """condicion es el filtro SQL sobre la tabla usos (alias u) que elige qué usos cuentan."""
    base = f"from usos u where u.usuario_id = :usuario_id and {condicion}"

    total, ultima_vez = conn.execute(text(f"select count(*), max(u.fecha) {base}"), parametros).one()

    hace_un_ano = date.today() - timedelta(days=365)
    dias = conn.execute(
        text(f"select u.fecha, count(*) as veces {base} and u.fecha > :desde group by u.fecha order by u.fecha"),
        {**parametros, "desde": hace_un_ano},
    ).mappings().all()

    recientes = conn.execute(
        text(f"select u.id, u.fecha, u.outfit_id, u.nota, u.valoracion {base} order by u.fecha desc, u.creado_en desc limit 10"),
        parametros,
    ).mappings().all()

    return Historial(
        total=total,
        ultima_vez=ultima_vez,
        dias=[Dia(**d) for d in dias],
        recientes=[UsoOut(**r) for r in recientes],
    )


@router.get("/prendas/{prenda_id}/usos", response_model=Historial)
def historial_prenda(prenda_id: UUID, usuario: Usuario):
    with engine.connect() as conn:
        return construir_historial(
            conn,
            "exists (select 1 from uso_prendas up where up.uso_id = u.id and up.prenda_id = :prenda_id)",
            {"usuario_id": usuario["id"], "prenda_id": prenda_id},
        )


@router.get("/outfits/{outfit_id}/usos", response_model=Historial)
def historial_outfit(outfit_id: UUID, usuario: Usuario):
    with engine.connect() as conn:
        return construir_historial(
            conn,
            "u.outfit_id = :outfit_id",
            {"usuario_id": usuario["id"], "outfit_id": outfit_id},
        )