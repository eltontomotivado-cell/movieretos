#!/usr/bin/env python3
"""Personajes (beta): del Excel de Diego a la web.

Uso:
  python3 tools/personajes.py MovieRetos_personajes_categorizados.xlsx [--dibujos "D:/MOVIERETOS/02 PERSONAJES/DIBUJOS"] [--forzar]

- Lee la hoja «Personajes» del Excel (la lista maestra) y escribe public/personajes.js.
- Con --dibujos, convierte cada PNG de esa carpeta que empiece por su ID (pa122_maximo.png)
  en public/pj/<id>.webp (480×640, ligera para el móvil). Las carpetas que empiezan por «_»
  (_ALTERNATIVAS, _SIN IDENTIFICAR) se ignoran.
- Un personaje sale con dibujo solo si existe public/pj/<id>.webp; si no, la web pinta su ficha.
- Los retratos de RETENIDOS (revisados y pendientes de rehacer) no se publican aunque estén en DIBUJOS.
- Conserva el bloque de quién interpreta a cada personaje (PJ_ACTORES, al final de personajes.js, entre
  /* ACTORES-INICIO */ y /* ACTORES-FIN */): no está en el Excel, se edita a mano en personajes.js.
- Antes de escribir, compara con el personajes.js publicado: si desaparece algún id o cambian el nombre, la película
  o el año de alguno, lo enseña y no escribe nada (--forzar para aceptarlo). Así no se pierden las altas y las
  correcciones hechas a mano en personajes.js que aún no están en el Excel.
personajes.js, pjnotas.js y los retratos no van en el paquete del modo sin conexión (CORE): no hace falta subir CACHE.
"""
import hashlib, json, os, re, sys

from openpyxl import load_workbook

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_JS = os.path.join(ROOT, "public", "personajes.js")
OUT_IMG = os.path.join(ROOT, "public", "pj")
ID_RE = re.compile(r"^p[sacthi]\d{3}$")

# Nombre que se ve en la carta cuando el del Excel lleva «A / B» y conviene otro orden o no enseñar la segunda parte
SHOW = {
    "pi210": ("Peter Pan", "Peter Banning"),
    "pt025": ("Regan poseída", ""),
    "pt030": ("La Monja", "Valak"),
    "pt120": ("Esther", ""),
    "ps179": ("Yokai", ""),
    "ps176": ("Screenslaver", ""),
    "pc057": ("Tom Stall", ""),
    "pt020": ("El Hombre Lobo", "Larry Talbot"),
    "pt052": ("La Mosca", "Seth Brundle"),
    "pt023": ("El Hombre Invisible", "Jack Griffin"),
    "pt022": ("El Hombre Anfibio", ""),
    "pt024": ("Dr. Jekyll y Mr. Hyde", ""),
    "pt078": ("Alessa", ""),
    "pt040": ("La Mujer de Negro", "Jennet Humfrye"),
    "pt033": ("Bughuul", ""),
    "pc036": ("Donnie Brasco", "Joe Pistone"),
}
# Retratos retenidos tras la revisión (no se publican aunque estén en DIBUJOS): sale la ficha de iniciales hasta que haya
# uno nuevo. Al rehacerlo, quita su id de aquí. tools/check.js falla si alguno de estos tiene retrato publicado.
RETENIDOS = {
    "pa145": "lleva la serpiente de una escena concreta de la película",
    "pt016": "es el Drácula de 1992 (sombrero de copa y gafas redondas), no el de 1931",
    # Tanda del gestor de retratos (26 nov 2026): escena concreta o, en los de animación, primera vez y lo decide Diego
    "pc135": "Alex con el vaso de leche del bar Korova: es el plano de una escena concreta",
    "pc110": "Wendy con el bate: es la escena de la escalera",
    "pt080": "Santanico con la serpiente: es la escena del baile",
    "pi004": "diseño de animación de Disney (la Reina de Blancanieves): pendiente de Diego",
    "pi014": "diseño de animación de Disney (Maléfica): pendiente de Diego",
    "pi049": "diseño de animación de Disney (Hércules): pendiente de Diego",
    "pi050": "diseño de animación de Disney (Hades): pendiente de Diego",
    "ph054": "diseño de animación (Roger Rabbit): pendiente de Diego",
    "ph055": "diseño de animación (Jessica Rabbit): pendiente de Diego",
}
# Nunca en Matar, besar o casar, aunque el Excel diga «Sí»: menores de edad y personajes de instituto (regla de Diego:
# ni infantiles ni menores ni adolescentes; Regina George, Carrie o Kick-Ass ya están fuera por lo mismo). Lo correcto es
# poner «No» en el Excel; esta lista es la red por si se escapa. tools/check.js falla si alguno sale en el juego.
SIN_MBC = {
    "ph041": "Marty McFly tiene 17 años",
    "ph042": "Danny Zuko es alumno de instituto",
    "ph043": "Sandy es alumna de instituto",
    "pa146": "Katniss tiene 16 años",
    "pt111": "la niña Medeiros de [REC] es una niña poseída",
    "pa153": "Bella Swan va al instituto",
    "pa154": "Edward Cullen va al instituto (aparenta 17 años)",
    "pa155": "Jacob Black es un adolescente",
    "pa158": "Mikaela Banes va al instituto",
    "pc135": "Alex DeLarge es un adolescente",
    "ph056": "Jesús Quintana: en la película es un condenado por delitos sexuales contra un menor",
}
BANDO = {"Héroe": "b", "Antihéroe": "b", "Villano": "m", "Rival": "r", "Ambiguo": "r"}
SEXO = {"Hombre": "h", "Mujer": "m", "Sin género": "x"}
NOTO = {"Alta": 3, "Media": 2, "Baja": 1}
ACT_A, ACT_B = "/* ACTORES-INICIO */", "/* ACTORES-FIN */"
ACTORES_VACIO = ACT_A + "\nconst PJ_ACTORES = {};\n" + ACT_B


