// Copias de los datos del ranking (Fase 1, diciembre de 2026). Explicado en docs/recuperacion.md.
//
//   Sacar una copia (lee, no cambia nada):
//     COPIA_CLAVE=… node tools/copia.js saca https://movieretos.com copias/2026-12-07
//   Cargarla en una base de datos de PRUEBA (solo un servidor local: npx wrangler dev --persist-to …):
//     node tools/copia.js restaura http://127.0.0.1:8787 copias/2026-12-07
//   Marcador para una vuelta atrás en el tiempo (solo lo pide; no cambia nada):
//     COPIA_CLAVE=… node tools/copia.js marca https://movieretos.com 2026-12-06T21:00:00Z
//
// La copia es un JSON por tabla, con todas sus filas. Se lee de 2.000 en 2.000 filas. Leer filas gasta del cupo de filas
// leídas (5 millones al día en el plan gratuito), no del de escritas.
const fs = require("fs"), path = require("path");
const [orden, base, arg] = process.argv.slice(2);
const local = b => ["127.0.0.1", "localhost"].includes(new URL(b).hostname);
const uso = () => { console.error("Uso: node tools/copia.js saca|restaura|marca <servidor> <carpeta o fecha>"); process.exit(2); };
if (!orden || !base || !arg) uso();

async function pide(p) {
  const r = await fetch(base + p, { headers: { authorization: "Bearer " + (process.env.COPIA_CLAVE || "") } });
  if (r.status === 404) throw new Error("El servidor no da copias: falta el secreto COPIA_CLAVE en Cloudflare o la clave no es esa.");
  if (!r.ok) throw new Error(p + ": " + r.status + " " + (await r.text()).slice(0, 200));
  return r.json();
}

(async () => {
  if (orden === "saca") {
    if (!process.env.COPIA_CLAVE) throw new Error("Pon la clave de copias en COPIA_CLAVE (no la escribas en ningún archivo).");
    fs.mkdirSync(arg, { recursive: true });
    const idx = await pide("/api/copia");
    for (const { t, filas } of idx.tablas) {
      const todas = []; let desde = 0;
      for (;;) {
        const p = await pide(`/api/copia/tabla?t=${encodeURIComponent(t)}&desde=${desde}`);
        todas.push(...p.filas);
        if (p.siguiente == null) break;
        desde = p.siguiente;
      }
      fs.writeFileSync(path.join(arg, t + ".json"), JSON.stringify(todas));
      console.log(`${t}: ${todas.length} filas${todas.length !== filas ? ` (el índice decía ${filas}: han entrado votos mientras se copiaba)` : ""}`);
    }
    fs.writeFileSync(path.join(arg, "_indice.json"), JSON.stringify({ ...idx, servidor: new URL(base).hostname }, null, 2));
    console.log("Copia en", arg);
  } else if (orden === "restaura") {
    if (!local(base)) throw new Error("Solo se restaura en un servidor local de prueba. Nunca en movieretos.com.");
    const tablas = fs.readdirSync(arg).filter(f => f.endsWith(".json") && !f.startsWith("_"));
    for (const f of tablas) {
      const t = f.slice(0, -5), filas = JSON.parse(fs.readFileSync(path.join(arg, f), "utf8"));
      for (let i = 0; i < filas.length || i === 0; i += 500) {
        const r = await fetch(base + "/api/_restaura", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ t, filas: filas.slice(i, i + 500), vaciar: i === 0 }) });
        if (!r.ok) throw new Error(t + ": " + r.status + " " + (await r.text()).slice(0, 200));
        if (!filas.length) break;
      }
      console.log(`${t}: ${filas.length} filas`);
    }
    const r = await fetch(base + "/api/_restaura/fin", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
    console.log("Restaurada:", JSON.stringify((await r.json()).totals));
  } else if (orden === "marca") {
    console.log(JSON.stringify(await pide("/api/copia/marca?t=" + encodeURIComponent(arg)), null, 2));
  } else uso();
})().catch(e => { console.error(e.message); process.exit(1); });
