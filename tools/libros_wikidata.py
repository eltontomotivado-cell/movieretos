# Cantera de libros: qué películas del juego vienen de un libro, según Wikidata (propiedad P144 «basado en»).
# Los datos de Wikidata son CC0 (se pueden usar también en una web con afiliados, al contrario que TMDB).
# Uso: python3 tools/libros_wikidata.py   → escribe docs/libros-de-peliculas.json
# Necesita query.wikidata.org en la red del entorno. Busca cada título por su nombre en español (etiqueta o alias), se
# queda con la película del mismo año (±1) y apunta la obra en la que se basa (solo libros: novelas, cuentos, teatro,
# novelas gráficas…), su autor y su año. Puede colarse algún error: se revisa antes de recomendar un libro.
import json, os, re, subprocess, sys, time, unicodedata, urllib.parse, urllib.request
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
JS = """const vm=require("vm"),fs=require("fs");const c={};vm.runInNewContext(fs.readFileSync(process.argv[1],"utf8")+";this.P=PELICULAS;this.R=RETIRADAS;this.N=typeof NUCLEO_EXTRA!=='undefined'?NUCLEO_EXTRA:[];",c);
const ret=new Set(c.R),nuc=new Set(c.N);process.stdout.write(JSON.stringify(c.P.map(f=>({id:f[0]+String(f[1]).padStart(3,"0"),s:f[0],t:f[2],y:f[3],d:f[4],g:f[6]||""})).filter(f=>!ret.has(f.id)).map(f=>({...f,pop:f.s==="az"||f.s==="ro"||nuc.has(f.id)}))));"""
pelis = json.loads(subprocess.run(["node", "-e", JS, os.path.join(RAIZ, "public/peliculas.js")], capture_output=True, text=True, check=True).stdout)

UA = "film-book-matcher/1.0"
URL = "https://query.wikidata.org/sparql"


def norm(s):
    s = unicodedata.normalize("NFD", s.lower())
    s = "".join(c for c in s if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]+", " ", s).strip()


def lit(t):
    return '"' + t.replace("\\", "\\\\").replace('"', '\\"') + '"@es'


def consulta(titulos):
    q = """SELECT ?t ?film ?fecha ?dirLabel ?obra ?obraLabel ?autorLabel ?obraFecha ?tipoLabel WHERE {
  VALUES ?t { %s }
  { ?film rdfs:label ?t } UNION { ?film skos:altLabel ?t }
  VALUES ?ft { wd:Q11424 wd:Q202866 wd:Q506240 wd:Q24869 wd:Q229390 }
  ?film wdt:P31 ?ft ; wdt:P144 ?obra .
  OPTIONAL { ?film wdt:P577 ?fecha }
  OPTIONAL { ?film wdt:P57 ?dir }
  OPTIONAL { ?obra wdt:P50 ?autor }
  OPTIONAL { ?obra wdt:P577 ?obraFecha }
  OPTIONAL { ?obra wdt:P31 ?tipo }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
}""" % " ".join(lit(t) for t in titulos)
    data = urllib.parse.urlencode({"query": q, "format": "json"}).encode()
    for intento in range(4):
        try:
            req = urllib.request.Request(URL, data=data, headers={"User-Agent": UA, "Accept": "application/sparql-results+json"})
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.load(r)["results"]["bindings"]
        except Exception as e:
            print("  reintento", intento + 1, e, file=sys.stderr)
            time.sleep(5 * (intento + 1))
    return []


v = lambda b, k: b.get(k, {}).get("value", "")
filas = []
titulos = sorted({p["t"] for p in pelis})
for i in range(0, len(titulos), 40):
    filas += consulta(titulos[i:i + 40])
    print(f"{min(i + 40, len(titulos))}/{len(titulos)} títulos, {len(filas)} filas", file=sys.stderr)
    time.sleep(1)

# Juntar por película del juego: mismo título y año ±1
NO_LIBRO = re.compile(r"película|film|serie|television|televisión|videojuego|video game|programa|episodio|personaje|character|canción|song|álbum|ópera|musical|evento|suceso|persona|ser humano|human", re.I)
res = {}
por_titulo = {}
for p in pelis:
    por_titulo.setdefault(p["t"], []).append(p)
for b in filas:
    t = v(b, "t")
    fy = v(b, "fecha")[:4]
    for p in por_titulo.get(t, []):
        if not fy or abs(int(fy) - p["y"]) > 1:
            continue
        obra = v(b, "obra")
        r = res.setdefault(p["id"], {"id": p["id"], "t": p["t"], "y": p["y"], "d": p["d"], "pop": p["pop"], "fam": "fam" in p["g"].split("+"), "obras": {}})
        o = r["obras"].setdefault(obra, {"titulo": v(b, "obraLabel"), "autores": set(), "anio": v(b, "obraFecha")[:4], "tipos": set()})
        if v(b, "autorLabel"):
            o["autores"].add(v(b, "autorLabel"))
        if v(b, "tipoLabel"):
            o["tipos"].add(v(b, "tipoLabel"))

SI = re.compile(r"^(obra literaria|obra escrita|cuento de hadas|novela gráfica|obra dramática|grupo de obras literarias|novela|novela corta|cuento|relato|libro|serie de novelas|ensayo|autobiografía|memorias|libro ilustrado|libro infantil)$", re.I)
salida = []
for r in res.values():
    obras = []
    for k, o in r["obras"].items():
        if not any(SI.match(t) for t in o["tipos"]) or re.fullmatch(r"Q\d+", o["titulo"] or ""):
            continue
        obras.append({"titulo": o["titulo"], "autores": sorted(a for a in o["autores"] if not re.fullmatch(r"Q\d+", a)), "anio": o["anio"], "tipos": sorted(o["tipos"]), "wd": k.rsplit("/", 1)[-1]})
    if obras:
        salida.append({**{k: r[k] for k in ("id", "t", "y", "d", "pop", "fam")}, "obras": obras})
salida.sort(key=lambda r: (not r["pop"], r["t"]))
dest = os.path.join(RAIZ, "docs/libros-de-peliculas.json")
json.dump(salida, open(dest, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
print(len(salida), "películas basadas en un libro (de", len(pelis), "en juego);", sum(r["pop"] for r in salida), "populares →", os.path.relpath(dest, RAIZ))
