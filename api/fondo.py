from functools import lru_cache
from io import BytesIO

from PIL import Image, ImageOps
from rembg import new_session, remove

# Modelo de IA que separa el objeto del fondo. "isnet-general-use" da bordes limpios en ropa.
# La primera vez se descarga solo (unos 180 MB) a la carpeta .rembg de tu usuario.
MODELO = "isnet-general-use"

# Lado más largo de la foto final. Más grande = más lento y más pesado, sin ganar mucho en pantalla.
LADO_MAXIMO = 1024

# Espacio transparente que dejamos alrededor de la prenda después de recortarla.
MARGEN = 16


@lru_cache
def sesion():
    """Carga el modelo una sola vez (tarda unos segundos) y lo reutiliza en las siguientes fotos."""
    return new_session(MODELO)


def quitar_fondo(contenido: bytes) -> bytes:
    """Recibe la foto original y devuelve un PNG con fondo transparente, recortado a la prenda."""
    imagen = Image.open(BytesIO(contenido))
    # Las fotos del celular a veces vienen "acostadas" y solo un dato EXIF dice cómo girarlas.
    imagen = ImageOps.exif_transpose(imagen).convert("RGB")
    imagen.thumbnail((LADO_MAXIMO, LADO_MAXIMO))

    # remove() hace la magia: la IA calcula qué píxeles son la prenda y vuelve el resto transparente.
    # post_process_mask suaviza los bordes de esa máscara.
    sin_fondo = remove(imagen, session=sesion(), post_process_mask=True)

    # Recortamos al rectángulo donde hay algo visible (canal alfa > 0), con un poco de margen.
    caja = sin_fondo.getchannel("A").getbbox()
    if caja is None:
        raise ValueError("La IA no encontró ninguna prenda en la foto")
    izquierda, arriba, derecha, abajo = caja
    sin_fondo = sin_fondo.crop((
        max(izquierda - MARGEN, 0),
        max(arriba - MARGEN, 0),
        min(derecha + MARGEN, sin_fondo.width),
        min(abajo + MARGEN, sin_fondo.height),
    ))

    salida = BytesIO()
    sin_fondo.save(salida, format="PNG", optimize=True)
    return salida.getvalue()