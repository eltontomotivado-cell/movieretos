#!/usr/bin/env node
/* Mide cuánto gasta cada operación del servidor (filas escritas y leídas de SQLite, peticiones al Durable Object y
   latencia) contra una copia LOCAL del servidor (`npx wrangler dev`). Nunca contra producción: se niega si la dirección
   no es local.

     node tools/medir.js [http://127.0.0.1:8787] [--json salida.json]

   Necesita las rutas de medida que el servidor solo atiende en local: GET /api/_gasto (filas del RankingStore) y
   GET /api/sala/ABCD/filas (escrituras de una sala). Las filas de la sala se cuentan por operación de almacenamiento
   (put, setAlarm, deleteAll): Cloudflare factura cada una como al menos una fila.
   Cada escenario usa su propia IP simulada (cabecera cf-connecting-ip, que en local llega tal cual; en producción la
   pone Cloudflare y no se puede falsear), para que los límites de un escenario no se mezclen con los de otro. */
const BASE = (process.argv.find(a => /^https?:\/\//.test(a)) || "http://127.0.0.1:8787").replace(/\/$/, "");
const host = new URL(BASE).hostname;
if (!["127.0.0.1", "localhost"].includes(host)) { console.error("Solo contra un servidor local."); process.exit(2); }
const OUT = (() => { const i = process.argv.indexOf("--json"); return i > 0 ? process.argv[i + 1] : null; })();

const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => "abcdefghijklmnopqrstuvwxyz0123456789"[b % 36]).join("");
const gasto = async () => (await fetch(BASE + "/api/_gasto")).json();
async function post(path, body, ip) {
  const t0 = performance.now();
  const r = await fetch(BASE + path, { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip }, body: JSON.stringify(body) });
  const ms = performance.now() - t0;
  let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, j, ms };
}
// Un cuadro de eliminatorias válido con las películas dadas (la primera gana siempre si «gana» está puesta)
function cuadro(films, gana) {
  let alive = films.slice(), duels = [];
  while (alive.length > 1) {
    const next = [];
    for (let i = 0; i < alive.length; i += 2) {
      let [a, b] = [alive[i], alive[i + 1]];
      if (b === gana) [a, b] = [b, a];
      duels.push(a + ">" + b); next.push(a);
    }
    alive = next;
  }
  return duels;
}
// 64 películas en juego (sin retiradas), de public/peliculas.js
const FILMS = (() => {
  const src = require("fs").readFileSync(require("path").join(__dirname, "..", "public", "peliculas.js"), "utf8");
  const { PELICULAS, RETIRADAS } = new Function(src + ";return {PELICULAS, RETIRADAS: typeof RETIRADAS === 'undefined' ? [] : RETIRADAS}")();
  const ret = new Set(RETIRADAS);
  return PELICULAS.map(p => p[0] + String(p[1]).padStart(3, "0")).filter(id => !ret.has(id)).slice(0, 64);
})();
const TOP = FILMS[63], TOP2 = FILMS[62];
const PJS = ["pa001", "pa002", "pa003", "pa004", "pa005", "pa006", "pa007", "pa008"];

async function escenario(nombre, fn) {
  const a = await gasto(); const t0 = performance.now();
  const extra = (await fn()) || {};
  const b = await gasto();
  const r = { nombre, filasEscritas: b.w - a.w, filasLeidas: b.r - a.r, peticionesDO: b.req - a.req, ms: Math.round(performance.now() - t0), ...extra };
  console.log(JSON.stringify(r));
  return r;
}

async function torneo16(ip, films = FILMS.slice(0, 16), gana, pausaMs = 0) {
  const id = "t" + rnd(12), key = rnd(24), duels = cuadro(films, gana), lat = [], st = {};
  for (let i = 1; i <= duels.length; i++) {
    const r = await post("/api/torneo", { id, key, at: Date.now(), deck: "all", size: 16, duels: duels.slice(0, i) }, ip);
    lat.push(r.ms); st[r.status] = (st[r.status] || 0) + 1;
    if (pausaMs) await new Promise(ok => setTimeout(ok, pausaMs));
  }
  return { id, key, duels, lat, st };
}

