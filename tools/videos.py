#!/usr/bin/env python3
"""Retratos animados de Personajes (prueba): convierte un vídeo de un retrato en un bucle ligero para la carta.

    python3 tools/videos.py <vídeo.mp4 o carpeta> [--id pt123]

El id sale del nombre del archivo (pt123_patrick-bateman.mp4, pt123.mp4…) o de --id. Para cada vídeo:
  1. Mide el brillo de cada fotograma y encuentra el tramo estable (sin los fundidos a negro).
  2. Deja la entrada tal cual (la luz que se enciende: se ve una vez, al aparecer el campeón) y detrás hasta 4 s del
     tramo estable en ida y vuelta: el bucle. El fundido a negro del final se quita (en bucle apagaría la carta).
     La web reproduce la entrada una vez y después vuelve al principio del bucle (los segundos de la entrada, «intro»).
  3. Lo deja al tamaño de los retratos (480 × 640, 24 fotogramas por segundo, sin sonido) en dos versiones:
     public/pj/v/<id>.av1.mp4 (AV1, la más ligera, para los móviles que la leen) y public/pj/v/<id>.mp4 (H.264, todos).
  4. Apunta el id y los segundos de la entrada en public/pj/videos.json ({"pt123": {"intro": 1.53}}), que lee la web.
Necesita ffmpeg con libx264 (y libsvtav1 para la versión AV1; sin él, solo H.264). Después, sube CACHE en sw.js.
"""
import json, os, re, statistics, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "pj", "v")
LISTA = os.path.join(ROOT, "public", "pj", "videos.json")
ID_RE = re.compile(r"^(p[sacthi]\d{3})")


def brillos(path):
    out = subprocess.run(["ffprobe", "-v", "error", "-f", "lavfi", "-i", "movie=" + path.replace("\\", "/").replace(":", "\\:") + ",signalstats",
                          "-show_entries", "frame=pts_time:frame_tags=lavfi.signalstats.YAVG", "-of", "csv=p=0"],
                         capture_output=True, text=True, check=True).stdout
    vals = []
    for line in out.strip().splitlines():
        parts = line.split(",")
        if len(parts) >= 2 and parts[0] and parts[1]:
            vals.append((float(parts[0]), float(parts[1])))
    return vals


def tramo(vals, maximo=4.0):
    """El tramo más largo con brillo estable (±15 % de la mediana), sin 0,15 s a cada lado y como mucho «maximo» segundos."""
    med = statistics.median(y for _, y in vals)
    ok = [abs(y - med) <= med * 0.15 for _, y in vals]
    best, cur = (0, 0), None
    for i, b in enumerate(ok + [False]):
        if b and cur is None:
            cur = i
        elif not b and cur is not None:
            if i - cur > best[1] - best[0]:
                best = (cur, i)
            cur = None
    a, b = vals[best[0]][0] + 0.15, vals[best[1] - 1][0] - 0.15
    if b - a > maximo:
        mid = (a + b) / 2
        a, b = mid - maximo / 2, mid + maximo / 2
    if b - a < 1.0:
        raise SystemExit("No encuentro al menos 1 s de vídeo con brillo estable: ¿es todo un fundido?")
    return a, b


def tiene(encoder):
    out = subprocess.run(["ffmpeg", "-hide_banner", "-encoders"], capture_output=True, text=True).stdout
    return re.search(r"\s" + re.escape(encoder) + r"\s", out) is not None


def convertir(path, pid):
    a, b = tramo(brillos(path))
    size = "scale=480:640:force_original_aspect_ratio=increase:flags=lanczos,crop=480:640,fps=24"
    # [entrada: del principio hasta el tramo estable] + [bucle: tramo estable hacia delante y hacia atrás]
    graph = (f"[0:v]split[x][y];[x]trim=0:{a:.3f},setpts=PTS-STARTPTS,{size}[in];"
             f"[y]trim={a:.3f}:{b:.3f},setpts=PTS-STARTPTS,{size},split[f][g];[g]reverse[r];"
             f"[in][f][r]concat=n=3:v=1[v]")
    os.makedirs(OUT, exist_ok=True)
    h264 = os.path.join(OUT, pid + ".mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-filter_complex", graph, "-map", "[v]", "-an",
                    "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "28", "-force_key_frames", f"{a:.3f}", "-pix_fmt", "yuv420p",
                    "-movflags", "+faststart", h264], check=True)
    hechos = [h264]
    if tiene("libsvtav1"):
        av1 = os.path.join(OUT, pid + ".av1.mp4")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-filter_complex", graph, "-map", "[v]", "-an",
                        "-c:v", "libsvtav1", "-preset", "6", "-crf", "42", "-pix_fmt", "yuv420p", "-movflags", "+faststart", av1],
                       check=True, env={**os.environ, "SVT_LOG": "1"})
        hechos.append(av1)
    else:
        print("  ⚠ ffmpeg sin libsvtav1: solo la versión H.264")
    for f in hechos:
        print(f"  ✓ {os.path.relpath(f, ROOT)}: {os.path.getsize(f) // 1024} KB")
    print(f"  entrada (se enciende): 0–{a:.2f} s · bucle: {a:.2f}–{b:.2f} s en ida y vuelta ({2 * (b - a):.1f} s)")
    return round(a, 3)


def main():
    args = sys.argv[1:]
    forced = None
    if "--id" in args:
        i = args.index("--id"); forced = args[i + 1]; del args[i:i + 2]
    if not args:
        raise SystemExit(__doc__)
    src = args[0]
    files = [os.path.join(src, f) for f in sorted(os.listdir(src)) if f.lower().endswith((".mp4", ".mov", ".webm"))] if os.path.isdir(src) else [src]
    personajes = open(os.path.join(ROOT, "public", "personajes.js"), encoding="utf-8").read()
    try:
        lista = json.load(open(LISTA, encoding="utf-8"))
    except FileNotFoundError:
        lista = {}
    if isinstance(lista, list):
        lista = {k: {"intro": 0} for k in lista}
    for f in files:
        name = os.path.basename(f)
        m = ID_RE.match(forced or name)
        if not m:
            print(f"✗ {name}: no sé de quién es (ponle el id delante, como pt123_nombre.mp4, o usa --id)")
            continue
        pid = m.group(1)
        if f'["{pid}",' not in personajes:
            print(f"✗ {name}: {pid} no está en personajes.js")
            continue
        print(f"{pid} ← {name}")
        lista[pid] = {"intro": convertir(f, pid)}
    with open(LISTA, "w", encoding="utf-8") as fh:
        json.dump(dict(sorted(lista.items())), fh)
        fh.write("\n")
    print(f"✓ public/pj/videos.json: {len(lista)} con vídeo. Sube el número de CACHE en public/sw.js.")


if __name__ == "__main__":
    main()
