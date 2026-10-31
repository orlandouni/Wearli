from fastapi import FastAPI
from fastapi.staticfiles import StaticFiles
from sqlalchemy import text
from fastapi.middleware.cors import CORSMiddleware
import perfil
import outfits
import usos
import estadisticas
import perfil

import almacenamiento
import auth
import prendas
from database import engine

app = FastAPI(title="Wearli API")
app.include_router(auth.router)
app.include_router(prendas.router)
app.include_router(outfits.router)
app.include_router(usos.router)
app.include_router(estadisticas.router)
app.include_router(perfil.router)

almacenamiento.CARPETA_MEDIA.mkdir(exist_ok=True)
app.mount(almacenamiento.URL_MEDIA, StaticFiles(directory=almacenamiento.CARPETA_MEDIA), name="media")

# Permite que la web de Next.js (otro "origen": otro puerto) llame a esta API desde el navegador.
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)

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