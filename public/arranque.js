// movieRetos · arranque. Va antes que el resto y no depende de nada.
// Apunta los errores de la web en este móvil (mr.errs: los 8 últimos, solo aquí, no se mandan a ningún sitio) y,
// si a los 7 s la web no se ha pintado (un error al arrancar, un archivo que no llega), cambia el «Cargando…» de la
// portada por un aviso con el error y el enlace a /reparar. Así nunca se queda una pantalla vacía sin explicación.
(function(){
  "use strict";
  var seen = [];
  function keep(msg){
    msg = String(msg || "Error").slice(0, 300);
    seen.push(msg);
    try{
      var all = JSON.parse(localStorage.getItem("mr.errs") || "[]");
      if(!Array.isArray(all)) all = [];
      all.push({t: Date.now(), m: msg});
      localStorage.setItem("mr.errs", JSON.stringify(all.slice(-8)));
    }catch(e){}
  }
  window.__mrErr = keep;
  var short = function(u){ return String(u || "").replace(location.origin, ""); };
  window.addEventListener("error", function(e){
    var el = e.target;
    if(el && el !== window && (el.src || el.href)) keep("No ha cargado " + short(el.src || el.href));
    else keep((e.message || "Error") + (e.filename ? " · " + short(e.filename) + ":" + e.lineno : ""));
  }, true);
  window.addEventListener("unhandledrejection", function(e){
    var r = e.reason; keep("Promesa: " + ((r && r.message) || r));
  });
  setTimeout(function(){
    if(document.body && document.body.getAttribute("data-view")) return;   // la web ya se ha pintado
    var v = document.getElementById("view"); if(!v) return;
    var esc = function(s){ return String(s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]; }); };
    v.innerHTML = '<div class="boot"><p class="boot-msg">La web no ha terminado de cargar</p>' +
      '<p class="boot-sub">¿Hay fútbol? Durante los partidos, algunas operadoras bloquean webs como esta. Prueba con wifi o con la app 1.1.1.1 (WARP).</p>' +
      '<a class="boot-btn" href="/">Volver a intentarlo</a><a class="boot-link" href="/reparar">Ver qué pasa en este móvil</a>' +
      (seen.length ? '<p class="boot-err">Detalle para avisar: ' + esc(seen.slice(-3).join(" | ")) + '</p>' : "") + '</div>';
  }, 7000);
})();
