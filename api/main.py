from fastapi import FastAPI
from sqlalchemy import text

import auth
from database import engine

app = FastAPI(title="Wearli API")
app.include_router(auth.router)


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