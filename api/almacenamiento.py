from pathlib import Path

# En desarrollo las fotos se guardan en api/media/ y FastAPI las sirve en /media.
# Cuando publiquemos, solo cambiará este archivo para usar Supabase Storage.
CARPETA_MEDIA = Path(__file__).parent / "media"
URL_MEDIA = "/media"


def guardar_archivo(ruta: str, contenido: bytes) -> None:
    destino = CARPETA_MEDIA / ruta
    destino.parent.mkdir(parents=True, exist_ok=True)
    destino.write_bytes(contenido)


def borrar_archivo(ruta: str) -> None:
    (CARPETA_MEDIA / ruta).unlink(missing_ok=True)


def url_publica(ruta: str) -> str:
    return f"{URL_MEDIA}/{ruta}"