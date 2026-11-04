// movieRetos · página legal: muestra el código del móvil y borra los datos guardados.
(function(){
  "use strict";
  const code = document.getElementById("mi-codigo");
  const btn = document.getElementById("borrar-btn");
  const ok = document.getElementById("borrar-ok");
  const keys = () => { try{ return Object.keys(localStorage).filter(k => k.startsWith("mr.")); }catch(e){ return []; } };
  try{ const pid = JSON.parse(localStorage.getItem("mr.pid") || "null"); if(pid) code.textContent = pid; }catch(e){}
  if(!keys().length){ btn.disabled = true; btn.textContent = "No hay datos guardados en este móvil"; }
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
