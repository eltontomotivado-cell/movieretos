// Pruebas de regresión del servidor (Fase 1, diciembre de 2026): presupuesto de Cloudflare e integridad del ranking.
// Solo contra un servidor LOCAL (npx wrangler dev): hacen abusos a propósito y nunca se lanzan contra movieretos.com.
//   BASE=http://127.0.0.1:8787 node --test tools/pruebas/servidor.test.js
// Las conexiones distintas se simulan con la cabecera cf-connecting-ip, que wrangler dev respeta.
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs"), path = require("path");

const BASE = process.env.BASE || "http://127.0.0.1:8787";
const host = new URL(BASE).hostname;
if (!["127.0.0.1", "localhost"].includes(host)) { console.error("Estas pruebas solo se lanzan contra un servidor local."); process.exit(2); }

// Películas en juego y retiradas (de public/peliculas.js)
const src = fs.readFileSync(path.join(__dirname, "..", "..", "public", "peliculas.js"), "utf8");
const g = {}; new Function("g", src.replace(/^const (\w+)/gm, "g.$1") )(g);
const RET = new Set(g.RETIRADAS || []);
const ALL = g.PELICULAS.map(p => p[0] + String(p[1]).padStart(3, "0"));
const VIVAS = ALL.filter(id => !RET.has(id));
const RETIRADA = ALL.find(id => RET.has(id));

const rnd = () => Math.random().toString(36).slice(2, 10);
const corrida = rnd().slice(0, 4);   // para no chocar con lo de otra vuelta en el mismo servidor
const KEY = () => "k" + rnd() + rnd() + rnd();
const TID = () => "t" + rnd() + rnd();
let ipN = 0;
const ip4 = () => `10.${(ipN >> 8) & 255}.${ipN++ & 255}.${7 + (parseInt(corrida, 36) % 200)}`;
// Varias conexiones de la misma «fuente» (mismo bloque IPv6 /56, distinto /64): pasan el límite por conexión pero no el de la fuente
let v6N = 0;
const bloque56 = () => { const b = (v6N++ * 7 + parseInt(corrida, 36)) & 0xffff; return i => `2001:db8:${b.toString(16)}:${(i & 0xff).toString(16)}::1`; };

async function post(p, body, ip) {
  const r = await fetch(BASE + p, { method: "POST", headers: { "content-type": "application/json", "cf-connecting-ip": ip }, body: JSON.stringify(body) });
  let j = null; try { j = await r.json(); } catch {}
  return { status: r.status, j };
}
async function ranking() {
  const r = await fetch(BASE + "/api/ranking?x=" + rnd()); // el borde no guarda copia en local
  const d = await r.json();
  const m = new Map(d.films.map(f => [f[0], { elo: f[1], w: f[2], l: f[3], titles: f[4], finals: f[5] }]));
  return { d, of: id => m.get(id) || { elo: 1500, w: 0, l: 0, titles: 0, finals: 0 } };
}
async function gasto() { try { const r = await fetch(BASE + "/api/_gasto"); return r.ok ? await r.json() : null; } catch { return null; } }

// Un cuadro de eliminatoria completo en el que gana siempre la primera de cada pareja (la «favorita» va en ids[0])
function cuadro(ids) {
  const duels = []; let ronda = ids.slice();
  while (ronda.length > 1) { const sig = []; for (let i = 0; i < ronda.length; i += 2) { duels.push(ronda[i] + ">" + ronda[i + 1]); sig.push(ronda[i]); } ronda = sig; }
  return duels;
}
const baraja = (a, n) => { const c = a.slice(); for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c.slice(0, n); };
// Partida como la juega el móvil: manda el torneo entero tras cada voto
async function juega(ids, ip, opts = {}) {
  const id = TID(), key = KEY(), duels = cuadro(ids), res = [];
  for (let i = 1; i <= duels.length; i++) res.push(await post("/api/torneo", { id, key, at: Date.now(), deck: "all", size: ids.length, duels: duels.slice(0, i) }, typeof ip === "function" ? ip(i) : ip));
  return { id, key, duels, res };
}

test("una partida legítima de 16 termina y cuenta entera", async () => {
  const ids = baraja(VIVAS, 16), antes = await ranking();
  const { res } = await juega(ids, ip4());
  assert.deepStrictEqual(res.map(r => r.status), Array(15).fill(200));
  const despues = await ranking();
  assert.strictEqual(despues.of(ids[0]).titles, antes.of(ids[0]).titles + 1, "la campeona suma un título");
  assert.strictEqual(despues.of(ids[0]).w, antes.of(ids[0]).w + 4, "la campeona gana 4 duelos");
  assert.strictEqual(despues.d.totals.duels, antes.d.totals.duels + 15);
});

