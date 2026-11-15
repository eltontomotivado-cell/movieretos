#!/usr/bin/env python3
"""Texturas de cartón gastado para las cintas VHS (public/textura/).

Las fundas de los videoclubs de los 80 y 90 eran de cartón impreso: con los años se rozan los bordes y las esquinas,
salen pliegues y grietas blancas donde se ha ido la tinta, arañazos, motas y alguna mancha. No se usa ninguna foto:
todo sale de ruido y trazos al azar, siempre con la misma semilla, así que el resultado es el mismo cada vez.

  grano.webp      Papel: fibras y manchado suave, en crema. Se repite en mosaico sin que se note la junta y se mezcla
                  con la cinta en «multiplicar» (amarillea un poco los blancos, como el papel viejo).
  uso-0…3.webp    Desgaste, de más suave a más gastado: bordes y esquinas rozados, pliegues, grietas, arañazos, motas
                  y manchas, con transparencia. Mide lo mismo que la cinta (300 × 495) a 400 × 660. Cada cinta coge uno
                  según su id y, a veces, volteado: así no hay dos iguales en una balda.

Uso: python3 tools/carton.py   (necesita Pillow y numpy). Las texturas no van en CORE: el service worker las renueva solo.
"""
import math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "textura")
W, H = 400, 660          # el desgaste: misma proporción que la cinta (300 × 495)
T = 256                  # el grano, en mosaico


def suave(rng, w, h, radio):
    """Ruido suave entre 0 y 1 (manchas grandes)."""
    img = Image.fromarray((rng.random((h, w)) * 255).astype(np.uint8))
    img = img.filter(ImageFilter.GaussianBlur(radio))
    a = np.asarray(img, dtype=np.float32)
    return (a - a.min()) / max(1e-6, a.max() - a.min())


def grano():
    rng = np.random.default_rng(1984)
    # Se dibuja en 3 × 3 y se recorta el centro: así lo que sale por un lado entra por el otro y el mosaico no tiene juntas
    G = T * 3
    base = np.zeros((G, G, 3), np.float32)
    base[:] = (242, 234, 217)
    mancha = suave(rng, T, T, 18)
    mancha = np.tile(mancha, (3, 3))
    base -= (mancha[..., None] - .5) * 16
    img = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
    d = ImageDraw.Draw(img, "RGBA")
    r = random.Random(1984)
    fibras = []
    for _ in range(950):
        x, y = r.uniform(0, T), r.uniform(0, T)
        ang, lon = r.uniform(0, math.pi), r.uniform(3, 15)
        osc = r.random() < .72
        tono = (150, 130, 100, r.randint(28, 70)) if osc else (255, 252, 244, r.randint(40, 90))
        fibras.append((x, y, ang, lon, tono))
    for dx in (0, T, 2 * T):
        for dy in (0, T, 2 * T):
            for x, y, ang, lon, tono in fibras:
                x0, y0 = x + dx, y + dy
                d.line([(x0, y0), (x0 + math.cos(ang) * lon, y0 + math.sin(ang) * lon)], fill=tono, width=1)
    img = img.crop((T, T, 2 * T, 2 * T))
    a = np.asarray(img, dtype=np.float32)
    a += rng.normal(0, 4.2, (T, T, 1))
    img = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.35))
    img.save(os.path.join(RAIZ, "grano.webp"), "WEBP", quality=72, method=6)


