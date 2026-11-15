// movieRetos · /reparar: borra la copia sin conexión (cachés y service worker) sin tocar los datos guardados (mr.*)
// y enseña qué tenía el móvil, para poder ver por qué no cargaba. Se ejecuta sola al abrir la página.
// Antes comprueba que el móvil llega al servidor: si no llega (el bloqueo de LaLiga durante un partido, o sin internet),
// no borra nada, porque la copia es lo que deja jugar mientras tanto y sin servidor no se podría volver a instalar.
(function(){
  "use strict";
  const $ = id => document.getElementById(id);
  const mark = (id, st, txt) => { const li = $(id); li.className = st; li.querySelector("b").textContent = st === "ok" ? "✓" : st === "ko" ? "✗" : "–"; if(txt) li.querySelector("span").textContent = txt; };
  const lines = [];
  let data = [], regs = [];
  const add = (k, v) => lines.push(k + ": " + v);

  // ¿Responde bien el servidor? Si responde con un error (5xx, o 429 con el cupo gratuito agotado), tampoco se borra nada:
  // la portada pasa por el servidor y, sin la copia, el móvil no la podría abrir hasta que vuelva
  async function serverOk(){
    try{
      const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
      const t = ac ? setTimeout(() => ac.abort(), 6000) : 0;
      const res = await fetch("/api/ranking?r=" + Date.now(), { cache: "no-store", signal: ac ? ac.signal : undefined });
      clearTimeout(t);
      return res.ok ? true : res.status;
    }catch(e){ return false; }
  }

  async function diagnose(){
    add("Fecha", new Date().toISOString());
    add("Navegador", navigator.userAgent);
    add("Conexión", (navigator.onLine === false ? "sin internet" : "con internet") + (navigator.connection && navigator.connection.effectiveType ? " · " + navigator.connection.effectiveType : ""));
    let names = [];
    try{ names = window.caches ? await caches.keys() : []; }catch(e){ add("Cachés", "error " + e.message); }
    add("Copias guardadas", names.length ? names.join(", ") : "ninguna");
    try{ regs = navigator.serviceWorker ? await navigator.serviceWorker.getRegistrations() : []; }catch(e){ add("Service worker", "error " + e.message); }
    regs.forEach((r, i) => {
      const w = r.active || r.waiting || r.installing;
      add("Service worker " + (i + 1), (w ? w.scriptURL.replace(location.origin, "") + " · " + w.state : "sin script") + (r.waiting ? " · hay uno nuevo esperando" : "") + (r.installing ? " · instalando uno nuevo" : ""));
    });
    if(!regs.length) add("Service worker", "ninguno");
    let mr = [];
    try{ mr = Object.keys(localStorage).filter(k => k.startsWith("mr.")); }catch(e){ add("Datos", "error " + e.message); }
    add("Datos guardados", mr.length ? mr.sort().join(", ") : "ninguno");
    try{ const h = sessionStorage.getItem("mr.heal"); if(h) add("Última recarga automática", new Date(+h).toISOString()); }catch(e){}
    // Los últimos errores que ha apuntado la web en este móvil (arranque.js)
    try{
      const errs = JSON.parse(localStorage.getItem("mr.errs") || "[]");
      if(Array.isArray(errs) && errs.length) errs.slice(-8).forEach(x => add("Error " + new Date(+x.t || 0).toISOString().slice(5, 19).replace("T", " "), x.m));
      else add("Errores", "ninguno apuntado");
    }catch(e){}
    // Para copiar: el detalle y los datos guardados (los grandes, solo su tamaño), para poder reproducirlo tal cual
    try{ data = mr.sort().map(k => { const v = localStorage.getItem(k) || ""; return k + " = " + (v.length <= 4000 ? v : "(" + v.length + " caracteres)"); }); }catch(e){}
    mark("p1", "ok", "Versión de este móvil: " + (names.filter(n => n.startsWith("movieretos")).map(n => n.replace("movieretos-", "")).join(", ") || "ninguna guardada"));
  }

  async function wipe(){
    // Primero se quita el service worker (la próxima vez se instala el de la versión publicada)…
    try{
      await Promise.all(regs.map(r => r.unregister()));
      mark("p2", "ok", regs.length ? "Modo sin conexión antiguo quitado" : "No había modo sin conexión que quitar");
    }catch(e){ mark("p2", "ko", "No se ha podido quitar: " + e.message); }
    // …y después se borran sus copias (solo las de movieRetos). Mientras esta página siga abierta, el service worker
    // antiguo aún la atiende y puede volver a crear una copia al bajar algo: se repasa un par de veces.
    try{
      for(let i = 0; i < 3; i++){
        const left = (window.caches ? await caches.keys() : []).filter(n => n.startsWith("movieretos"));
        if(!left.length) break;
        await Promise.all(left.map(n => caches.delete(n)));
        await new Promise(r => setTimeout(r, 300));
      }
      mark("p3", "ok", "Copia sin conexión borrada");
    }catch(e){ mark("p3", "ko", "No se ha podido borrar la copia: " + e.message); }
  }

  function finish(){
    $("detalle").textContent = lines.join("\n");
    const a = $("abrir"); a.removeAttribute("aria-disabled"); a.focus();
    const c = $("copiar"), full = () => lines.join("\n") + "\n\nDatos guardados:\n" + data.join("\n");
    if(!c.hidden) return;
    c.hidden = false;
    c.addEventListener("click", () => {
      const done = () => { c.textContent = "Copiado: pégalo en el chat"; };
      const manual = () => { const t = $("copia"); t.hidden = false; t.value = full(); t.focus(); t.select(); c.textContent = "Mantén pulsado el texto para copiarlo"; };
      if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(full()).then(done, manual); else manual();
    });
  }

  async function run(){
    await diagnose();
    const r = await serverOk(), ok = r === true;
    add("Servidor de movieRetos", ok ? "responde" : r ? "responde con un error (" + r + ")" : "no responde");
    if(ok){
      mark("p0", "ok", "Conexión con movieRetos: bien");
      await wipe();
    }else{
      mark("p0", "ko", r ? "El servidor de movieRetos responde con un error" : "No llegamos al servidor de movieRetos");
      if(r){ $("futbol").hidden = true; $("saturado").hidden = false; }
      mark("p2", "skip", "No se toca el modo sin conexión");
      mark("p3", "skip", "No se borra la copia: te deja jugar mientras tanto");
      $("bloqueo").hidden = false;
      $("forzar").addEventListener("click", async () => {
        $("forzar").disabled = true; add("Borrado", "a mano, sin conexión con el servidor");
        await wipe(); finish();
      }, { once: true });
    }
    finish();
  }
  // Se espera a que la página haya bajado todo (fuentes incluidas), para que no se vuelva a guardar nada después de borrar
  const ready = () => Promise.all([
    document.readyState === "complete" ? null : new Promise(r => addEventListener("load", r, { once: true })),
    document.fonts && document.fonts.ready ? document.fonts.ready.catch(() => null) : null
  ]);
  ready().then(run).catch(e => { $("detalle").textContent = lines.concat("Error: " + e.message).join("\n"); $("abrir").removeAttribute("aria-disabled"); });
})();
