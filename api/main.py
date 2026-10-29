from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text

import almacenamiento
import auth
import prendas
from database import engine

app = FastAPI(title="Wearli API")
app.include_router(auth.router)
app.include_router(prendas.router)

almacenamiento.CARPETA_MEDIA.mkdir(exist_ok=True)
app.mount(almacenamiento.URL_MEDIA, StaticFiles(directory=almacenamiento.CARPETA_MEDIA), name="media")


@app.get("/salud")
def salud():
    return {"estado": "ok"}


@app.get("/salud/db")
def salud_db():
    with engine.connect() as conn:
        resultado = conn.execute(
            text(
                "select table_name from information_schema.tables "
                "where table_schema = 'public' order by table_name"
            )
        )
        tablas = resultado.scalars().all()
    return {"tablas": tablas}