def grieta(d, r, x, y, ang, lon, ancho, alfa):
    """Una grieta o pliegue: un camino que se tuerce poco a poco, línea blanca con su sombra al lado (le da relieve)."""
    pts = [(x, y)]
    for _ in range(int(lon / 3)):
        ang += r.gauss(0, .22)
        x += math.cos(ang) * 3
        y += math.sin(ang) * 3
        pts.append((x, y))
    sombra = [(px + .9, py + 1.1) for px, py in pts]
    d.line(sombra, fill=(25, 15, 8, int(alfa * .42)), width=max(1, int(ancho)))
    d.line(pts, fill=(252, 248, 238, alfa), width=max(1, int(round(ancho))))
    # a veces se abre una rama
    if lon > 60 and r.random() < .55:
        k = r.randrange(len(pts) // 3, max(len(pts) // 3 + 1, len(pts) - 2))
        bx, by = pts[k]
        grieta(d, r, bx, by, ang + r.choice((-1, 1)) * r.uniform(.6, 1.2), lon * r.uniform(.25, .45), max(1, ancho - .5), int(alfa * .8))


def uso(n, fuerza):
    rng = np.random.default_rng(7000 + n)
    r = random.Random(7000 + n)
    rgba = np.zeros((H, W, 4), np.float32)

    # 1. Bordes y esquinas rozados: cerca del borde se va la tinta, a manchas irregulares
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    dist = np.minimum.reduce([xx, W - 1 - xx, yy, H - 1 - yy])
    esq = np.minimum(np.minimum(xx, W - 1 - xx), 1e9) + np.minimum(yy, H - 1 - yy)   # pequeño en las esquinas
    ruido = suave(rng, W, H, 2.2) * .6 + suave(rng, W, H, 7) * .4
    borde = np.exp(-dist / (2.6 + 2.2 * fuerza)) * 1.25 + np.exp(-esq / (14 + 16 * fuerza)) * (.7 + .5 * fuerza)
    a = np.clip((borde + (ruido - .5) * .9 - .42) * 2.3, 0, 1) * (.78 + .15 * fuerza)
    # un trozo más gastado en uno o dos lados (donde más se cogía la funda)
    for _ in range(1 + int(fuerza * 2)):
        lado = r.choice("izda dcha arr abj".split())
        c = r.uniform(.15, .85)
        if lado in ("izda", "dcha"):
            zona = np.exp(-((yy / H - c) ** 2) / .004) * np.exp(-(xx if lado == "izda" else W - 1 - xx) / (5 + 7 * fuerza))
        else:
            zona = np.exp(-((xx / W - c) ** 2) / .006) * np.exp(-(yy if lado == "arr" else H - 1 - yy) / (5 + 7 * fuerza))
        a = np.maximum(a, np.clip(zona * 1.3 + (ruido - .5) * .7 - .25, 0, 1) * .85)
    rgba[..., 0:3] = (251, 247, 238)
    rgba[..., 3] = a * 255

    img = Image.fromarray(rgba.astype(np.uint8), "RGBA")
    d = ImageDraw.Draw(img, "RGBA")

    # 2. Pliegues y grietas
    for _ in range(int(2 + fuerza * 5)):
        if r.random() < .6:      # empiezan en un borde y entran
            lado = r.randrange(4)
            x, y, ang = [(0, r.uniform(0, H), 0), (W, r.uniform(0, H), math.pi), (r.uniform(0, W), 0, math.pi / 2), (r.uniform(0, W), H, -math.pi / 2)][lado]
            ang += r.gauss(0, .5)
        else:
            x, y, ang = r.uniform(30, W - 30), r.uniform(30, H - 30), r.uniform(0, 2 * math.pi)
        grieta(d, r, x, y, ang, r.uniform(30, 90 + 170 * fuerza), r.choice((1, 1, 1.5, 2)), r.randint(120, 215))
    # un pliegue largo y casi recto, de lado a lado, en las más gastadas
    if fuerza > .4:
        y0 = r.uniform(.25, .75) * H
        pts = [(x, y0 + math.sin(x / 70 + n) * 4 + r.gauss(0, .6)) for x in range(-4, W + 5, 6)]
        d.line([(px + 1, py + 1.3) for px, py in pts], fill=(20, 12, 6, 50), width=2)
        d.line(pts, fill=(252, 248, 238, 105), width=1)

    # 3. Arañazos largos y finos
    for _ in range(int(3 + fuerza * 7)):
        x, y = r.uniform(0, W), r.uniform(0, H)
        ang, lon = r.uniform(0, math.pi), r.uniform(40, 200)
        d.line([(x, y), (x + math.cos(ang) * lon, y + math.sin(ang) * lon)], fill=(255, 252, 245, r.randint(22, 55)), width=1)

    # 4. Motas: blancas (donde saltó la tinta) y oscuras (suciedad)
    for _ in range(int(40 + fuerza * 110)):
        x, y, rad = r.uniform(0, W), r.uniform(0, H), r.uniform(.5, 1.7)
        if r.random() < .6:
            d.ellipse([x - rad, y - rad, x + rad, y + rad], fill=(253, 250, 242, r.randint(110, 210)))
        else:
            d.ellipse([x - rad, y - rad, x + rad, y + rad], fill=(40, 26, 12, r.randint(50, 110)))

    # 5. Manchas: café o grasa, irregulares y con el borde más oscuro
    for _ in range(int(fuerza * 2.6)):
        cx, cy, rad = r.uniform(.15, .85) * W, r.uniform(.1, .9) * H, r.uniform(14, 36)
        m = np.exp(-(((xx - cx) ** 2 + (yy - cy) ** 2) / (rad ** 2)))
        m = np.clip(m * 1.4 + (suave(rng, W, H, 4) - .5) * .9 - .45, 0, 1)
        borde_m = np.clip(m * (1 - m) * 4, 0, 1)
        capa = np.zeros((H, W, 4), np.float32)
        capa[..., 0:3] = (110, 78, 40)
        capa[..., 3] = (m * 22 + borde_m * 34)
        img = Image.alpha_composite(img, Image.fromarray(capa.astype(np.uint8), "RGBA"))
        d = ImageDraw.Draw(img, "RGBA")

    img = img.filter(ImageFilter.GaussianBlur(.45))
    img.save(os.path.join(RAIZ, f"uso-{n}.webp"), "WEBP", quality=78, method=6)


if __name__ == "__main__":
    os.makedirs(RAIZ, exist_ok=True)
    grano()
    for n, fuerza in enumerate((.25, .5, .75, 1.0)):
        uso(n, fuerza)
    for f in sorted(os.listdir(RAIZ)):
        print(f, os.path.getsize(os.path.join(RAIZ, f)) // 1024, "KB")
