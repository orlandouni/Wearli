from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import text

from auth import usuario_actual
from database import engine
from prendas import COLUMNAS, PrendaOut, a_prenda_out

router = APIRouter(tags=["estadisticas"])

Usuario = Annotated[dict, Depends(usuario_actual)]



class PrendaConUso(BaseModel):
    prenda: PrendaOut
    veces: int
    ultima_vez: date | None
    dias_sin_usar: int | None  # None = nunca usada


class Categoria(BaseModel):
    categoria: str
    prendas: int
    usos: int


class Estadisticas(BaseModel):
    total_prendas: int
    total_outfits: int
    dias_registrados: int
    nunca_usadas: int
    mas_usadas: list[PrendaConUso]
    olvidadas: list[PrendaConUso]
    por_categoria: list[Categoria]
    dias_olvidada: int  # lo eliges en tu perfil (por defecto 14)


@router.get("/estadisticas", response_model=Estadisticas)
def estadisticas(usuario: Usuario):
    columnas_prenda = ", ".join(f"p.{c.strip()}" for c in COLUMNAS.split(","))
    hoy = date.today()

    with engine.connect() as conn:
        # Una fila por prenda con cuántas veces se usó y la última fecha.
        # LEFT JOIN para que también salgan las prendas que nunca se usaron (veces = 0).
        filas = conn.execute(
            text(
                f"select {columnas_prenda}, count(u.id) as veces, max(u.fecha) as ultima_vez "
                "from prendas p "
                "left join uso_prendas up on up.prenda_id = p.id "
                "left join usos u on u.id = up.uso_id "
                "where p.usuario_id = :usuario_id "
                f"group by {columnas_prenda}"
            ),
            {"usuario_id": usuario["id"]},
        ).mappings().all()

        # A partir de cuántos días sin ponértela una prenda cuenta como "olvidada": lo eliges en tu perfil.
        dias_olvidada = conn.execute(
            text("select dias_olvidada from usuarios where id = :usuario_id"), {"usuario_id": usuario["id"]}
        ).scalar_one()

        total_outfits, dias_registrados = conn.execute(
            text(
                "select (select count(*) from outfits where usuario_id = :usuario_id), "
                "(select count(distinct fecha) from usos where usuario_id = :usuario_id)"
            ),
            {"usuario_id": usuario["id"]},
        ).one()

    prendas = []
    for fila in filas:
        datos = dict(fila)
        veces, ultima = datos.pop("veces"), datos.pop("ultima_vez")
        prendas.append(
            PrendaConUso(
                prenda=a_prenda_out(datos),
                veces=veces,
                ultima_vez=ultima,
                dias_sin_usar=(hoy - ultima).days if ultima else None,
            )
        )

    usadas = [p for p in prendas if p.veces > 0]
    mas_usadas = sorted(usadas, key=lambda p: (-p.veces, -(p.ultima_vez.toordinal())))[:5]

    # Olvidadas: primero las que nunca usaste (de la más antigua en tu armario),
    # luego las que llevas dias_olvidada días o más sin ponerte.
    nunca = sorted([p for p in prendas if p.veces == 0], key=lambda p: p.prenda.creado_en)
    hace_tiempo = sorted(
        [p for p in usadas if p.dias_sin_usar >= dias_olvidada], key=lambda p: p.ultima_vez
    )
    olvidadas = (nunca + hace_tiempo)[:8]

    categorias: dict[str, Categoria] = {}
    for p in prendas:
        c = categorias.setdefault(p.prenda.categoria, Categoria(categoria=p.prenda.categoria, prendas=0, usos=0))
        c.prendas += 1
        c.usos += p.veces

    return Estadisticas(
        total_prendas=len(prendas),
        total_outfits=total_outfits,
        dias_registrados=dias_registrados,
        nunca_usadas=len(nunca),
        mas_usadas=mas_usadas,
        olvidadas=olvidadas,
        por_categoria=sorted(categorias.values(), key=lambda c: -c.usos),
        dias_olvidada=dias_olvidada,
    )