test("reenviar el mismo torneo no escribe ni cambia nada (reintentos, doble envío)", async () => {
  const ids = baraja(VIVAS, 8), ip = ip4();
  const t = await juega(ids, ip);
  const g0 = await gasto(), r0 = await ranking();
  for (let i = 0; i < 3; i++) assert.strictEqual((await post("/api/torneo", { id: t.id, key: t.key, at: Date.now(), deck: "all", size: 8, duels: t.duels }, ip)).status, 200);
  const g1 = await gasto(), r1 = await ranking();
  // (el gasto total también lleva la escritura periódica del propio gasto: se mira solo lo de los votos)
  if (g0 && g1 && g0.p) assert.strictEqual((g1.p.votos || 0) - (g0.p.votos || 0), 0, "ninguna fila escrita");
  else if (g0 && g1) assert.ok(g1.w - g0.w <= 2, "ninguna fila escrita por los votos");
  for (const id of ids) assert.deepStrictEqual(r1.of(id), r0.of(id));
});

test("deshacer devuelve el Elo exacto y rehacer lo vuelve a poner", async () => {
  const ids = baraja(VIVAS, 8), ip = ip4();
  const t = await juega(ids, ip);
  const r0 = await ranking();
  await post("/api/torneo", { id: t.id, key: t.key, at: Date.now(), deck: "all", size: 8, duels: t.duels.slice(0, 6) }, ip);
  const r1 = await ranking();
  assert.strictEqual(r1.of(ids[0]).titles, r0.of(ids[0]).titles - 1);
  assert.strictEqual(r1.of(ids[0]).w, r0.of(ids[0]).w - 1);
  await post("/api/torneo", { id: t.id, key: t.key, at: Date.now(), deck: "all", size: 8, duels: t.duels }, ip);
  const r2 = await ranking();
  for (const id of ids) { assert.ok(Math.abs(r2.of(id).elo - r0.of(id).elo) < 0.2, id); assert.strictEqual(r2.of(id).w, r0.of(id).w); }
});

test("solo quien tiene la clave puede tocar su torneo", async () => {
  const ids = baraja(VIVAS, 8), ip = ip4();
  const t = await juega(ids, ip);
  const r = await post("/api/torneo", { id: t.id, key: KEY(), at: Date.now(), deck: "all", size: 8, duels: t.duels.slice(0, 2) }, ip4());
  assert.strictEqual(r.status, 403);
});

test("deshacer gasta presupuesto: una fuente no puede deshacer y rehacer sin fin (SRV-2)", async () => {
  const ids = baraja(VIVAS, 8), f = bloque56();
  const t = await juega(ids, f(0));
  let rechazado = 0;
  for (let i = 0; i < 70; i++) {
    const a = await post("/api/torneo", { id: t.id, key: t.key, at: Date.now(), deck: "all", size: 8, duels: t.duels.slice(0, 6) }, f(1 + (i % 200)));
    const b = await post("/api/torneo", { id: t.id, key: t.key, at: Date.now(), deck: "all", size: 8, duels: t.duels }, f(1 + (i % 200)));
    if (a.status === 429 || b.status === 429) { rechazado = i; break; }
  }
  assert.ok(rechazado > 0 && rechazado <= 61, "a partir de unas 60 vueltas por hora se corta (se cortó en " + rechazado + ")");
});

test("una fuente no puede amañar el ranking: topes de victorias y títulos por película y día (SEC-1)", async () => {
  const f = bloque56(), favorita = baraja(VIVAS, 1)[0], antes = await ranking();
  for (let n = 0; n < 12; n++) {
    const resto = baraja(VIVAS.filter(x => x !== favorita), 7);
    await juega([favorita, ...resto], i => f(n * 8 + i));
  }
  const despues = await ranking();
  const w = despues.of(favorita).w - antes.of(favorita).w, t = despues.of(favorita).titles - antes.of(favorita).titles;
  assert.ok(w <= 10, "como mucho 10 victorias al día de una fuente (fueron " + w + ")");
  assert.ok(t <= 2, "como mucho 2 títulos al día de una fuente (fueron " + t + ")");
});

test("en una batalla de 512 la campeona gana sus 9 duelos y el título", async () => {
  const ids = baraja(VIVAS, 512), antes = await ranking();
  const r = await post("/api/torneo", { id: TID(), key: KEY(), at: Date.now(), deck: "all", size: 512, duels: cuadro(ids) }, ip4());
  assert.strictEqual(r.status, 200, JSON.stringify(r.j));
  const despues = await ranking(), c = ids[0];
  assert.strictEqual(despues.of(c).w - antes.of(c).w, 9, "las 9 victorias de la campeona cuentan");
  assert.strictEqual(despues.of(c).titles - antes.of(c).titles, 1, "y su título también");
});

