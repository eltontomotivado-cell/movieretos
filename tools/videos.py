#!/usr/bin/env python3
"""Retratos animados de Personajes (prueba): convierte un vídeo de un retrato en un bucle ligero para la carta.

    python3 tools/videos.py <vídeo.mp4 o carpeta> [--id pt123] [--bucle 0.6-2.2]

El id sale del nombre del archivo (pt123_patrick-bateman.mp4, pt123.mp4…) o de --id. Para cada vídeo:
  1. Mide el brillo y el movimiento de cada fotograma.
  2. Si el vídeo tiene un gesto (un susto, un golpe, un arañazo: un pico de movimiento), la entrada es TODO hasta el
     final del gesto (con su apagón, si lo hay) y una vuelta suave de la luz; el bucle son los segundos más quietos de
     antes del gesto, en ida y vuelta. El gesto se ve una vez, al aparecer el campeón.
     Si no tiene gesto (solo se mueve un poco), la entrada es el encendido de la luz y el bucle, hasta 4 s del tramo
     estable en ida y vuelta. El fundido a negro del final se quita (en bucle apagaría la carta).
     --bucle a-b elige a mano los segundos del bucle (entonces la entrada es todo lo de antes de «b», o el vídeo entero
     si el bucle está antes del gesto).
     La web reproduce la entrada una vez y después vuelve al principio del bucle (los segundos de la entrada, «intro»).
  3. Lo deja al tamaño de los retratos (480 × 640, 24 fotogramas por segundo, sin sonido) en dos versiones:
     public/pj/v/<id>.av1.mp4 (AV1, la más ligera, para los móviles que la leen) y public/pj/v/<id>.mp4 (H.264, todos).
  4. Apunta el id y los segundos de la entrada en public/pj/videos.json ({"pt123": {"intro": 1.53}}), que lee la web.
     Si hay gesto, también el segundo en que empieza («golpe»). Si además es de Terror (id pt…), el gesto es un susto
     («susto»: true): la web solo lo enseña en las batallas de Terror, con su sonido, y en las demás salta al bucle.
Necesita ffmpeg con libx264 (y libsvtav1 para la versión AV1; sin él, solo H.264). No hace falta subir CACHE: los vídeos y
videos.json no van en el paquete del modo sin conexión (CORE) y llegan solos de la red.
"""
import json, os, re, statistics, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "public", "pj", "v")
LISTA = os.path.join(ROOT, "public", "pj", "videos.json")
ID_RE = re.compile(r"^(p[sacthi]\d{3})")


def brillos(path):
    """(segundo, brillo, movimiento) de cada fotograma"""
    out = subprocess.run(["ffprobe", "-v", "error", "-f", "lavfi", "-i", "movie=" + path.replace("\\", "/").replace(":", "\\:") + ",signalstats",
                          "-show_entries", "frame=pts_time:frame_tags=lavfi.signalstats.YAVG,lavfi.signalstats.YDIF", "-of", "csv=p=0"],
                         capture_output=True, text=True, check=True).stdout
    vals = []
    for line in out.strip().splitlines():
        parts = line.split(",")
        if len(parts) >= 3 and parts[0] and parts[1]:
            vals.append((float(parts[0]), float(parts[1]), float(parts[2] or 0)))
    return vals


def tramo(vals, maximo=4.0):
    """El tramo más largo con brillo estable (±15 % de la mediana), sin 0,15 s a cada lado y como mucho «maximo» segundos."""
    med = statistics.median(v[1] for v in vals)
    ok = [abs(v[1] - med) <= med * 0.15 for v in vals]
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


def plan(vals, bucle=None):
    """Devuelve (fin_de_la_entrada, inicio_del_bucle, fin_del_bucle, segundo_del_gesto o None) en segundos."""
    a, b = tramo(vals, maximo=99)
    dur = vals[-1][0]
    if bucle:
        x, y = bucle
        return (max(0.0, x), x, y, None) if y <= a + 0.01 or y < dur - 0.5 else (x, x, y, None)
    # ¿Hay un gesto? Un pico de movimiento muy por encima de lo normal con la luz estable. Si cambia el brillo, no es un
    # gesto sino la luz (un parpadeo de tubo, un fundido), que se queda donde está.
    movs = [v[2] for v in vals if a <= v[0] <= b]
    base = statistics.median(movs) or 0.5
    picos = [v for i, v in enumerate(vals) if i and v[0] >= a and v[2] > max(8.0, base * 12) and abs(v[1] - vals[i - 1][1]) < 4]
    if not picos:
        x, y = tramo(vals)
        return (x, x, y, None)
    gesto = picos[0][0]
    # El bucle: los 2–3 s más quietos de antes del gesto (sin el primer instante del encendido)
    ventana = min(3.0, max(1.2, gesto - a - 0.6))
    mejor, desde = None, a + 0.2
    t = desde
    while t + ventana <= gesto - 0.3:
        m = statistics.mean(v[2] for v in vals if t <= v[0] <= t + ventana)
        if mejor is None or m < mejor[0]:
            mejor = (m, t)
        t += 0.1
    if mejor is None:
        raise SystemExit("El gesto llega demasiado pronto: no hay segundos quietos antes para el bucle (usa --bucle a-b)")
    x = mejor[1]
    return (dur, x, x + ventana, gesto)