def split_name(pid, name, spoiler):
    if pid in SHOW:
        return SHOW[pid]
    m = re.match(r"^(.*?)\s*\((.*)\)\s*$", name)
    if m:
        main, sub = m.group(1).strip(), m.group(2).strip()
    elif " / " in name:
        main, sub = [x.strip() for x in name.split(" / ", 1)]
    else:
        main, sub = name.strip(), ""
    return main, ("" if spoiler else sub)


def retrato(pid):
    """Versión del retrato: 6 letras de la huella del archivo (cambian si cambia el dibujo), o 0 si no tiene. La web pide
    /pj/<id>.webp?v=<versión>: así un retrato cambiado o retirado no se queda guardado en los móviles con el de antes."""
    f = os.path.join(OUT_IMG, pid + ".webp")
    if pid in RETENIDOS or not os.path.exists(f):
        return 0
    return hashlib.md5(open(f, "rb").read()).hexdigest()[:6]


def convert_images(folder):
    from PIL import Image, ImageOps
    os.makedirs(OUT_IMG, exist_ok=True)
    n = 0
    for dirpath, dirnames, files in os.walk(folder):
        dirnames[:] = [d for d in dirnames if not d.startswith("_")]
        for f in files:
            pid = f[:5]
            if not f.lower().endswith(".png") or not ID_RE.match(pid):
                continue
            if pid in RETENIDOS:
                print(f"  {pid}: retenido ({RETENIDOS[pid]}), no se publica")
                continue
            im = Image.open(os.path.join(dirpath, f)).convert("RGB")
            # A 3:4 sin deformar: si sobra alto, se recorta por abajo; si sobra ancho, por los lados
            im = ImageOps.fit(im, (480, 640), Image.LANCZOS, centering=(0.5, 0))
            im.save(os.path.join(OUT_IMG, pid + ".webp"), "WEBP", quality=80, method=6)
            n += 1
    print(f"{n} dibujos convertidos a {OUT_IMG}")


def cambios_seguros(out, forzar):
    """Compara con el personajes.js actual: ids que desaparecen y nombre, película o año que cambian."""
    if not os.path.exists(OUT_JS):
        return True
    prev = {}
    for line in open(OUT_JS, encoding="utf-8"):
        if line.startswith('["p'):
            r = json.loads(line.rstrip().rstrip(","))
            prev[r[0]] = r
    nuevo = {r[0]: r for r in out}
    fuera = sorted(set(prev) - set(nuevo))
    cambian = [(pid, prev[pid][1:5], nuevo[pid][1:5]) for pid in sorted(set(prev) & set(nuevo)) if prev[pid][1:5] != nuevo[pid][1:5]]
    if not fuera and not cambian:
        return True
    for pid in fuera:
        print(f"  ✗ {pid} ({prev[pid][1]}) está en personajes.js y no en el Excel")
    for pid, a, b in cambian:
        print(f"  ✗ {pid}: {a} → {b}")
    return forzar