test("las batallas de personajes de Infantil se aceptan (no tienen género)", async () => {
  const pjsrc = fs.readFileSync(path.join(__dirname, "..", "..", "public", "personajes.js"), "utf8");
  const inf = [...pjsrc.matchAll(/^\["(pi\d{3})"/gm)].map(x => x[1]);
  assert.ok(inf.length >= 8, "hay personajes de Infantil");
  const ids = baraja(inf, 8);
  const r = await post("/api/pj/torneo", { id: TID(), key: KEY(), at: Date.now(), kind: "g", size: 8, duels: cuadro(ids) }, ip4());
  assert.strictEqual(r.status, 200, JSON.stringify(r.j));
  const p = await post("/api/pj/torneo", { id: TID(), key: KEY(), at: Date.now(), kind: "g", size: 8, duels: cuadro(["pi999", ...ids.slice(1)]) }, ip4());
  assert.strictEqual(p.status, 422, "un personaje que no existe sigue rechazándose");
});

test("una película que no existe se rechaza (no basta con un cuadro coherente)", async () => {
  const ids = baraja(VIVAS, 7);
  const duels = cuadro(["az999", ...ids]);
  const r = await post("/api/torneo", { id: TID(), key: KEY(), at: Date.now(), deck: "all", size: 8, duels: duels.slice(0, 1) }, ip4());
  assert.strictEqual(r.status, 422);
});

test("las películas retiradas no suben en la clasificación", { skip: !RETIRADA }, async () => {
  const ids = [RETIRADA, ...baraja(VIVAS, 7)], antes = await ranking();
  const t = await juega(ids, ip4());
  assert.ok(t.res.every(r => r.status === 200), "la partida se guarda igual");
  const despues = await ranking();
  assert.strictEqual(despues.of(RETIRADA).w, antes.of(RETIRADA).w);
  assert.strictEqual(despues.of(RETIRADA).titles, antes.of(RETIRADA).titles);
});

test("envíos simultáneos del mismo torneo no duplican nada", async () => {
  const ids = baraja(VIVAS, 8), ip = ip4(), id = TID(), key = KEY(), duels = cuadro(ids), antes = await ranking();
  await Promise.all(Array.from({ length: 10 }, (_, i) => post("/api/torneo", { id, key, at: Date.now(), deck: "all", size: 8, duels: duels.slice(0, 1 + (i % 7)) }, ip)));
  await post("/api/torneo", { id, key, at: Date.now(), deck: "all", size: 8, duels }, ip);
  const despues = await ranking();
  assert.strictEqual(despues.of(ids[0]).w - antes.of(ids[0]).w, 3);
  assert.strictEqual(despues.of(ids[0]).titles - antes.of(ids[0]).titles, 1);
  assert.strictEqual(despues.d.totals.duels - antes.d.totals.duels, 7);
});

test("invariantes del ranking: el Elo suma cero y ganadas = perdidas = duelos", async () => {
  const { d } = await ranking();
  const w = d.films.reduce((a, f) => a + f[2], 0), l = d.films.reduce((a, f) => a + f[3], 0);
  const elo = d.films.reduce((a, f) => a + (f[1] - 1500), 0);
  assert.strictEqual(w, l);
  assert.strictEqual(w, d.totals.duels);
  assert.ok(Math.abs(elo) < d.films.length * 0.06, "suma de Elo " + elo.toFixed(2));
});

test("cerca del límite diario, los votos esperan (503 con cuándo volver) y la clasificación se sigue viendo", async (t) => {
  const g0 = await gasto();
  if (!g0 || !g0.partidas) return t.skip("este servidor no tiene presupuesto por partidas");
  const falta = g0.partidas.votos - (g0.p.votos || 0);
  await fetch(BASE + "/api/_gasto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ p: "votos", w: falta }) });
  try {
    const r = await post("/api/torneo", { id: TID(), key: KEY(), at: Date.now(), deck: "all", size: 8, duels: cuadro(baraja(VIVAS, 8)).slice(0, 1) }, ip4());
    assert.strictEqual(r.status, 503);
    assert.strictEqual(r.j && r.j.degradado, true);
    assert.strictEqual((await fetch(BASE + "/api/ranking")).status, 200);
    assert.strictEqual((await post("/api/reto", { day: new Date().toISOString().slice(0, 10), kind: "duel", v: 1, who: "p" + rnd() + rnd() }, ip4())).status, 200, "el Reto tiene su propia partida");
  } finally {
    await fetch(BASE + "/api/_gasto", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ p: "votos", w: -falta }) });
  }
});

test("una misma fuente no puede abrir salas sin fin", async () => {
  const f = bloque56();
  const abre = (code, i) => new Promise(res => {
    const ws = new WebSocket(BASE.replace(/^http/, "ws") + `/api/sala/${code}/ws`, { headers: { "cf-connecting-ip": f(i) } });
    let out = "ok"; const fin = () => { try { ws.close(); } catch {} res(out); };
    ws.onopen = () => ws.send(JSON.stringify({ t: "hello", role: "host", key: KEY(), name: "Prueba" }));
    ws.onmessage = e => { const m = JSON.parse(e.data); if (m.t === "error") { out = m.e; fin(); } else if (m.t === "state") fin(); };
    ws.onerror = () => { out = "error"; fin(); };
    setTimeout(fin, 4000);
  });
  const L = "ABCDEFGHIJKLMNOPQRSTUVWXYZ", r = [];
  for (let i = 0; i < 22; i++) r.push(await abre("Q" + L[(parseInt(corrida, 36) + v6N) % 26] + L[(i * 3 + v6N) % 26] + L[(parseInt(corrida, 36) >> 3) % 26], i));
  assert.ok(r.includes("cupo"), "a partir de la sala 21 del día se dice que no: " + r.join(","));
  assert.ok(r.slice(0, 20).every(x => x === "ok"), "las 20 primeras se abren: " + r.join(","));
});
