// Prueba completa con navegador: juega de verdad cada modo con varios móviles emulados.
//
//   npx wrangler dev        (en otra terminal: la web y el servidor en local)
//   node tools/test.js      (o: BASE=https://… node tools/test.js)
//
// Necesita Playwright con Chromium (npm i --no-save playwright && npx playwright install chromium).
// Falla si algún paso no sale o si la web da un error de JavaScript. La ejecuta la Action de GitHub en cada cambio.
const { chromium, devices } = require("playwright");
const BASE = process.env.BASE || "http://127.0.0.1:8787";
const PHONE = devices["Pixel 7"];
const errs = [], results = [];
// Todos los ids de personajes (para el retrato animado de la prueba de Personajes)
const PJ_IDS = [...require("fs").readFileSync(require("path").join(__dirname, "..", "public/personajes.js"), "utf8").matchAll(/\["(p[a-z]\d{3})",/g)].map(m => m[1]);
const wait = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
  const mk = async (name, opts) => {
    const ctx = await browser.newContext({ ...(opts || PHONE), serviceWorkers: "block" });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`${name}: ${e.message}`));
    p.on("console", m => { if (m.type() === "error" && !/cloudflareinsights|Failed to load resource/.test(m.text())) errs.push(`${name} (consola): ${m.text()}`); });
    // Máquinas de estado (ESTADOS.md): cualquier transición que no esté en la tabla MAQUINAS de app.js es un error
    p.on("console", m => { if (m.type() === "warning" && m.text().startsWith("[estados]")) errs.push(`${name}: ${m.text()}`); });
    await p.addInitScript(() => { try { localStorage.setItem("mr.seen", "true"); } catch (e) {} });
    return p;
  };
  const text = (p, sel) => p.$eval(sel, e => e.innerText.replace(/\s+/g, " ")).catch(() => "");
  const join = async (p, code, name) => {
    await p.goto(BASE + "/?sala=" + code); await wait(400);
    await p.fill("#join-name", name); await p.click('[data-act="join-go"]'); await wait(1100);
  };
  async function step(name, fn) {
    if (process.env.SOLO && !name.toLowerCase().includes(process.env.SOLO.toLowerCase())) return;   // SOLO="reto" node tools/test.js: solo esos pasos
    const before = errs.length;
    try { await fn(); results.push([errs.length > before ? "✗" : "✓", name, errs.slice(before).join(" · ")]); }
    catch (e) { results.push(["✗", name, e.message.split("\n")[0]]); }
  }
  const ok = (cond, msg) => { if (!cond) throw new Error(msg); };

  await step("Inicio en el móvil y en el ordenador", async () => {
    const p = await mk("inicio");
    await p.goto(BASE + "/"); await wait(900);
    ok(await p.$(".btn.quick"), "no sale «Partida rápida»");
    ok(await p.$(".tile.pjs"), "no sale la tarjeta Personajes");
    ok(await p.$(".mine .mrow.v") && await p.$(".mine .mrow.c") && await p.$(".mine .mrow.n"), "no salen los tres usos de «Tu videoclub»");
    ok(await p.$(".sharebar"), "no sale la barra de compartir");
    const d = await mk("ordenador", { viewport: { width: 1366, height: 768 } });
    await d.goto(BASE + "/"); await wait(900);
    ok(await d.$(".hero-h"), "en el ordenador no sale el titular");
    // Racha del Reto: con dos días seguidos hasta ayer sale la llama apagada (todavía se puede perder)
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
    const ago = n => new Date(Date.parse(today + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10);
    await d.evaluate(h => { localStorage.setItem("mr.retohist", JSON.stringify(h)); }, { [ago(1)]: { n: 1, p: 5, w: 1, l: 2 }, [ago(2)]: { n: 1, p: 4, w: 1, l: 1 } });
    await d.reload(); await wait(900);
    ok(await d.$(".reto-card .fire.off"), "no sale la racha en la tarjeta del Reto");
    ok(/2 días seguidos|para no perder tu racha/.test(await text(d, ".reto-card")), "la tarjeta del Reto no habla de la racha");
  });

  await step("Sin cinta-vhs.js (portada antigua guardada) el inicio y el duelo no se rompen", async () => {
    const p = await mk("sin-cintas");
    await p.route("**/cinta-vhs.js", r => r.abort());
    await p.goto(BASE + "/"); await wait(900);
    ok(!/no se ha podido abrir/i.test(await text(p, "#view")), "el inicio sale con la pantalla de error");
    ok((await p.$$(".tape")).length > 0, "la balda sale vacía");
    await p.click('[data-act="quick"]'); await wait(700);
    const go = await p.$('.overlay [data-act="round-go"]'); if (go) { await go.click(); await wait(400); }
    ok(await p.$('[data-act="pick"]'), "el duelo no sale");
  });

  await step("Si la web no arranca, nunca queda una pantalla vacía: sale el aviso con /reparar y el error", async () => {
    const p = await mk("sin-arrancar");
    await p.route("**/app.js", r => r.abort());
    await p.goto(BASE + "/"); await wait(1000);
    // Mientras llega el juego, la portada de arranque ya tiene cara de portada: el logo en su sitio, la frase y «Cargando…»
    ok(/cargando/i.test(await text(p, "#view")), "no sale «Cargando…»");
    ok(await p.evaluate(() => { const i = document.querySelector("#view .boot-logo img"); return !!i && i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().width > 200; }), "la portada de arranque no enseña el logo");
    ok(/juego de películas/i.test(await text(p, "#view")), "la portada de arranque no dice qué es movieRetos");
    await wait(7500);
    ok(/no ha terminado de cargar/i.test(await text(p, "#view")), "no sale el aviso");
    ok(await p.$('#view a[href="/reparar"]'), "no sale el enlace a /reparar");
    ok(/No ha cargado \/app\.js/.test(await text(p, "#view")), "no dice qué ha fallado");
    ok(/app\.js/.test(await p.evaluate(() => localStorage.getItem("mr.errs") || "")), "no apunta el error en mr.errs");
  });

  await step("/reparar borra la copia sin conexión y deja las partidas y la racha", async () => {
    const ctx = await browser.newContext(PHONE);  // con service worker, como un móvil de verdad
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`reparar: ${e.message}`));
    await p.goto(BASE + "/"); await wait(2500);
    await p.evaluate(() => { localStorage.setItem("mr.retohist", JSON.stringify({"2026-01-01": {n: 1}})); });
    await p.goto(BASE + "/reparar"); await wait(2500);
    ok((await p.$$("#pasos li.ok")).length === 4, "no se completan los cuatro pasos");
    ok(await p.evaluate(() => caches.keys().then(k => !k.some(n => n.startsWith("movieretos")))), "queda la copia sin conexión");
    ok(await p.evaluate(() => navigator.serviceWorker.getRegistrations().then(r => r.length === 0)), "queda el service worker");
    ok(await p.evaluate(() => !!localStorage.getItem("mr.retohist")), "ha borrado la racha");
    ok(/Copias guardadas/.test(await p.$eval("#detalle", e => e.textContent)), "no sale el detalle");
    await ctx.close();
  });

  // Bloqueo de LaLiga: durante los partidos, el móvil no llega al servidor (Cloudflare)
  await step("Bloqueo: con el móvil sin conexión, la web abre desde su copia y se puede jugar", async () => {
    const ctx = await browser.newContext(PHONE);
    await ctx.addInitScript(() => { try { localStorage.setItem("mr.seen", "true"); } catch (e) {} });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`bloqueo: ${e.message}`));
    await p.goto(BASE + "/"); await wait(3000); await p.reload(); await wait(2000);
    ok(await p.evaluate(() => !!navigator.serviceWorker.controller), "el modo sin conexión no se ha instalado");
    await ctx.setOffline(true);
    await p.reload(); await wait(4500);
    ok((await p.evaluate(() => document.body.dataset.view)) === "home", "sin conexión no abre el inicio");
    ok((await p.$$(".tape")).length > 0, "sin conexión no salen las cintas");
    // (el aviso de «no llegamos al servidor» lo comprueba el paso siguiente: aquí el ranking aún sale de la caché de 15 s del navegador)
    await p.click('[data-act="quick"]'); await wait(800);
    const go = await p.$('.overlay [data-act="round-go"]'); if (go) { await go.click(); await wait(400); }
    ok(await p.$('[data-act="pick"]'), "sin conexión no se puede jugar la partida rápida");
    // «Ver qué pasa en este móvil» también abre sin conexión, y no borra la copia
    await p.goto(BASE + "/reparar").catch(() => {}); await wait(7500);
    ok(await p.$("#bloqueo:not([hidden])"), "/reparar no abre sin conexión");
    ok(await p.evaluate(() => caches.keys().then(k => k.some(n => n.startsWith("movieretos-v")))), "/reparar ha borrado la copia sin conexión");
    await ctx.close();
  });

  await step("Bloqueo: sin servidor, el inicio avisa y explica, y /reparar no borra la copia", async () => {
    const ctx = await browser.newContext(PHONE);
    await ctx.addInitScript(() => {
      try { localStorage.setItem("mr.seen", "true"); } catch (e) {}
      // Para ver que la web pide al navegador que no borre su copia (navigator.storage.persist)
      try { StorageManager.prototype.persisted = () => Promise.resolve(false); StorageManager.prototype.persist = () => { window.__persist = (window.__persist || 0) + 1; return Promise.resolve(true); }; } catch (e) {}
    });
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(`sin-servidor: ${e.message}`));
    await p.goto(BASE + "/"); await wait(3000); await p.reload(); await wait(1500);
    await ctx.route("**/api/**", r => r.abort("timedout"));
    await p.reload(); await wait(2500);
    ok(await p.$(".netnote"), "el inicio no avisa de que no llega al servidor");
    await p.click('[data-act="net-why"]'); await wait(400);
    ok(/LaLiga/.test(await text(p, "#layer")), "«¿Por qué?» no explica el bloqueo");
    ok(/pantalla de inicio/i.test(await text(p, "#layer")), "«¿Por qué?» no anima a instalar la web para la próxima vez");
    ok(await p.evaluate(() => window.__persist > 0), "la web no pide al navegador que no borre su copia");
    await p.goto(BASE + "/reparar"); await wait(3500);
    ok(await p.$("#bloqueo:not([hidden])"), "/reparar no explica que no llega al servidor");
    ok(await p.evaluate(() => caches.keys().then(k => k.some(n => n.startsWith("movieretos")))), "/reparar ha borrado la copia sin servidor");
    ok(await p.evaluate(() => navigator.serviceWorker.getRegistrations().then(r => r.length > 0)), "/reparar ha quitado el modo sin conexión sin servidor");
    await ctx.close();
  });

  await step("Cada juego con su fondo (y el inicio con el de siempre)", async () => {
    const p = await mk("fondos");
    const mode = () => p.evaluate(() => document.documentElement.dataset.mode || (document.documentElement.dataset.pj ? "pj" : ""));
    await p.goto(BASE + "/"); await wait(600);
    ok(await mode() === "", "el inicio no tiene el fondo de siempre");
    // Paleta «Ciruela noche»: el fondo general y la barra del navegador
    ok(await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--sala").trim()) === "#1a1324", "el inicio no tiene el fondo ciruela");
    ok(await p.$eval('meta[name="theme-color"]', e => e.content) === "#1a1324", "la barra del navegador no va en ciruela");
    for (const [to, m] of [["btsetup", "bt"], ["nesetup", "ne"], ["crsetup", "cr"]]) {
      await p.click(`[data-act="go"][data-to="${to}"]`); await wait(300);
      ok(await mode() === m, `${to} no tiene su fondo (${m})`);
      await p.goBack(); await wait(300);
    }
    await p.goto(BASE + "/?reto"); await wait(800); ok(await mode() === "rt", "el Reto no tiene su fondo");
    await p.goto(BASE + "/?personajes"); await wait(800); ok(await mode() === "pj", "Personajes no tiene su fondo");
  });

  await step("Sorteo y pegatinas: una popular sale el triple, y los descubrimientos llevan su pegatina (nunca al votar)", async () => {
    const p = await mk("sorteo");
    await p.goto(BASE + "/"); await wait(700);
    // 400 partidas de 16 con el mazo Normal: cuántas veces sale, de media, una película de cada clase
    const r = await p.evaluate(() => {
      const M = window.movieRetos, mazo = M.sorteo(0, "all"), nc = mazo.filter(x => x.popular).length, nr = mazo.length - nc;
      let c = 0; const N = 400;
      for (let i = 0; i < N; i++) { const s = M.sorteo(16, "all"); if (new Set(s.map(x => x.id)).size !== 16) return { mal: "repite películas" }; c += s.filter(x => x.popular).length; }
      const fam = M.sorteo(16, "fam");
      return { nc, nr, razon: (c / nc) / ((N * 16 - c) / nr), unaVez: new Set(mazo.map(x => x.id)).size === mazo.length,
        mazoParte: mazo.slice(0, 200).filter(x => x.popular).length / 200, fam: fam.length === 16 && new Set(fam.map(x => x.id)).size === 16 && fam.every(x => x.fam) };
    });
    ok(!r.mal, "el sorteo " + r.mal);
    ok(r.nc > 0 && r.nr > 0, "no hay películas de las dos clases");
    ok(r.razon > 2.5 && r.razon < 3.6, "una popular no sale el triple que una que no lo es: sale " + r.razon.toFixed(2) + " veces más");
    ok(r.unaVez, "el mazo de Cartelera y Creativo repite películas");
    const esperada = 3 * r.nc / (3 * r.nc + r.nr);
    ok(Math.abs(r.mazoParte - esperada) < 0.08, "el mazo no reparte las populares como el sorteo: " + r.mazoParte.toFixed(2) + " en vez de " + esperada.toFixed(2));
    ok(r.fam, "el mazo Infantil no da 16 películas infantiles distintas");
    // Pegatina de descubrimiento: las apuntadas y las de la colección Descubrimientos; con estrella manda la estrella; nunca al votar
    const m = await p.evaluate(() => {
      const M = window.movieRetos, fuera = new Set(RETIRADAS), rec = Object.keys(RECOMENDADAS)[0], d = DESCUBRIMIENTOS.find(id => !RECOMENDADAS[id]);
      const ids = PELICULAS.map(f => f[0] + String(f[1]).padStart(3, "0")).filter(id => !fuera.has(id));
      const im = ids.find(id => id.startsWith("im") && !RECOMENDADAS[id]), normal = ids.find(id => !id.startsWith("im") && !RECOMENDADAS[id] && !DESCUBRIMIENTOS.includes(id));
      return { d, lista: M.marcas(d), im: M.marcas(im), rec: M.marcas(rec), normal: M.marcas(normal), voto: M.marcas(d, true) + M.marcas(rec, true) };
    });
    ok(m.lista === "d" && m.im === "d", "un descubrimiento no lleva su pegatina");
    ok(m.rec === "r", "una recomendada no lleva solo su estrella");
    ok(m.normal === "" && m.voto === "", "sale una pegatina donde no toca (una película sin marca, o mientras se vota)");
    await p.evaluate(id => window.movieRetos.ficha(id), m.d); await wait(500);
    ok(await p.$("#layer .cvhs-desc") && (await text(p, "#layer .desc-nota")).includes("Descubrimiento del videoclub"), "la ficha de un descubrimiento no lo dice");
    // La ficha lleva la cinta en 3D: se coge de la balda y, al tocarla, se le da la vuelta
    ok((await p.$$("#layer .detail-card.c3d .c3-cara")).length === 6, "la cinta de la ficha no sale en 3D");
    await p.waitForTimeout(1300); await p.click("#layer .detail-card.c3d");
    await p.waitForFunction(() => document.querySelector("#layer .c3d").dataset.lado === "detras", null, { timeout: 4000 }).catch(() => {});
    ok(await p.$eval("#layer .c3d", e => e.dataset.lado === "detras"), "al tocar la cinta de la ficha no se da la vuelta");
  });

  await step("«Atrás» con una hoja abierta en el inicio la cierra sin salir", async () => {
    const p = await mk("atras");
    await p.goto("about:blank"); await p.goto(BASE + "/"); await wait(700);
    await p.click('[data-act="share-open"]'); await wait(300);
    await p.goBack(); await wait(500);
    ok(p.url().startsWith(BASE), "ha salido de la web");
    ok(!(await p.$("#layer .sheet")), "la hoja sigue abierta");
  });

  await step("Partida rápida de 16 hasta la campeona", async () => {
    const p = await mk("rapida");
    await p.goto(BASE + "/"); await wait(700);
    await p.click('[data-act="quick"]'); await wait(700);
    const go0 = await p.$('.overlay [data-act="round-go"]'); if (go0) { await go0.click(); await wait(400); }
    // Las carátulas son las cintas VHS (modelo C) con su paleta: la tira del duelo lleva su cinta pequeña
    ok((await p.$$(".pick .vs-sleeve .cvhs")).length === 2, "el duelo no enseña las cintas VHS");
    ok(await p.$eval(".pick .cvhs-fondo", e => (e.getAttribute("style") || "").includes("radial-gradient")), "la cinta sale sin el fondo de su cartel");
    for (let i = 0; i < 40 && !(await p.$(".champ")); i++) {
      const go = await p.$('.overlay [data-act="round-go"]'); if (go) { await go.click(); await wait(250); }
      const pick = await p.$('[data-act="pick"][data-side="0"]'); if (pick) { await pick.click(); await wait(900); }
    }
    ok(await p.$(".champ"), "no llega a la campeona");
    // El mapa de estados (ESTADOS.md) lo ve igual que la pantalla
    ok(await p.evaluate(() => window.movieRetos.estado().maquinas.batalla) === "campeona", "movieRetos.estado() no dice que la batalla ha terminado");
    ok(await p.evaluate(() => document.body.dataset.fase) === "campeona", "<body data-fase> no dice «campeona»");
    ok(await p.$(".champ-card .cvhs"), "la campeona sale sin su cinta");
    // La campeona en 3D: una funda con sus seis caras; al tocarla se da la vuelta y enseña la contraportada con el sello
    ok((await p.$$(".champ-card.c3d .c3-cara")).length === 6, "la cinta de la campeona no sale en 3D (seis caras)");
    ok(await p.$(".c3-detras .c3-sello") && await p.$(".c3-detras .c3-barras"), "la contraportada no lleva el sello o el código de barras");
    await p.waitForTimeout(2200);
    await p.click(".champ-card.c3d");
    await p.waitForFunction(() => document.querySelector(".champ-card.c3d").getAttribute("aria-pressed") === "true", null, { timeout: 4000 }).catch(() => {});
    ok(await p.$eval(".champ-card.c3d", e => e.getAttribute("aria-pressed") === "true" && e.dataset.lado === "detras"), "al tocar la cinta de la campeona no se da la vuelta");
    // Uso anónimo: la visita, la batalla empezada y la terminada llegan a los recuentos (sin identificar a nadie) y se ven
    // en /uso, que solo abre con clave
    await p.evaluate(() => window.dispatchEvent(new Event("pagehide"))); await wait(700);
    const uso = await (await fetch(BASE + "/uso?clave=local")).text();
    const hoyDe = k => +(((uso.match(new RegExp('<th scope="row">' + k + '</th><td>([0-9.]+)</td>')) || [])[1] || "0").replace(/\./g, ""));
    ok(hoyDe("Veces que se abre la web") >= 1 && hoyDe("Batallas empezadas") >= 1 && hoyDe("Batallas terminadas") >= 1, "los recuentos de uso no apuntan la visita o la batalla");
    ok((await fetch(BASE + "/uso")).status === 404 && (await fetch(BASE + "/uso?clave=noeslaclavedeverdad123")).status === 404, "/uso abre sin la clave");
    const raro = await fetch(BASE + "/api/uso", { method: "POST", headers: { "content-type": "application/json", Origin: BASE }, body: JSON.stringify({ e: { "clave.inventada": 5 }, x: ["https://otra.web/ruta?secreto=1"] }) });
    ok(raro.ok && !(await (await fetch(BASE + "/uso?clave=local")).text()).includes("inventada"), "los recuentos de uso aceptan claves que no existen");
    // La imagen para compartir se dibuja en un canvas con la misma cinta
    await p.click('[data-act="share"]'); await wait(1800);
    ok((await p.$eval("#layer img", e => e.src).catch(() => "")).startsWith("data:image/png"), "no se genera la imagen de la campeona");
  });

  await step("Servidor: los envíos solo valen desde la propia web y en JSON", async () => {
    const p = await mk("servidor");
    await p.goto(BASE + "/"); await wait(400);
    const post = (headers) => p.request.post(BASE + "/api/torneo", { headers, data: "{}" }).then(r => r.status());
    ok(await post({ "content-type": "text/plain" }) === 415, "acepta envíos que no son JSON (otra web podría votar sin preguntar)");
    ok(await post({ "content-type": "application/json", origin: "https://otra-web.example" }) === 403, "acepta envíos de otra web");
    ok(await post({ "content-type": "application/json", origin: BASE }) === 400, "rechaza los envíos de la propia web");
    // Los vídeos de los retratos se sirven por trozos (Safari en el iPhone no reproduce un vídeo sin eso)
    const part = await p.request.get(BASE + "/pj/v/pt123.mp4", { headers: { Range: "bytes=0-1" } });
    ok(part.status() === 206 && (await part.body()).length === 2 && /^bytes 0-1\/\d+$/.test(part.headers()["content-range"] || ""), `los vídeos no se sirven por trozos (${part.status()})`);
    const tail = await p.request.get(BASE + "/pj/v/pt123.mp4", { headers: { Range: "bytes=-10" } });
    ok(tail.status() === 206 && (await tail.body()).length === 10, "los vídeos no sirven el final por trozos");
  });

  await step("Ranking: la clasificación como página (/ranking), para buscadores y para compartir", async () => {
    // Va después de la partida rápida, así que ya hay duelos votados
    const res = await fetch(BASE + "/ranking"), html = await res.text();
    ok(res.status === 200 && /text\/html/.test(res.headers.get("content-type") || ""), "/ranking no responde con una página: " + res.status);
    ok(/<h1>/.test(html) && /<link rel="canonical" href="[^"]*\/ranking">/.test(html), "a /ranking le falta el titular o la dirección canónica");
    ok(!/<script(?![^>]*application\/ld\+json)/.test(html), "/ranking lleva scripts (tiene que ser HTML sin más)");
    const ld = (html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1];
    let list = null; try { list = JSON.parse(ld); } catch (e) {}
    ok(list && list["@type"] === "ItemList" && Array.isArray(list.itemListElement), "los datos estructurados de /ranking no se leen");
    ok(res.headers.get("content-security-policy"), "/ranking sale sin las cabeceras de seguridad");
    const p = await mk("ranking");
    await p.goto(BASE + "/ranking"); await wait(600);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "/ranking se sale de ancho en el móvil");
    ok(await p.$('a.btn[href="/"]'), "/ranking no tiene el botón para ir a jugar");
    // Con los duelos de la partida rápida, alguna película ya tiene 3 o más: sale en la lista con su ficha
    const n = await p.$$eval('section[aria-labelledby="top"] ol .f', e => e.length);
    ok(n === list.itemListElement.length, "la lista de /ranking no coincide con sus datos estructurados");
    ok(n >= 1 && await p.$eval("ol .f h3", e => e.textContent.trim().length > 0), "/ranking no enseña ninguna película");
    ok((await (await fetch(BASE + "/ranking", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).status) !== 200, "/ranking acepta envíos");
    // Y se llega desde el inicio
    await p.goto(BASE + "/"); await wait(700);
    ok(await p.$('.foot-links a[href="/ranking"]'), "el inicio no enlaza al ranking");
  });

  await step("El videoclub: la lista en directo se coloca sola, con las cintas de cartón; recomendadas, descubrimientos y géneros", async () => {
    // Va después de la partida rápida, así que ya hay duelos votados
    const p = await mk("videoclub");
    // El ranking del servidor; cuando «cambio» está puesto, la sexta sube con fuerza (como si alguien la hubiera votado mucho)
    let cambio = false, sube = null;
    await p.route("**/api/ranking", async r => {
      const res = await r.fetch(), d = await res.json();
      if (cambio) {
        const adj = x => { const n = x[2] + x[3]; return 1500 + (x[1] - 1500) * n / (n + 10); };
        const ord = d.films.filter(x => x[2] + x[3] > 0).sort((a, b) => adj(b) - adj(a) || b[2] - a[2]);
        const x = ord[Math.min(5, ord.length - 1)]; x[1] += 400; x[2] += 30; sube = x[0];
      }
      r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(d) });
    });
    await p.goto(BASE + "/"); await wait(700);
    ok(await p.$(".puerta-vc"), "el inicio no tiene la puerta del videoclub");
    await p.click(".puerta-vc"); await wait(900);
    ok(await p.evaluate(() => window.movieRetos.estado().pantalla) === "videoclub", "la puerta no lleva al videoclub");
    const n = (await p.$$(".vc-fila")).length;
    ok(n > 0 && n <= 40, "«En directo» no enseña entre 1 y 40 películas: " + n);
    ok(await p.$(".vc-fila .cvhs-caja .cvhs-uso") && await p.$(".vc-fila .cvhs-grano"), "las cintas de la lista no llevan su cartón");
    // Las texturas del cartón existen
    for (const t of ["grano", "uso-0", "uso-1", "uso-2", "uso-3"]) { const r = await fetch(BASE + "/textura/" + t + ".webp"); ok(r.ok && /webp/.test(r.headers.get("content-type") || ""), "falta la textura " + t); }
    if (n > 3) {
      cambio = true;
      await p.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await wait(1200);
      const ids = await p.$$eval(".vc-fila", e => e.map(x => x.dataset.id));
      ok(sube && ids.indexOf(sube) >= 0 && ids.indexOf(sube) < 5, "la película votada no sube sola en la lista");
      ok(await p.$(`.vc-fila.sube[data-id="${sube}"]`), "la que sube no se marca al colocarse");
    }
    await p.click('[data-act="vc-tab"][data-v="rec"]'); await wait(300);
    ok((await p.$$(".vc-c")).length > 0 && (await text(p, ".vc-c .vc-frase")).length > 10, "Recomendadas no enseña las películas con su frase");
    await p.click('[data-act="vc-tab"][data-v="desc"]'); await wait(300);
    ok((await p.$$(".vc-c")).length > 0, "Descubrimientos está vacío");
    await p.click('[data-act="vc-tab"][data-v="generos"]'); await wait(700);
    ok((await p.$$(".vc-gen")).length >= 8 && (await p.$$(".vc-balda[data-hecha] .vc-t")).length > 0, "Géneros no enseña sus baldas");
    await p.click(".vc-balda[data-hecha] .vc-t"); await wait(500);
    ok(await p.$("#layer .detail-card"), "tocar una cinta de una balda no abre su ficha");
    ok(!(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth)), "el videoclub se sale de la pantalla por un lado");
    await p.goto(BASE + "/?videoclub"); await wait(700);
    ok(await p.evaluate(() => window.movieRetos.estado().pantalla) === "videoclub", "/?videoclub no abre el videoclub");
  });

  await step("¿Te gustan las historias?: sale solo si hay libros, con su portada real (gastada si es antiguo), sin enlaces, y «Si te gustó…» abre la película", async () => {
    const p = await mk("historias");
    await p.goto(BASE + "/"); await wait(600);
    const hay = await p.evaluate(() => typeof HISTORIAS !== "undefined" && (HISTORIAS.length || (typeof AMAZON !== "undefined" && AMAZON.tag)));
    ok(!!(await p.$(".hist-card")) === !!hay, "la tarjeta de los libros sale (o no sale) sin corresponder a la lista");
    // Con dos libros de prueba: uno antiguo con portada real (gastada) y uno nuevo sin portada (inventada y limpia)
    await p.route("**/historias.js", r => r.fulfill({ status: 200, contentType: "text/javascript", body:
      'const HISTORIAS = [{t:"Libro de prueba", a:"Autora de prueba", e:"Editorial de prueba", y:1985, f:"las dos", d:"Una frase de prueba para ver la ficha.", p:"az044", c:"prueba", l:"#2a1d14"},{t:"Otro de prueba", a:"Autor", y:2021, f:"audiolibro", d:"Otra frase."}];' }));
    const fs = require("fs"), dirPj = require("path").join(__dirname, "..", "public/pj");
    const pj = fs.readdirSync(dirPj).find(f => f.endsWith(".webp"));
    await p.route("**/libros/prueba.webp", r => r.fulfill({ status: 200, contentType: "image/webp", body: fs.readFileSync(require("path").join(dirPj, pj)) }));
    await p.goto(BASE + "/"); await wait(700);
    ok(await p.$(".hist-card"), "con libros, el inicio no enseña la tarjeta");
    await p.click(".hist-card"); await wait(600);
    ok((await p.$$(".hist")).length === 2, "no salen los dos libros");
    ok((await text(p, "#libro-0 .hist-a")).includes("Autora de prueba · Editorial de prueba · 1985"), "el libro no dice su autora, su editorial y su año");
    await wait(400);
    const [viejo, nuevo] = await p.$$eval(".hist .libro", e => e.map(x => { const i = x.querySelector("img.libro-img"); return { img: i ? i.naturalWidth : -1, uso: !!x.querySelector(".cvhs-uso"), luz: !!x.querySelector(".cvhs-luz") }; }));
    ok(viejo.img > 0 && viejo.uso, "el libro antiguo no sale con su portada real y el cartón gastado");
    ok(nuevo.img === -1 && !nuevo.uso && nuevo.luz, "el libro nuevo sin portada no sale con la inventada, limpia y con su luz");
    ok((await text(p, ".hist-sec")).includes("No hay enlaces de compra"), "sin identificador de Amazon, no se dice que no hay enlaces");
    ok(!(await p.$('.hist-sec a[href^="http"]')), "sin identificador de Amazon, la sección de libros lleva enlaces");
    // El libro que se abre: en 3D, la tapa gira sobre el lomo y dentro está la frase de Diego; al tocarlo, se cierra
    await p.click('[data-act="libro-abre"][data-i="0"]');
    await p.waitForSelector("#layer .lb3d.abierto", { timeout: 4000 }).catch(() => {});
    ok(await p.$("#layer .lb3d.abierto") && (await text(p, "#layer .lb-pagina")).includes("Una frase de prueba"), "el libro no se abre con la frase de Diego dentro");
    await p.click("#layer .lb3d"); await wait(200);
    ok(!(await p.$("#layer .lb3d.abierto")), "al tocar el libro abierto no se cierra");
    await p.keyboard.press("Escape"); await wait(300);
    await p.click(".hist-p"); await wait(500);
    ok(await p.$("#layer .detail-card"), "«Si te gustó…» no abre la película");
    // Y al revés: la ficha de la película lleva a su libro, que sale destacado; y la nota del dependiente del inicio lleva a
    // los libros. «Échame una mano» está en el inicio y no habla de los enlaces de Amazon.
    ok(await p.$("#layer .libro-de"), "la ficha de la película no enseña su libro");
    await p.click("#layer .libro-de"); await wait(1000);
    ok(await p.evaluate(() => window.movieRetos.estado().pantalla === "historias" && !!document.querySelector("#libro-0.foco") && !document.querySelector("#layer .detail-card") && !!document.querySelector("#layer .lb3d")), "desde la ficha no se llega al libro destacado y abierto");
    await p.goto(BASE + "/"); await wait(700);
    ok(await p.$("main .hero .nota-dep"), "con libros, el inicio no enseña la nota del dependiente junto al título");
    const ayuda = await text(p, ".ayuda");
    ok(/échame una mano/i.test(ayuda) &&(await p.$$(".ayuda-acts > *")).length === 3 && !/amazon|libro|enlace/i.test(ayuda), "«Échame una mano» no tiene sus tres manos o habla de los libros o los enlaces");
    await p.click(".nota-dep"); await wait(600);
    ok(await p.evaluate(() => window.movieRetos.estado().pantalla === "historias"), "la nota del dependiente no lleva a los libros");
    // Audible y Kindle: con identificador, dos tarjetas con «Publicidad», la explicación sincera y la hoja de permiso la
    // primera vez; con el enlace lleva el identificador y sin él no; la elección se recuerda y se puede cambiar en /legal
    await p.context().route("https://www.amazon.es/**", r => r.fulfill({ status: 200, contentType: "text/html", body: "<p>amazon</p>" }));
    await p.route("**/historias.js", r => r.fulfill({ status: 200, contentType: "text/javascript", body:
      'const HISTORIAS = [{t:"Libro de prueba", a:"Autora", y:2015, f:"las dos", d:"Una frase de prueba.", au:"B08K8MSQH2", kd:"B0TESTKD12", pa:"8491050205"}]; const AMAZON = {tag:"pruebas-21"};' }));
    await p.goto(BASE + "/?historias"); await p.waitForSelector(".amz-t", { timeout: 6000 });
    ok((await p.$$(".amz-t .amz-cta")).length === 2 && (await p.$$eval(".amz-tag", e => e.filter(x => x.textContent === "Publicidad · enlace de afiliado").length)) === 3, "no salen los dos botones y el libro con «Publicidad · enlace de afiliado»");
    // Botones propios: icono genérico y el nombre escrito, sin imágenes (nada de logos de Amazon)
    const ctas = await p.$$eval(".amz-cta", e => e.map(a => [a.querySelector(".amz-ico svg") ? 1 : 0, a.querySelector("img") ? 1 : 0, a.textContent.trim()]));
    ok(ctas.every(c => c[0] === 1 && c[1] === 0) && ctas[0][2].includes("Probar gratis en Audible") && ctas[1][2].includes("Probar gratis Kindle Unlimited"), "los botones no llevan su icono genérico y su texto, o llevan una imagen");
    // Junto a los enlaces se dice qué son (afiliado, comisión), nunca que usarlos ayuda a la web: Amazon no lo permite
    const por = await text(p, ".hist-por");
    ok(por.includes("comisión") && !/gratis|apoy|ayud|mantener/i.test(por) && (await text(p, ".hist-subs + .amz-frase")).includes("En calidad de Afiliado de Amazon"), "falta la explicación de los enlaces o la frase de Amazon, o se pide usarlos para ayudar a la web");
    // Hasta elegir, los enlaces van sin identificador (una pulsación larga no se salta la hoja)
    const libro = await p.$$eval(".amz-libro a", e => e.map(a => [a.href, a.rel]));
    ok(libro.length === 3 && libro[0][0] === "https://www.amazon.es/hz/audible/mlp/mfpdp/B08K8MSQH2" && libro[1][0] === "https://www.amazon.es/dp/B0TESTKD12" && libro[2][0] === "https://www.amazon.es/dp/8491050205" && libro.every(l => l[1].includes("nofollow")), "sin elegir, los enlaces del libro no van a Audible y a Kindle sin el identificador y con nofollow");
    await p.click('.amz-t a[data-amz="kindle"]');
    await p.waitForSelector("#layer .permiso-dos", { timeout: 4000 });
    const [con, sin] = await p.$$eval("#layer .permiso-dos a", e => e.map(a => [a.href, a.rel]));
    ok(con[0] === "https://www.amazon.es/kindle-dbs/hz/signup?tag=pruebas-21" && sin[0] === "https://www.amazon.es/kindle-dbs/hz/signup", "los dos botones de la hoja no llevan a Kindle con y sin el identificador");
    ok(con[1].split(" ").includes("nofollow") && con[1].split(" ").includes("sponsored") && sin[1].split(" ").includes("noreferrer") && !sin[1].includes("sponsored"), "con el enlace no lleva rel=\"nofollow sponsored\", o sin él no lleva noreferrer");
    const [ca, cb] = await p.$$eval("#layer .permiso-dos a", e => e.map(a => { const r = a.getBoundingClientRect(), s = getComputedStyle(a); return [Math.round(r.width), Math.round(r.height), s.backgroundColor, s.fontSize].join(); }));
    ok(ca === cb, "los dos botones de la hoja no son iguales");
    const pop = p.context().waitForEvent("page", { timeout: 5000 }).catch(() => null);
    await p.click('#layer .permiso-dos a[data-permiso="0"]');
    const tab = await pop; if (tab) await tab.close();
    await wait(400);
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem("mr.permiso") || "null")?.a === false), "no se recuerda la elección «sin el enlace»");
    ok(!(await p.$("#layer .permiso-dos")) && await p.$eval('.amz-t a[data-amz="audible"]', a => !a.href.includes("tag=")), "con «sin el enlace», la tarjeta de Audible sigue llevando el identificador");
    await p.goto(BASE + "/legal#cookies"); await wait(400);
    ok((await text(p, "#permiso-estado")).includes("sin el enlace"), "/legal no dice qué se eligió");
    await p.click("#permiso-btn"); await wait(200);
    ok(await p.evaluate(() => localStorage.getItem("mr.permiso") === null), "«Volver a preguntarme» no borra la elección");
    // Con «con el enlace» elegido, los del libro llevan el identificador
    await p.evaluate(() => localStorage.setItem("mr.permiso", JSON.stringify({ a: true, ts: Date.now() })));
    await p.goto(BASE + "/?historias"); await p.waitForSelector(".amz-libro a", { timeout: 6000 });
    const conTag = await p.$$eval(".amz-libro a", e => e.map(a => [a.href, a.rel]));
    ok(conTag[0][0] === "https://www.amazon.es/hz/audible/mlp/mfpdp/B08K8MSQH2?actionCode=AMSTM1450129210001&tag=pruebas-21" && conTag[1][0] === "https://www.amazon.es/dp/B0TESTKD12?tag=pruebas-21" && conTag[2][0] === "https://www.amazon.es/dp/8491050205?tag=pruebas-21" && conTag.every(l => l[1] === "nofollow sponsored noopener"), "con el enlace elegido, los del libro no llevan el identificador y rel=\"nofollow sponsored\"");
  });

  await step("Buscador: con erratas, por director, libros de la estantería, nunca las retiradas, y «Pídenosla» si no está", async () => {
    const p = await mk("buscador");
    await p.goto(BASE + "/"); await wait(700);
    await p.click('.topbar [data-act="buscar"]'); await p.waitForSelector("#busca-q", { timeout: 4000 });
    ok(await p.evaluate(() => document.activeElement && document.activeElement.id === "busca-q"), "el buscador no se abre con el cursor en la caja");
    const busca = async q => { await p.fill("#busca-q", q); await wait(150); return p.$$eval("#busca-res .busca-fila", e => e.map(x => x.dataset.id || "libro:" + x.dataset.i)); };
    ok((await busca("titnic"))[0] === "az030", "«titnic» no encuentra Titanic");
    const carretera = await busca("carretera");
    ok(carretera.includes("ve016") && carretera.includes("ve036") && carretera.some(x => x.startsWith("libro:")), "«carretera» no saca las dos películas y el libro");
    const ret = await p.evaluate(() => { const id = RETIRADAS[0]; const f = PELICULAS.find(x => x[0] + String(x[1]).padStart(3, "0") === id); return { id, t: f[2] }; });
    ok(!(await busca(ret.t)).includes(ret.id), "el buscador enseña una película retirada");
    ok(!(await busca("moby")).includes("ro042") && (await p.$('#busca-res .busca-fila[data-act="libros"]')), "«moby» no saca el libro o saca películas por una errata");
    await busca("zzqqxx");
    ok(await p.$eval("#busca-res .busca-nada a", a => a.href.startsWith("mailto:") && a.href.includes("zzqqxx")), "sin resultados no sale «Pídenosla» con el título escrito");
    await busca("moby");
    await p.click('#busca-res .busca-fila[data-act="libros"]'); await wait(1000);
    ok(await p.evaluate(() => window.movieRetos.estado().pantalla === "historias" && !!document.querySelector(".hist.foco") && !!document.querySelector("#layer .lb3d")), "desde el buscador no se llega al libro destacado y abierto");
    // La carretera (2009) está en el juego y su libro sale en la ficha como «El libro original»
    await p.evaluate(() => window.movieRetos.ficha("ve016")); await wait(500);
    ok((await text(p, "#layer .libro-de")).toLowerCase().includes("el libro original"), "la ficha de La carretera no lleva a su libro como «El libro original»");
  });

  await step("Batalla con sala: el cartel cerrado con Esc no atasca y los votos llegan", async () => {
    const h = await mk("bt-anfitrion"), a = await mk("bt-ana");
    // Lo que recibe el móvil de Ana: el identificador de cada móvil solo lo ve la pantalla principal
    const leaks = [];
    a.on("websocket", ws => ws.on("framereceived", f => { try { const m = JSON.parse(f.payload); if (m.t === "state" && (m.players || []).some(x => x.pid)) leaks.push(1); } catch (e) {} }));
    await h.goto(BASE + "/"); await wait(500);
    await h.click('[data-act="go"][data-to="btsetup"]'); await wait(400);
    await h.click('[data-act="bt-vote"][data-v="phones"]');
    await wait(1300);
    const code = await h.$eval(".sala-code", e => e.textContent.trim());
    await join(a, code, "Ana");
    await h.click('[data-act="bt-start"]'); await wait(1000);
    await h.keyboard.press("Escape"); await wait(1500);
    ok(await a.$('[data-act="sala-vote"]:not([disabled])'), "el duelo no llega al móvil de Ana");
    await a.click('[data-act="sala-vote"][data-c="0"]'); await wait(400);
    await h.click('[data-act="pick"][data-side="0"]'); await wait(1500);
    ok(/votos?|Gana/.test(await text(h, "#layer")), "no sale el resultado de la votación");
    // Cerrar el resultado sin decidir (Esc) y tocar la ganadora: vuelve a salir (antes: «Espera: se está mandando el duelo» para siempre)
    await h.keyboard.press("Escape"); await wait(400);
    ok(!(await text(h, "#layer")), "Esc no cierra el resultado");
    await h.click('[data-act="pick"][data-side="0"]'); await wait(600);
    ok(/votos?|Gana/.test(await text(h, "#layer")), "con el resultado cerrado, tocar la ganadora no lo vuelve a enseñar");
    // Deshacer y volver a votar el mismo duelo: el resultado tiene que salir otra vez (antes se quedaba atascado)
    await h.click('[data-act="res-next"]'); await wait(1200);
    await h.click('[data-act="undo"]'); await wait(1500);
    const go = await h.$('.overlay [data-act="round-go"]'); if (go) { await go.click(); await wait(800); }
    ok(await a.$('[data-act="sala-vote"]:not([disabled])'), "tras deshacer, el duelo no vuelve al móvil de Ana");
    await a.click('[data-act="sala-vote"][data-c="1"]'); await wait(400);
    await h.click('[data-act="pick"][data-side="1"]'); await wait(1500);
    ok(/votos?|Gana/.test(await text(h, "#layer")), "tras deshacer, no sale el resultado de la votación repetida");
    ok(!leaks.length, "los móviles reciben el identificador de los demás jugadores");
  });

  await step("Creativo con sala: turno en el móvil, mano alzada y validación", async () => {
    const h = await mk("cr-anfitrion"), a = await mk("cr-ana"), l = await mk("cr-luis");
    const fixDie = async p => p.route("**/app.js", async r => { const res = await r.fetch(); const t = (await res.text()).replace("const c = S.cr; const result = rnd(6);", "const c = S.cr; const result = 3;"); await r.fulfill({ response: res, body: t }); });
    await fixDie(h);
    await h.goto(BASE + "/"); await wait(500);
    await h.click('[data-act="go"][data-to="crsetup"]'); await wait(300);
    await h.fill("#cr-p0", "Ana"); await h.fill("#cr-p1", "Luis");
    await h.click('[data-act="cr-room"]'); await wait(1300);
    const code = await h.$eval(".sala-code", e => e.textContent.trim());
    await join(a, code, "Ana"); await join(l, code, "Luis");
    await h.click('[data-act="cr-start"]'); await wait(1000);
    // Turno del anfitrión (primero de la lista): lo pasa
    await h.click('[data-act="cr-reveal"]'); await wait(4500);
    await h.click('[data-act="cr-go"]'); await wait(600);
    await h.click('[data-act="cr-fail"]'); await wait(1200);
    // Turno de Ana, en su móvil
    await a.click('[data-act="p-act"][data-a="reveal"]'); await wait(4500);
    ok(await a.$(".cr-turn-card"), "Ana no ve su carta");
    ok(!(await h.$(".cr-turn-card")), "la carta de Ana sale en la pantalla principal");
    const eh = await h.evaluate(() => window.movieRetos.estado());
    ok(eh.maquinas.creativoMando === "su móvil", `la pantalla principal no sabe que el turno va en el móvil de Ana (${eh.maquinas.creativoMando})`);
    ok(!/\b(az|am|ve|ro|in|nu|gr|es|im)\d{3}\b/.test(JSON.stringify(eh)), "movieRetos.estado() enseña la película");
    await a.click('[data-act="p-act"][data-a="go"]'); await wait(1500);
    await l.click('[data-act="p-hand"]'); await wait(1200);
    ok(/LUIS|Luis/.test(await text(a, "#hand-box")), "Ana no ve que Luis levanta la mano");
    await a.click('[data-act="p-act"][data-a="ok"]'); await wait(1500);
    ok(/Luis \D*1/.test(await text(h, ".scores")), "Luis no suma el punto");
  });

  await step("Cartelera: el rótulo se enciende", async () => {
    const p = await mk("cartelera");
    await p.goto(BASE + "/"); await wait(500);
    await p.click('[data-act="go"][data-to="nesetup"]'); await wait(300);
    await p.click('[data-act="ne-start"]'); await wait(600);
    const go = await p.$('[data-act="ne-go"]'); if (go) await go.click();
    await wait(2500);
    ok(await p.$(".neon-text"), "no sale el rótulo");
  });

  await step("Reto del día: abre el letrero", async () => {
    const p = await mk("reto");
    await p.goto(BASE + "/?reto"); await wait(1200);
    ok(await p.$('[data-act="rt-letter"], [data-act="rt-vote"], .reto-done, #rt-in'), "no sale el reto");
    // Vocal o consonante: sale una letra de lo que se pide, se guarda en orden y sigue ahí al volver a abrirlo; cada palabra, en su tablilla
    const vocales = () => p.$$eval(".rt-c:not(.off)", e => e.map(x => /[AEIOU]/.test(x.textContent.normalize("NFD"))));
    const total = (await p.$$(".rt-c")).length;
    ok(await p.evaluate(() => { const r = JSON.parse(localStorage.getItem("mr.reto")), t = PELICULAS.find(x => x[0] + String(x[1]).padStart(3, "0") === r.film)[2];
      return document.querySelectorAll(".rt-w:not(.solo)").length === t.split(/\s+/).filter(w => /[\p{L}\p{N}]/u.test(w)).length; }), "el letrero no separa las palabras del título");
    const pedidas = [];
    for (const v of ["c", "v", "c"]) { const b = await p.$(`[data-act="rt-letter"][data-v="${v}"]:not([disabled])`); if (b) { await b.click(); pedidas.push(v); await wait(150); } }
    const salen = await vocales();
    ok(salen.length === pedidas.length && salen.filter(Boolean).length === pedidas.filter(v => v === "v").length, "al pedir vocal o consonante no sale lo que se pide");
    await p.goto(BASE + "/?reto"); await p.waitForSelector(".marq .rt-c"); await wait(300);
    ok((await vocales()).length === pedidas.length && (await p.$$(".rt-c")).length === total, "al volver a abrir el reto se pierden las letras puestas");
    // Un reto a medias guardado por la versión anterior (sin «ord») se sigue jugando con las mismas letras
    await p.evaluate(() => { const r = JSON.parse(localStorage.getItem("mr.reto")); r.ord = undefined; r.pos = 2; localStorage.setItem("mr.reto", JSON.stringify(r)); });
    await p.goto(BASE + "/?reto"); await p.waitForSelector(".marq .rt-c"); await wait(300);
    ok((await vocales()).length === 2, "un reto empezado con la versión anterior pierde sus letras");
    // Al terminar (aquí, rindiéndose), el recordatorio diario: un evento de calendario, sin permisos ni datos
    // Rendirse se puede con letras aún por pedir, y la puntuación va de 0 a 100
    ok(new RegExp("Vale " + Math.round(100 * (total - 2) / total) + " de 100", "i").test(await text(p, ".reto-play")), "el reto no dice cuánto vale de 0 a 100");
    await p.click('main [data-act="rt-rinde"]'); await p.click('#layer [data-act="rt-giveup"]'); await p.waitForSelector(".reto-ics", { timeout: 5000 });
    ok(await p.$('.reto-ics a[href="/reto.ics"]'), "al terminar el reto no sale «Recuérdamelo cada día»");
    ok(await p.$(".reto-film .reto-cover.c3d .c3-detras .c3-sello"), "al terminar el reto la película no sale en su cinta 3D con el sello del reto");
    const ics = await fetch(BASE + "/reto.ics"), cal = await ics.text();
    ok(/text\/calendar/.test(ics.headers.get("content-type") || "") && /RRULE:FREQ=DAILY/.test(cal) && /BEGIN:VALARM/.test(cal) && !/[^\r]\n/.test(cal), "/reto.ics no es un evento diario de calendario bien hecho");
  });

  await step("Personajes: batalla de 8 y una ronda de Matar, besar o casar", async () => {
    const p = await mk("personajes");
    const fsm = require("fs"), pathm = require("path");
    const intro = JSON.parse(fsm.readFileSync(pathm.join(__dirname, "..", "public/pj/videos.json"), "utf8")).pt123.intro;
    // Todos «asustan» en el segundo 0,9: como la batalla no es de Terror, el susto se tiene que saltar (puede haber niños)
    await p.route("**/pj/videos.json", r => r.fulfill({ contentType: "application/json", body: JSON.stringify(Object.fromEntries(PJ_IDS.map(id => [id, { intro, golpe: 0.9, susto: true }]))) }));
    await p.route(/\/pj\/v\/p[a-z]\d{3}(\.av1)?\.mp4$/, r => r.fulfill({ contentType: "video/mp4", body: fsm.readFileSync(pathm.join(__dirname, "..", "public/pj/v/pt123" + (r.request().url().includes(".av1.") ? ".av1.mp4" : ".mp4"))) }));
    await p.goto(BASE + "/?personajes"); await wait(1200);
    await p.click('[data-act="pj-setup"][data-k="g"]'); await wait(400);
    await p.click('[data-act="pj-size"][data-v="8"]'); await p.click('[data-act="pj-start"]'); await wait(700);
    let actor = "";
    for (let i = 0; i < 12 && (await p.evaluate(() => document.body.dataset.view)) !== "pjchamp"; i++) {
      const go = await p.$('[data-act="pj-round-go"]'); if (go) { await go.click(); await wait(250); }
      actor = actor || await p.evaluate(() => [...document.querySelectorAll(".pj-pick .pjc-a")].map(e => e.textContent).find(t => /^Con \S/.test(t)) || "");
      if (i === 0) {
        // En el móvil el duelo son dos tiras a todo lo ancho, una encima de otra, con el retrato grande (antes, dos cartas
        // juntas de 171 px que dejaban media pantalla vacía)
        const t = await p.evaluate(() => [...document.querySelectorAll(".pj-pick")].map(e => { const r = e.getBoundingClientRect(), pic = e.querySelector(".pjc-pic").getBoundingClientRect(), pl = e.querySelector(".pjc-plate"); return { top: r.top, bottom: r.bottom, w: r.width, picW: pic.width, picH: pic.height, corta: pl.scrollHeight > pl.clientHeight + 1 }; }));
        ok(t.length === 2 && t[1].top >= t[0].bottom, "en el móvil, las dos cartas del duelo no van una encima de otra");
        ok(t.every(x => x.w > 300 && x.picW >= 120 && x.picH >= 180), "en el móvil, los retratos del duelo salen pequeños: " + JSON.stringify(t.map(x => [Math.round(x.picW), Math.round(x.picH)])));
        ok(t.every(x => !x.corta), "en el duelo del móvil se corta el texto de una carta");
        // Cromos con vida: con WebGL, cada retrato lleva encima su lienzo, que respira; sin WebGL, queda el retrato de siempre
        const webgl = await p.evaluate(() => !!document.createElement("canvas").getContext("webgl"));
        const retratos = await p.$$eval(".pj-duel img.pjc-img", e => e.length);
        if (webgl && retratos) {
          await p.waitForSelector(".pj-duel .pjc-gl.on", { timeout: 4000 }).catch(() => {});
          ok((await p.$$eval(".pj-duel .pjc-gl.on", e => e.length)) === retratos, "los retratos del duelo no cobran vida (falta su lienzo)");
        }
        ok(await p.$$eval(".pj-duel img.pjc-img", e => e.every(x => x.complete && x.naturalWidth > 0)), "con el lienzo, el retrato de siempre ya no está debajo");
      }
      const pick = await p.$('[data-act="pj-pick"][data-side="0"]'); if (pick) { await pick.click(); await wait(950); }
    }
    ok((await p.evaluate(() => document.body.dataset.view)) === "pjchamp", "la batalla no llega al campeón");
    // Álbum de cromos: el campeón (con retrato) se pega y la pantalla lo dice
    ok(await p.$(".alb-aviso"), "el campeón no se pega en el álbum de cromos");
    // (la partida guardada se borra al llegar al campeón: los cromos se cuentan en el álbum)
    ok(await p.evaluate(() => { const n = Object.keys(JSON.parse(localStorage.getItem("mr.album") || "{}")).length; return n >= 1 && n <= 2; }), "el álbum no guarda el campeón (y, si tiene retrato, el finalista)");
    // Deshacer el último duelo despega los cromos de esta batalla
    await p.click('[data-act="pj-undo"]'); await wait(500);
    ok(await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("mr.album") || "{}")).length === 0), "deshacer el último duelo no despega los cromos");
    const pick2 = await p.$('[data-act="pj-pick"][data-side="0"]'); if (pick2) { await pick2.click(); await wait(950); }
    ok((await p.evaluate(() => document.body.dataset.view)) === "pjchamp" && await p.$(".alb-aviso"), "después de deshacer, la batalla no vuelve al campeón con sus cromos");
    ok(actor, "las cartas del duelo no dicen quién interpreta al personaje («Con …»)");
    // Cada retrato se pide con su versión: si se cambia o se retira uno, el móvil no sigue enseñando el de antes
    ok(await p.$$eval("img.pjc-img", e => e.every(x => /\/pj\/p[a-z]\d{3}\.webp\?v=[0-9a-f]{6}$/.test(x.getAttribute("src")))), "los retratos se piden sin su versión (?v=…)");
    // Retrato animado (prueba): el campeón cobra vida si está en /pj/videos.json. Como el campeón sale al azar, aquí la lista
    // dice que lo tiene y cualquier vídeo se sirve con el de Patrick Bateman (pt123). Chromium de pruebas lee AV1, no H.264.
    ok(await p.evaluate(() => !!document.querySelector(".pj-champ-card .pjc-img, .pj-champ-card .pjc-fb")), "el campeón sale sin su retrato de siempre");
    await p.waitForSelector(".pj-champ-card .pjc-vid.on", { timeout: 6000 }).catch(() => {});
    ok(await p.$(".pj-champ-card .pjc-vid.on"), "el campeón no cobra vida (el vídeo no se reproduce)");
    ok(await p.$(".pj-champ-card .pjc-img, .pj-champ-card .pjc-fb"), "con el vídeo, el retrato de siempre ya no está debajo");
    await p.waitForFunction(() => { const v = document.querySelector(".pj-champ-card .pjc-vid"); return v && v.dataset.gesto; }, null, { timeout: 5000 }).catch(() => {});
    ok(await p.evaluate(() => (document.querySelector(".pj-champ-card .pjc-vid") || {}).dataset?.gesto) === "saltado", "en una batalla que no es de Terror, el susto no se salta");
    await p.click('[data-act="pj-back"]'); await wait(400);
    // «¿Quién ganaría una pelea?»: al elegir, el que gana embiste y el otro sale despedido
    await p.click('[data-act="pj-setup"][data-k="p"]'); await wait(400);
    await p.click('[data-act="pj-size"][data-v="8"]'); await p.click('[data-act="pj-start"]'); await wait(700);
    { const go = await p.$('[data-act="pj-round-go"]'); if (go) { await go.click(); await wait(300); } }
    ok(await p.$(".pj-duel.pelea"), "el duelo de pelea no lleva su clase");
    await p.click('[data-act="pj-pick"][data-side="0"]'); await wait(200);
    ok(await p.evaluate(() => { const d = document.querySelector(".pj-duel"), w = document.querySelector(".pj-pick.win"), l = document.querySelector(".pj-pick.lose"); return !!d && d.classList.contains("golpe") && !!w && !!l && getComputedStyle(w).animationName === "pj-atk" && getComputedStyle(l).animationName === "pj-hit"; }), "en la pelea, el que gana no embiste o el otro no sale despedido");
    await wait(1400);
    ok((await p.evaluate(() => window.movieRetos.estado().maquinas.personajes)) === "duelo", "tras la pelea, el duelo siguiente no llega");
    await p.click('[data-act="pj-quit"]'); await wait(300);
    await p.click('#layer [data-act="pj-leave"]'); await wait(500);
    ok((await p.evaluate(() => document.body.dataset.view)) === "pj", "al salir de la pelea no se vuelve a Personajes");
    await p.click('[data-act="go"][data-to="mbcsetup"]'); await wait(400);
    await p.click('[data-act="mbc-rounds"][data-v="5"]'); await p.click('[data-act="mbc-start"]'); await wait(700);
    const ids = await p.$$eval(".mbc-role.r-k", e => e.map(x => x.dataset.id));
    ok(await p.$$eval(".mbc-a", e => e.some(x => /^Con \S/.test(x.textContent))), "Matar, besar o casar no dice quién interpreta a cada uno");
    // Ni menores ni personajes de instituto: los de SIN_MBC (tools/personajes.py) no pueden salir nunca
    const sinMbc = (fsm.readFileSync(pathm.join(__dirname, "personajes.py"), "utf8").match(/^SIN_MBC = \{([\s\S]*?)^\}/m) || [, ""])[1].match(/p[sacthi]\d{3}/g) || [];
    ok(sinMbc.length >= 3, "no se ha podido leer SIN_MBC de tools/personajes.py");
    ok(!ids.some(id => sinMbc.includes(id)), "en Matar, besar o casar sale un menor o un personaje de instituto");
    await p.click(`.mbc-role.r-k[data-id="${ids[0]}"]`); await p.click(`.mbc-role.r-b[data-id="${ids[1]}"]`);
    await p.click('[data-act="mbc-ok"]'); await wait(800);
    ok(await p.$('[data-act="mbc-next"]'), "no se ve el resultado de la ronda");
  });

  await step("¿Cuántas has visto?: una tanda de 20, la cifra, el carné y las listas", async () => {
    const p = await mk("vistas");
    await p.goto(BASE + "/?vistas"); await wait(800);
    ok(await p.$(".vi-fan"), "no sale la presentación");
    await p.click('[data-act="vi-go"]'); await wait(700);
    ok(await p.evaluate(() => window.movieRetos.estado().maquinas.vistas) === "carta", "el mapa de estados no dice «carta»");
    // El orden es fijo: la primera película es la misma en cualquier móvil
    const titulo = q => q.$eval("#view h2.sr-only", e => e.textContent.trim());
    const q = await mk("vistas-otro"); await q.goto(BASE + "/?vistas"); await wait(600); await q.click('[data-act="vi-go"]'); await wait(600);
    const primera = await titulo(p);
    ok(primera && primera === await titulo(q), "dos móviles no ven la misma primera película");
    // 20 respuestas: 12 vistas, 3 pendientes y 5 no; una de ellas, deshecha y repetida
    const seq = "vvvpvnvvnvpvnvvnpvnv";
    for (let i = 0; i < 20; i++) {
      await p.click(`[data-act="vi-set"][data-v="${seq[i]}"]`); await wait(360);
      if (i === 1) {
        await p.click('[data-act="vi-undo"]'); await wait(150);
        ok((await text(p, ".duel-count")).startsWith("2/"), "«Deshacer» no vuelve a la película anterior");
        await p.click('[data-act="vi-set"][data-v="v"]'); await wait(360);
      }
    }
    await wait(300);
    ok((await text(p, ".vi-big")).toUpperCase().includes("HAS VISTO 12 DE 20"), "la tanda no dice «Has visto 12 de 20»: " + await text(p, ".vi-big"));
    const st = await p.evaluate(() => Object.values(JSON.parse(localStorage.getItem("mr.vistas"))).join(""));
    ok(st.length === 20 && st.split("v").length - 1 === 12 && st.split("p").length - 1 === 3, "mr.vistas no guarda las 20 respuestas");
    ok(decodeURIComponent(await p.$eval(".sharebar a.wa", e => e.href)).includes("He visto 12 de 20 películas"), "el texto para compartir no lleva la cifra");
    await p.click('[data-act="vi-inicio"]'); await wait(300);
    ok((await text(p, ".carne-n")).includes("12") && (await text(p, ".carne-l")).toLowerCase().includes("cliente habitual"), "el carné no enseña la cifra y la categoría");
    await p.click('[data-act="vi-lista"][data-v="p"]'); await wait(300);
    ok((await p.$$(".vl")).length === 3, "la lista de pendientes no tiene las 3");
    await p.click('.vl [data-act="vi-mark"]'); await wait(300);
    ok((await p.$$(".vl")).length === 2, "marcar un pendiente como visto no lo quita de la lista");
    // La ficha de una película deja marcarla y lleva «Dónde verla»
    await p.click(".vl-main"); await wait(400);
    ok((await p.$eval("#mine-acts a", e => e.href)).startsWith("https://www.justwatch.com/es/buscar?q="), "la ficha no lleva «Dónde verla»");
    await p.keyboard.press("Escape"); await wait(200);
    // «Atrás» dentro de la pantalla vuelve a su portada, no al inicio
    await p.goBack(); await wait(400);
    ok(await p.evaluate(() => document.body.dataset.view) === "vistas" && await p.$(".carne"), "«atrás» desde las listas no vuelve al carné");
    await p.evaluate(() => window.dispatchEvent(new Event("pagehide"))); await wait(700);
    const uso = await (await fetch(BASE + "/uso?clave=local")).text();
    const hoy = +((uso.split("Tandas de «¿Cuántas has visto?» terminadas</th><td>")[1] || "0").split("<")[0]);
    ok(hoy >= 1, "los recuentos de uso no apuntan la tanda terminada");
  });

  await step("¿Sois compatibles?: el test viaja en el enlace y sale el porcentaje en los dos móviles", async () => {
    const a = await mk("compat-a"), b = await mk("compat-b");
    const enlace = async p => { const t = decodeURIComponent((await p.$eval("#cp-share a.wa", e => e.href)).split("text=")[1]); return t.slice(t.indexOf("http")); };
    const pct = async p => (await text(p, ".cp-pct")).split(" ").join("");
    await a.goto(BASE + "/?compat"); await wait(700);
    await a.click('[data-act="cp-go"]'); await wait(600);
    ok((await a.$$(".cp-stage .pick")).length === 2, "no salen las dos películas");
    for (let i = 0; i < 16; i++) { await a.click('[data-act="cp-pick"][data-side="0"]'); await wait(520); }
    await wait(300);
    ok(await a.evaluate(() => window.movieRetos.estado().maquinas.compat) === "enviar", "quien empieza no llega a «mandar el test»");
    await a.fill("#cp-name", "Marta"); await wait(200);
    const l1 = await enlace(a);
    const code = new URL(l1).searchParams.get("c") || "";
    ok(code.length === 32 * 4 + 5 && code.endsWith(".0000") && new URL(l1).searchParams.get("a") === "Marta", "el enlace del test no tiene la forma esperada: " + l1);
    // Quien lo recibe: ve quién le reta, vota los mismos duelos (12 iguales y 4 distintos) y sale el 75 %
    await b.goto(l1); await wait(800);
    ok((await text(b, ".vi")).toLowerCase().includes("marta te reta"), "quien recibe el test no ve quién le reta");
    await b.click('[data-act="cp-go"]'); await wait(600);
    for (let i = 0; i < 16; i++) { await b.click(`[data-act="cp-pick"][data-side="${i < 12 ? 0 : 1}"]`); await wait(520); }
    await wait(300);
    ok(await pct(b) === "75%", "no sale el 75 %: " + await pct(b));
    ok((await text(b, ".neon-hint")).toLowerCase().includes("marta y tú") && await b.$(".cp-two"), "el resultado no dice de quién es ni la película que os separa");
    await b.fill("#cp-name", "Diego"); await wait(200);
    const l2 = await enlace(b), u2 = new URL(l2);
    ok(u2.searchParams.get("c").split(".").length === 3 && u2.searchParams.get("a") === "Marta" && u2.searchParams.get("b") === "Diego", "el enlace del resultado no lleva las dos respuestas: " + l2);
    // Quien lo empezó abre el resultado: es el mismo, con su nombre cambiado por «Tú»
    await a.goto(l2); await wait(800);
    ok((await text(a, ".neon-hint")).toLowerCase().includes("tú y diego") && await pct(a) === "75%", "quien lo empezó no ve el mismo resultado");
    ok((await a.$$(".cp-list li.no")).length === 4 && (await a.$$(".cp-list li.ok")).length === 12, "el duelo a duelo no cuadra con las respuestas");
    // Un enlace roto o manipulado no rompe nada: abre el inicio
    for (const malo of ["/?c=zz99.0", "/?c=az01az02.zzzzz", "/?c=%3Cscript%3E.0", "/?c=" + "az01".repeat(32) + ".0"]) {
      await b.goto(BASE + malo); await wait(350);
      ok(await b.evaluate(() => document.body.dataset.view) === "home", "un enlace roto no lleva al inicio: " + malo);
    }
    await b.evaluate(() => window.dispatchEvent(new Event("pagehide"))); await wait(700);
    const uso = await (await fetch(BASE + "/uso?clave=local")).text();
    ok(+((uso.split("contestados por la otra persona</th><td>")[1] || "0").split("<")[0]) >= 1, "los recuentos de uso no apuntan el test contestado");
  });

  await step("¿Qué vemos esta noche?: salen los pendientes, queda una y lleva «Dónde verla»", async () => {
    const p = await mk("noche");
    await p.goto(BASE + "/"); await wait(600);
    await p.evaluate(() => localStorage.setItem("mr.vistas", JSON.stringify({ az001: "p", az002: "p", ro003: "p", az004: "v", az005: "v" })));
    await p.reload(); await wait(800);
    ok((await text(p, ".mrow.n")).includes("3 pendientes"), "el inicio no dice cuántos pendientes hay");
    await p.click('[data-act="noche"]'); await wait(300);
    await p.click('#layer [data-act="noche-go"]'); await wait(700);
    const g = await p.evaluate(() => JSON.parse(localStorage.getItem("mr.current")));
    ok(g.noche && g.size === 8 && ["az001", "az002", "ro003"].every(id => g.round.includes(id)), "no salen los pendientes entre las ocho");
    ok(!g.round.includes("az004") && !g.round.includes("az005"), "sale una película marcada como vista");
    ok((await text(p, ".round-card")).includes("candidatas para esta noche"), "el cartel no dice que son las candidatas de esta noche");
    for (let i = 0; i < 20 && !(await p.$(".champ")); i++) {
      const go = await p.$('.overlay [data-act="round-go"]'); if (go) { await go.click(); await wait(250); }
      const pick = await p.$('[data-act="pick"][data-side="1"]'); if (pick) { await pick.click(); await wait(900); }
    }
    ok((await text(p, ".champ-eyebrow")).toLowerCase().includes("esta noche toca"), "el final no dice «Esta noche toca»");
    const titulo = await p.$eval(".champ h1", e => e.textContent.trim());
    ok(decodeURIComponent(await p.$eval(".champ a.btn.primary", e => e.href)) === "https://www.justwatch.com/es/buscar?q=" + titulo, "«Dónde verla» no busca el título de la ganadora");
    ok(!(await p.$('.champ [data-act="share"]')), "sale el botón de la imagen de la campeona, que no es de este final");
    const vistas = () => p.evaluate(() => Object.values(JSON.parse(localStorage.getItem("mr.vistas"))).filter(x => x === "v").length);
    const antes = await vistas();
    await p.click('[data-act="noche-vista"]'); await wait(300);
    ok(await vistas() === antes + 1, "«Ya la hemos visto» no la apunta como vista");
    // Es una Batalla de verdad: lleva su fondo y los siete duelos cuentan en la clasificación de este móvil
    ok(await p.evaluate(() => document.documentElement.dataset.mode) === "bt", "«esta noche» no lleva el fondo de la Batalla");
    ok(await p.evaluate(() => JSON.parse(localStorage.getItem("mr.torneos")).some(d => d.duels.length === 7 && d.done)), "los siete duelos no cuentan en la clasificación de este móvil");
  });

  await step("Para enganchar: derbis, la página de cada película, Rebobinar, el álbum de cromos y el recargo", async () => {
    const p = await mk("enganchar");
    await p.goto(BASE + "/"); await wait(500);
    // Derbis: el mismo par en tres batallas sale en /api/derbis, en la pestaña del videoclub y en la ficha
    for (let t = 0; t < 3; t++) {
      const st = await p.evaluate(async t => (await fetch("/api/torneo", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: "tderbi" + t + Date.now().toString(36), key: "clave-de-prueba-derbi-" + t, at: Date.now(), deck: "all", size: 8, duels: ["az010>az011"] }) })).status, t);
      ok(st === 200, "no se puede votar para el derbi: " + st);
    }
    const d = await (await fetch(BASE + "/api/derbis")).json();
    ok(Array.isArray(d.derbis) && d.derbis.some(x => x[0] === "az010" && x[1] === "az011" && x[2] >= 3), "el derbi no sale en /api/derbis");
    await p.goto(BASE + "/?videoclub"); await wait(600);
    await p.click('[data-act="vc-tab"][data-v="derbis"]');
    await p.waitForSelector(".dv", { timeout: 6000 });
    ok(await p.$('.dv [data-id="az010"]') && await p.$('.dv [data-id="az011"]'), "el derbi no sale en la pestaña «Derbis» del videoclub");
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "los derbis se salen de ancho en el móvil");
    // La página de la película: dirección con su título, sin scripts, con sus rivales y la vuelta al juego
    const r0 = await fetch(BASE + "/pelicula/az010", { redirect: "manual" }), loc = r0.headers.get("location") || "";
    ok(r0.status === 301 && /\/pelicula\/az010-[a-z0-9-]+$/.test(loc), "/pelicula/az010 no lleva a la dirección con su título");
    const r1 = await fetch(new URL(loc, BASE).href), html = await r1.text();
    ok(r1.status === 200 && /<h1>/.test(html) && html.includes(`<link rel="canonical" href="`) && html.includes("/?peli=az010"), "la página de la película no sale entera");
    ok(!/<script(?![^>]*application\/ld\+json)/.test(html), "la página de la película lleva scripts");
    const ld = JSON.parse((html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/) || [])[1] || "{}");
    ok(ld["@type"] === "Movie" && ld.name, "los datos estructurados de la película no se leen");
    ok(/Su víctima favorita|Sus rivales/.test(html), "la página no enseña sus rivales");
    ok(r1.headers.get("content-security-policy"), "la página de la película sale sin las cabeceras de seguridad");
    const src = require("fs").readFileSync(require("path").join(__dirname, "..", "public/peliculas.js"), "utf8");
    const retirada = (src.slice(src.indexOf("const RETIRADAS")).match(/"([a-z]{2}\d{3})"/) || [])[1];
    ok(retirada && (await fetch(BASE + "/pelicula/" + retirada, { redirect: "manual" })).status === 404, "una película retirada tiene página");
    ok((await (await fetch(BASE + "/sitemap.xml")).text()).includes(new URL(loc, BASE).pathname), "la página de la película no está en el mapa del sitio");
    await p.goto(new URL(loc, BASE).href); await wait(400);
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "la página de la película se sale de ancho en el móvil");
    await p.goto(BASE + "/?peli=az010");
    await p.waitForSelector("#layer .film-share", { timeout: 6000 });
    // Rebobinar, con una batalla de este año: la película del año y la imagen para compartir
    await p.evaluate(() => localStorage.setItem("mr.torneos", JSON.stringify([{ id: "tlocalrebobina", v: 1, at: Date.now(), upd: Date.now(), deck: "all", size: 8,
      duels: ["az010>az011", "az012>az013", "az014>az015", "az016>az017", "az010>az012", "az014>az016", "az010>az014"], champ: "az010", done: true }])));
    await p.goto(BASE + "/?rebobinar"); await p.waitForSelector(".rb-c", { timeout: 6000 });
    ok((await text(p, ".rb-c.oro")).includes("La elegiste 3 veces"), "Rebobinar no dice cuál es la película del año");
    await p.click('[data-act="rb-img"]');
    await p.waitForSelector('#layer img[src^="data:image/png"]', { timeout: 8000 });
    ok(await p.$eval('#layer img[src^="data:image/png"]', i => i.naturalWidth === 1080 && i.naturalHeight === 1920), "la imagen de Rebobinar no es de 1080 × 1920");
    // Recargo por retraso: anteayer y el día antes sí, ayer no (y hoy todavía no)
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Madrid" }).format(new Date());
    const ago = n => new Date(Date.parse(today + "T12:00:00Z") - n * 864e5).toISOString().slice(0, 10);
    await p.evaluate(h => { localStorage.setItem("mr.retohist", JSON.stringify(h)); localStorage.setItem("mr.vistas", JSON.stringify({ az010: "v", az011: "p" })); localStorage.setItem("mr.reto", "null"); },
      { [ago(2)]: { n: 1, p: 5, w: 1, l: 2 }, [ago(3)]: { n: 1, p: 4, w: 1, l: 1 } });
    await p.goto(BASE + "/"); await wait(800);
    ok(await p.$(".reto-card .recargo") && /Recargo por retraso/.test(await text(p, ".reto-card")), "no sale el recargo por retraso en la tarjeta del Reto");
    // Prórroga: el reto de ayer salva la racha, una vez por semana
    ok(/prórroga/.test(await text(p, ".reto-card")), "la tarjeta del Reto no ofrece la prórroga");
    const pr = await mk("prorroga");
    await pr.goto(BASE + "/");
    await pr.evaluate(h => localStorage.setItem("mr.retohist", JSON.stringify(h)), { [ago(2)]: { n: 1, p: 5, w: 1, l: 2 }, [ago(3)]: { n: 1, p: 4, w: 1, l: 1 } });
    await pr.goto(BASE + "/?reto"); await pr.click('[data-act="rt-pro"]'); await pr.waitForSelector(".marq .rt-c");
    await pr.click('main [data-act="rt-rinde"]');
    await pr.click('#layer [data-act="rt-giveup"]'); await pr.waitForSelector(".reto-res", { timeout: 5000 });
    ok(/Racha salvada.*3 días seguidos/i.test(await text(pr, ".reto-res")), "la prórroga no salva la racha");
    const hh = await pr.evaluate(() => JSON.parse(localStorage.getItem("mr.retohist")));
    ok(hh[ago(1)] && hh[ago(1)].x === 1 && !hh[today], "la prórroga no apunta el día de ayer");
    await pr.click('[data-act="go"][data-to="reto"]'); await pr.waitForSelector(".marq .rt-c");
    ok((await pr.$$(".rt-c:not(.off)")).length === 0 && !(await pr.$('[data-act="rt-pro"]')), "la prórroga toca el reto de hoy o se ofrece otra vez");
    // Otro día perdido en la misma semana ya no tiene prórroga
    await pr.evaluate(h => localStorage.setItem("mr.retohist", JSON.stringify(h)), { [ago(2)]: { p: 5 }, [ago(3)]: { p: 4 }, [ago(4)]: { p: 4, x: 1 } });
    await pr.goto(BASE + "/?reto"); await pr.waitForSelector(".marq .rt-c");
    ok(!(await pr.$('[data-act="rt-pro"]')), "se ofrecen dos prórrogas en la misma semana");
    // Retar a un amigo: la marca va en el enlace; quien lo recibe la ve antes de jugar y, al terminar, quién ha ganado
    const rinde = async q => { await q.click('main [data-act="rt-rinde"]');
      await q.click('#layer [data-act="rt-giveup"]'); await q.waitForSelector(".reto-res", { timeout: 5000 }); };
    const enlace = async (q, n) => { await q.click('[data-act="rt-retar"]'); await q.waitForSelector("#rt-name"); await q.fill("#rt-name", n);
      return new URL(new URL(await q.getAttribute("#rt-retar .sh.tg", "href")).searchParams.get("url")); };
    await pr.click('[data-act="rt-letter"]:not([disabled])');
    await pr.click('[data-act="rt-guess"]');
    await pr.fill("#rt-in", await pr.evaluate(() => { const r = JSON.parse(localStorage.getItem("mr.reto")); return PELICULAS.find(x => x[0] + String(x[1]).padStart(3, "0") === r.film)[2]; }));
    await pr.click('[data-act="rt-check"]'); await pr.waitForSelector(".reto-res");
    const reta = await enlace(pr, "Ana <b>");
    ok(/^\d+\.1\.3\.1\.[0-9a-z]+$/.test(reta.searchParams.get("r")) && reta.searchParams.get("a") === "Ana b", "el enlace del reto no lleva la marca: " + reta.search);
    const am = await mk("amigo");
    await am.goto(BASE + "/" + reta.search); await am.waitForSelector(".marq .rt-c");
    ok(/Ana b te reta/.test(await text(am, ".rt-retado")), "no sale quién te reta");
    await rinde(am);
    ok(/Ana b te gana/.test(await text(am, ".rt-amigos")) && (await am.$$(".rt-amigos li")).length === 2, "no sale quién ha ganado");
    const vuelta = await enlace(am, "");
    ok(!vuelta.searchParams.has("a"), "el enlace lleva un nombre que se ha borrado");
    await pr.goto(BASE + "/" + vuelta.search); await pr.waitForSelector(".rt-amigos");
    ok(/Has ganado a tu rival/.test(await text(pr, ".rt-amigos")), "a quien reta no le sale que ha ganado");
    await pr.goto(BASE + "/" + reta.search); await pr.waitForSelector(".rt-amigos");
    ok((await pr.$$(".rt-amigos li")).length === 2, "tu propio enlace te reta a ti");
    const otro = await mk("amigo2");
    for (const mal of ["1.3.3.1.abc", "x", reta.searchParams.get("r").replace(".1.3.1.", ".1.0.1.")]) {
      await otro.goto(BASE + "/?r=" + mal); await otro.waitForSelector(".marq .rt-c");
      ok(!(await otro.$(".rt-retado")), "un enlace caducado o roto cuenta como reto: " + mal);
    }
    await p.goto(BASE + "/?vistas"); await wait(600);
    ok(await p.$(".carne .carne-sello"), "el carné no lleva el sello de devolución tardía");
    // El álbum: un cromo pegado (Máximo), su hueco lleno y los demás vacíos
    await p.evaluate(() => localStorage.setItem("mr.album", JSON.stringify({ pa122: ["2026-11-15", 2] })));
    await p.goto(BASE + "/?personajes"); await p.waitForSelector(".alb-entra", { timeout: 8000 });
    ok((await text(p, ".alb-entra")).includes("Llevas 1"), "la portada de Personajes no dice cuántos cromos llevas");
    await p.click(".alb-entra"); await p.waitForSelector(".alb-grid", { timeout: 6000 });
    ok((await p.$$(".alb-s.on")).length === 1 && (await p.$$(".alb-s:not(.on)")).length > 10, "el álbum no enseña el cromo pegado y los huecos");
    ok((await text(p, ".alb-s.on")).includes("×2"), "el álbum no cuenta los repetidos");
  });

  await step("Esconde una película: el enlace, el letrero y el mensaje", async () => {
    const a = await mk("esconde"), titulo = await (async () => { await a.goto(BASE + "/?esconde"); await a.waitForSelector("#es-q"); await a.fill("#es-q", "gladiator"); await a.click('#es-res [data-act="es-elige"]');
      await a.waitForSelector("#es-msg"); return text(a, ".es-peli .busca-t b"); })();
    const msg = "¿Te acuerdas? <b>Ñu</b> 🍿 mira www.malo.com/x";
    await a.fill("#es-msg", msg); await a.fill("#es-n", "Ana");
    const url = new URL(new URL(await a.getAttribute("#es-share .sh.tg", "href")).searchParams.get("url")), codigo = url.searchParams.get("e");
    ok(!/gladiator|az\d|acuerdas|Ana/i.test(url.search + Buffer.from(codigo.slice(3), "base64url").toString("latin1")), "el enlace deja leer la película o el mensaje");
    const b = await mk("encuentra");
    await b.goto(BASE + "/" + url.search); await b.waitForSelector(".marq .rt-c");
    ok(/Ana te ha escondido una película/.test(await text(b, ".reto-play")) && !/acuerdas/.test(await text(b, "main")), "no dice quién la esconde, o enseña el mensaje antes de tiempo");
    await b.click('[data-act="rt-letter"]:not([disabled])');
    // A medias: se sigue desde el inicio
    await b.goto(BASE + "/"); await b.click(".mrow.e"); await b.waitForSelector(".marq .rt-c");
    ok((await b.$$(".rt-c:not(.off)")).length === 1, "una película escondida a medias pierde sus letras");
    await b.click('[data-act="rt-guess"]'); await b.fill("#rt-in", titulo); await b.click('[data-act="rt-check"]'); await b.waitForSelector(".es-nota", { timeout: 5000 });
    const nota = await text(b, ".es-nota");
    ok(nota.includes("¿Te acuerdas?") && nota.includes("Ñu") && nota.includes("🍿") && !nota.includes("malo.com") && !(await b.$(".es-nota b")), "el mensaje no llega bien: " + nota);
    ok(await b.evaluate(() => !JSON.parse(localStorage.getItem("mr.retohist") || "null") && !JSON.parse(localStorage.getItem("mr.retoq") || "[]").length), "una película escondida cuenta como Reto del día");
    // Volver a abrir el enlace enseña el resultado; uno roto lleva al inicio sin romperse
    await b.goto(BASE + "/" + url.search); await b.waitForSelector(".es-nota");
    for (const mal of [codigo.slice(0, -4), "x", "abc" + "A".repeat(40)]) { await b.goto(BASE + "/?e=" + mal); await b.waitForSelector(".btn.quick"); }
    // Inicio: a quien ya ha jugado y tiene el Reto pendiente le sale lo primero; siempre antes que los libros
    // (las tres alturas, a la vez: el inicio se repinta al llegar el ranking y un botón ya sustituido mide 0)
    const alturas = () => b.evaluate(() => [".btn.quick", ".reto-card", ".nota-dep"].map(q => document.querySelector(q).getBoundingClientRect().top));
    let [rapida, reto, libros] = await alturas();
    ok(rapida < reto && reto < libros, "el Reto no va entre Partida rápida y los libros");
    await b.evaluate(() => localStorage.setItem("mr.retohist", JSON.stringify({ "2026-01-01": { p: 1 } }))); await b.goto(BASE + "/"); await b.waitForSelector(".btn.quick");
    [rapida, reto, libros] = await alturas();
    ok(reto < rapida && rapida < libros, "a quien vuelve no le sale el Reto lo primero");
  });

  await browser.close();
  for (const [s, n, d] of results) console.log(`${s} ${n}${d ? "\n    " + d : ""}`);
  const bad = results.filter(r => r[0] !== "✓").length;
  console.log(bad ? `\n✗ ${bad} de ${results.length} pruebas han fallado.` : `\n✓ ${results.length} pruebas superadas.`);
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
