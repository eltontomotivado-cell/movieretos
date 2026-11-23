// movieRetos · página legal: muestra el código del móvil y borra los datos guardados.
(function(){
  "use strict";
  const code = document.getElementById("mi-codigo");
  const btn = document.getElementById("borrar-btn");
  const ok = document.getElementById("borrar-ok");
  const keys = () => { try{ return Object.keys(localStorage).filter(k => k.startsWith("mr.")); }catch(e){ return []; } };
  try{ const pid = JSON.parse(localStorage.getItem("mr.pid") || "null"); if(pid) code.textContent = pid; }catch(e){}
  if(!keys().length){ btn.disabled = true; btn.textContent = "No hay datos guardados en este móvil"; }
  // Audible y Kindle: la elección de ir con el enlace de movieRetos o sin él (mr.permiso), y volver a preguntarla
  const pEst = document.getElementById("permiso-estado"), pBtn = document.getElementById("permiso-btn");
  if(pEst && pBtn){
    let p = null;
    try{ p = JSON.parse(localStorage.getItem("mr.permiso") || "null"); }catch(e){}
    if(p && typeof p.a === "boolean"){
      pEst.textContent = p.a ? "Elegiste ir a Amazon con el enlace de movieRetos." : "Elegiste ir a Amazon sin el enlace de movieRetos.";
      pBtn.hidden = false;
      pBtn.addEventListener("click", () => {
        try{ localStorage.removeItem("mr.permiso"); }catch(e){}
        pEst.textContent = "Hecho: te lo preguntaremos otra vez la próxima vez que toques un enlace de Audible o Kindle.";
        pBtn.hidden = true;
      }, { once: true });
    }
  }
  let armed = false, t = null;
  btn.addEventListener("click", async () => {
    if(!armed){
      armed = true; btn.classList.add("armed"); btn.textContent = "Pulsa otra vez para borrarlo todo";
      t = setTimeout(() => { armed = false; btn.classList.remove("armed"); btn.textContent = "Borrar los datos de este móvil"; }, 4000);
      return;
    }
    clearTimeout(t);
    try{ keys().forEach(k => localStorage.removeItem(k)); }catch(e){}
    try{ if(window.caches){ const names = await caches.keys(); await Promise.all(names.filter(n => n.startsWith("movieretos")).map(n => caches.delete(n))); } }catch(e){}
    try{ if(navigator.serviceWorker){ const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r => r.unregister())); } }catch(e){}
    code.textContent = "no hay ninguno";
    btn.disabled = true; btn.classList.remove("armed"); btn.textContent = "Datos borrados";
    ok.textContent = "Listo: este móvil ya no guarda nada de movieRetos.";
  });
})();