def tiene(encoder):
    out = subprocess.run(["ffmpeg", "-hide_banner", "-encoders"], capture_output=True, text=True).stdout
    return re.search(r"\s" + re.escape(encoder) + r"\s", out) is not None


def convertir(path, pid, bucle=None):
    fin, a, b, gesto = plan(brillos(path), bucle)
    size = "scale=480:640:force_original_aspect_ratio=increase:flags=lanczos,crop=480:640,fps=24"
    if gesto is not None:
        # [entrada: todo el vídeo, con su gesto y su apagón] + [la luz vuelve: 0,4 s del principio del bucle con fundido]
        # + [bucle: los segundos quietos hacia delante y hacia atrás]
        graph = (f"[0:v]split=3[x][y][z];[x]trim=0:{fin:.3f},setpts=PTS-STARTPTS,{size}[in];"
                 f"[y]trim={a:.3f}:{a + 0.4:.3f},setpts=PTS-STARTPTS,{size},fade=in:0:10[vu];"
                 f"[z]trim={a + 0.4:.3f}:{b:.3f},setpts=PTS-STARTPTS,{size},split[f][g];[g]reverse[r];"
                 f"[in][vu][f][r]concat=n=4:v=1[v]")
        intro = fin + 0.4
    else:
        # [entrada: del principio hasta el tramo estable] + [bucle: tramo estable hacia delante y hacia atrás]
        graph = (f"[0:v]split[x][y];[x]trim=0:{a:.3f},setpts=PTS-STARTPTS,{size}[in];"
                 f"[y]trim={a:.3f}:{b:.3f},setpts=PTS-STARTPTS,{size},split[f][g];[g]reverse[r];"
                 f"[in][f][r]concat=n=3:v=1[v]")
        intro = a
    os.makedirs(OUT, exist_ok=True)
    h264 = os.path.join(OUT, pid + ".mp4")
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", path, "-filter_complex", graph, "-map", "[v]", "-an",
                    "-c:v", "libx264", "-profile:v", "high", "-preset", "slow", "-crf", "28", "-force_key_frames", f"{intro:.3f}", "-pix_fmt", "yuv420p",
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
    if gesto is not None:
        print(f"  gesto en el segundo {gesto:.2f}")
        print(f"  entrada con gesto: 0–{fin:.2f} s y vuelve la luz · bucle quieto: {a + 0.4:.2f}–{b:.2f} s en ida y vuelta ({2 * (b - a - 0.4):.1f} s)")
    else:
        print(f"  entrada (se enciende): 0–{a:.2f} s · bucle: {a:.2f}–{b:.2f} s en ida y vuelta ({2 * (b - a):.1f} s)")
    return round(intro, 3), (round(gesto, 2) if gesto is not None else None)


def main():
    args = sys.argv[1:]
    forced = None
    if "--id" in args:
        i = args.index("--id"); forced = args[i + 1]; del args[i:i + 2]
    bucle = None
    if "--bucle" in args:
        i = args.index("--bucle"); x, y = args[i + 1].split("-"); bucle = (float(x), float(y)); del args[i:i + 2]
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
        intro, golpe = convertir(f, pid, bucle)
        lista[pid] = {"intro": intro}
        if golpe is not None:
            lista[pid]["golpe"] = golpe
            if pid[1] == "t":
                lista[pid]["susto"] = True
    with open(LISTA, "w", encoding="utf-8") as fh:
        json.dump(dict(sorted(lista.items())), fh)
        fh.write("\n")
    print(f"✓ public/pj/videos.json: {len(lista)} con vídeo.")


if __name__ == "__main__":
    main()
