#!/usr/bin/env python3
"""Portadas de «¿Te gustan las historias?»: convierte la imagen de la portada de un libro en public/libros/<nombre>.webp.

    python3 tools/portadas.py <imagen o carpeta> [--nombre el-nombre-del-viento]

- Vale JPG, PNG o WebP: la imagen de la web de la editorial o una foto recta de la portada, sin fondo alrededor.
- La recorta al centro a 2:3 (casi todas las portadas lo son, o se quedan muy cerca) y la deja a 300 × 450 px,
  que da para la portada de la lista en un móvil con pantalla de alta densidad (unos 25 KB).
- El nombre del archivo sale del de la imagen (minúsculas, sin tildes, con guiones), salvo que se dé con --nombre.
- Saca también el color del lomo: el del borde izquierdo de la portada, oscurecido para que el título del lomo,
  en crema, se lea bien.
- Al terminar escribe lo que hay que poner en public/historias.js: c:"<nombre>", l:"#rrggbb".

Necesita Pillow. Las portadas tienen derechos de sus editoriales: ver /legal#derechos y CLAUDE.md.
"""
import argparse
import pathlib
import re
import sys
import unicodedata

from PIL import Image, ImageOps

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEST = ROOT / "public" / "libros"
W, H = 300, 450
TIPOS = {".jpg", ".jpeg", ".png", ".webp"}


def nombre_de(texto):
    s = unicodedata.normalize("NFKD", texto).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")


def lum(rgb):
    def c(v):
        v /= 255
        return v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4
    r, g, b = (c(v) for v in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def color_lomo(img):
    """El color medio del 6 % izquierdo de la portada, oscurecido hasta que el crema del lomo (#fff8ec) dé 4,5:1 o más."""
    tira = img.crop((0, 0, max(1, round(img.width * 0.06)), img.height)).resize((1, 1), Image.LANCZOS)
    rgb = tira.getpixel((0, 0))[:3]
    crema = lum((255, 248, 236))
    while (crema + 0.05) / (lum(rgb) + 0.05) < 4.5:
        rgb = tuple(int(v * 0.9) for v in rgb)
    return "#%02x%02x%02x" % rgb


def convierte(src, nombre):
    img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
    ratio = img.width / img.height
    if abs(ratio - W / H) / (W / H) > 0.12:
        print(f"⚠ {src.name}: mide {img.width} × {img.height}; una portada suele ser 2:3. Mira que no sea una foto con fondo.")
    img = ImageOps.fit(img, (W, H), Image.LANCZOS, centering=(0.5, 0.5))
    DEST.mkdir(parents=True, exist_ok=True)
    out = DEST / f"{nombre}.webp"
    img.save(out, "WEBP", quality=82, method=6)
    lomo = color_lomo(img)
    print(f'✓ {out.relative_to(ROOT)} ({out.stat().st_size // 1024} KB)  →  c:"{nombre}", l:"{lomo}"')


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("origen", help="una imagen o una carpeta con imágenes")
    ap.add_argument("--nombre", help="nombre del archivo, sin .webp (solo con una imagen)")
    a = ap.parse_args()
    src = pathlib.Path(a.origen)
    archivos = sorted(p for p in src.iterdir() if p.suffix.lower() in TIPOS) if src.is_dir() else [src]
    if not archivos:
        sys.exit("No hay imágenes JPG, PNG o WebP en " + str(src))
    if a.nombre and len(archivos) > 1:
        sys.exit("--nombre solo vale con una imagen")
    for p in archivos:
        nombre = nombre_de(a.nombre or p.stem)
        if not nombre:
            sys.exit(f"{p.name}: no sale un nombre válido; usa --nombre")
        convierte(p, nombre)


if __name__ == "__main__":
    main()
