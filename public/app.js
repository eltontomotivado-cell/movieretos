
(function(){
"use strict";

/* ================= Datos ================= */
const RAW = (typeof PELICULAS !== "undefined" ? PELICULAS : []);
const FILMS = RAW.map(([s,n,t,y,d,o,g]) => ({id: s + String(n).padStart(3,"0"), s, n, t, y, d, o, g: typeof g === "string" && g ? g.split("+") : []}));
/* Películas retiradas (ver RETIRADAS en peliculas.js): siguen existiendo para que el ranking y las partidas guardadas no se rompan, pero no juegan */
const RETIRED = new Set(typeof RETIRADAS !== "undefined" ? RETIRADAS : []);
/* Populares (el «núcleo»): las series Azul y Rosa y NUCLEO_EXTRA. En cada sorteo, una popular sale el triple que una que no lo es. */
const CORE_EXTRA = new Set(typeof NUCLEO_EXTRA !== "undefined" ? NUCLEO_EXTRA : []);
/* Recomendadas por el videoclub (RECOMENDADAS en peliculas.js: id → la frase de Diego). Estrella en la cinta y tarjeta en la ficha,
   pero nunca mientras se vota (duelos de la Batalla, voto en la sala, duelo del día del Reto), para no influir. */
const RECOM = typeof RECOMENDADAS !== "undefined" && RECOMENDADAS && typeof RECOMENDADAS === "object" && !Array.isArray(RECOMENDADAS) ? RECOMENDADAS : {};
const CORE_PESO = 3;
/* Parte del sorteo que toca a las populares, según cuántas hay de cada clase: con el triple de peso, si son 615 de 957, el 84 %. */
const coreShare = (nc, nr) => nc + nr ? CORE_PESO * nc / (CORE_PESO * nc + nr) : 0;
/* Descubrimientos del videoclub: los de la colección «im» y los que Diego apunta en DESCUBRIMIENTOS (peliculas.js). Pegatina en la
   cinta y una línea en la ficha, con las mismas reglas que la estrella: nunca mientras se vota. */
const DESCUB = new Set(typeof DESCUBRIMIENTOS !== "undefined" && Array.isArray(DESCUBRIMIENTOS) ? DESCUBRIMIENTOS : []);
const isDesc = f => !!f && (f.s === "im" || DESCUB.has(f.id));
const isCore = id => { const f = BY_ID[id]; return !!f && (f.s === "az" || f.s === "ro" || CORE_EXTRA.has(id)); };
const BY_ID = Object.create(null);
FILMS.forEach(f => { BY_ID[f.id] = f; });
const SERIES = {az:"Serie Azul", am:"Serie Amarilla", ve:"Serie Verde", ro:"Serie Rosa", "in":"Colección Infantil", nu:"Colección Estrenos", gr:"Colección Grandes", es:"Colección Cine español", im:"Colección Descubrimientos"};
const SERIES_KEYS = Object.keys(SERIES).filter(k => FILMS.some(f => f.s === k));
function normSeries(v){
  if(Array.isArray(v)){ const a = SERIES_KEYS.filter(k => v.includes(k)); return a.length ? a : SERIES_KEYS.slice(); }
  if(typeof v === "string" && v.includes("+")) return normSeries(v.split("+"));
  if(!v || v === "all") return SERIES_KEYS.slice();
  return SERIES_KEYS.includes(v) ? [v] : SERIES_KEYS.slice();
}
function deckIds(v){
  // Si una película está en dos series, entra una sola vez (no puede jugar contra sí misma).
  const set = normSeries(v), seen = new Set(), out = [];
  for(const f of FILMS){
    if(!set.includes(f.s) || RETIRED.has(f.id)) continue;
    const key = f.t.toLowerCase() + "|" + f.y;
    if(seen.has(key)) continue;
    seen.add(key); out.push(f.id);
  }
  return out;
}
function deckCode(v){ return normSeries(v).join("+"); }
const SIZES = [8,16,32,64,128,256,512];
const MUNDIAL = {cl:"Mundial de los clásicos","70":"Mundial de los 70","80":"Mundial de los 80","90":"Mundial de los 90","00":"Mundial de los 2000","10":"Mundial de los 2010","20":"Mundial de los 2020"};
const BATTLE_OF = {fam:"Batalla en familia", ani:"Batalla de animación", com:"Batalla de comedias", acc:"Batalla de acción y aventura", mie:"Batalla de miedo", rom:"Batalla romántica", cf:"Batalla de ciencia ficción", dra:"Batalla de dramas", his:"Batalla de historia", cri:"Batalla de crimen", mus:"Batalla musical"};
/* Dos mazos: Normal (todas las películas en juego, también las de la colección Infantil) e Infantil (todas las aptas para niños) */
const nPl = (n, uno, varios) => n + " " + (n === 1 ? uno : varios);
const salirCuenta = n => n ? (n === 1 ? "El duelo jugado ya cuenta" : `Los ${n} duelos jugados ya cuentan`) + " en la clasificación." : "Todavía no has jugado ningún duelo.";
const AUDIENCES = [["normal","Normal","Las películas de siempre"],["fam","Infantil","Para jugar con niños"]];
const audOf = su => su && su.theme === "fam" ? "fam" : "normal";
function poolFor(su){
  const kids = audOf(su) === "fam";
  return deckIds("all").filter(id => !kids || BY_ID[id].g.includes("fam"));
}
function battleName(g){
  if(g.noche) return "¿Qué vemos esta noche?";
  if(g.theme === "fam") return "Batalla infantil";
  // Partidas guardadas de antes, con temática o década
  if(g.theme && BATTLE_OF[g.theme]) return BATTLE_OF[g.theme];
  if(g.decade && MUNDIAL[g.decade]) return MUNDIAL[g.decade];
  return "Batalla";
}
function filterPicker(su, act){
  const cur = audOf(su);
  return `<div><span class="field-label">¿Qué películas?</span><div class="aud">${AUDIENCES.map(([k,n,d]) => `<button class="aud-opt aud-${k}" data-act="${act}-theme" data-v="${k}" aria-pressed="${cur===k}"><b>${n}</b><span>${d}</span></button>`).join("")}</div></div>`;
}
const SECS_PER_DUEL = 20;

/* ================= Utilidades ================= */
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function rnd(n){ try{ const a=new Uint32Array(1); crypto.getRandomValues(a); return a[0]%n; }catch(e){ return Math.floor(Math.random()*n); } }
function shuffle(arr){ const a=arr.slice(); for(let i=a.length-1;i>0;i--){ const j=rnd(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function uid(){ return "t" + Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
function lsGet(k, d){
  try{
    const v = localStorage.getItem(k); if(v == null) return d;
    const x = JSON.parse(v);
    // Si se esperaba un objeto o una lista y lo guardado es otra cosa (versión antigua, dato roto), se ignora
    if(Array.isArray(d) && !Array.isArray(x)) return d;
    if(d && typeof d === "object" && !Array.isArray(d) && (!x || typeof x !== "object" || Array.isArray(x))) return d;
    return x;
  }catch(e){ return d; }
}
function lsSet(k, v){ try{ localStorage.setItem(k, JSON.stringify(v)); }catch(e){} }
function lsDel(k){ try{ localStorage.removeItem(k); }catch(e){} }
function vibrate(p){ try{ navigator.vibrate && navigator.vibrate(p); }catch(e){} }
const reduceMotion = () => { try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch(e){ return false; } };
/* ---------- Uso anónimo (noviembre de 2026; el servidor, en src/uso.js) ----------
   Para saber qué se juega y qué se rompe sin seguir a nadie: se cuentan sucesos sueltos («se ha empezado una batalla»,
   «se ha terminado el reto», «ha saltado este error») y cada rato se mandan las sumas a /api/uso. No llevan ningún
   identificador ni se guarda nada en el móvil: no se puede saber de quién son ni cuánta gente distinta hay.
   Quien tiene activado «No rastrear» (o Global Privacy Control) no cuenta. Si el envío falla, se pierde y no pasa nada. */
const USO = {buf:{}, err:[], t:0, nerr:0, salas:new Set(), off:(() => { try{ return navigator.doNotTrack === "1" || navigator.globalPrivacyControl === true; }catch(e){ return false; } })()};
function cuenta(k){
  if(USO.off) return;
  USO.buf[k] = (USO.buf[k] || 0) + 1;
  if(!USO.t) USO.t = setTimeout(usoEnvia, 60000);
}
function cuentaErr(msg){ if(USO.off || USO.nerr >= 3) return; USO.nerr++; USO.err.push(String(msg || "Error").slice(0, 140)); cuenta("error"); }
function usoEnvia(){
  clearTimeout(USO.t); USO.t = 0;
  if(!Object.keys(USO.buf).length) return;
  const body = JSON.stringify({e:USO.buf, x:USO.err}); USO.buf = {}; USO.err = [];
  try{ if(navigator.sendBeacon && navigator.sendBeacon("/api/uso", new Blob([body], {type:"application/json"}))) return; }catch(e){}
  try{ fetch("/api/uso", {method:"POST", headers:{"content-type":"application/json"}, body, keepalive:true}).catch(() => {}); }catch(e){}
}
/* Las partidas que llegan al final se cuentan solas, mirando las máquinas de estado (vigilarEstados) */
const USO_FIN = {batalla:["campeona", "batalla.fin"], personajes:["campeón", "pj.fin"], creativo:["end", "creativo.fin"], cartelera:["end", "cartelera.fin"], mbc:["end", "mbc.fin"]};
function usoEstado(k, de, a){
  const f = USO_FIN[k];
  if(f){
    if(a !== f[0]) return;
    if(k === "batalla"){ const g = S.game; if(!g || g.noche || g.finContada) return; g.finContada = 1; }
    cuenta(f[1]);
  }
  else if(k === "reto" && de === "jugando" && (a === "terminado" || a === "votado")) cuenta("reto.fin");   // el comienzo lo cuenta retoState
}
window.addEventListener("pagehide", usoEnvia);
document.addEventListener("visibilitychange", () => { if(document.hidden) usoEnvia(); });
window.addEventListener("error", e => { if(e && e.message && e.filename && String(e.filename).startsWith(location.origin)) cuentaErr(e.message + (e.filename ? " · " + String(e.filename).replace(location.origin, "") + ":" + e.lineno : "")); });
window.addEventListener("unhandledrejection", e => { const r = e && e.reason; cuentaErr("Promesa: " + ((r && r.message) || r)); });
window.addEventListener("appinstalled", () => cuenta("instalar"));
document.addEventListener("click", e => {
  const t = e.target && e.target.closest ? e.target : null; if(!t) return;
  const u = t.closest("[data-uso]"); if(u) cuenta(u.dataset.uso);
  if(t.closest('.sh, [data-act="share"], [data-act="share-text"], [data-act="rt-share"], [data-act="pj-share"], [data-act="mbc-share"], [data-act="sala-share"]')) cuenta("compartir");
  if(t.closest("#rt-retar .sh")) cuenta("reto.retar");
}, true);
cuenta("visita");
function ago(ms){
  const s = Math.max(0, Math.round((Date.now()-ms)/1000));
  if(s < 60) return "hace un momento";
  const m = Math.round(s/60); if(m < 60) return "hace " + m + " min";
  const h = Math.round(m/60); if(h < 24) return "hace " + h + " h";
  const d = Math.round(h/24); return d === 1 ? "ayer" : "hace " + d + " días";
}
function dateShort(ms){ try{ return new Date(ms).toLocaleDateString("es-ES",{day:"numeric",month:"short"}); }catch(e){ return ""; } }
function roundName(n){ return ({2:"Final",4:"Semifinales",8:"Cuartos de final",16:"Octavos de final",32:"Dieciseisavos",64:"Treintaidosavos"})[n] || ("Ronda de " + n); }
function roundShort(n){ return ({2:"Final",4:"Semifinal",8:"Cuartos",16:"Octavos",32:"Dieciseisavos",64:"Treintaidosavos"})[n] || ("Ronda de " + n); }
function minutes(size){ const m = Math.max(1, Math.round((size-1)*SECS_PER_DUEL/60)); return m < 60 ? "≈ " + m + " min" : "≈ " + (Math.round(m/6)/10).toString().replace(".",",") + " h"; }

/* ================= Iconos ================= */
const I = {
  rew:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11 6.5v11a.8.8 0 0 1-1.3.6L2.6 12.6a.8.8 0 0 1 0-1.2l7.1-5.5a.8.8 0 0 1 1.3.6zm10 0v11a.8.8 0 0 1-1.3.6l-7.1-5.5a.8.8 0 0 1 0-1.2l7.1-5.5a.8.8 0 0 1 1.3.6z"/></svg>',
  bell:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16V11a6 6 0 1 1 12 0v5l1.6 2.2H4.4L6 16z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/></svg>',
  mail:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M4 7l8 6 8-6"/></svg>',
  flame:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12.6 2c.7 3.4-1.3 5.3-3 7.2C8 11 7 12.8 7 15.1 7 18.4 9.3 21 12.2 21 15.2 21 17.5 18.6 17.5 15.4c0-2.4-1.1-4.4-2.7-6 .2 1.8-.4 3.2-1.6 3.8.6-3.9-.4-7.9-.6-11.2z"/></svg>',
  back:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
  x:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  chev:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
  undo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/></svg>',
  scale:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v18M7 21h10M5 7h14M5 7l-3 7a3 3 0 006 0zM19 7l-3 7a3 3 0 006 0z"/></svg>',
  trophy:'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v4.5a5 5 0 01-4 4.9V15h3.5v2h-9v-2H11v-2.6a5 5 0 01-4-4.9zM3.5 4.5H6v3a3.4 3.4 0 01-2.5-3.2zM18 4.5h2.5v-.2A3.4 3.4 0 0118 7.5zM8 18.5h8V21H8z"/></svg>',
  coin:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/></svg>',
  elder:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="6" r="3"/><path d="M8 21v-6l-2-1 2-5h8l2 5-2 1v6"/></svg>',
  dice:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.4" fill="currentColor"/><circle cx="15.5" cy="15.5" r="1.4" fill="currentColor"/><circle cx="12" cy="12" r="1.4" fill="currentColor"/></svg>',
  fs:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
  phones:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="5" width="9" height="15" rx="2"/><rect x="12.5" y="3" width="9" height="15" rx="2"/><path d="M6 17h2M16 15h2"/></svg>',
  eye:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/></svg>',
  check:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  mark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 3.5h11v17l-5.5-4-5.5 4z"/></svg>',
  heart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.2 4.2 0 0 1 12 7.3a4.2 4.2 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"/></svg>',
  tv:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="12.5" rx="2.5"/><path d="M8.5 3.2 12 7l3.5-3.8M8.5 22h7"/></svg>',
  book:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/><path d="M8.5 7.5h7"/></svg>',
  audio:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4.5" height="7" rx="1.6"/><rect x="16.5" y="14" width="4.5" height="7" rx="1.6"/></svg>',
  lupa:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg>',
  lector:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="2.5" width="14" height="19" rx="2.5"/><path d="M8.5 7h7M8.5 10.5h7M8.5 14h4.5M10.5 18.2h3"/></svg>'
};
const FACES = [
  {k:"teatro", n:"Teatro", r:"1, 2, 3… ¡acción! Haz mímica hasta que adivinen la película. Puedes recrear escenas, pero sin decir nombres propios.",
   ico:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 4h10v6a5 5 0 01-10 0z"/><path d="M6 8h.01M10 8h.01M6 11.5c1.2 1 2.8 1 4 0"/><path d="M13 9h8v5a5 5 0 01-9.6 2"/><path d="M15 12h.01M19 12h.01M15.5 16c1-.8 2-.8 3 0"/></svg>'},
  {k:"neon", n:"Neón", r:"Escribe el título con el dedo en la pantalla, letra a letra. Cada trazo brilla un momento y se apaga: los demás tienen que leerlo mientras escribes.",
   ico:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 11V4.5a1.5 1.5 0 013 0V10"/><path d="M12 10V9a1.5 1.5 0 013 0v1.5M15 10.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-1a6 6 0 01-4.6-2.2L4 15.6a1.5 1.5 0 012.2-2L9 16"/><path d="M4 4l1.5 1.5M2.5 8.5h2M7 1.5v2"/></svg>'},
  {k:"vocales", n:"Vocales", r:"Describe la película usando una sola vocal para todo. Con la i: «isti pilicili si triti di in…». Sin nombres propios.",
   ico:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M14.5 9v6M14.5 12a2.5 2.5 0 10-5 0 2.5 2.5 0 005 0z"/></svg>'},
  {k:"preguntas", n:"Preguntas", r:"Los demás tienen 3 preguntas de sí o no cada uno. Pueden resolver cuando quieran, pero quien falle queda eliminado de esta carta.",
   ico:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9.5 9.2a2.6 2.6 0 015 .8c0 1.8-2.5 2.2-2.5 4M12 17h.01"/></svg>'},
  {k:"dibujar", n:"Dibujar", r:"Dibuja la película en la pantalla con el dedo y enséñasela a los demás. No valen letras ni números.",
   ico:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20l1-4L16 5l3 3L8 19z"/><path d="M14 7l3 3"/></svg>'},
  {k:"estrella", n:"Eres la estrella", r:"Elige tú la prueba que prefieras.",
   ico:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6-5.4-3-5.4 3 1.1-6-4.5-4.2 6.1-.8z"/></svg>'}
];

/* ================= Carta ================= */
/* Cada película tiene su paleta de 5 colores (public/paletas.js, sacada de su cartel o estimada): la usan su cinta VHS
   (CintaVHS, modelo C) y las piezas que van con sus colores (lomos de la estantería, tira del duelo).
   Las retiradas no tienen: se inventa una a partir del id (siempre sale igual). */
const PAL_VHS = typeof PALETAS_VHS !== "undefined" && PALETAS_VHS && typeof PALETAS_VHS === "object" ? PALETAS_VHS : {};
const HAS_CINTA = typeof CintaVHS !== "undefined";
if(HAS_CINTA) CintaVHS.usar(PAL_VHS);
function hslHex(h, s, l){
  s /= 100; l /= 100; const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
  return [0, 8, 4].map(n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))))).toString(16).padStart(2, "0")).join("");
}
function palHex(f){
  const v = PAL_VHS[f.id];
  if(v && Array.isArray(v.p) && v.p.length === 5) return v.p;
  let h = 2166136261; for(const ch of f.id){ h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const hue = (h >>> 0) % 360;
  return [hslHex(hue, 40, 4), hslHex(hue, 45, 12), hslHex((hue + 30) % 360, 75, 52), hslHex((hue + 45) % 360, 80, 62), hslHex((hue + 55) % 360, 85, 82)];
}
/* Contraste WCAG entre dos colores hex (#rrggbb) */
function relLum(hex){ const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }
function contrast(a, b){ const x = relLum(a), y = relLum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
function darken(hex, t){ return "#" + [1, 3, 5].map(i => Math.round(parseInt(hex.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join(""); }
const palCache = {};
/* Para las piezas de la web: fondo (bg) oscuro sacado de la cinta, texto crema (ink) y acento (hi) con 4,5:1 o más, y las 5 rayas (c) de oscuro a claro */
function paleta(f){
  if(palCache[f.id]) return palCache[f.id];
  const p = palHex(f);
  const rs = HAS_CINTA ? CintaVHS.rayas(p).map(h => "#" + h) : p.map(h => "#" + h);
  let bg = "#" + (HAS_CINTA ? CintaVHS.base(p) : p[1]);
  for(let i = 0; i < 12 && contrast(bg, "#f8efe0") < 7; i++) bg = darken(bg, .82);
  const ink = "#f8efe0";
  const hi = rs.find(c => contrast(c, bg) >= 4.5) || "#ffd68a";
  return palCache[f.id] = {bg, ink, hi, c:rs.slice().reverse()};
}
function paletteStyle(f){
  const p = paleta(f);
  return `--cov:${p.bg};--ink:${p.ink};--sub:${p.ink};--hi:${p.hi};` + p.c.map((c, i) => `--c${i+1}:${c}`).join(";");
}
function decName(y){ if(y < 1970) return "Clásicos"; const d = Math.floor(y/10)*10; return "Años " + (d < 2000 ? String(d).slice(2) : d); }
/* Tamaño del título (en % del ancho de la carta): se mide el texto con la tipografía real,
   así nunca se parte una palabra por la mitad. Cabe en 40 de alto y 88 de ancho. */
let measureCtx = null; const emCache = {};
/* Cuando termina de cargar la letra de los títulos, se vuelven a medir (la primera vez se estimaron) y se repinta lo que haya en pantalla */
try{ document.fonts && document.fonts.load('900 100px "Big Shoulders Display"').then(() => { for(const k in emCache) delete emCache[k]; if(!S.busy && !$("#layer").innerHTML && /^(duel|ranking|pjduel|pjchamp|mbc|vistas|compat)$/.test(S.view)) render(true); }).catch(() => {}); }catch(e){}
function emW(w){
  if(emCache[w] != null) return emCache[w];
  let ok = false; try{ ok = document.fonts && document.fonts.check('900 100px "Big Shoulders Display"'); }catch(e){}
  if(!ok) return w.length * .62; // sin la letra cargada, una estimación prudente (las palabras anchas como «CORAZONES» no se parten)
  if(!measureCtx) measureCtx = document.createElement("canvas").getContext("2d");
  measureCtx.font = '900 100px "Big Shoulders Display"';
  return emCache[w] = measureCtx.measureText(w).width / 100;
}
function fitTitle(t, boxW, boxH, maxFs){
  const words = t.toUpperCase().split(/\s+/), space = .25;
  const W = Math.max(.5, ...words.map(emW));
  let fs = Math.min(maxFs, (boxW - 1) / W);
  for(;;){
    const per = boxW / fs; let lines = 1, cur = 0;
    for(const w of words){ const wl = emW(w), need = cur ? cur + space + wl : wl; if(need <= per) cur = need; else { lines++; cur = wl; } }
    if(lines * fs * .9 <= boxH || fs <= 6) return Math.round(fs * 10) / 10;
    fs -= .5;
  }
}
/* Carta vertical: 88 de ancho y 40 de alto. Tira apaisada del duelo: 58 de ancho y 26 de alto (en % del ancho). */
const titleSizeWide = t => fitTitle(t, 52, 24, 12);
/* La carátula de cada película es su cinta VHS (modelo C de Diego), dentro de la caja .vhs de siempre:
   así no cambian los tamaños, la selección del duelo ni el brillo de plástico. */
function cintaData(f, noRec){
  return {id:f.id, titulo:f.t, anio:f.y, director:f.d, numero:String(f.n).padStart(3, "0"), decada:decName(f.y), serie:f.s, oscar:f.o, paleta:palHex(f), fs:cintaSize(f.t), rec:!noRec && typeof RECOM[f.id] === "string", desc:!noRec && isDesc(f)};
}
/* Tamaño del título de la cinta (en cqw): medido con la letra real, 87 de ancho y 46 de alto como mucho, hasta 16 */
const cintaSize = t => fitTitle(t, 87, 46, 16);
/* La cinta VHS de una película. Si cinta-vhs.js no ha llegado (un móvil con una portada antigua guardada, que no lo carga),
   sale una cinta sencilla con sus colores y su título en vez de romper la pantalla */
function cintaHTML(d){
  if(typeof CintaVHS !== "undefined") return CintaVHS.html(d);
  const p = d.paleta || [];
  return `<div role="img" aria-label="${esc(d.titulo)}" style="display:flex;align-items:flex-end;width:100%;aspect-ratio:300/495;padding:8%;border-radius:4px;overflow:hidden;background:linear-gradient(180deg,#${p[1] || "4a3d5c"} 0 50%,#${p[2] || "6b5a80"} 50% 56%,#${p[0] || "1a1324"} 56%);color:#fff;font:900 14px/1 var(--f-display);text-transform:uppercase;overflow-wrap:anywhere">${esc(d.titulo)}</div>`;
}
/* noRec: sin la estrella de recomendada (mientras se vota) */
function cardHTML(f, extra, noRec){
  return `<div class="vhs cv s-${f.s} ${extra||""}">${cintaHTML(cintaData(f, noRec))}</div>`;
}
const clip = (t, n) => t.length > n ? t.slice(0, n - 1) + "…" : t;
/* La cinta en pequeño: tira del duelo en el móvil y miniaturas de la clasificación */
function sleeveSVG(f, noRec){ return cintaHTML(cintaData(f, noRec)); }
/* Tira panorámica del duelo en vertical: estuche a la izquierda, título e información a la derecha */
function stripHTML(f){
  const x = fichaOf(f.id);
  let hook = "";
  if(x){ const sent = x.d.split(". "); hook = sent[0]; if(hook.length < 45 && sent[1]) hook += ". " + sent[1]; hook = clip(hook, 110); }
  return `<div class="vstrip" style="${paletteStyle(f)}">
    <div class="vs-wash"></div>
    <div class="vs-sleeve">${sleeveSVG(f, true)}</div>
    ${f.o > 0 ? `<span class="vs-seal">${I.trophy}${f.o}</span>` : ""}
    <div class="vs-right"><span class="vs-kick">${esc(decName(f.y))} · ${f.y}</span>
      <h3 class="vs-title" style="font-size:${titleSizeWide(f.t)}cqw">${esc(f.t)}</h3>
      <span class="vs-meta"><b>${esc(f.d)}</b></span>
      ${hook ? `<span class="vs-hook">${esc(hook)}</span>` : ""}</div>
  </div>`;
}
/* Cinta de frente en la balda del inicio, como en los videoclubs, con volumen: el canto de arriba y el lomo con el título */
const lomoDe = f => "#" + String(palHex(f)[0] || "26262b").replace("#", "");
function tapeHTML(f){
  return `<button class="tape cvhs-caja" data-act="film" data-id="${f.id}" data-t="${esc(f.t)}" style="--lomo:${lomoDe(f)}" aria-label="${esc(f.t)}">${cintaHTML(cintaData(f))}</button>`;
}

/* ¿Falta alguna película? Correo con el asunto y una plantilla; al lado, copiar la dirección (en el navegador de Instagram o TikTok el enlace al correo a veces no abre nada) */
const MAIL = "hola@movieretos.com";
const mailSuggest = (t = "") => `mailto:${MAIL}?subject=${encodeURIComponent("Sugerencia de película")}&body=${encodeURIComponent("Hola, echo de menos esta película en movieRetos:\n\nTítulo: " + String(t).slice(0, 80) + "\nAño:\n¿Por qué?:\n")}`;
const mailIdea = () => `mailto:${MAIL}?subject=${encodeURIComponent("Idea para movieRetos")}&body=${encodeURIComponent("Hola, Diego. Se me ha ocurrido esto para movieRetos:\n\n")}`;
/* «Échame una mano» (23 nov 2026, pedido por Diego: que la gente entre a echarle una mano con la web y las ideas). Tres
   manos que no cuestan dinero: una idea, una película que falta y pasárselo a alguien. Nunca habla de los libros ni de los
   enlaces de Amazon: Amazon no deja pedir que se usen sus enlaces para apoyar una web (ver CLAUDE.md). */
function ayudaHTML(){
  return `<section class="ayuda" aria-labelledby="ayuda-h">
    <p class="ayuda-k">Hecho a mano</p>
    <h2 id="ayuda-h">Échame una mano</h2>
    <p class="ayuda-t">movieRetos lo hago yo solo, en mis ratos libres, y crece con lo que me contáis. Tu idea puede ser el próximo juego.</p>
    <div class="ayuda-acts">
      <a class="pill-btn" href="${mailIdea()}" data-cuenta="ayuda.idea">${I.mail}<span>Mándame una idea</span></a>
      <a class="pill-btn" href="${mailSuggest()}" data-cuenta="ayuda.peli">${I.tv}<span>Falta una película</span></a>
      <button class="pill-btn" data-act="share-open">${SHI.more}<span>Pásaselo a alguien</span></button>
    </div>
    <p class="ayuda-mail">O escríbeme a <a href="mailto:${MAIL}">${MAIL}</a> <button class="link" data-act="copy-mail" aria-label="Copiar la dirección ${MAIL}">Copiar</button></p>
  </section>`;
}
/* Los toques en enlaces que no pasan por data-act (correos), contados sin datos */
document.addEventListener("click", e => { const a = e.target.closest && e.target.closest("a[data-cuenta]"); if(a) cuenta(a.dataset.cuenta); }, true);
/* Estantería del videoclub: se construye una vez y sigue corriendo entre pantallas */
const SHELF_T0 = performance.now();
let shelfEl = null;
function getShelf(){
  if(!shelfEl){
    const ids = shuffle(FILMS.filter(f => !RETIRED.has(f.id)).map(f => f.id));
    const rowA = ids.slice(0, 30);
    const row = list => { const h = list.map(id => tapeHTML(BY_ID[id])).join(""); return `<div class="shelf-row"><div class="track">${h}${h}</div></div>`; };
    const wrap = document.createElement("div");
    wrap.className = "shelf"; wrap.setAttribute("aria-label", "Estantería de películas");
    wrap.innerHTML = row(rowA);
    shelfEl = wrap;
  }
  const t = (performance.now() - SHELF_T0)/1000;
  const tr = shelfEl.querySelectorAll(".track");
  if(tr[0]) tr[0].style.animationDelay = (-(t % 200)) + "s";
  if(tr[1]) tr[1].style.animationDelay = (-(t % 150)) + "s";
  return shelfEl;
}
/* De vez en cuando alguien «saca» una cinta de la balda. Una cada pocos segundos (antes salían dos a la vez y parecía un fallo de pantalla);
   en el ordenador no, ahí salen al pasar el ratón. */
setInterval(() => {
  if(S.view !== "home" || !shelfEl || reduceMotion() || document.hidden || isWide()) return;
  const sp = shelfEl.querySelectorAll(".tape:not(.out)");
  if(!sp.length) return;
  const el = sp[rnd(sp.length)];
  el.classList.add("out");
  setTimeout(() => el.classList.remove("out"), 1700);
}, 3200);

/* ================= Fichas: de qué va y dato de videoclub ================= */
/* Las fichas (casi 400 KB) no se bajan con la portada: se piden al salir de ella o, si te quedas en el inicio, un rato después.
   Si llegan con un duelo o el reto en pantalla, se vuelve a pintar para que salgan. */
let FICHAS = {}, fichasSt = 0, fichasOtra = 0; // 0 sin pedir · 1 pidiendo · 2 listas; fichasOtra: no reintentar antes
function needFichas(){
  if(fichasSt || Date.now() < fichasOtra) return; fichasSt = 1;
  fetch("/fichas.json").then(r => r.ok ? r.json() : null).then(d => {
    if(!d || typeof d !== "object"){ fichasSt = 0; fichasOtra = Date.now() + 60000; return; }
    FICHAS = d; fichasSt = 2;
    if((S.view === "duel" && !S.busy) || S.view === "reto" || S.view === "retop" || ((S.view === "vistas" || S.view === "compat") && !$("#layer").innerHTML) || (S.view === "videoclub" && VC.tab === "desc")) render(true);
  }).catch(() => { fichasSt = 0; fichasOtra = Date.now() + 60000; });
}
const fichaOf = id => { const x = FICHAS[id]; return x && typeof x.d === "string" ? x : null; };
function fichaHTML(f){
  const x = fichaOf(f.id); if(!x) return "";
  return `<div class="ficha"><p class="ficha-d">${esc(x.d)}</p>${typeof x.x === "string" && x.x ? `<p class="ficha-x"><span>Dato de videoclub</span>${esc(x.x)}</p>` : ""}</div>`;
}
/* «El videoclub recomienda»: la tarjeta que dejaba el dependiente en la estantería, con la frase de Diego */
function recNoteHTML(f){
  const t = RECOM[f.id]; if(typeof t !== "string" || !t) return "";
  return `<div class="rec-card"><p class="rec-k"><span aria-hidden="true">★</span>El videoclub recomienda</p><p class="rec-t">${esc(t)}</p><p class="rec-f">— Diego, movieRetos</p></div>`;
}
/* «Descubrimiento del videoclub»: una línea en la ficha de las que llevan la pegatina */
function descNoteHTML(f){
  return isDesc(f) ? `<p class="desc-nota"><i aria-hidden="true">◆</i><span><b>Descubrimiento del videoclub.</b> Buena y poco conocida.</span></p>` : "";
}
function infoBtn(f){ return fichaOf(f.id) ? `<button class="info-btn" data-act="info" data-id="${f.id}" aria-label="De qué va ${esc(f.t)}">i · De qué va</button>` : ""; }
function openInfo(id){
  const f = BY_ID[id]; if(!f) return;
  const voting = S.view === "duel" || S.view === "sala" || S.view === "compat";   /* «De qué va» desde un duelo: sin recomendar nada */
  openSheet(`<div class="info-head"><div class="info-cover">${cardHTML(f, "", voting)}</div><div><h2>${esc(f.t)}</h2><p class="hint">${f.y} · ${esc(f.d)}</p></div></div>
    ${fichaHTML(f)}${voting ? "" : recNoteHTML(f) + descNoteHTML(f)}
    <button class="btn secondary" data-act="close-layer">Cerrar</button>`);
}

/* ================= Estado ================= */
const S = {
  view: "home",
  setup: lsGet("mr.setup", {deck:"all", size:16, tickets:false, players:["",""]}),
  install: null,
  game: null,
  cr: null,
  crSetup: lsGet("mr.crsetup", {deck:"all", time:60, penalty:false, players:["",""]}),
  rank: {scope:null, tab:"elo", serie:"all"},
  ne: null,
  neSetup: lsGet("mr.nesetup", {deck:"all", rounds:10, speed:650, players:["",""]}),
  vi: {paso:"inicio", n:0, v:0, hist:[], tab:"p"},   // «¿Cuántas has visto?» (no se guarda: lo que se guarda es mr.vistas)
  cp: null,                                          // «¿Sois compatibles?» (mr.compat)
  busy: false
};
for(const su of [S.setup, S.crSetup, S.neSetup]){
  if(!Array.isArray(su.players) || !su.players.length) su.players = ["", ""];
  su.players = su.players.map(p => typeof p === "string" ? p : "");
}
if(!Array.isArray(S.setup.players) || S.setup.players.length < 2) S.setup.players = ["",""];
if(!Array.isArray(S.crSetup.players) || S.crSetup.players.length < 2) S.crSetup.players = ["",""];
if(!Array.isArray(S.neSetup.players) || S.neSetup.players.length < 2) S.neSetup.players = ["",""];
// La sala no sobrevive a una recarga: una preparación guardada con «room» encendido saldría con el panel vacío
S.crSetup.room = false; S.neSetup.room = false;

/* ================= Almacenamiento: este móvil + ranking global ================= */
let LOCAL = lsGet("mr.torneos", []);
if(!Array.isArray(LOCAL)) LOCAL = [];
let dataVersion = 0;
const NET = { state:"connecting", data:lsGet("mr.rk", null), offline:false, at:0 };   // at: cuándo llegó el último ranking del servidor

function saveLocalDoc(doc){
  const i = LOCAL.findIndex(d => d.id === doc.id);
  if(i >= 0) LOCAL[i] = doc; else LOCAL.push(doc);
  if(LOCAL.length > 300) LOCAL = LOCAL.slice(-300);
  lsSet("mr.torneos", LOCAL);
}

/* Cola de envíos al ranking global. Se guarda en el móvil: si no hay conexión,
   la partida se sube sola cuando vuelva. */
let pending = lsGet("mr.pending", {});
if(!pending || typeof pending !== "object" || Array.isArray(pending)) pending = {};
let writing = false;
const sleep = ms => new Promise(r => setTimeout(r, ms));
function queueGlobal(doc){ pending[doc.id] = doc; lsSet("mr.pending", pending); flush(); }
/* Las tres colas de envíos (votos, reto, Personajes; ESTADOS.md, envios): si el servidor falla (5xx), dice que esperes
   (429, en el reto) o no hay conexión, se vuelve a intentar sola un rato después (15 s, 30 s, 1 min… hasta 4 min).
   Antes se paraba y solo seguía al volver la conexión o con el siguiente voto: la campeona se quedaba en «Subiendo…». */
const RETRY = {};
function retryLater(k, fn){
  const r = RETRY[k] || (RETRY[k] = {t:null, n:0});
  if(r.t) return;
  r.n = Math.min(r.n + 1, 5);
  r.t = setTimeout(() => { r.t = null; fn(); }, 15000 * Math.pow(2, r.n - 1));
}
function retryOk(k){ if(RETRY[k]) RETRY[k].n = 0; }
async function flush(){
  if(writing) return;
  writing = true;
  try{
    for(let tries = 0; tries < 50; tries++){
      const ids = Object.keys(pending); if(!ids.length) break;
      const id = ids[0], doc = pending[id];
      let res;
      try{
        res = await fetch("/api/torneo", {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(doc)});
      }catch(e){ NET.offline = true; refreshStatus(); retryLater("torneo", flush); break; }
      NET.offline = false;
      if(res.status === 429){ retryLater("torneo", flush); break; }
      if(res.status >= 500){ retryLater("torneo", flush); break; } // el servidor falla (por ejemplo, mientras se publica): se queda pendiente y se reintenta
      retryOk("torneo");
      if(pending[id] === doc){ delete pending[id]; lsSet("mr.pending", pending); }
      if(res.ok){
        const r = await res.json().catch(() => null);
        if(r && r.last && doc.announce && !Object.keys(pending).length) announceMove(r.last);
        else refreshRankingSoon();
      }
    }
  }finally{ writing = false; }
}
window.addEventListener("online", () => flush());
function announceMove(m){
  const f = BY_ID[m.id];
  if((S.view !== "duel" && S.view !== "champ") || !f){ refreshRankingSoon(); return; }
  // El puesto se calcula aquí, con el mismo orden que la clasificación que se ve (sin retiradas y con la puntuación ajustada)
  const posOf = () => rankData("global", "all").lists.elo.findIndex(x => x.id === m.id);
  const before = NET.data ? posOf() : -1;
  fetchRanking().then(() => {
    if(S.view !== "duel" && S.view !== "champ") return;
    const after = posOf(); if(after < 0) return;
    const t = esc(f.t), was = before < 0 ? Infinity : before;
    if(after < 10 && was >= 10) toast(`${t} entra en el top 10: puesto ${after+1}`, true);
    else if(after < 10 && after < was) toast(`${t} sube al puesto ${after+1} <span class="up">▲${was-after}</span>`, true);
    else if(after < 50 && was >= 50) toast(`${t} entra en el top 50`, true);
  });
}

let rankingEnCurso = null;
function fetchRanking(){
  return rankingEnCurso || (rankingEnCurso = fetchRankingYa().finally(() => { rankingEnCurso = null; }));
}
async function fetchRankingYa(){
  try{
    // Con tiempo máximo: durante un bloqueo de LaLiga la conexión se queda colgada hasta que el navegador se rinde
    const ac = typeof AbortController !== "undefined" ? new AbortController() : null, t = ac ? setTimeout(() => ac.abort(), 8000) : 0;
    const r = await fetch("/api/ranking", ac ? {signal:ac.signal} : undefined).finally(() => clearTimeout(t));
    if(!r.ok) throw new Error(String(r.status));
    const d = await r.json();
    if(!d || !Array.isArray(d.films)) throw new Error("datos");
    NET.data = d; NET.state = "live"; NET.at = Date.now(); lsSet("mr.rk", d); bump();
    if(NET.offline || Object.keys(pending).length){ NET.offline = false; flush(); }
  }catch(e){ NET.state = NET.data ? "stale" : "error"; }
  refreshStatus();
}
/* Sin conexión con el servidor de movieRetos. Si el móvil sí tiene internet, casi siempre es el bloqueo de LaLiga: durante
   los partidos, algunas operadoras españolas bloquean direcciones de Cloudflare (donde está movieRetos) y caen miles de webs.
   Se avisa con una línea y «¿Por qué?» lo explica. Mientras, se juega con la copia sin conexión (sw.js). */
const netDown = () => NET.state === "stale" || NET.state === "error";
function netNoteHTML(txt){
  const off = navigator.onLine === false;
  return `<p class="netnote" role="status"><i aria-hidden="true"></i><span>${txt || (off ? "Sin internet. Puedes seguir jugando: Batalla, Cartelera y Creativo funcionan sin conexión." : "No llegamos al servidor de movieRetos. Puedes seguir jugando: Batalla, Cartelera y Creativo funcionan sin conexión.")}</span><button class="link" data-act="net-why">¿Por qué?</button></p>`;
}
function openNetWhy(){
  openSheet(`<h2>¿Por qué no conecta?</h2>
    <p class="lead">Tu móvil no llega al servidor de movieRetos. Si es fin de semana y hay fútbol, casi seguro es el <b>bloqueo de LaLiga</b>: durante los partidos, algunas operadoras españolas bloquean direcciones de Cloudflare, donde está movieRetos, y caen miles de webs que no tienen nada que ver.</p>
    <ol class="net-steps">
      <li><b>Conéctate a una wifi</b> de otra compañía.</li>
      <li>O instala la app gratuita <b>1.1.1.1</b> (de Cloudflare) y activa <b>WARP</b>.</li>
      <li>O espera a que acabe el partido: vuelve solo.</li>
    </ol>
    <p class="hint">Mientras, puedes jugar a Batalla, Cartelera y Creativo sin conexión. Tus votos se guardan en el móvil y se suben solos cuando vuelva. El ranking, las salas y el Reto necesitan conexión.</p>
    <p class="hint">No uses «Reparar la web» mientras dure: borraría la copia que te deja jugar sin conexión.</p>
    ${installTipHTML()}
    <div class="btn-row" style="margin-top:14px"><button class="btn primary" data-act="close-layer">Entendido</button></div>`);
}
/* Señales de vida del inicio. Solo salen cifras que ayudan: «hoy lo han jugado 2 personas» hace que la web parezca vacía,
   así que por debajo de LIVE_MIN no se enseña el número (con 0 sí: «Estrénalo tú»). Solo con datos recién llegados del servidor. */
const LIVE_MIN = {reto:10, duels:30};
function liveData(){ return NET.state === "live" && NET.data ? NET.data : null; }
function retoPlayersToday(){ const D = liveData(), r = D && D.reto; return r && r.day === madridNow().day ? Math.max(0, +r.n || 0) : null; }
function duelsToday(){
  const D = liveData(); if(!D || !Array.isArray(D.films) || !D.day || !Array.isArray(D.day.films)) return null;
  const utc = new Date().toISOString().slice(0, 10);
  if(D.day.date !== utc) return 0;   /* la foto del día se hace con el primer voto: si no es de hoy, hoy no ha votado nadie */
  const sumW = a => a.reduce((n, f) => n + (Array.isArray(f) ? +f[2] || 0 : 0), 0);
  return Math.max(0, sumW(D.films) - sumW(D.day.films));
}
let refreshT = null;
function refreshRankingSoon(){ clearTimeout(refreshT); refreshT = setTimeout(fetchRanking, 1200); }
let ultimoToque = Date.now();
["pointerdown", "keydown"].forEach(t => document.addEventListener(t, () => { ultimoToque = Date.now(); }, {passive:true, capture:true}));
setInterval(() => {
  if(document.hidden || (S.view !== "home" && S.view !== "ranking")) return;
  if(Date.now() - ultimoToque > 300000 && Date.now() - (NET.at || 0) < 300000) return;
  fetchRanking();
}, 60000);

function validDoc(d){
  if(!d || typeof d !== "object") return null;
  const duels = Array.isArray(d.duels) ? d.duels.filter(x => typeof x === "string" && /^[a-z]{2}\d{3}>[a-z]{2}\d{3}$/.test(x) && (() => { const p=x.split(">"); return BY_ID[p[0]] && BY_ID[p[1]] && p[0]!==p[1]; })()) : [];
  return {id:String(d.id||""), at:+d.at||0, upd:+d.upd||+d.at||0, deck:d.deck, size:+d.size||0, duels, champ: BY_ID[d.champ] ? d.champ : null, done: !!d.done && !!BY_ID[d.champ]};
}

/* ================= Estadísticas ================= */
function computeStats(docs, excludeId){
  const st = new Map(); let nd = 0, nt = 0, last = 0;
  const get = id => { let s = st.get(id); if(!s){ s = {id, elo:1500, w:0, l:0, titles:0, finals:0, beat:{}, lost:{}}; st.set(id, s); } return s; };
  const sorted = docs.filter(d => d.id !== excludeId).sort((a,b) => a.at - b.at);
  for(const d of sorted){
    for(const du of d.duels){
      const [w, l] = du.split(">");
      const W = get(w), L = get(l);
      const ew = 1/(1+Math.pow(10,(L.elo-W.elo)/400));
      const k = 32*(1-ew);
      W.elo += k; L.elo -= k; W.w++; L.l++;
      W.beat[l] = (W.beat[l]||0)+1; L.lost[w] = (L.lost[w]||0)+1; nd++;
    }
    if(d.done){
      nt++;
      get(d.champ).titles++; get(d.champ).finals++;
      const lastDuel = d.duels[d.duels.length-1];
      if(lastDuel){ const ru = lastDuel.split(">")[1]; if(ru !== d.champ) get(ru).finals++; }
    }
    last = Math.max(last, d.upd||d.at);
  }
  return {st, nd, nt, last};
}
function netStats(rows){
  const st = new Map();
  if(Array.isArray(rows)) for(const r of rows){
    if(Array.isArray(r) && BY_ID[r[0]]) st.set(r[0], {id:r[0], elo:+r[1]||1500, w:+r[2]||0, l:+r[3]||0, titles:+r[4]||0, finals:+r[5]||0});
  }
  return st;
}
/* Orden de «Las mejores»: el Elo de cada película, encogido hacia 1500 según los duelos que lleva (n / (n + 10)).
   Con 1 o 2 duelos apenas se mueve del centro; con muchos, cuenta entero. Así un 2–0 no adelanta a un 20–4. */
const ADJ_K = 10;
const adjElo = s => { const n = (s.w || 0) + (s.l || 0); return 1500 + ((s.elo || 1500) - 1500) * n / (n + ADJ_K); };
const winPct = s => { const n = (s.w || 0) + (s.l || 0); return n ? Math.round(100 * s.w / n) : 0; };
function buildLists(stats, serie){
  const arr = [...stats.st.values()].filter(s => !RETIRED.has(s.id) && (serie === "all" || (BY_ID[s.id] && BY_ID[s.id].g.includes(serie))));
  const wr = s => s.w/((s.w+s.l)||1);
  return {
    elo: arr.filter(s => s.w+s.l > 0).sort((a,b) => adjElo(b)-adjElo(a) || b.w-a.w),
    champ: arr.filter(s => s.titles > 0).sort((a,b) => b.titles-a.titles || b.finals-a.finals || b.elo-a.elo),
    votes: arr.filter(s => s.w > 0).sort((a,b) => b.w-a.w || wr(b)-wr(a) || b.elo-a.elo)
  };
}
function movesOf(lists, base){
  const moves = {};
  for(const t of ["elo","champ","votes"]){
    const bpos = {}; const has = base && base[t].length;
    if(has) base[t].forEach((s,i) => { bpos[s.id] = i; });
    moves[t] = {};
    lists[t].forEach((s,i) => { moves[t][s.id] = has ? (s.id in bpos ? bpos[s.id]-i : "new") : 0; });
  }
  return moves;
}
const rankCache = new Map();
function rankData(scope, serie){
  const key = scope + "|" + serie + "|" + dataVersion;
  if(rankCache.has(key)) return rankCache.get(key);
  let out;
  if(scope === "global"){
    const D = NET.data || {};
    const t = D.totals || {};
    const stats = {st:netStats(D.films), nd:+t.duels||0, nt:+t.done||0, last:+D.updated||0};
    const lists = buildLists(stats, serie);
    const base = D.day && Array.isArray(D.day.films) ? buildLists({st:netStats(D.day.films)}, serie) : null;
    const champs = (Array.isArray(D.champs) ? D.champs : []).filter(c => Array.isArray(c) && BY_ID[c[0]] && !RETIRED.has(c[0])).map(c => ({champ:c[0], size:+c[1]||0, upd:+c[3]||0}));
    out = {stats, lists, moves:movesOf(lists, base), champs};
  }else{
    const docs = LOCAL.map(validDoc).filter(Boolean);
    const stats = computeStats(docs);
    const lists = buildLists(stats, serie);
    let latest = null; for(const d of docs){ if(d.duels.length && (!latest || (d.upd||0) > (latest.upd||0))) latest = d; }
    const base = latest ? buildLists(computeStats(docs, latest.id), serie) : null;
    const champs = docs.filter(d => d.done && !RETIRED.has(d.champ)).sort((a,b) => (b.upd||0)-(a.upd||0));
    out = {stats, lists, moves:movesOf(lists, base), champs};
  }
  if(rankCache.size > 30) rankCache.clear();
  rankCache.set(key, out);
  return out;
}
function globalOk(){ return !!NET.data; }
function defaultScope(){ return globalOk() ? "global" : "local"; }
function curScope(){ const s = S.rank.scope; if(s === "global" && !globalOk()) return "local"; return s || defaultScope(); }
function bump(){ dataVersion++; }

/* ================= Conexión al ranking global ================= */
function connectGlobal(){ fetchRanking(); flush(); }
function statusInfo(){
  const n = Object.keys(pending).length;
  if(NET.offline && n) return {cls:"warn", txt:`Sin conexión · ${n} ${n===1?"partida pendiente":"partidas pendientes"} de subir`};
  if(NET.state === "live"){ const d = duelsToday(); return {cls:"live", txt:"Ranking global en directo" + (d >= LIVE_MIN.duels ? ` · hoy, ${d} duelos` : "")}; }
  if(NET.state === "connecting") return {cls:"warn", txt:"Conectando con el ranking global…"};
  if(NET.state === "stale") return {cls:"warn", txt:"Sin conexión · último ranking guardado"};
  return {cls:"warn", txt:"Sin conexión con el ranking global"};
}
let statusTimer = null;
function refreshStatus(){
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => {
    if(S.view === "home" || S.view === "ranking" || (S.view === "videoclub" && VC.tab === "directo")) render(true);
    else if(S.view === "champ"){ const el = $("#saved-line"); if(el) el.textContent = savedLine(); }
  }, 60);
}

/* ================= Navegación y render ================= */
const VIEWS = {};
/* Historial: la portada queda debajo y cualquier otra pantalla va encima, así el botón
   «atrás» del móvil vuelve al inicio (o pregunta antes de salir de una partida) en vez de cerrar la web. */
const navUrl = view => location.pathname + (/^(pj|mbc)/.test(view) ? "?personajes" : view === "vistas" ? "?vistas" : view === "compat" ? "?compat" : view === "esconde" ? "?esconde" : view === "videoclub" ? "?videoclub" : view === "historias" ? "?historias" : view === "rebobinar" ? "?rebobinar" : "") + (view === "ranking" ? "#ranking" : view === "reglas" ? "#reglas" : "");
function navSync(view){
  try{
    const st = history.state, url = navUrl(view);
    if(view === "home"){ if(st && st.mr) history.replaceState({mr:1, v:"home"}, "", url); else if(location.hash) history.replaceState(null, "", url); }
    else if(st && st.mr) history.replaceState({mr:1, v:view}, "", url);
    else history.pushState({mr:1, v:view}, "", url);
  }catch(e){}
}
function go(view){
  const cf = document.getElementById("confetti"); if(cf) cf.remove();
  if((view === "videoclub" || view === "historias") && S.view !== view) cuenta(view);
  S.view = view;
  navSync(view);
  if(view === "home" && UPD.ready){ UPD.ready = false; location.reload(); return; }
  keepAwake(AWAKE.has(view));
  render();
}
/* Pantallas en las que no se apaga la pantalla del móvil (también la de quien juega en una sala: 90 s de mímica sin tocarlo) */
const AWAKE = new Set(["duel", "cr", "ne", "pjduel", "mbc", "sala"]);
const QUIT_ON_BACK = {duel:"bt-quit", cr:"cr-quit", ne:"ne-quit", sala:"sala-ask", pjduel:"pj-quit", mbc:"mbc-quit"};
window.addEventListener("popstate", () => {
  const v = S.view, stay = () => { try{ history.pushState({mr:1, v}, "", navUrl(v)); }catch(e){} };
  if($("#layer").innerHTML){ closeSheet(); if(v !== "home") stay(); return; }
  const ended = (v === "cr" && S.cr && S.cr.phase === "end") || (v === "ne" && S.ne && S.ne.phase === "end") || (v === "mbc" && S.mbc && S.mbc.phase === "end");
  if(QUIT_ON_BACK[v] && !ended && A[QUIT_ON_BACK[v]]){ stay(); A[QUIT_ON_BACK[v]](); return; }
  if(/^(pj|mbc)/.test(v) && v !== "pj"){ stay(); go("pj"); return; }
  if(v === "vistas" && S.vi.paso !== "inicio"){ stay(); S.vi.paso = "inicio"; render(); return; }
  if(v !== "home"){ clearInterval(crTimer); clearInterval(neTimer); go("home"); }
});
/* Personajes tiene su propio fondo («neón turquesa», elegido por Diego): también en el móvil de quien vota en una sala de personajes */
function salaPjNow(){
  const st = typeof SALA !== "undefined" && SALA.state;
  if(!st || !st.host || (st.mode === "cr" && st.cr)) return false;
  return !!((st.mode === "mbc" && st.mbc) || (st.champ && isPjId(st.champ)) || (st.duel && isPjId(st.duel.a)));
}
/* Un fondo para cada juego (elegidos por Diego): Batalla rojo cine, Cartelera azul noche de neón, Creativo ocre del dado,
   Reto azul marquesina y Personajes «neón turquesa». Solo cambian los tonos oscuros (--sala…, en style.css con data-mode / data-pj);
   textos, naranja y carátulas son los de siempre. En la sala, el móvil de cada jugador lleva el fondo del juego que se está jugando. */
const MODE_OF = {btsetup:"bt", duel:"bt", champ:"bt", nesetup:"ne", ne:"ne", crsetup:"cr", cr:"cr", reto:"rt", retop:"rt", esconde:"rt", escondida:"rt"};
const MODE_C = {bt:"#1c0809", ne:"#0d0b14", cr:"#17130a", rt:"#0a0f1c", pj:"#0a1416"};
function salaMode(){
  const st = typeof SALA !== "undefined" && SALA.state;
  if(!st || !st.host) return "";
  if(salaPjNow()) return "pj";
  if(st.mode === "cr" && st.cr) return st.cr.kind === "ne" ? "ne" : "cr";
  if(st.duel || st.champ) return "bt";
  return "";
}
let THEME_C = "";
function appTheme(){
  const m = isPjView(S.view) ? "pj" : S.view === "sala" ? salaMode() : (MODE_OF[S.view] || "");
  const r = document.documentElement;
  if(m === "pj") r.dataset.pj = "1"; else delete r.dataset.pj;
  if(m && m !== "pj") r.dataset.mode = m; else delete r.dataset.mode;
  const c = MODE_C[m] || "#1a1324";
  if(c !== THEME_C){ THEME_C = c; const t = document.querySelector('meta[name="theme-color"]'); if(t) t.setAttribute("content", c); }
}
/* ================= Máquinas de estado (ver ESTADOS.md) =================
   La web tiene varias máquinas de estado: en qué pantalla estás, en qué punto va cada juego, cómo está la sala… Casi
   ninguna se guarda en un solo campo: su estado sale de varios datos a la vez. Aquí cada una tiene nombre y una tabla:
   · lee: en qué estado está ahora (solo mira, nunca cambia nada);
   · estados: cada estado con lo que significa;
   · va: a qué estados se puede pasar desde cada uno (libre: de cualquiera a cualquiera).
   Después de cada pintado y de cada mensaje de la sala, vigilarEstados() apunta los cambios y, si uno no está en la tabla,
   lo avisa en la consola. No cambia el juego: solo lo mira. La prueba completa (tools/test.js) convierte esos avisos en
   errores y ESTADOS.md se genera desde aquí (node tools/estados.js; npm run check avisa si no está al día).
   Para agentes y pruebas: window.movieRetos.estado() y <body data-fase>. Sin datos secretos (ni películas ni respuestas de la partida). */
/* MAQUINAS-INICIO */
const MAQUINAS = {
  pantalla: {
    es: "En qué pantalla estás (S.view). Se cambia con go(); el botón «atrás» del móvil cierra lo que haya encima, pregunta antes de salir de una partida o vuelve al inicio.",
    libre: true,
    lee: () => S.view,
    estados: {home:"Inicio", btsetup:"Preparar la Batalla", duel:"Duelo de la Batalla", champ:"Campeona de la Batalla", ranking:"Clasificación",
      reglas:"Cómo se juega", crsetup:"Preparar Creativo", cr:"Creativo", nesetup:"Preparar Cartelera", ne:"Cartelera", reto:"Reto del día", retop:"Prórroga: el reto de ayer, para salvar la racha",
      join:"Unirse a una sala", sala:"Móvil de un jugador en una sala", pj:"Personajes", pjsetup:"Preparar la batalla de personajes",
      pjduel:"Duelo de personajes", pjchamp:"Personaje campeón", pjrank:"Clasificación de personajes", mbcsetup:"Preparar Matar, besar o casar", mbc:"Matar, besar o casar",
      vistas:"¿Cuántas has visto?", compat:"¿Sois compatibles?", videoclub:"El videoclub: la clasificación en directo, recomendadas, descubrimientos y géneros",
      historias:"¿Te gustan las historias? Libros y audiolibros que recomienda Diego", rebobinar:"Rebobinar: tu año en movieRetos",
      pjalbum:"Álbum de cromos de Personajes", esconde:"Esconde una película: elegirla y mandar el enlace", escondida:"Una película que te han escondido"}
  },
  capa: {
    es: "Lo que está abierto encima de la pantalla (#layer, un solo hueco): una hoja o el cartel de la ronda. Lo que se abre sustituye a lo que hubiera.",
    libre: true,
    lee: () => { const l = $("#layer"); return !l || !l.firstElementChild ? "nada" : l.querySelector(".round-card") ? "cartel" : "hoja"; },
    estados: {nada:"No hay nada encima", hoja:"Una hoja abierta (ficha, ayuda, resultado, empate, salir…)", cartel:"El cartel de la ronda («Octavos de final…»)"}
  },
  batalla: {
    es: "La Batalla de películas (S.game). Guardada en mr.current mientras dura.",
    lee: () => { const g = S.game; if(!g) return "ninguna"; const elige = S.busy && S.view === "duel";
      if(g.champion && !elige) return "campeona"; if(elige) return "eligiendo";
      if(S.view !== "duel") return "pausa"; return $("#layer .round-card") ? "cartel" : "duelo"; },
    estados: {ninguna:"No hay batalla empezada", cartel:"El cartel de la ronda está encima del duelo", duelo:"Dos películas en pantalla: se toca la que gana",
      eligiendo:"Se acaba de elegir (0,7 s antes del siguiente duelo)", campeona:"Ha terminado: la campeona", pausa:"Guardada, con otra pantalla delante (se puede continuar)"},
    va: {ninguna:["cartel", "duelo", "pausa"], cartel:["duelo", "pausa", "ninguna"], duelo:["eligiendo", "cartel", "campeona", "pausa", "ninguna"],
      eligiendo:["duelo", "cartel", "campeona", "pausa", "ninguna"], campeona:["duelo", "cartel", "pausa", "ninguna"], pausa:["duelo", "cartel", "campeona", "ninguna"]}
  },
  votacion: {
    es: "La votación de un duelo con sala, en la pantalla principal (Batalla y Personajes). La clave del duelo (duelKey, pjKey) cambia con cada duelo, «Repetir la votación» (vtry) y «Deshacer» (vn): el servidor ignora un duelo con la misma clave.",
    lee: () => { const pj = S.view === "pjduel", g = pj ? S.pjg : S.game;
      if(!g || !g.sala || !(pj || S.view === "duel")) return "fuera"; if(!salaOpen()) return "sin conexión";
      const st = SALA.state, k = pj ? pjKey(g) : duelKey(g);
      if(!st || !st.duel || st.duel.id !== k) return "sin mandar"; if(st.open) return "votando";
      if(st.result && !st.result.final) return st.result.w ? "resultado" : "empate"; return "decidido"; },
    estados: {fuera:"No hay un duelo con sala en pantalla", "sin conexión":"La sala no está conectada", "sin mandar":"El duelo aún no ha llegado a la sala (o es el cartel de la ronda)",
      votando:"Los móviles están votando", resultado:"Han votado todos: hay ganadora y se enseña quién votó qué", empate:"Empate o nadie ha votado: repetir, Óscar, moneda o el más veterano",
      decidido:"La pantalla principal ha decidido: pasa al siguiente duelo"},
    va: {fuera:["sin mandar", "sin conexión", "votando", "resultado", "empate", "decidido"], "sin conexión":["fuera", "sin mandar", "votando", "resultado", "empate", "decidido"],
      "sin mandar":["votando", "fuera", "sin conexión"], votando:["resultado", "empate", "decidido", "sin mandar", "fuera", "sin conexión"],
      resultado:["decidido", "sin mandar", "fuera", "sin conexión"], empate:["sin mandar", "decidido", "fuera", "sin conexión"], decidido:["sin mandar", "votando", "fuera", "sin conexión"]}
  },
  sala: {
    es: "La conexión de este móvil con una sala (SALA), como pantalla principal o como jugador. Se reconecta sola con esperas que crecen hasta 8 s.",
    lee: () => !SALA.code ? "apagada" : (SALA.err && JOIN_ERR[SALA.err]) ? "rechazada" : !SALA.ws ? "reconectando" : SALA.ws.readyState !== 1 ? "conectando" : SALA.state ? "en directo" : "entrando",
    estados: {apagada:"Sin sala", conectando:"Abriendo la conexión", entrando:"Conectado: esperando el estado de la sala", "en directo":"Recibiendo la sala al momento",
      reconectando:"Se ha cortado: vuelve a intentarlo sola", rechazada:"La sala ha dicho que no (no existe, llena, nombre cogido, fuera…): espera a que la persona lo cambie"},
    va: {apagada:["conectando", "reconectando"], conectando:["entrando", "en directo", "reconectando", "rechazada", "apagada"], entrando:["en directo", "reconectando", "rechazada", "apagada"],
      "en directo":["reconectando", "rechazada", "apagada", "conectando"], reconectando:["conectando", "entrando", "en directo", "rechazada", "apagada"], rechazada:["conectando", "reconectando", "apagada"]}
  },
  creativo: {
    es: "El turno de Creativo (S.cr.phase). Guardado en mr.cr. Con sala, el turno se juega en el móvil de quien representa (ver creativoMando).",
    lee: () => S.cr ? S.cr.phase : "ninguna",
    estados: {ninguna:"No hay partida", pass:"Le toca a alguien: aún no ha visto su carta", card:"Ve su carta y tira el dado (y la vocal)", play:"Representa la película, con el reloj en marcha", end:"Fin de la partida"},
    va: {ninguna:["pass", "card", "play", "end"], pass:["card", "end", "ninguna"], card:["play", "pass", "end", "ninguna"], play:["pass", "end", "ninguna"], end:["pass", "ninguna"]}
  },
  creativoMando: {
    es: "Quién lleva el turno de Creativo con sala: lo decide en cada pintado si el móvil de quien representa está en la sala (act). Cambia cuando entra o sale un móvil, así que es libre.",
    libre: true,
    lee: () => { const c = S.cr; if(!c || S.view !== "cr" || c.phase === "end") return "fuera"; if(!c.sala) return "este móvil";
      return crDropped(c) ? "desconectado" : crWaiting(c) ? "esperando" : crRemote(c) ? "su móvil" : "este móvil"; },
    estados: {fuera:"No hay un turno de Creativo en pantalla", "este móvil":"Se juega en este móvil (sin sala, el anfitrión o «Jugar su turno en este móvil»)",
      "su móvil":"Se juega en el móvil de quien representa", esperando:"Le toca a alguien cuyo móvil no está en la sala: el turno empieza solo cuando entre",
      desconectado:"El móvil de quien representa se ha caído con el turno empezado: no se enseña su carta y el reloj se para"}
  },
  creativoReloj: {
    es: "El reloj del turno de Creativo (c.end, c.hand.left, c.drop.left).",
    lee: () => { const c = S.cr; if(!c || c.phase !== "play" || !c.time) return "sin reloj"; if(c.hand) return "mano"; if(c.drop) return "caída"; return crLeft(c) > 0 ? "en marcha" : "agotado"; },
    estados: {"sin reloj":"Fuera del turno o sin límite de tiempo", "en marcha":"Corriendo", mano:"Parado: alguien ha levantado la mano y responde en alto", caída:"Parado: el móvil de quien representa se ha desconectado", agotado:"Se ha acabado el tiempo"},
    va: {"sin reloj":["en marcha", "mano", "caída", "agotado"], "en marcha":["mano", "caída", "agotado", "sin reloj"], mano:["en marcha", "caída", "agotado", "sin reloj"],
      caída:["en marcha", "mano", "sin reloj"], agotado:["sin reloj"]}
  },
  cartelera: {
    es: "La ronda de Cartelera (S.ne.phase). Guardada en mr.ne.",
    lee: () => S.ne ? S.ne.phase : "ninguna",
    estados: {ninguna:"No hay partida", ready:"Lista para encender el cartel", writing:"Las letras se van encendiendo", check:"Alguien ha dicho «¡La tengo!»: ¿es correcta?", judge:"¿Quién se lleva los puntos?", end:"Fin de la partida"},
    va: {ninguna:["ready", "writing", "check", "judge", "end"], ready:["writing", "end", "ninguna"], writing:["check", "judge", "ready", "end", "ninguna"],
      check:["judge", "writing", "ready", "end", "ninguna"], judge:["ready", "end", "ninguna"], end:["ready", "ninguna"]}
  },
  reto: {
    es: "El Reto del día de este móvil (mr.reto). Cambia a medianoche de España: lo que se toque después enseña el reto nuevo sin gastar nada (rtCur).",
    lee: () => { const r = lsGet("mr.reto", null); if(!r || typeof r !== "object" || r.day !== madridNow().day) return RETO.loading ? "cargando" : "sin empezar";
      return !r.done ? "jugando" : r.vote == null ? "terminado" : "votado"; },
    estados: {cargando:"Bajando el calendario de retos", "sin empezar":"Hoy aún no se ha abierto", jugando:"Poniendo letras e intentando el título (tres intentos)", terminado:"Acertado o perdido: falta el duelo del día", votado:"Hecho y votado el duelo del día"},
    va: {cargando:["sin empezar", "jugando", "terminado", "votado"], "sin empezar":["jugando", "cargando"], jugando:["terminado", "sin empezar"], terminado:["votado", "sin empezar", "jugando"], votado:["sin empezar", "jugando"]}
  },
  esconde: {
    es: "«Esconde una película» (S.es para esconderla; mr.escondidas para las que te llegan). La película y el mensaje viajan en el enlace, sin servidor.",
    lee: () => { if(S.view === "esconde") return S.es && S.es.film ? "lista" : "eligiendo"; if(S.view !== "escondida") return "fuera"; const r = escCur(); return r && r.done ? "resuelta" : "jugando"; },
    estados: {fuera:"En otra pantalla", eligiendo:"Buscando qué película esconder", lista:"Película elegida: mensaje, nombre y mandar el enlace", jugando:"Resolviendo la que te han escondido", resuelta:"Acertada o perdida: el mensaje a la vista"},
    va: {fuera:["eligiendo", "lista", "jugando", "resuelta"], eligiendo:["lista", "fuera"], lista:["eligiendo", "jugando", "resuelta", "fuera"], jugando:["resuelta", "fuera"], resuelta:["eligiendo", "lista", "fuera"]}
  },
  personajes: {
    es: "La batalla de personajes (S.pjg). Guardada en mr.pjcur.",
    lee: () => { const g = S.pjg; if(!g) return "ninguna"; if(g.champion || S.view === "pjchamp") return "campeón"; if(S.view !== "pjduel") return "pausa";
      return $("#layer .round-card") ? "cartel" : S.busy ? "eligiendo" : "duelo"; },
    estados: {ninguna:"No hay batalla de personajes", cartel:"El cartel de la ronda", duelo:"Dos personajes en pantalla", eligiendo:"Se acaba de elegir", campeón:"Ha terminado", pausa:"Guardada, con otra pantalla delante"},
    va: {ninguna:["cartel", "duelo", "pausa"], cartel:["duelo", "pausa", "ninguna"], duelo:["eligiendo", "cartel", "campeón", "pausa", "ninguna"],
      eligiendo:["duelo", "cartel", "campeón", "pausa", "ninguna"], campeón:["duelo", "cartel", "pausa", "ninguna"], pausa:["duelo", "cartel", "campeón", "ninguna"]}
  },
  mbc: {
    es: "Una partida de Matar, besar o casar (S.mbc, no se guarda). Con sala, el resultado de cada ronda llega del servidor (mres).",
    lee: () => { const m = S.mbc; if(!m) return "ninguna";
      if(m.phase === "pick" && m.sala && SALA.state && SALA.state.mres && SALA.state.mres.id === mbcKey(m)) return "resultado"; return m.phase; },
    estados: {ninguna:"No hay partida", pick:"Elegir a quién matas, besas y con quién te casas", reveal:"Lo que ha hecho la gente (sin sala)", resultado:"Lo que ha elegido cada uno en la sala", end:"Fin de la partida"},
    va: {ninguna:["pick"], pick:["reveal", "resultado", "end", "ninguna"], reveal:["pick", "end", "ninguna"], resultado:["pick", "end", "ninguna"], end:["ninguna", "pick"]}
  },
  vistas: {
    es: "«¿Cuántas has visto?» (S.vi.paso; lo marcado se guarda en mr.vistas). Las películas salen en un orden fijo, el mismo para todo el mundo, en tandas de 20.",
    lee: () => S.view === "vistas" ? S.vi.paso : "fuera",
    estados: {fuera:"En otra pantalla", inicio:"La portada: la presentación o el carné con tu cifra", carta:"Una película en pantalla: vista, quiero verla o no", tanda:"Fin de una tanda de 20: cuántas has visto", lista:"Tus listas: pendientes y vistas"},
    va: {fuera:["inicio", "carta", "tanda", "lista"], inicio:["carta", "lista", "fuera"], carta:["tanda", "inicio", "fuera"], tanda:["carta", "inicio", "lista", "fuera"], lista:["inicio", "fuera"]}
  },
  compat: {
    es: "«¿Sois compatibles?» (S.cp, guardado en mr.compat). El test viaja en el enlace (películas y respuestas), sin servidor: quien lo empieza lo manda; quien lo recibe vota los mismos duelos y ve el resultado.",
    lee: () => S.view === "compat" && S.cp ? S.cp.paso : "fuera",
    estados: {fuera:"En otra pantalla", intro:"La presentación (para quien lo empieza o para quien lo recibe)", duelo:"Dos películas: ¿cuál prefieres?", enviar:"Quien lo empezó ha terminado: toca mandar el enlace", resultado:"El porcentaje y en qué coincidís"},
    va: {fuera:["intro", "duelo", "enviar", "resultado"], intro:["duelo", "fuera"], duelo:["enviar", "resultado", "fuera"], enviar:["intro", "fuera"], resultado:["intro", "fuera"]}
  },
  red: {
    es: "Si este móvil llega al servidor del ranking (NET.state). Sin servidor, el inicio lo avisa y se puede jugar sin conexión.",
    lee: () => NET.state,
    estados: {connecting:"Aún no lo ha intentado", live:"Datos recién llegados del servidor", stale:"No llega: se enseña la última copia guardada", error:"No llega y no hay copia"},
    va: {connecting:["live", "stale", "error"], live:["stale", "error"], stale:["live", "error"], error:["live", "stale"]}
  },
  envios: {
    es: "Votos, resultados del reto y rondas de Personajes que faltan por subir (mr.pending, mr.retoq, mr.pjq). Se suben solos al volver la conexión.",
    libre: true,
    lee: () => { const n = Object.keys(pending).length + retoQ.length + Object.keys(PJQ).length; return !n ? "al día" : NET.offline ? "sin conexión" : "pendientes"; },
    estados: {"al día":"Todo subido", pendientes:"Hay algo por subir", "sin conexión":"Hay algo por subir y el último intento no llegó"}
  }
};
/* MAQUINAS-FIN */
/* Qué máquina describe la pantalla en la que estás (para <body data-fase>) */
const FASE_DE = {duel:"batalla", champ:"batalla", cr:"creativo", ne:"cartelera", reto:"reto", retop:"reto", pjduel:"personajes", pjchamp:"personajes", mbc:"mbc", sala:"sala", join:"sala", vistas:"vistas", compat:"compat", esconde:"esconde", escondida:"esconde"};
const EST = {now:{}, log:[], avisos:[]};
function vigilarEstados(por){
  for(const k in MAQUINAS){
    const m = MAQUINAS[k];
    let s; try{ s = String(m.lee()); }catch(e){ s = "?"; }
    const prev = EST.now[k];
    if(prev === s) continue;
    EST.now[k] = s;
    if(prev === undefined) continue;
    EST.log.push({t:Date.now(), m:k, de:prev, a:s, por:por || S.view}); if(EST.log.length > 80) EST.log.shift();
    usoEstado(k, prev, s);
    const ok = !!m.estados[s] && (m.libre || ((m.va && m.va[prev]) || []).includes(s));
    if(!ok){
      const msg = `${k}: ${prev} → ${s}`;
      if(!EST.avisos.includes(msg)){ EST.avisos.push(msg); if(EST.avisos.length > 40) EST.avisos.shift(); try{ console.warn("[estados] transición no prevista: " + msg); }catch(e){} }
    }
  }
  const f = FASE_DE[S.view];
  if(f && EST.now[f] != null) document.body.dataset.fase = EST.now[f]; else delete document.body.dataset.fase;
}
try{
  Object.defineProperty(window, "movieRetos", {value:Object.freeze({
    /* Dónde está cada máquina ahora, los últimos cambios y los avisos de transiciones no previstas */
    estado(){ vigilarEstados("consulta"); return {pantalla:S.view, maquinas:{...EST.now}, historial:EST.log.slice(-25), avisos:EST.avisos.slice()}; },
    /* Las tablas: estados, a dónde se puede ir y qué significa cada uno */
    maquinas(){ const o = {}; for(const k in MAQUINAS){ const m = MAQUINAS[k]; o[k] = {es:m.es, libre:!!m.libre, estados:{...m.estados}, va:m.va ? JSON.parse(JSON.stringify(m.va)) : null}; } return o; },
    /* Para las pruebas del sorteo: n películas de un mazo ("all" o "fam") o, sin n, el mazo entero barajado; de cada una, si es popular.
       Es un sorteo nuevo cada vez: no dice nada de la partida en marcha. */
    sorteo(n, mazo){ const pool = poolFor(mazo === "fam" ? {theme:"fam"} : null); return (n ? mixPick(pool, n) : mixDeck(pool).reverse()).map(id => ({id, popular:isCore(id), fam:BY_ID[id].g.includes("fam")})); },
    /* Qué marcas lleva la cinta de una película: "r" la estrella de recomendada, "d" la pegatina de descubrimiento. Votando, ninguna. */
    marcas(id, votando){ const f = BY_ID[id]; if(!f) return null; const c = cintaData(f, !!votando); return (c.rec ? "r" : "") + (c.desc && !c.rec ? "d" : ""); },
    /* Abre la ficha de una película */
    ficha(id){ if(BY_ID[id]) openFilm(id); }
  })});
}catch(e){}

function render(soft){
  const v = VIEWS[S.view] || VIEWS.home;
  if(S.view !== "home") needFichas();
  document.body.dataset.view = S.view;
  appTheme();
  document.body.dataset.wide = isWide() ? "1" : "0";
  const main = $("#view");
  const scroll = soft ? main.scrollTop : 0;
  const keep = soft ? focusKey() : null;
  try{
    const prev = soft && v.antes ? v.antes() : null;
    const top = v.top ? v.top() : "", body = v.body();
    $("#topbar").innerHTML = top;
    main.className = v.fixed ? "fixed" : "";
    main.innerHTML = body;
    main.scrollTop = scroll;
    if(v.mount) v.mount(prev);
  }catch(e){
    console.error(e);
    if(window.__mrErr) window.__mrErr("Pantalla " + S.view + ": " + ((e && e.message) || e));
    cuentaErr("Pantalla " + S.view + ": " + ((e && e.message) || e));
    healOnce();
    $("#topbar").innerHTML = "";
    main.className = "";
    const why = String((e && e.message) || e || "").slice(0, 140);
    main.innerHTML = `<section class="cr"><div class="cr-center"><p class="neon-hint">Algo ha fallado</p><h2 class="cr-big" style="font-size:34px">Esta pantalla no se ha podido abrir</h2>
      <p class="cr-lead">Recarga la web. Si vuelve a pasar con una partida guardada, bórrala y empieza otra.</p>
      <button class="btn primary" data-act="reload">Recargar la web</button>${S.view !== "home" ? `<button class="btn secondary" data-act="home">Volver al inicio</button>` : ""}${SAVED_OF[S.view] ? `<button class="link" data-act="reset-view" data-v="${S.view}">Borrar esta partida guardada</button>` : ""}
      <a class="link" href="/reparar">¿Sigue sin cargar? Reparar la web en este móvil</a>
      ${why ? `<p class="hint" style="margin-top:14px;opacity:.8">Detalle para avisar: ${esc(S.view)} · ${esc(why)}</p>` : ""}</div></section>`;
  }
  if(keep) focusBack(keep);
  vigilarEstados();
}
/* Si una pantalla falla, casi siempre es una mezcla de versiones: el modo sin conexión ha dado un archivo de la versión
   anterior y otro de la nueva (pasa con la red lenta justo después de publicar). Se pinta la pantalla de error (nunca
   en blanco) y se recarga sola una vez a los 1,5 s, como mucho cada 2 minutos (mr.heal, solo mientras la pestaña está
   abierta). Se pide al service worker que mire si hay versión nueva, pero sin esperarle: con la red lenta puede tardar. */
function healOnce(){
  try{
    if(Date.now() - (+sessionStorage.getItem("mr.heal") || 0) < 120000) return;
    sessionStorage.setItem("mr.heal", String(Date.now()));
  }catch(e){ return; }
  try{ const sw = navigator.serviceWorker; if(sw && sw.getRegistration) sw.getRegistration().then(r => r && r.update()).catch(() => {}); }catch(e){}
  setTimeout(() => location.reload(), 1500);
}
/* Las partidas guardadas de cada pantalla, para poder borrar una que esté rota */
const SAVED_OF = {duel:"mr.current", champ:"mr.current", cr:"mr.cr", ne:"mr.ne", pjduel:"mr.pjcur", pjchamp:"mr.pjcur", compat:"mr.compat"};
/* Al redibujar una pantalla, el foco vuelve al mismo botón o campo (teclado y lectores de pantalla no se pierden) */
function focusKey(){
  const a = document.activeElement;
  if(!a || a === document.body || $("#layer").innerHTML || !(a.closest && (a.closest("#view") || a.closest("#topbar")))) return null;
  if(a.id) return {id:a.id, end:typeof a.value === "string"};
  if(a.dataset && a.dataset.act) return {act:a.dataset.act, v:a.dataset.v, i:a.dataset.i, side:a.dataset.side, did:a.dataset.id};
  return null;
}
function focusBack(k){
  let el = null;
  if(k.id) el = document.getElementById(k.id);
  else el = [...document.querySelectorAll(`[data-act="${CSS.escape(k.act)}"]`)].find(x => x.dataset.v === k.v && x.dataset.i === k.i && x.dataset.side === k.side && x.dataset.id === k.did) || null;
  if(!el || el.disabled) return;
  try{ el.focus({preventScroll:true}); if(k.end && el.setSelectionRange && /^(text|search|)$/.test(el.type || "")){ const n = el.value.length; el.setSelectionRange(n, n); } }catch(e){}
}
/* Cómo se juega cada modo, en tres pasos, desde su propia pantalla (la página «Cómo se juega» queda de referencia) */
const MODE_HELP = {
  bt:["Batalla", [
    ["Salen dos películas", "Votad a mano alzada (o cada uno en su móvil) y tocad la que gana: pasa de ronda y la otra se elimina."],
    ["Ronda a ronda", "Las que pasan se vuelven a barajar hasta que solo queda una: la mejor película de vuestra batalla."],
    ["¿Empate?", "Decide la que tenga más Óscar, una moneda o el votante más veterano. Cada duelo cuenta en la clasificación de todo el mundo."]]],
  ne:["Cartelera", [
    ["Encended el cartel", "Las letras del título se encienden una a una, en desorden, como un neón que arranca."],
    ["Quien lo sepa, que lo grite", "Pulsa «¡La tengo!» y dice el título en alto. Con varios móviles, cada uno lo puede escribir en el suyo."],
    ["Puntos", "Si acierta, gana tantos puntos como letras quedaban apagadas. Si falla, esa ronda se queda sin puntos."]]],
  cr:["Creativo", [
    ["Tu carta y el dado", "En tu turno ves una película (que nadie más la vea) y el dado dice cómo representarla: teatro, dibujo, neón, vocales, preguntas o eres la estrella."],
    ["Que la adivinen", "Los demás tienen que acertarla antes de que se acabe el tiempo. Si no la conoces, «No la conozco» te da otra."],
    ["Puntos", "Suma un punto quien la adivina y, con tres jugadores o más, también quien la representa. Gana quien llega antes a los puntos acordados."]]],
  es:["Película escondida", [
    ["Alguien la ha elegido para ti", "Pide vocales o consonantes hasta que la reconozcas y escribe el título. Tienes tres intentos."],
    ["Cuantas menos letras, mejor", "Empieza valiendo 100 puntos y baja con cada letra que pides."],
    ["El mensaje", "Si te han escrito algo, lo lees al terminar. Después puedes esconder tú otra."]]],
  rt:["Reto del día", [
    ["Una película escondida", "La misma para todo el mundo, en el letrero. Cambia cada día a medianoche."],
    ["¿Vocal o consonante?", "Tú eliges qué letra pides, y todas cuestan lo mismo. Cada palabra va en su tablilla. Cuando la reconozcas, pulsa «¡La sé!» y escribe el título (da igual una tilde o una errata)."],
    ["Puntos e intentos", "Empieza valiendo 100 puntos y baja con cada letra que pides. Tienes tres intentos. Después, vota el duelo del día y mira qué ha votado la gente."]]]
};
const helpBtn = k => `<button class="icon-btn" data-act="mode-help" data-v="${k}" aria-label="Cómo se juega"><b class="q">?</b></button>`;
function openModeHelp(k){
  const h = MODE_HELP[k]; if(!h) return;
  openSheet(`<h2>Cómo se juega · ${esc(h[0])}</h2>
    <ol class="howto">${h[1].map(([t, d], i) => `<li><span class="howto-n">${i+1}</span><span><b>${esc(t)}</b><span>${esc(d)}</span></span></li>`).join("")}</ol>
    <div class="btn-row" style="margin-top:14px"><button class="btn secondary" data-act="mode-help-all">Todas las reglas</button><button class="btn primary" data-act="close-layer">Entendido</button></div>`);
}
function topBack(title, sub, act){
  return `<button class="icon-btn" data-act="${act||"home"}" aria-label="Volver">${I.back}</button>
    <h1 class="tb-title">${sub ? `<span class="tb-sub">${esc(sub)}</span>` : ""}${esc(title)}</h1>`;
}

/* ---------- Inicio ---------- */
const SND_ON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12"/></svg>';
const SND_OFF = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M17 9l5 6M22 9l-5 6"/></svg>';
const soundBtn = () => `<button class="icon-btn" data-act="sound" aria-label="${SOUND ? "Quitar el sonido" : "Poner el sonido"}" aria-pressed="${SOUND}">${SOUND ? SND_ON : SND_OFF}</button>`;
/* Letras de tubo de neón dibujadas (la N de Cartelera y la ? del Reto): sin bajar una fuente entera para dos letras */
const TUBE = {
  N:'<svg class="tube" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 19V5l10 14V5"/></svg>',
  q:'<svg class="tube" viewBox="0 0 24 24" aria-hidden="true"><path d="M8.6 8.4a3.5 3.5 0 1 1 5.1 3.1c-1.1.6-1.7 1.4-1.7 2.5v.6"/><path d="M12 18.6v.01"/></svg>'
};
/* Bajo cada modo: con cuántos se juega y cuánto dura una partida normal (para saber qué elegir antes de entrar) */
const MEET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.3 2.8-5 5.5-5s4.9 1.7 5.5 5"/><circle cx="17" cy="9" r="2.4"/><path d="M16.2 14.1c2.4.1 4 1.6 4.4 4.4"/></svg>';
// En móviles estrechos, «2+» en vez de «2 o más» para que quepa en una línea
const tileMeta = (n, mins, label) => `<span class="tile-meta" aria-label="${label}">${MEET}<span aria-hidden="true"><span class="tm-l">${n} o más</span><span class="tm-s">${n}+</span> · ${mins} min</span></span>`;
const PJ_ICO = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="2.5" width="16" height="19" rx="2.5"/><circle cx="12" cy="9.6" r="3.3"/><path d="M6.9 18.6c.8-2.9 2.8-4.4 5.1-4.4s4.3 1.5 5.1 4.4"/></svg>';
/* En el móvil la barra solo lleva iconos (el logo grande va debajo); en el ordenador lleva el logo pequeño y los botones con su texto */
VIEWS.home = {
  top: () => `<span class="tb-logo"><img src="/logo/logo.svg" alt="movieRetos" width="1580" height="400"></span><span style="flex:1"></span>
    <button class="icon-btn nav" data-act="go" data-to="reglas" aria-label="Cómo se juega"><b class="q">?</b><span class="nav-l">Cómo se juega</span></button>
    <button class="icon-btn nav" data-act="buscar" aria-label="Buscar una película">${I.lupa}<span class="nav-l">Buscar</span></button>
    <button class="icon-btn nav nav-rank" data-act="go" data-to="ranking" aria-label="Clasificación">${I.trophy}<span class="nav-l">Clasificación</span></button>
    <button class="icon-btn nav" data-act="share-open" aria-label="Compartir movieRetos">${SHI.more}<span class="nav-l">Compartir</span></button>${soundBtn()}`,
  body(){
    const g = lsGet("mr.current", null);
    const resumable = g && g.round && !g.champion && Array.isArray(g.duels);
    const cr = lsGet("mr.cr", null), crOk = cr && Array.isArray(cr.players) && cr.phase !== "end" && cr.players[cr.turn];
    const ne = lsGet("mr.ne", null), neOk = ne && Array.isArray(ne.players) && ne.phase !== "end";
    const first = !lsGet("mr.seen", false);
    const scope = defaultScope();
    const rd = rankData(scope, "all");
    const top = rd.lists.elo.slice(0,5);
    const lastChamp = rd.champs.find(c => c && BY_ID[c.champ]) || null;
    const st = statusInfo();
    const aud = S.homeAud === "fam" ? "fam" : "normal";
    const kidsOk = poolFor({theme:"fam"}).length >= 16;
    /* Tu videoclub: tres usos para volver y para pasárselo a alguien. Cada línea dice por dónde vas. */
    const vc = viCuenta(), cps = cpValida(lsGet("mr.compat", null));
    const cpSub = !cps || cps.paso === "intro" ? "16 duelos. Mándaselo a quien quieras y comparad"
      : cps.paso === "duelo" ? `Vas por el duelo ${cps.i + 1} de ${cps.films.length / 2}. Sigue`
      : cps.paso === "enviar" ? "Tu test está listo: mándaselo a alguien" : "Mira vuestro resultado";
    const mine = `<div class="mine-box"><h2 class="sec">Tu videoclub<span class="sec-new" aria-hidden="true">Nuevo</span></h2>
        <div class="mine">
          <button class="mrow v" data-act="go" data-to="vistas"><span class="mrow-ico">${I.eye}</span><span class="mrow-txt"><b>¿Cuántas has visto?</b><span>${vc.r ? `Llevas ${vc.v} ${vc.v === 1 ? "vista" : "vistas"} de ${vc.r}. Sigue tachando` : "Tacha las que conoces y presume de cifra"}</span></span>${I.chev}</button>
          ${esFilaHTML()}
          <button class="mrow c" data-act="go" data-to="compat"><span class="mrow-ico">${I.heart}</span><span class="mrow-txt"><b>¿Sois compatibles?</b><span>${cpSub}</span></span>${I.chev}</button>
          ${rbTemporada() ? `<button class="mrow r" data-act="go" data-to="rebobinar"><span class="mrow-ico">${I.rew}</span><span class="mrow-txt"><b>Rebobinar ${rbAnio()}</b><span>Tu año en movieRetos, en una imagen para compartir</span></span>${I.chev}</button>` : ""}
          <button class="mrow n" data-act="noche"><span class="mrow-ico">${I.tv}</span><span class="mrow-txt"><b>¿Qué vemos esta noche?</b><span>${vc.p ? `Tienes ${vc.p} ${vc.p === 1 ? "pendiente" : "pendientes"}. Que quede una` : "Ocho que no has visto. Que quede una"}</span></span>${I.chev}</button>
        </div></div>`;
    /* Sin los puntos Elo (no dicen nada a quien no los conoce): carátula pequeña, título, año y director. En el móvil se ven 3; en el ordenador, 5. */
    /* Lo que se ha movido hoy (solo en la global: la foto es del principio del día) */
    const mvOf = id => { if(scope !== "global") return ""; const m = rd.moves.elo[id]; return m === "new" ? `<span class="mv new">NUEVA</span>` : m > 0 ? `<span class="mv up">▲${m}</span>` : ""; };
    const top3 = top.length
      ? `<button class="t3" data-act="go" data-to="ranking" aria-label="Ver la clasificación entera">${top.map((s,i) => { const f = BY_ID[s.id]; return `<span class="t3-row"><b class="t3-pos">${i+1}</b><span class="t3-cov">${sleeveSVG(f)}</span><span class="t3-main"><span class="t3-title">${esc(f.t)}</span><span class="t3-sub">${f.y} · ${esc(f.d)}</span></span>${mvOf(s.id)}</span>`; }).join("")}</button>`
      : `<p class="empty">La clasificación está vacía. La primera batalla que juguéis la estrena, y a partir de ahí se mueve con cada duelo.</p>`;
    const resumes = [
      resumable ? `<button class="resume" data-act="resume"><span style="flex:1"><b>Continuar la batalla</b><span>${esc(roundName(g.round.length))} · ${g.duels.length} de ${g.size-1} duelos jugados</span></span>${I.chev}</button>` : "",
      crOk ? `<button class="resume" data-act="cr-resume"><span style="flex:1"><b>Continuar Creativo</b><span>Le toca a ${esc(cr.players[cr.turn].n)} · ${cr.players.map(p => esc(p.n) + " " + p.c).join(" · ")}</span></span>${I.chev}</button>` : "",
      neOk ? `<button class="resume" data-act="ne-resume"><span style="flex:1"><b>Continuar Cartelera</b><span>Ronda ${Math.min(ne.round, ne.rounds)} de ${ne.rounds}</span></span>${I.chev}</button>` : ""
    ].join("");
    /* Un solo orden en el HTML para móvil y ordenador. En el móvil .hero, .hero-main, .hero-side y .home-low son «display:contents»
       y todo cae en una columna como siempre; en el ordenador se colocan en rejilla y la estantería baja al pie (CSS «order»). */
    /* En el móvil, a quien ya ha jugado algún Reto y tiene pendiente el de hoy le sale lo primero; si no, va detrás de Partida
       rápida. Siempre antes que los libros. En el ordenador no cambia: el letrero va a la derecha (diciembre de 2026) */
    const rHoy = lsGet("mr.reto", null), retoPrimero = Object.keys(retoHist()).length > 0 && !(rHoy && rHoy.day === madridNow().day && rHoy.done);
    const retoLado = `<div class="hero-side">${retoCardHTML()}</div>`;
    return `<section class="home">
      <div class="logo"><img src="/logo/logo.svg" alt="movieRetos" width="1580" height="400" fetchpriority="high"></div>
      <div id="shelf-slot"></div>
      ${netDown() ? netNoteHTML() : ""}
      <div class="hero">
        ${retoPrimero ? retoLado : ""}
        <div class="hero-main">
          <h1 class="hero-h">¿Cuál es la <em>mejor</em> película de la historia?</h1>
          <p class="tagline">${first ? "Dos películas, tú eliges una, hasta coronar a la mejor." : "Las mejores películas de todos los tiempos, para jugar en casa."}</p>
          ${resumes}
          <div class="play">
            <button class="btn primary quick" data-act="quick"><span class="osd-ico">▶</span>Partida rápida</button>
            <div class="play-sub">
              <span>16 películas · unos 5 min${first ? " · sin registrarte" : ""}</span>
              ${kidsOk ? `<span class="seg-mini" role="group" aria-label="Mazo de la partida rápida"><button data-act="home-aud" data-v="normal" aria-pressed="${aud === "normal"}">Normal</button><button data-act="home-aud" data-v="fam" aria-pressed="${aud === "fam"}">Infantil</button></span>` : ""}
            </div>
          </div>
        </div>
        ${retoPrimero ? "" : retoLado}
        ${notaDepHTML()}
      </div>
      <div class="modes-box"><h2 class="sec">Elige cómo jugar</h2>
        <div class="modes">
          <button class="tile batalla" data-act="go" data-to="btsetup"><span class="mode-ico">VS</span><b>Batalla</b><small>Elige entre dos</small>${tileMeta(1, 5, "Solo o en grupo, unos 5 minutos")}</button>
          <button class="tile neon" data-act="go" data-to="nesetup"><span class="mode-ico">${TUBE.N}</span><b>Cartelera</b><small>Adivina el título</small>${tileMeta(2, 10, "De 2 jugadores en adelante, unos 10 minutos")}</button>
          <button class="tile creativo" data-act="go" data-to="crsetup"><span class="mode-ico">${I.dice}</span><b>Creativo</b><small>Mímica y dibujo</small>${tileMeta(2, 20, "De 2 jugadores en adelante, unos 20 minutos")}</button>
          <button class="tile pjs" data-act="go" data-to="pj"><span class="tile-new" aria-hidden="true">Nuevo</span><span class="mode-ico">${PJ_ICO}</span><b>Personajes</b><small>Héroes y villanos</small>${tileMeta(1, 5, "Solo o en grupo, unos 5 minutos")}</button>
        </div>
      </div>
      ${mine}
      <div class="club-box">${puertaHTML()}${historiasHTML()}</div>
      ${ayudaHTML()}
      <div class="home-low">
        <div class="multi">
          <span class="multi-ico" aria-hidden="true">${I.phones}</span>
          <span class="multi-txt"><b>Varios móviles</b><span>Cada uno desde el suyo</span><button class="link" data-act="sala-help">¿Cómo funciona?</button></span>
          <button class="btn secondary" data-act="go" data-to="join">Unirme</button>
        </div>
        <div class="panel rank-box">
          <div class="panel-head"><h2>Clasificación</h2><button class="link" data-act="go" data-to="ranking">Ver entera</button></div>
          ${top3}
          ${lastChamp ? `<p class="t3-champ">${I.trophy}<span>Última campeona: <b>${esc(BY_ID[lastChamp.champ].t)}</b>${lastChamp.upd && Date.now() - lastChamp.upd < 864e5 ? ` · ${ago(lastChamp.upd)}` : ""}</span></p>` : ""}
          <div style="margin-top:10px"><span class="status ${st.cls}"><i></i>${esc(st.txt)}</span></div>
        </div>
        ${installHTML()}
        ${shareBarHTML("home")}
      </div>
      <div class="foot-links"><button data-act="go" data-to="reglas">Cómo se juega</button><a href="/ranking">Ranking</a><a href="/legal#aviso-legal">Aviso legal</a><a href="/legal#privacidad">Privacidad</a><a href="/legal#cookies">Cookies</a></div>
      <p class="foot-note">Gratis, sin registro y sin anuncios.${AMZ ? ` La sección de libros tiene enlaces de afiliado de Amazon: <a href="/legal#afiliacion">cómo funcionan</a>.` : ""}</p>
      <p class="foot-note">Proyecto independiente, sin relación con los estudios. Las películas y los personajes son de sus titulares. <a href="/legal#derechos">Más</a></p>
      <p class="rewind">Rebobine antes de devolver</p>
    </section>`;
  },
  mount(){ const slot = $("#shelf-slot"); if(slot) slot.replaceWith(getShelf()); }
};

/* ---------- Preparar batalla ---------- */
VIEWS.btsetup = {
  top: () => topBack("Batalla", "Preparar") + helpBtn("bt"),
  body(){
    const su = S.setup;
    const max = poolFor(su).length;
    while(su.size > max && su.size > 8) su.size /= 2;
    const players = su.tickets ? `<div class="players">${su.players.map((p,i) => `<div class="player"><input id="bt-p${i}" data-bt-player="${i}" maxlength="18" placeholder="${i === 0 && savedName() ? esc(savedName()) : "Jugador " + (i+1)}" value="${esc(p)}" autocomplete="off">${su.players.length>2 ? `<button class="icon-btn" data-act="bt-delp" data-i="${i}" aria-label="Quitar jugador">${I.x}</button>` : ""}</div>`).join("")}
      ${su.players.length < 12 ? `<button class="ghost" data-act="bt-addp">+ Añadir jugador</button>` : ""}</div>` : "";
    const phones = !!su.room;
    return `<section class="setup">
      <div><span class="field-label">¿Cómo vais a votar?</span>
        <div class="mode-pick">
          <button data-act="bt-vote" data-v="hand" aria-pressed="${!phones}"><b>A mano alzada</b><span>Una sola pantalla. Votáis levantando la mano y tocáis la ganadora.</span></button>
          <button data-act="bt-vote" data-v="phones" aria-pressed="${phones}"><b>Cada uno con su móvil</b><span>Código de sala y QR. Todos votáis desde vuestro teléfono.</span></button>
        </div>
        <button class="link howto-link" data-act="sala-help">¿Cómo funciona lo de varios móviles?</button>
        ${salaPanelHTML()}
        ${phones ? `<button class="switch-row" data-act="bt-mixed" aria-pressed="${!!su.mixed}" style="margin-top:12px"><span class="switch"></span><span><b>Hay gente sin móvil</b><span>Para niños o abuelos: levantan la mano y tú sumas sus votos en esta pantalla. Cierras tú cada votación.</span></span></button>` : ""}
      </div>
      ${filterPicker(su, "bt")}
      <div><span class="field-label">Películas en el torneo</span>
        <div class="chips">${SIZES.map(n => `<button class="chip" data-act="bt-size" data-v="${n}" aria-pressed="${su.size===n}" ${n>max?"disabled":""}>${n}<small>${minutes(n)}</small></button>`).join("")}</div>
        <p class="hint" style="margin-top:8px">${su.size-1} duelos. Se sacan ${su.size} cartas al azar y en cada ronda se vuelven a barajar.</p>
      </div>
      <details class="more" id="bt-more" ${S.btMore ? "open" : ""}>
        <summary><span><b>Entradas de cine</b><small>${su.tickets ? "Activadas: cada jugador recibe una entrada secreta" : "Un juego extra para jugar en grupo"}</small></span>${I.chev}</summary>
        <div class="more-body">
          <div>
            <button class="switch-row" data-act="bt-tickets" aria-pressed="${su.tickets}"><span class="switch"></span><span><b>Entradas de cine</b><span>Cada jugador recibe entradas al azar sin saber de qué película son. Quien tenga la entrada de la ganadora se lleva el Óscar.</span></span></button>
            ${players}
          </div>
        </div>
      </details>
      <button class="btn primary" data-act="bt-start">Empezar · ${su.size} películas · ${minutes(su.size)}</button>
    </section>`;
  }
};

/* ---------- Lógica de batalla ---------- */
function savedName(){ return (lsGet("mr.name", "") || "").trim().slice(0, 18); }
function defName(p, i){ return (p||"").trim() || (i === 0 && savedName()) || ("Jugador " + (i+1)); }
function newKey(){ const a = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"; let k = ""; for(let i = 0; i < 24; i++) k += a[rnd(a.length)]; return k; }
/* n películas del mazo, con la parte de populares que les toca (si las populares o el resto no dan, se completa con lo que haya) */
function mixPick(pool, n){
  const core = shuffle(pool.filter(isCore)), rest = shuffle(pool.filter(id => !isCore(id)));
  const x = n * coreShare(core.length, rest.length), base = Math.floor(x);   // si tocan 13,5 de 16: 13 o 14, para que la media salga exacta
  let c = Math.min(core.length, base + (rnd(1000) < (x - base) * 1000 ? 1 : 0)), r = n - c;
  if(r > rest.length){ r = rest.length; c = Math.min(core.length, n - r); }
  return shuffle(core.slice(0, c).concat(rest.slice(0, r)));
}
/* Mazo entero para Cartelera y Creativo (se saca con pop): de cada 10 cartas, las populares que les tocan (8 o 9 si son el 84 %) */
function mixDeck(pool){
  const core = shuffle(pool.filter(isCore)), rest = shuffle(pool.filter(id => !isCore(id))), out = [];
  const x = 10 * coreShare(core.length, rest.length), base = Math.floor(x);
  while(core.length || rest.length){
    const chunk = [], c = base + (rnd(1000) < (x - base) * 1000 ? 1 : 0);
    for(let i = 0; i < 10; i++){
      const src = i < c ? (core.length ? core : rest) : (rest.length ? rest : core);
      if(!src.length) break;
      chunk.push(src.pop());
    }
    out.push(...shuffle(chunk));
  }
  return out.reverse();
}
function startBattle(cfg){
  lsSet("mr.seen", true);
  const su = cfg || S.setup;
  const pool = poolFor(su);
  let size = su.size; while(size > pool.length && size > 8) size /= 2;
  /* «¿Qué vemos esta noche?» trae sus películas elegidas (cfg.ids); lo demás las saca al azar del mazo */
  const own = Array.isArray(su.ids) && su.ids.length === size && su.ids.every(id => BY_ID[id]) && new Set(su.ids).size === size;
  const ids = own ? su.ids.slice() : mixPick(pool, size);
  const g = {id:uid(), key:newKey(), at:Date.now(), deck:deckCode("all"), theme:audOf(su) === "fam" ? "fam" : null, decade:null, size, round:ids, next:[], idx:0, duels:[], stack:[], champion:null, tickets:null, showRound:true};
  if(own && su.noche) g.noche = true;
  if(su.tickets){
    const names = su.players.map((p,i) => defName(p,i));
    const holder = {};
    shuffle(ids).forEach((id,i) => { holder[id] = i % names.length; });
    g.tickets = {names, holder};
  }
  if(!cfg){ lsSet("mr.setup", Object.assign({}, su, {room:false})); }
  if(!cfg && su.room && SALA.role === "host" && SALA.code) g.sala = {code:SALA.code, key:SALA.key, mixed:!!su.mixed, vt:0};
  S.game = g; saveCurrent();
  if(!g.noche) cuenta("batalla.inicio");
  go("duel");
}
function saveCurrent(){ if(S.game) lsSet("mr.current", S.game); }
function gameDoc(g){ return {id:g.id, v:1, at:g.at, upd:Date.now(), deck:g.deck, size:g.size, duels:g.duels.slice(), champ:g.champion || null, done:!!g.champion}; }
function persistGame(announce){
  const g = S.game; if(!g) return;
  if(!g.key) g.key = newKey();
  saveCurrent();
  const doc = gameDoc(g);
  if(!g.duels.length){ LOCAL = LOCAL.filter(d => d.id !== g.id); lsSet("mr.torneos", LOCAL); }
  else saveLocalDoc(doc);
  if(g.duels.length || g.sent){ g.sent = true; queueGlobal(Object.assign({}, doc, {key:g.key, announce:!!announce})); }
  bump();
}
function curPair(g){ return [g.round[g.idx*2], g.round[g.idx*2+1]]; }

function pick(side){
  const g = S.game; if(!g || S.busy || g.champion) return;
  const [a, b] = curPair(g);
  const w = side === 0 ? a : b, l = side === 0 ? b : a;
  S.busy = true;
  if(!lsGet("mr.coached", false)) lsSet("mr.coached", true);
  if(g.sala && SALA.role === "host") salaSend({t:"result", id:duelKey(g), w});
  const els = document.querySelectorAll(".pick");
  if(els.length === 2){
    els[side].classList.add("win"); els[1-side].classList.add("lose");
    els[side].querySelector(".stamp").textContent = "Zona Óscar";
    els[1-side].querySelector(".stamp").textContent = "A la basura";
  }
  vibrate(18); sfx("pick");
  g.vtry = 0; clearInterval(resT);
  g.stack.push(JSON.stringify({round:g.round, next:g.next, idx:g.idx, n:g.duels.length, champion:g.champion}));
  if(g.stack.length > 25) g.stack.shift();
  g.duels.push(w + ">" + l);
  g.next.push(w);
  g.idx++;
  if(g.idx*2 >= g.round.length){
    if(g.next.length === 1){ g.champion = g.next[0]; }
    else { g.round = shuffle(g.next); g.next = []; g.idx = 0; g.showRound = true; }
  }
  persistGame(true);
  setTimeout(() => {
    S.busy = false;
    // Si mientras tanto se ha salido de la batalla («atrás» → Salir o Abandonar), nadie se mueve de pantalla
    // (antes llevaba a la campeona sin batalla y salía «Esta pantalla no se ha podido abrir»)
    if(S.game !== g) return;
    if(S.view !== "duel"){ if(g.champion) lsDel("mr.current"); return; }
    if(g.champion){ lsDel("mr.current"); go("champ"); }
    else render();
  }, reduceMotion() ? 250 : 720);
}
/* Tocar una carta: sin sala, gana al momento; con sala, es el voto del anfitrión */
function tapPick(side){
  const g = S.game; if(!g || S.busy || g.champion) return;
  if(!g.sala) return pick(side);
  const st = SALA.state;
  const how = salaTapClosed(st, duelKey(g));
  if(how === "result"){ const [a, b] = curPair(g); openResult(st.result, a, b); return; }
  if(how === "pick") return pick(side);
  if(!st || !st.open || !st.duel || st.duel.id !== duelKey(g)){ salaSendDuel(); toast(salaOpen() ? "Espera: se está mandando el duelo" : "Reconectando con la sala…"); return; }
  salaSend({t:"hostvote", id:st.duel.id, c:side}); vibrate(15); sfx("pick");
}
/* La pantalla principal toca una carta con sala (Batalla y Personajes), según el estado de la votación (ESTADOS.md, votacion):
   · resultado, pero su hoja se ha cerrado sin decidir (atrás, Esc, fuera): se vuelve a enseñar ("result");
   · empate o nadie ha votado: decide quien toca (por ejemplo, «el votante más veterano») ("pick");
   · sin conexión con la sala tras dos intentos (un bloqueo, sin cupo): decide quien toca, para no quedarse atascados ("pick").
   Antes, en los dos primeros casos el servidor ignoraba el duelo repetido y salía «Espera: se está mandando el duelo» para siempre. */
function salaTapClosed(st, key){
  if(!salaOpen()){ if(SALA.retry >= 2){ toast("Sin conexión con la sala: gana la que toques"); return "pick"; } return ""; }
  if(!st || !st.duel || st.duel.id !== key || st.open || !st.result || st.result.final) return "";
  return st.result.w ? "result" : "pick";
}
function undo(){
  const g = S.game; if(!g || !g.stack.length || S.busy) return;
  const prev = JSON.parse(g.stack.pop());
  g.round = prev.round; g.next = prev.next; g.idx = prev.idx; g.champion = prev.champion || null;
  g.duels = g.duels.slice(0, prev.n);
  g.showRound = false; g.vtry = 0; g.vn = (g.vn || 0) + 1;
  persistGame(false);
  if(S.view !== "duel") go("duel"); else render();
}

/* ---------- Pantalla grande (ordenador, tablet en horizontal, tele) ---------- */
const WIDE_Q = "(min-width:1000px) and (min-height:560px)";
const isWide = () => { try{ return matchMedia(WIDE_Q).matches; }catch(e){ return false; } };
try{ matchMedia(WIDE_Q).addEventListener("change", () => { if(S.view === "duel" || S.view === "home") render(true); }); }catch(e){}
function duelSideHTML(g){
  const n = g.round.length;
  let join = "";
  if(g.sala && SALA.code){
    ensureQR();
    join = `<div class="side-join"><div class="sala-qr">${qrSVG(salaLink(SALA.code))}</div><div><span class="field-label">Únete con tu móvil</span><div class="sala-code">${esc(SALA.code)}</div><p class="hint">Escanea el QR o entra en <b>movieretos.com</b> → «Unirme a una sala».</p></div></div>`;
  }else{
    join = `<div class="side-keys"><span class="field-label">Desde el teclado</span><p><kbd>←</kbd> <kbd>→</kbd> o <kbd>1</kbd> <kbd>2</kbd> para elegir la que gane. <kbd>F</kbd> para pantalla completa.</p></div>`;
  }
  return `<aside class="stage-side" id="stage-side">
    <div class="side-round"><span class="round-eyebrow">${esc(battleName(g))}</span><b>${esc(roundName(n))}</b><span>Duelo ${g.idx+1} de ${n/2} · ${g.duels.length} de ${g.size-1} jugados</span></div>
    ${g.sala ? voteBarHTML() : ""}
    ${join}
  </aside>`;
}
// Las carátulas tan grandes como quepan en alto, sin deformarse
function fitDuel(){
  const d = $(".stage.wide .duel"); if(!d) return;
  const stage = d.closest(".stage"); if(stage) stage.style.gridTemplateColumns = "";
  d.style.maxWidth = "none";
  const h = d.clientHeight, gap = parseFloat(getComputedStyle(d).columnGap) || 40;
  const colW = (d.clientWidth - gap) / 2;
  const w = Math.max(160, Math.min(colW, Math.floor(h / 1.65)));
  const total = Math.round(w * 2 + gap) + "px";
  d.style.maxWidth = total;
  const ds = $(".duel-descs"); if(ds) ds.style.maxWidth = total;
  // La primera columna mide lo que las carátulas: así el grupo (carátulas + panel) queda centrado y sin hueco
  if(stage) stage.style.gridTemplateColumns = `${total} clamp(300px,24vw,400px)`;
}
window.addEventListener("resize", () => { if(S.view === "duel") fitDuel(); });
function toggleFullscreen(){
  try{
    if(document.fullscreenElement) document.exitFullscreen();
    else if(document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
  }catch(e){}
}

/* ---------- Duelo ---------- */
VIEWS.duel = {
  fixed: true,
  top(){
    const g = S.game;
    const n = g.round.length;
    return `<button class="icon-btn" data-act="bt-quit" aria-label="Salir de la batalla">${I.x}</button>
      <h1 class="tb-title"><span class="tb-sub osd">▶ Play · duelo ${g.idx+1}/${n/2}</span>${esc(roundName(n))}</h1>
      ${salaChip(g.sala)}
      <button class="icon-btn fs-btn" data-act="fullscreen" aria-label="Pantalla completa">${I.fs}</button>
      <span class="status ${statusInfo().cls}" title="${esc(statusInfo().txt)}"><i></i></span>`;
  },
  body(){
    const g = S.game;
    const [a, b] = curPair(g);
    const fa = BY_ID[a], fb = BY_ID[b];
    const pct = Math.round(g.duels.length/(g.size-1)*100);
    const wide = isWide();
    const mine = g.sala && SALA.state && SALA.state.open && SALA.state.duel && SALA.state.duel.id === duelKey(g) && SALA.state.you ? SALA.state.you.vote : null;
    const desc = f => { const x = fichaOf(f.id); return `<div class="duel-desc"><b>${esc(f.t)}</b><span>${f.y} · ${esc(f.d)}</span>${x ? `<p>${esc(x.d)}</p>` : ""}</div>`; };
    const pairs = g.round.length / 2;
    const strip = !wide && pairs <= 32 ? `<div class="round-strip" role="img" aria-label="Duelo ${g.idx+1} de ${pairs}">${Array.from({length:pairs}, (_, i) => i < g.idx && g.next[i] ? `<i class="done" style="${paletteStyle(BY_ID[g.next[i]])}"></i>` : `<i class="${i === g.idx ? "now" : ""}"></i>`).join("")}</div>` : "";
    const coached = !!lsGet("mr.coached", false) || !!g.sala;
    return `<div class="stage${wide ? " wide" : ""}${g.sala ? " with-sala" : ""}">
      ${strip}<section class="duel ${coached ? "" : "nudge"}">
        <div class="slot"><button class="pick ${mine === 0 ? "mine" : ""}" data-act="pick" data-side="0" aria-label="Elegir ${esc(fa.t)}">${cardHTML(fa, "", true)}${stripHTML(fa)}<span class="stamp" aria-hidden="true"></span></button>${wide ? "" : infoBtn(fa)}</div>
        <div class="vs" aria-hidden="true">VS</div>
        <div class="slot"><button class="pick ${mine === 1 ? "mine" : ""}" data-act="pick" data-side="1" aria-label="Elegir ${esc(fb.t)}">${cardHTML(fb, "", true)}${stripHTML(fb)}<span class="stamp" aria-hidden="true"></span></button>${wide ? "" : infoBtn(fb)}</div>
      </section>
      ${wide ? `<div class="duel-descs">${desc(fa)}${desc(fb)}</div>${duelSideHTML(g)}` : ""}
      </div>
      <footer class="duel-bar">
        <div class="land-head"><button class="icon-btn" data-act="bt-quit" aria-label="Salir de la batalla">${I.x}</button><span>${esc(roundName(g.round.length))} · ${g.idx+1}/${g.round.length/2}</span>${salaChip(g.sala)}</div>
        ${g.sala && !wide ? voteBarHTML() : g.sala ? "" : coached ? `<p class="neon-hint" style="font-size:16px">◀ Toca la que gane ▶</p>` : `<p class="neon-hint coach">Toca la película que prefieras. La otra se elimina.</p>`}
        <div class="duel-actions">
          <button class="pill-btn" data-act="undo" ${g.stack.length ? "" : "disabled"}>${I.undo}Deshacer</button>
          <span class="duel-count">${g.duels.length}/${g.size-1}</span>
          <button class="pill-btn" data-act="tie">${I.scale}Empate</button>
        </div>
        <div class="progress" aria-label="Progreso del torneo"><i style="width:${pct}%"></i></div>
      </footer>`;
  },
  mount(){
    const g = S.game, showing = g.showRound;
    fitDuel();
    $("#view").classList.add("is-duel"); if(isWide()) $("#view").classList.add("is-wide");
    if(g.sala){
      if(SALA.role !== "host" || SALA.code !== g.sala.code) salaStart("host", g.sala.code, {key:g.sala.key});
      if(!showing && !$("#layer .round-card")) salaSendDuel();
    }
    if(showing){ g.showRound = false; saveCurrent(); showRound(g); }
  }
};

function showRound(g){
  const n = g.round.length, start = !g.duels.length;
  const list = g.round.map(id => `<span class="s-${BY_ID[id].s}">${esc(BY_ID[id].t)}</span>`).join("");
    const kids = g.theme === "fam";
  // Al empezar: de dónde salen las películas. En las rondas siguientes: quién se ha clasificado.
  const body = start
    ? `<p class="round-intro">${g.noche ? `${n} candidatas para esta noche. La que quede en pie es la que se ve.` : `${n} películas elegidas al azar entre las ${kids ? "mejores películas infantiles" : "mejores y más populares"} de todos los tiempos.`}</p>
      <p class="round-left">${n/2} ${n/2===1?"duelo":"duelos"}</p>`
    : `<p class="round-left">Quedan ${n} películas · ${n/2} ${n/2===1?"duelo":"duelos"}</p>
      <span class="round-sub">Clasificadas</span>
      ${n <= 64 ? `<div class="survivors">${list}</div>` : ""}`;
  $("#layer").innerHTML = `<div class="overlay" role="dialog" aria-modal="true" aria-label="${esc(roundName(n))}">
    <div class="round-card">
      <span class="round-eyebrow">${start ? esc(battleName(g)) : "Siguiente ronda"}</span>
      <h2 class="round-name">${esc(roundName(n))}</h2>
      ${body}
      <p class="hint">${g.sala ? (g.sala.mixed ? "Los que tienen móvil votan en él; los demás, a mano alzada, y tú sumas sus votos. Tú cierras cada votación. Gana la más votada y se ve quién ha votado a cada una." : "Cada uno vota desde su móvil, y tú también tocando una carta. No pasa al siguiente duelo hasta que votan todos. Gana la más votada y se ve quién ha votado a cada una.") : lsGet("mr.coached", false) ? "Votad a mano alzada y tocad la película que gane. La más votada pasa a la zona Óscar; la otra, a la basura." : "Toca la película que prefieras: pasa a la siguiente ronda y la otra se elimina. Si jugáis varios, votad a mano alzada y tocad la ganadora."}</p>
      <button class="btn primary" data-act="round-go">${n === 2 ? "¡Que empiece la final!" : "Empezar ronda"}</button>
    </div></div>`;
}

/* ---------- Empate ---------- */
function openTie(head, nobody){
  const g = S.game; const [a, b] = curPair(g); const fa = BY_ID[a], fb = BY_ID[b];
  if(typeof head !== "string") head = "";
  openSheet(`${head || "<h2>Empate</h2>"}<p class="lead">${nobody ? "Podéis repetir la votación o decidirlo de otra forma:" : "Poneos de acuerdo en cómo desempatar:"}</p>
    ${g.sala ? `<button class="opt" data-act="tie-revote">${I.undo}<span><b>Repetir la votación</b><span>${g.sala.vt ? `Otra vez, con ${g.sala.vt} segundos.` : "Otra vez, desde los móviles."}</span></span></button>` : ""}
    <button class="opt" data-act="tie-oscars">${I.trophy.replace('<svg','<svg fill="currentColor" style="color:var(--oro)"')}<span><b>La que más Óscar tenga</b><span>${esc(fa.t)}: ${fa.o} · ${esc(fb.t)}: ${fb.o}</span></span></button>
    <button class="opt" data-act="tie-coin">${I.coin}<span><b>Lanzar una moneda</b><span>Cara para una, cruz para la otra.</span></span></button>
    <button class="opt" data-act="tie-elder">${I.elder}<span><b>Decide el votante más veterano</b><span>Que toque él su película.</span></span></button>`);
}
function tieOscars(){
  const g = S.game; const [a, b] = curPair(g); const fa = BY_ID[a], fb = BY_ID[b];
  if(fa.o === fb.o){ toast(`Empatan también en Óscar (${fa.o}). Toca lanzar la moneda.`); setTimeout(tieCoin, 300); return; }
  closeSheet(); setTimeout(() => pick(fa.o > fb.o ? 0 : 1), 150);
}
function tieCoin(){
  const g = S.game; const [a, b] = curPair(g); const fa = BY_ID[a], fb = BY_ID[b];
  const res = rnd(2);
  openSheet(`<h2>A cara o cruz</h2><p class="lead">Cara: ${esc(fa.t)}. Cruz: ${esc(fb.t)}.</p>
    <div class="coin-stage"><div class="coin ${res===0?"spin-a":"spin-b"}"><div class="coin-face">${esc(fa.t)}</div><div class="coin-face back">${esc(fb.t)}</div></div></div>`);
  sfx("coin");
  const key = duelKey(g);
  setTimeout(() => { if(S.game !== g || duelKey(g) !== key || !document.querySelector("#layer .coin")) return; closeSheet(); pick(res); }, reduceMotion() ? 600 : 2100);
}

/* ---------- Campeona ---------- */
function savedLine(){
  const n = Object.keys(pending).length;
  if(n && NET.offline) return "Guardada en este móvil. Se subirá al ranking global en cuanto vuelva la conexión.";
  if(n) return "Subiendo al ranking global…";
  return "Guardada en el ranking global y en este móvil.";
}
function cssVars(cls, names){
  const el = document.createElement("div"); el.className = cls; el.style.cssText = "position:absolute;visibility:hidden;width:1px;height:1px";
  document.body.appendChild(el); const cs = getComputedStyle(el); const out = {};
  names.forEach(n => { out[n] = cs.getPropertyValue(n).trim(); }); el.remove(); return out;
}
function rrect(x, X, Y, W, H, r){ x.beginPath(); x.moveTo(X+r, Y); x.arcTo(X+W, Y, X+W, Y+H, r); x.arcTo(X+W, Y+H, X, Y+H, r); x.arcTo(X, Y+H, X, Y, r); x.arcTo(X, Y, X+W, Y, r); x.closePath(); }
async function champImage(g){
  const f = BY_ID[g.champion];
  // las texturas del cartón de la cinta, como mucho 2,5 s (sin ellas, la cinta sale sin desgaste)
  try{ if(typeof CintaVHS !== "undefined" && CintaVHS.texturas) await Promise.race([CintaVHS.texturas(), sleep(2500)]); }catch(e){}
  try{ await Promise.all(['900 80px "Big Shoulders Display"','400 40px "Courier Prime"','400 40px "VT323"','400 80px "Shrikhand"','700 40px "Figtree"'].map(q => document.fonts.load(q))); }catch(e){}
  const W = 1080, H = 1350, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d");
  const bg = x.createRadialGradient(W/2, -100, 50, W/2, 0, H); bg.addColorStop(0, "#37274d"); bg.addColorStop(.62, "#1a1324"); bg.addColorStop(1, "#1a1324");
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.textAlign = "center"; x.textBaseline = "alphabetic";
  // Logo: Shrikhand con sombra a dos tintas y las cinco franjas de las cintas
  x.font = '400 104px "Shrikhand", "Arial Black", sans-serif';
  x.fillStyle = "#f4b41a"; x.fillText("movieRetos", W/2 + 10, 164 + 10);
  x.fillStyle = "#f26a2e"; x.fillText("movieRetos", W/2 + 5, 164 + 5);
  x.fillStyle = "#f8efe0"; x.fillText("movieRetos", W/2, 164);
  ["#8c0027","#dd4111","#f1a512","#a1d4b1","#2baf90"].forEach((c, i) => { x.fillStyle = c; x.fillRect(W/2 - 150 + i*60, 196, 60, 9); });
  x.font = '400 50px "VT323", monospace'; x.fillStyle = "#f4b41a"; x.fillText("▶ MI MEJOR PELÍCULA", W/2, 252);
  // Carátula: la cinta VHS de la película (la misma que en la web), con el marco y el brillo dorados de la campeona
  const sc = cssVars(`vhs s-${f.s}`, ["--sc"]);
  const cw = 500, ch = 825, cx = (W - cw)/2, cy = 280;
  x.save(); x.shadowColor = "#f4b41a"; x.shadowBlur = 60; rrect(x, cx, cy, cw, ch, 12); x.fillStyle = "#dfe2e2"; x.fill(); x.restore();
  x.save(); rrect(x, cx, cy, cw, ch, 12); x.clip();
  if(typeof CintaVHS !== "undefined") CintaVHS.pintar(x, cx, cy, cw, ch, {...cintaData(f), anillo:sc["--sc"] || null});
  else{ const p = palHex(f); x.fillStyle = "#" + p[1]; x.fillRect(cx, cy, cw, ch); x.fillStyle = "#fff"; x.font = '900 64px "Big Shoulders Display", sans-serif'; x.fillText(f.t.toUpperCase().slice(0, 18), W/2, cy + ch - 60); }
  x.restore();
  x.strokeStyle = "#f4b41a"; x.lineWidth = 6; rrect(x, cx, cy, cw, ch, 12); x.stroke();
  // Texto final
  x.textAlign = "center"; x.fillStyle = "#e8e2d7"; x.font = '700 42px "Figtree", sans-serif';
  x.fillText(`Ganó una batalla de ${g.size} películas`, W/2, cy + ch + 78);
  x.fillStyle = "#bdb7ca"; x.font = '400 36px "Figtree", sans-serif'; x.fillText("¿Cuál sería la tuya?", W/2, cy + ch + 128);
  x.fillStyle = "#a9e4c4"; x.font = '400 52px "VT323", monospace'; x.fillText("MOVIERETOS.COM", W/2, cy + ch + 196);
  return cv;
}
/* Barra de compartir: enlaces directos a WhatsApp, Telegram, X y Facebook (sin scripts ni cookies de fuera), copiar y el menú del móvil */
const SHI = {
  wa:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.2a8.8 8.8 0 0 0-7.5 13.4L3.2 20.8l4.3-1.2A8.8 8.8 0 1 0 12 3.2z"/><path d="M9.2 8.2c-.3 1.3.5 3 1.9 4.4s3.1 2.2 4.4 1.9l.8-1.3-2.1-1.1-.8.7c-.7-.3-1.6-1.1-1.9-1.9l.7-.8-1.1-2.1z" fill="currentColor" stroke="none"/></svg>',
  ig:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.9" r="1.1" fill="currentColor" stroke="none"/></svg>',
  tt:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12.5.02c1.3-.02 2.6-.01 3.9-.02.1 1.5.6 3.1 1.8 4.2 1.1 1.1 2.7 1.6 4.2 1.8v4c-1.4 0-2.9-.3-4.2-1-.6-.3-1.1-.6-1.6-.9 0 2.9 0 5.8 0 8.7-.1 1.4-.5 2.8-1.4 3.9-1.3 1.9-3.6 3.2-5.9 3.2-1.4.1-2.9-.3-4.1-1-2-1.2-3.4-3.4-3.6-5.7 0-.5 0-1 0-1.5.2-1.9 1.1-3.7 2.6-5 1.7-1.4 4-2.1 6.2-1.7 0 1.5 0 3-.1 4.4-1-.3-2.1-.2-3 .4-.6.4-1.1 1-1.4 1.8-.2.5-.1 1.1-.1 1.6.2 1.6 1.8 3 3.5 2.9 1.1 0 2.2-.7 2.8-1.6.2-.3.4-.7.4-1.1.1-1.8.1-3.6.1-5.4 0-4 0-8.1 0-12.1z"/></svg>',
  tg:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.4 3.6 2.9 10.7c-.9.4-.9 1.1-.2 1.3l4.7 1.5 1.8 5.5c.2.6.4.8.9.8.4 0 .6-.2.9-.5l2.2-2.1 4.6 3.4c.9.5 1.5.2 1.7-.8l3-14.3c.3-1.3-.5-1.9-1.6-1.4zM9.3 13.2l8.6-5.4c.4-.3.8-.1.5.2l-7.1 6.4-.3 3.1z"/></svg>',
  x:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>',
  fb:'<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13.6 21.5v-8h2.7l.5-3.2h-3.2V8.2c0-.9.4-1.7 1.8-1.7h1.5V3.7s-1.3-.2-2.5-.2c-2.6 0-4.3 1.6-4.3 4.4v2.4H7.3v3.2h2.8v8z"/></svg>',
  cp:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" aria-hidden="true"><rect x="8.5" y="8.5" width="11" height="12" rx="2.2"/><path d="M15.5 5.5v-.3A1.7 1.7 0 0 0 13.8 3.5H6.2a1.7 1.7 0 0 0-1.7 1.7v9.6a1.7 1.7 0 0 0 1.7 1.7h.3"/></svg>',
  more:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3.5M7.8 7.6 12 3.5l4.2 4.1M5 12.5v6.3c0 .9.7 1.7 1.7 1.7h10.6c1 0 1.7-.8 1.7-1.7v-6.3"/></svg>'
};
let SHARE_CTX = {};
function shareData(k){
  const o = location.origin + "/";
  if(k === "champ" && S.game && S.game.champion){
    if(S.game.noche) return {text:`Esta noche vemos ${BY_ID[S.game.champion].t}. Lo hemos decidido a duelos en movieRetos. ¿Y vosotros?`, url:o};
    return {text:`Mi mejor película en movieRetos: ${BY_ID[S.game.champion].t}. Ganó una batalla a votación. ¿Cuál sería la tuya?`, url:o};
  }
  if(k === "room" && SALA.state && SALA.state.champ && BY_ID[SALA.state.champ]) return {text:`Hemos votado la mejor película en movieRetos: ${BY_ID[SALA.state.champ].t}. ¿Cuál sería la tuya?`, url:o};
  if(k === "ne" && S.ne) return {text:`Cartelera en movieRetos: adivina la película mientras se enciende el cartel, letra a letra y en desorden. ${podiumText(S.ne.players)}. ¿Me ganas?`, url:o};
  if(k === "cr" && S.cr) return {text:`Creativo en movieRetos: mímica, dibujo, vocales… para que adivinen películas. ${podiumText(S.cr.players)}. ¿Me ganas?`, url:o};
  if(k === "vistas"){ const c = viCuenta(), lvl = viNivel(c.v, c.r); if(c.r) return {text:`He visto ${c.v} de ${c.r} películas en movieRetos${lvl ? ` («${lvl}»)` : ""}. ¿Y tú?`, url:o + "?vistas"}; }
  if(k === "compat" && S.cp){
    const c = S.cp, n = c.films.length / 2;
    if(c.paso === "enviar") return {text:`¿Somos compatibles en cine? Yo ya he elegido entre ${n} parejas de películas. Elige tú y vemos en cuánto coincidimos.`, url:cpLink(c)};
    if(c.paso === "resultado"){ const r = cpRes(c); return {text:`Compatibilidad de cine: ${r.pct} %. «${cpFrase(r.pct)}». Hemos coincidido en ${r.m} de ${r.n} duelos.`, url:cpLink(c)}; }
    return {text:"¿Somos compatibles en cine? Un test de 16 duelos de películas para dos, en movieRetos.", url:o + "?compat"};
  }
  if(k === "esconde" && S.es && S.es.film) return {text:"Te he escondido una película en movieRetos. ¿Sabrás cuál es?" + (S.es.msg ? " Lleva un mensaje dentro." : ""), url:esLink()};
  if(k === "escondida"){ const r = escCur(); if(r && r.done) return escResData(r); }
  if(k === "retar"){ const r = retoState(); if(r && r.done) return retarData(r); }
  if(k === "reto"){ const r = retoState(); if(r && r.done) return {text:retoShareText(r).split("\n").slice(0, -1).join("\n"), url:o + "?reto"}; }
  return {text:"movieRetos: el juego de películas para jugar en casa, con el móvil de cada uno. Batallas, mímica, adivinar títulos… Gratis y sin registro.", url:o};
}
function shareBarHTML(k, label){
  const d = shareData(k); SHARE_CTX[k] = d;
  const t = encodeURIComponent(d.text), u = encodeURIComponent(d.url), full = encodeURIComponent(d.text + " " + d.url);
  const a = (cls, href, name, ico) => `<a class="sh ${cls}" href="${href}" target="_blank" rel="noopener noreferrer" aria-label="Compartir por ${name}" title="${name}">${ico}</a>`;
  return `<div class="sharebar" role="group" aria-label="Compartir">${label === false ? "" : `<span class="sharebar-label">${esc(label || "Pásaselo a alguien")}</span>`}
    <div class="sharebar-row">
      ${a("wa", "https://wa.me/?text=" + full, "WhatsApp", SHI.wa)}
      <button class="sh ig" type="button" data-act="sh-app" data-app="ig" data-k="${k}" aria-label="Compartir por Instagram" title="Instagram">${SHI.ig}</button>
      <button class="sh tt" type="button" data-act="sh-app" data-app="tt" data-k="${k}" aria-label="Compartir por TikTok" title="TikTok">${SHI.tt}</button>
      ${a("tg", "https://t.me/share/url?url=" + u + "&text=" + t, "Telegram", SHI.tg)}
      ${a("x", "https://twitter.com/intent/tweet?text=" + t + "&url=" + u, "X", SHI.x)}
      ${a("fb", "https://www.facebook.com/sharer/sharer.php?u=" + u, "Facebook", SHI.fb)}
      <button class="sh cp" type="button" data-act="sh-copy" data-k="${k}" aria-label="Copiar el enlace" title="Copiar">${SHI.cp}</button>
      ${navigator.share ? `<button class="sh more" type="button" data-act="sh-more" data-k="${k}" aria-label="Más opciones para compartir" title="Más">${SHI.more}</button>` : ""}
    </div></div>`;
}
/* Compartir en cualquier juego: menú del móvil o, si no hay, copiar */
async function shareOut(text, url){
  try{ if(navigator.share){ await navigator.share({title:"movieRetos", text, url}); return; } }catch(e){ if(e && e.name === "AbortError") return; }
  try{ await navigator.clipboard.writeText(text + " " + url); toast("Texto copiado"); }catch(e){ toast(text); }
}
function podiumText(list, unit){
  const sorted = list.slice().sort((a,b) => b.c - a.c);
  const medals = ["🥇","🥈","🥉"];
  return sorted.map((p,i) => `${medals[i] || (i+1) + "."} ${p.n} ${p.c}`).join(" · ");
}
let shareText = "";
async function shareChamp(){
  const g = S.game; if(!g || !g.champion) return;
  const c = BY_ID[g.champion];
  const url = location.origin + "/";
  shareText = `Mi mejor película en movieRetos: ${c.t}. Ganó una batalla de ${g.size} películas a votación. ¿Cuál sería la tuya? ${url}`;
  let file = null, dataUrl = "";
  try{
    const cv = await champImage(g);
    dataUrl = cv.toDataURL("image/png");
    const blob = await new Promise(r => cv.toBlob(r, "image/png"));
    if(blob) file = new File([blob], "movieretos-campeona.png", {type:"image/png"});
  }catch(e){}
  try{
    if(file && navigator.canShare && navigator.canShare({files:[file]})){ await navigator.share({files:[file], text:shareText, title:"movieRetos"}); return; }
  }catch(e){ if(e && e.name === "AbortError") return; }
  openSheet(`<h2>Tu campeona</h2><p class="lead">Mantén pulsada la imagen para guardarla y compártela donde quieras.</p>
    ${dataUrl ? `<img src="${dataUrl}" alt="Carátula de ${esc(c.t)}, la mejor película de tu batalla" style="width:100%;border-radius:12px;margin-bottom:12px">` : ""}
    <div class="btn-row"><button class="btn secondary" data-act="copy-share">Copiar el texto</button>${navigator.share ? `<button class="btn gold" data-act="share-text">Compartir enlace</button>` : `<button class="btn gold" data-act="close-layer">Listo</button>`}</div>`);
}
/* ================= La campeona en 3D ================= */
/* La cinta como una funda de verdad: seis caras hechas con CSS 3D (sin librerías: Zdog o Three.js no pintan la carátula, que
   es HTML). Sale en la campeona, en la ficha de cada película y en el Reto al terminarlo; siempre una sola en pantalla (seis
   capas para la gráfica: treinta a la vez, en la balda del inicio, darían tirones en un móvil normal) y nunca mientras se
   vota. Entra girando, se mece sola (CSS), se gira con el dedo o el ratón (con inercia y un muelle que la deja de frente o
   de espaldas) y, al tocarla, se da la vuelta y enseña la contraportada, como las de los videoclubs: de qué va, los datos,
   un sello y el código de barras. Las rayas de la carátula siguen por los lomos.
   C3D.visto: las que ya han entrado girando (no se repite al repintar); C3D.lado: de qué lado se quedó cada una. */
const C3D = {visto:new Set(), lado:{}};
function barrasSVG(id){
  let h = 2166136261; for(const ch of id){ h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const r = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return (h >>> 0) / 4294967296; };
  let x = 2, out = "";
  while(x < 92){ const w = 1 + Math.floor(r() * 3); if(r() > .42) out += `<rect x="${x}" y="0" width="${w}" height="30"/>`; x += w; }
  return `<svg class="c3-barras" viewBox="0 0 96 30" preserveAspectRatio="none" aria-hidden="true"><rect x="0" y="0" width="2" height="34"/>${out}<rect x="94" y="0" width="2" height="34"/></svg>`;
}
/* cls: la clase que le da el tamaño (champ-card, detail-card o reto-cover). sello: [rótulo pequeño, texto] o nada. */
function caja3dHTML(f, sello, cls){
  const p = palHex(f), pal = paleta(f), T = f.t.toUpperCase();
  const rs = HAS_CINTA ? CintaVHS.rayas(p) : p.map(h => String(h).replace("#", ""));
  const rayas = `<span class="c3-rayas">${rs.map(c => `<i style="background:#${c}"></i>`).join("")}</span>`;
  const fsL = Math.max(6, Math.min(14, 78 / Math.max(1, emW(T)))).toFixed(1);
  const lomo = `<span class="c3-lt" style="font-size:${fsL}cqw">${esc(T)}</span>${rayas}<span class="c3-lm">mR<small>${String(f.n).padStart(3, "0")}</small></span>`;
  const x = fichaOf(f.id), num = String(f.n).padStart(3, "0");
  const foto = HAS_CINTA ? CintaVHS.fondo(p, f.id + "·b") : `#${p[2]}`;
  const datos = [["Año", f.y], ["Dirección", f.d]].concat(f.o > 0 ? [["Óscar", f.o]] : []);
  return `<div class="${cls || "champ-card"} c3d" role="button" tabindex="0" aria-pressed="false" aria-label="${esc(f.t)}. Toca para darle la vuelta a la cinta" style="--lomo:${lomoDe(f)};--c3bg:${pal.bg};--c3hi:${pal.hi}">
    <div class="c3-mano"><div class="c3-giro">
      <div class="c3-cara c3-frente">${cardHTML(f)}<i class="c3-brillo" aria-hidden="true"></i></div>
      <div class="c3-cara c3-detras" aria-hidden="true">
        <span class="c3-k">VIDEO CASSETTE · VHS · PAL</span>
        <b class="c3-t" style="font-size:${Math.min(12, fitTitle(f.t, 86, 24, 12))}cqw">${esc(T)}</b>
        <div class="c3-foto" style="background:${foto}"><i></i>${sello ? `<span class="c3-sello"><small>${esc(sello[0])}</small>${esc(sello[1])}</span>` : ""}</div>
        ${x ? `<p class="c3-sin">${esc(x.d)}</p>` : typeof RECOM[f.id] === "string" ? `<p class="c3-sin">«${esc(RECOM[f.id])}»</p>` : ""}
        <p class="c3-datos">${datos.map(([k, v]) => `<span><small>${k}</small>${esc(v)}</span>`).join("")}</p>
        <div class="c3-pie">${barrasSVG(f.id)}<span class="c3-cod">8 41${num} ${String(f.y)} ${f.s.toUpperCase()}</span><span class="c3-pal">PAL<br>COLOR</span><img src="/logo/mr-letras.svg" alt=""></div>
        ${HAS_CINTA ? CintaVHS.carton(f.id + "·b") : ""}
      </div>
      <div class="c3-cara c3-der" aria-hidden="true">${lomo}</div>
      <div class="c3-cara c3-izq" aria-hidden="true">${lomo}</div>
      <div class="c3-cara c3-arr" aria-hidden="true"></div>
      <div class="c3-cara c3-aba" aria-hidden="true"></div>
    </div></div>
  </div>
  <p class="c3-pista" aria-hidden="true">Toca la cinta para verla por detrás</p>`;
}
/* Mueve la funda: entrada girando, arrastre con inercia, muelle hasta quedar de frente o de espaldas y vuelta al tocarla.
   El balanceo suave lo hace el CSS (.c3-giro), así que, quieta, no gasta nada. Con «reducir movimiento», ni entrada ni
   balanceo: solo se mueve con el dedo, y la vuelta es inmediata. */
/* key: para recordar si ya entró y de qué lado quedó. o.siempre: entra girando cada vez (la ficha, que se abre a propósito);
   o.giro, o.ms y o.escala: cuánto gira al entrar, cuánto tarda y de qué tamaño parte. */
function caja3dMount(el, key, o){
  const mano = el && el.querySelector(".c3-mano"); if(!mano) return;
  o = o || {};
  const quieto = reduceMotion(), RY = -24, RX = -7, GIRO = o.giro || 540, MS = o.ms || 1900, E0 = o.escala || .55;
  if(o.siempre) delete C3D.lado[key];
  let base = RY + (C3D.lado[key] || 0), ry = base, rx = RX, vy = 0, vx = 0, fase = "quieto", raf = 0, last = 0, t0 = 0, drag = null, movido = false;
  const guarda = () => { C3D.lado[key] = ((Math.round(base - RY) % 360) + 360) % 360; };
  const lim = (v, a, b) => Math.max(a, Math.min(b, v));
  const pinta = s => {
    mano.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)${s != null ? ` scale(${s.toFixed(3)})` : ""}`;
    const rel = ((ry - RY) % 360 + 540) % 360 - 180;
    el.style.setProperty("--b", rel.toFixed(1));
    const atras = Math.abs(rel) > 90;
    if(el.dataset.lado !== (atras ? "detras" : "frente")){ el.dataset.lado = atras ? "detras" : "frente"; el.setAttribute("aria-pressed", atras ? "true" : "false"); }
  };
  const tick = now => {
    raf = 0; if(!el.isConnected) return;
    const dt = Math.min(.04, (now - last) / 1000 || .016); last = now;
    let s = null;
    if(fase === "entra"){
      const k = Math.min(1, (now - t0) / MS), e = 1 - Math.pow(1 - k, 3);
      ry = base + GIRO * (1 - e); rx = RX + 26 * (1 - e) * Math.min(1, GIRO / 360); s = E0 + (1 - E0) * e;
      if(k >= 1){ fase = "muelle"; vy = vx = 0; s = null; }
    } else if(fase === "inercia"){
      ry += vy * dt; vy *= Math.exp(-2.4 * dt);
      vx += (60 * (RX - rx) - 12 * vx) * dt; rx += vx * dt;
      if(Math.abs(vy) < 170){ base = RY + 180 * Math.round((ry + vy * .3 - RY) / 180); fase = "muelle"; }
    } else if(fase === "muelle"){
      vy += (55 * (base - ry) - 10 * vy) * dt; ry += vy * dt;
      vx += (55 * (RX - rx) - 10 * vx) * dt; rx += vx * dt;
      if(Math.abs(base - ry) < .05 && Math.abs(vy) < .5 && Math.abs(RX - rx) < .05 && Math.abs(vx) < .5){
        const vueltas = 360 * Math.round((base - RY) / 360); base -= vueltas; ry = base; rx = RX; vy = vx = 0; fase = "quieto"; guarda();
      }
    }
    pinta(s);
    if(fase === "entra" || fase === "inercia" || fase === "muelle") raf = requestAnimationFrame(tick);
  };
  const corre = () => { if(!raf){ last = performance.now(); raf = requestAnimationFrame(tick); } };
  const vuelta = () => {
    el.classList.add("tocada");
    base += 180;
    if(quieto){ ry = base; rx = RX; pinta(); guarda(); return; }
    if(fase !== "mano"){ fase = "muelle"; corre(); }
  };
  el.addEventListener("pointerdown", e => {
    if(e.button > 0) return;
    movido = false;
    drag = {x:e.clientX, y:e.clientY, ry, rx, id:e.pointerId, mov:false, raton:e.pointerType === "mouse", hist:[[performance.now(), ry]]};
  });
  el.addEventListener("pointermove", e => {
    if(!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if(!drag.mov){
      if(Math.hypot(dx, dy) < 7) return;
      drag.mov = true; movido = true; fase = "mano"; if(raf){ cancelAnimationFrame(raf); raf = 0; }
      drag.ry = ry; drag.rx = rx; drag.x = e.clientX; drag.y = e.clientY; el.classList.add("tocada", "cogida");
      try{ el.setPointerCapture(e.pointerId); }catch(_){}
      return;
    }
    ry = drag.ry + dx * .55;
    if(drag.raton) rx = lim(drag.rx - dy * .35, -40, 30);
    const now = performance.now(); drag.hist.push([now, ry]);
    while(drag.hist.length > 2 && now - drag.hist[0][0] > 90) drag.hist.shift();
    pinta();
  });
  const suelta = e => {
    if(!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null; el.classList.remove("cogida");
    if(!d.mov) return;
    const a = d.hist[0], b = d.hist[d.hist.length - 1];
    vy = b[0] > a[0] ? lim((b[1] - a[1]) / ((b[0] - a[0]) / 1000), -2400, 2400) : 0;
    if(performance.now() - b[0] > 80) vy = 0;   /* la soltó parada */
    if(quieto){ base = RY + 180 * Math.round((ry - RY) / 180); ry = base; rx = RX; vy = 0; pinta(); fase = "quieto"; guarda(); return; }
    fase = "inercia"; corre();
  };
  el.addEventListener("pointerup", suelta);
  el.addEventListener("pointercancel", suelta);
  el.addEventListener("click", () => { if(movido){ movido = false; return; } vuelta(); });
  el.addEventListener("keydown", e => {
    if(e.key === "Enter" || e.key === " "){ e.preventDefault(); vuelta(); }
    else if(e.key === "ArrowLeft" || e.key === "ArrowRight"){ e.preventDefault(); el.classList.add("tocada"); base += e.key === "ArrowLeft" ? -45 : 45; if(quieto){ ry = base; pinta(); guarda(); } else { fase = "muelle"; corre(); } }
  });
  if(base !== RY) el.classList.add("tocada");
  if(!quieto && (o.siempre || !C3D.visto.has(key))){ C3D.visto.add(key); fase = "entra"; t0 = performance.now(); pinta(E0); corre(); }
  else { C3D.visto.add(key); pinta(); }
}
VIEWS.champ = {
  top: () => `<button class="icon-btn" data-act="home" aria-label="Inicio">${I.back}</button><h1 class="tb-title"><span class="tb-sub">${esc(battleName(S.game))}${S.game.noche ? "" : ` · ${S.game.size} películas`}</span>${S.game.noche ? "Decidido" : "Fin de la batalla"}</h1>`,
  body(){
    const g = S.game; const c = BY_ID[g.champion];
    /* «¿Qué vemos esta noche?»: lo que importa es de qué va y dónde verla */
    if(g.noche){
      const vista = VISTAS[c.id] === "v";
      return `<section class="champ noche">
        <span class="champ-eyebrow">Esta noche toca</span>
        <h1>${esc(c.t)}</h1>
        ${caja3dHTML(c, ["Esta noche", "toca"])}
        ${fichaHTML(c)}
        <a class="btn primary" href="${dondeVer(c)}" target="_blank" rel="noopener noreferrer" data-uso="donde">Dónde verla</a>
        <p class="hint">Se abre JustWatch, una web ajena a movieRetos, con las plataformas donde está.</p>
        ${shareBarHTML("champ", "Avisa a los demás")}
        <div class="btn-row"><button class="btn secondary" data-act="noche-vista" ${vista ? "disabled" : ""}>${vista ? "Vista" : "Ya la hemos visto"}</button><button class="btn secondary" data-act="noche-go">Elegir otra</button></div>
        <p class="saved" id="saved-line">${esc(savedLine())}</p>
        <button class="link" data-act="undo" style="margin:0 auto">Deshacer el último duelo</button>
      </section>`;
    }
    const path = g.duels.filter(d => d.startsWith(g.champion + ">")).map(d => d.split(">")[1]);
    let n = g.size;
    const rounds = path.map(() => { const r = roundShort(n); n /= 2; return r; });
    let ticket = "";
    if(g.tickets){
      const who = g.tickets.names[g.tickets.holder[g.champion]];
      const ru = path[path.length-1];
      const whoRu = ru != null ? g.tickets.names[g.tickets.holder[ru]] : null;
      ticket = `<div class="ticket"><small>Entrada nº ${String(c.n).padStart(3,"0")} · El Óscar es para</small><b>${esc(who)}</b><span>${whoRu && whoRu !== who ? `${esc(whoRu)} tenía la entrada de la finalista.` : "¡Se lleva la estatuilla!"}</span></div>`;
    }
    return `<section class="champ">
      <span class="champ-eyebrow">Mejor película</span>
      <h1>${esc(c.t)}</h1>
      ${caja3dHTML(c, ["Campeona", path.length === 1 ? "1 duelo" : `${path.length} duelos`])}
      ${ticket}
      <div><span class="field-label" style="text-align:left">Su camino a la estatuilla</span>
        <ol class="path">${path.map((id,i) => `<li><span class="rd">${esc(rounds[i])}</span><span class="who">eliminó a <b>${esc(BY_ID[id].t)}</b></span><span class="dot ${BY_ID[id].s}"></span></li>`).join("")}</ol></div>
      <p class="saved" id="saved-line">${esc(savedLine())}</p>
      <button class="btn gold" data-act="share">Compartir mi campeona</button>
      ${shareBarHTML("champ", "O mándala directamente")}
      <p class="suggest-line">¿Echaste de menos alguna película? Pídenosla en <a href="${mailSuggest()}">${MAIL}</a></p>
      <div class="btn-row"><button class="btn secondary" data-act="go" data-to="ranking">Clasificación</button><button class="btn primary" data-act="bt-again">Otra batalla</button></div>
      <button class="link" data-act="undo" style="margin:0 auto">Deshacer el último duelo</button>
      ${isWide() ? "" : installHTML()}
    </section>`;
  },
  mount(){
    const g = S.game;
    if(g && g.noche && !g.nfin){ g.nfin = 1; cuenta("noche.fin"); }
    if(g) caja3dMount($(".champ-card.c3d"), "c" + (g.id || "") + g.champion);
    if(!g || g.fx === g.champion) return;
    g.fx = g.champion;
    confetti(); sfx("win"); if(g.sala && SALA.role === "host") salaSend({t:"champ", id:g.champion});
  }
};
function confetti(){
  if(reduceMotion()) return;
  const cv = document.createElement("canvas"); cv.id = "confetti"; document.body.appendChild(cv);
  const ctx = cv.getContext("2d"); const dpr = Math.min(2, window.devicePixelRatio || 1);
  const W = cv.width = innerWidth*dpr, H = cv.height = innerHeight*dpr;
  const cols = ["#ff7a45","#2baf90","#f1a512","#f4b41a","#ffffff","#a1d4b1"];
  const ps = Array.from({length:140}, () => ({x:Math.random()*W, y:-Math.random()*H*.6, r:(4+Math.random()*6)*dpr, c:cols[rnd(cols.length)], vy:(2+Math.random()*3)*dpr, vx:(Math.random()-.5)*2*dpr, a:Math.random()*6, va:(Math.random()-.5)*.3}));
  const t0 = performance.now();
  (function frame(t){
    ctx.clearRect(0,0,W,H);
    ps.forEach(p => { p.y += p.vy; p.x += p.vx; p.a += p.va; ctx.save(); ctx.translate(p.x,p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r/2,-p.r/4,p.r,p.r/2); ctx.restore(); });
    if(t - t0 < 3600 && document.body.contains(cv)) requestAnimationFrame(frame); else cv.remove();
  })(t0);
}

/* ---------- Clasificación ---------- */
const TABS = {elo:{n:"Las mejores", unit:"ganados"}, champ:{n:"Campeonas", unit:"títulos"}, votes:{n:"Más votadas", unit:"duelos"}};
VIEWS.ranking = {
  top: () => topBack("Clasificación", "movieRetos"),
  body(){
    const R = S.rank;
    const scope = curScope();
    const rd = rankData(scope, R.serie);
    const list = rd.lists[R.tab];
    const mv = rd.moves[R.tab];
    const st = statusInfo();
    const gOk = globalOk();
    const notes = {
      elo: "Ordenadas por los duelos que ganan y contra quién: ganar a una favorita cuenta más. Con pocos duelos una película apenas se mueve; para subir de verdad tiene que ganar muchas veces.",
      champ: scope === "global" ? "Las que más batallas han ganado. Las flechas indican cuánto han subido o bajado hoy." : "Las que más batallas han ganado. Las flechas comparan con la clasificación antes de la última partida.",
      votes: "Las que más duelos han ganado a votación, sumando todas las batallas."
    };
    const rows = list.length ? `<ol class="rows">${list.slice(0,100).map((s,i) => {
      const f = BY_ID[s.id]; const m = mv[s.id];
      const mvh = m === "new" ? `<span class="mv new">NUEVA</span>` : m > 0 ? `<span class="mv up">▲${m}</span>` : m < 0 ? `<span class="mv down">▼${-m}</span>` : `<span class="mv same">–</span>`;
      const val = R.tab === "elo" ? winPct(s) + "%" : R.tab === "champ" ? s.titles : s.w;
      const sub = R.tab === "champ" ? `${s.finals} ${s.finals===1?"final":"finales"} · ${winPct(s)}% de duelos ganados` : `${f.y} · ${s.w} G – ${s.l} P`;
      return `<li><button class="row" data-act="film" data-id="${s.id}"><span class="pos">${i+1}</span>${mvh}<span class="row-main pal" style="${paletteStyle(f)}"><span class="row-title">${esc(f.t)}</span><span class="row-sub"><span class="dot ${f.s}"></span>${sub}</span></span><span class="row-val">${val}<small>${TABS[R.tab].unit}</small></span></button></li>`;
    }).join("")}</ol>` : `<p class="empty" style="padding:16px 0">${R.tab === "champ" ? "Todavía ninguna batalla ha llegado al final." : "Todavía no hay duelos. Jugad una batalla y la clasificación empezará a moverse desde el primer voto."}</p>`;
    const feed = R.tab === "champ" && rd.champs.length ? `<div><span class="field-label">Últimas campeonas</span><ul class="feed">${rd.champs.slice(0,8).map(d => `<li><b>${esc(BY_ID[d.champ].t)}</b><span>${d.size} pelis · ${dateShort(d.upd||d.at)}</span></li>`).join("")}</ul></div>` : "";
    const scopeNote = scope === "local"
      ? "Solo las partidas jugadas en este móvil."
      : "Todas las partidas jugadas en movieretos.com, de toda la gente. Las flechas dicen cuánto ha subido o bajado cada película hoy.";
    return `<section class="rank">
      <div class="seg"><button data-act="rk-scope" data-v="global" aria-pressed="${scope==="global"}" ${gOk?"":"disabled"}>Global</button><button data-act="rk-scope" data-v="local" aria-pressed="${scope==="local"}">Este móvil</button></div>
      <div style="display:flex;flex-direction:column;gap:4px"><span class="status ${scope==="global"?st.cls:""}"><i></i>${esc(scope==="global"?st.txt:"Clasificación de este móvil")}</span><span class="tab-note">${esc(scopeNote)}</span></div>
      <div class="tabs" role="tablist">${Object.entries(TABS).map(([k,t]) => `<button role="tab" data-act="rk-tab" data-v="${k}" aria-selected="${R.tab===k}">${t.n}</button>`).join("")}</div>
      <p class="tab-note">${esc(notes[R.tab])}</p>
      <div class="filters">${[["all","Todas"],["fam","Infantil"]].map(([k,n]) => `<button data-act="rk-serie" data-v="${k}" aria-pressed="${R.serie===k}">${n}</button>`).join("")}</div>
      ${rows}
      ${feed}
      <p class="meta-line">${nPl(rd.stats.nd, "duelo", "duelos")} y ${nPl(rd.stats.nt, "batalla completa", "batallas completas")}${rd.stats.last ? " · última partida " + ago(rd.stats.last) : ""}</p>
    </section>`;
  }
};
function rivalsHTML(nem, vic, derbis){
  // sin repetir la bestia negra ni la víctima favorita (ya salen con su nombre)
  const ds = (derbis || []).filter(x => BY_ID[x[0]] && !RETIRED.has(x[0]) && x[1] + x[2] >= 2 && x[0] !== (nem && nem.id) && x[0] !== (vic && vic.id)).slice(0, 3);
  const dh = ds.length ? `<div class="rival derbis"><span style="flex:1"><small>Sus derbis</small>${ds.map(x => `<span class="rd"><b>${esc(BY_ID[x[0]].t)}</b><em>${x[1]}–${x[2]}</em></span>`).join("")}</span></div>` : "";
  return dh + (nem && BY_ID[nem.id] ? `<div class="rival"><span style="flex:1"><small>Su bestia negra</small><b>${esc(BY_ID[nem.id].t)}</b></span><span class="hint">la eliminó ${nem.n} ${nem.n===1?"vez":"veces"}</span></div>` : "")
    + (vic && BY_ID[vic.id] ? `<div class="rival"><span style="flex:1"><small>Su víctima favorita</small><b>${esc(BY_ID[vic.id].t)}</b></span><span class="hint">ganó ${vic.n} ${vic.n===1?"vez":"veces"}</span></div>` : "");
}
/* La página de cada película fuera del juego (src/pelicula.js): /pelicula/az030-titanic. La misma regla que slug en
   src/ranking.js (check.js lo comprueba). Se comparte desde la ficha y desde ahí se vuelve al juego con /?peli=az030. */
const peliSlug = t => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/g, "");
const peliUrl = f => location.origin + "/pelicula/" + f.id + (peliSlug(f.t) ? "-" + peliSlug(f.t) : "");
function openFilm(id){
  const scope = S.view === "ranking" ? curScope() : globalOk() ? "global" : curScope();
  const rd = rankData(scope, "all");
  const s = rd.stats.st.get(id); const f = BY_ID[id]; if(!f) return;
  const pos = rd.lists.elo.findIndex(x => x.id === id);
  const top = o => { let best = null, n = 0; for(const k in (o||{})){ if(o[k] > n){ n = o[k]; best = k; } } return best ? {id:best, n} : null; };
  const nem = s && scope === "local" ? top(s.lost) : null, vic = s && scope === "local" ? top(s.beat) : null;
  let derbis = null;
  if(s && scope === "local"){ const m = {}; for(const k in (s.beat || {})) m[k] = [k, s.beat[k], 0]; for(const k in (s.lost || {})) (m[k] = m[k] || [k, 0, 0])[2] = s.lost[k]; derbis = Object.values(m).sort((a, b) => (b[1] + b[2]) - (a[1] + a[2])); }
  if(s && scope === "global"){
    fetch("/api/film/" + id).then(r => r.ok ? r.json() : null).then(d => {
      const box = $("#rivals"); if(!box || !d || box.dataset.id !== id) return;
      const fix = x => x && x.c > 0 ? {id:x.id, n:x.c} : null;
      box.innerHTML = rivalsHTML(fix(d.nemesis), fix(d.victim), Array.isArray(d.derbis) ? d.derbis.map(x => [String(x[0]), +x[1] || 0, +x[2] || 0]) : null);
    }).catch(() => {});
  }
  const pct = s && (s.w+s.l) ? Math.round(s.w/(s.w+s.l)*100) : 0;
  /* La cinta en 3D: se coge de la balda, se gira y se lee por detrás. El sello, como en los videoclubs: «Top 10» o «Novedad» */
  const sello = s && pos >= 0 && pos < 10 && !RETIRED.has(id) ? ["Top 10", "Nº " + (pos + 1)] : f.y >= new Date().getFullYear() - 1 ? ["Recién llegada", "Novedad"] : null;
  openSheet(`${caja3dHTML(f, sello, "detail-card")}
    <h2 style="text-align:center">${esc(f.t)}</h2>
    ${RETIRED.has(id) ? "" : `<div class="mine-acts" id="mine-acts">${mineActsHTML(id)}</div>`}
    ${fichaHTML(f)}${recNoteHTML(f)}${descNoteHTML(f)}${libroDeHTML(f)}
    ${s ? `<div class="stats">
      <div class="stat"><b>${pos>=0?pos+1:"–"}</b><span>Puesto</span></div>
      <div class="stat"><b>${s.w + s.l}</b><span>Duelos</span></div>
      <div class="stat"><b>${s.titles}</b><span>${s.titles===1?"Título":"Títulos"}</span></div>
      <div class="stat"><b>${s.w}–${s.l}</b><span>Ganados–perdidos</span></div>
      <div class="stat"><b>${pct}%</b><span>Victorias</span></div>
      <div class="stat"><b>${s.finals}</b><span>Finales</span></div></div>
      <div id="rivals" data-id="${id}">${rivalsHTML(nem, vic, derbis)}</div>`
    : `<p class="lead">Esta película todavía no ha jugado ningún duelo.</p>`}
    <p class="hint">${esc(decName(f.y))} · ${f.o ? f.o + " Óscar" : "Sin Óscar"} · ${esc(SERIES[f.s])}, carta ${f.n}</p>
    ${RETIRED.has(id) ? "" : `<button class="btn secondary film-share" data-act="film-share" data-id="${id}">${SHI.more}Compartir su página</button>`}`);
  caja3dMount($("#layer .c3d"), "f" + id, {siempre:true, giro:200, ms:1100, escala:.8});
}

/* ---------- Creativo: preparar ---------- */
VIEWS.crsetup = {
  top: () => topBack("Creativo", "Preparar") + helpBtn("cr"),
  body(){
    const su = S.crSetup;
    if(su.goal == null) su.goal = 10;
    return `<section class="setup">
      <div><span class="field-label">Jugadores o equipos</span>
        <div class="players" style="margin-top:0">${su.players.map((p,i) => `<div class="player"><input id="cr-p${i}" data-cr-player="${i}" maxlength="18" placeholder="${i === 0 && savedName() ? esc(savedName()) : "Jugador " + (i+1)}" value="${esc(p)}" autocomplete="off">${su.players.length > (su.room ? 1 : 2) ? `<button class="icon-btn" data-act="cr-delp" data-i="${i}" aria-label="Quitar jugador">${I.x}</button>` : ""}</div>`).join("")}
        ${su.players.length < 12 ? `<button class="ghost" data-act="cr-addp">+ Añadir jugador</button>` : ""}</div></div>
      ${filterPicker(su, "cr")}
      <div><span class="field-label">Tiempo por turno</span><div class="chips">${[[45,"45 s"],[60,"60 s"],[90,"90 s"],[0,"Sin reloj"]].map(([v,n]) => `<button class="chip" data-act="cr-time" data-v="${v}" aria-pressed="${su.time===v}">${n}</button>`).join("")}</div></div>
      <div><span class="field-label">Gana quien llegue a</span><div class="chips">${[[5,"5 puntos"],[10,"10 puntos"],[15,"15 puntos"],[0,"Sin límite"]].map(([v,n]) => `<button class="chip" data-act="cr-goal" data-v="${v}" aria-pressed="${su.goal===v}">${n}</button>`).join("")}</div>
        <p class="hint" style="margin-top:8px">Cuando se adivina una película, suma un punto quien la adivina${su.players.length >= 3 ? " y otro quien la ha representado" : ""}.${su.players.length < 3 ? " Si sois tres o más, también suma quien la representa." : ""}</p></div>
      <button class="switch-row" data-act="cr-pen" aria-pressed="${su.penalty}"><span class="switch"></span><span><b>Castigo</b><span>Si nadie la adivina, quien actúa pierde un punto.</span></span></button>
      <div>
        <button class="link howto-link" data-act="sala-help">¿Cómo funciona lo de varios móviles?</button>
        <button class="switch-row" data-act="cr-room" aria-pressed="${!!su.room}"><span class="switch"></span><span><b>Jugar con el móvil de cada uno</b><span>Los demás entran con un código y eligen su nombre. Quien representa ve su carta y el dado en su móvil, sin pasarlo, y los demás ven el dibujo, levantan la mano con ✋ y dicen la respuesta en alto: quien representa la valida.</span></span></button>
        ${salaPanelHTML(!!su.room)}
      </div>
      <button class="btn primary" data-act="cr-start" style="background:var(--amarilla);color:#2a1300;box-shadow:0 6px 24px #f7c94844">Empezar partida</button>
    </section>`;
  }
};
function crStart(){
  lsSet("mr.seen", true);
  const su = S.crSetup;
  const ro = crRosterFor(su), names = ro.names;
  // Con uno solo, nadie podría adivinar (la hoja «¿Quién la ha adivinado?» saldría vacía)
  if(names.length < 2){ toast("Hacen falta al menos dos jugadores"); return; }
  S.cr = {gid:Math.random().toString(36).slice(2, 6), hi:ro.hi, players:names.map(n => ({n, c:0})), turn:0, deck:mixDeck(poolFor(su)), time:su.time, penalty:su.penalty, goal:su.goal == null ? 10 : su.goal, phase:"pass", film:null, face:null, star:false, vowel:null, end:0, last:"", tn:1, res:null,
    sala:su.room && SALA.role === "host" && SALA.code ? {code:SALA.code, key:SALA.key} : null};
  lsSet("mr.crsetup", su);
  cuenta("creativo.inicio");
  go("cr");
}
/* Creativo en el móvil de cada uno: si quien representa tiene su móvil en la sala (y ha elegido su nombre), su carta, su dado y su pizarra van en su móvil */
const crRemote = c => !!c && !!c.sala && SALA.role === "host" && !c.local && c.turn !== c.hi && !!SALA.state && Array.isArray(SALA.state.act) && SALA.state.act.includes(c.turn);
/* Con sala, el principal no se pasa: si a quien le toca no tiene su móvil dentro, se espera */
/* Con sala, el anfitrión juega también (en el móvil principal): se apunta solo si su nombre no está ya en la lista */
function crRosterFor(su){
  const names = su.players.map((p,i) => defName(p,i));
  if(!(su.room && SALA.role === "host" && SALA.code)) return {names, hi:-1};
  const hn = hostName(), k = names.findIndex(n => n.trim().toLowerCase() === hn.toLowerCase());
  if(k >= 0) return {names, hi:k};
  return {names:[hn].concat(names), hi:0};
}
const crWaiting = c => !!c && !!c.sala && SALA.role === "host" && !c.local && c.turn !== c.hi && c.phase === "pass" && !crRemote(c);
/* El móvil de quien representa se ha caído con el turno empezado (carta o reloj en marcha): el principal no enseña su carta
   y el reloj se para hasta que vuelva. «c.drop» guarda el tiempo que le quedaba (crSyncDrop). */
const crDropped = c => !!c && !!c.sala && SALA.role === "host" && !c.local && c.turn !== c.hi && (c.phase === "card" || c.phase === "play") && !crRemote(c);
function crSyncDrop(c){
  if(!c) return;
  if(c.phase !== "play" || !c.time){ c.drop = null; return; }
  const down = crDropped(c);
  if(down && !c.drop) c.drop = {left:Math.max(0, c.hand ? c.hand.left : c.end - Date.now())};
  else if(!down && c.drop){ if(!c.hand) c.end = Date.now() + c.drop.left; c.drop = null; }
}
const crLeft = c => Math.max(0, c.hand ? c.hand.left : c.drop ? c.drop.left : c.end - Date.now());
const crMissing = su => { const act = (SALA.state && SALA.state.act) || [], r = crRosterFor(su); return r.names.map((n,i) => ({i, n})).filter(x => x.i !== r.hi && !act.includes(x.i)).map(x => x.n); };
const crId = c => (c.gid ? c.gid + "." : "") + (c.tn || 0);
function crPublic(c){
  const face = c.face != null ? FACES[c.face] : null, play = c.phase === "play";
  return {id:crId(c), turn:c.turn, name:c.players[c.turn] ? c.players[c.turn].n : "", face:(play || c.phase === "card") && face ? face.k : "", star:!!c.star, phase:c.phase,
    left:play && c.time ? crLeft(c) : 0, hand:c.hand && c.players[c.hand.ri] ? {ri:c.hand.ri, n:c.players[c.hand.ri].n} : null, out:c.out || [], paused:!!c.hand || !!c.drop, draw:boardFace(c), neon:!!(play && face && face.k === "neon"), vowel:play || c.phase === "card" ? (c.vowel || "") : "", local:!!c.local,
    scores:c.players.map(p => p.c), res:c.res || null, goal:c.goal || 0, remote:crRemote(c), hi:c.hi == null ? -1 : c.hi};
}
/* Lo privado que solo ve quien representa */
let crPrivLive = false;
function crPrivMsg(c){
  const face = c.face != null ? FACES[c.face] : null, id = crId(c);
  if(c.phase === "pass") return {k:"pass", id};
  if(c.phase === "card") return {k:"card", id, film:c.film, face:face ? face.k : "", star:!!c.star, vowel:c.vowel || "", swaps:Math.max(0, CR_SWAPS - (c.swaps || 0))};
  if(c.phase === "play") return {k:"play", id, film:c.film, face:face ? face.k : "", vowel:c.vowel || ""};
  return {k:"none", id};
}
function crSendPriv(){
  const c = S.cr; if(!c || !c.sala || SALA.role !== "host") return;
  if(!crRemote(c)){ if(crPrivLive){ crPrivLive = false; salaSend({t:"priv", clear:true}); } return; }
  crPrivLive = true; salaSend({t:"priv", ri:c.turn, m:crPrivMsg(c)});
}
/* Lo que pulsa en su móvil quien representa */
function crAct(m){
  const c = S.cr; if(!c || !c.sala || S.view !== "cr" || !crRemote(c)) return;
  if(String(m.id) !== crId(c) || m.ri !== c.turn) return;
  const face = c.face != null ? FACES[c.face] : null;
  if(m.a === "reveal" && c.phase === "pass") A["cr-reveal"]();
  else if(m.a === "other" && c.phase === "card" && face) A["cr-other"]();
  else if(m.a === "face" && c.phase === "card" && face && face.k === "estrella" && m.i >= 0 && m.i < 5) A["cr-face"]({dataset:{i:String(m.i)}});
  else if(m.a === "go" && c.phase === "card" && face && face.k !== "estrella" && !(face.k === "vocales" && !c.vowel)) A["cr-go"]();
  else if(m.a === "fail" && c.phase === "play") A["cr-fail"]();
  else if((m.a === "ok" || m.a === "no") && c.phase === "play" && c.hand) crJudge(m.a === "ok");
}
function crSendState(){ const c = S.cr; if(!c || !c.sala || SALA.role !== "host") return; salaSend({t:"cr", roster:c.players.map(p => p.n), cr:crPublic(c)}); }
// Antes de empezar: la sala ya conoce los nombres para que cada uno elija el suyo
let crSetupSent = "";
function crSendSetup(su){
  su = su || S.crSetup; if(!su.room || SALA.role !== "host" || !salaOpen()) return;
  const ro = su === S.neSetup ? {names:su.players.map((p,i) => defName(p, i)), hi:-1} : crRosterFor(su), roster = ro.names;
  const msg = {t:"cr", roster, cr:{id:"0", turn:-1, hi:ro.hi, name:"", phase:"wait", kind:su === S.neSetup ? "ne" : "cr", scores:roster.map(() => 0)}};
  const key = JSON.stringify(msg) + "|" + (SALA.state && SALA.state.mode);
  if(key === crSetupSent && SALA.state && SALA.state.mode === "cr") return;
  crSetupSent = key; salaSend(msg);
}
let strokeQ = [], strokeT = null;
function crStrokeQueue(ev){
  if(!S.cr || !S.cr.sala) return;
  if(ev.t === "s"){ ev = Object.assign({}, ev, {x:Math.round(ev.x*1000)/1000, y:Math.round(ev.y*1000)/1000}); }
  strokeQ.push(ev); if(!strokeT) strokeT = setTimeout(crStrokeFlush, 50);
}
function crStrokeFlush(){
  strokeT = null; if(!strokeQ.length || !S.cr) return;
  const id = crId(S.cr);
  while(strokeQ.length) salaSend({t:"stroke", id, ev:strokeQ.splice(0, 120)});
}
// Una respuesta escrita en otro móvil
function crGuess(m){
  const c = S.cr; if(!c || !c.sala || c.phase !== "play" || S.view !== "cr") return;
  let i = Number.isInteger(m.ri) ? m.ri : c.players.findIndex(p => p.n.toLowerCase() === String(m.name || "").toLowerCase());
  if(i === c.turn) return;
  const who = i >= 0 && c.players[i] ? c.players[i].n : (m.name || "Alguien");
  const res = matchTitle(m.g, c.film);
  crFeed(`${who}: ${m.g}`, res);
  if(res === "ok"){
    if(i >= 0 && c.players[i]) crAward(i, true);
    else { toast(`${who} la ha acertado`); A["cr-hit"](); }
    return;
  }
  salaSend({t:"gres", pid:m.pid, r:res === "ambig" ? "casi" : "no", g:m.g});
}
/* Mano alzada: quien lo sabe pulsa ✋, lo dice en alto y quien representa lo valida. Si falla, ya no juega ese turno. */
function handHostHTML(c){
  // El anfitrión juega con las mismas reglas: también levanta la mano y puede quedar fuera del turno
  if(!c.hand && c.phase === "play" && c.hi >= 0 && c.turn !== c.hi && c.players[c.hi]){
    return (c.out || []).includes(c.hi) ? `<p class="hint hand-out">Has fallado: ya no juegas este turno.</p>` : `<button class="btn gold raise-btn" data-act="cr-hand-me">✋ ¡Yo lo sé!</button>`;
  }
  if(!c.hand || !c.players[c.hand.ri]) return "";
  const judge = !crRemote(c) ? `<div class="btn-row"><button class="btn secondary" data-act="cr-hand-no">Ha fallado</button><button class="btn gold" data-act="cr-hand-ok">¡Correcta!</button></div>`
    : `<p class="hint">${esc(c.players[c.turn].n)} lo valida en su móvil.</p>`;
  return `<div class="hand-card" role="status"><span class="hand-ico" aria-hidden="true">✋</span><b>${esc(c.players[c.hand.ri].n)}</b><span>responde en alto</span></div>${judge}`;
}
function crHand(m){
  const c = S.cr; if(!c || !c.sala || c.phase !== "play" || S.view !== "cr" || c.hand) return;
  const i = m.ri; if(!Number.isInteger(i) || !c.players[i] || i === c.turn || (c.out || []).includes(i)) return;
  // Con el tiempo agotado o el móvil de quien representa desconectado, nadie puede validar la respuesta: no se acepta
  if((c.time && crLeft(c) <= 0) || crDropped(c)) return;
  c.hand = {ri:i, left:c.time ? crLeft(c) : 0};
  clearInterval(crTimer); sfx("pick"); vibrate([30,40,30]); render(true);
}
function crJudge(ok){
  const c = S.cr; if(!c || c.phase !== "play" || !c.hand) return;
  const i = c.hand.ri, left = c.hand.left;
  c.hand = null;
  if(ok){ crAward(i, false); return; }
  c.out = (c.out || []).concat(i);
  if(c.time) c.end = Date.now() + left;
  sfx("wrong"); vibrate(60); toast(`${c.players[i].n} ha fallado y ya no juega este turno`);
  const elig = ((SALA.state && SALA.state.act) || []).filter(k => k !== c.turn);
  if(c.hi >= 0 && c.hi !== c.turn) elig.push(c.hi);
  if(elig.length === c.players.length - 1 && elig.every(k => c.out.includes(k))){ A["cr-fail"](); return; }
  render(true);
}
function crFeed(txt, res){
  const box = $("#cr-feed"); if(!box) return;
  const el = document.createElement("span"); el.className = "feed-item " + (res === "ok" ? "ok" : "no"); el.textContent = txt;
  box.prepend(el); while(box.children.length > 4) box.lastChild.remove();
}
function crAward(i, typed){
  const c = S.cr; if(!c || c.phase !== "play" || !BY_ID[c.film] || !c.players[i]) return;
  const p = c.players[i], me = c.players[c.turn];
  clearInterval(crTimer); closeSheet();
  p.c++; if(c.players.length >= 3) me.c++;
  const title = BY_ID[c.film].t;
  c.last = `${p.n} adivinó ${title}`;
  c.res = {w:p.n, title};
  sfx("point"); vibrate(40);
  toast(typed ? `¡${p.n} la ha escrito! Era ${title}` : (c.players.length >= 3 ? `+1 para ${p.n} y para ${me.n}` : `+1 para ${p.n}`));
  if(c.goal && c.players.some(x => x.c >= c.goal)){ c.phase = "end"; keepAwake(false); render(); confetti(); sfx("win"); return; }
  crNext();
}
const CR_SWAPS = 2; // veces por turno que se puede cambiar la carta con «No la conozco»
function crDraw(){ const c = S.cr; if(!c.deck.length) c.deck = mixDeck(poolFor(S.crSetup)); c.film = c.deck.pop(); }
function crSave(){ if(S.cr) lsSet("mr.cr", S.cr); }
let crTimer = null;
function crTick(){
  const c = S.cr; const el = $("#cr-timer"); if(!c || c.phase !== "play" || !el){ clearInterval(crTimer); return; }
  const left = Math.ceil(crLeft(c)/1000);
  el.textContent = left;
  el.classList.toggle("low", left <= 10 && left > 0);
  if(left === 0 && !c.hand){ el.classList.add("done"); el.textContent = "¡Tiempo!"; if(el.classList.contains("timer")) el.style.fontSize = "clamp(56px,18vw,96px)"; clearInterval(crTimer); vibrate([200,100,200]); sfx("time"); }
}
VIEWS.cr = {
  fixed: true,
  top(){
    const c = S.cr;
    return `<button class="icon-btn" data-act="cr-quit" aria-label="Terminar partida">${I.x}</button>
      <h1 class="tb-title"><span class="tb-sub">Creativo${c.goal ? " · a " + c.goal + " puntos" : ""}</span>${c.phase === "end" ? "Fin de la partida" : "Turno de " + esc(c.players[c.turn].n)}</h1>
      ${salaChip(c.sala)}`;
  },
  body(){
    const c = S.cr;
    const scores = `<div class="scores">${c.players.map((p,i) => `<span class="score ${i===c.turn?"on":""}${(c.out || []).includes(i) ? " out" : ""}">${esc(p.n)} <b>${p.c}</b></span>`).join("")}</div>`;
    const f = c.film ? BY_ID[c.film] : null;
    const face = c.face != null ? FACES[c.face] : null;
    let inner = "";
    crSyncDrop(c);
    const remote = crRemote(c), who = esc(c.players[c.turn].n);
    if(crDropped(c)){
      inner = `<div class="cr-center"><p class="round-eyebrow" style="color:var(--amarilla)">Turno de</p><h2 class="cr-big">${who}</h2>
        <p class="cr-lead">Su móvil se ha desconectado de la sala. ${c.phase === "play" && c.time ? "El reloj está parado hasta que vuelva." : "Cuando vuelva, sigue donde estaba."}</p>
        <button class="link" data-act="cr-local" style="margin:0 auto">Jugar su turno en este móvil</button>
        <button class="link" data-act="cr-skip" style="margin:0 auto">Saltar su turno</button></div>`;
    }else if(crWaiting(c)){
      inner = `<div class="cr-center"><p class="round-eyebrow" style="color:var(--amarilla)">Le toca a</p><h2 class="cr-big">${who}</h2>
        <p class="cr-lead">Su móvil no está en la sala. Que entre con el código <b>${esc(c.sala.code)}</b> y elija su nombre: el turno empieza solo.</p>
        <button class="link" data-act="cr-local" style="margin:0 auto">Jugar su turno en este móvil</button>
        <button class="link" data-act="cr-skip" style="margin:0 auto">Saltar su turno</button></div>`;
    }else if(c.phase === "pass" && remote){
      inner = `<div class="cr-center"><p class="round-eyebrow" style="color:var(--amarilla)">Le toca a</p><h2 class="cr-big">${who}</h2><p class="cr-lead">Mira tu móvil: tu carta y el dado salen allí. Nadie tiene que coger este.</p>${c.last ? `<p class="hint">${esc(c.last)}</p>` : ""}</div>
        <button class="link" data-act="cr-local" style="margin:0 auto">No tiene el móvil a mano: jugar en este</button>`;
    }else if(c.phase === "card" && remote){
      inner = `<div class="cr-center"><p class="round-eyebrow" style="color:var(--amarilla)">${who}</p>
          <div class="die${face ? "" : " rolling"}" id="die">${(face || FACES[0]).ico}</div>
          <p class="face-name" id="die-name">${face ? esc(c.star ? "Estrella: " + face.n : face.n) : "&nbsp;"}</p>
          ${face && face.k === "vocales" ? `<div class="vowel-reel${c.vowel ? " done" : ""}" id="vowel-reel" aria-live="polite" aria-label="Vocal">${c.vowel ? esc(c.vowel.toUpperCase()) : "?"}</div>` : ""}
          <p class="cr-lead">${who} está mirando su carta en su móvil.</p></div>
        <button class="link" data-act="cr-local" style="margin:0 auto">No tiene el móvil a mano: jugar en este</button>`;
    }else if(c.phase === "pass"){
      inner = `<div class="cr-center"><p class="round-eyebrow" style="color:var(--amarilla)">Te toca</p><h2 class="cr-big">${esc(c.players[c.turn].n)}</h2><p class="cr-lead">${c.sala ? "Tu carta sale en este móvil: que nadie más mire la pantalla." : "Coge el móvil y que nadie más mire la pantalla."}</p>${c.last ? `<p class="hint">${esc(c.last)}</p>` : ""}</div>
        <button class="btn gold" data-act="cr-reveal">Ver mi carta y tirar el dado</button>`;
    }else if(c.phase === "card"){
      const needStar = face && face.k === "estrella";
      const needVowel = face && face.k === "vocales" && !c.vowel;
      const swapsLeft = Math.max(0, CR_SWAPS - (c.swaps || 0));
      inner = `<div class="cr-turn">
          <div class="cr-turn-card"><div class="cr-cover">${cardHTML(f)}</div></div>
          <div class="cr-turn-die">
            <div class="die${face ? "" : " rolling"}" id="die">${(face || FACES[0]).ico}</div>
            <p class="face-name" id="die-name">${face ? esc(c.star ? "Estrella: " + face.n : face.n) : "&nbsp;"}</p>
          </div>
        </div>
        <div class="cr-turn-rule">
          ${fichaOf(f.id) ? `<p class="cr-desc"><span>De qué va</span>${esc(fichaOf(f.id).d)}</p>` : ""}
          ${!face ? `<p class="face-rule">Tirando el dado…</p>`
            : needStar ? `<p class="face-rule">Eres la estrella: elige tú la prueba.</p><div class="faces-grid">${FACES.slice(0,5).map((fc,i) => `<button class="face-opt" data-act="cr-face" data-i="${i}">${fc.ico}${esc(fc.n)}</button>`).join("")}</div>`
            : `<p class="face-rule">${esc(face.r)}</p>${face.k === "vocales" ? `<div class="vowel-reel${c.vowel ? " done" : ""}" id="vowel-reel" aria-live="polite" aria-label="Vocal">${c.vowel ? esc(c.vowel.toUpperCase()) : "?"}</div><p class="hint" style="text-align:center">${c.vowel ? `Solo vale la ${esc(c.vowel.toUpperCase())}. Sale al azar.` : "Sorteando la vocal…"}</p>` : ""}`}
        </div>
        <div class="btn-row"><button class="btn secondary swap" data-act="cr-other" ${swapsLeft ? "" : "disabled"}>${swapsLeft ? `No la conozco<small>${swapsLeft === 1 ? "queda 1 cambio" : "quedan " + swapsLeft + " cambios"}</small>` : "Sin más cambios"}</button><button class="btn gold" data-act="cr-go" ${!face || needStar || needVowel ? "disabled" : ""}>${c.time ? `¡Acción! · ${c.time} s` : "¡Acción!"}</button></div>`;
    }else if(boardFace(c)){
      const draw = face.k === "dibujar";
      inner = `<div class="board-top">
          ${c.time ? `<span class="board-timer" id="cr-timer">${c.time}</span>` : ""}
          ${remote ? `<p class="board-say">${who} ${draw ? "dibuja" : "escribe"} en su móvil${draw ? "" : ": lo ves al revés, como en un espejo"}</p>` : draw ? `<div class="board-tools">${PEN.map((col,i) => `<button class="pen${i === 0 ? " on" : ""}" data-act="pen" data-i="${i}" style="--pc:${col}" aria-label="Color ${i+1}"></button>`).join("")}
            <button class="tool" data-act="pen-erase" aria-pressed="false" aria-label="Goma">${BOARD_ICO.erase}</button><button class="tool" data-act="pen-undo" aria-label="Deshacer">${BOARD_ICO.undo}</button><button class="tool" data-act="pen-clear" aria-label="Borrar todo">${BOARD_ICO.clear}</button></div>`
            : `<p class="board-say">Escribe el título con el dedo, despacio</p>`}
        </div>
        <div class="board-wrap${remote && face.k === "neon" ? " mirror" : ""}" id="board"><div class="peek-box board-peek" id="peek-box"></div></div>
        ${c.sala ? `<div id="hand-box" class="hand-box">${handHostHTML(c)}</div>` : ""}
        ${remote ? "" : `<button class="peek" id="peek" type="button" style="align-self:center">Mantén pulsado para ver tu carta</button>`}
        <div class="btn-row"><button class="btn secondary" data-act="cr-fail">Nadie la adivina</button><button class="btn gold" data-act="cr-hit">¡Adivinada!</button></div>`;
    }else if(c.phase === "play"){
      inner = `<div class="cr-center">
          <p class="round-eyebrow" style="color:var(--amarilla)">${esc(face.n)}${face.k==="vocales" && c.vowel ? " · solo la " + c.vowel.toUpperCase() : ""}</p>
          ${c.time ? `<div class="timer" id="cr-timer">${c.time}</div>` : `<div class="cr-big">¡Adivinad!</div>`}
          ${remote ? `<p class="cr-lead">${who} lo está representando.</p>` : `<button class="peek" id="peek" type="button">Mantén pulsado para ver tu carta</button>
          <div class="peek-box" id="peek-box"></div>`}
          ${c.sala ? `<div id="hand-box" class="hand-box">${handHostHTML(c)}</div>` : ""}
        </div>
        <div class="btn-row"><button class="btn secondary" data-act="cr-fail">Nadie la adivina</button><button class="btn gold" data-act="cr-hit">¡Adivinada!</button></div>`;
    }else if(c.phase === "end"){
      const sorted = c.players.slice().sort((a,b) => b.c - a.c);
      inner = `<div class="cr-center" style="justify-content:flex-start;overflow-y:auto"><p class="round-eyebrow" style="color:var(--amarilla)">Final de la partida</p><h2 class="cr-big">${sorted[0].c > (sorted[1]||{c:-1}).c ? "Gana " + esc(sorted[0].n) : "¡Empate!"}</h2>
          <ol class="stand">${sorted.map((p,i) => `<li><span class="pos">${i+1}</span><b>${esc(p.n)}</b><span>${p.c}</span></li>`).join("")}</ol></div>
        ${shareBarHTML("cr", "Compartir el resultado")}
        <div class="btn-row"><button class="btn secondary" data-act="home">Inicio</button><button class="btn secondary" data-act="cr-restart">Otra partida</button></div>`;
    }
    return `<section class="cr">${c.phase === "end" ? "" : scores}${inner}</section>`;
  },
  mount(){
    const c = S.cr;
    crSave();
    crSendState();
    crSendPriv();
    const wait = crWaiting(c) || crDropped(c);
    if(wait){ crBoard = null; return; }
    if(c.phase === "card" && c.face == null && !dieRolling) rollDie();
    if(c.phase === "card" && c.face != null && FACES[c.face].k === "vocales" && !c.vowel && !vowelSpinning) spinVowel();
    if(c.phase === "play" && c.time){ clearInterval(crTimer); crTick(); crTimer = setInterval(crTick, 250); }
    if(boardFace(c) && crRemote(c)){
      crBoard = createBoard($("#board"), {readonly:true, mode:FACES[c.face].k === "neon" ? "neon" : "draw"});
      crBoard.id = crId(c); SALA.board = crBoard;
      if(SALA.strokeId === crBoard.id) crBoard.replay(SALA.strokeLog);
    }else if(boardFace(c)){
      const key = crId(c) + "|" + c.film;
      const keep = crBoard && crBoard.key === key ? crBoard.strokes : [];
      crBoard = createBoard($("#board"), {mode:FACES[c.face].k === "neon" ? "neon" : "draw", strokes:keep, onEvent:c.sala ? crStrokeQueue : null});
      crBoard.key = key;
    }else crBoard = null;
    const peek = $("#peek"), box = $("#peek-box");
    if(peek && box){
      const show = e => { e.preventDefault(); box.textContent = BY_ID[c.film].t; };
      const hide = () => { box.textContent = ""; };
      peek.addEventListener("pointerdown", show); peek.addEventListener("pointerup", hide); peek.addEventListener("pointerleave", hide); peek.addEventListener("pointercancel", hide);
      peek.addEventListener("contextmenu", e => e.preventDefault());
    }
  }
};
/* Vocales: la vocal sale al azar. Gira entre la A, la E, la I, la O y la U como una tragaperras y se para en una. */
let vowelSpinning = false;
function spinVowel(){
  const c = S.cr, V = ["A","E","I","O","U"], result = rnd(5);
  vowelSpinning = true;
  const done = () => { vowelSpinning = false; if(S.cr !== c || c.phase !== "card") return; c.vowel = V[result].toLowerCase(); sfx("point"); vibrate(30); render(true); };
  if(reduceMotion()){ done(); return; }
  const N = 11 + rnd(4), start = (((result - N) % 5) + 5) % 5;
  let k = 0, delay = 60;
  const step = () => {
    const el = $("#vowel-reel");
    if(!el || S.cr !== c || c.phase !== "card"){ vowelSpinning = false; return; }
    el.textContent = V[(start + k) % 5]; el.classList.add("spin"); sfx("dice"); k++;
    if(k > N){ el.classList.remove("spin"); setTimeout(done, 450); return; }
    delay *= 1.1; setTimeout(step, delay);
  };
  setTimeout(step, 250);
}
let dieRolling = false;
function rollDie(){
  const c = S.cr; const result = rnd(6);
  dieRolling = true;
  const done = () => { dieRolling = false; if(S.cr !== c || c.phase !== "card") return; c.face = result; c.star = false; c.vowel = null; render(true); };
  if(reduceMotion()){ done(); return; }
  let i = 0, delay = 60;
  const step = () => {
    const die = $("#die"), name = $("#die-name");
    if(!die || S.cr !== c || c.phase !== "card"){ dieRolling = false; return; }
    i++;
    const f = i < 14 ? FACES[rnd(6)] : FACES[result];
    die.innerHTML = f.ico;
    sfx("dice");
    if(i >= 14){ die.classList.remove("rolling"); if(name) name.textContent = f.n; vibrate(30); setTimeout(done, 450); return; }
    delay *= 1.16; setTimeout(step, delay);
  };
  setTimeout(step, delay);
}
function crNext(){ if($("#layer [data-tn]")) closeSheet(); const c = S.cr; c.tn = (c.tn || 0) + 1; c.drop = null; c.local = false; c.hand = null; c.out = []; c.swaps = 0; c.turn = (c.turn+1) % c.players.length; c.film = null; c.face = null; c.star = false; c.vowel = null; c.phase = "pass"; render(); }

/* ================= Pizarra: dibujar y escribir en neón con el dedo ================= */
// Los trazos se guardan con coordenadas de 0 a 1 sobre una pizarra de proporción 3:4,
// así se ven igual en cualquier pantalla (y se pueden mandar a otros móviles por la sala).
// Eventos: {t:"s", id, c, w, x, y} empieza un trazo · {t:"p", id, p:[[x,y]…]} puntos · {t:"e", id} fin · {t:"u"} deshacer · {t:"x"} borrar todo
const PEN = ["#ff3ea5", "#39e1ff", "#ffe14d", "#6dff8f", "#ffffff"];
const NEON_FADE = 900;
const BOARD_ICO = {
  erase:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4l4 4-10 10H6l-2-2z"/><path d="M11 9l4 4M8 20h12"/></svg>',
  undo:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 14L4 9l5-5"/><path d="M4 9h11a5 5 0 010 10h-3"/></svg>',
  clear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>'
};
function createBoard(wrap, opts){
  const B = {mode:opts.mode || "draw", ro:!!opts.readonly, color:PEN[0], erase:false, strokes:(opts.strokes || []).map(st => ({...st, p:st.p.slice()})),
    cur:null, pid:null, seq:0, w:0, h:0, dpr:1, emit:opts.onEvent || null, dirty:false, out:[], byId:{}};
  B.strokes.forEach(st => { B.byId[st.id] = st; B.seq = Math.max(B.seq, st.id || 0); });
  const cv = document.createElement("canvas"); cv.className = "board-cv"; wrap.appendChild(cv);
  const base = document.createElement("canvas");
  B.cv = cv; B.x = cv.getContext("2d"); B.base = base; B.bx = base.getContext("2d");
  const now = () => performance.now();
  // Un trazo con aspecto de tubo de neón: halo, color y centro claro
  const paint = (x, st, pts, alpha) => {
    if(!pts.length) return;
    const lw = st.w * B.w;
    const path = () => { x.beginPath(); x.moveTo(pts[0][0]*B.w, pts[0][1]*B.h); if(pts.length === 1) x.lineTo(pts[0][0]*B.w + .1, pts[0][1]*B.h); for(let i = 1; i < pts.length; i++) x.lineTo(pts[i][0]*B.w, pts[i][1]*B.h); };
    x.lineCap = "round"; x.lineJoin = "round";
    if(st.c === "erase"){ x.globalCompositeOperation = "destination-out"; x.globalAlpha = 1; x.lineWidth = lw; x.strokeStyle = "#000"; path(); x.stroke(); x.globalCompositeOperation = "source-over"; return; }
    x.globalCompositeOperation = "source-over";
    const a = alpha == null ? 1 : alpha;
    x.globalAlpha = .2 * a; x.lineWidth = lw * 2.8; x.strokeStyle = st.c; path(); x.stroke();
    x.globalAlpha = a; x.lineWidth = lw; path(); x.stroke();
    x.globalAlpha = .75 * a; x.lineWidth = Math.max(1, lw * .32); x.strokeStyle = "#fff"; path(); x.stroke();
    x.globalAlpha = 1;
  };
  const rebuild = () => {
    B.bx.setTransform(1,0,0,1,0,0); B.bx.clearRect(0, 0, B.w, B.h);
    if(B.mode === "draw") for(const st of B.strokes) if(st !== B.cur) paint(B.bx, st, st.p);
  };
  const frame = () => {
    B.dirty = false;
    const x = B.x; x.setTransform(1,0,0,1,0,0); x.globalAlpha = 1; x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, B.w, B.h);
    if(B.mode === "draw"){
      x.drawImage(B.base, 0, 0);
      if(B.cur && B.cur.c !== "erase") paint(x, B.cur, B.cur.p);
      return;
    }
    // Neón: cada tramo se apaga poco a poco
    const t = now();
    B.strokes = B.strokes.filter(st => st === B.cur || t - st.p[st.p.length-1][2] < NEON_FADE);
    for(const st of B.strokes){
      // Tramos seguidos con un brillo parecido se pintan de una vez (sin «cuentas» en las uniones)
      let run = [], ra = null;
      for(const pt of st.p){
        const al = 1 - (t - pt[2]) / NEON_FADE;
        if(al <= 0){ run = [pt]; ra = null; continue; }
        run.push(pt);
        if(ra === null){ ra = al; continue; }
        if(al - ra > .12){ paint(x, st, run, (ra + al) / 2); run = [pt]; ra = al; }
      }
      if(ra !== null) paint(x, st, run, ra);
    }
  };
  const request = () => { if(!B.dirty){ B.dirty = true; requestAnimationFrame(frame); } };
  const loop = () => { if(!cv.isConnected) return; frame(); if(B.mode === "neon") requestAnimationFrame(loop); };
  B.fit = () => {
    const r = wrap.getBoundingClientRect(); if(!r.width || !r.height) return;
    const w = Math.floor(Math.min(r.width, r.height * 3/4)), h = Math.floor(w * 4/3);
    B.dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.width = w + "px"; cv.style.height = h + "px";
    cv.width = base.width = Math.round(w * B.dpr); cv.height = base.height = Math.round(h * B.dpr);
    B.w = cv.width; B.h = cv.height;
    rebuild(); request();
  };
  // Aplicar un evento (propio o llegado de otro móvil)
  B.apply = (ev, t0) => {
    const t = t0 == null ? now() : t0;
    if(ev.t === "s"){ const st = {id:ev.id, c:ev.c, w:ev.w, p:[[ev.x, ev.y, t]]}; B.strokes.push(st); B.byId[ev.id] = st; B.cur = st; }
    else if(ev.t === "p"){ const st = B.byId[ev.id]; if(st) for(const q of ev.p) st.p.push([q[0], q[1], t]); }
    else if(ev.t === "e"){ const st = B.byId[ev.id]; if(st && B.mode === "draw") paint(B.bx, st, st.p); if(B.cur === st) B.cur = null; }
    else if(ev.t === "u"){ const st = B.strokes.pop(); if(st){ delete B.byId[st.id]; if(B.cur === st) B.cur = null; } rebuild(); }
    else if(ev.t === "x"){ B.strokes = []; B.byId = {}; B.cur = null; rebuild(); }
    if(B.cur && B.cur.c === "erase" && ev.t === "p"){ const st = B.cur; paint(B.bx, st, st.p.slice(-ev.p.length - 1)); }
    request();
  };
  B.replay = evs => { const t = B.mode === "neon" ? now() - NEON_FADE : null; evs.forEach(ev => B.apply(ev, t)); };
  const send = ev => { B.apply(ev); if(B.emit) B.emit(ev); };
  B.undo = () => { if(B.strokes.length) send({t:"u"}); };
  B.clear = () => { if(B.strokes.length) send({t:"x"}); };
  if(!B.ro){
    cv.style.touchAction = "none";
    const at = e => { const r = cv.getBoundingClientRect(); return [Math.min(1, Math.max(0, (e.clientX - r.left)/r.width)), Math.min(1, Math.max(0, (e.clientY - r.top)/r.height))]; };
    cv.addEventListener("pointerdown", e => {
      if(B.pid != null) return;
      e.preventDefault(); try{ cv.setPointerCapture(e.pointerId); }catch(x){}
      B.pid = e.pointerId; B.last = at(e);
      send({t:"s", id:++B.seq, c:B.erase && B.mode === "draw" ? "erase" : B.color, w:B.erase && B.mode === "draw" ? .07 : B.mode === "neon" ? .024 : .016, x:B.last[0], y:B.last[1]});
    });
    cv.addEventListener("pointermove", e => {
      if(e.pointerId !== B.pid || !B.cur) return;
      const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [e], pts = [];
      for(const q of (list.length ? list : [e])){ const a = at(q); if(Math.hypot(a[0] - B.last[0], a[1] - B.last[1]) > .003){ pts.push([Math.round(a[0]*1000)/1000, Math.round(a[1]*1000)/1000]); B.last = a; } }
      if(pts.length) send({t:"p", id:B.cur.id, p:pts});
    });
    const end = e => { if(e.pointerId !== B.pid) return; B.pid = null; if(B.cur) send({t:"e", id:B.cur.id}); };
    cv.addEventListener("pointerup", end); cv.addEventListener("pointercancel", end);
  }
  if(window.ResizeObserver){ const ro = new ResizeObserver(() => { if(!cv.isConnected){ ro.disconnect(); return; } B.fit(); }); ro.observe(wrap); }
  B.fit();
  if(B.mode === "neon") requestAnimationFrame(loop);
  return B;
}
let crBoard = null; // la pizarra del turno de Creativo (se conserva si la pantalla se vuelve a dibujar)
const boardFace = c => c && c.phase === "play" && c.face != null && (FACES[c.face].k === "dibujar" || FACES[c.face].k === "neon");

/* ---------- Cartelera (antes «Neón»; los nombres internos siguen siendo ne*) ---------- */
function playersInputs(list, key, act){
  return `<div class="players" style="margin-top:0">${list.map((p,i) => `<div class="player"><input id="${key}-p${i}" data-${key}-player="${i}" maxlength="18" placeholder="${i === 0 && savedName() ? esc(savedName()) : "Jugador " + (i+1)}" value="${esc(p)}" autocomplete="off">${list.length>2 ? `<button class="icon-btn" data-act="${act}-delp" data-i="${i}" aria-label="Quitar jugador">${I.x}</button>` : ""}</div>`).join("")}
    ${list.length < 12 ? `<button class="ghost" data-act="${act}-addp">+ Añadir jugador</button>` : ""}</div>`;
}
VIEWS.nesetup = {
  top: () => topBack("Cartelera", "Preparar") + helpBtn("ne"),
  body(){
    const su = S.neSetup;
    return `<section class="setup">
      <div class="neon-stage" style="flex:none;min-height:120px"><div class="neon-text" style="font-size:44px"><span class="w"><span class="ch">C</span><span class="ch">A</span><span class="ch">R</span><span class="ch">T</span><span class="ch">E</span><span class="ch">L</span><span class="ch">E</span><span class="ch">R</span><span class="ch">A</span></span></div></div>
      <p class="hint">Las letras del título se van encendiendo solas, en desorden. Quien lo sepa, que lo grite: gana tantos puntos como letras quedaban apagadas.</p>
      <div><span class="field-label">Jugadores o equipos</span>${playersInputs(su.players, "ne", "ne")}</div>
      ${filterPicker(su, "ne")}
      <div><span class="field-label">Rondas</span><div class="chips">${[5,10,15,20].map(v => `<button class="chip" data-act="ne-rounds" data-v="${v}" aria-pressed="${su.rounds===v}">${v}</button>`).join("")}</div></div>
      <div><span class="field-label">Velocidad del cartel</span><div class="chips">${[[900,"Tranquila"],[650,"Normal"],[420,"Rápida"]].map(([v,n]) => `<button class="chip" data-act="ne-speed" data-v="${v}" aria-pressed="${su.speed===v}">${n}</button>`).join("")}</div></div>
      <div>
        <button class="link howto-link" data-act="sala-help">¿Cómo funciona lo de varios móviles?</button>
        <button class="switch-row" data-act="ne-room" aria-pressed="${!!su.room}"><span class="switch"></span><span><b>Ver el título en el móvil de cada uno</b><span>Los demás entran con un código y eligen su nombre. Ven en su móvil cómo se encienden las letras y escriben el título: el juego lo comprueba solo y da los puntos.</span></span></button>
        ${salaPanelHTML(!!su.room)}
      </div>
      <button class="btn neonb" data-act="ne-start">Encender</button>
    </section>`;
  }
};
function neStart(){
  lsSet("mr.seen", true);
  const su = S.neSetup;
  const names = su.players.map((p,i) => defName(p,i));
  S.ne = {players:names.map(n => ({n, c:0})), deck:mixDeck(poolFor(su)), rounds:su.rounds, round:1, speed:su.speed, phase:"ready", film:null, pos:0, pts:0, tn:0, res:null,
    sala:su.room && SALA.role === "host" && SALA.code ? {code:SALA.code, key:SALA.key} : null};
  lsSet("mr.nesetup", su);
  cuenta("cartelera.inicio");
  go("ne");
}
/* Cartelera: las letras del título se encienden en orden mezclado y con temblor, como un tubo de neón que arranca.
   ne.pos = cuántas letras están encendidas; ne.order[k] = en qué turno se enciende la letra k (sin él, de izquierda a derecha, como en partidas guardadas antes). */
const neCount = t => [...t].filter(isLetter).length;
function neRank(ne){
  const n = neCount(BY_ID[ne.film].t);
  return Array.isArray(ne.order) && ne.order.length === n ? ne.order : Array.from({length:n}, (_, i) => i);
}
function neNewOrder(n){
  const idx = shuffle(Array.from({length:n}, (_, i) => i)), rank = new Array(n);
  idx.forEach((k, j) => { rank[k] = j; });
  return rank;
}
function neWords(t){ return t.split(/\s+/).filter(w => [...w].some(isLetter)).length; }
function neCountText(ne){
  const t = BY_ID[ne.film].t, w = neWords(t);
  return `<b>${w}</b> ${w === 1 ? "palabra" : "palabras"} · <b>${neCount(t)}</b> letras · encendidas <b>${ne.pos}</b>`;
}
/* Tamaño del rótulo según la longitud de las palabras y del título */
function neSize(t){
  const W = Math.max(...t.split(/\s+/).map(w => [...w].length)), L = [...t].length;
  // El cartel es un contenedor (cqw = % de su ancho): la palabra más larga ocupa casi todo el ancho; con títulos muy largos, algo menos
  const cq = Math.min(88 / (Math.max(W, 3) * 0.66), 30) * (L > 30 ? 0.85 : 1);
  return `font-size:min(${cq.toFixed(2)}cqw,130px)`;
}
let neTimer = null;
/* Lo que ven los móviles de la sala: el rótulo con «_» en las letras apagadas (sin revelar las apagadas) */
function neSign(ne){
  const t = BY_ID[ne.film].t.toUpperCase(), rank = neRank(ne); let k = 0;
  return [...t].map(ch => isLetter(ch) ? (rank[k++] < ne.pos ? ch : "_") : ch).join("");
}
function nePublic(ne){
  const play = (ne.phase === "writing" || ne.phase === "check") && ne.film;
  return {id:String(ne.tn || 0), turn:-1, name:`Ronda ${Math.min(ne.round, ne.rounds)} de ${ne.rounds}`, face:"", kind:"ne", phase:ne.phase === "end" ? "end" : (play ? "play" : "ready"),
    sign:play ? neSign(ne) : "", left:0, draw:false, neon:false, vowel:"", scores:ne.players.map(p => p.c), res:ne.res || null, goal:0};
}
function neSendState(){ const ne = S.ne; if(!ne || !ne.sala || SALA.role !== "host") return; salaSend({t:"cr", roster:ne.players.map(p => p.n), cr:nePublic(ne)}); }
/* Una respuesta escrita en otro móvil durante la Cartelera */
function neGuess(m){
  const ne = S.ne; if(!ne || !ne.sala || S.view !== "ne" || (ne.phase !== "writing" && ne.phase !== "check")) return;
  const i = Number.isInteger(m.ri) ? m.ri : ne.players.findIndex(p => p.n.toLowerCase() === String(m.name || "").toLowerCase());
  const who = i >= 0 && ne.players[i] ? ne.players[i].n : (m.name || "Alguien");
  if(ne.phase === "check"){ salaSend({t:"gres", pid:m.pid, r:"espera", g:m.g}); return; }
  const res = matchTitle(m.g, ne.film);
  crFeed(`${who}: ${m.g}`, res);
  if(res === "ok"){
    clearInterval(neTimer);
    if(ne.phase === "writing") ne.pts = Math.max(1, neCount(BY_ID[ne.film].t) - ne.pos);
    if(i >= 0 && ne.players[i]){ A["ne-award"]({dataset:{i:String(i)}}); return; }
    toast(`${who} la ha acertado: elige quién se lleva los puntos`); ne.phase = "judge"; render(); return;
  }
  salaSend({t:"gres", pid:m.pid, r:res === "ambig" ? "casi" : "no", g:m.g});
}
/* Dibuja todo el rótulo: las letras apagadas se ven como un hueco con raya y las encendidas, con su letra */
function neBuild(box, chars, rank, lit, animRank){
  box.innerHTML = ""; let word = null, k = 0;
  for(const c of chars){
    if(c === " "){ box.appendChild(document.createTextNode(" ")); word = null; continue; }
    if(!word){ word = document.createElement("span"); word.className = "w"; box.appendChild(word); }
    const sp = document.createElement("span");
    if(isLetter(c)){
      const r = rank[k++]; sp.dataset.r = r; sp.dataset.c = c;
      if(r < lit){ sp.className = "ch" + (r === animRank ? " on" : ""); sp.textContent = c; }
      else sp.className = "ch off";
    }else{ sp.className = "ch"; sp.textContent = c; }
    word.appendChild(sp);
  }
}
function neRun(){
  clearInterval(neTimer);
  const ne = S.ne; const box = $("#neon"); if(!box || !ne) return;
  const chars = [...BY_ID[ne.film].t.toUpperCase()], rank = neRank(ne), n = rank.length;
  ne.pos = Math.min(ne.pos, n);
  neBuild(box, chars, rank, ne.pos, -1);
  const tick = () => {
    if(S.view !== "ne" || ne.phase !== "writing"){ clearInterval(neTimer); return; }
    if(ne.pos >= n){ clearInterval(neTimer); ne.phase = "judge"; ne.pts = 1; setTimeout(render, 700); return; }
    const el = box.querySelector(`[data-r="${ne.pos}"]`);
    if(el){ el.className = "ch" + (reduceMotion() ? "" : " on"); el.textContent = el.dataset.c; }
    ne.pos++; sfx("letter"); lsSet("mr.ne", ne);
    const cnt = $("#ne-count"); if(cnt) cnt.innerHTML = neCountText(ne);
    neSendState();
  };
  neTimer = setInterval(tick, ne.speed);
  if(ne.pos === 0) setTimeout(tick, 250);
}
VIEWS.ne = {
  fixed: true,
  top(){
    const ne = S.ne;
    return `<button class="icon-btn" data-act="ne-quit" aria-label="Terminar partida">${I.x}</button>
      <h1 class="tb-title"><span class="tb-sub osd">${ne.phase === "end" ? "Stop" : "● Rec · ronda " + Math.min(ne.round, ne.rounds) + "/" + ne.rounds}</span>Cartelera</h1>${salaChip(ne.sala)}`;
  },
  body(){
    const ne = S.ne;
    const scores = `<div class="scores">${ne.players.map(p => `<span class="score">${esc(p.n)} <b>${p.c}</b></span>`).join("")}</div>`;
    const f = ne.film ? BY_ID[ne.film] : null;
    let inner = "";
    if(ne.phase === "ready"){
      inner = `<div class="neon-stage"><div class="neon-text"><span class="w"><span class="ch">?</span></span></div></div>
        <p class="neon-hint">Ronda ${ne.round} de ${ne.rounds} · todos mirando</p>
        <button class="btn neonb" data-act="ne-go">Encender el cartel</button>`;
    }else if(ne.phase === "writing"){
      inner = `<div class="neon-stage"><div class="neon-text" id="neon" aria-live="off" style="${neSize(f.t)}"></div></div>
        <p class="neon-hint" id="ne-count">${neCountText(ne)}</p>
        ${ne.sala ? `<div class="cr-feed" id="cr-feed"></div>` : ""}
        <p class="neon-hint">Quien lo sepa, que lo ${ne.sala ? "escriba en su móvil o lo grite" : "grite"}</p>
        <button class="btn neonb" data-act="ne-stop">¡La tengo!</button>`;
    }else if(ne.phase === "check"){
      inner = `<div class="neon-stage"><div class="neon-text" id="neon" style="${neSize(f.t)}"></div></div>
        ${ne.sala ? `<div class="cr-feed" id="cr-feed"></div>` : ""}
        <p class="neon-hint">Dila en voz alta · vale ${ne.pts} ${ne.pts===1?"punto":"puntos"}</p>
        <button class="btn neonb" data-act="ne-check">Comprobar</button>`;
    }else if(ne.phase === "judge"){
      inner = `<div class="judge">
          <div class="cr-cover">${cardHTML(f)}</div>
          <div class="judge-list"><p class="neon-hint" style="text-align:left">${ne.pts > 1 ? "¿Ha acertado?" : "¿Alguien la acertó?"}</p>
            ${ne.players.map((p,i) => `<button class="opt" data-act="ne-award" data-i="${i}"><span><b>${esc(p.n)}</b><span>${p.c} ${p.c===1?"punto":"puntos"}</span></span><span class="pts">+${ne.pts}</span></button>`).join("")}
            <button class="opt" data-act="ne-award" data-i="-1"><span><b>${ne.pts > 1 ? "Ha fallado" : "Nadie"}</b><span>Ronda sin puntos</span></span></button>
          </div></div>`;
    }else if(ne.phase === "end"){
      const sorted = ne.players.slice().sort((a,b) => b.c - a.c);
      inner = `<div class="cr-center" style="justify-content:flex-start;overflow-y:auto"><p class="neon-hint">Fin de la emisión</p><h2 class="cr-big">${sorted[0].c > (sorted[1]||{c:-1}).c ? "Gana " + esc(sorted[0].n) : "¡Empate!"}</h2>
          <ol class="stand">${sorted.map((p,i) => `<li><span class="pos">${i+1}</span><b>${esc(p.n)}</b><span>${p.c}</span></li>`).join("")}</ol></div>
        ${shareBarHTML("ne", "Compartir el resultado")}
        <div class="btn-row"><button class="btn secondary" data-act="home">Inicio</button><button class="btn secondary" data-act="ne-restart">Otra partida</button></div>`;
    }
    return `<section class="cr">${ne.phase === "end" ? "" : scores}${inner}</section>`;
  },
  mount(){
    const ne = S.ne;
    lsSet("mr.ne", ne);
    neSendState();
    if(ne.phase === "writing") neRun();
    if(ne.phase === "check"){ const box = $("#neon"); if(box) neBuild(box, [...BY_ID[ne.film].t.toUpperCase()], neRank(ne), ne.pos, -1); }
  }
};

/* ---------- Reto del día ---------- */
// Cada día, una película para adivinar en el cartel de neón y un duelo, iguales para todo el mundo.
// El calendario está en /reto.json (lo genera tools/reto.js). El día cambia a medianoche de España.
const RETO_START = "2026-11-04";
const RETO = { plan:null, loading:true, stats:null, statsAt:0 };
fetch("/reto.json").then(r => r.ok ? r.json() : null).then(d => {
  if(d && Array.isArray(d.neon) && Array.isArray(d.duel)) RETO.plan = d;
}).catch(() => {}).finally(() => { RETO.loading = false; if(S.view === "reto" || S.view === "retop") render(true); });
let MADRID_FMT = null;
function madridNow(ahora){
  try{
    if(!MADRID_FMT) MADRID_FMT = new Intl.DateTimeFormat("en-CA", {timeZone:"Europe/Madrid", year:"numeric", month:"2-digit", day:"2-digit", hour:"2-digit", minute:"2-digit", hourCycle:"h23"});
    const o = {}; MADRID_FMT.formatToParts(new Date(ahora || Date.now())).forEach(p => { o[p.type] = p.value; });
    return {day:o.year + "-" + o.month + "-" + o.day, h:(+o.hour) % 24, m:+o.minute};
  }catch(e){
    const d = new Date(ahora || Date.now());
    return {day:d.getFullYear() + "-" + String(d.getMonth()+1).padStart(2,"0") + "-" + String(d.getDate()).padStart(2,"0"), h:d.getHours(), m:d.getMinutes()};
  }
}
const dayMs = day => { const [a,b,c] = day.split("-").map(Number); return Date.UTC(a, b-1, c); };
const addDays = (day, n) => new Date(dayMs(day) + n*864e5).toISOString().slice(0, 10);
const retoNum = day => Math.round((dayMs(day) - dayMs(RETO_START)) / 864e5) + 1;
function hashN(str){ let h = 2166136261; for(const c of str){ h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
const isLetter = c => /[\p{L}\p{N}]/u.test(c);
const rtTotal = f => [...f.t.toUpperCase()].filter(isLetter).length;
function retoFor(day){
  const i = retoNum(day) - 1, p = RETO.plan;
  let film = p && i >= 0 ? p.neon[i] : null, duel = p && i >= 0 ? p.duel[i] : null;
  const src = film && BY_ID[film] ? "plan" : "azar";
  // Sin calendario (sin conexión la primera vez) o calendario agotado: se elige con el día como semilla
  if(!film || !BY_ID[film]){
    const pool = deckIds("all").filter(id => { const L = rtTotal(BY_ID[id]); return L >= 4 && L <= 34; }).sort();
    film = pool[hashN(day + "|neon") % pool.length];
  }
  if(!Array.isArray(duel) || !BY_ID[duel[0]] || !BY_ID[duel[1]] || duel[0] === duel[1]){
    const ids = deckIds("all").filter(id => id !== film).sort();
    const a = hashN(day + "|a") % ids.length; let b = hashN(day + "|b") % ids.length; if(b === a) b = (a + 1) % ids.length;
    duel = [ids[a], ids[b]];
  }
  return {day, num:i + 1, film, duel, src};
}
function retoState(){
  const day = madridNow().day;
  let r = lsGet("mr.reto", null);
  /* Un reto elegido al azar porque no había llegado el calendario (sin conexión) se cambia por el de todo el mundo en
     cuanto llega, si aún no se ha empezado a jugar (antes se quedaba el de azar todo el día: Fase 1, diciembre de 2026) */
  const sinEmpezar = r && !r.pos && !(r.tries && r.tries.length) && !r.done && r.vote == null;
  const cambia = r && r.day === day && r.src === "azar" && sinEmpezar && RETO.plan && retoFor(day).src === "plan";
  if(!r || r.day !== day || !BY_ID[r.film] || !Array.isArray(r.duel) || cambia){
    if(RETO.loading) return null;
    const t = retoFor(day);
    const nuevo = !cambia;
    r = {day, num:t.num, film:t.film, duel:t.duel, src:t.src, pos:0, lives:3, tries:[], done:false, won:false, pts:0, shown:0, vote:null};
    if(!nuevo){ lsSet("mr.reto", r); return r; }
    lsSet("mr.reto", r);
    cuenta("reto.inicio");   // el reto de hoy se abre por primera vez en este móvil
  }
  return r;
}
/* El reto que se está jugando. Si ha pasado la medianoche con el letrero en pantalla, lo que se toca era del reto de ayer:
   se enseña el de hoy sin gastar intentos ni letras (antes un título escrito a las 23:59 se comprobaba con la película nueva) */
function rtCur(){
  if(S.view === "escondida") return escCur();
  if(S.view === "retop"){ const p = retoPro(); if(!p && !RETO.loading){ closeSheet(); toast("La prórroga era hasta medianoche"); go("reto"); } return p; }
  const r = retoState(); if(!r) return null;
  if(S.view === "reto" && S.rtDay && r.day !== S.rtDay){ S.rtDay = r.day; closeSheet(); toast("Ha empezado el reto de hoy: es otra película"); render(); return null; }
  return r;
}
function retoHist(){ const h = lsGet("mr.retohist", {}); return h && typeof h === "object" ? h : {}; }
/* Recargo por retraso (humor de videoclub, no un castigo): si ayer no jugaste el Reto y anteayer sí, la racha que llevabas
   se ha perdido. Se ve en la tarjeta del Reto y en el carné de socio hasta que juegas el de hoy. Devuelve los días de la
   racha perdida (0 si no hay recargo). */
function retoRecargo(){
  const h = retoHist(), hoy = madridNow().day, ayer = addDays(hoy, -1);
  if(h[hoy] || h[ayer]) return 0;
  let n = 0, d = addDays(hoy, -2); while(h[d]){ n++; d = addDays(d, -1); }
  return n >= 2 ? n : 0;
}
/* Prórroga del alquiler (diciembre de 2026): si ayer se te pasó el Reto y llevabas 2 días o más, puedes salvar la racha
   jugando hoy el de ayer, antes o después del de hoy. Solo un día salvado por semana (queda marcado con «x» en mr.retohist).
   Como en el Reto normal, lo que cuenta para la racha es jugarlo, no acertarlo. Devuelve los días que se salvan, o 0. */
function retoProrroga(){
  const h = retoHist(), ayer = addDays(madridNow().day, -1);
  if(h[ayer]) return 0;
  let n = 0, d = addDays(ayer, -1); while(h[d]){ n++; d = addDays(d, -1); }
  if(n < 2) return 0;
  for(let i = 1; i < 7; i++) if((h[addDays(ayer, -i)] || {}).x) return 0;
  return n;
}
// El reto de ayer que se juega en la prórroga (mr.retop), o null si no hay o ya ha pasado
function retoPro(){
  const ayer = addDays(madridNow().day, -1), r = lsGet("mr.retop", null);
  if(r && r.day === ayer && BY_ID[r.film] && Array.isArray(r.tries)) return r;
  if(RETO.loading || !retoProrroga()) return null;
  const t = retoFor(ayer), p = {day:ayer, num:t.num, film:t.film, src:t.src, pro:1, pos:0, ord:[], lives:3, tries:[], done:false, won:false, pts:0, shown:0};
  lsSet("mr.retop", p); cuenta("reto.prorroga");
  return p;
}
const rtGuarda = r => r.esc ? escGuarda(r) : lsSet(r.pro ? "mr.retop" : "mr.reto", r);
const diasTxt = n => n + (n === 1 ? " día" : " días");
function retoProHTML(){
  const n = retoProrroga(); if(!n) return "";
  return `<button class="rt-prorroga" data-act="rt-pro"><span class="rt-pro-sello" aria-hidden="true">Prórroga</span><span><b>Salva tu racha de ${diasTxt(n)}</b><span>Ayer se te pasó. Juega el reto de ayer y no la pierdes.</span></span>${I.chev}</button>`;
}
function retoStreak(){ const h = retoHist(); let d = madridNow().day; if(!h[d]) d = addDays(d, -1); let n = 0; while(h[d]){ n++; d = addDays(d, -1); } return n; }
function retoBest(){ let best = 0, run = 0, prev = null; for(const d of Object.keys(retoHist()).sort()){ run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; } return best; }
/* Minutos que faltan para la medianoche de España. Con el cambio de hora el día dura 23 o 25 horas: antes se contaba
   siempre 24 (Fase 1, diciembre de 2026) */
function madridOffset(t){
  try{
    if(!MADRID_FMT) madridNow();
    const o = {}; MADRID_FMT.formatToParts(new Date(t)).forEach(p => { o[p.type] = p.value; });
    return Date.UTC(+o.year, +o.month - 1, +o.day, (+o.hour) % 24, +o.minute) - Math.floor(t / 60000) * 60000;
  }catch(e){ return -new Date(t).getTimezoneOffset() * 60000; }
}
function retoLeftMins(ahora){
  const now = ahora || Date.now(), n = madridNow(now), man = dayMs(addDays(n.day, 1));
  let t = man - madridOffset(now); t = man - madridOffset(t - 1);
  return Math.max(1, Math.ceil((t - now) / 60000));
}
function retoNextIn(){ const mins = retoLeftMins(); const h = Math.floor(mins/60), m = mins % 60; return h ? `${h} h ${m} min` : `${m} min`; }
/* La puntuación del Reto va de 0 a 100: la parte del título que quedaba sin poner. Antes era el número de letras, y un título
   de 4 daba como mucho 4 puntos y uno de 34, 34 (diciembre de 2026). Al servidor y a mr.retohist siguen yendo las letras (r.pts):
   como en un mismo día la película es la misma, el orden entre jugadores no cambia. */
const rtNota = (shown, total) => Math.max(0, Math.round(100 * (total - shown) / total));
const rtMiNota = r => r.won ? rtNota(r.shown, rtTotal(BY_ID[r.film])) : 0;
const ptsWord = n => n + " " + (n === 1 ? "punto" : "puntos");

/* Comprobar el título que escribe la persona: sin tildes, mayúsculas, artículos ni signos, y con margen para erratas */
const ROMAN = {i:"1", ii:"2", iii:"3", iv:"4", v:"5", vi:"6", vii:"7", viii:"8", ix:"9"};
// Las cifras escritas con letra cuentan como la cifra: «Terminator dos» = «Terminator 2» (Fase 1, diciembre de 2026)
const NUMS = {uno:"1", dos:"2", tres:"3", cuatro:"4", cinco:"5", seis:"6", siete:"7", ocho:"8", nueve:"9", diez:"10"};
const ARTS = new Set(["el","la","los","las","lo","un","una","the"]);
const FILLER = new Set(["parte","episodio","capitulo"]);
/* Nombres cortos con los que se conoce una película y que valen como respuesta (alias autorizados). Van por id, que no
   cambia nunca. Sirven para los títulos con coma, que no se pueden partir solos («El bueno, el feo y el malo» no es
   «El bueno»), y para siglas. Valen igual que el título: con erratas pequeñas, pero nunca si son el nombre de otra
   película. Para añadir uno, ponlo aquí y ejecuta tools/pruebas (la batería prueba todo el catálogo). */
const ALIAS_TITULO = {
  ro082:["Alien"], in006:["Gru"], in078:["Gru 2"], az031:["ET"], az073:["Ace Ventura"], am128:["Torrente"],
  in015:["Babe"], in108:["Hachiko", "Siempre a tu lado"],
};
function normTitle(t, sinNums){
  const w = String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/(?:[a-z0-9]\.){2,}/g, m => m.replace(/\./g, ""))   // siglas: «E.T.» → «et»
    .replace(/&/g, " y ").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean)
    .map(x => ROMAN[x] || (!sinNums && NUMS[x]) || x).filter(x => !FILLER.has(x));
  while(w.length > 1 && ARTS.has(w[0])) w.shift();
  return w.join(" ");
}
function lev(a, b){
  if(a === b) return 0;
  let prev = Array.from({length:b.length + 1}, (_, i) => i);
  for(let i = 1; i <= a.length; i++){
    const cur = [i];
    for(let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j-1] + 1, prev[j-1] + (a[i-1] === b[j-1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
function closeEnough(g, t){
  if(g === t) return true;
  const a = g.replace(/ /g, ""), b = t.replace(/ /g, "");
  if(a === b) return true;
  // Los números cuentan enteros: «Shrek» no es «Shrek 2»
  if((a.match(/\d+/g) || []).join(",") !== (b.match(/\d+/g) || []).join(",")) return false;
  const tol = b.length <= 4 ? 0 : b.length <= 9 ? 1 : b.length <= 16 ? 2 : 3;
  return Math.abs(a.length - b.length) <= tol && lev(a, b) <= tol;
}
function splitTitle(t){ const m = /^(.*?)(?:\s*:\s*|\s+[-–—]\s+)(.+)$/.exec(t); return m ? [m[1], m[2]] : [t.split(/\s*\(/)[0], ""]; }
/* Todos los nombres de cada película (el título, la parte antes de los dos puntos, el subtítulo y sus alias), ya
   normalizados: para no dar por buena una respuesta que es, o se parece más a, el nombre de otra película («Alien» no vale
   por «Aliens: El regreso»; antes sí, por la errata permitida) */
let TITULOS = null, TITULOS_ENTEROS = null, TITULOS_DE = null;
function titulosIdx(){
  if(TITULOS) return TITULOS;
  TITULOS_ENTEROS = new Map();
  for(const x of FILMS){ const n = normTitle(x.t); if(!TITULOS_ENTEROS.has(n)) TITULOS_ENTEROS.set(n, new Set()); TITULOS_ENTEROS.get(n).add(x.id); }
  const nombres = new Map();   // nombre → ids
  TITULOS_DE = new Map();   // id → sus nombres
  const pon = (n, id) => { if(!n) return; if(!nombres.has(n)) nombres.set(n, new Set()); nombres.get(n).add(id);
    if(!TITULOS_DE.has(id)) TITULOS_DE.set(id, new Set()); TITULOS_DE.get(id).add(n); };
  for(const x of FILMS){
    const [m, sub] = splitTitle(x.t);
    pon(normTitle(x.t), x.id); pon(normTitle(m), x.id);
    if(sub && normTitle(sub).length >= 8) pon(normTitle(sub), x.id);
    for(const a of ALIAS_TITULO[x.id] || []) pon(normTitle(a), x.id);
  }
  return TITULOS = nombres;
}
// ¿Es la respuesta el nombre de otra película, o se parece más a uno de otra que al que ha valido?
function deOtra(g, id, d){
  for(const [n, ids] of titulosIdx()){
    if(ids.has(id)) continue;
    if(n === g) return true;
    if(d > 0 && Math.abs(n.length - g.length) < d && lev(g, n) < d) return true;
  }
  return false;
}
function matchTitle(guess, id){
  const f = BY_ID[id], g = normTitle(guess);
  if(!g) return "empty";
  const full = normTitle(f.t);
  if(g === full) return "ok";
  const idx = titulosIdx(), mios = [...(TITULOS_DE.get(id) || [])];
  if(idx.has(g) && !idx.get(g).has(id)) return "no";
  // El título completo de otra película nunca vale, aunque coincida con un trozo de esta («Maverick» no es «Top Gun: Maverick»)
  if(TITULOS_ENTEROS.has(g) && !TITULOS_ENTEROS.get(g).has(id) && g !== full) return "no";
  const vale = n => !deOtra(g, id, lev(g.replace(/ /g, ""), n.replace(/ /g, "")));
  const [m, sub] = splitTitle(f.t), main = normTitle(m);
  const alias = (ALIAS_TITULO[id] || []).map(normTitle);
  // El título entero, con erratas pequeñas (un trozo del principio va por la regla de «se ha quedado corto»)
  if(!(full + " ").startsWith(g + " ") && closeEnough(g, full)) return vale(full) ? "ok" : "no";
  // …también con la errata dentro de una cifra escrita con letra («Seis días y xiete noches»)
  { const g2 = normTitle(guess, true), f2 = normTitle(f.t, true);
    if(f2 !== full && !(f2 + " ").startsWith(g2 + " ") && closeEnough(g2, f2)) return vale(full) ? "ok" : "no"; }
  // Los alias autorizados valen como el título
  for(const a of alias) if(closeEnough(g, a)) return vale(a) ? "ok" : "no";
  // «Piratas del Caribe» vale por «Piratas del Caribe: La maldición…» si ninguna otra película en juego empieza igual
  if(main !== full && main.length >= 4 && closeEnough(g, main)){
    const others = FILMS.some(x => x.id !== id && !(typeof RETIRED !== "undefined" && RETIRED.has(x.id)) && x.t.toLowerCase() !== f.t.toLowerCase() && (normTitle(x.t) + " ").startsWith(main + " "));
    return others ? "ambig" : vale(main) ? "ok" : "no";
  }
  // …y el subtítulo solo también: «En busca del arca perdida»
  if(sub && normTitle(sub).length >= 8 && closeEnough(g, normTitle(sub))) return vale(normTitle(sub)) ? "ok" : "no";
  // Va por buen camino pero se ha quedado corto («Star Wars»): no gasta intento
  if(g.includes(" ") && mios.some(n => (n + " ").startsWith(g + " "))) return "ambig";
  return "no";
}

/* El cartel: las letras apagadas se ven como tubos sin encender */
/* Orden en que se ponen las letras: mezclado, pero igual para todo el mundo el mismo día (se parte de la película y del día) */
function rtOrder(f, day){
  let h = 2166136261; for(const ch of f.id + "|" + day){ h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  let seed = h >>> 0;
  const rnd01 = () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const n = rtTotal(f), idx = Array.from({length:n}, (_, i) => i);
  for(let i = n - 1; i > 0; i--){ const j = Math.floor(rnd01() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const rank = new Array(n); idx.forEach((k, j) => { rank[k] = j; });   // rank[k] = en qué turno se pone la letra k
  return rank;
}
/* Vocal o consonante: quien juega elige la clase y el letrero pone la primera de esa clase según el orden del día, así que
   quien elige lo mismo ve lo mismo. r.ord guarda qué letras se han puesto (el número de letra dentro del título) y en qué
   orden. Un reto empezado antes de este cambio no lo tiene: salían en el orden del día, y de ahí se saca. */
const esVocal = c => /[AEIOU]/.test(c.normalize("NFD"));
const rtLetras = f => [...f.t.toUpperCase()].filter(isLetter);
function rtOrd(r){
  if(Array.isArray(r.ord) && r.ord.length === r.pos) return r.ord;
  const rank = rtOrder(BY_ID[r.film], r.day), o = [];
  rank.forEach((t, k) => { if(t < r.pos) o[t] = k; });
  return o;
}
// La siguiente letra de esa clase (o -1 si ya están todas puestas)
function rtNext(r, vocal){
  const f = BY_ID[r.film], L = rtLetras(f), rank = rtOrder(f, r.day), ya = new Set(rtOrd(r));
  let k = -1;
  L.forEach((c, i) => { if(!ya.has(i) && esVocal(c) === vocal && (k < 0 || rank[i] < rank[k])) k = i; });
  return k;
}
// Cuántas quedan sin poner de cada clase (los números van con las consonantes)
function rtQuedan(r){
  const ya = new Set(rtOrd(r)), q = {v:0, c:0, num:false};
  rtLetras(BY_ID[r.film]).forEach((c, i) => { if(ya.has(i)) return; if(esVocal(c)) q.v++; else { q.c++; if(/\p{N}/u.test(c)) q.num = true; } });
  return q;
}
/* Tamaño de las letras del letrero: las más grandes en las que caben las palabras y las filas (medidas en % del ancho del panel) */
const RT_GAP = .62;   // hueco entre palabras, en letras (el column-gap de .marq-in)
function boardFit(t){
  const words = t.toUpperCase().split(/\s+/).filter(Boolean).map(w => [...w].reduce((a, c) => a + (isLetter(c) ? .82 : .42), .2));
  for(let fs = 19; fs > 4.5; fs -= .5){
    const cap = 100 / fs; let rows = 1, cur = 0, ok = true;
    for(const w of words){ if(w > cap){ ok = false; break; } const need = cur ? cur + RT_GAP + w : w; if(need <= cap) cur = need; else { rows++; cur = w; } }
    if(ok && rows * 1.62 * fs <= 84) return fs;
  }
  return 4.5;
}
/* Cada palabra va en su propia tablilla, con un hueco para cada letra, y debajo del letrero cuántas letras tiene cada una,
   como en las definiciones de los crucigramas: «2 palabras (4, 7)» */
function retoBoard(f, ord, anim, rotulo){
  const lit = new Set(ord), largos = [];
  let k = 0;
  const html = f.t.toUpperCase().split(/\s+/).filter(Boolean).map(w => {
    let n = 0;
    const cs = [...w].map(c => {
      if(!isLetter(c)) return `<span class="rt-p">${esc(c)}</span>`;
      const i = k++; n++;
      return lit.has(i) ? `<span class="rt-c${i === anim ? " on" : ""}">${esc(c)}</span>` : `<span class="rt-c off"></span>`;
    }).join("");
    if(n) largos.push(n);
    return `<span class="rt-w${n ? "" : " solo"}">${cs}</span>`;
  }).join(" ");
  const p = largos.length;
  return `<div class="marq">
    <div class="marq-sign" aria-hidden="true">${rotulo}</div>
    <div class="marq-frame"><div class="marq-panel"><div class="marq-in" style="font-size:${boardFit(f.t)}cqw">${html}</div></div></div>
    <p class="marq-count">${p === 1 ? `<b>1</b> palabra de <b>${k}</b> letras` : `<b>${p}</b> palabras <b>(${largos.join(", ")})</b>`} · puestas <b>${ord.length}</b></p>
  </div>`;
}
function retoMeter(shown, total){
  const n = Math.min(total, 20), lit = Math.round(shown / total * n);
  return Array.from({length:n}, (_, i) => `<i class="${i < lit ? "on" : ""}"></i>`).join("");
}

/* Resultados de todo el mundo: se mandan al servidor (con cola por si no hay conexión) */
function retoWho(){ let pid = lsGet("mr.pid", ""); if(!/^[a-z0-9]{8,24}$/.test(pid)){ pid = newPid(); lsSet("mr.pid", pid); } return pid; }
let retoQ = lsGet("mr.retoq", []); if(!Array.isArray(retoQ)) retoQ = [];
function retoSend(m){ retoQ = retoQ.filter(x => !(x.day === m.day && x.kind === m.kind)); retoQ.push(Object.assign({who:retoWho()}, m)); lsSet("mr.retoq", retoQ); retoFlush(); }
let retoBusy = false;
function retoGotStats(d){ if(!d || !d.day || !Array.isArray(d.duel) || !d.neon) return; RETO.stats = d; RETO.statsAt = Date.now(); const r = lsGet("mr.reto", null); if(S.view === "reto" && r && r.done && r.day === d.day && !$("#layer").innerHTML) render(true); }
async function retoFlush(){
  if(retoBusy || !retoQ.length) return;
  retoBusy = true;
  try{
    while(retoQ.length){
      const m = retoQ[0]; let res;
      try{ res = await fetch("/api/reto", {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(m)}); }catch(e){ retryLater("reto", retoFlush); break; }
      if(res.status === 429 || res.status >= 500){ retryLater("reto", retoFlush); break; }
      retryOk("reto");
      retoQ.shift(); lsSet("mr.retoq", retoQ);
      if(res.ok){ try{ retoGotStats(await res.json()); }catch(e){} }
    }
  }finally{ retoBusy = false; }
}
async function retoFetchStats(day){
  if(RETO.stats && RETO.stats.day === day && Date.now() - RETO.statsAt < 20000) return;
  try{ const res = await fetch("/api/reto/" + day); if(res.ok) retoGotStats(await res.json()); }catch(e){}
}
function retoView(r){
  // Lo del servidor más lo tuyo si aún no se ha podido enviar
  const st = RETO.stats && RETO.stats.day === r.day ? RETO.stats : {duel:[0,0], neon:{n:0, hist:{}}};
  const duel = st.duel.slice(), hist = Object.assign({}, st.neon.hist); let n = st.neon.n;
  for(const q of retoQ){ if(q.day !== r.day) continue; if(q.kind === "duel") duel[q.v]++; else { hist[q.v] = (hist[q.v] || 0) + 1; n++; } }
  return {duel, hist, n, live:!!(RETO.stats && RETO.stats.day === r.day)};
}
function retoPctText(r, v){
  if(!v.live && !retoQ.some(q => q.day === r.day)) return "";
  if(v.n <= 1) return "Eres de los primeros en jugar el reto de hoy.";
  if(r.pts === 0){
    const others = v.n - 1, fail = Math.max(0, (v.hist[0] || 0) - 1);
    return fail ? `Al ${Math.round(100 * fail / others)} % del resto también se le ha resistido.` : "El resto la ha sacado. Mañana, la revancha.";
  }
  let below = 0, above = 0;
  for(const [p, c] of Object.entries(v.hist)){ if(+p < r.pts) below += c; else if(+p > r.pts) above += c; }
  if(r.pts > 0 && above === 0) return `Nadie ha hecho más puntos hoy (${v.n} personas han jugado).`;
  return `Mejor que el ${Math.round(100 * below / v.n)} % de las ${v.n} personas que han jugado hoy.`;
}
function retoFinish(won){
  const r = S.view === "escondida" ? escCur() : S.view === "retop" ? retoPro() : retoState(); if(!r || r.done) return;
  const total = rtTotal(BY_ID[r.film]);
  r.ord = rtOrd(r); r.shown = r.pos; r.done = true; r.won = won; r.pts = won ? total - r.pos : 0; r.pos = total;
  rtGuarda(r);
  if(r.esc){   // una película escondida no toca la racha ni manda nada al servidor
    cuenta("esconde.fin"); closeSheet();
    if(won){ sfx("win"); vibrate(60); } else sfx("wrong");
    render(); if(won) confetti();
    return;
  }
  const h = retoHist(); h[r.day] = {n:r.num, p:r.pts, w:won ? 1 : 0, l:r.lives, ...(r.pro ? {x:1} : {})};
  const keys = Object.keys(h).sort(); while(keys.length > 400) delete h[keys.shift()];   // un año entero, para Rebobinar
  lsSet("mr.retohist", h);
  retoSend({day:r.day, kind:"neon", v:r.pts});
  if(!r.pro && retados().length) cuenta("reto.medido");
  closeSheet();
  if(won){ sfx("win"); vibrate(60); } else sfx("wrong");
  render();
  if(won) confetti();
}
function retoShareText(r){
  const f = BY_ID[r.film], total = rtTotal(f), shown = r.shown;
  const n = Math.min(total, 15), lit = Math.round(shown / total * n);
  /* Tu jugada, en orden: amarillo si pediste vocal y azul si consonante (en los títulos largos, resumida a 15 cuadros) */
  const L = rtLetras(f), ord = Array.isArray(r.ord) && r.ord.length === shown ? r.ord : null, voc = ord ? ord.filter(k => esVocal(L[k])).length : 0;
  const jugada = Array.from({length:lit}, (_, i) => !ord || esVocal(L[ord[Math.floor(i * shown / lit)]]) ? "🟨" : "🟦").join("");
  const lines = [`movieRetos · Reto del día nº ${r.num}`,
    r.won ? `💡 ${rtMiNota(r)} de 100: la adiviné con ${shown} de ${total} letras` : "💡 Hoy el letrero me ha ganado",
    jugada + "⬛".repeat(n - lit) + "  " + "❤️".repeat(r.lives) + "🖤".repeat(3 - r.lives)];
  if(r.won && ord && shown) lines.push(`🟨 ${voc} ${voc === 1 ? "vocal" : "vocales"} · 🟦 ${shown - voc} ${shown - voc === 1 ? "consonante" : "consonantes"}`);
  const st = retoStreak(); if(st > 1) lines.push(`🔥 ${st} días seguidos`);
  if(r.vote != null) lines.push("⚔️ Ya he votado el duelo del día");
  lines.push(location.origin + "/?reto");
  return lines.join("\n");
}
/* Retar a un amigo (diciembre de 2026): tu marca de hoy viaja en el enlace, sin servidor, como en «¿Sois compatibles?»:
   ?r=<nº del reto>.<letras>.<intentos que te quedaban>.<1 si acertaste>.<código de hoy>&a=<tu nombre, si lo pones>.
   El código sale de resumir el del móvil con el día: sirve para no retarte a ti y para no repetir a nadie, y mañana es otro.
   Las marcas que llegan se guardan en mr.retado solo ese día. Cada letra es un punto, así que no hace falta decir la película. */
const rtCodigo = day => hashN(retoWho() + "|" + day).toString(36);
function retados(){
  const o = lsGet("mr.retado", null);
  return o && o.day === madridNow().day && Array.isArray(o.l) ? o.l.filter(x => x && typeof x.id === "string") : [];
}
const RETADOS_MAX = 20;
// Un reto que llega por enlace. Devuelve "ok", "tuyo", "otro" (es de otro día) o "mal"
function retadoAbre(code, name){
  const m = /^(\d{1,5})\.(\d{1,3})\.([0-3])\.([01])\.([0-9a-z]{1,7})$/.exec(String(code || ""));
  if(!m || (m[4] === "1" && m[3] === "0")) return "mal";
  const day = madridNow().day;
  if(+m[1] !== retoNum(day)) return "otro";
  if(m[5] === rtCodigo(day)) return "tuyo";
  const l = retados().filter(x => x.id !== m[5]);
  l.push({id:m[5], n:cpNombre(name), s:+m[2], v:+m[3], w:+m[4]});
  lsSet("mr.retado", {day, l:l.slice(-RETADOS_MAX)});
  return "ok";
}
const retadoN = x => x.n || "Tu rival";
const retadoPts = (x, total) => x.w ? rtNota(x.s, total) : 0;
// Gana quien hace más puntos; a igualdad de puntos, quien ha fallado menos
const retadoVale = (x, total) => { const p = retadoPts(x, total); return p ? p * 10 + x.v : 0; };
const retoYo = r => ({yo:1, n:"Tú", s:r.shown, v:r.lives, w:r.won ? 1 : 0});
// La mejor marca de quienes te han retado, para enseñarla mientras juegas
function retadoMejor(total){ return retados().sort((a, b) => retadoVale(b, total) - retadoVale(a, total))[0] || null; }
function retadoHTML(total){
  const x = retadoMejor(total); if(!x) return "";
  const p = retadoPts(x, total), mas = retados().length - 1;
  return `<p class="rt-retado"><b>${esc(retadoN(x))} te reta</b><span>${p ? `Ha hecho ${ptsWord(p)}: la sacó con ${x.s} de ${total} letras.` : "El letrero le ha ganado."}${mas ? ` Y ${mas === 1 ? "hay otra marca" : `hay otras ${mas} marcas`} esperándote.` : ""} ${p ? "¿Puedes con más?" : "¿Y a ti?"}</span></p>`;
}
function retadoResHTML(r){
  const l = retados(); if(!l.length) return "";
  const total = rtTotal(BY_ID[r.film]), yo = retoYo(r), mio = retadoVale(yo, total);
  const todos = [yo, ...l].sort((a, b) => retadoVale(b, total) - retadoVale(a, total)), puesto = 1 + l.filter(x => retadoVale(x, total) > mio).length;
  let t;
  if(l.length === 1){
    const x = l[0], n = esc(retadoN(x)), suyo = retadoVale(x, total);
    t = mio > suyo ? `Has ganado a ${x.n ? n : "tu rival"}` : mio < suyo ? `${n} te gana` : mio ? `Empate con ${x.n ? n : "tu rival"}` : "Ha ganado el letrero";
  } else t = puesto === 1 ? (l.some(x => retadoVale(x, total) === mio) ? (mio ? "Empate en cabeza" : "Ha ganado el letrero") : "Vas en cabeza") : `Vas en el puesto ${puesto} de ${todos.length}`;
  const como = x => { const f = 3 - x.v; return x.w ? `${x.s} de ${total} letras${f ? ` · ${f} ${f === 1 ? "fallo" : "fallos"}` : ""}` : "No la adivinó"; };
  return `<div class="panel rt-amigos"><h2>${t}</h2><ol>${todos.map(x => { const p = retadoPts(x, total); return `<li${x.yo ? ` class="yo"` : ""}><b>${esc(retadoN(x))}</b><span>${x.yo && !x.w ? "No la has adivinado" : como(x)}</span><em>${ptsWord(p)}</em></li>`; }).join("")}</ol></div>`;
}
const retarTxt = () => { const l = retados(); return l.length === 1 && l[0].n ? `Mandarle mi marca a ${l[0].n}` : l.length ? "Mandarles mi marca" : "Retar a un amigo"; };
function retarData(r){
  const total = rtTotal(BY_ID[r.film]), n = cpNombre(savedName());
  return {text:r.won ? `Reto del día nº ${r.num} de movieRetos: la he adivinado con ${r.shown} de ${total} letras y he hecho ${rtMiNota(r)} puntos de 100. ¿Me ganas?` : `El reto del día nº ${r.num} de movieRetos me ha ganado. ¿Puedes tú?`,
    url:`${location.origin}/?r=${[r.num, r.shown, r.lives, r.won ? 1 : 0, rtCodigo(r.day)].join(".")}${n ? "&a=" + encodeURIComponent(n) : ""}`};
}
function retoCardHTML(){
  const now = madridNow(), num = retoNum(now.day);
  if(num < 1) return "";
  const r = lsGet("mr.reto", null), today = !!(r && r.day === now.day), done = today && !!r.done, st = retoStreak(), ppl = retoPlayersToday(), rec = done ? 0 : retoRecargo(), pro = retoProrroga();
  /* Lo primero, lo que te toca hacer; después, la racha (con prisa si quedan menos de 6 h); y si no hay racha, la gente que lo ha jugado */
  const sub = done && pro ? `Tu racha de ${diasTxt(pro)} aún se puede salvar: pide una prórroga.`
    : done
    ? (r.vote == null ? "Te falta votar el duelo del día." : `${ppl >= LIVE_MIN.reto ? `Hoy lo han jugado ${ppl} personas. ` : ""}Nuevo reto en ${retoNextIn()}.`)
    : today && r.pos ? `Lo tienes a medias: ${r.pos} ${r.pos === 1 ? "letra encendida" : "letras encendidas"}.`
    : today && retados().length ? `${retadoN(retadoMejor(rtTotal(BY_ID[r.film])))} te reta. ¿Puedes con su marca?`
    : rec && pro ? `Recargo por retraso: ayer no devolviste la cinta. Pide una prórroga y salva tu racha de ${diasTxt(pro)}.`
    : rec ? `Recargo por retraso: ayer no devolviste la cinta y tu racha de ${rec} días vuelve a cero. Empieza otra hoy.`
    : st >= 2 && retoLeftMins() <= 360 ? `Te quedan ${retoNextIn()} para no perder tu racha.`
    : st >= 2 ? `Llevas ${st} días seguidos. Juégalo hoy para no perder la racha.`
    : st === 1 ? "Ayer lo jugaste. Juégalo hoy y empieza una racha."
    : ppl >= LIVE_MIN.reto ? `Hoy ya lo han jugado ${ppl} personas. ¿Y tú?`
    : "Adivina la película del letrero y vota el duelo del día.";
  /* La racha va en una llama: encendida si ya has jugado hoy, apagada si todavía la puedes perder */
  const fire = st >= 2 ? `<span class="fire${done ? "" : " off"}" aria-hidden="true">${I.flame}${st}</span><span class="sr-only">, racha de ${st} días</span>` : "";
  /* En el ordenador la carta es un letrero con bombillas (se apagan cuando ya lo has hecho) y lleva el botón «Jugar el reto»; en el móvil, la fila de siempre */
  const go = done ? (r.vote == null ? "Votar el duelo" : "Ver el resultado") : (r && r.day === now.day && r.pos ? "Seguir el reto" : "Jugar el reto");
  return `<button class="reto-card${done ? " done" : ""}${rec ? " tarde" : ""}" data-act="go" data-to="reto"><span class="reto-in">${rec ? `<span class="recargo" aria-hidden="true">Recargo</span>` : ""}
    <span class="reto-ico" aria-hidden="true">${done ? (r.won ? rtMiNota(r) : "×") : TUBE.q}</span>
    <span class="reto-txt"><small>● Hoy · nº ${num}${fire}</small><b>${done ? (r.won ? "Hecho: " + ptsWord(rtMiNota(r)) : "Hecho por hoy") : "Reto del día"}</b><span>${esc(sub)}</span></span>
    <span class="chev">${I.chev}</span><span class="reto-go" aria-hidden="true">${go}${I.chev}</span>
  </span></button>`;
}
function retoDoneHTML(r){
  const f = BY_ID[r.film], total = rtTotal(f), v = retoView(r);
  const fails = r.tries.length;
  const lead = r.won
    ? `La has adivinado con ${r.shown} de ${total} letras encendidas${fails ? ` y ${fails} ${fails === 1 ? "fallo" : "fallos"}` : ", a la primera"}.`
    : (r.lives <= 0 ? "Se acabaron los intentos. Era esta:" : "Te has rendido. Era esta:");
  const dTotal = v.duel[0] + v.duel[1];
  const opt = i => {
    const d = BY_ID[r.duel[i]], voted = r.vote != null;
    const pct = dTotal ? Math.round(100 * v.duel[i] / dTotal) : 0;
    return `<button class="vote-btn${voted ? (r.vote === i ? " on" : " other") : ""}" data-act="rt-vote" data-c="${i}" ${voted ? "disabled" : ""}>
      <span class="vote-cover">${cardHTML(d, "", true)}</span>
      <span class="vote-txt"><b>${esc(d.t)}</b><span>${d.y} · ${esc(d.d)}</span>${voted ? `<em>${pct} %${r.vote === i ? " · tu voto" : ""}</em><span class="rt-pbar"><i style="width:${pct}%"></i></span>` : ""}</span>
    </button>`;
  };
  const played = Object.keys(retoHist()).length, streak = retoStreak();
  return `<section class="reto">
    <div class="reto-res">
      <p class="neon-hint">Reto nº ${r.num} · ${r.won ? "acertado" : "fin"}</p>
      <h2 class="cr-big">${r.won ? ptsWord(rtMiNota(r)) : "Esta vez no"}</h2>
      <div class="reto-meter" aria-hidden="true">${retoMeter(r.shown, total)}</div>
      <p class="cr-lead">${esc(lead)}</p>
      <p class="reto-pct">${esc(retoPctText(r, v))}</p>
    </div>
    ${retadoResHTML(r)}
    <div class="reto-film c3">
      ${caja3dHTML(f, [`Reto nº ${r.num}`, r.won ? "Acertada" : "Era esta"], "reto-cover")}
      <div><h3 class="reto-name">${esc(f.t)}</h3><p class="hint">${f.y} · ${esc(f.d)}</p>${fichaOf(f.id) ? `<button class="link" data-act="info" data-id="${f.id}" style="margin-top:8px">De qué va</button>` : ""}</div>
    </div>
    <div class="reto-streak">
      <div><b>${streak}</b><span>${streak === 1 ? "día seguido" : "días seguidos"}</span></div>
      <div><b>${retoBest()}</b><span>mejor racha</span></div>
      <div><b>${played}</b><span>${played === 1 ? "reto jugado" : "retos jugados"}</span></div>
    </div>
    ${retoProHTML()}
    <button class="btn gold" data-act="rt-retar">${esc(retarTxt())}</button>
    <button class="btn secondary" data-act="rt-share">Compartir mi resultado</button>
    ${shareBarHTML("reto", "O mándalo por")}
    <div class="panel reto-duel">
      <div class="panel-head"><h2>Duelo del día</h2>${r.vote != null && dTotal ? `<span class="hint">${dTotal} ${dTotal === 1 ? "voto" : "votos"}</span>` : ""}</div>
      <p class="hint" style="margin-bottom:12px">${r.vote == null ? "¿Con cuál te quedas? Toca una para votar y verás qué ha elegido el resto." : v.live ? "Así va la votación de hoy." : "Tu voto está guardado. Los porcentajes salen cuando haya conexión."}</p>
      <div class="vote-list">${opt(0)}<span class="vote-vs">VS</span>${opt(1)}</div>
    </div>
    <p class="hint" style="text-align:center">Nuevo reto en ${retoNextIn()}, a medianoche.</p>
    <button class="btn secondary" data-act="es-nueva">Esconderle una película a alguien</button>
    <div class="reto-ics"><a class="btn secondary" href="/reto.ics" data-uso="reto.recordar">${I.bell}Recuérdamelo cada día</a>
      <p class="hint">Pone en tu calendario un aviso diario a las 21:00. No guarda ningún dato ni pide permisos; se quita borrando el evento.</p></div>
    <div class="btn-row"><button class="btn secondary" data-act="home">Inicio</button><button class="btn primary" data-act="bt-quick">Jugar una batalla</button></div>
  </section>`;
}
const rtPide = (v, txt, n) => `<button class="btn secondary pide-${v}" data-act="rt-letter" data-v="${v}"${n ? "" : " disabled"}><span>${txt}</span><small>${n ? (n === 1 ? "queda 1" : "quedan " + n) : "no quedan"}</small></button>`;
// El letrero con sus botones: el del reto de hoy y el de la prórroga
function retoPlayHTML(r){
  const f = BY_ID[r.film], total = rtTotal(f), left = total - r.pos, vale = rtNota(r.pos, total), q = rtQuedan(r), rival = r.pro || r.esc ? null : retadoMejor(total);
  const hint = r.tries.length
    ? `<p class="reto-tries">No es ${r.tries.map(t => `<s>${esc(t)}</s>`).join(" · ")}</p>`
    : r.pos === 0 && rival
      ? retadoHTML(total)
      : r.pos === 0 && !r.pro && !r.esc && retoProrroga()
      ? retoProHTML()
      : r.pos === 0
      ? `<p class="reto-help">${r.esc ? `${r.n ? `<b>${esc(r.n)}</b> te ha escondido una película.` : "Te han escondido una película."} ${r.m ? "Resuélvela y verás el mensaje que lleva dentro. " : ""}Pide las letras que necesites. Tienes tres intentos.` : r.pro ? "Es el reto de ayer. Juégalo y tu racha sigue viva, aciertes o no." : "La misma película para todo el mundo. Pide vocales o consonantes hasta que la reconozcas: cuantas menos necesites, más puntos. Tienes tres intentos."}</p>`
      : `<p class="neon-hint">Vale ${vale} de 100${rival ? ` · ${esc(retadoN(rival))} hizo ${retadoPts(rival, total)}` : " si aciertas ahora"}</p>`;
  return `<section class="cr reto-play">
    <div class="reto-bar">
      <span class="score">Pista <b>${esc(decName(f.y))}</b></span>
      <span class="lives" role="img" aria-label="Te quedan ${r.lives} intentos">${[0,1,2].map(i => `<i class="${i < r.lives ? "on" : ""}">♥</i>`).join("")}</span>
      <span class="score on">Vale <b>${vale}</b></span>
    </div>
    ${retoBoard(f, rtOrd(r), S.rtAnim, r.esc ? "¿Cuál es?" : "Reto nº " + r.num)}
    ${hint}
    ${left <= 1 ? "" : `<div class="btn-row rt-pide">${rtPide("v", "Vocal", q.v)}${rtPide("c", q.num ? "Consonante o nº" : "Consonante", q.c)}</div>`}
    <button class="btn neonb" data-act="rt-guess">¡La sé!</button>
    <button class="link rt-rinde" data-act="rt-rinde">Me rindo</button>
  </section>`;
}
VIEWS.reto = {
  get fixed(){ const r = lsGet("mr.reto", null); return !(r && r.done && r.day === madridNow().day); },
  top(){
    const day = madridNow().day;
    let date = ""; try{ date = new Date(dayMs(day)).toLocaleDateString("es-ES", {weekday:"long", day:"numeric", month:"long", timeZone:"UTC"}); }catch(e){}
    return topBack("Reto del día", `Nº ${retoNum(day)}${date ? " · " + date : ""}`) + helpBtn("rt");
  },
  body(){
    const r = retoState();
    if(r) S.rtDay = r.day;
    if(!r) return `<section class="cr"><div class="cr-center"><p class="neon-hint">Montando el letrero…</p></div></section>`;
    if(r.done) return retoDoneHTML(r);
    return retoPlayHTML(r);
  },
  mount(){
    S.rtAnim = -1;
    const r = lsGet("mr.reto", null);
    if(r && r.done && r.day === madridNow().day){ retoFlush(); retoFetchStats(r.day); }
    if(r && r.done) caja3dMount($(".reto-film .c3d"), "r" + r.day);
  }
};
/* La prórroga: el reto de ayer, sin duelo ni compartir. Al terminar, la racha salvada y el paso al reto de hoy */
VIEWS.retop = {
  get fixed(){ const r = lsGet("mr.retop", null); return !(r && r.done); },
  top(){ const r = retoPro(); return topBack("Prórroga", r ? `El reto de ayer · nº ${r.num}` : "El reto de ayer") + helpBtn("rt"); },
  body(){
    const r = retoPro();
    if(!r) return RETO.loading ? `<section class="cr"><div class="cr-center"><p class="neon-hint">Montando el letrero…</p></div></section>`
      : `<section class="cr"><div class="cr-center"><p class="cr-lead">La prórroga era hasta medianoche.</p><button class="btn primary" data-act="go" data-to="reto">Jugar el reto de hoy</button></div></section>`;
    if(!r.done) return retoPlayHTML(r);
    const f = BY_ID[r.film], hoy = !!retoHist()[madridNow().day];
    return `<section class="reto">
      <div class="reto-res">
        <p class="neon-hint">Cinta devuelta · ${r.won ? ptsWord(rtMiNota(r)) : "sin puntos"}</p>
        <h2 class="cr-big">Racha salvada</h2>
        <p class="cr-lead">Llevas ${diasTxt(retoStreak())} seguidos. ${hoy ? "Mañana, más." : "Ahora, el reto de hoy."}</p>
      </div>
      <div class="reto-film c3">
        ${caja3dHTML(f, [`Reto nº ${r.num}`, r.won ? "Acertada" : "Era esta"], "reto-cover")}
        <div><h3 class="reto-name">${esc(f.t)}</h3><p class="hint">${f.y} · ${esc(f.d)}</p></div>
      </div>
      <button class="btn primary" data-act="go" data-to="reto">${hoy ? "Ver el reto de hoy" : "Jugar el reto de hoy"}</button>
      <p class="hint" style="text-align:center">Puedes pedir una prórroga por semana.</p>
    </section>`;
  },
  mount(){
    S.rtAnim = -1;
    const r = lsGet("mr.retop", null);
    if(r && r.done){ retoFlush(); caja3dMount($(".reto-film .c3d"), "p" + r.day); }
  }
};

/* ---------- Esconde una película (diciembre de 2026; idea aceptada por Diego el 29) ----------
   Eliges una película, escribes un mensaje si quieres y mandas un enlace: quien lo abre la resuelve en el letrero del Reto y,
   al terminar, lee el mensaje. Sin servidor, como «¿Sois compatibles?»: todo viaja en /?e=<código>. El código va revuelto para
   que ni el título ni el mensaje se lean en el enlace; no es un cifrado (quien se empeñe lo saca), y así se cuenta en /legal.
   Código (en base64 de direcciones): 3 letras al azar + revuelto(control + película en 4 letras + nombre + «\n» + mensaje).
   Lo que llega se guarda en mr.escondidas (las 10 últimas), para seguir una a medias o volver a leer el mensaje.
   No toca la racha, ni el ranking, ni manda resultados. */
const ES_MSG = 140, ES_MAX = 10;
// Texto que escribe otra persona y se ve en la web: sin controles, sin < > y sin direcciones web
const esTexto = s => [...String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, " ").replace(/(https?:\/\/|www\.)\S*/gi, "").replace(/ {2,}/g, " ").trim()].slice(0, ES_MSG).join("");
function esMezcla(sal, bytes){
  let h = hashN("escondida|" + sal) >>> 0;
  return bytes.map(b => { h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9E3779B9 >>> 0; return b ^ ((h >>> 13) & 255); });
}
function esCodigo(o){
  const datos = cpEnc(o.film) + cpNombre(o.n) + "\n" + esTexto(o.msg), b = [...new TextEncoder().encode(datos)];
  const bin = esMezcla(o.sal, [hashN(datos) & 255, ...b]);
  return o.sal + btoa(String.fromCharCode(...bin)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function esLee(code){
  const c = String(code || "");
  if(!/^[a-z0-9]{3}[A-Za-z0-9_-]{8,900}$/.test(c)) return null;
  try{
    const bin = atob(c.slice(3).replace(/-/g, "+").replace(/_/g, "/")), b = esMezcla(c.slice(0, 3), [...bin].map(x => x.charCodeAt(0)));
    const datos = new TextDecoder("utf-8", {fatal:true}).decode(new Uint8Array(b.slice(1)));
    if((hashN(datos) & 255) !== b[0] || !/^[a-z]{2}[0-9a-z]{2}/.test(datos)) return null;
    const film = cpDec(datos.slice(0, 4)), corte = datos.indexOf("\n");
    return film && corte >= 4 ? {film, n:cpNombre(datos.slice(4, corte)), m:esTexto(datos.slice(corte + 1))} : null;
  }catch(e){ return null; }
}
const esLink = () => location.origin + "/?e=" + esCodigo(S.es);
const esNueva = () => ({film:null, msg:"", n:savedName(), sal:Array.from(crypto.getRandomValues(new Uint8Array(3)), x => (x % 36).toString(36)).join("")});
const esLista = () => { const l = lsGet("mr.escondidas", []); return Array.isArray(l) ? l.filter(r => r && r.esc && typeof r.id === "string" && BY_ID[r.film] && Array.isArray(r.tries)) : []; };
const escCur = () => { const l = esLista(); return l.find(r => r.id === S.escId) || l[l.length - 1] || null; };
function escGuarda(r){ const l = esLista(), i = l.findIndex(x => x.id === r.id); if(i < 0) l.push(r); else l[i] = r; lsSet("mr.escondidas", l.slice(-ES_MAX)); }
// Un enlace que llega. Si ya lo habías abierto, sigue por donde iba
function escAbre(code, prueba){
  const d = esLee(code); if(!d) return false;
  const id = hashN(String(code)).toString(36);
  S.escId = id;
  if(!esLista().some(r => r.id === id)){
    escGuarda({esc:1, id, day:"e" + id, film:d.film, n:d.n, m:d.m, pos:0, ord:[], lives:3, tries:[], done:false, won:false, pts:0, shown:0});
    if(!prueba) cuenta("esconde.abre");   // «Ver cómo le llega» no cuenta
  }
  return true;
}
function esFilaHTML(){
  const r = esLista().filter(x => !x.done).pop();
  return `<button class="mrow e" data-act="${r ? "es-sigue" : "es-nueva"}"><span class="mrow-ico">${I.lupa}</span><span class="mrow-txt"><b>${r ? "Tienes una escondida" : "Esconde una película"}</b><span>${r ? `${r.n ? esc(r.n) + " espera" : "Esperan"} a que la encuentres` : "Que alguien la adivine y lea tu mensaje"}</span></span>${I.chev}</button>`;
}
function esPinta(q){
  const box = $("#es-res"); if(!box) return;
  const n = bNorm(q), l = n ? buscar(q).pelis.slice(0, 6) : [];
  box.innerHTML = l.map(f => `<button class="busca-fila" data-act="es-elige" data-id="${f.id}"><span class="busca-cov">${sleeveSVG(f)}</span><span class="busca-t"><b>${esc(f.t)}</b><span>${f.y} · ${esc(f.d)}</span></span>${I.chev}</button>`).join("")
    || (n.length >= 3 ? `<p class="hint">Esa no la tenemos en el juego. Prueba con otra.</p>` : "");
}
VIEWS.esconde = {
  top: () => topBack("Esconde una película", "Para alguien que tú conoces"),
  body(){
    const e = S.es || (S.es = esNueva()), f = e.film && BY_ID[e.film];
    if(!f) return `<section class="es">
      <p class="cr-lead">Elige una película. Le llegará un enlace con el letrero vacío y tendrá que adivinar cuál es.</p>
      <label class="field-label" for="es-q">¿Cuál escondes?</label>
      <input class="busca-in" id="es-q" type="search" placeholder="Título, director o año" autocomplete="off" enterkeyhint="search">
      <div id="es-res" class="busca-res" aria-live="polite"></div>
      <button class="btn secondary" data-act="es-azar">Elige tú una por mí</button>
    </section>`;
    return `<section class="es">
      <div class="busca-fila es-peli"><span class="busca-cov">${sleeveSVG(f)}</span><span class="busca-t"><b>${esc(f.t)}</b><span>${f.y} · ${esc(f.d)}</span></span><button class="link" data-act="es-cambia">Cambiar</button></div>
      <div><label class="field-label" for="es-msg">Un mensaje para cuando termine</label>
        <textarea id="es-msg" class="es-msg" maxlength="${ES_MSG}" rows="3" placeholder="Esta la vimos juntos, ¿te acuerdas?">${esc(e.msg)}</textarea></div>
      <div><label class="field-label" for="es-n">Tu nombre</label>
        <input id="es-n" class="big-input name" maxlength="18" value="${esc(e.n)}" placeholder="Opcional" autocomplete="off" enterkeyhint="done"></div>
      <button class="btn gold" data-act="es-manda">Mandar el enlace</button>
      <div id="es-share">${shareBarHTML("esconde", "O directamente por aquí")}</div>
      <button class="link" data-act="es-prueba">Ver cómo le llega</button>
    </section>`;
  }
};
function escResData(r){
  const total = rtTotal(BY_ID[r.film]);
  return {text:r.won ? `He encontrado tu película escondida con ${r.shown} de ${total} letras: ${rtMiNota(r)} puntos de 100. Ahora te escondo yo una.` : "Tu película escondida me ha ganado. Ahora te escondo yo una.", url:location.origin + "/?esconde"};
}
VIEWS.escondida = {
  get fixed(){ const r = escCur(); return !!r && !r.done; },
  top(){ const r = escCur(); return topBack("Película escondida", r && r.n ? "De " + r.n : "Alguien la ha elegido para ti") + helpBtn("es"); },
  body(){
    const r = escCur();
    if(!r) return `<section class="cr"><div class="cr-center"><p class="cr-lead">No tienes ninguna película escondida.</p><button class="btn primary" data-act="es-nueva">Esconder una</button></div></section>`;
    if(!r.done) return retoPlayHTML(r);
    const f = BY_ID[r.film], total = rtTotal(f);
    return `<section class="reto">
      <div class="reto-res">
        <p class="neon-hint">Película escondida</p>
        <h2 class="cr-big">${r.won ? "¡Encontrada!" : "Esta vez no"}</h2>
        <p class="cr-lead">${r.won ? `Con ${r.shown} de ${total} letras: ${rtMiNota(r)} puntos de 100.` : r.lives <= 0 ? "Se acabaron los intentos. Era esta:" : "Te has rendido. Era esta:"}</p>
      </div>
      ${r.m ? `<figure class="es-nota"><blockquote>${esc(r.m)}</blockquote>${r.n ? `<figcaption>${esc(r.n)}</figcaption>` : ""}</figure>` : ""}
      <div class="reto-film c3">
        ${caja3dHTML(f, ["Escondida", r.won ? "Encontrada" : "Era esta"], "reto-cover")}
        <div><h3 class="reto-name">${esc(f.t)}</h3><p class="hint">${f.y} · ${esc(f.d)}</p></div>
      </div>
      <button class="btn gold" data-act="es-nueva">${r.n ? `Esconderle una a ${esc(r.n)}` : "Esconder yo una"}</button>
      <button class="btn secondary" data-act="es-cuenta">Contarle cómo me ha ido</button>
      <button class="btn secondary" data-act="go" data-to="reto">Jugar el reto de hoy</button>
    </section>`;
  },
  mount(){ S.rtAnim = -1; const r = escCur(); if(r && r.done) caja3dMount($(".reto-film .c3d"), "e" + r.id); }
};
const ESA = {
  "es-nueva"(){ S.es = esNueva(); go("esconde"); },
  "es-sigue"(){ const r = esLista().filter(x => !x.done).pop(); if(!r) return render(); S.escId = r.id; go("escondida"); },
  "es-elige"(el){ if(!BY_ID[el.dataset.id] || !S.es) return; S.es.film = el.dataset.id; sfx("pick"); render(); },
  "es-azar"(){ S.es.film = shuffle(deckIds("all").filter(isCore))[0]; sfx("pick"); render(); },
  "es-cambia"(){ S.es.film = null; render(); const i = $("#es-q"); if(i) i.focus(); },
  "es-manda"(){ if(!S.es || !S.es.film) return; const d = shareData("esconde"); cuenta("esconde.manda"); shareOut(d.text, d.url); },
  "es-prueba"(){ if(S.es && S.es.film && escAbre(esCodigo(S.es), true)) go("escondida"); },
  "es-cuenta"(){ const r = escCur(); if(!r || !r.done) return; const d = escResData(r); shareOut(d.text, d.url); }
};

/* ---------- Reglas ---------- */
VIEWS.reglas = {
  top: () => topBack("Cómo se juega", "movieRetos"),
  body(){
    return `<section class="rules">
      <div><h2>Batalla</h2></div>
      <ol>
        <li>Elegid mazo y cuántas películas entran. Se sacan al azar.</li>
        <li>Salen dos cartas. Votad a mano alzada y tocad la que gane: <strong>pasa a la zona Óscar</strong>. La otra va a la basura.</li>
        <li>Al acabar cada ronda se vuelve a barajar, como con las cartas de papel, hasta que solo queda <strong>una ganadora</strong>.</li>
        <li><strong>Empate:</strong> decide el votante más veterano, gana la que tenga más Óscar o se lanza una moneda. Acordadlo antes de empezar.</li>
        <li><strong>Votar cada uno con su móvil (opcional):</strong> al preparar la batalla, elige «Cada uno con su móvil». Sale un código y un QR, y cada uno vota desde su teléfono. <button class="link" data-act="sala-help">Ver cómo funciona</button></li>
        <li><strong>Entradas de cine (opcional):</strong> el móvil reparte entradas en secreto. Nadie sabe la suya hasta el final, así que nadie puede votar por interés.</li>
      </ol>
      <div><h2>Con varios móviles</h2></div>
      ${salaHelpHTML()}
      <h3>La clasificación</h3>
      <p>Cada duelo cuenta, aunque la batalla se quede a medias. Hay tres tablas: <strong>las mejores</strong> (por duelos ganados y contra quién; con pocos duelos una película apenas se mueve), <strong>campeonas</strong> (batallas ganadas) y <strong>más votadas</strong> (duelos ganados).</p>
      <div><h2>Cartelera</h2></div>
      <ol>
        <li>Pulsad «Encender el cartel»: las letras del título de una película se encienden solas, una a una y en desorden. Desde el principio se ve cuántas palabras y letras tiene.</li>
        <li>Quien lo sepa, lo grita. Se pulsa «¡La tengo!», lo dice en voz alta y se comprueba. Con varios móviles, cada uno lo puede escribir en el suyo.</li>
        <li>Si acierta, gana tantos puntos como letras quedaban apagadas. Si falla, la ronda se queda sin puntos.</li>
      </ol>
      <div><h2>Reto del día</h2></div>
      <ol>
        <li>Cada día hay una película escondida en un letrero de cine: ves cuántas palabras tiene y cuántas letras hay en cada una, como en el ahorcado. Es la misma para todo el mundo y cambia a medianoche.</li>
        <li>Pide letras de una en una: tú eliges si vocal o consonante, y todas cuestan lo mismo. El sitio donde caen es igual para todo el mundo. Cuando la reconozcas, pulsa «¡La sé!» y escribe el título. Da igual si te comes una tilde o una letra.</li>
        <li>Empieza valiendo 100 puntos y baja con cada letra que pides, tenga el título las que tenga. Tienes tres intentos: cada fallo gasta uno.</li>
        <li>Después, vota el duelo del día y mira qué ha elegido el resto. Comparte tu resultado sin destripar la película.</li>
        <li><strong>Esconde una película:</strong> elige una para alguien y mándale el enlace. La resuelve en el letrero y, al terminar, lee tu mensaje.</li>
        <li><strong>Retar a un amigo:</strong> al terminar, manda tu marca. Quien la reciba juega el mismo reto y ve quién ha ganado: más puntos o, si empatáis, menos fallos.</li>
        <li><strong>Prórroga:</strong> si un día se te pasa y llevabas dos o más seguidos, al día siguiente puedes jugar el reto de ayer y salvar la racha. Una vez por semana.</li>
      </ol>
      <div><h2>Tu videoclub</h2></div>
      <ol>
        <li><strong>¿Cuántas has visto?</strong> Las películas salen de una en una, en tandas de 20. Dices si la has visto, si la quieres ver o no. Te queda tu cifra, tu carné de socio y tus listas de vistas y pendientes.</li>
        <li><strong>¿Sois compatibles?</strong> Eliges entre 16 parejas de películas y mandas el enlace. La otra persona vota las mismas, sin ver tus respuestas, y sale en cuánto coincidís y la película que os separa.</li>
        <li><strong>¿Qué vemos esta noche?</strong> Una batalla corta con ocho películas: primero tus pendientes y después otras que no has visto. La que quede en pie es la de hoy, con un enlace para mirar dónde verla.</li>
      </ol>
      <div><h2>Creativo</h2></div>
      <ol>
        <li>En tu turno robas carta sin que nadie la vea y el dado se tira solo. Si no conoces la película, «No la conozco» te da otra (dos veces por turno).</li>
        <li>Haz que los demás adivinen la película como diga el dado, antes de que se acabe el tiempo.</li>
        <li>Suma un punto quien la adivina y, con tres jugadores o más, también quien la representa. Gana quien llega antes a los puntos acordados.</li>
      </ol>
      <div class="die-faces">${FACES.map(f => `<div>${f.ico}<span><b>${esc(f.n)}</b><span>${esc(f.r)}</span></span></div>`).join("")}</div>
      <h3>La carta</h3>
      <p>Antes de jugar eliges el mazo: <strong>Normal</strong>, con las películas de siempre, o <strong>Infantil</strong>, con películas para jugar con niños. El torneo siempre es de 8, 16, 32 o más películas sacadas al azar, así que las rondas salen siempre exactas.</p>
      <p>Cada película es una cinta VHS con su número, la década, el año, la dirección y los Óscar que ganó. Los colores del cartel desenfocado y de las rayas salen del cartel de la película. El anillo de la pegatina Nº tiene el color de su colección (azul, amarilla, verde y rosa son las de la baraja original; naranja, la Infantil; lila, la de Estrenos 2020–2026).</p>
      <p>Algunas cintas llevan la estrella <strong>«Recomendada por el videoclub»</strong>: son las imprescindibles de la casa, con una nota en su ficha. Mientras se vota no sale, para que cada uno elija la suya.</p>
      <button class="btn primary" data-act="go" data-to="btsetup" style="margin-top:6px">Jugar una batalla</button>
    </section>`;
  }
};

/* ================= Sala: votar cada uno con su móvil ================= */
const SALA = { ws:null, code:null, role:null, key:null, pid:null, name:"", state:null, retry:0, err:null, timer:null, priv:null };
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ";
function newCode(){ let c = ""; for(let i = 0; i < 4; i++) c += CODE_LETTERS[rnd(CODE_LETTERS.length)]; return c; }
function newPid(){ const a = "abcdefghijklmnopqrstuvwxyz0123456789"; let k = ""; for(let i = 0; i < 16; i++) k += a[rnd(a.length)]; return k; }
function hostName(){ return (lsGet("mr.name", "") || "").trim().slice(0, 18) || "Anfitrión"; }
/* Código de la sala siempre visible en la barra de arriba del anfitrión (toca para ver el QR) */
const salaChip = on => on && SALA.role === "host" && SALA.code ? `<button class="top-code" data-act="sala-code" aria-label="Código de la sala ${esc(SALA.code)}. Toca para ver el QR"><small>SALA</small>${esc(SALA.code)}</button>` : "";
function salaLink(code){ return location.origin + "/?sala=" + code; }
function salaOpen(){ return !!(SALA.code && SALA.ws && SALA.ws.readyState === 1); }
function salaSend(m){ if(salaOpen()) try{ SALA.ws.send(JSON.stringify(m)); }catch(e){} }
function salaConnect(){
  if(!SALA.code) return;
  clearTimeout(SALA.timer);
  let ws;
  try{ ws = new WebSocket((location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/api/sala/" + SALA.code + "/ws"); }
  catch(e){ SALA.timer = setTimeout(salaConnect, 3000); return; }
  SALA.ws = ws;
  ws.onopen = () => {
    SALA.retry = 0; SALA.err = null; SALA.last = Date.now();
    ws.send(JSON.stringify(SALA.role === "host" ? {t:"hello", role:"host", key:SALA.key, name:hostName()} : {t:"hello", role:"player", pid:SALA.pid, name:SALA.name}));
    salaRefresh();
    vigilarEstados("sala");
  };
  ws.onmessage = e => {
    SALA.last = Date.now();
    let m; try{ m = JSON.parse(e.data); }catch(x){ return; }
    if(m.t === "state"){ salaNewState(m); salaOnState(); vigilarEstados("sala"); }
    else if(m.t === "stroke" || m.t === "strokes") salaStrokes(m);
    else if(m.t === "hand"){ crHand(m); }
    else if(m.t === "guess"){ if(S.ne && S.ne.sala && S.view === "ne") neGuess(m); else crGuess(m); }
    else if(m.t === "act") crAct(m);
    else if(m.t === "priv"){ SALA.priv = m.m || null; salaRefresh(); }
    else if(m.t === "gres"){ SALA.gmsg = m.r === "casi" ? "Casi: escribe el título completo." : m.r === "espera" ? "Alguien ha dicho «¡La tengo!». Espera a ver si acierta." : `No es «${m.g}». Prueba otra.`; const el = $("#guess-msg"); if(el){ el.textContent = SALA.gmsg; el.className = "guess-msg no"; } vibrate(30); }
    else if(m.t === "error" && m.e === "cogido"){ toast("Ese nombre ya lo tiene otro móvil. Elige el tuyo."); }
    else if(m.t === "error"){
      if(m.e === "ocupada" && SALA.role === "host"){ SALA.code = newCode(); [S.game, S.cr, S.ne, S.pjg, S.mbc].forEach(x => { if(x && x.sala) x.sala.code = SALA.code; }); return; }
      SALA.err = m.e; salaRefresh();
    }
    vigilarEstados("sala");
  };
  ws.onclose = () => {
    if(SALA.ws !== ws) return;
    SALA.ws = null;
    if(!SALA.code) return;
    if(SALA.err && (SALA.role === "player" || SALA.err === "cupo") && JOIN_ERR[SALA.err]){ salaRefresh(); return; }
    SALA.timer = setTimeout(salaConnect, Math.min(8000, 400 * Math.pow(2, SALA.retry++)));
    salaRefresh();
    vigilarEstados("sala");
  };
}
function salaStart(role, code, extra){
  // Cada sala cuenta una vez por visita (volver a conectar no es crear otra)
  if(code && !USO.salas.has(role + code)){ USO.salas.add(role + code); cuenta(role === "host" ? "sala.crea" : "sala.entra"); }
  salaStop();
  Object.assign(SALA, {role, code, state:null, err:null, retry:0, autoWho:false}, extra || {});
  salaConnect();
}
/* Apagar la sala desde el interruptor de una preparación. La sala es una sola para todos los juegos: si cada preparación
   guardaba su propio «room», al apagarla en una las demás seguían encendidas sin código (y Creativo empezaba con un
   solo jugador). Así se apaga en todas a la vez. */
function salaApagar(){
  if(SALA.role === "host") salaStop();
  for(const su of [S.setup, S.crSetup, S.neSetup, S.pjSetup, S.mbcSetup]) if(su) su.room = false;
  for(const su of [S.crSetup, S.neSetup]) while(su.players.length < 2) su.players.push("");
  lsSet("mr.crsetup", S.crSetup); lsSet("mr.nesetup", S.neSetup);
}
function salaStop(){
  clearTimeout(SALA.timer);
  const ws = SALA.ws; SALA.ws = null; SALA.code = null; SALA.state = null;
  if(ws) try{ ws.close(); }catch(e){}
}
/* Ping cada 25 s; el servidor contesta «pong». Si en 60 s no ha llegado nada, la conexión está muerta aunque parezca abierta
   (pasa al volver del bloqueo o al cambiar de wifi a datos): se cierra y se vuelve a conectar sola. */
function salaStale(ms){ const ws = SALA.ws; if(ws && ws.readyState === 1 && Date.now() - (SALA.last || 0) > ms){ try{ ws.close(); }catch(e){} return true; } return false; }
setInterval(() => { if(!salaStale(60000)) salaSend({t:"ping"}); }, 25000);
document.addEventListener("visibilitychange", () => {
  if(document.visibilityState !== "visible" || !SALA.code) return;
  if(!SALA.ws) salaConnect(); else if(!salaStale(40000)) salaSend({t:"ping"});
});

/* Qué hacer cuando cambia la sala */
let salaRT = null;
function salaRefresh(){ clearTimeout(salaRT); salaRT = setTimeout(() => { if(S.view === "sala") appTheme(); salaApply(); }, 30); }
function salaApply(){
  if(SALA.role === "player"){
    if(S.view === "join"){ render(true); return; }
    if(S.view !== "sala") return;
    // En Creativo no se vuelve a dibujar la pantalla entera si no cambia el turno (así no se borra lo que estás escribiendo)
    const base = salaKey(SALA.state), key = base ? base + (salaOpen() ? "" : "|sin conexión") : "";
    if(key && key === SALA.renderKey && $("#sala-scores")){ $("#sala-scores").innerHTML = salaScoresHTML(SALA.state); salaNeUpdate(); salaHandUpdate(); return; }
    render(true); return;
  }
  // Pantalla principal
  if(S.view === "pjsetup" || S.view === "mbcsetup"){
    const box = $("#sala-panel"); if(!box) return;
    if(document.activeElement && document.activeElement.id === "sala-name"){ const l = $("#sala-list"); if(l) l.innerHTML = salaListHTML(); }
    else box.outerHTML = salaPanelHTML(true);
    return;
  }
  if(S.view === "pjduel"){ pjSalaApply(); return; }
  if(S.view === "mbc"){ mbcSalaApply(); return; }
  if(S.view === "btsetup"){
    const box = $("#sala-panel"); if(!box) return;
    if(document.activeElement && document.activeElement.id === "sala-name"){ const l = $("#sala-list"); if(l) l.innerHTML = salaListHTML(); }
    else box.outerHTML = salaPanelHTML();
    return;
  }
  if(S.view === "crsetup" || S.view === "nesetup"){
    const su = S.view === "crsetup" ? S.crSetup : S.neSetup, box = $("#sala-panel");
    if(box){
      if(document.activeElement && document.activeElement.id === "sala-name"){ const l = $("#sala-list"); if(l) l.innerHTML = salaListHTML(); }
      else box.outerHTML = salaPanelHTML(!!su.room);
    }
    crSendSetup(su); return;
  }
  if(S.view === "ne" && S.ne && S.ne.sala){
    // Si la sala se ha reconectado o va por detrás, se le vuelve a mandar la ronda
    const st = SALA.state, pub = nePublic(S.ne);
    if(st && (!st.cr || st.cr.id !== pub.id || st.cr.phase !== pub.phase || st.cr.sign !== pub.sign || String(st.cr.scores) !== String(pub.scores))) neSendState();
  }
  if(S.view === "cr" && S.cr && S.cr.sala){
    // Si la sala se ha reconectado o va por detrás, se le vuelve a mandar el turno
    const st = SALA.state, pub = crPublic(S.cr);
    if(st && (!st.cr || st.cr.id !== pub.id || st.cr.phase !== pub.phase || String(st.cr.scores) !== String(pub.scores) || !!st.cr.remote !== pub.remote)) crSendState();
    crSendPriv();
    if(S.cr.rAt !== pub.remote){ S.cr.rAt = pub.remote; render(true); }
  }
  if(S.view === "duel"){
    const side = $("#stage-side");
    if(side && S.game){ side.outerHTML = duelSideHTML(S.game); }
    else { const bar = $("#votebar"); if(bar) bar.outerHTML = voteBarHTML(); }
    const g = S.game, st = SALA.state;
    if(g && g.sala && st && (!st.duel || st.duel.id !== duelKey(g)) && !$(".overlay") && !S.busy && !g.champion) salaSendDuel();
    const stm = SALA.state, gm = S.game, mine = stm && stm.open && stm.duel && gm && stm.duel.id === duelKey(gm) && stm.you ? stm.you.vote : null;
    document.querySelectorAll(".pick").forEach((el, i) => el.classList.toggle("mine", mine === i));
  }
}
function salaOnState(){
  salaRefresh();
  if(SALA.role === "host" && S.view === "pjduel") pjOnState();
  if(SALA.role !== "host" || S.view !== "duel" || !S.game || S.busy) return;
  const st = SALA.state, g = S.game;
  if(!st || !st.result || st.result.final || !st.duel || st.duel.id !== duelKey(g)) return;
  const [a, b] = curPair(g);
  if(st.duel.a !== a || st.duel.b !== b) return;
  if(S.resShown === st.duel.id) return; // el resultado de cada duelo se enseña una sola vez
  S.resShown = st.duel.id;
  openResult(st.result, a, b);
}
/* Quién ha votado qué: se enseña unos segundos para poder comentarlo */
let resT = null;
function resultRows(res, a, b){
  const g = S.game, names = res.names || [[], []], hand = g && g.sala && g.sala.mixed && g.hand ? g.hand : [0, 0];
  const row = (i, f) => `<div class="res-row ${res.w === f.id ? "win" : ""}"><b>${esc(f.t)}<em>${res.votes[i]} ${res.votes[i] === 1 ? "voto" : "votos"}</em></b><span>${names[i].length ? names[i].map(esc).join(", ") + (hand[i] ? ` · ${hand[i]} a mano` : "") : hand[i] ? `${hand[i]} a mano` : "Nadie"}</span></div>`;
  const missed = res.missed && res.missed.length ? `<p class="hint">Sin votar a tiempo: ${res.missed.map(esc).join(", ")}</p>` : "";
  return row(0, BY_ID[a]) + row(1, BY_ID[b]) + missed;
}
function openResult(res, a, b){
  const [v0, v1] = res.votes;
  if(!res.w){ openTie(`<h2>${v0 + v1 ? `Empate a ${v0}` : "Nadie ha votado a tiempo"}</h2>${v0 + v1 ? resultRows(res, a, b) : (res.missed && res.missed.length ? `<p class="hint">Sin votar: ${res.missed.map(esc).join(", ")}</p>` : "")}`, !(v0 + v1)); return; }
  const side = res.w === a ? 0 : 1;
  sfx("point");
  openSheet(`<h2>Gana ${esc(BY_ID[res.w].t)}</h2><p class="lead">${Math.max(v0, v1)} a ${Math.min(v0, v1)}. Así ha votado cada uno:</p>
    ${resultRows(res, a, b)}
    <div class="btn-row" style="margin-top:12px"><button class="btn secondary" data-act="res-wait">Esperad, que hay debate</button><button class="btn primary" data-act="res-next" data-side="${side}" id="res-next">Siguiente duelo</button></div>`);
  let n = 8;
  const tick = () => { const btn = $("#res-next"); if(!btn){ clearInterval(resT); return; } if(n <= 0){ clearInterval(resT); A["res-next"](btn); return; } btn.textContent = `Siguiente duelo · ${n}`; n--; };
  clearInterval(resT); tick(); resT = setInterval(tick, 1000);
}
/* La clave del duelo en la sala. «g.vn» sube con cada «Deshacer» y nunca baja: el duelo que se vuelve a jugar es otro para el
   servidor (si no, lo ignoraba por repetido) y su resultado se enseña (S.resShown ya tenía esa clave) */
function duelKey(g){ return g ? g.id + ":" + g.duels.length + (g.vtry ? "." + g.vtry : "") + (g.vn ? "~" + g.vn : "") : ""; }
function salaSendDuel(){
  const g = S.game; if(!g || !g.sala || SALA.role !== "host" || g.champion) return;
  const [a, b] = curPair(g);
  salaSend({t:"duel", id:duelKey(g), a, b, label:roundName(g.round.length), idx:g.idx+1, total:g.round.length/2, mixed:!!g.sala.mixed, secs:0});
}

/* Panel de la sala en la preparación de la batalla */
function qrSVG(text){
  try{ if(typeof qrcode !== "function") return ""; const q = qrcode(0, "M"); q.addData(text); q.make(); return q.createSvgTag({cellSize:5, margin:2, scalable:true}); }catch(e){ return ""; }
}
let qrLoading = false;
function ensureQR(){
  if(typeof qrcode === "function" || qrLoading) return;
  qrLoading = true;
  const sc = document.createElement("script"); sc.src = "/vendor/qrcode.js"; sc.onload = () => salaRefresh(); document.head.appendChild(sc);
}
function salaListHTML(){
  const players = SALA.state ? SALA.state.players : [];
  const n = players.length;
  const miss = S.view === "crsetup" && S.crSetup.room ? crMissing(S.crSetup) : [];
  const hostIn = S.view === "crsetup" && S.crSetup.room ? `<p class="hint" style="margin-top:8px">Tú (<b>${esc(hostName())}</b>) juegas también, en este móvil.</p>` : "";
  const missHTML = hostIn + (miss.length ? `<p class="hint" style="margin-top:8px">Falta por elegir su nombre: <b>${miss.map(esc).join(", ")}</b>. Cada uno juega su turno en su móvil.</p>` : S.view === "crsetup" && S.crSetup.room ? `<p class="hint" style="margin-top:8px">✓ Todos dentro. Cada uno jugará su turno en su móvil.</p>` : "");
  return missHTML + `<span class="field-label">${n ? `Dentro: ${n}` : "Solo estás tú"}</span>
    <div class="sala-players">${players.map(p => `<span class="chip-name ${p.host ? "on" : ""}">${esc(p.name)}${p.host ? " (tú)" : ""}</span>`).join("") || `<span class="hint">${salaOpen() ? "" : "Conectando la sala…"}</span>`}</div>`;
}
function salaPanelHTML(on){
  if(!(on === undefined ? S.setup.room : on) || SALA.role !== "host" || !SALA.code) return `<div id="sala-panel"></div>`;
  ensureQR();
  const link = salaLink(SALA.code);
  if(SALA.err === "cupo") return `<div id="sala-panel" class="sala-panel"><p class="hint">${esc(JOIN_ERR.cupo)}</p></div>`;
  return `<div id="sala-panel" class="sala-panel">${!salaOpen() && SALA.retry >= 2 ? netNoteHTML("No llegamos al servidor de la sala. Seguimos intentándolo.") : ""}
    <div><span class="field-label">Tu nombre</span><input id="sala-name" class="big-input name" maxlength="18" autocomplete="off" placeholder="Anfitrión" value="${esc(lsGet("mr.name", "") || "")}"><p class="hint" style="margin-top:6px">Tú también votas, como uno más. Los demás escriben el suyo al entrar.</p></div>
    <div class="sala-code-row">
      <div class="sala-qr">${qrSVG(link)}</div>
      <div><span class="field-label">Código de la sala</span><div class="sala-code">${SALA.code}</div>
        <p class="hint">Que los demás escaneen el QR con la cámara. O que abran <b>movieretos.com</b>, toquen «Unirme a una sala» y escriban el código.</p></div>
    </div>
    <div class="btn-row"><button class="btn secondary" data-act="sala-share">Mandar el enlace</button><button class="btn secondary" data-act="sala-new">Otro código</button></div>
    <div id="sala-list">${salaListHTML()}</div>
  </div>`;
}
/* Barra de votos en la pantalla principal */
function voteBarHTML(){
  const g = S.game;
  if(!g || !g.sala) return `<div id="votebar"></div>`;
  const st = SALA.state;
  if(SALA.err === "cupo") return `<div id="votebar" class="votebar"><span class="hint">${esc(JOIN_ERR.cupo)}</span></div>`;
  if(!salaOpen() || !st) return `<div id="votebar" class="votebar"><span class="hint">Reconectando la sala ${esc(SALA.code || "")}…</span>${SALA.retry >= 2 ? ` <button class="link" data-act="net-why">¿Por qué?</button>` : ""}</div>`;
  const players = st.players || [];
  const live = st.duel && st.duel.id === duelKey(g);
  const mixed = !!g.sala.mixed;
  if(g.handKey !== duelKey(g)){ g.handKey = duelKey(g); g.hand = [0, 0]; }
  const [a, b] = curPair(g);
  const short = id => { const t = BY_ID[id].t; return t.length > 16 ? t.slice(0, 15) + "…" : t; };
  const handRow = mixed && live && st.open ? `<div class="hand-row">${[a, b].map((id, i) => `<div class="hand"><span class="hand-t">${esc(short(id))}</span><span class="hand-ctl"><button class="hand-btn" data-act="hand" data-s="${i}" data-d="-1" aria-label="Quitar un voto a mano">−</button><b>${g.hand[i]}</b><button class="hand-btn" data-act="hand" data-s="${i}" data-d="1" aria-label="Sumar un voto a mano">+</button></span></div>`).join("")}</div>` : "";
  const handTotal = g.hand[0] + g.hand[1];
  const voted = players.filter(p => p.voted).length;
  const count = !live ? "Mandando el duelo…" : mixed ? `Móviles: ${voted} de ${players.length} · A mano: ${handTotal}` : `Han votado ${voted} de ${players.length}`;
  const row = p => {
    const state = !live ? "" : p.voted ? "✓" : "…";
    const kick = !p.host && !p.on ? `<button class="chip-x" data-act="sala-kick" data-pid="${esc(p.pid)}" aria-label="Sacar a ${esc(p.name)} de la sala">×</button>` : "";
    return `<span class="chip-name ${live && p.voted ? "on" : ""} ${p.on ? "" : "off"}">${state ? state + " " : ""}${esc(p.name)}${p.on ? "" : " · sin conexión"}${kick}</span>`;
  };
  const waiting = live && st.open && !mixed && players.length && voted < players.length ? `<p class="hint">Hasta que voten todos no pasa al siguiente. Si alguien se ha ido, sácalo con la ×.</p>` : "";
  return `<div id="votebar" class="votebar">
    <div class="vb-top"><span class="vb-count">${count}</span><span class="vb-timer" id="vb-timer"></span></div>
    ${handRow}
    <div class="sala-players">${players.map(row).join("")}</div>
    ${waiting}
    ${live && st.open && (voted + handTotal > 0) ? `<button class="btn ${mixed ? "primary" : "secondary"}" data-act="sala-close" style="height:44px">${mixed ? "Cerrar votación" : "Cerrar votación ya"}</button>` : ""}
  </div>`;
}

/* ---------- Ayuda: jugar con varios móviles ---------- */
const SALA_STEPS = [
  ["Una persona crea la sala", "En su móvil prepara una <b>Batalla</b>, una <b>Cartelera</b> o un <b>Creativo</b> y activa «Votar cada uno con su móvil», «Ver el título en el móvil de cada uno» o «Jugar con el móvil de cada uno». Le sale un código de 4 letras y un QR, que puede volver a ver durante la partida."],
  ["Los demás entran", "Escanean el QR con la cámara del móvil. O abren <b>movieretos.com</b>, tocan «Jugar con varios móviles» → «Unirme a una sala» y escriben el código y su nombre. Se puede entrar con la partida empezada."],
  ["A jugar", "En <b>Batalla</b>, cada duelo aparece en todos los móviles y cada uno vota el suyo. En <b>Cartelera</b>, las letras del título se encienden en todos los móviles y gana quien lo escribe primero. En <b>Creativo</b>, quien representa ve su carta, el dado y su pizarra en su propio móvil, sin pasarlo, y los demás ven el dibujo en directo. Quien lo sabe pulsa ✋, dice la respuesta en alto y quien representa la valida; si falla, ya no juega ese turno."]
];
function salaHelpHTML(){
  return `<ol class="howto">${SALA_STEPS.map(([t, d], i) => `<li><span class="howto-n">${i+1}</span><span><b>${t}</b><span>${d}</span></span></li>`).join("")}</ol>
    <p class="hint">Hace falta internet en todos los móviles. Quien no tenga móvil juega igual: en Batalla se suman sus votos a mano y en Creativo se le da el punto con «¡Adivinada!».</p>`;
}
function openSalaHelp(){
  openSheet(`<h2>Jugar con varios móviles</h2><p class="lead">Una pantalla principal y el móvil de cada uno. En tres pasos:</p>
    ${salaHelpHTML()}
    <div class="btn-row" style="margin-top:14px"><button class="btn secondary" data-act="close-layer">Entendido</button><button class="btn primary" data-act="sala-help-join">Unirme a una sala</button></div>`);
}

/* ---------- Jugador: Creativo en la sala (ver el dibujo y responder) ---------- */
function salaNewState(m){
  const old = SALA.state;
  SALA.state = m;
  SALA.dlEnd = m.open && m.dl ? Date.now() + m.dl : 0;
  if(m.mode === "cr" && m.cr){
    if(!old || !old.cr || old.cr.id !== m.cr.id || old.cr.phase !== m.cr.phase){ SALA.gmsg = ""; SALA.crEnd = m.cr.left ? Date.now() + m.cr.left : 0; SALA.crFrozen = null; }
    if(m.cr.paused && m.cr.left) SALA.crFrozen = m.cr.left;
    else if(SALA.crFrozen != null){ SALA.crFrozen = null; SALA.crEnd = m.cr.left ? Date.now() + m.cr.left : 0; }
  }
}
function salaKey(st){
  if(!st || st.mode !== "cr" || !st.cr) return "";
  const c = st.cr, ri = st.you ? st.you.ri : null;
  return [st.host, c.id, c.phase, ri, c.draw, c.neon, c.face, c.kind, c.remote, c.local, c.vowel, c.star, c.remote && ri === c.turn ? JSON.stringify(SALA.priv) : "", (st.roster || []).join(","), c.res ? c.res.title + c.res.w : ""].join("|");
}
function salaScoresHTML(st){
  const roster = st.roster || [], sc = (st.cr && st.cr.scores) || [], ri = st.you ? st.you.ri : null;
  return roster.map((n,i) => `<span class="score ${st.cr && i === st.cr.turn ? "on" : ""}${st.cr && (st.cr.out || []).includes(i) ? " out" : ""}">${esc(n)}${i === ri ? " (tú)" : ""} <b>${sc[i] || 0}</b></span>`).join("");
}
function salaStrokes(m){
  if(SALA.strokeId !== m.id){ SALA.strokeId = m.id; SALA.strokeLog = []; }
  if(m.t === "strokes") SALA.strokeLog = (m.ev || []).slice(); else SALA.strokeLog.push(...(m.ev || []));
  const b = SALA.board;
  if(b && b.cv.isConnected && b.id === m.id){ if(m.t === "strokes") b.replay(m.ev || []); else (m.ev || []).forEach(ev => b.apply(ev)); }
}
/* Cartelera en el móvil del jugador: el rótulo se va encendiendo y se escribe el título */
function neSignHTML(sign, prev){
  let html = "", word = "";
  const flush = () => { if(word){ html += `<span class="w">${word}</span>`; word = ""; } };
  [...sign].forEach((c, i) => {
    if(c === " "){ flush(); html += " "; return; }
    if(c === "_"){ word += `<span class="ch off"></span>`; return; }
    const nuevo = isLetter(c) && prev && prev[i] === "_";
    word += `<span class="ch${nuevo && !reduceMotion() ? " on" : ""}">${esc(c)}</span>`;
  });
  flush();
  return html;
}
function neSignCount(sign){
  const letters = [...sign].filter(c => c === "_" || isLetter(c)), lit = letters.filter(c => c !== "_").length;
  const words = sign.split(/\s+/).filter(w => [...w].some(c => c === "_" || isLetter(c))).length;
  return `<b>${words}</b> ${words === 1 ? "palabra" : "palabras"} · <b>${letters.length}</b> letras · encendidas <b>${lit}</b>`;
}
function salaNeHTML(st, scores, res){
  const cr = st.cr;
  if(cr.phase !== "play"){
    return `${scores}<div class="cr-center"><p class="neon-hint">${esc(cr.name)}</p><h2 class="cr-big">Mirad la pantalla principal</h2><p class="cr-lead">Cuando se encienda el rótulo, lo verás aquí y podrás escribir el título.</p>${res}</div>`;
  }
  SALA.neSign = cr.sign;
  return `${scores}<div class="neon-stage"><div class="neon-text" id="ne-sign" style="${neSize(cr.sign.replace(/_/g, "W"))}">${neSignHTML(cr.sign, null)}</div></div>
    <p class="neon-hint" id="ne-pcount">${neSignCount(cr.sign)}</p>
    <form class="guess" id="sala-guess-form"><input id="sala-guess" class="big-input name" maxlength="60" placeholder="¿Qué película es?" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="send" aria-label="Tu respuesta"><button class="btn gold" type="submit">Probar</button></form>
    <p class="guess-msg" id="guess-msg" role="status">${esc(SALA.gmsg || "")}</p>`;
}
function salaNeUpdate(){
  const st = SALA.state, el = $("#ne-sign"); if(!st || !st.cr || !el || st.cr.phase !== "play") return;
  el.innerHTML = neSignHTML(st.cr.sign, SALA.neSign); SALA.neSign = st.cr.sign;
  const c = $("#ne-pcount"); if(c) c.innerHTML = neSignCount(st.cr.sign);
}
/* Creativo: quien representa lo ve todo en su propio móvil */
let pStrokeQ = [], pStrokeT = null;
function pStrokeQueue(ev){
  if(ev.t === "s"){ ev = Object.assign({}, ev, {x:Math.round(ev.x*1000)/1000, y:Math.round(ev.y*1000)/1000}); }
  pStrokeQ.push(ev); if(!pStrokeT) pStrokeT = setTimeout(pStrokeFlush, 50);
}
function pStrokeFlush(){
  pStrokeT = null; const st = SALA.state; if(!pStrokeQ.length || !st || !st.cr) return;
  const id = st.cr.id;
  while(pStrokeQ.length) salaSend({t:"stroke", id, ev:pStrokeQ.splice(0, 120)});
}
function salaPerformHTML(st, scores){
  const cr = st.cr, pv = SALA.priv && SALA.priv.id === cr.id ? SALA.priv : null;
  if(!pv || pv.k === "none") return `${scores}<div class="cr-center"><p class="neon-hint">Te toca</p><h2 class="cr-big">Preparando tu turno…</h2></div>`;
  if(pv.k === "pass"){
    return `${scores}<div class="cr-center"><p class="round-eyebrow" style="color:var(--amarilla)">Te toca</p><h2 class="cr-big">${esc(cr.name)}</h2><p class="cr-lead">Tu carta es secreta: solo se verá en este móvil. Que los demás miren la pantalla principal o su móvil.</p></div>
      <button class="btn gold" data-act="p-act" data-a="reveal">Ver mi carta y tirar el dado</button>`;
  }
  const f = BY_ID[pv.film], face = FACES.find(x => x.k === pv.face) || null;
  if(!f) return `${scores}<div class="cr-center"><p class="neon-hint">Un momento…</p></div>`;
  if(pv.k === "card"){
    const star = pv.face === "estrella", needVowel = pv.face === "vocales" && !pv.vowel;
    const go = !!face && !star && !needVowel;
    return `${scores}<div class="cr-turn">
        <div class="cr-turn-card"><div class="cr-cover">${cardHTML(f)}</div></div>
        <div class="cr-turn-die"><div class="die${face ? "" : " rolling"}">${(face || FACES[0]).ico}</div><p class="face-name">${face ? esc(pv.star ? "Estrella: " + face.n : face.n) : "&nbsp;"}</p></div>
      </div>
      <div class="cr-turn-rule">
        ${fichaOf(f.id) ? `<p class="cr-desc"><span>De qué va</span>${esc(fichaOf(f.id).d)}</p>` : ""}
        ${!face ? `<p class="face-rule">Tirando el dado…</p>`
          : star ? `<p class="face-rule">Eres la estrella: elige tú la prueba.</p><div class="faces-grid">${FACES.slice(0,5).map((fc,i) => `<button class="face-opt" data-act="p-act" data-a="face" data-i="${i}">${fc.ico}${esc(fc.n)}</button>`).join("")}</div>`
          : `<p class="face-rule">${esc(face.r)}</p>${pv.face === "vocales" ? `<div class="vowel-reel${pv.vowel ? " done" : ""}">${pv.vowel ? esc(pv.vowel.toUpperCase()) : "?"}</div>` : ""}`}
      </div>
      <div class="btn-row"><button class="btn secondary swap" data-act="p-act" data-a="other" ${pv.swaps && face ? "" : "disabled"}>${pv.swaps ? `No la conozco<small>${pv.swaps === 1 ? "queda 1 cambio" : "quedan " + esc(String(pv.swaps)) + " cambios"}</small>` : "Sin más cambios"}</button><button class="btn gold" data-act="p-act" data-a="go" ${go ? "" : "disabled"}>¡Acción!</button></div>`;
  }
  // pv.k === "play"
  const draw = pv.face === "dibujar" || pv.face === "neon", isDraw = pv.face === "dibujar";
  const top = `<div class="board-top"><span class="board-timer" id="sala-timer"></span>${draw ? (isDraw ? `<div class="board-tools">${PEN.map((col,i) => `<button class="pen${i === 0 ? " on" : ""}" data-act="pen" data-i="${i}" style="--pc:${col}" aria-label="Color ${i+1}"></button>`).join("")}
      <button class="tool" data-act="pen-erase" aria-pressed="false" aria-label="Goma">${BOARD_ICO.erase}</button><button class="tool" data-act="pen-undo" aria-label="Deshacer">${BOARD_ICO.undo}</button><button class="tool" data-act="pen-clear" aria-label="Borrar todo">${BOARD_ICO.clear}</button></div>`
      : `<p class="board-say">Escribe el título con el dedo, despacio</p>`) : `<p class="board-say">${esc(face ? face.n : "")}${pv.vowel ? " · solo la " + esc(pv.vowel.toUpperCase()) : ""}</p>`}</div>`;
  const stage = draw ? `<div class="board-wrap" id="perform-board"><div class="peek-box board-peek" id="peek-box"></div></div>`
    : `<div class="cr-center"><div class="die">${face ? face.ico : ""}</div><p class="face-name">${esc(face ? face.n : "")}</p>${face ? `<p class="face-rule">${esc(face.r)}</p>` : ""}${pv.vowel ? `<div class="vowel-reel done">${esc(pv.vowel.toUpperCase())}</div>` : ""}<div class="peek-box" id="peek-box"></div></div>`;
  return `${scores}${top}${stage}
    <button class="peek" id="peek" type="button" style="align-self:center">Mantén pulsado para ver tu carta</button>
    <div id="hand-box" class="hand-box">${handBoxHTML(st)}</div>
    <div class="btn-row"><button class="btn secondary" data-act="p-act" data-a="fail">Nadie la adivina</button></div>`;
}
function salaGuess(){
  const st = SALA.state, inp = $("#sala-guess");
  if(!st || !st.cr || !inp) return;
  const g = inp.value.trim(); if(!g) return;
  salaSend({t:"guess", id:st.cr.id, g});
  inp.value = "";
  SALA.gmsg = `Enviado: «${g}»…`;
  const el = $("#guess-msg"); if(el){ el.textContent = SALA.gmsg; el.className = "guess-msg"; }
  vibrate(10);
}
function handBoxHTML(st){
  const cr = st.cr, ri = st.you ? st.you.ri : null;
  if(!cr || cr.kind === "ne" || cr.phase !== "play") return "";
  const me = ri != null && ri === cr.turn;
  if(cr.hand){
    const mine = cr.hand.ri === ri;
    const head = `<div class="hand-card" role="status"><span class="hand-ico" aria-hidden="true">✋</span><b>${esc(cr.hand.n)}</b><span>responde en alto</span></div>`;
    if(me) return head + `<p class="hint">Escucha su respuesta y dile si acierta.</p><div class="btn-row"><button class="btn secondary" data-act="p-act" data-a="no">Falla</button><button class="btn gold" data-act="p-act" data-a="ok">¡Correcta!</button></div>`;
    return head + `<p class="hint">${mine ? "Dilo en alto. Quien representa dirá si es correcto." : "Escuchad su respuesta."}</p>`;
  }
  if(me || ri == null) return "";
  if((cr.out || []).includes(ri)) return `<p class="hint hand-out">Has fallado: ya no juegas este turno.</p>`;
  return `<button class="btn gold raise-btn" data-act="p-hand">✋ ¡Yo lo sé!</button>`;
}
function salaHandUpdate(){ const st = SALA.state, el = $("#hand-box"); if(st && st.cr && el) el.innerHTML = handBoxHTML(st); }
function salaCrHTML(st){
  const cr = st.cr, ri = st.you ? st.you.ri : null, roster = st.roster || [];
  const scores = roster.length && ri != null ? `<div class="scores" id="sala-scores">${salaScoresHTML(st)}</div>` : "";
  if(ri == null && roster.length){
    const me = roster.findIndex(n => String(n).trim().toLowerCase() === String(SALA.name || "").trim().toLowerCase());
    if(me >= 0 && !SALA.autoWho){ SALA.autoWho = true; setTimeout(() => salaSend({t:"who", i:me}), 0); }
    return `<div class="cr-center" style="justify-content:flex-start;overflow-y:auto"><p class="neon-hint">${cr.kind === "ne" ? "Cartelera" : "Creativo"}</p><h2 class="cr-big" style="font-size:44px">¿Quién eres?</h2><p class="cr-lead">Toca tu nombre para que los puntos vayan a ti.</p>
      <div class="players">${roster.map((n,i) => i === cr.hi ? "" : (st.act || []).includes(i) ? `<button class="opt" disabled><span><b>${esc(n)}</b><small>Ya está en otro móvil</small></span></button>` : `<button class="opt" data-act="sala-who" data-i="${i}"><span><b>${esc(n)}</b></span>${I.chev}</button>`).join("")}</div></div>`;
  }
  const res = cr.res ? `<p class="cr-lead">${cr.res.w ? `${esc(cr.res.w)} acertó «${esc(cr.res.title)}»` : `Nadie acertó «${esc(cr.res.title)}»`}</p>` : "";
  if(cr.kind === "ne" && cr.phase !== "wait" && cr.phase !== "end") return salaNeHTML(st, scores, res);
  if(cr.phase === "wait") return `${scores}<div class="cr-center"><p class="neon-hint">Estás dentro</p><h2 class="cr-big">Esperando a que empiece la partida</h2><p class="cr-lead">${cr.kind === "ne" ? "Cuando se encienda el rótulo, lo verás aquí y podrás escribir el título." : "Cuando alguien represente, lo verás aquí. Si sabes la película, pulsa ✋ y dila en alto."}</p></div>`;
  if(cr.phase === "end"){
    const sorted = roster.map((n,i) => ({n, c:(cr.scores || [])[i] || 0})).sort((a,b) => b.c - a.c);
    return `<div class="cr-center" style="justify-content:flex-start;overflow-y:auto"><p class="neon-hint">Final de la partida</p><h2 class="cr-big">${sorted[0] && sorted[0].c > (sorted[1] || {c:-1}).c ? "Gana " + esc(sorted[0].n) : "¡Empate!"}</h2>
      <ol class="stand">${sorted.map((p,i) => `<li><span class="pos">${i+1}</span><b>${esc(p.n)}</b><span>${p.c}</span></li>`).join("")}</ol></div>`;
  }
  if(cr.turn === ri && cr.remote) return salaPerformHTML(st, scores);
  if(cr.turn === ri){
    return `${scores}<div class="cr-center"><p class="neon-hint">Te toca</p><h2 class="cr-big">${cr.local ? "Juegas en el móvil principal" : "Preparando tu turno…"}</h2><p class="cr-lead">${cr.local ? "Se ha decidido jugar tu turno en el móvil principal." : "Tu carta y tu dado aparecen aquí en un momento."}</p>${res}</div>`;
  }
  if(cr.phase === "card"){
    const f = FACES.find(x => x.k === cr.face);
    return `${scores}<div class="cr-center"><p class="neon-hint">Le toca a</p><h2 class="cr-big">${esc(cr.name)}</h2>
      <div class="die${f ? "" : " rolling"}">${(f || FACES[0]).ico}</div><p class="face-name">${f ? esc(cr.star ? "Estrella: " + f.n : f.n) : "&nbsp;"}</p>
      ${f && f.k === "vocales" ? `<div class="vowel-reel${cr.vowel ? " done" : ""}">${cr.vowel ? esc(cr.vowel.toUpperCase()) : "?"}</div>` : ""}
      <p class="cr-lead">${f ? "Está mirando su carta." : "Tirando el dado…"}</p>${res}</div>`;
  }
  if(cr.phase !== "play") return `${scores}<div class="cr-center"><p class="neon-hint">Le toca a</p><h2 class="cr-big">${esc(cr.name)}</h2><p class="cr-lead">${cr.phase === "card" ? "Está mirando su carta y tirando el dado." : "Preparándose…"}</p>${res}</div>`;
  const face = FACES.find(f => f.k === cr.face);
  const top = `<div class="board-top"><span class="board-timer" id="sala-timer"></span><p class="board-say">${esc(cr.name)} · ${esc(face ? face.n : "")}${cr.neon ? " · al revés, como en un espejo" : ""}${cr.vowel ? " · solo la " + cr.vowel.toUpperCase() : ""}</p></div>`;
  const stage = cr.draw ? `<div class="board-wrap${cr.neon ? " mirror" : ""}" id="sala-board"></div>`
    : `<div class="cr-center"><div class="die">${face ? face.ico : ""}</div><p class="face-name">${esc(face ? face.n : "")}</p><p class="cr-lead">Mira a ${esc(cr.name)} y adivina la película.</p></div>`;
  return `${scores}${top}${stage}
    <div id="hand-box" class="hand-box">${handBoxHTML(st)}</div>`;
}
setInterval(() => {
  for(const id of ["vb-timer", "vote-timer"]){
    const el = document.getElementById(id); if(!el) continue;
    const st = SALA.state;
    if(!SALA.dlEnd || !st || !st.open){ el.textContent = st && st.pclosed && st.open ? "Fin del tiempo" : ""; el.classList.remove("low"); continue; }
    const left = Math.max(0, Math.ceil((SALA.dlEnd - Date.now()) / 1000));
    el.textContent = left ? "⏱ " + left + " s" : "¡Tiempo!"; el.classList.toggle("low", left <= 3);
  }
}, 200);
let salaTimerT = null;
function salaTimerTick(){
  const el = $("#sala-timer"); if(!el){ clearInterval(salaTimerT); return; }
  if(!SALA.crEnd && SALA.crFrozen == null){ el.textContent = ""; return; }
  const left = Math.max(0, Math.ceil((SALA.crFrozen != null ? SALA.crFrozen : SALA.crEnd - Date.now())/1000));
  el.textContent = left ? left : "¡Tiempo!"; el.classList.toggle("low", left <= 10 && left > 0); el.classList.toggle("done", !left);
}

const JOIN_ERR = {noexiste:"Esa sala no existe o ya se ha cerrado. Revisa el código.", llena:"La sala está llena.", datos:"Escribe tu nombre para entrar.",
  nombre:"Ya hay alguien con ese nombre en la sala. Entra con otro, por ejemplo con tu inicial.",
  fuera:"Te han sacado de la sala. Puedes volver a entrar con el código.",
  cupo:"Hoy no se pueden abrir más salas. Jugad en un solo móvil y probad mañana."};
/* ---------- Jugador: entrar en una sala ---------- */
VIEWS.join = {
  top: () => topBack("Unirse a una sala", "Jugar desde tu móvil"),
  body(){
    const code = S.joinCode || "";
    const name = lsGet("mr.name", "") || "";
    const msg = JOIN_ERR[SALA.err] || "";
    return `<section class="setup">
      <p class="hint">El código lo tiene quien ha creado la sala: le sale en su pantalla, junto a un QR. Escríbelo aquí con tu nombre y desde tu móvil votarás los duelos o verás los dibujos de Creativo. <button class="link" data-act="sala-help">Cómo funciona</button></p>
      <div><span class="field-label">Código</span><input id="join-code" class="big-input" maxlength="4" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABCD" value="${esc(code)}"></div>
      <div><span class="field-label">Tu nombre</span><input id="join-name" class="big-input name" maxlength="18" autocomplete="off" placeholder="Cómo te verán los demás" value="${esc(name)}"></div>
      ${msg ? `<p class="join-error">${esc(msg)}</p>` : ""}
      <button class="btn primary" data-act="join-go">Entrar en la sala</button>
    </section>`;
  }
};
VIEWS.sala = {
  fixed: true,
  top(){
    return `<button class="icon-btn" data-act="sala-leave" aria-label="Salir de la sala">${I.x}</button>
      <h1 class="tb-title"><span class="tb-sub osd">● Sala ${esc(SALA.code || "")}</span>${esc(SALA.name || "")}</h1>`;
  },
  body(){
    const st = SALA.state;
    let inner;
    if(SALA.err && JOIN_ERR[SALA.err]){
      inner = `<div class="cr-center"><p class="neon-hint">No has podido entrar</p><h2 class="cr-big" style="font-size:38px">${esc(JOIN_ERR[SALA.err])}</h2></div>
        <button class="btn primary" data-act="sala-retry">Volver a intentarlo</button>`;
    }else if(!st){
      inner = `<div class="cr-center"><p class="neon-hint">Conectando…</p><h2 class="cr-big">Sala ${esc(SALA.code || "")}</h2>${SALA.retry >= 2 ? netNoteHTML("No llegamos al servidor de la sala. Seguimos intentándolo.") : ""}</div>`;
    }else if(!st.host){
      inner = `<div class="cr-center"><p class="neon-hint">En pausa</p><h2 class="cr-big">Esperando a la pantalla principal</h2><p class="cr-lead">En cuanto vuelva, seguís votando.</p></div>`;
    }else if(st.mode === "cr" && st.cr){
      inner = salaCrHTML(st);
    }else if(st.mode === "mbc" && st.mbc){
      inner = salaMbcHTML(st);
    }else if(st.champ && isPjId(st.champ)){
      inner = salaPjChampHTML(st);
    }else if(st.duel && isPjId(st.duel.a)){
      inner = salaPjDuelHTML(st);
    }else if(st.champ && BY_ID[st.champ]){
      const c = BY_ID[st.champ];
      inner = `<div class="cr-center"><p class="champ-eyebrow">Mejor película</p><h2 class="cr-big">${esc(c.t)}</h2><div class="cr-card" style="flex:none;height:44vh"><div class="cr-cover">${cardHTML(c)}</div></div><p class="cr-lead">Gracias por votar. Mira la pantalla principal.</p>${shareBarHTML("room", "Compartir")}</div>`;
    }else if(st.duel && BY_ID[st.duel.a] && BY_ID[st.duel.b]){
      const d = st.duel, mine = st.you ? st.you.vote : null;
      const fa = BY_ID[d.a], fb = BY_ID[d.b];
      const res = st.result;
      const btn = (f, c) => `<button class="vote-btn ${mine === c ? "on" : ""} ${res && res.w === f.id ? "won" : ""} ${res && res.w && res.w !== f.id ? "lost" : ""}" data-act="sala-vote" data-c="${c}" ${st.open && mine == null && !st.pclosed ? "" : "disabled"}>
          <span class="vote-cover">${cardHTML(f, "", true)}</span><span class="vote-txt"><b>${esc(f.t)}</b><span>${f.y} · ${esc(f.d)}</span>${mine === c ? `<em>Tu voto</em>` : ""}${res && res.names ? `<span class="voters">${res.names[c].length ? res.names[c].map(esc).join(", ") : "Nadie"}</span>` : ""}</span></button>`;
      let status;
      const left = Math.max(0, st.players.length - st.nvotes);
      const late = mine == null && (st.pclosed || (SALA.dlEnd && Date.now() > SALA.dlEnd));
      if(st.open && late) status = "Se acabó el tiempo: tu voto no ha contado";
      else if(!st.open && mine == null && res && res.missed && res.missed.length && st.you) status = (res.w ? `Gana ${esc(BY_ID[res.w].t)}` : "Empate") + " · no votaste a tiempo";
      else if(st.open) status = mine == null ? "Toca tu favorita. Solo tienes un voto" : d.mixed ? "Votado. Falta que se cuenten los votos a mano" : (left === 1 ? "Votado. Falta 1 por votar" : `Votado. Faltan ${left} por votar`);
      else if(res && res.w) status = `Gana ${esc(BY_ID[res.w].t)} · ${res.votes[0]} a ${res.votes[1]}`;
      else if(res) status = `Empate a ${res.votes[0]}. Desempata la pantalla principal`;
      else status = "Votación cerrada";
      inner = `<div class="vote-head"><p class="neon-hint">${esc(d.label)} · duelo ${d.idx} de ${d.total}</p><span class="vote-timer" id="vote-timer"></span></div>
        <div class="vote-list">${btn(fa, 0)}<div class="vote-vs">VS</div>${btn(fb, 1)}</div>
        <p class="vote-status">${status}</p>
        ${res && res.missed && res.missed.length ? `<p class="hint" style="text-align:center">Sin votar a tiempo: ${res.missed.map(esc).join(", ")}</p>` : ""}`;
    }else{
      const players = st.players || [];
      inner = `<div class="cr-center"><p class="neon-hint">Estás dentro</p><h2 class="cr-big">${esc(st.idle || "Esperando a que empiece la batalla")}</h2>
        <p class="cr-lead">Cuando salga un duelo en la pantalla principal, aquí te aparecerán las dos películas para votar.</p>
        <div class="sala-players" style="justify-content:center">${players.map(p => `<span class="chip-name">${esc(p.name)}</span>`).join("")}</div></div>`;
    }
    // Con la conexión cortada, lo que se ve es lo último que llegó: se avisa y no se puede votar hasta que vuelva
    const off = st && !(SALA.err && JOIN_ERR[SALA.err]) && !salaOpen()
      ? `<p class="sala-off" role="status">Reconectando con la sala… Lo que toques ahora no llega: espera a que vuelva.</p>${SALA.retry >= 2 ? netNoteHTML("No llegamos al servidor de la sala. Seguimos intentándolo.") : ""}` : "";
    return `<section class="cr">${off}${inner}</section>`;
  },
  mount(){
    const st = SALA.state;
    SALA.renderKey = salaKey(st) ? salaKey(st) + (salaOpen() ? "" : "|sin conexión") : "";
    SALA.board = null;
    const el = $("#sala-board");
    if(el && st && st.cr){
      const b = createBoard(el, {readonly:true, mode:st.cr.neon ? "neon" : "draw"});
      b.id = st.cr.id; SALA.board = b;
      if(SALA.strokeId === st.cr.id) b.replay(SALA.strokeLog);
    }
    const pb = $("#perform-board");
    if(pb && st && st.cr && SALA.priv){
      const keep = crBoard && crBoard.id === st.cr.id ? crBoard.strokes : [];
      crBoard = createBoard(pb, {mode:SALA.priv.face === "neon" ? "neon" : "draw", strokes:keep, onEvent:pStrokeQueue});
      crBoard.id = st.cr.id;
    }
    const pk = $("#peek"), pbx = $("#peek-box");
    if(pk && pbx && SALA.priv && BY_ID[SALA.priv.film]){
      const film = BY_ID[SALA.priv.film];
      const show = e => { e.preventDefault(); pbx.textContent = film.t; }, hide = () => { pbx.textContent = ""; };
      pk.addEventListener("pointerdown", show); pk.addEventListener("pointerup", hide); pk.addEventListener("pointerleave", hide); pk.addEventListener("pointercancel", hide);
      pk.addEventListener("contextmenu", e => e.preventDefault());
    }
    clearInterval(salaTimerT);
    if($("#sala-timer")){ salaTimerTick(); salaTimerT = setInterval(salaTimerTick, 250); }
  }
};

/* ================= Personajes (beta, en /?personajes) =================
   Batalla de personajes con dos modalidades (¿Quién te gusta más? y ¿Quién ganaría una pelea?),
   Matar, besar o casar y sus clasificaciones. Los datos (personajes.js, 60 KB) se cargan solo al entrar.
   Los retratos están en /pj/<id>.webp; quien no tiene retrato sale con su ficha (iniciales). */
const PJ = { list:null, by:Object.create(null), loading:null, rk:lsGet("mr.pjrk", null), rkAt:0 };
const PJ_CATS = {s:"Superhéroes", a:"Acción y aventura", c:"Crimen y suspense", t:"Terror", h:"Comedia", i:"Infantil"};
const PJ_KIND = {
  g:{q:"¿Quién te gusta más?", short:"Te gusta más", win:"Me lo quedo", lose:"Fuera", champ:"El que más te gusta", rank:"Más querido", beat:"eliminó a"},
  p:{q:"¿Quién ganaría una pelea?", short:"Pelea", win:"¡Gana!", lose:"K.O.", champ:"El más duro", rank:"Más duro", beat:"tumbó a"}
};
const PJ_SIZES = [8, 16, 32, 64];
const MBC_R = [{k:"k", v:"Matar", n:"Muerte"}, {k:"b", v:"Besar", n:"Beso"}, {k:"c", v:"Casar", n:"Boda"}];
const MBC_N = {k:"Muerte", b:"Beso", c:"Boda"};
const PJI = {
  heart:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7.2a4.3 4.3 0 017.5 2.6C19.5 15.4 12 20 12 20z"/></svg>',
  bolt:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 2.5L4.5 14h6.5l-1 7.5L19.5 10H13z"/></svg>',
  trio:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5.5" cy="8" r="2.4"/><circle cx="12" cy="6.5" r="2.4"/><circle cx="18.5" cy="8" r="2.4"/><path d="M1.8 17c.4-2.6 1.8-4.3 3.7-4.3s3.3 1.7 3.7 4.3M8.3 15.5c.4-2.6 1.8-4.3 3.7-4.3s3.3 1.7 3.7 4.3M14.8 17c.4-2.6 1.8-4.3 3.7-4.3s3.3 1.7 3.7 4.3"/></svg>',
  k:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a7 7 0 00-7 7c0 2.4 1.1 4 2.6 5.1V18h8.8v-2.9C17.9 14 19 12.4 19 10a7 7 0 00-7-7z"/><circle cx="9.3" cy="10.6" r="1.5" fill="currentColor"/><circle cx="14.7" cy="10.6" r="1.5" fill="currentColor"/><path d="M10.2 18v3M13.8 18v3M12 13.2l-.9 1.8h1.8z"/></svg>',
  b:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 12c2.3-3.4 4.7-5 7-5 1 0 1.8.4 2.5 1.1.7-.7 1.5-1.1 2.5-1.1 2.3 0 4.7 1.6 7 5-2.3 3.4-5.5 5.2-9.5 5.2S4.8 15.4 2.5 12z"/><path d="M4.5 12h15"/></svg>',
  c:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="14.6" r="6.2"/><path d="M9.2 3.5h5.6L16.6 6 12 9.2 7.4 6z"/></svg>'
};
const isPjId = id => /^p[sacthi]\d{3}$/.test(String(id || ""));
const isPjView = v => /^(pj|mbc)/.test(v || "");
function ensurePJ(){
  if(PJ.list) return Promise.resolve();
  if(PJ.loading) return PJ.loading;
  PJ.loading = new Promise(done => {
    const sc = document.createElement("script"); sc.src = "/personajes.js";
    sc.onload = () => {
      try{
        // Quién lo interpreta (PJ_ACTORES, al final de personajes.js): si falta el bloque, las cartas salen sin esa línea
        const A = typeof PJ_ACTORES !== "undefined" && PJ_ACTORES && typeof PJ_ACTORES === "object" ? PJ_ACTORES : {};
        PJ.list = (typeof PERSONAJES !== "undefined" ? PERSONAJES : []).map(r => ({id:r[0], n:r[1], sub:r[2], f:r[3], y:r[4], b:r[5], sx:r[6], mbc:!!r[7], img:r[8] || 0, arr:!!r[9], noto:r[10] || 2, cat:r[0][1], act:typeof A[r[0]] === "string" ? A[r[0]] : ""}));
      }catch(e){ PJ.list = []; }
      PJ.list.forEach(p => { PJ.by[p.id] = p; });
      loadPjNotas();
      done();
    };
    sc.onerror = () => { PJ.loading = null; PJ.err = true; sc.remove(); done(); };
    document.head.appendChild(sc);
  });
  return PJ.loading;
}
/* Frases de los personajes (pjnotas.js): llegan después y sin bloquear; si no cargan, las filas salen sin frase */
function loadPjNotas(){
  if(PJ.notas) return;
  PJ.notas = {};
  const sc = document.createElement("script"); sc.src = "/pjnotas.js";
  sc.onload = () => { PJ.notas = typeof PJ_NOTAS !== "undefined" && PJ_NOTAS && typeof PJ_NOTAS === "object" ? PJ_NOTAS : {}; if(S.view === "mbc" || (S.view === "pjduel" && !S.busy)) render(true); else if(S.view === "sala") salaRefresh(); };
  sc.onerror = () => sc.remove();
  document.head.appendChild(sc);
}
const pjNota = id => (PJ.notas && typeof PJ.notas[id] === "string" ? PJ.notas[id] : "");
function pjNeed(){ if(PJ.list) return true; if(!PJ.err) ensurePJ().then(() => render(true)); return false; }
/* Si no se han podido cargar (sin conexión la primera vez), se avisa y se reintenta solo al tocar: nada de reintentos en bucle */
const pjErrInner = () => `<p class="neon-hint">No se han podido cargar los personajes</p><p class="cr-lead">Comprueba la conexión y vuelve a intentarlo.</p><button class="btn secondary" data-act="pj-retry">Reintentar</button>`;
const pjLoadingHTML = () => `<section class="cr"><div class="cr-center">${PJ.err ? pjErrInner() : `<p class="neon-hint">Cargando personajes…</p>`}</div></section>`;
function pjSalaWait(){ if(!PJ.err) ensurePJ().then(salaRefresh); return `<div class="cr-center">${PJ.err ? pjErrInner() : `<p class="neon-hint">Cargando personajes…</p>`}</div>`; }
function pjInitials(n){
  const w = n.replace(/[«»"().]/g, " ").split(/\s+/).filter(x => x && /^[\p{Lu}\d]/u.test(x));
  return (w.length ? w.slice(0, 2).map(x => x[0]).join("") : n.slice(0, 2)).toUpperCase();
}
/* Cromo del personaje: retrato 3:4 con marco crema, pegatina Nº con el color de su categoría y el nombre abajo */
/* Bando de cada personaje (columna del Excel): una etiqueta pequeña en la carta para saber de un vistazo de qué lado está */
const PJ_BANDO = {b:["Héroe", "Heroína"], m:["Villano", "Villana"], r:["Rival", "Rival"]};
const PJB_ICO = {
  b:'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>',
  m:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 2.8c-.6 3.4.5 6 2.9 7.3M18 2.8c.6 3.4-.5 6-2.9 7.3"/><circle cx="12" cy="14.6" r="6.2"/><path d="M9.6 14h.01M14.4 14h.01" stroke-width="3"/></svg>',
  r:'<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M5 4l10.5 10.5M19 4L8.5 14.5M4.5 15.5l4 4M19.5 15.5l-4 4M6 18l-2 2M18 18l2 2"/></svg>'
};
/* Personajes con giro: decir «Villano» destriparía la película (Frozen, Coco, Perdida, Prisioneros, Millennium, Percy Jackson…). Sin etiqueta. */
const PJ_SORPRESA = new Set(["pi068", "pi070", "pi072", "pi082", "pi084", "pi094", "pi096", "pi123", "pi127", "pi245", "pc022", "pc100", "pc103", "pt012", "pt045", "ps010", "ps041", "ps174", "ps176"]);
const pjBando = p => { const b = PJ_BANDO[p.b]; return b && !PJ_SORPRESA.has(p.id) ? b[p.sx === "m" ? 1 : 0] : ""; };
/* Tamaño del nombre en la placa (en cqw, 86 de ancho útil): una línea si cabe grande; si no, dos */
const pjFitCache = new Map();
function pjNameFit(n){
  if(pjFitCache.has(n)) return pjFitCache.get(n);
  const words = n.toUpperCase().split(/\s+/), sp = .25, W = 86;
  let fs = Math.min(12.5, (W - 1) / Math.max(.5, ...words.map(emW))), lines = 1;
  for(;;){
    const per = W / fs; let cur = 0; lines = 1;
    for(const w of words){ const wl = emW(w), need = cur ? cur + sp + wl : wl; if(need <= per) cur = need; else { lines++; cur = wl; } }
    if(lines === 1 || (lines === 2 && fs <= 9.8) || fs <= 6) break;
    fs -= .4;
  }
  const r = {fs:Math.round(fs * 10) / 10, lines};
  if(document.fonts && document.fonts.check && document.fonts.check('900 100px "Big Shoulders Display"')) pjFitCache.set(n, r);
  return r;
}
/* Dirección del retrato con su versión (la cambia tools/personajes.py si cambia el dibujo): así el modo sin conexión no
   enseña el retrato de antes cuando se sustituye o se retira uno */
const pjSrc = p => `/pj/${p.id}.webp${typeof p.img === "string" ? "?v=" + encodeURIComponent(p.img) : ""}`;
const pjArt = (p, mirror) => p.img
  ? `<img class="pjc-img${mirror ? " mirror" : ""}" src="${pjSrc(p)}" alt="" loading="lazy" decoding="async" draggable="false">`
  : `<span class="pjc-fb" aria-hidden="true"><b>${esc(pjInitials(p.n))}</b><small>Retrato en camino</small></span>`;
/* Quién lo interpreta, en una línea: «Con Arnold Schwarzenegger», «Con la voz de Tom Hanks» */
const pjActor = p => p && p.act ? "Con " + p.act : "";
/* Cromo: marco crema, retrato, pegatina Nº en el color de la categoría y placa crema con el nombre, la película y quién lo interpreta en oscuro (se leen bien sobre cualquier retrato) */
function pjCardHTML(p, o){
  o = o || {};
  const art = pjArt(p, o.mirror);
  const fit = pjNameFit(p.n), band = pjBando(p);
  return `<span class="pjc c-${p.cat}${fit.lines > 1 ? " n2" : ""}"><span class="pjc-pic">${art}<img class="pjc-mr" src="/logo/mr-letras.svg" alt="" aria-hidden="true" draggable="false"></span><span class="pjc-stk" aria-hidden="true"><small>Nº</small>${p.id.slice(2)}</span>
    <span class="pjc-plate">${band ? `<span class="pjc-tag t-${p.b}">${PJB_ICO[p.b]}${band}</span>` : ""}<b class="pjc-n" style="font-size:${fit.fs}cqw">${esc(p.n)}</b><span class="pjc-f">${esc(p.f)} <i>(${p.y})</i>${p.act ? `<br><span class="pjc-a">${esc(pjActor(p))}</span>` : ""}</span>${o.nota && pjNota(p.id) ? `<span class="pjc-nota">${esc(pjNota(p.id))}</span>` : ""}</span></span>`;
}
/* El campeón se enciende (prueba de retratos animados). Su carta aparece apagada y se enciende:
   · si tiene vídeo, con la luz del propio vídeo: la entrada (se enciende) se ve una vez y después vuelve al principio del
     bucle («intro», en segundos) para siempre. Vídeos en /pj/v/<id>.av1.mp4 (AV1, el más ligero) y /pj/v/<id>.mp4 (H.264,
     para todos); la lista, {id: {intro}}, en /pj/videos.json. Los hace tools/videos.py;
   · si no tiene vídeo, o no se puede reproducir (iPhone en ahorro de batería, sin conexión: el modo sin conexión no guarda
     vídeos), el retrato de siempre se enciende con un parpadeo de tubo (.enciende, solo CSS).
   Con «reducir movimiento», ni apagado ni vídeo; si el móvil ahorra datos, se enciende sin vídeo. */
const PJV = {list:null, loading:false, lit:""};
function pjVideoMount(){
  const g = S.pjg, box = $(".pj-champ-card .pjc-pic");
  if(!g || !g.champion || !box || box.dataset.luz || reduceMotion()) return;
  const id = g.champion, key = g.id + ":" + id;
  // Se enciende una vez por campeón: si la pantalla se vuelve a pintar, la carta ya está encendida
  let late = PJV.lit === key;
  PJV.lit = key; box.dataset.luz = "1";
  if(!late) box.classList.add("apagado");
  const encender = () => { if(!box.isConnected || !box.classList.contains("apagado")) return; late = true; box.classList.remove("apagado"); box.classList.add("enciende"); };
  const conVideo = list => {
    const e = list && list[id];
    if(!e || !/^p[a-z]\d{3}$/.test(id) || (navigator.connection && navigator.connection.saveData)){ setTimeout(encender, 350); return; }
    const intro = Math.max(0, +e.intro || 0);
    // El gesto («golpe», en segundos). Si es un susto (personajes de Terror), solo se ve en las batallas de Terror y con su
    // sonido; en las demás (puede haber niños mirando), justo antes del gesto se salta al bucle tranquilo.
    const golpe = e.golpe != null && isFinite(+e.golpe) ? +e.golpe : null;
    const asusta = !!e.susto && g.cat === "t";
    const v = document.createElement("video");
    v.className = "pjc-vid"; v.muted = true; v.defaultMuted = true; v.autoplay = true; v.playsInline = true; v.preload = "auto";
    for(const a of ["muted", "autoplay", "playsinline", "disablepictureinpicture"]) v.setAttribute(a, "");
    v.setAttribute("aria-hidden", "true"); v.setAttribute("tabindex", "-1");
    v.innerHTML = `<source src="/pj/v/${id}.av1.mp4" type='video/mp4; codecs="av01.0.05M.08"'><source src="/pj/v/${id}.mp4" type="video/mp4">`;
    v.addEventListener("playing", () => {
      if(!v.isConnected) return;
      // Si tardó y el retrato ya se encendió solo, el vídeo entra directamente en el bucle (sin volver a apagarse)
      if(late && v.currentTime < intro) v.currentTime = intro;
      v.classList.add("on"); box.classList.remove("apagado");
    }, {once:true});
    // Bucle: al acabar, vuelve al principio del bucle (después de la entrada). Ida y vuelta: el salto no se nota.
    v.addEventListener("ended", () => { v.currentTime = intro; const p = v.play(); if(p && p.catch) p.catch(() => {}); });
    if(golpe != null){
      let hecho = false;
      const mira = () => {
        if(hecho || !v.isConnected) return;
        if(v.currentTime >= intro){ hecho = true; return; }   // ya en el bucle (entró tarde): nada que hacer
        if(v.currentTime >= golpe - (asusta ? 0.02 : 0.15)){
          hecho = true;
          if(e.susto && !asusta){ v.currentTime = intro; v.dataset.gesto = "saltado"; }
          else { v.dataset.gesto = "visto"; if(asusta){ sfx("susto"); vibrate([60, 30, 140]); } }
          return;
        }
        requestAnimationFrame(mira);
      };
      v.addEventListener("playing", () => requestAnimationFrame(mira), {once:true});
    }
    v.lastElementChild.addEventListener("error", () => { v.remove(); encender(); });
    box.insertBefore(v, box.querySelector(".pjc-amb") || box.querySelector(".pjc-mr"));   // debajo del ambiente y del brillo
    const p = v.play(); if(p && p.catch) p.catch(() => {});
    setTimeout(encender, 2500);   // si a los 2,5 s no se mueve, se enciende el retrato
  };
  if(PJV.list){ conVideo(PJV.list); return; }
  if(PJV.loading){ setTimeout(encender, 350); return; }
  PJV.loading = true;
  fetch("/pj/videos.json").then(r => r.ok ? r.json() : {}).catch(() => ({})).then(l => {
    PJV.list = l && typeof l === "object" ? (Array.isArray(l) ? Object.fromEntries(l.map(x => [x, {intro:0}])) : l) : {};
    PJV.loading = false;
    if(box.isConnected) conVideo(PJV.list);
  });
}
/* ---------- Cromos con vida (noviembre de 2026): el retrato se mueve solo con código, sin vídeos ----------
   Los retratos tienen todos el mismo encuadre (busto, cabeza arriba en el centro), así que un mismo «molde» vale para
   todos: un sombreador de WebGL mueve la imagen como si tuviera volumen.
   · Respira: el pecho sube y baja y la cabeza se mece un poco.
   · Profundidad: la cabeza y los hombros se mueven más que el fondo (un vaivén solo; en el campeón sigue al dedo, al
     ratón o a la inclinación del móvil en Android; en el iPhone habría que pedir permiso y no se pide).
   En el duelo, las dos cartas respiran y tienen fondo. En el campeón, además, la carta se inclina, lleva el brillo
   tornasolado de los cromos especiales (.pjc-glare) y el ambiente de su categoría (.pjc-amb): ascuas, chispas, niebla,
   lluvia, confeti o polvo de estrellas.
   Un solo contexto de WebGL para toda la web (VIDA.gl, fuera de la página): cada carta tiene un lienzo normal y se le copia
   su imagen en cada fotograma. Así no se agotan los contextos al repintar la pantalla.
   Nunca molesta: con «reducir movimiento» no hace nada; sin WebGL o si el móvil va lento (más de un 40 % de fotogramas
   lentos al empezar) se apaga y queda el retrato de siempre, que sigue debajo. Con la pestaña oculta no trabaja. */
const VIDA = {gl:null, glc:null, U:{}, tex:new Map(), list:[], raf:0, off:false, t0:0, prev:0, n:0, slow:0, tx:0, ty:0, gx:0, gy:0, touch:-1e9, ori:null, parts:[], cat:"", flick:0};
const VIDA_VS = "attribute vec2 a;varying vec2 v;void main(){v=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}";
const VIDA_FS = `precision mediump float;
uniform sampler2D tex;uniform vec2 tilt;uniform float t;uniform float vida;uniform vec4 crop;varying vec2 v;
float cerca(vec2 p){
  float cab=1.-smoothstep(0.,1.,length((p-vec2(.5,.36))/vec2(.31,.35)));
  float cue=1.-smoothstep(0.,1.,length((p-vec2(.5,1.02))/vec2(.66,.56)));
  return clamp(max(cab,cue*.8),0.,1.);
}
void main(){
  vec2 c=vec2(crop.z+crop.x*.5,crop.w+crop.y*.5);
  vec2 p=(vec2(crop.z+v.x*crop.x,crop.w+v.y*crop.y)-c)/1.07+c;
  float d=cerca(p);
  float r=sin(t*1.75);
  float pecho=smoothstep(.5,1.,p.y);
  float cabeza=1.-smoothstep(.3,.62,p.y);
  vec2 o=vec2(0.);
  o.y+=vida*r*(.0075*pecho+.0035*cabeza)*d;
  o.x+=vida*r*.009*pecho*(p.x-.5)*d;
  o.x+=vida*sin(t*.62)*.0045*cabeza*d;
  o+=tilt*(d-.32)*.045;
  gl_FragColor=texture2D(tex,p-o);
}`;
function vidaGL(){
  if(VIDA.gl) return VIDA.gl;
  if(VIDA.off) return null;
  try{
    const c = document.createElement("canvas"); c.width = 640; c.height = 860;
    const gl = c.getContext("webgl", {antialias:false, alpha:false}) || c.getContext("experimental-webgl");
    if(!gl){ VIDA.off = true; return null; }
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null; };
    const vs = sh(gl.VERTEX_SHADER, VIDA_VS), fs = sh(gl.FRAGMENT_SHADER, VIDA_FS), pr = gl.createProgram();
    if(!vs || !fs){ VIDA.off = true; return null; }
    gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if(!gl.getProgramParameter(pr, gl.LINK_STATUS)){ VIDA.off = true; return null; }
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, "a"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    for(const k of ["tilt", "t", "vida", "crop"]) VIDA.U[k] = gl.getUniformLocation(pr, k);
    // Si el navegador se lleva el contexto (memoria, pestaña en segundo plano mucho rato), se apaga y queda el retrato
    c.addEventListener("webglcontextlost", () => vidaStop(true));
    VIDA.gl = gl; VIDA.glc = c;
    return gl;
  }catch(e){ VIDA.off = true; return null; }
}
function vidaTex(id, img){
  const gl = VIDA.gl;
  if(VIDA.tex.has(id)) return VIDA.tex.get(id);
  if(!img.complete || !img.naturalWidth) return null;
  try{
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    VIDA.tex.set(id, t);
    // Como mucho 8 retratos en la memoria de la gráfica: se suelta el más antiguo
    if(VIDA.tex.size > 8){ const old = VIDA.tex.keys().next().value; gl.deleteTexture(VIDA.tex.get(old)); VIDA.tex.delete(old); }
    return t;
  }catch(e){ return null; }
}
function vidaStop(forGood){
  if(forGood) VIDA.off = true;
  cancelAnimationFrame(VIDA.raf); VIDA.raf = 0;
  removeEventListener("deviceorientation", vidaOri);
  for(const o of VIDA.list){ for(const k of ["cv", "amb", "glare"]) if(o[k]) o[k].remove(); if(o.card) o.card.style.transform = ""; }
  VIDA.list = [];
  if(forGood){ VIDA.gl = null; VIDA.glc = null; VIDA.tex.clear(); }
}
function vidaOri(e){
  if(e.gamma == null || e.beta == null) return;
  if(!VIDA.ori) VIDA.ori = {g:e.gamma, b:e.beta};
  // El punto de reposo se va acercando a como se sostiene el móvil: no hay que ponerlo recto
  VIDA.ori.g += (e.gamma - VIDA.ori.g) * .012; VIDA.ori.b += (e.beta - VIDA.ori.b) * .012;
  VIDA.gx = Math.max(-1, Math.min(1, (e.gamma - VIDA.ori.g) / 20)); VIDA.gy = Math.max(-1, Math.min(1, (e.beta - VIDA.ori.b) / 20));
  VIDA.touch = performance.now();
}
function vidaAim(e){
  const r = e.currentTarget.getBoundingClientRect();
  VIDA.gx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - .5) * 2.2));
  VIDA.gy = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - .5) * 2.2));
  VIDA.touch = performance.now();
}
/* Busca las cartas de la pantalla (duelo o campeón) y les pone su lienzo. Se llama al pintar; repetirla no hace daño. */
function vidaMount(){
  if(VIDA.off || reduceMotion()) return;
  const pics = document.querySelectorAll(".pj-duel .pjc-pic, .pj-champ-card:not(.small) .pjc-pic");
  let champ = false;
  for(const pic of pics){
    const img = pic.querySelector("img.pjc-img");
    if(!img || pic.querySelector(".pjc-gl")) continue;
    if(!vidaGL()) return;
    const id = (img.getAttribute("src").match(/\/pj\/(p[a-z]\d{3})\.webp/) || [])[1]; if(!id) continue;
    const cv = document.createElement("canvas"); cv.className = "pjc-gl" + (img.classList.contains("mirror") ? " mirror" : ""); cv.setAttribute("aria-hidden", "true");
    img.after(cv);
    const o = {pic, img, id, cv, cx:cv.getContext("2d"), ph:VIDA.list.length * 2.1, champ:!!pic.closest(".pj-champ-card")};
    if(o.champ){
      champ = true;
      o.card = pic.closest(".pjc"); o.cat = id[1];
      o.amb = document.createElement("canvas"); o.amb.className = "pjc-amb"; o.amb.setAttribute("aria-hidden", "true"); o.ax = o.amb.getContext("2d");
      o.glare = document.createElement("span"); o.glare.className = "pjc-glare"; o.glare.setAttribute("aria-hidden", "true");
      (pic.querySelector(".pjc-vid") || cv).after(o.amb, o.glare);   // encima del vídeo, si ya está
      const box = pic.closest(".pj-champ-card");
      box.addEventListener("pointerdown", vidaAim); box.addEventListener("pointermove", vidaAim);
      VIDA.parts = []; VIDA.cat = "";
    }
    VIDA.list.push(o);
  }
  if(champ){ VIDA.ori = null; addEventListener("deviceorientation", vidaOri); }
  if(VIDA.list.length && !VIDA.raf){ VIDA.t0 = VIDA.prev = VIDA.last = performance.now(); VIDA.n = VIDA.slow = 0; VIDA.raf = requestAnimationFrame(vidaFrame); }
}
function vidaFit(c, pic){
  // El tamaño sin transformar (clientWidth): con la carta inclinada en 3D, getBoundingClientRect cambiaba en cada fotograma
  // y el lienzo se volvía a crear 60 veces por segundo
  const k = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.min(640, Math.max(2, Math.round(pic.clientWidth * k))), h = Math.min(860, Math.max(2, Math.round(pic.clientHeight * k)));
  if(c.width !== w || c.height !== h){ c.width = w; c.height = h; }
  return k;
}
function vidaFrame(now){
  VIDA.raf = 0;
  VIDA.list = VIDA.list.filter(o => o.pic.isConnected && o.cv.isConnected);
  if(!VIDA.list.length || VIDA.off){ vidaStop(false); return; }
  VIDA.raf = requestAnimationFrame(vidaFrame);
  const dtRaf = (now - VIDA.last) / 1000; VIDA.last = now;
  if(document.hidden){ VIDA.prev = now; return; }
  // Si el móvil no puede con ello, se apaga solo: mejor el retrato quieto que un juego a tirones
  if(VIDA.n < 120){ VIDA.n++; if(dtRaf > .05) VIDA.slow++; if(VIDA.n === 120 && VIDA.slow > 48){ vidaStop(true); return; } }
  // En el duelo basta con la mitad de los fotogramas (respirar es lento) y gasta la mitad de batería; el campeón, que
  // sigue al dedo, va a todos
  if(!VIDA.list.some(o => o.champ) && (VIDA.odd = !VIDA.odd)) return;
  const dt = Math.min(.07, (now - VIDA.prev) / 1000), t = (now - VIDA.t0) / 1000, gl = VIDA.gl, glc = VIDA.glc; VIDA.prev = now;
  const libre = now - VIDA.touch > 1600;
  if(libre){ VIDA.gx = Math.sin(t * .55) * .6; VIDA.gy = Math.sin(t * .41 + 1.3) * .36; }
  VIDA.tx += (VIDA.gx - VIDA.tx) * Math.min(1, dt * 7); VIDA.ty += (VIDA.gy - VIDA.ty) * Math.min(1, dt * 7);
  for(const o of VIDA.list){
    // Con su vídeo encendido (los campeones que lo tienen) el retrato ya se mueve: no se pinta dos veces
    const video = o.champ && o.pic.querySelector(".pjc-vid.on");
    vidaFit(o.cv, o.pic);
    const w = o.cv.width, h = o.cv.height, tex = video ? null : vidaTex(o.id, o.img);
    if(tex && w > 4 && h > 4){
      const ac = w / h, at = o.img.naturalWidth / o.img.naturalHeight;
      gl.viewport(0, 0, w, h); gl.bindTexture(gl.TEXTURE_2D, tex);
      if(ac > at){ const sy = at / ac; gl.uniform4f(VIDA.U.crop, 1, sy, 0, (1 - sy) * .18); } else { const sx = ac / at; gl.uniform4f(VIDA.U.crop, sx, 1, (1 - sx) * .5, 0); }
      // En el duelo, cada carta se mece a su aire; en el campeón manda el dedo (o el vaivén)
      const mx = o.champ ? VIDA.tx : Math.sin(t * .5 + o.ph) * .5, my = o.champ ? VIDA.ty : Math.sin(t * .37 + o.ph * 1.7) * .3;
      gl.uniform2f(VIDA.U.tilt, mx, my); gl.uniform1f(VIDA.U.t, t + o.ph); gl.uniform1f(VIDA.U.vida, 1);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      o.cx.drawImage(glc, 0, glc.height - h, w, h, 0, 0, w, h);
      if(!o.on){ o.on = true; o.cv.classList.add("on"); }
    }
    if(o.champ){
      o.card.style.transform = `rotateY(${(VIDA.tx * 9).toFixed(2)}deg) rotateX(${(-VIDA.ty * 7).toFixed(2)}deg)`;
      o.glare.style.setProperty("--gx", (50 - VIDA.tx * 46).toFixed(1) + "%"); o.glare.style.setProperty("--gy", (50 - VIDA.ty * 40).toFixed(1) + "%"); o.glare.style.setProperty("--hx", (50 + VIDA.tx * 60).toFixed(1) + "%");
      vidaAmb(o, dt);
    }
  }
}
/* El ambiente de cada categoría, en el campeón: pocas partículas en un lienzo encima del retrato */
const VIDA_N = {a:24, s:20, t:7, c:34, h:20, i:15};
const VIDA_CONF = ["#ff7a45", "#f4b41a", "#2baf90", "#b39acd", "#f0645a", "#e8e2d7"];
function vidaBorn(cat, first){
  const r = (a, b) => a + Math.random() * (b - a);
  if(cat === "a") return {x:r(0,1), y:first ? r(.2,1) : 1.04, vy:r(.05,.13), w:r(0,6.28), r:r(1.2,2.8), a:r(.5,1)};
  if(cat === "s") return {x:r(0,1), y:first ? r(0,1) : 1.04, vy:r(.12,.3), w:r(0,6.28), r:r(1,2.2), a:r(.5,1), c:Math.random() < .5 ? "255,209,102" : "127,240,208"};
  if(cat === "t") return {x:first ? r(-.2,1.2) : -.35, y:r(.55,1), vx:r(.012,.035), r:r(.22,.4), a:r(.08,.18)};
  if(cat === "c") return {x:r(-.2,1.1), y:first ? r(-.1,1) : -.1, vy:r(.9,1.5), l:r(.04,.09), a:r(.12,.3)};
  if(cat === "h") return {x:r(0,1), y:first ? r(-.1,1) : -.06, vy:r(.05,.14), w:r(0,6.28), s:r(1.5,3.5), r:r(3,6), c:VIDA_CONF[Math.floor(r(0, VIDA_CONF.length))]};
  return {x:r(.04,.96), y:r(.04,.9), w:r(0,6.28), s:r(.8,1.8), r:r(2,5)};
}
function vidaAmb(o, dt){
  const k = vidaFit(o.amb, o.pic), W = o.amb.width, H = o.amb.height, cat = o.cat, cx = o.ax;
  if(VIDA.cat !== cat || VIDA.parts.length !== (VIDA_N[cat] || 0)){ VIDA.cat = cat; VIDA.parts = []; for(let i = 0; i < (VIDA_N[cat] || 0); i++) VIDA.parts.push(vidaBorn(cat, true)); }
  cx.clearRect(0, 0, W, H);
  cx.globalCompositeOperation = cat === "t" || cat === "h" ? "source-over" : "lighter";
  const P = VIDA.parts;
  for(let i = 0; i < P.length; i++){
    const p = P[i];
    if(cat === "a" || cat === "s"){
      p.y -= p.vy * dt; p.w += dt * 2.2;
      const x = (p.x + Math.sin(p.w) * .02) * W, y = p.y * H, al = p.a * Math.min(1, p.y * 1.6), g = cx.createRadialGradient(x, y, 0, x, y, p.r * k * 4);
      g.addColorStop(0, `rgba(${cat === "a" ? "255,190,90" : p.c},${al})`); g.addColorStop(1, "rgba(255,120,40,0)");
      cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, p.r * k * 4, 0, 6.3); cx.fill();
      if(p.y < -.05) P[i] = vidaBorn(cat);
    }else if(cat === "t"){
      p.x += p.vx * dt;
      const x = p.x * W, y = p.y * H, rr = p.r * W, g = cx.createRadialGradient(x, y, 0, x, y, rr);
      g.addColorStop(0, `rgba(200,190,215,${p.a})`); g.addColorStop(1, "rgba(200,190,215,0)");
      cx.fillStyle = g; cx.beginPath(); cx.arc(x, y, rr, 0, 6.3); cx.fill();
      if(p.x > 1.35) P[i] = vidaBorn(cat);
    }else if(cat === "c"){
      p.y += p.vy * dt; p.x += p.vy * dt * .22;
      cx.strokeStyle = `rgba(190,215,235,${p.a})`; cx.lineWidth = 1.2 * k; cx.beginPath(); cx.moveTo(p.x * W, p.y * H); cx.lineTo((p.x - p.l * .22) * W, (p.y - p.l) * H); cx.stroke();
      if(p.y > 1.1) P[i] = vidaBorn(cat);
    }else if(cat === "h"){
      p.y += p.vy * dt; p.w += dt * p.s;
      cx.save(); cx.translate((p.x + Math.sin(p.w) * .03) * W, p.y * H); cx.rotate(p.w); cx.fillStyle = p.c; cx.globalAlpha = .85;
      cx.fillRect(-p.r * k, -p.r * k * .45, p.r * k * 2, p.r * k * .9); cx.restore();
      if(p.y > 1.06) P[i] = vidaBorn(cat);
    }else{
      p.w += dt * p.s;
      const tw = Math.max(0, Math.sin(p.w)), x = p.x * W, y = p.y * H, R = p.r * k * (.6 + tw);
      cx.fillStyle = `rgba(255,240,190,${tw * .9})`; cx.beginPath();
      cx.moveTo(x, y - R * 2); cx.quadraticCurveTo(x, y, x + R * 2, y); cx.quadraticCurveTo(x, y, x, y + R * 2); cx.quadraticCurveTo(x, y, x - R * 2, y); cx.quadraticCurveTo(x, y, x, y - R * 2); cx.fill();
      if(tw === 0 && Math.random() < .02) P[i] = vidaBorn(cat);
    }
  }
  cx.globalCompositeOperation = "source-over"; cx.globalAlpha = 1;
  // Terror: de vez en cuando la luz falla
  if(cat === "t"){
    if(VIDA.flick <= 0 && Math.random() < dt * .22) VIDA.flick = .28;
    if(VIDA.flick > 0){ VIDA.flick -= dt; cx.fillStyle = `rgba(4,2,8,${Math.sin(VIDA.flick * 60) > 0 ? .55 : .2})`; cx.fillRect(0, 0, W, H); }
  }
}
function pjThumb(p){
  return `<span class="pj-thumb c-${p.cat}">${p.img ? `<img src="${pjSrc(p)}" alt="" loading="lazy" decoding="async">` : `<b>${esc(pjInitials(p.n))}</b>`}</span>`;
}
const pjPool = cat => PJ.list.filter(p => cat === "all" || p.cat === cat);
/* n personajes del mazo: primero los que tienen retrato, luego los del arranque y luego por notoriedad */
function pjDraw(pool, n){
  const a = shuffle(pool.filter(p => p.img)), b = shuffle(pool.filter(p => !p.img && p.arr));
  const c = shuffle(pool.filter(p => !p.img && !p.arr)).sort((x, y) => y.noto - x.noto);
  return shuffle(a.concat(b, c).slice(0, n).map(p => p.id));
}

/* ---------- Clasificación de personajes (servidor) ---------- */
async function pjFetchRank(force){
  if(!force && Date.now() - PJ.rkAt < 10000) return;
  PJ.rkAt = Date.now();
  try{
    const r = await fetch("/api/pj"); if(!r.ok) return;
    const d = await r.json();
    if(d && Array.isArray(d.g)){ PJ.rk = d; lsSet("mr.pjrk", d); if(S.view === "pj" || S.view === "pjrank") render(true); }
  }catch(e){}
}
function pjRankList(kind, cat){
  const rows = PJ.rk && Array.isArray(PJ.rk[kind]) ? PJ.rk[kind] : [];
  return rows.filter(r => Array.isArray(r) && PJ.by[r[0]] && (cat === "all" || PJ.by[r[0]].cat === cat))
    .map(r => ({id:r[0], elo:+r[1] || 1500, w:+r[2] || 0, l:+r[3] || 0, t:+r[4] || 0})).sort((a, b) => adjElo(b) - adjElo(a) || b.w - a.w);
}
function pjMbcRow(id){
  const rows = PJ.rk && Array.isArray(PJ.rk.m) ? PJ.rk.m : [];
  const r = rows.find(x => Array.isArray(x) && x[0] === id);
  return r ? [+r[1] || 0, +r[2] || 0, +r[3] || 0] : [0, 0, 0];
}
function pjMbcList(role, cat){
  const rows = PJ.rk && Array.isArray(PJ.rk.m) ? PJ.rk.m : [];
  return rows.filter(r => Array.isArray(r) && PJ.by[r[0]] && PJ.by[r[0]].mbc && (cat === "all" || PJ.by[r[0]].cat === cat)).map(r => {
    const c = [+r[1] || 0, +r[2] || 0, +r[3] || 0], n = c[0] + c[1] + c[2];
    return {id:r[0], n, c, pct:n ? Math.round(100 * c[role] / n) : 0};
  }).filter(x => x.n > 0).sort((a, b) => b.pct - a.pct || b.n - a.n);
}
function pjMbcGot(m){
  if(!PJ.rk || typeof PJ.rk !== "object") PJ.rk = {g:[], p:[], m:[]};
  if(!Array.isArray(PJ.rk.m)) PJ.rk.m = [];
  m.forEach(r => { if(!Array.isArray(r)) return; const i = PJ.rk.m.findIndex(x => x[0] === r[0]); if(i >= 0) PJ.rk.m[i] = r; else PJ.rk.m.push(r); });
  lsSet("mr.pjrk", PJ.rk);
  if(S.view === "mbc" && S.mbc && S.mbc.phase === "reveal") render(true);
}
/* Cola de envíos (torneos y rondas de Matar, besar o casar): si no hay conexión, se suben al volver */
let PJQ = lsGet("mr.pjq", {}); if(!PJQ || typeof PJQ !== "object" || Array.isArray(PJQ)) PJQ = {};
let pjWriting = false;
function pjQueue(key, url, body){ PJQ[key] = {url, body}; lsSet("mr.pjq", PJQ); pjFlush(); }
async function pjFlush(){
  if(pjWriting) return; pjWriting = true;
  try{
    for(let tries = 0; tries < 30; tries++){
      const ks = Object.keys(PJQ); if(!ks.length) break;
      const k = ks[0], it = PJQ[k];
      let res;
      try{ res = await fetch(it.url, {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(it.body)}); }catch(e){ retryLater("pj", pjFlush); break; }
      if(res.status === 429){ retryLater("pj", pjFlush); break; }
      if(res.status >= 500){ retryLater("pj", pjFlush); break; }
      retryOk("pj");
      if(PJQ[k] === it){ delete PJQ[k]; lsSet("mr.pjq", PJQ); }
      if(res.ok){ const d = await res.json().catch(() => null); if(d && Array.isArray(d.m)) pjMbcGot(d.m); PJ.rkAt = 0; }
    }
  }finally{ pjWriting = false; }
}
window.addEventListener("online", () => pjFlush());

/* ---------- Portada de Personajes ---------- */
S.pjSetup = Object.assign({kind:"g", cat:"all", size:16}, lsGet("mr.pjsetup", {}), {room:false});
S.mbcSetup = Object.assign({who:"t", cat:"all", rounds:10}, lsGet("mr.mbcsetup", {}), {room:false});
S.pjRank = {tab:"g", cat:"all", role:2};
function pjTop3(kind){
  const r = pjRankList(kind, "all").slice(0, 3);
  return r.length ? `<div class="t3">${r.map((s, i) => { const p = PJ.by[s.id]; return `<span class="t3-row"><b class="t3-pos">${i+1}</b>${pjThumb(p)}<span class="t3-main"><span class="t3-title">${esc(p.n)}</span><span class="t3-sub">${esc(p.f)}</span></span></span>`; }).join("")}</div>` : `<p class="empty">Todavía sin votos.</p>`;
}
VIEWS.pj = {
  top: () => `<button class="icon-btn" data-act="home" aria-label="Volver a movieRetos">${I.back}</button><h1 class="tb-title"><span class="tb-sub">movieRetos · edición de pruebas</span>Personajes</h1>`,
  body(){
    if(!pjNeed()) return pjLoadingHTML();
    const g = lsGet("mr.pjcur", null), resumable = g && g.round && !g.champion && Array.isArray(g.duels);
    const n = PJ.list.filter(p => p.img).length;
    return `<section class="pj-home">
      <div class="pj-hero"><span class="beta-tag">Beta</span><h2 class="pj-title">Personajes de cine</h2>
        <p class="tagline">Héroes, villanos y secundarios de culto. Elige a tu favorito, haz que se peleen o decide su destino.</p></div>
      ${resumable ? `<button class="resume" data-act="pj-resume"><span style="flex:1"><b>Continuar la batalla</b><span>${esc(PJ_KIND[g.kind] ? PJ_KIND[g.kind].q : "")} · ${g.duels.length} de ${g.size-1} duelos</span></span>${I.chev}</button>` : ""}
      <div class="pj-modes">
        <button class="pj-mode m-g" data-act="pj-setup" data-k="g"><span class="pj-mode-ico">${PJI.heart}</span><span><b>¿Quién te gusta más?</b><small>Duelos hasta coronar a tu favorito</small></span></button>
        <button class="pj-mode m-p" data-act="pj-setup" data-k="p"><span class="pj-mode-ico">${PJI.bolt}</span><span><b>¿Quién ganaría una pelea?</b><small>Dos personajes, solo uno queda en pie</small></span></button>
        <button class="pj-mode m-mbc" data-act="go" data-to="mbcsetup"><span class="pj-mode-ico">${PJI.trio}</span><span><b>Matar, besar o casar</b><small>Tres personajes, tres destinos</small></span></button>
      </div>
      <button class="alb-entra" data-act="go" data-to="pjalbum"><span class="alb-entra-ico" aria-hidden="true">${PJI.trio}</span>
        <span class="multi-txt"><b>Tu álbum de cromos</b><span>${albumCuenta() ? `Llevas ${albumCuenta()} de ${n}. Faltan ${Math.max(0, n - albumCuenta())}` : "El campeón y el finalista de cada batalla se pegan aquí"}</span></span>${I.chev}</button>
      <div class="pj-cols">
        <div class="multi">
          <span class="multi-ico" aria-hidden="true">${I.phones}</span>
          <span class="multi-txt"><b>Varios móviles</b><span>Cada uno vota desde el suyo</span><button class="link" data-act="sala-help">¿Cómo funciona?</button></span>
          <button class="btn secondary" data-act="go" data-to="join">Unirme</button>
        </div>
        <div class="panel">
          <div class="panel-head"><h2>Clasificación</h2><button class="link" data-act="go" data-to="pjrank">Ver entera</button></div>
          <div class="pj-top2"><div><span class="field-label">${PJ_KIND.g.rank}</span>${pjTop3("g")}</div><div><span class="field-label">${PJ_KIND.p.rank}</span>${pjTop3("p")}</div></div>
        </div>
      </div>
      <p class="hint pj-note">Edición de pruebas: ${n} personajes ya tienen retrato y el resto sale con su ficha. Los votos van a una clasificación aparte de la de películas y puede reiniciarse.</p>
      <p class="hint pj-note">Los retratos son ilustraciones originales de movieRetos. Los personajes son de sus titulares y este proyecto no está afiliado a ningún estudio. <a href="/legal#derechos">Más</a></p>
      <button class="link" data-act="home" style="margin:0 auto">Volver a las películas</button>
    </section>`;
  },
  mount(){ pjFetchRank(); pjFlush(); }
};

/* ---------- Batalla de personajes: preparar ---------- */
VIEWS.pjsetup = {
  top: () => topBack("Batalla de personajes", "Personajes · beta", "pj-back"),
  body(){
    if(!pjNeed()) return pjLoadingHTML();
    const su = S.pjSetup, pool = pjPool(su.cat), max = pool.length, drawn = pool.filter(p => p.img).length;
    while(su.size > max && su.size > 8) su.size /= 2;
    const cats = [["all", "Todos"]].concat(Object.entries(PJ_CATS));
    return `<section class="setup">
      <div><span class="field-label">Modalidad</span><div class="mode-pick">
        <button data-act="pj-kind" data-v="g" aria-pressed="${su.kind === "g"}"><b>¿Quién te gusta más?</b><span>Votáis a vuestro favorito. Pasa de ronda el que más guste.</span></button>
        <button data-act="pj-kind" data-v="p" aria-pressed="${su.kind === "p"}"><b>¿Quién ganaría una pelea?</b><span>Votáis quién quedaría en pie. Pasa de ronda el más duro.</span></button>
      </div></div>
      <div><span class="field-label">Categoría</span>
        <div class="chips">${cats.map(([k, n]) => `<button class="chip" data-act="pj-cat" data-v="${k}" aria-pressed="${su.cat === k}">${esc(n)}</button>`).join("")}</div>
        <p class="hint" style="margin-top:8px">${max} personajes, ${drawn} con retrato. Salen primero los que tienen retrato; el resto, con su ficha.</p></div>
      <div><span class="field-label">Personajes en el torneo</span>
        <div class="chips">${PJ_SIZES.map(n => `<button class="chip" data-act="pj-size" data-v="${n}" aria-pressed="${su.size === n}" ${n > max ? "disabled" : ""}>${n}<small>${minutes(n)}</small></button>`).join("")}</div></div>
      <div><span class="field-label">¿Cómo vais a votar?</span>
        <div class="mode-pick">
          <button data-act="pj-vote" data-v="hand" aria-pressed="${!su.room}"><b>A mano alzada</b><span>Una sola pantalla. Votáis levantando la mano y tocáis al que gane.</span></button>
          <button data-act="pj-vote" data-v="phones" aria-pressed="${!!su.room}"><b>Cada uno con su móvil</b><span>Código de sala y QR. Todos votáis desde vuestro teléfono.</span></button>
        </div>
        ${salaPanelHTML(!!su.room)}</div>
      <button class="btn primary" data-act="pj-start">Empezar · ${su.size} personajes · ${minutes(su.size)}</button>
    </section>`;
  }
};
function pjStart(){
  const su = S.pjSetup, pool = pjPool(su.cat);
  if(pool.length < 8){ toast("No hay personajes suficientes en esta categoría"); return; }
  let size = su.size; while(size > pool.length && size > 8) size /= 2;
  const g = {id:uid(), key:newKey(), at:Date.now(), kind:su.kind === "p" ? "p" : "g", cat:su.cat, size, round:pjDraw(pool, size), next:[], idx:0, duels:[], stack:[], champion:null, showRound:true};
  if(su.room && SALA.role === "host" && SALA.code) g.sala = {code:SALA.code, key:SALA.key};
  lsSet("mr.pjsetup", {kind:su.kind, cat:su.cat, size:su.size});
  S.pjg = g; pjSave(); cuenta("pj.inicio"); go("pjduel");
}
function pjSave(){ if(S.pjg) lsSet("mr.pjcur", S.pjg); }
function pjPersist(){
  const g = S.pjg; if(!g) return;
  if(g.duels.length || g.sent){ g.sent = true; pjQueue(g.id, "/api/pj/torneo", {id:g.id, key:g.key, at:g.at, kind:g.kind, size:g.size, duels:g.duels.slice()}); }
}
const pjPair = g => [g.round[g.idx*2], g.round[g.idx*2+1]];
const pjKey = g => g ? g.id + ":" + g.duels.length + (g.vtry ? "." + g.vtry : "") + (g.vn ? "~" + g.vn : "") : "";

/* ---------- Batalla de personajes: duelo ---------- */
VIEWS.pjduel = {
  fixed: true,
  top(){
    const g = S.pjg; if(!g) return "";
    const n = g.round.length;
    return `<button class="icon-btn" data-act="pj-quit" aria-label="Salir de la batalla">${I.x}</button>
      <h1 class="tb-title"><span class="tb-sub osd">▶ ${esc(PJ_KIND[g.kind].short)} · duelo ${g.idx+1}/${n/2}</span>${esc(roundName(n))}</h1>
      ${salaChip(g.sala)}
      <button class="icon-btn fs-btn" data-act="fullscreen" aria-label="Pantalla completa">${I.fs}</button>`;
  },
  body(){
    if(!pjNeed()) return pjLoadingHTML();
    const g = S.pjg;
    if(!g){ setTimeout(() => go("pj"), 0); return ""; }
    const [a, b] = pjPair(g), pa = PJ.by[a], pb = PJ.by[b];
    if(!pa || !pb){ setTimeout(() => go("pj"), 0); return ""; }
    const st = SALA.state;
    const mine = g.sala && st && st.open && st.duel && st.duel.id === pjKey(g) && st.you ? st.you.vote : null;
    const pct = Math.round(g.duels.length / (g.size - 1) * 100);
    return `<div class="pj-stage">
      <p class="pj-q">${esc(PJ_KIND[g.kind].q)}</p>
      <section class="pj-duel${g.kind === "p" ? " pelea" : ""}">
        <button class="pj-pick ${mine === 0 ? "mine" : ""}" data-act="pj-pick" data-side="0" aria-label="Elegir a ${esc(pa.n)}">${pjCardHTML(pa, {nota:true})}<span class="stamp" aria-hidden="true"></span></button>
        <div class="vs" aria-hidden="true">VS</div>
        <button class="pj-pick ${mine === 1 ? "mine" : ""}" data-act="pj-pick" data-side="1" aria-label="Elegir a ${esc(pb.n)}">${pjCardHTML(pb, {mirror:true, nota:true})}<span class="stamp" aria-hidden="true"></span></button>
        <span class="pj-boom" aria-hidden="true"></span>
      </section>
    </div>
    <footer class="duel-bar pj-bar">
      ${g.sala ? pjVoteBarHTML(pjKey(g), "duel") : `<p class="neon-hint" style="font-size:16px"><span class="pj-arr" aria-hidden="true"></span> Toca ${g.kind === "p" ? "al que gane" : "al que más te guste"} <span class="pj-arr" aria-hidden="true"></span></p>`}
      <div class="duel-actions">
        <button class="pill-btn" data-act="pj-undo" ${g.stack.length ? "" : "disabled"}>${I.undo}Deshacer</button>
        <span class="duel-count">${g.duels.length}/${g.size-1}</span>
        <button class="pill-btn" data-act="pj-tie">${I.coin}Moneda</button>
      </div>
      <div class="progress" aria-label="Progreso del torneo"><i style="width:${pct}%"></i></div>
    </footer>`;
  },
  mount(){
    const g = S.pjg; if(!g || !PJ.list) return;
    vidaMount();
    if(g.sala){
      if(SALA.role !== "host" || SALA.code !== g.sala.code) salaStart("host", g.sala.code, {key:g.sala.key});
      if(!g.showRound) pjSendDuel();
    }
    if(g.showRound){ g.showRound = false; pjSave(); pjShowRound(g); }
  }
};
function pjShowRound(g){
  const n = g.round.length, start = !g.duels.length;
  const from = g.cat === "all" ? "de todas las categorías" : "de " + PJ_CATS[g.cat];
  const body = start
    ? `<p class="round-intro">${n} personajes ${esc(from)}, elegidos al azar.</p><p class="round-left">${n/2} ${n/2 === 1 ? "duelo" : "duelos"}</p>`
    : `<p class="round-left">Quedan ${n} · ${n/2} ${n/2 === 1 ? "duelo" : "duelos"}</p><span class="round-sub">${g.kind === "p" ? "Siguen en pie" : "Clasificados"}</span>
       ${n <= 64 ? `<div class="survivors">${g.round.map(id => `<span class="pjs c-${id[1]}">${esc(PJ.by[id].n)}</span>`).join("")}</div>` : ""}`;
  $("#layer").innerHTML = `<div class="overlay" role="dialog" aria-modal="true" aria-label="${esc(roundName(n))}"><div class="round-card">
    <span class="round-eyebrow">${start ? esc(PJ_KIND[g.kind].q) : "Siguiente ronda"}</span>
    <h2 class="round-name">${esc(roundName(n))}</h2>
    ${body}
    <p class="hint">${g.sala ? "Cada uno vota desde su móvil, y tú también tocando una carta. No pasa al siguiente duelo hasta que votan todos." : g.kind === "p" ? "Votad a mano alzada quién ganaría y tocad al ganador. El otro queda K.O." : "Votad a mano alzada y tocad al que más os guste. El otro queda fuera."}</p>
    <button class="btn primary" data-act="pj-round-go">${n === 2 ? "¡Que empiece la final!" : "Empezar ronda"}</button>
  </div></div>`;
}
function pjSendDuel(){
  const g = S.pjg; if(!g || !g.sala || SALA.role !== "host" || g.champion) return;
  const [a, b] = pjPair(g);
  salaSend({t:"duel", id:pjKey(g), a, b, label:(g.kind === "p" ? "¿Quién ganaría? · " : "¿Quién te gusta más? · ") + roundShort(g.round.length), idx:g.idx+1, total:g.round.length/2, mixed:false, secs:0});
}
function pjPick(side){
  const g = S.pjg; if(!g || S.busy || g.champion) return;
  const [a, b] = pjPair(g);
  const w = side === 0 ? a : b, l = side === 0 ? b : a;
  S.busy = true;
  if(g.sala && SALA.role === "host") salaSend({t:"result", id:pjKey(g), w});
  const els = document.querySelectorAll(".pj-pick");
  if(els.length === 2){
    els[side].classList.add("win"); els[1-side].classList.add("lose");
    els[side].querySelector(".stamp").textContent = PJ_KIND[g.kind].win;
    els[1-side].querySelector(".stamp").textContent = PJ_KIND[g.kind].lose;
  }
  vibrate(18); sfx("pick");
  // En «¿Quién ganaría una pelea?» el que gana embiste y el otro sale despedido (el CSS, con .pelea.golpe)
  const pelea = g.kind === "p" && els.length === 2 && !reduceMotion();
  if(pelea){ const d = els[0].closest(".pj-duel"); if(d) d.classList.add("golpe"); setTimeout(() => { if(S.pjg === g && S.view === "pjduel"){ sfx("golpe"); vibrate(45); } }, 300); }
  g.vtry = 0; clearInterval(resT);
  g.stack.push(JSON.stringify({round:g.round, next:g.next, idx:g.idx, n:g.duels.length, champion:g.champion}));
  if(g.stack.length > 25) g.stack.shift();
  g.duels.push(w + ">" + l); g.next.push(w); g.idx++;
  if(g.idx*2 >= g.round.length){
    if(g.next.length === 1) g.champion = g.next[0];
    else { g.round = shuffle(g.next); g.next = []; g.idx = 0; g.showRound = true; }
  }
  pjSave(); pjPersist();
  setTimeout(() => { S.busy = false; if(S.pjg !== g || S.view !== "pjduel") return; if(g.champion) go("pjchamp"); else render(); }, reduceMotion() ? 250 : (pelea ? 1250 : 720));
}
function pjTap(side){
  const g = S.pjg; if(!g || S.busy || g.champion) return;
  if(!g.sala) return pjPick(side);
  const st = SALA.state;
  const how = salaTapClosed(st, pjKey(g));
  if(how === "result"){ S.pjResShown = null; pjOnState(); return; }
  if(how === "pick") return pjPick(side);
  if(!st || !st.open || !st.duel || st.duel.id !== pjKey(g)){ pjSendDuel(); toast(salaOpen() ? "Espera: se está mandando el duelo" : "Reconectando con la sala…"); return; }
  salaSend({t:"hostvote", id:st.duel.id, c:side}); vibrate(15); sfx("pick");
}
function pjUndo(){
  const g = S.pjg; if(!g || !g.stack.length || S.busy) return;
  const prev = JSON.parse(g.stack.pop());
  if(g.champion) albumDespega(g);   // el campeón y el finalista de esta batalla se despegan
  g.round = prev.round; g.next = prev.next; g.idx = prev.idx; g.champion = prev.champion || null;
  g.duels = g.duels.slice(0, prev.n); g.showRound = false; g.vtry = 0; g.vn = (g.vn || 0) + 1;
  pjSave(); pjPersist();
  if(S.view !== "pjduel") go("pjduel"); else render();
}
function pjCoin(){
  const g = S.pjg; if(!g) return;
  const [a, b] = pjPair(g), res = rnd(2);
  openSheet(`<h2>A cara o cruz</h2><p class="lead">Cara: ${esc(PJ.by[a].n)}. Cruz: ${esc(PJ.by[b].n)}.</p>
    <div class="coin-stage"><div class="coin ${res === 0 ? "spin-a" : "spin-b"}"><div class="coin-face">${esc(PJ.by[a].n)}</div><div class="coin-face back">${esc(PJ.by[b].n)}</div></div></div>`);
  sfx("coin");
  const key = pjKey(g);
  setTimeout(() => { if(S.pjg !== g || pjKey(g) !== key || !document.querySelector("#layer .coin")) return; closeSheet(); pjPick(res); }, reduceMotion() ? 600 : 2100);
}
/* Barra de votos de la sala en la pantalla principal (duelo de personajes y Matar, besar o casar) */
function pjVoteBarHTML(liveId, kind){
  const st = SALA.state;
  if(SALA.err === "cupo") return `<div id="votebar" class="votebar"><span class="hint">${esc(JOIN_ERR.cupo)}</span></div>`;
  if(!salaOpen() || !st) return `<div id="votebar" class="votebar"><span class="hint">Reconectando la sala ${esc(SALA.code || "")}…</span>${SALA.retry >= 2 ? ` <button class="link" data-act="net-why">¿Por qué?</button>` : ""}</div>`;
  const players = st.players || [];
  const live = kind === "mbc" ? !!(st.mbc && st.mbc.id === liveId) : !!(st.duel && st.duel.id === liveId);
  const voted = players.filter(p => p.voted).length;
  const count = !live ? "Mandando…" : `Han ${kind === "mbc" ? "elegido" : "votado"} ${voted} de ${players.length}`;
  const row = p => `<span class="chip-name ${live && p.voted ? "on" : ""} ${p.on ? "" : "off"}">${live ? (p.voted ? "✓ " : "… ") : ""}${esc(p.name)}${p.on ? "" : " · sin conexión"}${!p.host && !p.on ? `<button class="chip-x" data-act="sala-kick" data-pid="${esc(p.pid)}" aria-label="Sacar a ${esc(p.name)} de la sala">×</button>` : ""}</span>`;
  return `<div id="votebar" class="votebar"><div class="vb-top"><span class="vb-count">${count}</span></div>
    <div class="sala-players">${players.map(row).join("")}</div>
    ${live && st.open && voted > 0 && voted < players.length ? `<button class="btn secondary" data-act="sala-close" style="height:44px">Cerrar ya</button>` : ""}</div>`;
}
function pjOnState(){
  const g = S.pjg, st = SALA.state;
  if(!g || !g.sala || S.busy || g.champion || !st || !st.result || st.result.final || !st.duel || st.duel.id !== pjKey(g)) return;
  const [a, b] = pjPair(g); if(st.duel.a !== a || st.duel.b !== b) return;
  if(S.pjResShown === st.duel.id) return;
  S.pjResShown = st.duel.id;
  const res = st.result, names = res.names || [[], []];
  const row = (i, id) => `<div class="res-row ${res.w === id ? "win" : ""}"><b>${esc(PJ.by[id].n)}<em>${res.votes[i]} ${res.votes[i] === 1 ? "voto" : "votos"}</em></b><span>${names[i].length ? names[i].map(esc).join(", ") : "Nadie"}</span></div>`;
  const rows = row(0, a) + row(1, b) + (res.missed && res.missed.length ? `<p class="hint">Sin votar a tiempo: ${res.missed.map(esc).join(", ")}</p>` : "");
  if(!res.w){
    openSheet(`<h2>${res.votes[0] + res.votes[1] ? "Empate a " + res.votes[0] : "Nadie ha votado"}</h2>${rows}
      <div class="btn-row" style="margin-top:12px"><button class="btn secondary" data-act="pj-revote">Repetir la votación</button><button class="btn primary" data-act="pj-tie">Lanzar una moneda</button></div>`);
    return;
  }
  const side = res.w === a ? 0 : 1;
  sfx("point");
  openSheet(`<h2>${g.kind === "p" ? "Gana" : "Se queda"} ${esc(PJ.by[res.w].n)}</h2><p class="lead">${Math.max(...res.votes)} a ${Math.min(...res.votes)}. Así ha votado cada uno:</p>
    ${rows}
    <div class="btn-row" style="margin-top:12px"><button class="btn secondary" data-act="res-wait">Esperad, que hay debate</button><button class="btn primary" data-act="pj-res-next" data-side="${side}" id="res-next">Siguiente duelo</button></div>`);
  let n = 8;
  const tick = () => { const btn = $("#res-next"); if(!btn){ clearInterval(resT); return; } if(n <= 0){ clearInterval(resT); PJA["pj-res-next"](btn); return; } btn.textContent = `Siguiente duelo · ${n}`; n--; };
  clearInterval(resT); tick(); resT = setInterval(tick, 1000);
}
function pjSalaApply(){
  const g = S.pjg, st = SALA.state; if(!g || !g.sala) return;
  const bar = $("#votebar"); if(bar) bar.outerHTML = pjVoteBarHTML(pjKey(g), "duel");
  if(st && (!st.duel || st.duel.id !== pjKey(g)) && !$(".overlay") && !S.busy && !g.champion) pjSendDuel();
  const mine = st && st.open && st.duel && st.duel.id === pjKey(g) && st.you ? st.you.vote : null;
  document.querySelectorAll(".pj-pick").forEach((el, i) => el.classList.toggle("mine", mine === i));
}

/* ---------- Batalla de personajes: campeón ---------- */
VIEWS.pjchamp = {
  top: () => `<button class="icon-btn" data-act="pj-back" aria-label="Volver">${I.back}</button><h1 class="tb-title"><span class="tb-sub">${S.pjg ? esc(PJ_KIND[S.pjg.kind].q) + " · " + S.pjg.size + " personajes" : ""}</span>Fin de la batalla</h1>`,
  body(){
    if(!pjNeed()) return pjLoadingHTML();
    const g = S.pjg; if(!g || !g.champion){ setTimeout(() => go("pj"), 0); return ""; }
    albumPega(g);
    const c = PJ.by[g.champion];
    const path = g.duels.filter(d => d.startsWith(g.champion + ">")).map(d => d.split(">")[1]);
    let n = g.size; const rounds = path.map(() => { const r = roundShort(n); n /= 2; return r; });
    return `<section class="champ">
      <span class="champ-eyebrow">${esc(PJ_KIND[g.kind].champ)}</span>
      <h1>${esc(c.n)}</h1>
      <div class="pj-champ-card">${pjCardHTML(c)}</div>
      <div><span class="field-label" style="text-align:left">Su camino</span>
        <ol class="path">${path.map((id, i) => `<li><span class="rd">${esc(rounds[i])}</span><span class="who">${PJ_KIND[g.kind].beat} <b>${esc(PJ.by[id].n)}</b></span></li>`).join("")}</ol></div>
      ${albumAvisoHTML(g)}
      <button class="btn gold" data-act="pj-share">Compartir</button>
      <div class="btn-row"><button class="btn secondary" data-act="go" data-to="pjrank">Clasificación</button><button class="btn primary" data-act="pj-again">Otra batalla</button></div>
      <button class="link" data-act="pj-undo" style="margin:0 auto">Deshacer el último duelo</button>
    </section>`;
  },
  mount(){ if(!S.pjg || !S.pjg.champion) return; pjVideoMount(); vidaMount(); confetti(); sfx("win"); lsDel("mr.pjcur"); if(S.pjg.sala && SALA.role === "host") salaSend({t:"champ", id:S.pjg.champion}); }
};

/* ---------- Clasificación de personajes ---------- */
VIEWS.pjrank = {
  top: () => topBack("Clasificación", "Personajes · beta", "pj-back"),
  body(){
    if(!pjNeed()) return pjLoadingHTML();
    const R = S.pjRank;
    if(R.tab === "m" && R.cat === "i") R.cat = "all";
    const tabs = [["g", PJ_KIND.g.rank], ["p", PJ_KIND.p.rank], ["m", "Matar, besar o casar"]];
    const cats = [["all", "Todos"]].concat(Object.entries(PJ_CATS).filter(([k]) => R.tab !== "m" || k !== "i"));
    const row = (i, id, val, unit) => { const p = PJ.by[id]; return `<li><div class="row pj-row"><span class="pos">${i+1}</span>${pjThumb(p)}<span class="row-main"><span class="row-title">${esc(p.n)}</span><span class="row-sub">${esc(p.f)} · ${p.y}</span></span><span class="row-val">${val}<small>${unit}</small></span></div></li>`; };
    let list, note;
    if(R.tab === "m"){
      const L = pjMbcList(R.role, R.cat).slice(0, 60);
      note = ["Los que más veces acaban muertos.", "Los que más besos se llevan.", "Con los que más gente se casa."][R.role] + " Porcentaje sobre las veces que han salido.";
      list = L.map((s, i) => row(i, s.id, s.pct + "%", s.n + (s.n === 1 ? " vez" : " veces"))).join("");
    }else{
      const L = pjRankList(R.tab, R.cat).slice(0, 100);
      note = (R.tab === "p" ? "Los que más peleas ganan en «¿Quién ganaría una pelea?»" : "Los que más duelos ganan en «¿Quién te gusta más?»") + ", contando contra quién. Con pocos duelos apenas se mueven.";
      list = L.map((s, i) => row(i, s.id, winPct(s) + "%", s.w + "–" + s.l)).join("");
    }
    return `<section class="rank">
      <div class="tabs" role="tablist">${tabs.map(([k, n]) => `<button role="tab" data-act="pj-tab" data-v="${k}" aria-selected="${R.tab === k}">${esc(n)}</button>`).join("")}</div>
      ${R.tab === "m" ? `<span class="seg-mini" role="group" aria-label="Qué lista">${MBC_R.map((o, i) => `<button data-act="pj-role" data-v="${i}" aria-pressed="${R.role === i}">${["Muertes", "Besos", "Bodas"][i]}</button>`).join("")}</span>` : ""}
      <div class="chips">${cats.map(([k, n]) => `<button class="chip" data-act="pj-rcat" data-v="${k}" aria-pressed="${R.cat === k}">${esc(n)}</button>`).join("")}</div>
      <p class="tab-note">${esc(note)}</p>
      ${list ? `<ol class="rows">${list}</ol>` : `<p class="empty">Todavía no hay votos aquí. Juega una partida y estrena la clasificación.</p>`}
    </section>`;
  },
  mount(){ pjFetchRank(); }
};

/* ---------- Matar, besar o casar ---------- */
const mbcPool = su => PJ.list.filter(p => p.mbc && (su.cat === "all" || p.cat === su.cat) && (su.who === "t" || p.sx === su.who));
VIEWS.mbcsetup = {
  top: () => topBack("Matar, besar o casar", "Personajes · beta", "pj-back"),
  body(){
    if(!pjNeed()) return pjLoadingHTML();
    const su = S.mbcSetup, pool = mbcPool(su), drawn = pool.filter(p => p.img).length;
    const rondas = Math.max(1, Math.min(su.rounds, Math.floor(pool.length / 3)));
    const cats = [["all", "Todas"]].concat(Object.entries(PJ_CATS).filter(([k]) => k !== "i"));
    return `<section class="setup">
      <p class="hint" style="font-size:15px">Salen tres personajes y decides a cuál matas, a cuál besas y con cuál te casas. Uno de cada, sin repetir.</p>
      <div><span class="field-label">¿Con quién?</span>
        <span class="seg-mini seg-wide" role="group" aria-label="Con quién">${[["h", "Chicos"], ["m", "Chicas"], ["t", "Todos"]].map(([k, n]) => `<button data-act="mbc-who" data-v="${k}" aria-pressed="${su.who === k}">${n}</button>`).join("")}</span></div>
      <div><span class="field-label">Categoría</span>
        <div class="chips">${cats.map(([k, n]) => `<button class="chip" data-act="mbc-cat" data-v="${k}" aria-pressed="${su.cat === k}">${esc(n)}</button>`).join("")}</div>
        <p class="hint" style="margin-top:8px">${nPl(pool.length, "personaje", "personajes")}${drawn ? `, ${drawn} con retrato` : ""}. Nunca salen personajes infantiles ni menores de edad.${su.who === "t" ? " Con «Todos» también salen monstruos y criaturas." : ""}</p></div>
      <div><span class="field-label">Rondas</span>
        <div class="chips">${[5, 10, 15].map(n => `<button class="chip" data-act="mbc-rounds" data-v="${n}" aria-pressed="${su.rounds === n}" ${n*3 > pool.length ? "disabled" : ""}>${n}</button>`).join("")}</div></div>
      <div><span class="field-label">¿Cómo jugáis?</span>
        <div class="mode-pick">
          <button data-act="mbc-vote" data-v="solo" aria-pressed="${!su.room}"><b>En esta pantalla</b><span>Decidís juntos o cada uno en su turno.</span></button>
          <button data-act="mbc-vote" data-v="phones" aria-pressed="${!!su.room}"><b>Cada uno con su móvil</b><span>Cada uno elige en secreto. Después se ve qué ha hecho cada cual.</span></button>
        </div>
        ${salaPanelHTML(!!su.room)}</div>
      <button class="btn primary" data-act="mbc-start" ${pool.length >= 3 ? "" : "disabled"}>Empezar · ${nPl(rondas, "ronda", "rondas")}</button>
    </section>`;
  }
};
function mbcStart(){
  const su = S.mbcSetup, pool = mbcPool(su);
  if(pool.length < 3){ toast("No hay personajes suficientes"); return; }
  const rounds = Math.max(1, Math.min(su.rounds, Math.floor(pool.length / 3)));
  const drawn = shuffle(pool.filter(p => p.img)), rest = shuffle(pool.filter(p => !p.img)).sort((a, b) => b.noto - a.noto);
  const deck = shuffle(drawn.concat(rest).slice(0, rounds * 3).map(p => p.id));
  const m = {id:"m" + uid().slice(1), who:su.who, cat:su.cat, rounds, deck, r:0, trio:deck.slice(0, 3), pick:{}, phase:"pick", hist:[]};
  if(su.room && SALA.role === "host" && SALA.code) m.sala = {code:SALA.code, key:SALA.key};
  lsSet("mr.mbcsetup", {who:su.who, cat:su.cat, rounds:su.rounds});
  S.mbc = m; cuenta("mbc.inicio"); go("mbc");
}
const mbcKey = m => m.id + "x" + m.r;
const mbcVec = (trio, pick) => ["k", "b", "c"].map(r => trio.find(id => pick[id] === r));
/* Elegir: cada personaje se queda con una casilla y cada casilla con un personaje. Si eliges dos, la tercera se pone sola. */
function mbcAssign(pick, trio, id, r){
  const prev = pick[id];
  for(const o of trio) if(o !== id && pick[o] === r){ if(prev) pick[o] = prev; else delete pick[o]; }
  pick[id] = r;
  const free = trio.filter(o => !pick[o]);
  if(free.length === 1){ const used = new Set(trio.map(o => pick[o]).filter(Boolean)); const left = ["k", "b", "c"].find(x => !used.has(x)); if(left) pick[free[0]] = left; }
}
/* Una fila por personaje: retrato grande a la izquierda (en el ordenador, apaisado arriba) y, al lado, quién es, una frase y tres botones estrechos */
function mbcPicHTML(p, r){
  return `<div class="mbc-pic c-${p.cat}">${pjArt(p)}${r ? `<span class="mbc-badge r-${r}">${PJI[r]}${MBC_N[r]}</span>` : ""}</div>`;
}
const mbcWhoHTML = (p, nota) => `<b class="mbc-n">${esc(p.n)}</b><span class="mbc-f">${esc(p.f)} <i>(${p.y})</i></span>${p.act ? `<span class="mbc-a">${esc(pjActor(p))}</span>` : ""}${nota && pjNota(p.id) ? `<p class="mbc-nota">${esc(pjNota(p.id))}</p>` : ""}`;
function mbcPickHTML(trio, pick, ctx, locked){
  return `<div class="mbc-trio">${trio.map(id => {
    const p = PJ.by[id], r = pick[id];
    return `<div class="mbc-item ${r ? "has-" + r : ""}">
      ${mbcPicHTML(p, r)}
      <div class="mbc-info">${mbcWhoHTML(p, true)}
        <div class="mbc-roles" role="group" aria-label="Qué haces con ${esc(p.n)}">${MBC_R.map(o => `<button class="mbc-role r-${o.k}" data-act="mbc-role" data-ctx="${ctx}" data-id="${id}" data-r="${o.k}" aria-pressed="${r === o.k}" ${locked ? "disabled" : ""}>${PJI[o.k]}<span>${o.v}</span></button>`).join("")}</div>
      </div>
    </div>`;
  }).join("")}</div>`;
}
/* Resultado de una ronda: en sala, cuántos han elegido cada cosa y quiénes; sin sala, tu elección y lo que ha elegido la gente */
function mbcResultHTML(trio, res, mine, bare){
  return `<div class="mbc-trio res">${trio.map(id => {
    const p = PJ.by[id];
    let lines = "";
    if(bare){}
    else if(res){
      const c = res.n && res.n[id] ? res.n[id] : [0, 0, 0], by = res.by || [];
      lines = MBC_R.map((o, i) => { const who = by.filter(x => x.v && x.v[i] === id).map(x => esc(x.name)); return `<div class="mbc-line r-${o.k}">${PJI[o.k]}<b>${o.n} · ${c[i]}</b><span>${who.join(", ")}</span></div>`; }).join("");
    }else{
      const c = pjMbcRow(id), n = c[0] + c[1] + c[2];
      lines = n ? MBC_R.map((o, i) => `<div class="mbc-line r-${o.k}">${PJI[o.k]}<b>${o.n}</b><span class="mbc-bar"><i style="width:${Math.round(100 * c[i] / n)}%"></i></span><em>${Math.round(100 * c[i] / n)}%</em></div>`).join("") + `<p class="hint">Lo que ha elegido la gente (${n} ${n === 1 ? "vez" : "veces"})</p>` : `<p class="hint">Todavía nadie más lo ha tenido delante.</p>`;
    }
    const r = mine ? ["k", "b", "c"][mine.indexOf(id)] : null;
    return `<div class="mbc-item">
      ${mbcPicHTML(p, r)}
      <div class="mbc-info">${mbcWhoHTML(p, bare)}<div class="mbc-lines">${lines}</div></div></div>`;
  }).join("")}</div>`;
}
VIEWS.mbc = {
  top(){
    const m = S.mbc; if(!m) return "";
    return `<button class="icon-btn" data-act="mbc-quit" aria-label="Salir">${I.x}</button>
      <h1 class="tb-title"><span class="tb-sub osd">▶ ${m.phase === "end" ? "Fin" : "Ronda " + (m.r + 1) + " de " + m.rounds}</span>Matar, besar o casar</h1>${salaChip(m.sala)}`;
  },
  body(){
    if(!pjNeed()) return pjLoadingHTML();
    const m = S.mbc; if(!m){ setTimeout(() => go("pj"), 0); return ""; }
    if(m.phase === "end") return mbcEndHTML(m);
    const st = SALA.state, key = mbcKey(m);
    const res = m.sala && st && st.mres && st.mres.id === key ? st.mres : null;
    const sent = m.sent === key;
    const full = m.trio.every(id => m.pick[id]);
    const last = m.r + 1 >= m.rounds;
    let main, foot;
    if(res || m.phase === "reveal"){
      main = mbcResultHTML(m.trio, res, (m.sala ? sent : m.phase === "reveal") ? mbcVec(m.trio, m.pick) : null);   // sin sala también se ve lo que has elegido
      foot = `<button class="btn primary" data-act="mbc-next">${last ? "Ver el resumen" : "Siguiente ronda"}</button>`;
    }else{
      main = mbcPickHTML(m.trio, m.pick, "h", m.sala && sent);
      foot = m.sala
        ? `${pjVoteBarHTML(key, "mbc")}${sent ? `<p class="hint" style="text-align:center">Elegido. Cuando elijan todos, se ve qué ha hecho cada uno.</p>` : `<button class="btn primary" data-act="mbc-ok" data-ctx="h" ${full ? "" : "disabled"}>${full ? "Elegir" : "Elige una casilla para cada uno"}</button>`}`
        : `<button class="btn primary" data-act="mbc-ok" data-ctx="h" ${full ? "" : "disabled"}>${full ? "Elegir" : "Elige una casilla para cada uno"}</button>`;
    }
    return `<section class="mbc">
      <p class="pj-q mbc-q">¿A quién matas, a quién besas y con quién te casas?</p>
      ${main}
      <div class="mbc-foot">${foot}</div>
    </section>`;
  },
  mount(){
    const m = S.mbc; if(!m || !m.sala || m.phase === "end") return;
    if(SALA.role !== "host" || SALA.code !== m.sala.code) salaStart("host", m.sala.code, {key:m.sala.key});
    mbcSend();
  }
};
function mbcSend(){
  const m = S.mbc; if(!m || !m.sala || SALA.role !== "host" || m.phase === "end") return;
  const st = SALA.state;
  if(st && st.mbc && st.mbc.id === mbcKey(m)) return;
  salaSend({t:"mbc", id:mbcKey(m), trio:m.trio, idx:m.r + 1, total:m.rounds, who:m.who, secs:0});
}
function mbcSalaApply(){
  const m = S.mbc; if(!m || !m.sala || m.phase === "end") return;
  const st = SALA.state;
  if(st && (!st.mbc || st.mbc.id !== mbcKey(m))) mbcSend();
  render(true);
}
function mbcEndHTML(m){
  const rows = m.hist.map((h, i) => `<li class="mbc-sum"><span class="rd">Ronda ${i + 1}</span>${MBC_R.map((o, j) => `<span class="mbc-chip r-${o.k}">${PJI[o.k]}${esc(PJ.by[h.v[j]] ? PJ.by[h.v[j]].n : "")}</span>`).join("")}</li>`).join("");
  return `<section class="champ mbc-end">
    <span class="champ-eyebrow">Fin de la partida</span>
    <h1>Tus decisiones</h1>
    ${rows ? `<ol class="path">${rows}</ol>` : `<p class="empty">No has elegido en ninguna ronda.</p>`}
    <button class="btn gold" data-act="mbc-share">Compartir</button>
    <div class="btn-row"><button class="btn secondary" data-act="pj-rank-m">Clasificación</button><button class="btn primary" data-act="go" data-to="mbcsetup">Otra partida</button></div>
  </section>`;
}
/* Jugador en la sala: elige en su móvil, en secreto */
function salaMbcHTML(st){
  const mb = st.mbc;
  if(!PJ.list) return pjSalaWait();
  if(!mb.trio.every(id => PJ.by[id])) return `<div class="cr-center"><p class="neon-hint">Actualiza la página</p></div>`;
  if(!SALA.mbcPick || SALA.mbcPick.id !== mb.id) SALA.mbcPick = {id:mb.id, pick:{}};
  const P = SALA.mbcPick;
  const mine = st.you && Array.isArray(st.you.vote) ? st.you.vote : null;
  const res = st.mres && st.mres.id === mb.id && !st.open ? st.mres : null;
  const head = `<div class="vote-head"><p class="neon-hint">Matar, besar o casar · ronda ${mb.idx} de ${mb.total}</p></div>`;
  if(res) return `${head}<div class="mbc-scroll">${mbcResultHTML(mb.trio, res, mine)}</div><p class="vote-status">Mira la pantalla principal para seguir</p>`;
  if(mine){
    const left = Math.max(0, (st.players || []).length - (st.nvotes || 0));
    return `${head}<div class="mbc-scroll">${mbcResultHTML(mb.trio, null, mine, true)}</div><p class="vote-status">Elegido. ${left === 1 ? "Falta 1" : `Faltan ${left}`} por elegir</p>`;
  }
  if(!st.open) return `${head}<div class="cr-center"><h2 class="cr-big" style="font-size:34px">Ronda cerrada</h2><p class="cr-lead">Mira la pantalla principal.</p></div>`;
  const full = mb.trio.every(id => P.pick[id]);
  return `${head}<div class="mbc-scroll">${mbcPickHTML(mb.trio, P.pick, "p", false)}</div>
    <button class="btn primary" data-act="mbc-ok" data-ctx="p" ${full ? "" : "disabled"} style="flex:none">${full ? "Elegir" : "Elige una casilla para cada uno"}</button>`;
}
function salaPjDuelHTML(st){
  if(!PJ.list) return pjSalaWait();
  const d = st.duel, pa = PJ.by[d.a], pb = PJ.by[d.b];
  if(!pa || !pb) return `<div class="cr-center"><p class="neon-hint">Actualiza la página</p></div>`;
  const mine = st.you ? st.you.vote : null, res = st.result;
  const btn = (p, c) => `<button class="pj-vote ${mine === c ? "on" : ""} ${res && res.w === p.id ? "won" : ""} ${res && res.w && res.w !== p.id ? "lost" : ""}" data-act="sala-vote" data-c="${c}" ${st.open && mine == null && !st.pclosed ? "" : "disabled"}>
    <span class="pj-vote-card">${pjCardHTML(p, {mirror:c === 1, nota:true})}${mine === c ? `<em class="pj-vote-tag">Tu voto</em>` : ""}${res && res.names ? `<span class="voters">${res.names[c].length ? res.names[c].map(esc).join(", ") : "Nadie"}</span>` : ""}</span></button>`;
  const left = Math.max(0, st.players.length - st.nvotes);
  let status;
  if(st.open) status = mine == null ? "Toca tu elección. Solo tienes un voto" : (left === 1 ? "Votado. Falta 1 por votar" : `Votado. Faltan ${left} por votar`);
  else if(res && res.w) status = `${esc(PJ.by[res.w].n)} · ${res.votes[0]} a ${res.votes[1]}`;
  else if(res) status = `Empate a ${res.votes[0]}. Desempata la pantalla principal`;
  else status = "Votación cerrada";
  return `<div class="vote-head"><p class="neon-hint">${esc(d.label)} · duelo ${d.idx} de ${d.total}</p></div>
    <div class="pj-vote-list">${btn(pa, 0)}<div class="vs" aria-hidden="true">VS</div>${btn(pb, 1)}</div>
    <p class="vote-status">${status}</p>`;
}
function salaPjChampHTML(st){
  if(!PJ.list) return pjSalaWait();
  const c = PJ.by[st.champ]; if(!c) return "";
  return `<div class="cr-center"><p class="champ-eyebrow">Campeón de la batalla</p><h2 class="cr-big">${esc(c.n)}</h2><div class="pj-champ-card small">${pjCardHTML(c)}</div><p class="cr-lead">Gracias por votar. Mira la pantalla principal.</p></div>`;
}

/* ---------- Acciones de Personajes ---------- */
const PJA = {
  "pj-back"(){ closeSheet(); go("pj"); },
  "reset-view"(el){ const k = SAVED_OF[el.dataset.v]; if(k) lsDel(k); if(el.dataset.v === "cr") S.cr = null; if(el.dataset.v === "ne") S.ne = null; if(/^pj/.test(el.dataset.v)) S.pjg = null; if(/^(duel|champ)$/.test(el.dataset.v)) S.game = null; if(el.dataset.v === "compat") S.cp = null; toast("Partida borrada"); go("home"); },
  "pj-retry"(){ PJ.err = false; if(S.view === "sala") salaRefresh(); else render(true); },
  "pj-setup"(el){ S.pjSetup.kind = el.dataset.k === "p" ? "p" : "g"; go("pjsetup"); },
  "pj-kind"(el){ S.pjSetup.kind = el.dataset.v === "p" ? "p" : "g"; render(true); },
  "pj-cat"(el){ S.pjSetup.cat = el.dataset.v; render(true); },
  "pj-size"(el){ S.pjSetup.size = +el.dataset.v; render(true); },
  "pj-vote"(el){ const want = el.dataset.v === "phones", su = S.pjSetup; if(!!su.room === want) return; su.room = want; if(want){ if(SALA.role !== "host" || !SALA.code) salaStart("host", newCode(), {key:newKey()}); } else salaApagar(); render(true); },
  "pj-start"(){ pjStart(); },
  "pj-resume"(){ const g = lsGet("mr.pjcur", null); if(!g || !Array.isArray(g.round) || !Array.isArray(g.duels)) return; if(!PJ_KIND[g.kind]) g.kind = "g"; S.pjg = g; g.showRound = false; if(!Array.isArray(g.stack)) g.stack = []; if(g.sala && !(SALA.role === "host" && SALA.code === g.sala.code)) salaStart("host", g.sala.code, {key:g.sala.key}); go("pjduel"); },
  "pj-round-go"(){ closeSheet(); if(S.pjg && S.pjg.sala) pjSendDuel(); },
  "pj-pick"(el){ pjTap(+el.dataset.side); },
  "pj-undo"(){ pjUndo(); },
  "pj-tie"(){ closeSheet(); pjCoin(); },
  "pj-revote"(){ const g = S.pjg; if(!g || !g.sala) return; g.vtry = (g.vtry || 0) + 1; closeSheet(); pjSendDuel(); toast("Otra vez: ¡a votar!"); },
  "pj-res-next"(el){ clearInterval(resT); closeSheet(); pjPick(+el.dataset.side); },
  "pj-quit"(){
    const g = S.pjg; if(!g){ go("pj"); return; }
    openSheet(`<h2>¿Salir de la batalla?</h2><p class="lead">${salirCuenta(g.duels.length)} Puedes continuarla más tarde desde Personajes.</p>
      <div class="btn-row"><button class="btn secondary" data-act="close-layer">Seguir jugando</button><button class="btn primary" data-act="pj-leave">Salir</button></div>
      <button class="link" data-act="pj-abandon" style="display:block;margin:14px auto 0">Abandonar del todo</button>`);
  },
  "pj-leave"(){ closeSheet(); if(S.pjg && S.pjg.sala) salaSend({t:"idle", m:"La batalla está en pausa"}); go("pj"); },
  "pj-abandon"(){ lsDel("mr.pjcur"); if(S.pjg && S.pjg.sala) salaSend({t:"idle", m:"La batalla ha terminado"}); S.pjg = null; closeSheet(); go("pj"); },
  "pj-again"(){ go("pjsetup"); },
  "pj-share"(){ const g = S.pjg; if(!g || !g.champion) return; shareOut(`${PJ_KIND[g.kind].q} En movieRetos ha ganado ${PJ.by[g.champion].n} en una batalla de ${g.size} personajes. ¿Y el tuyo?`, location.origin + "/?personajes"); },
  "pj-tab"(el){ S.pjRank.tab = el.dataset.v; render(true); },
  "pj-rcat"(el){ S.pjRank.cat = el.dataset.v; render(true); },
  "pj-role"(el){ S.pjRank.role = +el.dataset.v; render(true); },
  "pj-rank-m"(){ S.pjRank.tab = "m"; go("pjrank"); },
  "mbc-who"(el){ S.mbcSetup.who = el.dataset.v; render(true); },
  "mbc-cat"(el){ S.mbcSetup.cat = el.dataset.v; render(true); },
  "mbc-rounds"(el){ S.mbcSetup.rounds = +el.dataset.v; render(true); },
  "mbc-vote"(el){ const want = el.dataset.v === "phones", su = S.mbcSetup; if(!!su.room === want) return; su.room = want; if(want){ if(SALA.role !== "host" || !SALA.code) salaStart("host", newCode(), {key:newKey()}); } else salaApagar(); render(true); },
  "mbc-start"(){ mbcStart(); },
  "mbc-role"(el){
    const id = el.dataset.id, r = el.dataset.r;
    if(el.dataset.ctx === "p"){
      const st = SALA.state; if(!st || !st.mbc || !SALA.mbcPick || SALA.mbcPick.id !== st.mbc.id) return;
      mbcAssign(SALA.mbcPick.pick, st.mbc.trio, id, r);
    }else{
      const m = S.mbc; if(!m || m.phase !== "pick" || (m.sala && m.sent === mbcKey(m))) return;
      mbcAssign(m.pick, m.trio, id, r);
    }
    vibrate(8); sfx("letter"); render(true);
  },
  "mbc-ok"(el){
    if(el.dataset.ctx === "p"){
      const st = SALA.state, P = SALA.mbcPick; if(!st || !st.mbc || !P || P.id !== st.mbc.id) return;
      const v = mbcVec(st.mbc.trio, P.pick); if(v.some(x => !x)) return;
      salaSend({t:"mbcvote", id:st.mbc.id, v});
      const rid = ("m" + st.mbc.id + (SALA.pid || "")).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 41);
      pjQueue(rid, "/api/pj/mbc", {rid, v});
      vibrate(15); sfx("pick"); return;
    }
    const m = S.mbc; if(!m || m.phase !== "pick") return;
    const v = mbcVec(m.trio, m.pick); if(v.some(x => !x)) return;
    const rid = (m.id + "x" + m.r).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 41);
    pjQueue(rid, "/api/pj/mbc", {rid, v});
    m.hist.push({trio:m.trio.slice(), v});
    sfx("pick"); vibrate(15);
    if(m.sala){ m.sent = mbcKey(m); salaSend({t:"hostmbc", id:mbcKey(m), v}); render(true); }
    else { m.phase = "reveal"; render(true); }
  },
  "mbc-next"(){
    const m = S.mbc; if(!m) return;
    if(m.r + 1 >= m.rounds){ m.phase = "end"; if(m.sala) salaSend({t:"idle", m:"Fin de Matar, besar o casar"}); keepAwake(false); render(); return; }
    m.r++; m.trio = m.deck.slice(m.r * 3, m.r * 3 + 3); m.pick = {}; m.phase = "pick"; m.sent = null;
    render(); if(m.sala) mbcSend();
  },
  "mbc-quit"(){
    if(!S.mbc || S.mbc.phase === "end"){ go("pj"); return; }
    openSheet(`<h2>¿Terminar la partida?</h2><p class="lead">Se enseña el resumen con lo que has elegido hasta ahora.</p>
      <div class="btn-row"><button class="btn secondary" data-act="close-layer">Seguir</button><button class="btn primary" data-act="mbc-end">Terminar</button></div>`);
  },
  "mbc-end"(){ closeSheet(); const m = S.mbc; if(!m) return; m.phase = "end"; if(m.sala) salaSend({t:"idle", m:"Fin de Matar, besar o casar"}); keepAwake(false); render(); },
  "mbc-share"(){
    const m = S.mbc; if(!m) return;
    const bodas = m.hist.map(h => PJ.by[h.v[2]] && PJ.by[h.v[2]].n).filter(Boolean);
    shareOut(`Matar, besar o casar en movieRetos: ${bodas.length ? "me he casado con " + bodas.slice(0, 3).join(", ") + (bodas.length > 3 ? "…" : "") : "lo he matado todo"}. ¿Y tú qué harías?`, location.origin + "/?personajes");
  }
};

/* ================= Sonido ================= */
let SOUND = lsGet("mr.sound", true) !== false;
let AC = null;
function audio(){
  if(!SOUND) return null;
  if(!AC){ try{ AC = new (window.AudioContext || window.webkitAudioContext)(); }catch(e){ AC = null; } }
  if(AC && AC.state === "suspended") AC.resume().catch(() => {});
  return AC;
}
function beep(a, freq, dur, type, vol, delay){
  const t = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || .2, t + .008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur + .02);
}
function noise(a, dur, vol, cutoff){
  const n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
  for(let i = 0; i < n; i++) d[i] = (Math.random()*2 - 1) * (1 - i/n);
  const src = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  src.buffer = b; f.type = "lowpass"; f.frequency.value = cutoff || 1200; g.gain.value = vol || .3;
  src.connect(f).connect(g).connect(a.destination); src.start();
}
function sfx(kind){
  const a = audio(); if(!a) return;
  try{
    if(kind === "pick"){ noise(a, .09, .35, 900); beep(a, 95, .16, "sine", .35); beep(a, 1400, .03, "square", .05, .05); }
    else if(kind === "golpe"){ noise(a, .14, .55, 700); beep(a, 62, .22, "sine", .5); beep(a, 180, .05, "square", .08); }
    else if(kind === "susto"){ noise(a, .5, .6, 3400); beep(a, 46, .8, "sawtooth", .42); beep(a, 1397, .4, "square", .1); beep(a, 1480, .4, "square", .1); beep(a, 2217, .3, "sawtooth", .06, .03); }
    else if(kind === "letter"){ beep(a, 2400, .015, "square", .04); beep(a, 118, .08, "sawtooth", .05); }
    else if(kind === "dice"){ beep(a, 1500 + Math.random()*500, .02, "square", .05); }
    else if(kind === "coin"){ beep(a, 1320, .08, "triangle", .15); beep(a, 1760, .18, "triangle", .12, .07); }
    else if(kind === "time"){ beep(a, 880, .18, "square", .12); beep(a, 880, .18, "square", .12, .26); }
    else if(kind === "win"){ [523, 659, 784, 1047].forEach((f, i) => beep(a, f, .26, "triangle", .16, i * .12)); }
    else if(kind === "wrong"){ beep(a, 196, .22, "sawtooth", .09); beep(a, 147, .32, "sawtooth", .08, .14); }
    else if(kind === "point"){ beep(a, 988, .1, "triangle", .14); beep(a, 1319, .2, "triangle", .12, .09); }
  }catch(e){}
}

/* ================= Tu videoclub (noviembre de 2026) =================
   Tres usos que no son un juego de mesa, para que haya un motivo para volver y para pasárselo a alguien:
   · «¿Cuántas has visto?»: las películas de una en una, en tandas de 20; dices si la has visto, si la quieres ver o no.
     Sale tu cifra y se quedan tus listas (vistas y pendientes).
   · «¿Sois compatibles?»: 16 duelos que se mandan por enlace. La otra persona vota los mismos y sale en cuánto coincidís.
   · «¿Qué vemos esta noche?»: una Batalla de 8 sacada de tus pendientes y de lo que no has visto, con «Dónde verla» al final.
   Todo se guarda en el móvil (mr.vistas, mr.compat). El test de compatibilidad viaja en el propio enlace: no hay servidor. */

/* ---------- ¿Cuántas has visto? ---------- */
/* mr.vistas = {id: "v" vista · "p" pendiente (quiero verla) · "n" no vista} */
let VISTAS = lsGet("mr.vistas", {});
const VI_TANDA = 20;
const VI_TXT = {v:"Vista", p:"Pendiente", n:"No vista"};
/* Orden fijo, el mismo para todo el mundo y en cualquier móvil: primero el núcleo de populares, después el resto, cada grupo
   barajado con una huella del id (no cambia al añadir películas: las nuevas se intercalan). Así las primeras tandas son de
   títulos conocidos y dos personas que comparan cifras han visto pasar las mismas películas. */
function viHash(id){
  let h = 2166136261; for(const ch of id){ h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}
let viOrdenC = null;
function viOrden(){
  if(viOrdenC) return viOrdenC;
  const ids = deckIds("all"), by = (a, b) => viHash(a) - viHash(b) || (a < b ? -1 : 1);
  return viOrdenC = ids.filter(isCore).sort(by).concat(ids.filter(id => !isCore(id)).sort(by));
}
/* Cuántas hay de cada (solo películas en juego): v vistas, p pendientes, n no vistas y r repasadas (la suma) */
function viCuenta(){
  const c = {v:0, p:0, n:0};
  for(const id of viOrden()){ const s = VISTAS[id]; if(VI_TXT[s]) c[s]++; }
  c.r = c.v + c.p + c.n;
  return c;
}
const viSiguiente = () => viOrden().find(id => !VI_TXT[VISTAS[id]]) || null;
function viPon(id, st){
  if(!BY_ID[id]) return;
  if(VI_TXT[st]) VISTAS[id] = st; else delete VISTAS[id];
  lsSet("mr.vistas", VISTAS);
}
/* La categoría del carné, por el porcentaje de vistas entre las repasadas (hace falta una tanda entera) */
function viNivel(v, r){
  if(r < VI_TANDA) return "";
  const x = v / r;
  return x >= .9 ? "Leyenda del videoclub" : x >= .75 ? "Socio de honor" : x >= .5 ? "Cliente habitual" : x >= .25 ? "Cliente de fin de semana" : "Recién llegado al barrio";
}
/* «Dónde verla»: un enlace normal a la búsqueda de JustWatch (una web ajena): no se carga nada suyo ni se le manda más que el título */
const dondeVer = f => "https://www.justwatch.com/es/buscar?q=" + encodeURIComponent(f.t);
/* En la ficha de una película: marcarla como vista o pendiente y mirar dónde verla */
function mineActsHTML(id){
  const f = BY_ID[id], st = VISTAS[id];
  return `<button class="pill-btn" data-act="vi-mark" data-id="${id}" data-v="v" aria-pressed="${st === "v"}">${I.check}La he visto</button>
    <button class="pill-btn" data-act="vi-mark" data-id="${id}" data-v="p" aria-pressed="${st === "p"}">${I.mark}Quiero verla</button>
    <a class="pill-btn" href="${dondeVer(f)}" target="_blank" rel="noopener noreferrer" data-uso="donde">Dónde verla</a>`;
}
function viPaso(){
  const vi = S.vi;
  if(vi.paso === "carta" && !viSiguiente()) vi.paso = vi.n ? "tanda" : "inicio";
  if(vi.paso === "tanda" && !vi.n) vi.paso = "inicio";
  return vi.paso;
}
const RAYAS5 = '<div class="carne-rayas" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>';
VIEWS.vistas = {
  get fixed(){ return viPaso() === "carta"; },
  top(){
    const p = viPaso();
    if(p === "carta") return `<button class="icon-btn" data-act="vi-inicio" aria-label="Parar y ver mi cifra">${I.x}</button><h1 class="tb-title"><span class="tb-sub">Tu videoclub</span>¿La has visto?</h1>`;
    return topBack(p === "lista" ? "Mis listas" : "¿Cuántas has visto?", "Tu videoclub", p === "inicio" ? "home" : "vi-inicio");
  },
  body(){
    const vi = S.vi, c = viCuenta(), next = viSiguiente();
    viPaso();
    const lvl = viNivel(c.v, c.r);
    const noche = `<button class="mrow n" data-act="noche"><span class="mrow-ico">${I.tv}</span><span class="mrow-txt"><b>¿Qué vemos esta noche?</b><span>${c.p ? `Tienes ${c.p} ${c.p === 1 ? "pendiente" : "pendientes"}. Que quede una.` : "Ocho que no has visto. Que quede una."}</span></span>${I.chev}</button>`;
    if(vi.paso === "carta"){
      const f = BY_ID[next];
      return `<h2 class="sr-only">${esc(f.t)} (${f.y}), de ${esc(f.d)}</h2>
        <div class="vi-stage"><div class="vi-card" id="vi-card">${cardHTML(f)}<span class="stamp" aria-hidden="true"></span></div></div>
        <footer class="vi-bar">
          <div class="vi-info">${fichaOf(next) ? `<button class="link" data-act="info" data-id="${next}">¿No te suena? De qué va</button>` : ""}</div>
          <div class="vi-ans">
            <button class="btn secondary" data-act="vi-set" data-v="n" aria-label="No la he visto">No</button>
            <button class="btn want" data-act="vi-set" data-v="p" aria-label="No la he visto, pero quiero verla">${I.mark}Quiero verla</button>
            <button class="btn primary" data-act="vi-set" data-v="v" aria-label="Sí, la he visto">Sí</button>
          </div>
          <div class="duel-actions">
            <button class="pill-btn" data-act="vi-undo" ${vi.hist.length ? "" : "disabled"}>${I.undo}Deshacer</button>
            <span class="duel-count">${Math.min(vi.n + 1, VI_TANDA)}/${VI_TANDA}</span>
            <button class="pill-btn" data-act="vi-inicio">Parar aquí</button>
          </div>
          <div class="progress" aria-label="Progreso de la tanda"><i style="width:${Math.round(vi.n / VI_TANDA * 100)}%"></i></div>
        </footer>`;
    }
    if(vi.paso === "tanda"){
      return `<section class="vi">
        <p class="neon-hint">${next ? "Tanda completada" : "Te las has repasado todas"}</p>
        <h2 class="vi-big">Has visto <em>${vi.v}</em> de ${vi.n}</h2>
        <p class="vi-lead">En total llevas <b>${c.v} ${c.v === 1 ? "vista" : "vistas"} de ${c.r}</b>.${lvl ? ` Tu carné dice: <b>${esc(lvl)}</b>.` : ""}</p>
        ${next ? `<button class="btn primary" data-act="vi-go">Seguir con ${VI_TANDA} más</button>` : ""}
        ${shareBarHTML("vistas", "Presume de cifra")}
        <div class="btn-row"><button class="btn secondary" data-act="vi-lista" data-v="p">Pendientes · ${c.p}</button><button class="btn secondary" data-act="vi-inicio">Mi carné</button></div>
        ${noche}
      </section>`;
    }
    if(vi.paso === "lista"){
      const tab = vi.tab === "v" ? "v" : "p";
      const ids = viOrden().filter(id => VISTAS[id] === tab).sort((a, b) => BY_ID[a].t.localeCompare(BY_ID[b].t, "es"));
      const rows = ids.map(id => { const f = BY_ID[id], t = esc(f.t);
        return `<li class="vl"><button class="vl-main" data-act="film" data-id="${id}"><span class="row-main pal" style="${paletteStyle(f)}"><span class="row-title">${t}</span><span class="row-sub">${f.y} · ${esc(f.d)}</span></span></button>${tab === "p" ? `<button class="icon-btn vl-b ok" data-act="vi-mark" data-id="${id}" data-v="v" aria-label="Ya he visto ${t}">${I.check}</button>` : ""}<button class="icon-btn vl-b" data-act="vi-clear" data-id="${id}" aria-label="Quitar ${t} de la lista">${I.x}</button></li>`; }).join("");
      return `<section class="vi vi-list">
        <div class="seg"><button data-act="vi-lista" data-v="p" aria-pressed="${tab === "p"}">Pendientes · ${c.p}</button><button data-act="vi-lista" data-v="v" aria-pressed="${tab === "v"}">Vistas · ${c.v}</button></div>
        ${tab === "p" && ids.length ? noche : ""}
        ${ids.length ? `<ol class="rows">${rows}</ol>` : `<p class="empty">${tab === "p" ? "Aún no tienes pendientes. Cuando una película te apetezca, toca «Quiero verla» y se queda aquí apuntada." : "Aún no has marcado ninguna como vista."}</p>`}
        ${next ? `<button class="btn ${ids.length ? "secondary" : "primary"}" data-act="vi-go">${c.r ? "Seguir tachando" : "Empezar"}</button>` : ""}
      </section>`;
    }
    /* Portada: la presentación la primera vez; después, el carné de socio con tu cifra */
    if(!c.r){
      const fan = viOrden().slice(0, 3).map(id => `<div>${cardHTML(BY_ID[id])}</div>`).join("");
      return `<section class="vi">
        <div class="vi-fan" aria-hidden="true">${fan}</div>
        <h2 class="vi-big">¿Cuántas has visto?</h2>
        <p class="vi-lead">Te enseñamos las películas de una en una y tú dices si la has visto. En un minuto tienes tu cifra para presumir.</p>
        <button class="btn primary" data-act="vi-go">Empezar</button>
        <p class="hint">Se guarda solo en este móvil. Para cuando quieras y sigue otro día.</p>
      </section>`;
    }
    return `<section class="vi">
      <div class="carne">${RAYAS5}${retoRecargo() ? `<span class="recargo carne-sello" aria-hidden="true">Devolución<br>tardía</span><span class="sr-only">Sello de devolución tardía: ayer no jugaste el Reto del día.</span>` : ""}
        <p class="carne-k">Carné de socio · movieRetos</p>
        <p class="carne-n"><b>${c.v}</b><span>${c.v === 1 ? "película vista" : "películas vistas"}<br>de ${c.r} repasadas</span></p>
        ${lvl ? `<p class="carne-l">${esc(lvl)}</p>` : `<p class="carne-l off">Repasa ${VI_TANDA - c.r} más y te damos tu categoría</p>`}
      </div>
      ${next ? `<button class="btn primary" data-act="vi-go">Seguir tachando</button>` : `<p class="hint">Te las has repasado todas. Cuando lleguen películas nuevas, saldrán aquí.</p>`}
      <div class="btn-row"><button class="btn secondary" data-act="vi-lista" data-v="p">Pendientes · ${c.p}</button><button class="btn secondary" data-act="vi-lista" data-v="v">Vistas · ${c.v}</button></div>
      ${shareBarHTML("vistas", "Presume de cifra")}
      ${noche}
    </section>`;
  }
};
function viSet(st){
  const vi = S.vi; if(S.view !== "vistas" || vi.paso !== "carta" || vi.lock || !VI_TXT[st]) return;
  const id = viSiguiente(); if(!id) return;
  if(!vi.cont){ vi.cont = true; cuenta("vistas.inicio"); }
  viPon(id, st); vi.hist.push(id); vi.n++; if(st === "v") vi.v++;
  const card = $("#vi-card");
  if(card){ card.classList.add("is-" + st); const s = card.querySelector(".stamp"); if(s) s.textContent = VI_TXT[st]; }
  vibrate(12); if(st === "v") sfx("pick"); else if(st === "p") sfx("point");
  vi.lock = true;
  setTimeout(() => {
    vi.lock = false;
    if(S.view !== "vistas" || vi.paso !== "carta") return;
    if(vi.n >= VI_TANDA || !viSiguiente()){ vi.paso = "tanda"; cuenta("vistas.fin"); }
    render();
  }, reduceMotion() ? 120 : 280);
}

/* ---------- ¿Sois compatibles? ---------- */
/* Quien lo empieza elige entre 16 parejas de películas del núcleo de populares. El enlace que manda lleva las películas y sus
   respuestas: ?c=<películas>.<respuestas>&a=<su nombre>. Quien lo recibe vota los mismos duelos sin ver las del otro, y su
   resultado es otro enlace con las dos respuestas (?c=<películas>.<unas>.<otras>&a=…&b=…), para devolvérselo.
   Cada película son 4 letras (la serie y el número en base 36: az030 → az0u) y las respuestas, un número en base 36 (un bit
   por duelo: 0 la primera, 1 la segunda). Las películas van en el enlace y no en una semilla para que el test siga valiendo
   aunque cambie la lista de películas. */
const CP_N = 16;
const cpEnc = id => { const f = BY_ID[id]; return f.s + f.n.toString(36).padStart(2, "0"); };
function cpDec(c){ const n = parseInt(c.slice(2), 36), id = n > 0 ? c.slice(0, 2) + String(n).padStart(3, "0") : ""; return BY_ID[id] ? id : null; }
const cpBits = ans => ans.reduce((x, v, i) => x + (v ? 2 ** i : 0), 0).toString(36).padStart(4, "0");
function cpUnbits(s, n){
  if(!/^[0-9a-z]{1,5}$/.test(s)) return null;
  const x = parseInt(s, 36); if(!(x >= 0) || x >= 2 ** n) return null;
  return Array.from({length:n}, (_, i) => Math.floor(x / 2 ** i) % 2);
}
const cpNombre = s => String(s == null ? "" : s).replace(/[\u0000-\u001f<>]/g, "").trim().slice(0, 18);
function cpNuevo(){
  return {films:shuffle(deckIds("all").filter(isCore)).slice(0, CP_N * 2), i:0, ans:[], rol:"a", otra:null, na:savedName(), nb:"", paso:"intro"};
}
function cpGuarda(){
  const c = S.cp; if(!c || c.rol === "ver") return;
  lsSet("mr.compat", {films:c.films, ans:c.ans, rol:c.rol, otra:c.otra, na:c.na, nb:c.nb, ini:c.paso !== "intro"});
}
/* Lo guardado (o lo que llega), comprobado: películas que existen, en parejas, y respuestas de 0 o 1 */
function cpValida(o){
  if(!o || !Array.isArray(o.films) || o.films.length < 8 || o.films.length > 40 || o.films.length % 2 || !o.films.every(id => typeof id === "string" && BY_ID[id])) return null;
  const n = o.films.length / 2, bin = a => Array.isArray(a) ? a.slice(0, n).map(v => v ? 1 : 0) : [];
  const c = {films:o.films.slice(), i:0, ans:bin(o.ans), rol:o.rol === "b" ? "b" : "a", otra:null, na:cpNombre(o.na), nb:cpNombre(o.nb), paso:"intro"};
  if(c.rol === "b"){ c.otra = bin(o.otra); if(c.otra.length !== n) return null; }
  c.i = c.ans.length;
  c.paso = c.i >= n ? (c.rol === "a" ? "enviar" : "resultado") : (c.i > 0 || o.ini) ? "duelo" : "intro";
  return c;
}
function cpCarga(){ return S.cp || (S.cp = cpValida(lsGet("mr.compat", null)) || cpNuevo()); }
/* Un enlace que llega (ver arriba). Devuelve si era válido. */
function cpAbre(code, a, b){
  const m = /^((?:[a-z]{2}[0-9a-z]{2}){8,40})\.([0-9a-z]{1,5})(?:\.([0-9a-z]{1,5}))?$/.exec(String(code || ""));
  if(!m || (m[1].length / 4) % 2) return false;
  const films = m[1].match(/.{4}/g).map(cpDec);
  if(films.some(x => !x) || new Set(films).size !== films.length) return false;
  const n = films.length / 2, A = cpUnbits(m[2], n), B = m[3] ? cpUnbits(m[3], n) : null;
  if(!A || (m[3] && !B)) return false;
  const mio = cpValida(lsGet("mr.compat", null)), igual = !!mio && mio.films.join() === films.join();
  if(B) S.cp = {films, i:n, ans:B, rol:"ver", otra:A, na:cpNombre(a), nb:cpNombre(b), paso:"resultado", soy:igual ? mio.rol : ""};
  else if(igual) S.cp = mio;   // tu propio test, o uno que ya estabas contestando: sigue donde estaba
  else { S.cp = {films, i:0, ans:[], rol:"b", otra:A, na:cpNombre(a), nb:savedName(), paso:"intro"}; cpGuarda(); }
  return true;
}
function cpRes(c){
  const n = c.films.length / 2, dif = []; let m = 0;
  for(let i = 0; i < n; i++){ if(c.otra[i] === c.ans[i]) m++; else dif.push(i); }
  return {n, m, pct:Math.round(100 * m / n), dif};
}
const cpFrase = p => p >= 100 ? "Almas gemelas de videoclub" : p >= 80 ? "Compartís estantería" : p >= 60 ? "Podéis compartir sofá" : p >= 40 ? "Habrá que negociar el mando" : p >= 20 ? "Uno elige la peli y el otro, la cena" : "Mejor quedad para cenar";
/* Cómo se llama cada uno en el resultado: [quien lo empezó, quien contestó] */
function cpPar(c){
  const yoA = c.rol === "a" || c.soy === "a", yoB = c.rol === "b" || c.soy === "b";
  return [yoA ? "Tú" : c.na || (yoB ? "Quien te lo mandó" : "Quien lo empezó"), yoB ? "Tú" : c.nb || "Quien contestó"];
}
function cpLink(c){
  const o = location.origin + "/?c=" + c.films.map(cpEnc).join("") + ".", q = (k, v) => v ? "&" + k + "=" + encodeURIComponent(v) : "";
  return c.rol === "a" ? o + cpBits(c.ans) + q("a", c.na) : o + cpBits(c.otra) + "." + cpBits(c.ans) + q("a", c.na) + q("b", c.nb);
}
function cpPick(side){
  const c = S.cp; if(S.view !== "compat" || !c || c.paso !== "duelo" || c.lock) return;
  const n = c.films.length / 2;
  c.lock = true; c.ans[c.i] = side ? 1 : 0; c.ans.length = c.i + 1;
  const els = document.querySelectorAll(".cp-stage .pick");
  if(els.length === 2){ els[side].classList.add("win"); els[1 - side].classList.add("dim"); const s = els[side].querySelector(".stamp"); if(s) s.textContent = "Esta"; }
  vibrate(15); sfx("pick");
  setTimeout(() => {
    c.lock = false; if(S.cp !== c) return;
    c.i++;
    if(c.i >= n){ c.paso = c.rol === "a" ? "enviar" : "resultado"; cuenta("compat.fin"); if(c.rol === "b") cuenta("compat.responde"); }
    cpGuarda();
    if(S.view === "compat") render();
  }, reduceMotion() ? 150 : 420);
}
const CP_PASOS = [["Elige entre 16 parejas", "En cada una, toca la película que prefieras. Sin pensarlo mucho."], ["Mándaselo a alguien", "A tu pareja, a tu cuñado o al grupo. Le llegan los mismos duelos, sin ver tus respuestas."], ["Sale vuestro porcentaje", "En cuántos coincidís y cuál es la película que os separa."]];
VIEWS.compat = {
  get fixed(){ return cpCarga().paso === "duelo"; },
  top(){
    const c = cpCarga(), n = c.films.length / 2;
    if(c.paso === "duelo") return `<button class="icon-btn" data-act="home" aria-label="Salir (se guarda)">${I.x}</button><h1 class="tb-title"><span class="tb-sub osd">▶ Play · duelo ${c.i + 1}/${n}</span>¿Cuál prefieres?</h1>`;
    return topBack("¿Sois compatibles?", "Tu videoclub");
  },
  body(){
    const c = cpCarga(), n = c.films.length / 2;
    if(c.paso === "duelo"){
      const fa = BY_ID[c.films[c.i * 2]], fb = BY_ID[c.films[c.i * 2 + 1]];
      const strip = `<div class="round-strip" role="img" aria-label="Duelo ${c.i + 1} de ${n}">${Array.from({length:n}, (_, i) => i < c.i ? `<i class="done" style="${paletteStyle(BY_ID[c.films[i * 2 + c.ans[i]]])}"></i>` : `<i class="${i === c.i ? "now" : ""}"></i>`).join("")}</div>`;
      const slot = (f, side) => `<div class="slot"><button class="pick" data-act="cp-pick" data-side="${side}" aria-label="Prefiero ${esc(f.t)}">${cardHTML(f, "", true)}${stripHTML(f)}<span class="stamp" aria-hidden="true"></span></button>${infoBtn(f)}</div>`;
      return `<div class="stage cp-stage">${strip}<section class="duel">${slot(fa, 0)}<div class="vs" aria-hidden="true">VS</div>${slot(fb, 1)}</section></div>
        <footer class="duel-bar">
          <p class="neon-hint" style="font-size:16px">◀ Toca la que prefieras ▶</p>
          <div class="duel-actions"><button class="pill-btn" data-act="cp-undo" ${c.i ? "" : "disabled"}>${I.undo}Deshacer</button><span class="duel-count">${c.i + 1}/${n}</span><span></span></div>
          <div class="progress" aria-label="Progreso del test"><i style="width:${Math.round(c.i / n * 100)}%"></i></div>
        </footer>`;
    }
    if(c.paso === "enviar"){
      return `<section class="vi">
        <p class="neon-hint">Tus ${n} respuestas están guardadas</p>
        <h2 class="vi-big">Ahora, mándaselo</h2>
        <p class="vi-lead">A tu pareja, a tu cuñado o al grupo. Le salen los mismos duelos, sin ver lo que has elegido tú. Al terminar verá vuestro resultado y te lo podrá mandar.</p>
        <div class="cp-name"><label class="field-label" for="cp-name">Tu nombre, para que sepa quién le reta</label>
          <input id="cp-name" class="big-input name" maxlength="18" value="${esc(c.na)}" placeholder="Opcional" autocomplete="off" enterkeyhint="done"></div>
        <button class="btn primary" data-act="cp-send">Mandar el test</button>
        <div id="cp-share">${shareBarHTML("compat", "O directamente por aquí")}</div>
        <button class="link" data-act="cp-nuevo" style="margin:0 auto">Empezar otro test distinto</button>
      </section>`;
    }
    if(c.paso === "resultado"){
      const r = cpRes(c), [A, B] = cpPar(c), yoB = c.rol === "b";
      const quien = B === "Tú" ? `${esc(A)} y tú` : A === "Tú" ? `Tú y ${esc(B)}` : `${esc(A)} y ${esc(B)}`;
      let sep = "";
      if(r.dif.length){
        const i = r.dif[0], fx = BY_ID[c.films[i * 2 + c.otra[i]]], fy = BY_ID[c.films[i * 2 + c.ans[i]]];
        sep = `<div><span class="field-label">La película que os separa</span>
          <div class="cp-two"><div><div class="cp-cov">${cardHTML(fx)}</div><b>${esc(A)}</b></div><span class="cp-vs" aria-hidden="true">VS</span><div><div class="cp-cov">${cardHTML(fy)}</div><b>${esc(B)}</b></div></div></div>`;
      }
      const filas = Array.from({length:n}, (_, i) => {
        const fa = BY_ID[c.films[i * 2 + c.otra[i]]], fb = BY_ID[c.films[i * 2 + c.ans[i]]];
        return c.otra[i] === c.ans[i]
          ? `<li class="ok"><i aria-hidden="true">=</i><b>${esc(fa.t)}</b> <span>· los dos, antes que ${esc(BY_ID[c.films[i * 2 + 1 - c.ans[i]]].t)}</span></li>`
          : `<li class="no"><i aria-hidden="true">≠</i><span>${esc(A)}:</span> <b>${esc(fa.t)}</b> <span>· ${esc(B)}:</span> <b>${esc(fb.t)}</b></li>`;
      }).join("");
      const devolver = yoB ? `<div class="cp-name"><label class="field-label" for="cp-name">Tu nombre, para que sepa quién ha contestado</label>
          <input id="cp-name" class="big-input name" maxlength="18" value="${esc(c.nb)}" placeholder="Opcional" autocomplete="off" enterkeyhint="done"></div>
        <button class="btn primary" data-act="cp-send">Mandarle el resultado${c.na ? " a " + esc(c.na) : ""}</button>
        <div id="cp-share">${shareBarHTML("compat", "O directamente por aquí")}</div>`
        : `<div id="cp-share">${shareBarHTML("compat", "Enseñad el resultado")}</div>`;
      return `<section class="vi cp-res">
        <p class="neon-hint">${quien}</p>
        <div class="cp-pct" role="img" aria-label="${r.pct} por ciento"><b>${r.pct}</b><span>%</span></div>
        <h2 class="vi-big sm">${esc(cpFrase(r.pct))}</h2>
        <p class="vi-lead">Habéis coincidido en <b>${r.m} de ${r.n}</b> duelos.</p>
        ${sep}
        ${devolver}
        <details class="more"><summary><span><b>Duelo a duelo</b><small>Qué eligió cada uno</small></span>${I.chev}</summary><div class="more-body"><ol class="cp-list">${filas}</ol></div></details>
        <div class="btn-row"><button class="btn secondary" data-act="noche">¿Qué vemos hoy?</button><button class="btn ${yoB ? "secondary" : "primary"}" data-act="cp-nuevo">${c.rol === "ver" && !c.soy ? "Hacer mi test" : "Hacer otro test"}</button></div>
      </section>`;
    }
    /* Presentación: para quien lo empieza o para quien lo recibe */
    const reto = c.rol === "b";
    return `<section class="vi">
      ${reto ? `<p class="neon-hint">${c.na ? esc(c.na) + " te reta" : "Te han retado"}</p>` : ""}
      <h2 class="vi-big">¿Sois compatibles?</h2>
      <p class="vi-lead">${reto ? `${c.na ? esc(c.na) : "Alguien"} ya ha elegido entre ${n} parejas de películas. Elige tú, sin ver sus respuestas, y sale en cuánto coincidís.` : "Un test de cine para dos. Tú eliges, se lo mandas a quien quieras y veis en cuánto coincidís."}</p>
      ${reto ? "" : `<ol class="howto cp-how">${CP_PASOS.map(([t, d], i) => `<li><span class="howto-n">${i + 1}</span><span><b>${esc(t)}</b><span>${esc(d)}</span></span></li>`).join("")}</ol>`}
      <button class="btn primary" data-act="cp-go">Empezar</button>
      <p class="hint">Sin registro. Tus respuestas viajan en el enlace que mandas: no se guardan en ningún servidor.</p>
    </section>`;
  }
};

/* ---------- ¿Qué vemos esta noche? ---------- */
/* Ocho candidatas: primero tus pendientes; si no llegan, películas que no has marcado como vistas (con la parte de populares de siempre, como
   siempre); y solo si lo has visto casi todo, cualquiera. Después es una Batalla normal de 8 (g.noche) con otro final. */
function nocheIds(aud){
  const pool = poolFor({theme:aud === "fam" ? "fam" : "normal"});
  let ids = shuffle(pool.filter(id => VISTAS[id] === "p")).slice(0, 8);
  if(ids.length < 8) ids = ids.concat(mixPick(pool.filter(id => VISTAS[id] !== "v" && VISTAS[id] !== "p"), 8 - ids.length));
  if(ids.length < 8) ids = ids.concat(shuffle(pool.filter(id => !ids.includes(id))).slice(0, 8 - ids.length));
  return shuffle(ids);
}
function openNoche(){
  const fam = S.nocheAud === "fam", pool = poolFor({theme:fam ? "fam" : "normal"});
  const p = pool.filter(id => VISTAS[id] === "p").length, v = pool.filter(id => VISTAS[id] === "v").length;
  const de = p >= 8 ? "Salen ocho de tus pendientes." : p ? `${p === 1 ? "Sale tu pendiente" : "Salen tus " + p + " pendientes"} y otras que no has visto.` : v ? "Salen ocho que no has marcado como vistas."
    : "Salen ocho al azar. Si antes marcas las que has visto en «¿Cuántas has visto?», aquí solo saldrán las que te faltan.";
  openSheet(`<h2>¿Qué vemos esta noche?</h2>
    <p class="lead">Elegid entre dos, siete veces. La que quede en pie es la de hoy. ${de}</p>
    ${poolFor({theme:"fam"}).length >= 8 ? `<div class="seg" style="margin-bottom:14px"><button data-act="noche-aud" data-v="normal" aria-pressed="${!fam}">Normal</button><button data-act="noche-aud" data-v="fam" aria-pressed="${fam}">Con niños</button></div>` : ""}
    <div class="btn-row"><button class="btn secondary" data-act="close-layer">Ahora no</button><button class="btn primary" data-act="noche-go">Empezar</button></div>`);
}
const VCA = {
  "vi-go"(){ Object.assign(S.vi, {paso:"carta", n:0, v:0, hist:[], cont:false}); render(); },
  "vi-inicio"(){ S.vi.paso = "inicio"; render(); },
  "vi-lista"(el){ S.vi.paso = "lista"; S.vi.tab = el.dataset.v === "v" ? "v" : "p"; render(); },
  "vi-set"(el){ viSet(el.dataset.v); },
  "vi-undo"(){
    const vi = S.vi, id = vi.hist.pop(); if(!id || vi.lock) return;
    if(VISTAS[id] === "v") vi.v = Math.max(0, vi.v - 1);
    viPon(id, ""); vi.n = Math.max(0, vi.n - 1); render();
  },
  "vi-mark"(el){
    const id = el.dataset.id, st = el.dataset.v; if(!BY_ID[id]) return;
    viPon(id, VISTAS[id] === st ? "" : st);
    const box = $("#mine-acts"); if(box) box.innerHTML = mineActsHTML(id);
    if(S.view === "vistas" || S.view === "home") render(true);
    if(VISTAS[id] === st) toast(st === "v" ? "Apuntada como vista" : "Apuntada en tus pendientes");
  },
  "vi-clear"(el){ viPon(el.dataset.id, ""); render(true); },
  "cp-go"(){ const c = cpCarga(); if(c.paso !== "intro") return; c.paso = "duelo"; cuenta("compat.inicio"); cpGuarda(); render(); },
  "cp-pick"(el){ cpPick(+el.dataset.side); },
  "cp-undo"(){ const c = S.cp; if(!c || c.paso !== "duelo" || c.lock || !c.i) return; c.i--; c.ans.length = c.i; cpGuarda(); render(); },
  "cp-nuevo"(){ S.cp = cpNuevo(); cpGuarda(); render(); },
  "cp-send"(){ const d = shareData("compat"); cuenta("compartir"); shareOut(d.text, d.url); },
  noche(){ openNoche(); },
  "noche-aud"(el){ S.nocheAud = el.dataset.v === "fam" ? "fam" : "normal"; openNoche(); },
  "noche-go"(){
    closeSheet();
    const aud = S.nocheAud === "fam" ? "fam" : "normal";
    cuenta("noche.inicio");
    startBattle({deck:"all", theme:aud, size:8, tickets:false, players:[], ids:nocheIds(aud), noche:true});
  },
  "noche-vista"(){ const g = S.game; if(!g || !g.champion) return; viPon(g.champion, "v"); toast("Apuntada como vista"); render(true); }
};

/* ================= Instalar en el móvil ================= */
const IS_IOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
function isStandalone(){ try{ return matchMedia("(display-mode: standalone)").matches || navigator.standalone === true; }catch(e){ return false; } }
function installHTML(){
  if(isStandalone()) return "";
  if(S.install) return isWide()
    ? `<button class="install" data-act="install"><b>Instálala como una app</b><span>Se abre en su propia ventana, a pantalla completa y sin conexión.</span></button>`
    : `<button class="install" data-act="install"><b>Instálala en tu móvil</b><span>Icono en la pantalla de inicio, a pantalla completa y sin conexión.</span></button>`;
  if(IS_IOS) return `<p class="install"><b>Tenla como una app</b><span>En Safari, toca Compartir y luego «Añadir a pantalla de inicio».</span></p>`;
  return "";
}
/* En la hoja del bloqueo («¿Por qué?»): instalada, el navegador no borra la copia sin conexión, que es lo que deja abrir la web
   durante un bloqueo. En iPhone importa más: Safari borra la copia de una web que no está en la pantalla de inicio si pasan
   7 días sin abrirla, y la app de la pantalla de inicio guarda la suya aparte (hay que abrirla una vez con conexión). */
function installTipHTML(){
  if(isStandalone()) return "";
  const how = S.install ? `<button class="btn secondary" data-act="install">Instalar movieRetos</button>`
    : IS_IOS ? `<span>En Safari, toca Compartir y luego «Añadir a pantalla de inicio». Ábrela una vez cuando vuelva la conexión.</span>`
    : isWide() ? "" : `<span>En el menú del navegador (⋮), toca «Añadir a pantalla de inicio» o «Instalar aplicación».</span>`;
  return how ? `<div class="install net-install"><b>Para la próxima vez</b><span>Pon movieRetos en tu pantalla de inicio: así el móvil no borra su copia y te abre aunque haya bloqueo.</span>${how}</div>` : "";
}
/* Que el navegador no borre la copia sin conexión cuando le falte espacio. Chrome y Safari lo conceden o lo niegan solos, sin
   preguntar (con la web instalada, casi siempre sí); Firefox enseñaría un aviso de permiso, así que allí no se pide. */
function keepCopy(){
  try{
    const st = navigator.storage;
    if(!st || !st.persist || !st.persisted || /firefox|fxios/i.test(navigator.userAgent)) return;
    st.persisted().then(p => p || st.persist()).catch(() => {});
  }catch(e){}
}
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); S.install = e; if(S.view === "home") render(true); });
window.addEventListener("appinstalled", () => { S.install = null; keepCopy(); toast("movieRetos ya está en tu pantalla de inicio"); });

/* ================= Hojas y avisos ================= */
/* Lo que se abre encima (#layer: hojas y carteles de ronda) es un diálogo: el foco entra, el resto queda inerte y al cerrar vuelve */
let LAYER_RET = null;
new MutationObserver(() => {
  vigilarEstados("capa");
  const layer = $("#layer"), open = !!layer.firstElementChild, app = document.getElementById("app");
  if(open){
    if(!app.inert){ LAYER_RET = document.activeElement; app.inert = true; }
    const dlg = layer.querySelector('[role="dialog"]');
    if(dlg && !dlg.contains(document.activeElement)){
      const h = dlg.querySelector("h2");
      if(h && !dlg.hasAttribute("aria-label")){ h.id = h.id || "layer-t"; dlg.setAttribute("aria-labelledby", h.id); }
      dlg.setAttribute("tabindex", "-1");
      const first = dlg.querySelector(".btn.primary:not([disabled]), button:not([disabled])");
      try{ (first || dlg).focus({preventScroll:true}); }catch(e){}
    }
  }else if(app.inert){
    app.inert = false;
    const r = LAYER_RET; LAYER_RET = null;
    if(r && r.isConnected) try{ r.focus({preventScroll:true}); }catch(e){}
  }
}).observe(document.getElementById("layer"), {childList:true});
function openSheet(html){
  // En el inicio recién abierto no hay ninguna entrada en el historial encima de la portada: se pone una para que «atrás» cierre la hoja
  if(S.view === "home" && !(history.state && history.state.mr)){ try{ history.pushState({mr:1, v:"home"}, "", navUrl("home")); }catch(e){} }
  $("#layer").innerHTML = `<div class="sheet-wrap" data-act="sheet-bg"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>${html}</div></div>`;
}
function closeSheet(){
  const round = !!document.querySelector("#layer .round-card");
  $("#layer").innerHTML = "";
  // El cartel de la ronda se puede cerrar con «atrás» o Esc: el duelo tiene que llegar igual a los móviles
  if(round){ if(S.view === "duel" && S.game && S.game.sala) salaSendDuel(); else if(S.view === "pjduel" && S.pjg && S.pjg.sala) pjSendDuel(); }
}
let toastT = null;
function toast(msg, html){
  const old = document.querySelector(".toast"); if(old) old.remove();
  const t = document.createElement("div"); t.className = "toast"; t.setAttribute("aria-hidden", "true");
  if(html) t.innerHTML = msg; else t.textContent = msg;
  document.body.appendChild(t);
  let live = document.getElementById("live");
  if(!live){ live = document.createElement("div"); live.id = "live"; live.className = "sr-only"; live.setAttribute("aria-live", "polite"); document.body.appendChild(live); }
  live.textContent = ""; setTimeout(() => { live.textContent = t.textContent; }, 50);
  clearTimeout(toastT); toastT = setTimeout(() => t.remove(), 2000);
}

/* ================= Pantalla encendida ================= */
let wake = null;
async function keepAwake(on){
  try{
    if(on && !wake && navigator.wakeLock){ wake = await navigator.wakeLock.request("screen"); wake.addEventListener("release", () => { wake = null; }); }
    else if(!on && wake){ const w = wake; wake = null; await w.release(); }
  }catch(e){}
}
document.addEventListener("visibilitychange", () => { if(document.visibilityState === "visible" && AWAKE.has(S.view)) keepAwake(true); });

/* ================= Acciones ================= */
/* ================= El videoclub: la lista en directo (noviembre de 2026) ================= */
/* Diego quería entrar al videoclub y ver moverse la clasificación. Probó baldas planas y en 3D y se quedó con la lista:
   «En directo», las 40 primeras de la clasificación de todos, que se colocan solas mientras miras (se pide el ranking cada
   20 s y las filas suben o bajan hasta su sitio nuevo); las recomendadas; los descubrimientos y una balda por género. Las
   cintas llevan su cartón y su volumen. Se entra por la puerta del inicio o con /?videoclub. */
const VC_N = 40, VC_BALDA = 14;
const VC_TABS = [["directo", "En directo"], ["derbis", "Derbis"], ["rec", "Recomendadas"], ["desc", "Descubrimientos"], ["generos", "Géneros"]];
const VC_GENEROS = [["com", "Comedia"], ["acc", "Acción y aventura"], ["mie", "Miedo y suspense"], ["cf", "Ciencia ficción y fantasía"], ["dra", "Drama"],
  ["rom", "Romance"], ["cri", "Crimen y mafia"], ["ani", "Animación"], ["his", "Historia y guerra"], ["mus", "Música y baile"], ["fam", "Para toda la familia"]];
const VC = {tab:"directo", tick:0};
/* La clasificación de todos si hay datos del servidor; si no, la de este móvil */
const vcRank = () => rankData(globalOk() ? "global" : "local", "all");
function vcPuestos(rd){ const p = {}; rd.lists.elo.forEach((s, i) => { p[s.id] = i + 1; }); return p; }
/* Una cinta con volumen (canto y lomo); «chica»: sin el título en el lomo */
function vcCinta(f, w, chica){
  return `<span class="cvhs-caja vc-caja${chica ? " chica" : ""}" style="--w:${w}px;--lomo:${lomoDe(f)}" data-t="${esc(f.t)}" aria-hidden="true">${cintaHTML(cintaData(f))}</span>`;
}
const vcMov = m => m === "new" ? `<span class="vc-mv nueva">Nueva</span>` : m > 0 ? `<span class="vc-mv sube">▲${m}</span>` : m < 0 ? `<span class="vc-mv baja">▼${-m}</span>` : `<span class="vc-mv">–</span>`;
/* Primero las que tienen puesto (por puesto), después las populares y luego el resto, por título */
function vcOrden(ids, pos){
  return ids.slice().sort((a, b) => (pos[a] || 1e6) - (pos[b] || 1e6) || (isCore(b) - isCore(a)) || BY_ID[a].t.localeCompare(BY_ID[b].t, "es"));
}
const vcHace = () => { if(!NET.at) return ""; const s = Math.round((Date.now() - NET.at) / 1000); return s < 5 ? "ahora mismo" : s < 60 ? `hace ${s} s` : `hace ${Math.round(s / 60)} min`; };
function vcDirecto(){
  const rd = vcRank(), pos = vcPuestos(rd), list = rd.lists.elo.slice(0, VC_N), mv = rd.moves.elo, global = globalOk();
  let best = null;
  for(const s of rd.lists.elo){ const m = mv[s.id]; if(typeof m === "number" && m > 0 && (!best || m > best.m)) best = {id:s.id, m}; }
  const filas = list.map((s, i) => { const f = BY_ID[s.id]; return `<li class="vc-fila" data-id="${s.id}"><button class="vc-b" data-act="film" data-id="${s.id}" aria-label="${i + 1}. ${esc(f.t)}">
      <span class="vc-pos">${i + 1}</span>${vcMov(mv[s.id])}${vcCinta(f, 40, true)}
      <span class="vc-txt"><b>${esc(f.t)}</b><small>${f.y} · ${esc(f.d)}</small></span>
      <span class="vc-val"><b>${winPct(s)}%</b><small>de ${s.w + s.l}</small></span></button></li>`; }).join("");
  return `<div class="vc-vivo">
      <p class="vc-live${global && NET.state === "live" ? " on" : ""}"><i aria-hidden="true"></i>${global ? (NET.state === "live" ? "En directo" : "Sin conexión ahora mismo") : "La clasificación de este móvil"}${global ? ` <span id="vc-hace">${NET.state === "live" ? "· actualizada " + vcHace() : ""}</span>` : ""}</p>
      <p class="tab-note">${global ? "La clasificación de todos, con los votos de toda la gente que juega. Se coloca sola mientras miras: si alguien vota, las películas suben o bajan hasta su sitio." : "Cuando vuelva la conexión, verás aquí la clasificación de todos."}</p>
      ${best ? `<p class="vc-best">Hoy lo que más sube: <b>${esc(BY_ID[best.id].t)}</b> <span class="vc-mv sube">▲${best.m}</span></p>` : ""}
    </div>
    ${list.length ? `<ol class="vc-lista">${filas}</ol>` : `<p class="empty">Todavía no hay votos. La primera batalla que juguéis estrena la lista.</p>`}
    <button class="link vc-mas" data-act="go" data-to="ranking">Ver la clasificación entera</button>`;
}
/* Derbis (noviembre de 2026): las parejas que más veces se han enfrentado en las batallas de toda la gente. El servidor
   los lleva en memoria (/api/derbis, [a, b, victorias de a, victorias de b]); aquí se quitan las retiradas y se destacan
   el derbi más jugado, el más igualado y la mayor paliza. Se piden al abrir la pestaña y, como mucho, una vez por minuto. */
const DERBI = {st:0, at:0, list:[]};   // st: 0 sin pedir · 1 pidiendo · 2 listos · 3 sin conexión
function needDerbis(){
  if(DERBI.st === 1 || (DERBI.st === 2 && Date.now() - DERBI.at < 60000)) return;
  if(!DERBI.at) cuenta("derbis");
  DERBI.st = 1;
  fetch("/api/derbis").then(r => r.ok ? r.json() : null).then(d => {
    if(!d || !Array.isArray(d.derbis)) throw new Error("derbis");
    DERBI.list = d.derbis.filter(x => Array.isArray(x) && x.length === 4 && BY_ID[x[0]] && BY_ID[x[1]] && !RETIRED.has(x[0]) && !RETIRED.has(x[1]))
      .map(x => +x[3] > +x[2] ? {a:x[1], b:x[0], wa:+x[3], wb:+x[2]} : {a:x[0], b:x[1], wa:+x[2], wb:+x[3]})
      .map(x => ({...x, n:x.wa + x.wb}));
    DERBI.st = 2; DERBI.at = Date.now();
  }).catch(() => { DERBI.st = DERBI.list.length ? 2 : 3; DERBI.at = Date.now(); })
    .finally(() => { if(S.view === "videoclub" && VC.tab === "derbis") render(); });
}
const derbiTxt = x => `${BY_ID[x.a].t} contra ${BY_ID[x.b].t}: ${x.wa}–${x.wb} en ${x.n} duelos`;
function derbiFila(x, big){
  const A = BY_ID[x.a], B = BY_ID[x.b], pa = Math.round(100 * x.wa / x.n);
  return `<div class="dv${big ? " big" : ""}">
    <button class="dv-f" data-act="film" data-id="${x.a}" aria-label="${esc(A.t)}">${vcCinta(A, big ? 64 : 40, true)}<b>${esc(A.t)}</b></button>
    <span class="dv-m"><span class="dv-score">${x.wa}<i>–</i>${x.wb}</span><small>${x.n} duelos</small></span>
    <button class="dv-f dv-r" data-act="film" data-id="${x.b}" aria-label="${esc(B.t)}">${vcCinta(B, big ? 64 : 40, true)}<b>${esc(B.t)}</b></button>
    <span class="dv-bar" aria-hidden="true"><i style="width:${pa}%"></i></span></div>`;
}
function vcDerbis(){
  needDerbis();
  const L = DERBI.list;
  if(!L.length) return DERBI.st === 3
    ? `<p class="empty">Los derbis necesitan conexión con el servidor. Prueba otra vez dentro de un rato.</p>`
    : DERBI.st === 2 ? `<p class="empty">Todavía no hay derbis: hace falta que dos películas se enfrenten al menos tres veces. Cada batalla que juguéis los acerca.</p>`
    : `<p class="empty">Cargando los derbis…</p>`;
  const iguala = L.filter(x => x.n >= 6).sort((p, q) => Math.abs(p.wa - p.wb) / p.n - Math.abs(q.wa - q.wb) / q.n || q.n - p.n)[0];
  const paliza = L.filter(x => x.n >= 5 && x !== iguala).sort((p, q) => q.wa / q.n - p.wa / p.n || q.n - p.n)[0];
  const top = L[0], resto = L.filter(x => x !== top).slice(0, 12);
  const caso = (t, x, nota) => x && x !== top ? `<div class="dv-caso"><h3 class="dv-h">${t}</h3>${derbiFila(x)}<p class="dv-nota">${nota(x)}</p></div>` : "";
  return `<p class="tab-note">Las parejas que más veces se han enfrentado en las batallas de toda la gente. Toca una película para ver su ficha.</p>
    <div class="dv-caso dv-top"><h3 class="dv-h">El gran derbi</h3>${derbiFila(top, true)}
      <p class="dv-nota">${top.wa === top.wb ? "Empate perfecto: nadie manda en este derbi." : `Manda <b>${esc(BY_ID[top.a].t)}</b>, que gana ${Math.round(100 * top.wa / top.n)} de cada 100.`}</p></div>
    ${caso("La más igualada", iguala, x => x.wa === x.wb ? "Ni una victoria de diferencia." : `Solo ${x.wa - x.wb} ${x.wa - x.wb === 1 ? "victoria" : "victorias"} de diferencia.`)}
    ${caso("La mayor paliza", paliza, x => x.wb ? `${esc(BY_ID[x.b].t)} solo ha ganado ${x.wb} de ${x.n}.` : `${esc(BY_ID[x.b].t)} no ha ganado ni una.`)}
    ${resto.length ? `<h3 class="dv-h">Más derbis</h3><div class="dv-lista">${resto.map(x => derbiFila(x)).join("")}</div>` : ""}`;
}
/* Recomendadas y descubrimientos: una fila por película, con su frase o su «de qué va» */
function vcCatalogo(ids, extra){
  const pos = vcPuestos(vcRank());
  return `<ul class="vc-cat">${vcOrden(ids, pos).map(id => { const f = BY_ID[id], txt = extra(f); return `<li><button class="vc-c" data-act="film" data-id="${id}" aria-label="${esc(f.t)}">
      ${vcCinta(f, 58, true)}
      <span class="vc-ctxt"><b>${esc(f.t)}</b><small>${f.y} · ${esc(f.d)}${pos[id] ? ` · <span class="vc-nm">Nº ${pos[id]}</span>` : ""}</small>${txt ? `<span class="vc-frase">${esc(txt)}</span>` : ""}</span></button></li>`; }).join("")}</ul>`;
}
const vcEnJuego = () => FILMS.filter(f => !RETIRED.has(f.id));
function vcDe(f){ const x = fichaOf(f.id); if(!x) return ""; const s = x.d.split(". "); let h = s[0]; if(h.length < 45 && s[1]) h += ". " + s[1]; return clip(h, 130); }
/* Géneros: una balda por género, que se llena al acercarse a la pantalla */
function vcGeneros(){
  return VC_GENEROS.map(([g, n]) => `<section class="vc-gen"><h3 class="vc-rotulo">${esc(n)}</h3><div class="vc-balda" data-g="${g}" role="list" aria-label="${esc(n)}"></div></section>`).join("");
}
function vcLlenaBalda(el){
  const g = el.dataset.g, pos = vcPuestos(vcRank());
  const ids = vcOrden(vcEnJuego().filter(f => f.g.includes(g)).map(f => f.id), pos).slice(0, VC_BALDA);
  el.innerHTML = ids.map(id => { const f = BY_ID[id]; return `<button class="vc-t" role="listitem" data-act="film" data-id="${id}" aria-label="${esc(f.t)}${pos[id] ? ", puesto " + pos[id] : ""}">${vcCinta(f, 84)}${pos[id] ? `<span class="vc-tn">Nº ${pos[id]}</span>` : ""}</button>`; }).join("");
  el.dataset.hecha = "1";
}
VIEWS.videoclub = {
  top: () => topBack("El videoclub", "movieRetos") + `<button class="icon-btn" data-act="buscar" aria-label="Buscar una película">${I.lupa}</button>`,
  body(){
    const t = VC.tab;
    const tabs = `<div class="tabs vc-tabs" role="tablist">${VC_TABS.map(([k, n]) => `<button role="tab" data-act="vc-tab" data-v="${k}" aria-selected="${t === k}">${n}</button>`).join("")}</div>`;
    let cuerpo;
    if(t === "rec") cuerpo = `<p class="tab-note">Las que lleva la estrella del videoclub, con lo que diría el dependiente.</p>` + vcCatalogo(Object.keys(RECOM).filter(id => BY_ID[id] && !RETIRED.has(id)), f => RECOM[f.id]);
    else if(t === "desc") cuerpo = `<p class="tab-note">Buenas y poco conocidas: las que te recomendaría alguien que ya lo ha visto todo.</p>` + vcCatalogo(vcEnJuego().filter(f => isDesc(f) && !RECOM[f.id]).map(f => f.id), vcDe);
    else if(t === "generos") cuerpo = `<p class="tab-note">Una balda por género. Primero, las que mejor van en la clasificación.</p>` + vcGeneros();
    else if(t === "derbis") cuerpo = vcDerbis();
    else cuerpo = vcDirecto();
    return `<section class="vc">${tabs}${cuerpo}</section>`;
  },
  /* Antes de redibujar «En directo», dónde estaba cada fila: así se ve cómo sube o baja hasta su sitio nuevo */
  antes(){ if(VC.tab !== "directo") return null; const m = {}; document.querySelectorAll(".vc-fila").forEach(e => { m[e.dataset.id] = e.getBoundingClientRect().top; }); return m; },
  mount(prev){
    // al entrar, el ranking del momento; después, cada 20 s mientras se mira «En directo» (ver más abajo)
    if(!prev && VC.tab === "directo" && Date.now() - (NET.at || 0) > 15000) fetchRanking();
    if(prev){
      document.querySelectorAll(".vc-fila").forEach(e => {
        const a = prev[e.dataset.id];
        if(a == null){ e.classList.add("entra"); return; }
        const dy = a - e.getBoundingClientRect().top;
        if(Math.abs(dy) < 2) return;
        e.classList.add(dy > 0 ? "sube" : "baja");
        if(!reduceMotion() && e.animate) e.animate([{transform:`translateY(${dy}px)`}, {transform:"none"}], {duration:dy > 0 ? 900 : 700, easing:"cubic-bezier(.3,.8,.2,1)"});
      });
    }
    clearInterval(VC.tick);
    VC.tick = setInterval(() => { const el = $("#vc-hace"); if(!el || S.view !== "videoclub"){ clearInterval(VC.tick); return; } if(NET.state === "live") el.textContent = "· actualizada " + vcHace(); }, 5000);
    const baldas = [...document.querySelectorAll(".vc-balda:not([data-hecha])")];
    if(baldas.length){
      if(typeof IntersectionObserver === "undefined") baldas.forEach(vcLlenaBalda);
      else{ const ob = new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting){ ob.unobserve(e.target); vcLlenaBalda(e.target); } }), {rootMargin:"300px 0px"}); baldas.forEach(b => ob.observe(b)); }
    }
  }
};
/* «En directo» se mantiene al día solo mientras se mira (y al volver a la pestaña) */
setInterval(() => { if(!document.hidden && S.view === "videoclub" && VC.tab === "directo") fetchRanking(); }, 20000);
document.addEventListener("visibilitychange", () => { if(!document.hidden && S.view === "videoclub" && VC.tab === "directo") fetchRanking(); });
/* La puerta del inicio */
function puertaHTML(){
  return `<button class="puerta-vc" data-act="go" data-to="videoclub"><span class="puerta-ico" aria-hidden="true"><i></i><b>Abierto</b></span>
    <span class="multi-txt"><b>Entra al videoclub</b><span>La clasificación en directo, los derbis, las recomendadas y los géneros</span></span>${I.chev}</button>`;
}

/* ================= ¿Te gustan las historias? (noviembre de 2026) ================= */
/* Libros y audiolibros que a Diego le han atrapado, en public/historias.js. Si la lista está vacía, la sección no sale en
   el inicio. Con AMAZON.tag, lleva Audible y Kindle Unlimited con enlaces de afiliado (ver «Audible y Kindle», abajo).
   Portada real (decisión de Diego, 12 nov 2026): `c` es su archivo en public/libros (300 × 450, lo prepara
   tools/portadas.py) y `l`, el color del lomo que da la herramienta. Sin `c`, una portada de bolsillo inventada.
   El cartón gastado (grano y desgaste), solo en los libros antiguos: anteriores a LIBRO_VIEJO, o con `g:true`
   (`g:false` lo quita). Los nuevos salen limpios, con el mismo volumen y la misma luz. */
const HIST_FMT = {libro:"Libro", audiolibro:"Audiolibro", "las dos":"Libro y audiolibro"};
const HIST = (typeof HISTORIAS !== "undefined" && Array.isArray(HISTORIAS) ? HISTORIAS : [])
  .filter(b => b && typeof b.t === "string" && b.t && typeof b.a === "string" && typeof b.d === "string" && b.d);
const LIBRO_COLOR = [["#7a1f2b", "#f3e6cf"], ["#1f3b5a", "#f1e2c2"], ["#2f5d50", "#f4ead6"], ["#c26a1b", "#21160f"], ["#e9dcc0", "#2a1c14"],
  ["#3a2a52", "#f2e3c8"], ["#a8321d", "#f6e9d2"], ["#d8a521", "#22180e"]];
const hHash = s => { let h = 2166136261; for(const ch of s){ h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const LIBRO_VIEJO = 2000;
const libroViejo = b => typeof b.g === "boolean" ? b.g : Number.isInteger(b.y) && b.y < LIBRO_VIEJO;
const rgbSum = c => parseInt(c.slice(1, 3), 16) + parseInt(c.slice(3, 5), 16) + parseInt(c.slice(5, 7), 16);
/* Las piezas de un libro: sus colores, el lomo, si es antiguo y su portada (la real o la inventada) con su cartón */
function libroPartes(b){
  const [bg, ink] = LIBRO_COLOR[hHash(b.t + b.a) % LIBRO_COLOR.length];
  const viejo = libroViejo(b), real = typeof b.c === "string" && /^[a-z0-9-]+$/.test(b.c);
  const lomo = typeof b.l === "string" && /^#[0-9a-f]{6}$/i.test(b.l) ? b.l : (rgbSum(bg) < rgbSum(ink) ? bg : ink);
  const luz = '<i class="cvhs-luz" aria-hidden="true"></i>';
  const carton = !viejo ? luz : typeof CintaVHS !== "undefined" && CintaVHS.carton ? CintaVHS.carton(b.t) : luz;
  const cara = real ? `<img class="libro-img" src="/libros/${b.c}.webp" alt="" width="300" height="450" loading="lazy" decoding="async">`
    : `<span class="libro-k">${esc((HIST_FMT[b.f] || "Libro").toUpperCase())}</span><b class="libro-t">${esc(b.t)}</b>
    <span class="libro-r"><i></i><i></i><i></i></span><span class="libro-a">${esc(b.a)}</span>`;
  return {bg, ink, lomo, viejo, real, portada: `<span class="libro${real ? " libro-real" : ""}" style="--lb:${bg};--li:${ink}">${cara}${carton}</span>`};
}
function libroHTML(b, w){
  const L = libroPartes(b);
  return `<span class="cvhs-caja libro-caja${L.viejo ? "" : " nuevo"}" style="--w:${w}px;--lomo:${L.lomo}" data-t="${esc(b.t)}" aria-hidden="true">${L.portada}</span>`;
}
/* ---------- El libro que se abre (24 nov 2026) ----------
   Al tocar un libro de la estantería sale en grande, en 3D (CSS, como la cinta): la portada, el lomo con el título (de abajo
   arriba, como en los libros de aquí), el canto de las hojas y la contraportada. Al momento, la tapa se abre sobre el lomo:
   dentro, el ex libris de Diego y, en la primera página, su frase, firmada. Tocándolo se cierra y se vuelve a abrir. Solo
   uno a la vez (en una hoja), nunca en la lista entera. Con «reducir movimiento», se abre sin animación. */
function libro3dHTML(b){
  const L = libroPartes(b), T = b.t.toUpperCase();
  const fsL = Math.max(5, Math.min(9, 84 / Math.max(1, emW(T)))).toFixed(1);
  return `<div class="lb3d${L.viejo ? " viejo" : ""}" role="button" tabindex="0" aria-pressed="false" aria-label="Abrir el libro" style="--lomo:${L.lomo};--lb:${L.bg};--li:${L.ink}">
    <div class="lb-mano"><div class="lb-giro">
      <div class="lb-cara lb-trasera" aria-hidden="true"></div>
      <div class="lb-cara lb-lomo" aria-hidden="true"><span class="lb-lomo-in"><span style="font-size:${fsL}cqw">${esc(T)}</span><small>${esc(b.a)}</small></span></div>
      <div class="lb-cara lb-canto" aria-hidden="true"></div>
      <div class="lb-cara lb-cabeza" aria-hidden="true"></div>
      <div class="lb-cara lb-pie" aria-hidden="true"></div>
      <div class="lb-cara lb-pagina" aria-hidden="true"><small>Por qué te lo recomiendo</small><p>${esc(b.d)}</p><b>— Diego</b></div>
      <div class="lb-tapa">
        <div class="lb-cara lb-portada" aria-hidden="true">${L.portada}</div>
        <div class="lb-cara lb-contra" aria-hidden="true"><span class="lb-exlibris"><small>Ex libris</small><b>Diego</b><span>movieRetos · videoclub</span></span></div>
      </div>
    </div></div>
  </div>`;
}
/* Los enlaces de Amazon de un libro (Audible, Kindle y papel), si los tiene y hay identificador */
function libroLinksHTML(b){
  const asin = x => AMZ && typeof x === "string" && /^[A-Z0-9]{10}$/.test(x) ? x : "";
  const au = asin(b.au), kd = asin(b.kd), pa = asin(b.pa);
  return au || kd || pa ? `<span class="amz-libro">${au ? amzLink("audible", au, `${I.audio}<span>Escuchar en Audible</span>`, "amz-mini c-audible") : ""}${kd ? amzLink("ebook", kd, `${I.lector}<span>Leer en Kindle</span>`, "amz-mini c-kindle") : ""}${pa ? amzLink("papel", pa, `${I.book}<span>Leer en papel</span>`, "amz-mini c-papel") : ""}<span class="amz-tag">Publicidad · enlace de afiliado</span></span>` : "";
}
function openLibro(i){
  const b = HIST[i]; if(!b) return;
  cuenta("libros.abre");
  const f = libroPeli(b);
  openSheet(`<div class="lb-escena">${libro3dHTML(b)}</div>
    <p class="hint lb-pista" aria-hidden="true">Toca el libro para abrirlo</p>
    <h2 class="lb-titulo">${esc(b.t)}</h2>
    <p class="hist-a lb-autor">${[b.a, b.e, b.y].filter(Boolean).map(esc).join(" · ")} · ${esc(HIST_FMT[b.f] || "Libro")}</p>
    <p class="sr-only">${esc(b.d)} — Diego</p>
    ${libroLinksHTML(b)}
    ${f ? `<button class="link hist-p" data-act="film" data-id="${f.id}">Si te gustó <b>${esc(f.t)}</b></button>` : ""}`);
  libroMount($("#layer .lb3d"));
}
function libroMount(el){
  if(!el) return;
  const pista = $("#layer .lb-pista");
  const pon = abierto => {
    el.classList.toggle("abierto", abierto);
    el.setAttribute("aria-pressed", abierto ? "true" : "false");
    el.setAttribute("aria-label", abierto ? "Cerrar el libro" : "Abrir el libro");
    if(pista) pista.textContent = abierto ? "Toca el libro para cerrarlo" : "Toca el libro para abrirlo";
  };
  el.addEventListener("click", () => pon(!el.classList.contains("abierto")));
  el.addEventListener("keydown", e => { if(e.key === "Enter" || e.key === " "){ e.preventDefault(); pon(!el.classList.contains("abierto")); } });
  if(reduceMotion()) pon(true);
  else setTimeout(() => { if(el.isConnected && !el.dataset.tocado) pon(true); }, 650);
  el.addEventListener("pointerdown", () => { el.dataset.tocado = "1"; }, {once:true});
}
/* ---------- Audible y Kindle (afiliados de Amazon, 23 nov 2026) ----------
   Diego: «quiero ser sincero con los jugadores: no quiero anuncios; los afiliados son para seguir manteniendo la web
   gratis y poder seguir haciendo juegos». Solo aquí, en los libros: nunca durante una partida ni en nada infantil.
   Mientras AMAZON.tag (historias.js) esté vacío no sale ningún enlace. Los enlaces van directos a amazon.es con el formato
   que da Amazon (sin pasar por /go/ ni tocar sus parámetros) y llevan «Publicidad» al lado.
   Botones propios, sin logos de Amazon (decisión de Diego: sus marcas no se meten en botones hechos por nosotros): icono
   genérico (auriculares para Audible, un lector para Kindle), texto claro y colores que recuerdan a cada uno.
   rel: con el enlace, «nofollow sponsored noopener» (sin noreferrer: Amazon ve que vienes de movieretos.com, solo el
   dominio, la web dada de alta); sin él, «nofollow noopener noreferrer», para que no sepa de dónde vienes. Hasta que se
   elige, el enlace va sin identificador: así, abierto con una pulsación larga sin pasar por la hoja, va sin él.
   Permiso en el momento: la primera vez que alguien toca uno, una hoja explica en claro qué es y deja elegir, con dos
   botones iguales, ir con el enlace de movieRetos o sin él (al mismo sitio, sin la cookie de afiliado de Amazon). La
   elección se guarda 12 meses en mr.permiso y se cambia en /legal#cookies. Los clics se cuentan en /uso, sin datos. */
const AMZ = typeof AMAZON !== "undefined" && AMAZON && typeof AMAZON.tag === "string" && /^[a-z0-9-]+-21$/.test(AMAZON.tag) ? AMAZON : null;
const AMZ_AUDIBLE = "AMSTM1450129210001";   // el actionCode de los enlaces de Audible para afiliados
const AMZ_NOMBRE = {audible:"Audible", kindle:"Kindle Unlimited", ebook:"Amazon", papel:"Amazon"};
const AMZ_FRASE = "En calidad de Afiliado de Amazon, obtengo ingresos por las compras adscritas que cumplen los requisitos aplicables.";
function amzUrl(k, asin, con){
  const t = con && AMZ ? AMZ.tag : "";
  if(k === "kindle") return "https://www.amazon.es/kindle-dbs/hz/signup" + (t ? "?tag=" + t : "");
  if(k === "ebook" || k === "papel") return "https://www.amazon.es/dp/" + asin + (t ? "?tag=" + t : "");
  const base = asin ? "https://www.amazon.es/hz/audible/mlp/mfpdp/" + asin : "https://www.amazon.es/hz/audible/mlp/mdp/discovery";
  return base + (t ? `?actionCode=${AMZ_AUDIBLE}&tag=${t}` : "");
}
/* null: todavía no ha elegido · true: con el enlace de movieRetos · false: sin él */
function permiso(){
  const p = lsGet("mr.permiso", null);
  return p && typeof p.a === "boolean" && Date.now() - (+p.ts || 0) < 365 * 864e5 ? p.a : null;
}
const amzRel = con => con ? "nofollow sponsored noopener" : "nofollow noopener noreferrer";
const amzClave = (k, asin) => "amazon." + (asin ? (k === "ebook" || k === "papel" ? k : "libro") : k);
const amzLink = (k, asin, html, cls) => { const con = permiso() === true; return `<a class="${cls}" href="${amzUrl(k, asin, con)}" target="_blank" rel="${amzRel(con)}" data-amz="${k}"${asin ? ` data-asin="${asin}"` : ""}>${html}</a>`; };
/* Botón grande de la suscripción: icono genérico, lo que hace en grande, una línea debajo y «Publicidad» al lado */
function amzTile(k, titulo, txt){
  return `<div class="amz-t">
    ${amzLink(k, "", `<span class="amz-ico" aria-hidden="true">${k === "audible" ? I.audio : I.lector}</span><span class="amz-txt"><b>${titulo}</b><small>${txt}</small></span><span class="amz-go" aria-hidden="true">↗</span>`, "amz-cta c-" + k)}
    <span class="amz-tag">Publicidad · enlace de afiliado</span></div>`;
}
function openPermiso(k, asin){
  const ir = (con, txt) => `<a class="btn secondary" href="${amzUrl(k, asin, con)}" target="_blank" rel="${amzRel(con)}" data-permiso="${con ? 1 : 0}" data-k="${k}"${asin ? ` data-asin="${asin}"` : ""}>${txt}</a>`;
  openSheet(`<h2>Antes de ir a ${AMZ_NOMBRE[k]}</h2>
    <p class="lead">Este enlace es de afiliado de Amazon: si compras o te suscribes desde él, Amazon me paga una comisión y a ti no te cuesta más.</p>
    <p class="hint">Para saber que vienes de movieRetos, Amazon usa una cookie suya en su web. Si prefieres que no, ve sin el enlace: llegas al mismo sitio.</p>
    <div class="permiso-dos">${ir(true, "Ir con el enlace de movieRetos")}${ir(false, "Ir sin el enlace")}</div>
    <label class="permiso-rec"><input type="checkbox" id="permiso-rec" checked> Recordar mi elección durante 12 meses</label>
    <p class="hint">La puedes cambiar cuando quieras en <a href="/legal#cookies">Aviso legal › Cookies</a>.</p>`);
}
/* Un enlace de Amazon: sin elección, primero la hoja; con elección, va directo (y se cuenta) */
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("a[data-amz], a[data-permiso]"); if(!a) return;
  const k = a.dataset.amz || a.dataset.k, asin = a.dataset.asin || "";
  if(a.dataset.amz){
    if(permiso() === null){ e.preventDefault(); openPermiso(k, asin); return; }
    cuenta(amzClave(k, asin)); if(permiso() === false) cuenta("amazon.sin");
    return;
  }
  const con = a.dataset.permiso === "1", rec = $("#permiso-rec");
  if(!rec || rec.checked) lsSet("mr.permiso", {a:con, ts:Date.now()});
  cuenta(amzClave(k, asin)); if(!con) cuenta("amazon.sin");
  setTimeout(() => { closeSheet(); if(S.view === "historias") render(); }, 0);
}, true);
VIEWS.historias = {
  top: () => topBack("Historias", "movieRetos"),
  mount(){
    if(S.histFoco == null) return;
    const i = S.histFoco, el = document.getElementById("libro-" + i); S.histFoco = null; if(!el) return;
    el.classList.add("foco");
    el.scrollIntoView({block:"center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"});
    el.focus({preventScroll:true});
    /* Se ha venido a por ese libro (desde su película o el buscador): se abre solo */
    setTimeout(() => { if(S.view === "historias" && !$("#layer").innerHTML) openLibro(i); }, reduceMotion() ? 0 : 450);
  },
  body(){
    const lista = HIST.map((b, i) => { const f = libroPeli(b); return `<li class="hist" id="libro-${i}" tabindex="-1">
      <button class="hist-abre" data-act="libro-abre" data-i="${i}" aria-label="Abrir el libro «${esc(b.t)}»">${libroHTML(b, 92)}<span aria-hidden="true">Ábrelo</span></button>
      <div class="hist-txt"><h3>${esc(b.t)}</h3><p class="hist-a">${[b.a, b.e, b.y].filter(Boolean).map(esc).join(" · ")}</p>
        <p class="hist-f">${b.f === "audiolibro" || b.f === "las dos" ? I.audio : I.book}<span>${esc(HIST_FMT[b.f] || "Libro")}</span></p>
        <p class="hist-d">${esc(b.d)}</p>
        ${libroLinksHTML(b)}
        ${f ? `<button class="link hist-p" data-act="film" data-id="${f.id}">Si te gustó <b>${esc(f.t)}</b></button>` : ""}</div></li>`; }).join("");
    const subs = AMZ ? `<div class="hist-subs" aria-label="Audible y Kindle Unlimited">
        ${amzTile("audible", "Probar gratis en Audible", "Audiolibros para escuchar donde quieras, también sin conexión.")}
        ${amzTile("kindle", "Probar gratis Kindle Unlimited", "Miles de libros para leer en el móvil, la tablet o el Kindle.")}
      </div>
      <p class="hint amz-frase">${AMZ_FRASE} <a href="/legal#afiliacion">Cómo funcionan estos enlaces</a></p>
      <div class="hist-por"><b>Cómo son estos enlaces</b><p>Son enlaces de afiliado de Amazon: si compras o te suscribes desde ellos, Amazon me paga una comisión y a ti no te cuesta más. Los libros los elijo yo porque me gustan, no por los enlaces.</p></div>` : "";
    return `<section class="hist-sec">
      <h2 class="hist-h">¿Te gustan las historias?</h2>
      <p class="lead">Libros y audiolibros que me han atrapado, para que las buenas historias no se pierdan.${AMZ ? "" : " No hay enlaces de compra: es solo para quien le apetezca leer."}</p>
      <p class="hist-firma">— Diego</p>
      ${subs}
      ${lista ? `<ul class="hist-lista">${lista}</ul>` : `<p class="empty">Pronto, los primeros libros que me han atrapado.</p>`}
      <p class="hint">Si no quieres suscribirte, pregunta en tu biblioteca: con eBiblio se pueden pedir prestados libros y audiolibros gratis, también en el móvil.</p>
    </section>`;
  }
};
/* ---------- Buscador (23 nov 2026): «¿Está mi película?» ----------
   Busca entre las películas en juego (nunca las retiradas) por palabras del título, de la dirección o el año, y entre los
   libros de la estantería por título y autor. Aguanta erratas pequeñas (lev) y palabras a medias. Nunca dice cuántas
   películas hay. Si no encuentra la película, ofrece pedirla por correo con el título ya escrito. Sin dependencias: con
   menos de mil títulos no hace falta una librería. Se abre con la lupa del inicio y del videoclub, o con «/». */
const bNorm = s => String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
let BUSCA_IDX = null;
function buscaIdx(){
  return BUSCA_IDX || (BUSCA_IDX = FILMS.filter(f => !RETIRED.has(f.id)).map(f => ({f, t: bNorm(f.t), w: bNorm(f.t + " " + f.d + " " + f.y).split(" ")})));
}
/* Cada palabra buscada tiene que estar: entera (4), al principio de una palabra (3) o con una errata (1). Si falta una, 0. */
function buscaPuntos(toks, words){
  let s = 0;
  for(const k of toks){
    let best = 0;
    for(const w of words){
      if(w === k){ best = 4; break; }
      if(w.startsWith(k)) best = Math.max(best, 3);
      else if(k.length >= 4 && Math.abs(w.length - k.length) <= 2 && lev(w, k) <= (k.length >= 7 ? 2 : 1)) best = Math.max(best, 1);
    }
    if(!best) return 0;
    s += best;
  }
  return s;
}
function buscar(q){
  const n = bNorm(q); if(!n) return {pelis: [], libros: []};
  const toks = n.split(" ");
  const pelis = [];
  for(const x of buscaIdx()){
    let s = buscaPuntos(toks, x.w); if(!s) continue;
    if(x.t === n) s += 10; else if(x.t.startsWith(n)) s += 5;
    if(isCore(x.f.id)) s += .5;
    pelis.push({f: x.f, s});
  }
  const libros = HIST.map((b, i) => ({b, i, s: b && b.t ? buscaPuntos(toks, bNorm(b.t + " " + (b.a || "")).split(" ")) : 0})).filter(x => x.s).sort((a, b) => b.s - a.s);
  /* Las de una errata solo si no hay ninguna que encaje bien («moby» no tiene que sacar «Tod y Toby» si está el libro) */
  const bien = x => x.s >= 3 * toks.length;
  const hayBien = pelis.some(bien) || libros.some(bien);
  const ps = (hayBien ? pelis.filter(bien) : pelis).sort((a, b) => b.s - a.s || a.f.t.localeCompare(b.f.t, "es"));
  return {pelis: ps.slice(0, 10).map(x => x.f), libros: (hayBien ? libros.filter(bien) : libros).slice(0, 4)};
}
const BUSCA_AYUDA = `<p class="hint">Escribe el título, aunque sea a medias o con alguna falta. También vale el director o el año.</p>`;
function buscaPinta(q){
  const box = $("#busca-res"); if(!box) return;
  const n = bNorm(q);
  if(!n){ box.innerHTML = BUSCA_AYUDA; return; }
  const {pelis, libros} = buscar(q);
  const peli = f => `<button class="busca-fila" data-act="film" data-id="${f.id}"><span class="busca-cov">${sleeveSVG(f)}</span><span class="busca-t"><b>${esc(f.t)}</b><span>${f.y} · ${esc(f.d)}</span></span>${I.chev}</button>`;
  const libro = ({b, i}) => `<button class="busca-fila" data-act="libros" data-from="busca" data-i="${i}"><span class="busca-ico" aria-hidden="true">${I.book}</span><span class="busca-t"><b>${esc(b.t)}</b><span>Libro · ${esc(b.a)}</span></span>${I.chev}</button>`;
  box.innerHTML = pelis.map(peli).join("")
    + (libros.length ? `<p class="busca-sec">En la estantería de Diego</p>` + libros.map(libro).join("") : "")
    + (!pelis.length ? (n.length >= 3
        ? `<div class="busca-nada"><p>Esa no la tenemos en el juego.</p><a class="pill-btn" href="${mailSuggest(q)}" data-cuenta="buscar.falta">${I.mail}<span>Pídenosla</span></a></div>`
        : `<p class="hint">Sigue escribiendo…</p>`) : "");
}
function openBuscar(){
  cuenta("buscar");
  openSheet(`<h2>Busca una película</h2>
    <input class="busca-in" id="busca-q" type="search" placeholder="Título, director o año" autocomplete="off" enterkeyhint="search" aria-label="Busca una película por su título, su director o su año">
    <div id="busca-res" class="busca-res" aria-live="polite">${BUSCA_AYUDA}</div>
    <button class="btn secondary" data-act="close-layer">Cerrar</button>`);
  const inp = $("#busca-q"); if(!inp) return;
  inp.focus();   // dentro del toque: así el móvil abre el teclado (y la hoja respeta el foco que ya tiene)
  inp.addEventListener("input", () => buscaPinta(inp.value));
  inp.addEventListener("keydown", e => { if(e.key === "Enter"){ e.preventDefault(); const b = $("#busca-res .busca-fila"); if(b) b.click(); } });
}
/* «/» abre el buscador en el inicio y en el videoclub (en el ordenador) */
document.addEventListener("keydown", e => {
  if(e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey) return;
  if(!["home", "videoclub"].includes(S.view) || $("#layer").firstElementChild) return;
  if(e.target && e.target.closest && e.target.closest("input, textarea, [contenteditable]")) return;
  e.preventDefault(); openBuscar();
});
/* La nota del dependiente (23 nov 2026, pedido por Diego: «que el acceso a los libros sea más claro, en una posición
   destacada, incluso cerca del título»): debajo de Partida rápida, como las tarjetas escritas a mano que dejaban en los
   videoclubs. Papel crema y torcida, para que no compita con el único botón naranja del inicio. Solo con libros. */
/* La película de «Si te gustó…» de un libro. Nunca una de toda la familia: la página de los libros lleva enlaces de
   afiliado y Amazon no admite nada dirigido a menores de 13 años (Fase 1, diciembre de 2026) */
function libroPeli(b){ const f = b && b.p && BY_ID[b.p]; return f && !RETIRED.has(b.p) && !f.g.includes("fam") ? f : null; }
/* Con el mazo Infantil elegido en el inicio, ni la nota del dependiente ni la tarjeta de los libros: llevan a una página
   con enlaces de afiliado (Fase 1, diciembre de 2026) */
function notaDepHTML(){
  if(!HIST.length || S.homeAud === "fam") return "";
  return `<button class="nota-dep" data-act="libros" data-from="nota"><span class="nota-k">El dependiente recomienda</span>
    <span class="nota-t">${I.book}<b>Historias que no se pueden perder</b></span>
    <span class="nota-s">Los libros detrás de las películas, y otros que me han atrapado</span></button>`;
}
/* En la ficha de una película, el libro de la estantería que va con ella («Si te gustó…» al revés). Es un enlace a la página
   de los libros, no a Amazon. No sale en las retiradas ni en las de toda la familia. */
function libroDeHTML(f){
  if(!HIST.length || RETIRED.has(f.id) || f.g.includes("fam")) return "";
  /* Si el libro es la novela de esa misma película (Hamnet, Cumbres borrascosas, «Odisea» de «La Odisea»), «El libro
     original»; si varios libros apuntan a la misma película, manda ese */
  const base = t => bNorm(t).replace(/^(el|la|los|las|the)\s+/, "").replace(/ /g, "");
  const suyos = HIST.map((b, i) => [b, i]).filter(([b]) => b && b.p === f.id); if(!suyos.length) return "";
  const [b, i] = suyos.find(([b]) => base(b.t) === base(f.t)) || suyos[0];
  const k = base(b.t) === base(f.t) ? "El libro original" : "Si te gustó, lee";
  return `<button class="libro-de" data-act="libros" data-from="ficha" data-i="${i}"><span class="libro-de-ico" aria-hidden="true">${I.book}</span><span class="libro-de-t"><small>${k}</small><b>${esc(b.t)}</b><span>${esc(b.a)}</span></span>${I.chev}</button>`;
}
function historiasHTML(){
  // Sin libros, solo si hay Audible y Kindle (AMAZON.tag): entonces lo dice así, sin prometer libros que aún no hay
  if((!HIST.length && !AMZ) || S.homeAud === "fam") return "";
  const sub = HIST.length ? `Libros y audiolibros que me han atrapado${AMZ ? ". Con prueba gratis en Audible y Kindle" : ""}` : "Audiolibros y libros con prueba gratis en Audible y Kindle";
  return `<button class="hist-card" data-act="go" data-to="historias"><span class="hist-ico" aria-hidden="true">${I.book}</span>
    <span class="multi-txt"><b>¿Te gustan las historias?</b><span>${sub}</span></span>${I.chev}</button>`;
}
/* ================= Álbum de cromos de Personajes (noviembre de 2026) ================= */
/* El campeón y el finalista de cada batalla de personajes se pegan en el álbum (mr.album: {id: [día de la primera vez,
   veces]}): dos cromos por batalla, como un sobre, para que se llene a buen ritmo. Solo cuentan los que tienen retrato
   (son los cromos); los huecos llevan su número y su categoría, como en los álbumes de siempre: lo que engancha es ver el
   hueco vacío. Los repetidos se cuentan. Si se deshace el último duelo, se despegan los dos. Todo se queda en este móvil. */
let ALBUM = lsGet("mr.album", {});
if(!ALBUM || typeof ALBUM !== "object" || Array.isArray(ALBUM)) ALBUM = {};
const albumCuenta = () => Object.keys(ALBUM).filter(id => /^p[a-z]\d{3}$/.test(id) && Array.isArray(ALBUM[id]) && (!PJ.list || (PJ.by[id] && PJ.by[id].img))).length;
const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const diaTxt = d => /^\d{4}-\d{2}-\d{2}$/.test(d || "") ? `${+d.slice(8)} de ${MESES[+d.slice(5, 7) - 1]} de ${d.slice(0, 4)}` : "";
/* Pega el campeón y el finalista de una batalla, una vez por batalla (g.alb: los que se han pegado; g.albNuevos: los nuevos) */
function albumPega(g){
  if(!g || !g.champion || g.albDe === g.champion) return;
  const last = String(g.duels[g.duels.length - 1] || "").split(">"), fin = last[0] === g.champion ? last[1] : null;
  g.alb = []; g.albNuevos = []; g.albDe = g.champion;
  for(const id of [g.champion, fin]){
    const p = id && PJ.by[id]; if(!p || !p.img) continue;
    const x = Array.isArray(ALBUM[p.id]) ? ALBUM[p.id] : null;
    ALBUM[p.id] = [x ? x[0] : madridNow().day, (x ? +x[1] || 1 : 0) + 1];
    g.alb.push(p.id); if(!x) g.albNuevos.push(p.id);
  }
  lsSet("mr.album", ALBUM); pjSave();
}
function albumDespega(g){
  if(!g || !g.albDe) return;
  for(const id of (Array.isArray(g.alb) ? g.alb : [])){
    const x = ALBUM[id];
    if(Array.isArray(x)){ if(+x[1] > 1) x[1] = +x[1] - 1; else delete ALBUM[id]; }
  }
  lsSet("mr.album", ALBUM);
  g.alb = null; g.albNuevos = null; g.albDe = null;
}
function albumAvisoHTML(g){
  const ids = g && Array.isArray(g.alb) ? g.alb.filter(id => PJ.by[id]) : []; if(!ids.length) return "";
  const total = PJ.list.filter(q => q.img).length, nuevos = (g.albNuevos || []).filter(id => PJ.by[id]);
  const nombres = ids.map(id => PJ.by[id].n), quien = ids.length > 1 ? `${nombres[0]} y ${nombres[1]}` : nombres[0];
  const titulo = nuevos.length === 2 ? "Dos cromos nuevos para tu álbum" : nuevos.length ? `Cromo nuevo: ${PJ.by[nuevos[0]].n}` : ids.length > 1 ? "Repetidos: ya los tenías" : "Repetido: ya lo tenías";
  return `<button class="alb-aviso${nuevos.length ? " nuevo" : ""}" data-act="go" data-to="pjalbum">
    <span class="alb-aviso-ico" aria-hidden="true">${nuevos.length ? "+" + nuevos.length : "×" + ((ALBUM[ids[0]] || [0, 1])[1])}</span>
    <span class="multi-txt"><b>${esc(titulo)}</b><span>${nuevos.length ? "" : esc(quien) + ". "}Llevas ${albumCuenta()} de ${total}. Ver el álbum</span></span>${I.chev}</button>`;
}
VIEWS.pjalbum = {
  top: () => `<button class="icon-btn" data-act="go" data-to="pj" aria-label="Volver a Personajes">${I.back}</button><h1 class="tb-title"><span class="tb-sub">Personajes</span>Tu álbum de cromos</h1>`,
  body(){
    if(!pjNeed()) return pjLoadingHTML();
    const con = PJ.list.filter(p => p.img), tengo = con.filter(p => ALBUM[p.id]).length;
    const cats = Object.keys(PJ_CATS).map(k => {
      const ps = con.filter(p => p.cat === k).sort((a, b) => (a.id < b.id ? -1 : 1)); if(!ps.length) return "";
      const n = ps.filter(p => ALBUM[p.id]).length;
      return `<section class="alb-cat c-${k}"><h3 class="alb-ch">${esc(PJ_CATS[k])}<small>${n} de ${ps.length}</small></h3><div class="alb-grid">${ps.map(p => {
        const x = ALBUM[p.id], num = p.id.slice(2);
        return x ? `<button class="alb-s on" data-act="alb-ver" data-id="${p.id}" aria-label="${esc(p.n)}, Nº ${num}"><img src="${pjSrc(p)}" alt="" loading="lazy" decoding="async"><span class="alb-n">${num}</span>${+x[1] > 1 ? `<span class="alb-rep">×${x[1]}</span>` : ""}</button>`
          : `<span class="alb-s" role="img" aria-label="Hueco Nº ${num}"><span class="alb-n">${num}</span></span>`; }).join("")}</div></section>`;
    }).join("");
    return `<section class="alb">
      <p class="lead">El campeón y el finalista de cada batalla de personajes se pegan aquí. Los huecos son los que te faltan: ¿los llenarás todos?</p>
      <div class="alb-prog"><b>${tengo}</b><span>de ${con.length} cromos</span><span class="progress" aria-hidden="true"><i style="width:${con.length ? Math.round(100 * tengo / con.length) : 0}%"></i></span></div>
      ${cats}
      <button class="btn primary" data-act="pj-setup" data-k="g">Jugar una batalla para conseguir más</button>
      <p class="hint">El álbum se guarda en este móvil. Cada personaje con retrato nuevo es un hueco más.</p>
    </section>`;
  },
  mount(){ if(PJ.list && !VIEWS.pjalbum.visto){ VIEWS.pjalbum.visto = 1; cuenta("album"); } }
};
/* ================= Rebobinar: tu año en movieRetos (noviembre de 2026) ================= */
/* Como los resúmenes de fin de año de las apps de música, pero con lo que ya guarda este móvil: las batallas (mr.torneos),
   el Reto del día (mr.retohist), «¿Cuántas has visto?» (mr.vistas) y el álbum de cromos (mr.album). No se manda nada a
   ningún sitio. En el inicio sale del 1 de diciembre al 15 de enero (en enero, el año que acaba de terminar); con
   /?rebobinar, siempre. Termina con un perfil de videoclub y una imagen para compartir (rbImage). */
function rbAnio(){ const d = madridNow().day, y = +d.slice(0, 4); return +d.slice(5, 7) === 1 ? y - 1 : y; }
function rbTemporada(){ const d = madridNow().day, m = +d.slice(5, 7); return m === 12 || (m === 1 && +d.slice(8, 10) <= 15); }
/* Qué tipo de socio eres, por las películas que eliges (cada voto cuenta una vez) */
function rbPerfil(win){
  const picks = []; for(const id in win) if(BY_ID[id]) for(let i = 0; i < win[id]; i++) picks.push(BY_ID[id]);
  if(picks.length < 10) return null;
  const share = fn => picks.filter(fn).length / picks.length;
  const yrs = picks.map(f => f.y).sort((a, b) => a - b), med = yrs[Math.floor(yrs.length / 2)];
  const gen = {}; for(const f of picks) for(const g of f.g) if(g !== "fam") gen[g] = (gen[g] || 0) + 1;
  const g = Object.entries(gen).sort((a, b) => b[1] - a[1])[0], gn = g ? (VC_GENEROS.find(x => x[0] === g[0]) || [])[1] : "";
  const p = share(f => isDesc(f) || !isCore(f.id)) >= .4 ? ["Cazador de joyas", "Te van las películas que no conoce todo el mundo. En el videoclub irías directo a la estantería del fondo."]
    : med < 1990 ? ["Nostálgico del VHS", "Tu corazón se quedó en los tiempos de rebobinar la cinta antes de devolverla."]
    : med >= 2012 ? ["Primera fila de estreno", "Lo tuyo es lo último de la cartelera. Si sale el viernes, el sábado ya la has votado."]
    : share(f => f.g.includes("ani")) >= .3 ? ["Alma de dibujos", "La animación te gana siempre, y no hace falta tener diez años para eso."]
    : ["Corazón de taquilla", "Las grandes de siempre, las que llenaban las salas. Sabes lo que te gusta."];
  return {t:p[0], d:p[1], g:gn || ""};
}
function rbDatos(){
  const y = rbAnio(), desde = new Date(y, 0, 1).getTime(), hasta = new Date(y + 1, 0, 1).getTime();
  const docs = LOCAL.filter(d => d && Array.isArray(d.duels) && (d.at || d.upd || 0) >= desde && (d.at || d.upd || 0) < hasta);
  const win = {}, lose = {}, champ = {}; let duels = 0, done = 0;
  for(const d of docs){
    for(const x of d.duels){ const [w, l] = String(x).split(">"); if(!BY_ID[w] || !BY_ID[l]) continue; duels++; win[w] = (win[w] || 0) + 1; lose[l] = (lose[l] || 0) + 1; }
    if(d.done && d.champ && BY_ID[d.champ]){ done++; champ[d.champ] = (champ[d.champ] || 0) + 1; }
  }
  const top = o => { const e = Object.entries(o).filter(([id]) => !RETIRED.has(id)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]; return e ? {id:e[0], n:e[1]} : null; };
  const h = retoHist(), dias = Object.keys(h).filter(k => k.startsWith(y + "-")).sort();
  let racha = 0, run = 0, prev = null;
  for(const d of dias){ run = prev && addDays(prev, 1) === d ? run + 1 : 1; racha = Math.max(racha, run); prev = d; }
  return {y, batallas:docs.length, duels, done, fav:top(win), cam:top(champ), bin:top(lose), perfil:rbPerfil(win),
    retos:dias.length, aciertos:dias.filter(k => h[k] && h[k].w).length, racha,
    vc:viCuenta(), album:albumCuenta()};
}
const vez = n => n === 1 ? "1 vez" : n + " veces";
VIEWS.rebobinar = {
  top: () => topBack("Rebobinar " + rbAnio(), "movieRetos"),
  body(){
    const d = rbDatos(), nada = !d.duels && !d.retos && !d.vc.r && !d.album;
    const cab = `<div class="rb-cab"><p class="rb-rew" aria-hidden="true">◀◀ REW</p><h2 class="rb-h">Rebobinar <em>${d.y}</em></h2>
      <p class="lead">Tu año en movieRetos, con lo que ha guardado este móvil.</p><div class="rb-rayas" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div></div>`;
    if(nada) return `<section class="rb">${cab}<p class="empty">Todavía no hay nada que rebobinar. Juega una batalla o el Reto del día y vuelve: esto se va llenando solo.</p>
      <button class="btn primary" data-act="quick">Partida rápida</button></section>`;
    const f = d.fav && BY_ID[d.fav.id], c = d.cam && BY_ID[d.cam.id], b = d.bin && BY_ID[d.bin.id];
    const carta = (k, cls, html) => `<li class="rb-c${cls ? " " + cls : ""}"><p class="rb-k">${k}</p>${html}</li>`;
    const cine = (x, txt) => `<button class="rb-peli" data-act="film" data-id="${x.id}" aria-label="${esc(x.t)}">${vcCinta(x, 96)}<span><b>${esc(x.t)}</b><small>${x.y} · ${esc(x.d)}</small><em>${txt}</em></span></button>`;
    const items = [
      d.duels ? carta("▶ Duelos", "", `<b class="rb-n">${d.duels}</b><p>duelos votados en ${d.batallas} ${d.batallas === 1 ? "batalla" : "batallas"}${d.done ? `, ${d.done} ${d.done === 1 ? "terminada" : "terminadas"}` : ""}.</p>`) : "",
      f ? carta("▶ Tu película del año", "oro", cine(f, `La elegiste ${vez(d.fav.n)}`)) : "",
      c && (!f || c.id !== f.id) ? carta("▶ Tu campeona", "", cine(c, `Ganó ${d.cam.n} de tus batallas`)) : c ? carta("▶ Y además, tu campeona", "", `<p>Tu película del año también es la que más batallas te ha ganado: <b>${d.cam.n}</b>.</p>`) : "",
      b ? carta("▶ La que más has mandado a la basura", "", cine(b, `La eliminaste ${vez(d.bin.n)}`)) : "",
      d.perfil ? carta("▶ Tu perfil de videoclub", "perfil", `<b class="rb-t">${esc(d.perfil.t)}</b><p>${esc(d.perfil.d)}</p>${d.perfil.g ? `<p class="rb-g">Tu género: <b>${esc(d.perfil.g)}</b></p>` : ""}`) : "",
      d.retos ? carta("▶ Reto del día", "", `<b class="rb-n">${d.retos}</b><p>${d.retos === 1 ? "día jugado" : "días jugados"}, ${d.aciertos} ${d.aciertos === 1 ? "acertado" : "acertados"}. Tu mejor racha: <b>${d.racha} ${d.racha === 1 ? "día" : "días"}</b>.</p>`) : "",
      d.vc.r ? carta("▶ Tu videoclub", "", `<b class="rb-n">${d.vc.v}</b><p>películas vistas de las ${d.vc.r} que has repasado${viNivel(d.vc.v, d.vc.r) ? `. En el carné: <b>${esc(viNivel(d.vc.v, d.vc.r))}</b>` : ""}.</p>`) : "",
      d.album ? carta("▶ Tu álbum de cromos", "", `<b class="rb-n">${d.album}</b><p>${d.album === 1 ? "cromo pegado" : "cromos pegados"} con los campeones y finalistas de tus batallas de personajes.</p>`) : "",
    ].filter(Boolean);
    return `<section class="rb">${cab}<ol class="rb-lista">${items.join("")}</ol>
      <button class="btn primary rb-share" data-act="rb-img">${SHI.more}Compartir mi año</button>
      <p class="hint">Sale de lo que guarda este móvil: no se manda nada a ningún sitio. Si juegas en otro móvil, allí tendrás otro rebobinado.</p></section>`;
  },
  mount(){
    if(!VIEWS.rebobinar.visto){ VIEWS.rebobinar.visto = 1; cuenta("rebobinar"); }
    const cs = [...document.querySelectorAll(".rb-c")];
    if(reduceMotion() || typeof IntersectionObserver === "undefined"){ cs.forEach(c => c.classList.add("on")); return; }
    const ob = new IntersectionObserver(es => es.forEach(e => { if(e.isIntersecting){ ob.unobserve(e.target); e.target.classList.add("on"); } }), {threshold:.2});
    cs.forEach(c => ob.observe(c));
  }
};
/* La imagen para compartir (1080 × 1920, como una historia): el año, la película del año con su cinta, las cifras y el perfil */
async function rbImage(d){
  try{ if(typeof CintaVHS !== "undefined" && CintaVHS.texturas) await Promise.race([CintaVHS.texturas(), sleep(2500)]); }catch(e){}
  try{ await Promise.all(['900 80px "Big Shoulders Display"','400 40px "Courier Prime"','400 40px "VT323"','400 80px "Shrikhand"','700 40px "Figtree"'].map(q => document.fonts.load(q))); }catch(e){}
  const W = 1080, H = 1920, cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d");
  const bg = x.createRadialGradient(W/2, -120, 60, W/2, 0, H); bg.addColorStop(0, "#37274d"); bg.addColorStop(.6, "#1a1324"); bg.addColorStop(1, "#1a1324");
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.textAlign = "center"; x.textBaseline = "alphabetic";
  x.font = '400 64px "VT323", monospace'; x.fillStyle = "#a9e4c4"; x.fillText("◀◀ REBOBINAR", W/2, 150);
  x.font = '900 300px "Big Shoulders Display", Impact, sans-serif';
  x.fillStyle = "#f4b41a"; x.fillText(String(d.y), W/2 + 12, 420 + 12); x.fillStyle = "#f26a2e"; x.fillText(String(d.y), W/2 + 6, 420 + 6); x.fillStyle = "#f8efe0"; x.fillText(String(d.y), W/2, 420);
  ["#8c0027","#dd4111","#f1a512","#a1d4b1","#2baf90"].forEach((c, i) => { x.fillStyle = c; x.fillRect(W/2 - 200 + i*80, 462, 80, 12); });
  let yy = 540;
  const f = d.fav && BY_ID[d.fav.id];
  if(f){
    x.font = '400 46px "VT323", monospace'; x.fillStyle = "#f4b41a"; x.fillText("▶ MI PELÍCULA DEL AÑO", W/2, yy + 10);
    const cw = 380, ch = 627, cx = (W - cw)/2, cy = yy + 40;
    x.save(); x.shadowColor = "#f4b41a"; x.shadowBlur = 50; rrect(x, cx, cy, cw, ch, 10); x.fillStyle = "#dfe2e2"; x.fill(); x.restore();
    x.save(); rrect(x, cx, cy, cw, ch, 10); x.clip();
    if(typeof CintaVHS !== "undefined") CintaVHS.pintar(x, cx, cy, cw, ch, cintaData(f));
    else{ const p = palHex(f); x.fillStyle = "#" + p[1]; x.fillRect(cx, cy, cw, ch); }
    x.restore();
    x.strokeStyle = "#f4b41a"; x.lineWidth = 5; rrect(x, cx, cy, cw, ch, 10); x.stroke();
    yy = cy + ch + 80;
    x.fillStyle = "#e8e2d7"; x.font = '700 46px "Figtree", sans-serif'; x.fillText(clip(f.t, 36), W/2, yy);
    x.fillStyle = "#f4b41a"; x.font = '700 34px "Figtree", sans-serif'; x.fillText("La elegí " + vez(d.fav.n), W/2, yy + 50);
    yy += 70;
  }
  const filas = [
    d.duels ? [String(d.duels), d.duels === 1 ? "duelo votado" : "duelos votados"] : null,
    d.done ? [String(d.done), d.done === 1 ? "batalla terminada" : "batallas terminadas"] : null,
    d.retos ? [String(d.retos), (d.retos === 1 ? "reto del día" : "retos del día") + (d.racha > 1 ? ` · racha de ${d.racha}` : "")] : null,
    d.vc.r ? [String(d.vc.v), d.vc.v === 1 ? "película vista" : "películas vistas"] : null,
  ].filter(Boolean).slice(0, 3);
  yy += 40;
  const colW = W / Math.max(1, filas.length);
  filas.forEach((r, i) => {
    const cx = colW * i + colW / 2;
    x.fillStyle = "#f8efe0"; x.font = '900 110px "Big Shoulders Display", Impact, sans-serif'; x.fillText(r[0], cx, yy + 90);
    x.fillStyle = "#bdb7ca"; x.font = '700 32px "Figtree", sans-serif';
    const words = r[1].split(" "), half = Math.ceil(words.length / 2);
    if(words.length > 2 && x.measureText(r[1]).width > colW - 40){ x.fillText(words.slice(0, half).join(" "), cx, yy + 140); x.fillText(words.slice(half).join(" "), cx, yy + 180); }
    else x.fillText(r[1], cx, yy + 140);
  });
  yy += filas.length ? 250 : 40;
  if(d.perfil){
    x.fillStyle = "#a9e4c4"; x.font = '400 44px "VT323", monospace'; x.fillText("▶ MI PERFIL DE VIDEOCLUB", W/2, yy);
    x.fillStyle = "#f4b41a"; x.font = '900 92px "Big Shoulders Display", Impact, sans-serif'; x.fillText(d.perfil.t.toUpperCase(), W/2, yy + 100);
  }
  x.fillStyle = "#bdb7ca"; x.font = '400 38px "Figtree", sans-serif'; x.fillText("¿Y tu año?", W/2, H - 130);
  x.fillStyle = "#a9e4c4"; x.font = '400 56px "VT323", monospace'; x.fillText("MOVIERETOS.COM", W/2, H - 64);
  return cv;
}
const CLUBA = {
  "alb-ver"(el){
    const p = PJ.by[el.dataset.id], x = p && ALBUM[p.id]; if(!p || !x) return;
    openSheet(`<div class="alb-big">${pjCardHTML(p, {nota:true})}</div>
      <p class="lead" style="text-align:center">En tu álbum desde el ${esc(diaTxt(x[0]))}${+x[1] > 1 ? `. Te ha salido ${x[1]} veces` : ""}.</p>
      <button class="btn primary" data-act="close-layer">Cerrar</button>`);
  },
  async "rb-img"(){
    const d = rbDatos(), f = d.fav && BY_ID[d.fav.id];
    cuenta("compartir");
    shareText = `Mi año en movieRetos: ${d.duels} ${d.duels === 1 ? "duelo votado" : "duelos votados"}${f ? ` y mi película del año es ${f.t}` : ""}${d.perfil ? `. Soy «${d.perfil.t}»` : ""}. ¿Y tú? ${location.origin}`;
    let file = null, dataUrl = "";
    try{ const cv = await rbImage(d); dataUrl = cv.toDataURL("image/png"); const blob = await new Promise(r => cv.toBlob(r, "image/png")); if(blob) file = new File([blob], `movieretos-${d.y}.png`, {type:"image/png"}); }catch(e){}
    try{ if(file && navigator.canShare && navigator.canShare({files:[file]})){ await navigator.share({files:[file], text:shareText, title:"movieRetos"}); return; } }catch(e){ if(e && e.name === "AbortError") return; }
    openSheet(`<h2>Tu año</h2><p class="lead">Mantén pulsada la imagen para guardarla y compártela donde quieras.</p>
      ${dataUrl ? `<img src="${dataUrl}" alt="Tu año ${d.y} en movieRetos" style="width:100%;border-radius:12px;margin-bottom:12px">` : ""}
      <div class="btn-row"><button class="btn secondary" data-act="copy-share">Copiar el texto</button><button class="btn primary" data-act="close-layer">Cerrar</button></div>`);
  },
  async "film-share"(el){
    const f = BY_ID[el.dataset.id]; if(!f) return;
    const url = peliUrl(f), text = `${f.t} en movieRetos: su puesto en el ranking, su bestia negra y sus derbis.`;
    cuenta("compartir");
    try{ if(navigator.share){ await navigator.share({title:f.t, text, url}); return; } }catch(e){ if(e && e.name === "AbortError") return; }
    try{ await navigator.clipboard.writeText(url); toast("Enlace copiado: pégalo donde quieras"); }catch(e){ toast(url); }
  },
  "vc-tab"(el){ VC.tab = el.dataset.v; render(); if(VC.tab === "directo" && Date.now() - (NET.at || 0) > 15000) fetchRanking(); }
};

const A = {
  home(){ closeSheet(); go("home"); },
  reload(){ location.reload(); },
  go(el){ go(el.dataset.to); },
  resume(){ const g = lsGet("mr.current", null); if(g && g.round){ S.game = g; g.showRound = false; if(!Array.isArray(g.stack)) g.stack = []; if(g.champion){ lsDel("mr.current"); go("champ"); } else go("duel"); } },
  quick(){ if(S.homeAud === "fam") A["bt-quick-fam"](); else A["bt-quick"](); },
  "home-aud"(el){ S.homeAud = el.dataset.v === "fam" ? "fam" : "normal"; render(true); },
  "bt-quick"(){ startBattle({deck:"all", theme:"normal", size:16, tickets:false, players:[]}); },
  "bt-quick-fam"(){ startBattle({deck:"all", theme:"fam", size:16, tickets:false, players:[]}); },
  "bt-theme"(el){ S.setup.theme = el.dataset.v; render(true); },
  "cr-theme"(el){ S.crSetup.theme = el.dataset.v; lsSet("mr.crsetup", S.crSetup); render(true); },
  "ne-theme"(el){ S.neSetup.theme = el.dataset.v; lsSet("mr.nesetup", S.neSetup); render(true); },
  "bt-vote"(el){ const want = el.dataset.v === "phones"; if(!!S.setup.room !== want) A["bt-room"](); },
  "bt-room"(){
    S.setup.room = !S.setup.room;
    if(S.setup.room){ if(SALA.role !== "host" || !SALA.code) salaStart("host", newCode(), {key:newKey()}); }
    else salaApagar();
    render(true);
  },
  "sala-help"(){ openSalaHelp(); },
  "mode-help"(el){ openModeHelp(el.dataset.v); },
  "mode-help-all"(){ closeSheet(); go("reglas"); },
  "sala-code"(){
    if(!SALA.code || SALA.role !== "host") return;
    ensureQR();
    openSheet(`<h2>Código de la sala</h2><p class="lead">Quien quiera entrar ahora, que escanee el QR o abra <b>movieretos.com</b>, toque «Unirme a una sala» y escriba el código.</p>
      <div class="code-big">${esc(SALA.code)}</div>
      <div class="sala-qr code-qr">${qrSVG(salaLink(SALA.code))}</div>
      <div class="btn-row" style="margin-top:14px"><button class="btn secondary" data-act="close-layer">Cerrar</button><button class="btn primary" data-act="sala-share">Mandar el enlace</button></div>`);
  },
  fullscreen(){ toggleFullscreen(); },
  "round-go"(){ closeSheet(); if(S.game && S.game.sala) salaSendDuel(); },
  "res-next"(el){ clearInterval(resT); closeSheet(); pick(+el.dataset.side); },
  "res-wait"(el){
    clearInterval(resT);
    const nx = $("#res-next"); if(nx) nx.textContent = "Siguiente duelo";
    el.textContent = "Comentadlo con calma"; el.disabled = true;
  },
  "tie-revote"(){ const g = S.game; if(!g || !g.sala) return; g.vtry = (g.vtry || 0) + 1; closeSheet(); salaSendDuel(); toast("Otra vez: ¡a votar!"); },
  "sala-help-join"(){ closeSheet(); go("join"); },
  "net-why"(){ openNetWhy(); },
  "sala-new"(){ salaStart("host", newCode(), {key:newKey()}); render(true); },
  "sala-share"(){ shareOut(`Entra en mi sala de movieRetos para votar: código ${SALA.code}`, salaLink(SALA.code)); },
  "sala-close"(){ salaSend({t:"close"}); },
  "bt-mixed"(){ S.setup.mixed = !S.setup.mixed; render(true); },
  hand(el){
    const g = S.game; if(!g || !g.sala) return;
    const i = +el.dataset.s; g.hand[i] = Math.max(0, Math.min(99, g.hand[i] + (+el.dataset.d)));
    salaSend({t:"hand", id:duelKey(g), v:g.hand}); vibrate(10); salaRefresh();
  },
  "sala-vote"(el){ const st = SALA.state; if(!st || !st.duel || !st.open || st.pclosed || (st.you && st.you.vote != null)) return; if(!salaOpen()){ toast("Sin conexión con la sala: tu voto no ha salido. Espera a que vuelva."); return; } salaSend({t:"vote", id:st.duel.id, c:+el.dataset.c}); vibrate(15); sfx("pick"); },
  "join-go"(){
    const code = ($("#join-code").value || "").toUpperCase().replace(/[^A-Z]/g, "");
    const name = ($("#join-name").value || "").trim().slice(0, 18);
    S.joinCode = code;
    if(code.length !== 4){ toast("El código tiene 4 letras"); return; }
    if(!name){ toast("Escribe tu nombre"); return; }
    lsSet("mr.name", name);
    let pid = lsGet("mr.pid", ""); if(!/^[a-z0-9]{8,24}$/.test(pid)){ pid = newPid(); lsSet("mr.pid", pid); }
    salaStart("player", code, {pid, name});
    go("sala");
  },
  "sala-retry"(){ const code = SALA.code; salaStop(); SALA.role = null; S.joinCode = code || S.joinCode; go("join"); },
  "sala-leave"(){ closeSheet(); if(SALA.role === "player") salaSend({t:"leave"}); salaStop(); SALA.role = null; go("home"); },
  "sala-kick"(el){ salaSend({t:"kick", pid:el.dataset.pid}); },
  "sala-ask"(){
    openSheet(`<h2>¿Salir de la sala?</h2><p class="lead">Dejarás de votar desde este móvil. Puedes volver a entrar con el mismo código.</p>
      <div class="btn-row"><button class="btn secondary" data-act="close-layer">Seguir</button><button class="btn primary" data-act="sala-leave">Salir</button></div>`);
  },
  sound(){ SOUND = !SOUND; lsSet("mr.sound", SOUND); if(SOUND) sfx("point"); render(true); },
  async "copy-mail"(){ try{ await navigator.clipboard.writeText(MAIL); toast("Dirección copiada: " + MAIL); }catch(e){ toast(MAIL); } },
  async "copy-share"(){ try{ await navigator.clipboard.writeText(shareText); toast("Texto copiado"); }catch(e){ toast(shareText); } },
  async "share-text"(){ try{ await navigator.share({title:"movieRetos", text:shareText}); }catch(e){} },
  share(){ shareChamp(); },
  libros(el){
    const from = ["ficha", "busca"].includes(el.dataset.from) ? el.dataset.from : "nota";
    cuenta("libros." + from);
    S.histFoco = el.dataset.i != null ? +el.dataset.i : null;
    if(from !== "nota") closeSheet();
    go("historias");
  },
  "libro-abre"(el){ openLibro(+el.dataset.i); },
  buscar(){ openBuscar(); },
  "share-open"(){ openSheet(`<h2>Pásaselo a alguien</h2><p class="lead">Es gratis, sin registro y se juega desde el móvil. Manda el enlace por donde quieras.</p>${shareBarHTML("home", false)}<button class="btn secondary" data-act="close-layer" style="margin-top:14px">Cerrar</button>`); },
  async "sh-copy"(el){ const d = SHARE_CTX[el.dataset.k] || shareData(el.dataset.k); try{ await navigator.clipboard.writeText(d.text + " " + d.url); toast("Enlace copiado: pégalo donde quieras"); }catch(e){ toast(d.url); } },
  "sh-app"(el){
    // Instagram y TikTok no dejan escribir el mensaje desde una web: se copia y se abre la app para pegarlo
    const d = SHARE_CTX[el.dataset.k] || shareData(el.dataset.k), ig = el.dataset.app === "ig";
    try{ navigator.clipboard.writeText(d.text + " " + d.url).then(() => toast("Enlace copiado: pégalo en " + (ig ? "Instagram" : "TikTok")), () => toast(d.url)); }catch(e){ toast(d.url); }
    window.open(ig ? "https://www.instagram.com/direct/inbox/" : "https://www.tiktok.com/", "_blank", "noopener,noreferrer");
  },
  async "sh-more"(el){ const d = SHARE_CTX[el.dataset.k] || shareData(el.dataset.k); try{ await navigator.share({title:"movieRetos", text:d.text, url:d.url}); }catch(e){} },

  install(){ const e = S.install; if(!e) return; S.install = null; if($("#layer").innerHTML) closeSheet(); e.prompt(); render(true); },
  "bt-size"(el){ S.setup.size = +el.dataset.v; render(true); },
  "bt-tickets"(){ S.setup.tickets = !S.setup.tickets; render(true); },
  "bt-addp"(){ S.setup.players.push(""); render(true); const i = $("#bt-p" + (S.setup.players.length-1)); if(i) i.focus(); },
  "bt-delp"(el){ S.setup.players.splice(+el.dataset.i, 1); render(true); },
  "bt-start"(){ startBattle(); },
  "bt-again"(){ go("btsetup"); },
  "bt-quit"(){
    openSheet(`<h2>¿Salir de la batalla?</h2><p class="lead">${salirCuenta(S.game.duels.length)} Puedes continuarla más tarde desde el inicio.</p>
      <div class="btn-row"><button class="btn secondary" data-act="close-layer">Seguir jugando</button><button class="btn primary" data-act="bt-leave">Salir</button></div>
      <button class="link" data-act="bt-abandon" style="display:block;margin:14px auto 0">Abandonar del todo</button>`);
  },
  "bt-leave"(){ closeSheet(); if(S.game && S.game.sala) salaSend({t:"idle", m:"La batalla está en pausa"}); go("home"); },
  "bt-abandon"(){ lsDel("mr.current"); if(S.game && S.game.sala){ salaSend({t:"idle", m:"La batalla ha terminado"}); } S.game = null; closeSheet(); go("home"); },
  pick(el){ tapPick(+el.dataset.side); },
  undo(){ undo(); },
  tie(){ const g = S.game; if(!g || S.busy || g.champion) return; openTie(); },
  "tie-oscars"(){ tieOscars(); },
  "tie-coin"(){ tieCoin(); },
  "tie-elder"(){ closeSheet(); toast("Que el más veterano toque su película"); },
  "close-layer"(){ closeSheet(); },
  "sheet-bg"(el, e){ if(e.target === el) closeSheet(); },
  "rk-scope"(el){ S.rank.scope = el.dataset.v; render(true); },
  info(el){ openInfo(el.dataset.id); },
  "rk-tab"(el){ S.rank.tab = el.dataset.v; render(true); },
  "rk-serie"(el){ S.rank.serie = el.dataset.v; render(true); },
  film(el){ openFilm(el.dataset.id); },
  "cr-time"(el){ S.crSetup.time = +el.dataset.v; render(true); },
  "cr-pen"(){ S.crSetup.penalty = !S.crSetup.penalty; render(true); },
  "cr-addp"(){ S.crSetup.players.push(""); render(true); const i = $("#cr-p" + (S.crSetup.players.length-1)); if(i) i.focus(); },
  "cr-delp"(el){ if(S.crSetup.players.length <= (S.crSetup.room ? 1 : 2)) return; S.crSetup.players.splice(+el.dataset.i, 1); render(true); crSendSetup(); },
  "cr-start"(){
    const su = S.crSetup, miss = su.room && SALA.role === "host" && SALA.code ? crMissing(su) : [];
    if(miss.length && !su.force){ su.force = true; toast("Faltan por entrar: " + miss.join(", ") + ". Toca otra vez para empezar igualmente."); setTimeout(() => { su.force = false; }, 6000); return; }
    su.force = false; crStart();
  },
  "cr-restart"(){ go("crsetup"); },
  pen(el){
    if(!crBoard) return;
    crBoard.color = PEN[+el.dataset.i]; crBoard.erase = false;
    document.querySelectorAll(".pen").forEach(b => b.classList.toggle("on", b === el));
    const er = $('[data-act="pen-erase"]'); if(er) er.setAttribute("aria-pressed", "false");
  },
  "pen-erase"(el){
    if(!crBoard) return;
    crBoard.erase = !crBoard.erase; el.setAttribute("aria-pressed", String(crBoard.erase));
    document.querySelectorAll(".pen").forEach(b => b.classList.toggle("on", !crBoard.erase && PEN[+b.dataset.i] === crBoard.color));
  },
  "pen-undo"(){ if(crBoard) crBoard.undo(); },
  "pen-clear"(){ if(crBoard) crBoard.clear(); },
  "cr-goal"(el){ S.crSetup.goal = +el.dataset.v; lsSet("mr.crsetup", S.crSetup); render(true); },
  "cr-hand-me"(){ const c = S.cr; if(c && c.hi >= 0) crHand({ri:c.hi}); },
  "cr-hand-ok"(){ crJudge(true); },
  "cr-hand-no"(){ crJudge(false); },
  "p-hand"(){ const st = SALA.state; if(!st || !st.cr || st.cr.phase !== "play") return; if(!salaOpen()){ toast("Sin conexión con la sala: espera a que vuelva."); return; } salaSend({t:"hand", id:st.cr.id}); vibrate(20); },
  "cr-skip"(){ if(S.cr) crNext(); },
  "cr-local"(){ const c = S.cr; if(!c) return; c.local = true; render(true); },
  "cr-reveal"(){ if(!S.cr || S.cr.phase !== "pass") return; crDraw(); S.cr.phase = "card"; S.cr.face = null; S.cr.swaps = 0; render(); },
  "cr-other"(){ const c = S.cr; if(!c || c.phase !== "card" || (c.swaps || 0) >= CR_SWAPS) return; c.swaps = (c.swaps || 0) + 1; crDraw(); render(true); },
  "cr-face"(el){ S.cr.face = +el.dataset.i; S.cr.star = true; S.cr.vowel = null; render(true); },
  "cr-go"(){ const c = S.cr; if(!c || c.phase !== "card") return; c.phase = "play"; c.end = Date.now() + c.time*1000; render(); },
  "cr-hit"(){
    const c = S.cr; if(!c || c.phase !== "play") return;
    openSheet(`<h2 data-tn="${c.tn || 0}">¿Quién la ha adivinado?</h2><p class="lead">Era <b>${esc(BY_ID[c.film].t)}</b>.${c.players.length >= 3 ? ` ${esc(c.players[c.turn].n)} también suma un punto.` : ""}</p>
      ${c.players.map((p,i) => i === c.turn ? "" : `<button class="opt" data-act="cr-winner" data-i="${i}"><span><b>${esc(p.n)}</b><span>${p.c} ${p.c===1?"punto":"puntos"}</span></span><span class="pts">+1</span></button>`).join("")}
      <button class="btn secondary" data-act="close-layer" style="margin-top:4px">Seguir jugando</button>`);
  },
  "cr-winner"(el){
    const c = S.cr, h = el.closest("#layer") && $("#layer [data-tn]");
    if(!c || c.phase !== "play" || !BY_ID[c.film] || (h && +h.dataset.tn !== (c.tn || 0))){ closeSheet(); return; }
    crAward(+el.dataset.i, false);
  },
  "ne-room"(){
    const su = S.neSetup; su.room = !su.room;
    if(su.room){ if(SALA.role !== "host" || !SALA.code) salaStart("host", newCode(), {key:newKey()}); crSetupSent = ""; }
    else salaApagar();
    lsSet("mr.nesetup", su); render(true);
  },
  "cr-room"(){
    const su = S.crSetup; su.room = !su.room;
    if(su.room){ if(SALA.role !== "host" || !SALA.code) salaStart("host", newCode(), {key:newKey()}); crSetupSent = ""; }
    else salaApagar();
    render(true);
  },
  "sala-who"(el){ salaSend({t:"who", i:+el.dataset.i}); vibrate(15); },
  "p-act"(el){ const st = SALA.state; if(!st || !st.cr || el.disabled) return; salaSend({t:"act", a:el.dataset.a, i:+el.dataset.i || 0, id:st.cr.id}); vibrate(12); },
  "cr-fail"(){ const c = S.cr; if(!c || c.phase !== "play" || !BY_ID[c.film]) return; clearInterval(crTimer); const me = c.players[c.turn]; let msg = `Era ${BY_ID[c.film].t}`; c.last = `Nadie adivinó ${BY_ID[c.film].t}`; c.res = {w:null, title:BY_ID[c.film].t}; if(c.penalty && me.c > 0){ me.c--; msg += ` · ${me.n} pierde una carta`; } toast(msg); crNext(); },
  "cr-quit"(){
    openSheet(`<h2>¿Terminar la partida?</h2><p class="lead">Se muestra la clasificación final con las cartas de cada uno.</p>
      <div class="btn-row"><button class="btn secondary" data-act="close-layer">Seguir</button><button class="btn gold" data-act="cr-end">Terminar</button></div>`);
  },
  "cr-end"(){ clearInterval(crTimer); closeSheet(); S.cr.phase = "end"; keepAwake(false); render(); },
  "cr-resume"(){
    const c = lsGet("mr.cr", null); if(!c || !c.players || c.phase === "end") return;
    S.cr = c;
    if(c.sala && c.sala.code && !(SALA.role === "host" && SALA.code === c.sala.code)) salaStart("host", c.sala.code, {key:c.sala.key});
    go("cr");
  },
  "ne-resume"(){
    const n = lsGet("mr.ne", null);
    if(n && n.players && n.phase !== "end"){
      S.ne = n;
      if(n.sala && n.sala.code && !(SALA.role === "host" && SALA.code === n.sala.code)) salaStart("host", n.sala.code, {key:n.sala.key});
      go("ne");
    }
  },
  "ne-rounds"(el){ S.neSetup.rounds = +el.dataset.v; render(true); },
  "ne-speed"(el){ S.neSetup.speed = +el.dataset.v; render(true); },
  "ne-addp"(){ S.neSetup.players.push(""); render(true); const i = $("#ne-p" + (S.neSetup.players.length-1)); if(i) i.focus(); },
  "ne-delp"(el){ S.neSetup.players.splice(+el.dataset.i, 1); render(true); crSendSetup(S.neSetup); },
  "ne-start"(){ neStart(); },
  "ne-restart"(){ go("nesetup"); },
  "ne-go"(){ const ne = S.ne; if(!ne || ne.phase !== "ready") return; if(!ne.deck.length) ne.deck = mixDeck(poolFor(S.neSetup)); ne.film = ne.deck.pop(); ne.order = neNewOrder(neCount(BY_ID[ne.film].t)); ne.pos = 0; ne.pts = 0; ne.res = null; ne.tn = (ne.tn || 0) + 1; ne.phase = "writing"; render(); },
  "ne-stop"(){ const ne = S.ne; if(ne.phase !== "writing") return; clearInterval(neTimer); ne.pts = Math.max(1, neCount(BY_ID[ne.film].t) - ne.pos); ne.phase = "check"; vibrate(40); render(); },
  "ne-check"(){ if(!S.ne || S.ne.phase !== "check") return; S.ne.phase = "judge"; render(); },
  "ne-award"(el){
    const ne = S.ne; if(!ne || !ne.film || !["writing", "check", "judge"].includes(ne.phase)) return;
    const i = +el.dataset.i;
    if(i >= 0){ ne.players[i].c += ne.pts; toast(`+${ne.pts} para ${ne.players[i].n}`); sfx("point"); }
    ne.res = {w:i >= 0 ? ne.players[i].n : null, title:BY_ID[ne.film].t};
    ne.round++; ne.film = null; ne.pos = 0;
    ne.phase = ne.round > ne.rounds ? "end" : "ready";
    if(ne.phase === "end") keepAwake(false);
    render();
  },
  "ne-quit"(){
    openSheet(`<h2>¿Apagar el cartel?</h2><p class="lead">Se muestra la clasificación final con los puntos de cada uno.</p>
      <div class="btn-row"><button class="btn secondary" data-act="close-layer">Seguir</button><button class="btn neonb" data-act="ne-end">Terminar</button></div>`);
  },
  "ne-end"(){ clearInterval(neTimer); closeSheet(); S.ne.phase = "end"; keepAwake(false); render(); },
  "rt-letter"(el){
    const r = rtCur(); if(!r || r.done) return;
    if(rtTotal(BY_ID[r.film]) - r.pos <= 1) return;   // la última letra no se pide: o se acierta o se rinde uno
    const k = rtNext(r, el.dataset.v === "v"); if(k < 0) return;
    r.ord = [...rtOrd(r), k]; r.pos = r.ord.length; rtGuarda(r); S.rtAnim = k; sfx("letter"); vibrate(8); render(true);
  },
  "rt-pro"(){ if(retoProrroga()) go("retop"); else render(); },
  /* Rendirse se puede en cualquier momento (antes había que pedir todas las letras hasta la última: diciembre de 2026) */
  "rt-rinde"(){
    const r = rtCur(); if(!r || r.done) return;
    openSheet(`<h2>¿Te rindes?</h2><p class="lead">Verás qué película era y te quedas sin puntos.${r.esc ? "" : " Tu racha no se pierde: cuenta haberlo jugado."}</p>
      <div class="btn-row"><button class="btn secondary" data-act="close-layer">Seguir</button><button class="btn neonb" data-act="rt-giveup">Me rindo</button></div>`);
  },
  "rt-giveup"(){ if(!rtCur()) return; retoFinish(false); },
  "rt-guess"(){
    const r = rtCur(); if(!r || r.done) return;
    const left = rtTotal(BY_ID[r.film]) - r.pos;
    openSheet(`<h2>¿Qué película es?</h2>
      <p class="lead">Si aciertas, te llevas <b>${ptsWord(rtNota(r.pos, r.pos + left))}</b>. Si fallas, gastas un intento${r.lives > 1 ? ` (te quedan ${r.lives})` : ": es el último"}.</p>
      <input id="rt-in" class="big-input name" maxlength="80" placeholder="Escribe el título" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="go" aria-label="Título de la película">
      <p class="join-error" id="rt-err" role="alert" hidden></p>
      <div class="btn-row" style="margin-top:12px"><button class="btn secondary" data-act="close-layer">Volver</button><button class="btn neonb" data-act="rt-check">Comprobar</button></div>`);
    setTimeout(() => { const i = $("#rt-in"); if(i) i.focus(); }, 60);
  },
  "rt-check"(){
    const r = rtCur(), inp = $("#rt-in"); if(!r || r.done || !inp) return;
    const g = inp.value.trim(), err = $("#rt-err");
    const res = matchTitle(g, r.film);
    if(res === "empty"){ err.textContent = "Escribe un título"; err.hidden = false; inp.focus(); return; }
    if(res === "ambig"){ err.textContent = "Casi: escribe el título completo."; err.hidden = false; inp.focus(); return; }
    if(res === "ok"){ retoFinish(true); return; }
    // La misma respuesta equivocada otra vez no gasta otro intento (un doble toque o volver a mandarla sin querer)
    if(r.tries.some(t => normTitle(t) === normTitle(g))){ err.textContent = "Esa ya la has probado: no es."; err.hidden = false; inp.select(); return; }
    r.lives--; r.tries.push(g.slice(0, 40)); rtGuarda(r); vibrate([30, 40, 30]);
    if(r.lives <= 0){ retoFinish(false); return; }
    sfx("wrong"); closeSheet(); toast(`No es esa. Te ${r.lives === 1 ? "queda 1 intento" : "quedan " + r.lives + " intentos"}`); render(true);
  },
  "rt-vote"(el){
    const r = rtCur(); if(!r || !r.done || r.vote != null) return;
    r.vote = +el.dataset.c; lsSet("mr.reto", r);
    retoSend({day:r.day, kind:"duel", v:r.vote}); sfx("pick"); vibrate(15); render(true);
  },
  "rt-retar"(){
    const r = rtCur(); if(!r || !r.done) return;
    openSheet(`<h2>${esc(retarTxt())}</h2><p class="lead">${retados().length ? "Le llega un enlace con tu marca, sin decir la película, y ve quién ha ganado." : "Le llega un enlace con tu marca, sin decir la película. Juega el mismo reto y al terminar ve quién ha ganado."} Vale hasta medianoche.</p>
      <label class="field-label" for="rt-name">Tu nombre, para que sepa quién le reta</label>
      <input id="rt-name" class="big-input name" maxlength="18" value="${esc(savedName())}" placeholder="Opcional" autocomplete="off" enterkeyhint="done">
      <button class="btn gold" data-act="rt-retar-go" style="margin-top:12px">${retados().length ? "Mandar mi marca" : "Mandar el reto"}</button>
      <div id="rt-retar">${shareBarHTML("retar", "O directamente por aquí")}</div>`);
  },
  "rt-retar-go"(){ const r = rtCur(); if(!r || !r.done) return; const d = retarData(r); cuenta("reto.retar"); shareOut(d.text, d.url); },
  async "rt-share"(){
    const r = rtCur(); if(!r || !r.done) return;
    shareText = retoShareText(r);
    try{ if(navigator.share){ await navigator.share({text:shareText}); return; } }catch(e){ if(e && e.name === "AbortError") return; }
    try{ await navigator.clipboard.writeText(shareText); toast("Resultado copiado: pégalo donde quieras"); }
    catch(e){ openSheet(`<h2>Tu resultado</h2><p class="lead">Cópialo y pégalo donde quieras.</p><pre class="share-pre">${esc(shareText)}</pre><button class="btn secondary" data-act="close-layer">Cerrar</button>`); }
  }
};
Object.assign(A, PJA, VCA, CLUBA, ESA);
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]"); if(!el) return;
  if(el.disabled) return;
  const fn = A[el.dataset.act]; if(fn) fn(el, e);
});
let crNameT = null, hnT = null;
document.addEventListener("submit", e => {
  if(e.target && e.target.id === "sala-guess-form"){ e.preventDefault(); salaGuess(); }
});
document.addEventListener("toggle", e => { if(e.target && e.target.id === "bt-more") S.btMore = e.target.open; }, true);
document.addEventListener("input", e => {
  const t = e.target;
  if(t.dataset.btPlayer != null){ S.setup.players[+t.dataset.btPlayer] = t.value; }
  if(t.dataset.crPlayer != null){ S.crSetup.players[+t.dataset.crPlayer] = t.value; lsSet("mr.crsetup", S.crSetup); clearTimeout(crNameT); crNameT = setTimeout(crSendSetup, 400); }
  if(t.id === "sala-name"){ lsSet("mr.name", t.value.trim().slice(0, 18)); clearTimeout(hnT); hnT = setTimeout(() => salaSend({t:"hname", name:hostName()}), 400); }
  if(t.id === "cp-name" && S.cp){
    const c = S.cp, v = cpNombre(t.value);
    if(c.rol === "a") c.na = v; else if(c.rol === "b") c.nb = v;
    if(v) lsSet("mr.name", v);
    cpGuarda();
    const box = $("#cp-share"); if(box) box.innerHTML = shareBarHTML("compat", "O directamente por aquí");
  }
  if(t.id === "rt-name"){ lsSet("mr.name", cpNombre(t.value)); const box = $("#rt-retar"); if(box) box.innerHTML = shareBarHTML("retar", "O directamente por aquí"); }
  if(t.id === "es-q") esPinta(t.value);
  if((t.id === "es-msg" || t.id === "es-n") && S.es){
    if(t.id === "es-msg") S.es.msg = esTexto(t.value); else { S.es.n = cpNombre(t.value); lsSet("mr.name", S.es.n); }
    const box = $("#es-share"); if(box) box.innerHTML = shareBarHTML("esconde", "O directamente por aquí");
  }
  if(t.id === "join-code"){ const v = t.value.toUpperCase().replace(/[^A-Z]/g, ""); if(v !== t.value) t.value = v; }
  if(t.dataset.nePlayer != null){ S.neSetup.players[+t.dataset.nePlayer] = t.value; lsSet("mr.nesetup", S.neSetup); clearTimeout(crNameT); crNameT = setTimeout(() => crSendSetup(S.neSetup), 400); }
});
document.addEventListener("keydown", e => {
  if(S.view === "duel" && !$("#layer").innerHTML){
    if(e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "1") tapPick(0);
    else if(e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "2") tapPick(1);
    else if(e.key === "f" || e.key === "F") toggleFullscreen();
  }
  if(S.view === "compat" && !$("#layer").innerHTML && S.cp && S.cp.paso === "duelo"){
    if(e.key === "ArrowUp" || e.key === "ArrowLeft" || e.key === "1") cpPick(0);
    else if(e.key === "ArrowDown" || e.key === "ArrowRight" || e.key === "2") cpPick(1);
  }
  if(S.view === "vistas" && !$("#layer").innerHTML && S.vi.paso === "carta"){
    if(e.key === "ArrowRight" || e.key === "s" || e.key === "S") viSet("v");
    else if(e.key === "ArrowLeft" || e.key === "n" || e.key === "N") viSet("n");
    else if(e.key === "ArrowUp" || e.key === "q" || e.key === "Q") viSet("p");
  }
  if(e.key === "Escape" && $("#layer").innerHTML) closeSheet();
  if(e.key === "Enter" && e.target && e.target.id === "rt-in"){ e.preventDefault(); A["rt-check"](); }
});
window.addEventListener("hashchange", () => {
  if(location.hash === "#ranking" && S.view !== "ranking") go("ranking");
  else if(location.hash === "#reglas" && S.view !== "reglas") go("reglas");
});

/* ================= Arranque ================= */
function start(){
  const qs = new URLSearchParams(location.search);
  const sc = (qs.get("sala") || "").toUpperCase().replace(/[^A-Z]/g, "");
  if(sc.length === 4){ S.joinCode = sc; S.view = "join"; history.replaceState(null, "", "/"); }
  else if(qs.has("reto")){ S.view = "reto"; history.replaceState(null, "", "/"); }
  else if(qs.has("r")){   // alguien te reta con su marca de hoy
    const v = retadoAbre(qs.get("r"), qs.get("a"));
    if(v === "ok") cuenta("reto.retado"); else if(v === "otro") S.avisoReto = 1;
    S.view = "reto"; history.replaceState(null, "", "/");
  }
  else if(qs.has("personajes")){ S.view = "pj"; history.replaceState(null, "", "/"); }
  else if(qs.has("c")){ if(cpAbre(qs.get("c"), qs.get("a"), qs.get("b"))) S.view = "compat"; history.replaceState(null, "", "/"); }   // un test de compatibilidad que te han mandado
  else if(qs.has("e")){ if(escAbre(qs.get("e"))) S.view = "escondida"; else S.avisoEsc = 1; history.replaceState(null, "", "/"); }   // una película que te han escondido
  else if(qs.has("esconde")){ S.view = "esconde"; history.replaceState(null, "", "/"); }
  else if(qs.has("compat")){ S.view = "compat"; history.replaceState(null, "", "/"); }
  else if(qs.has("vistas")){ S.view = "vistas"; history.replaceState(null, "", "/"); }
  else if(qs.has("videoclub")){ S.view = "videoclub"; cuenta("videoclub"); history.replaceState(null, "", "/"); }
  else if(qs.has("historias") && (HIST.length || AMZ)){ S.view = "historias"; cuenta("historias"); history.replaceState(null, "", "/"); }
  else if(qs.has("rebobinar")){ S.view = "rebobinar"; history.replaceState(null, "", "/"); }
  else if(qs.has("peli")){ const id = qs.get("peli"); if(BY_ID[id] && !RETIRED.has(id)) S.abrePeli = id; history.replaceState(null, "", "/"); }   // desde /pelicula/…
  else if(location.hash === "#ranking") S.view = "ranking";
  else if(location.hash === "#reglas") S.view = "reglas";
  // Si se entra directo a una pantalla, la portada queda debajo para que «atrás» lleve al inicio
  if(S.view !== "home"){ try{ history.replaceState(null, "", "/"); history.pushState({mr:1, v:S.view}, "", navUrl(S.view)); }catch(e){} }
  render();
  if(S.avisoEsc){ S.avisoEsc = 0; toast("Ese enlace ha llegado incompleto. Pide que te lo manden otra vez"); }
  if(S.avisoReto){ S.avisoReto = 0; toast("Ese reto era de otro día. Este es el de hoy"); }
  // Una película que llega de su página (/pelicula/… → «Abrirla en el juego»): su ficha, con «de qué va» si llega a tiempo
  if(S.abrePeli){ const id = S.abrePeli; S.abrePeli = null; needFichas(); let n = 0; const abre = () => { if(fichasSt !== 2 && n++ < 15) return setTimeout(abre, 200); if(S.view === "home" && !$("#layer").innerHTML) openFilm(id); }; abre(); }
  connectGlobal();
  retoFlush();
  if(Object.keys(PJQ).length) pjFlush();
  swSetup();
  // En el inicio, las fichas se piden cuando la portada ya está pintada y el móvil está libre
  window.addEventListener("load", () => setTimeout(() => (window.requestIdleCallback || (f => f()))(needFichas), 4000));
  window.addEventListener("load", () => setTimeout(() => (window.requestIdleCallback || (f => f()))(prefetchOffline), 9000));
}
/* Para jugar durante un bloqueo o sin conexión: se piden en segundo plano los datos de Personajes, y el service worker los
   guarda (las fichas ya se piden en cada visita). Los retratos se guardan según se ven. Nada si el móvil ahorra datos. */
function prefetchOffline(){
  try{
    if(!navigator.serviceWorker || !navigator.serviceWorker.controller) return;
    if(navigator.connection && navigator.connection.saveData) return;
    ["/personajes.js", "/pjnotas.js"].forEach(u => fetch(u).catch(() => {}));
  }catch(e){}
}
/* Versión nueva publicada: cuando el service worker nuevo toma el mando, la web se recarga sola si estás en el inicio
   (sin ninguna hoja abierta); si estás jugando, al volver al inicio. Con la web abierta mucho rato (pestaña o app instalada
   que se reanuda sin recargar), mira si hay versión nueva cada vez que vuelve a primer plano. */
const UPD = {ready:false};
function swSetup(){
  if(!("serviceWorker" in navigator)) return;
  const had = !!navigator.serviceWorker.controller;
  let done = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if(!had || done) return;
    if(S.view === "home" && !$("#layer").innerHTML){ done = true; location.reload(); }
    else UPD.ready = true;
  });
  navigator.serviceWorker.register("/sw.js").then(reg => {
    document.addEventListener("visibilitychange", () => { if(!document.hidden && reg && reg.update) reg.update().catch(() => {}); });
  }).catch(() => {});
  navigator.serviceWorker.ready.then(keepCopy).catch(() => {});
}
start();
})();