(async () => {
  const res = [];
  let T;
  res.push(await escenario("Batalla de 16 (15 votos, como el móvil: el cuadro entero cada vez)", async () => {
    T = await torneo16("10.0.0.1");
    return { latenciaMediaMs: +(T.lat.reduce((a, b) => a + b, 0) / T.lat.length).toFixed(1), respuestas: T.st };
  }));
  res.push(await escenario("Reenviar el mismo torneo (reintento)", async () => {
    const r = await post("/api/torneo", { id: T.id, key: T.key, at: Date.now(), deck: "all", size: 16, duels: T.duels }, "10.0.0.1");
    return { status: r.status };
  }));
  res.push(await escenario("Deshacer el último voto (la final)", async () => {
    const r = await post("/api/torneo", { id: T.id, key: T.key, at: Date.now(), deck: "all", size: 16, duels: T.duels.slice(0, 14) }, "10.0.0.1");
    return { status: r.status };
  }));
  res.push(await escenario("Volver a votar la final", async () => {
    const r = await post("/api/torneo", { id: T.id, key: T.key, at: Date.now(), deck: "all", size: 16, duels: T.duels }, "10.0.0.1");
    return { status: r.status };
  }));
  res.push(await escenario("Reto del día: un resultado", async () => {
    const d = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
    const r = await post("/api/reto", { day: d, kind: "neon", v: 12, who: rnd(12) }, "10.0.0.2");
    return { status: r.status };
  }));
  res.push(await escenario("Matar, besar o casar: una ronda", async () => {
    const r = await post("/api/pj/mbc", { rid: "m" + rnd(12), v: ["pa001", "pa002", "pa003"] }, "10.0.0.3");
    return { status: r.status };
  }));
  res.push(await escenario("Batalla de personajes de 8 (7 votos)", async () => {
    const id = "t" + rnd(12), key = rnd(24), duels = cuadro(PJS), st = {};
    for (let i = 1; i <= duels.length; i++) { const r = await post("/api/pj/torneo", { id, key, at: Date.now(), kind: "g", size: 8, duels: duels.slice(0, i) }, "10.0.0.4"); st[r.status] = (st[r.status] || 0) + 1; }
    return { respuestas: st };
  }));
  // Abuso 1: deshacer y rehacer el mismo voto sin parar desde una sola conexión (a 39 por minuto no salta el límite por minuto)
  res.push(await escenario("Abuso: deshacer y rehacer 120 veces desde una conexión", async () => {
    const t = await torneo16("10.0.0.5"); const st = {};
    for (let i = 0; i < 120; i++) {
      const r = await post("/api/torneo", { id: t.id, key: t.key, at: Date.now(), deck: "all", size: 16, duels: t.duels.slice(0, i % 2 ? 15 : 14) }, "10.0.0." + (6 + Math.floor(i / 39)));
      st[r.status] = (st[r.status] || 0) + 1;
    }
    return { respuestas: st, nota: "cambia de IP cada 39 envíos para no chocar con el límite de 40 por minuto, que en producción se esquiva esperando" };
  }));
  // Abuso 2: amañar: 30 torneos de 16 en los que gana siempre la misma película, desde una sola conexión
  res.push(await escenario("Abuso: 30 torneos amañados para la misma película desde una conexión", async () => {
    const before = await (await fetch(BASE + "/api/ranking")).json();
    const st = {}; const pool = FILMS.slice(0, 63);
    for (let n = 0; n < 30; n++) {
      const films = [...pool].sort(() => Math.random() - 0.5).slice(0, 15).concat(TOP).sort(() => Math.random() - 0.5);
      const t = await torneo16("10.1." + Math.floor(n / 2) + ".9", films, TOP);   // 2 torneos por IP: 30 envíos por minuto, por debajo de 40
      for (const [k, v] of Object.entries(t.st)) st[k] = (st[k] || 0) + v;
    }
    const after = await (await fetch(BASE + "/api/ranking")).json();
    const f = (d) => (d.films || []).find(x => x[0] === TOP) || [TOP, 1500, 0, 0, 0];
    return { respuestas: st, objetivo_antes: f(before).slice(1, 5), objetivo_despues: f(after).slice(1, 5), nota: "15 IPs distintas (2 torneos cada una)" };
  }));
  res.push(await escenario("Abuso: lo mismo desde UNA sola IP, a ritmo de 39 por minuto (60 votos)", async () => {
    const st = {}; const ip = "10.2.0.1"; const before = await (await fetch(BASE + "/api/ranking")).json();
    for (let n = 0; n < 4; n++) {
      const films = FILMS.slice(16, 31).concat(TOP2);
      const t = await torneo16(ip, films.sort(() => Math.random() - 0.5), TOP2, 1550);   // 39 por minuto
      for (const [k, v] of Object.entries(t.st)) st[k] = (st[k] || 0) + v;
    }
    const after = await (await fetch(BASE + "/api/ranking")).json();
    const f = (d) => (d.films || []).find(x => x[0] === TOP2) || [TOP2, 1500, 0, 0, 0];
    return { respuestas: st, objetivo_antes: f(before).slice(1, 5), objetivo_despues: f(after).slice(1, 5) };
  }));

  // Sala: una batalla de 16 con el anfitrión y tres jugadores
  const sala = async (code, fn) => {
    const ws = [];
    const open = (m) => new Promise((ok, ko) => { const w = new WebSocket(BASE.replace("http", "ws") + "/api/sala/" + code + "/ws"); w.onopen = () => { w.send(JSON.stringify(m)); ok(w); }; w.onerror = ko; ws.push(w); });
    const filas0 = await (await fetch(BASE + "/api/sala/" + code + "/filas")).json();
    const t0 = performance.now();
    await fn(open);
    await new Promise(r => setTimeout(r, 2500));   // deja que la sala guarde lo último
    const filas1 = await (await fetch(BASE + "/api/sala/" + code + "/filas")).json();
    ws.forEach(w => { try { w.close(); } catch {} });
    const d = {}; for (const k of Object.keys(filas1)) if (typeof filas1[k] === "number") d[k] = filas1[k] - (filas0[k] || 0);
    return { escriturasSala: (d.put || 0) + (d.alarm || 0) + (d.del || 0), detalle: d, ms: Math.round(performance.now() - t0) };
  };
  const pausa = ms => new Promise(r => setTimeout(r, ms));
  res.push(await escenario("Sala: batalla de 16 con 3 móviles votando", async () => {
    const code = "M" + "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[Math.floor(Math.random() * 26)] + "QZ";
    return sala(code, async (open) => {
      const h = await open({ t: "hello", role: "host", key: rnd(24), name: "Ana" });
      await pausa(300);
      const ps = []; for (let i = 0; i < 3; i++) ps.push(await open({ t: "hello", pid: rnd(12), name: "J" + i }));
      await pausa(300);
      const duels = cuadro(FILMS.slice(0, 16));
      for (let i = 0; i < duels.length; i++) {
        const [a, b] = duels[i].split(">"), id = "d" + i;
        h.send(JSON.stringify({ t: "duel", id, a, b, idx: i, total: 15, secs: 0 }));
        await pausa(150);
        ps.forEach((p, k) => p.send(JSON.stringify({ t: "vote", id, c: k % 2 })));
        h.send(JSON.stringify({ t: "hostvote", id, c: 0 }));
        await pausa(400);
        h.send(JSON.stringify({ t: "result", id, w: a }));
        await pausa(700);   // el cartel del resultado y el siguiente duelo
      }
      h.send(JSON.stringify({ t: "champ", id: duels[14].split(">")[0] }));
    });
  }));
  res.push(await escenario("Abuso: sala con el anfitrión mandando «idle» distinto 5 veces por segundo durante 20 s", async () => {
    const code = "N" + "ABCDEFGHIJKLMNOPQRSTUVWXYZ"[Math.floor(Math.random() * 26)] + "QZ";
    return sala(code, async (open) => {
      const h = await open({ t: "hello", role: "host", key: rnd(24), name: "X" });
      for (let i = 0; i < 100; i++) { h.send(JSON.stringify({ t: "idle", m: "x" + i })); await pausa(200); }
    });
  }));
  if (OUT) require("fs").writeFileSync(OUT, JSON.stringify({ base: BASE, fecha: new Date().toISOString(), res }, null, 2));
})().catch(e => { console.error(e); process.exit(1); });