def main():
    args = sys.argv[1:]
    if not args:
        print(__doc__)
        sys.exit(1)
    xlsx = args[0]
    if "--dibujos" in args:
        convert_images(args[args.index("--dibujos") + 1])
    for pid in RETENIDOS:
        f = os.path.join(OUT_IMG, pid + ".webp")
        if os.path.exists(f):
            os.remove(f)
            print(f"  {pid}: retrato retenido quitado de public/pj")
    ws = load_workbook(xlsx, data_only=True)["Personajes"]
    rows = list(ws.iter_rows(values_only=True))
    head = [str(h or "").strip() for h in rows[0]]
    col = {h: i for i, h in enumerate(head)}
    need = ["ID", "Personaje", "Película", "Año", "Bando", "Notoriedad", "Arranque", "Spoiler", "Sexo", "Sale en Matar, besar o casar"]
    miss = [h for h in need if h not in col]
    if miss:
        sys.exit("Faltan columnas en la hoja Personajes: " + ", ".join(miss))
    out, seen = [], set()
    for r in rows[1:]:
        pid = str(r[col["ID"]] or "").strip()
        if not ID_RE.match(pid):
            continue
        if pid in seen:
            sys.exit("ID repetido: " + pid)
        seen.add(pid)
        g = lambda h: r[col[h]]
        spoiler = str(g("Spoiler") or "").strip() == "Sí"
        n, sub = split_name(pid, str(g("Personaje") or ""), spoiler)
        img = retrato(pid)
        out.append([pid, n, sub, str(g("Película") or ""), int(g("Año") or 0), BANDO.get(str(g("Bando") or ""), "r"),
                    SEXO.get(str(g("Sexo") or ""), ""), 1 if str(g("Sale en Matar, besar o casar") or "") == "Sí" and pid not in SIN_MBC else 0,
                    img, 1 if str(g("Arranque") or "") == "Sí" else 0, NOTO.get(str(g("Notoriedad") or ""), 2)])
    out.sort(key=lambda x: x[0])
    if not cambios_seguros(out, "--forzar" in args):
        sys.exit("No se ha escrito nada. Pasa esas altas y correcciones al Excel, o repite con --forzar si de verdad sobran.")
    # El bloque de actores se escribe a mano en personajes.js: se copia tal cual
    actores = ACTORES_VACIO
    if os.path.exists(OUT_JS):
        prev = open(OUT_JS, encoding="utf-8").read()
        i, j = prev.find(ACT_A), prev.find(ACT_B)
        if 0 <= i < j:
            actores = prev[i:j + len(ACT_B)]
    with open(OUT_JS, "w", encoding="utf-8") as fh:
        fh.write("/* Personajes de cine (beta). Lo genera tools/personajes.py a partir del Excel de Diego: no lo edites a mano\n")
        fh.write("   (salvo el bloque PJ_ACTORES del final, que no está en el Excel y el script conserva).\n")
        fh.write("   [id, nombre, segunda línea, película, año, bando (b bueno · m malo · r rival), sexo (h · m · x sin género),\n")
        fh.write("    sale en Matar, besar o casar (1/0), retrato (su versión: 6 letras que cambian si cambia el dibujo, o 0 si no tiene),\n")
        fh.write("    arranque (1/0), notoriedad (3 alta · 2 media · 1 baja)]\n")
        fh.write("   Categoría = segunda letra del id: s Superhéroes · a Acción y aventura · c Crimen y suspense · t Terror · h Comedia · i Infantil. */\n")
        fh.write("const PERSONAJES = [\n")
        fh.write(",\n".join(json.dumps(x, ensure_ascii=False, separators=(",", ":")) for x in out))
        fh.write("\n];\n")
        fh.write(actores + "\n")
    print(f"{len(out)} personajes en {OUT_JS} · con dibujo: {sum(1 for x in out if x[8])} · en Matar, besar o casar: {sum(x[7] for x in out)}")


if __name__ == "__main__":
    main()
