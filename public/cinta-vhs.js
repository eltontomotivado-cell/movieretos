/* movieRetos · Cinta VHS · modelo C (diseño de Diego): cartel desenfocado arriba, cinco rayas con los colores
   de la película, la cuña negra de la cinta y el título grande. No usa ninguna imagen de cartel: todo sale de
   5 colores por película (public/paletas.js, que se genera desde cintas-vhs/paletas.json con node tools/paletas.js).

   Uso:
     CintaVHS.usar(PALETAS_VHS);                       // una vez
     el.innerHTML = CintaVHS.html({id:'az001', titulo:'Moulin Rouge', anio:2001, director:'Baz Luhrmann',
                                   numero:'001', decada:'Años 2000', serie:'az', oscar:2, fs:14.2, rec:true});
     rec: lleva la estrella «Recomendada por el videoclub».
     desc: lleva la pegatina redonda «Descubrimiento del videoclub» (si también es recomendada, manda la estrella).
     CintaVHS.pintar(ctx, x, y, ancho, alto, {…lo mismo…});   // la misma cinta en un canvas (imagen de la campeona)
     CintaVHS.texturas()   // promesa: cuando han llegado las texturas del cartón (sin ellas, pintar() dibuja la cinta sin desgaste)
   Todas llevan el cartón de una funda de videoclub gastada (public/textura/, lo genera tools/carton.py).
   paleta = [oscuro, base, acento, acento2, claro] en hex sin #. fs = tamaño del título en cqw (si no, se estima).
   Hace falta cinta-vhs.css. */
(function (root) {
  'use strict';
  var W = [255, 255, 255], K = [0, 0, 0], PALETAS = {};
  var h2r = function (h) { h = String(h).replace('#', ''); return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]; };
  var cl = function (v) { return Math.max(0, Math.min(255, v)); };
  var r2h = function (c) { return c.map(function (v) { return Math.round(cl(v)).toString(16).padStart(2, '0'); }).join(''); };
  var lum = function (c) { return (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255; };
  var sat = function (c) { var mx = Math.max.apply(0, c), mn = Math.min.apply(0, c); return mx === 0 ? 0 : (mx - mn) / mx; };
  var dist = function (a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
  var mix = function (a, b, t) { return a.map(function (v, i) { return v * (1 - t) + b[i] * t; }); };
  var boost = function (c, k) { var g = (c[0] + c[1] + c[2]) / 3; return c.map(function (v) { return cl(g + (v - g) * k); }); };
  var toLum = function (c, t) { var l = lum(c); if (l < 0.004) return [t * 255, t * 255, t * 255]; var f = t / l; return c.map(function (v) { return cl(v * f); }); };
  var clampLum = function (c, lo, hi) { var l = lum(c); return l < lo ? toLum(c, lo) : (l > hi ? toLum(c, hi) : c); };
  var rgba = function (c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a + ')'; };
  var rgb = function (c) { return 'rgb(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ')'; };
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var TROFEO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M7 3h10v4.5a5 5 0 01-4 4.9V15h3.5v2h-9v-2H11v-2.6a5 5 0 01-4-4.9zM3.5 4.5H6v3a3.4 3.4 0 01-2.5-3.2zM18 4.5h2.5v-.2A3.4 3.4 0 0118 7.5zM8 18.5h8V21H8z"/></svg>';

  /* 5 rayas de claro a oscuro con los colores de la paleta */
  function rayas(p) {
    var cs = [p[2], p[3], p[1], p[4], p[0]].map(h2r), keep = [];
    cs.forEach(function (c) { var l = lum(c); if (l < 0.07 || l > 0.86) return; if (keep.every(function (k) { return dist(k, c) > 45; })) keep.push(c); });
    if (!keep.length) keep = [[205, 205, 205], [95, 95, 95]];
    if (keep.length === 1) keep = [mix(keep[0], W, 0.45), keep[0], mix(keep[0], K, 0.45)];
    keep = keep.map(function (c) { var s = sat(c); return s < 0.12 ? c : boost(c, s < 0.45 ? 1.3 : 1); }).sort(function (a, b) { return lum(b) - lum(a); });
    while (keep.length < 5) {
      var bi = 0, bd = -1;
      for (var i = 0; i < keep.length - 1; i++) { var d = dist(keep[i], keep[i + 1]); if (d > bd) { bd = d; bi = i; } }
      keep.splice(bi + 1, 0, mix(keep[bi], keep[bi + 1], 0.5));
    }
    return keep.slice(0, 5).map(r2h);
  }

  /* Las capas del fondo «cartel desenfocado», generado solo con la paleta (sin imagen del cartel).
     Las usan el CSS (fondo) y el canvas (pintar), para que las dos salgan iguales. */
  function capas(p, id) {
    var c = p.map(h2r), d = c[0], b = c[1];
    if (lum(b) > 0.34) b = toLum(mix(d, c[2], 0.4), 0.16);     // fondos claros → tono oscuro del cartel
    b = clampLum(b, 0.02, 0.3);
    var ga = clampLum(boost(c[2], 1.3), 0.15, 0.62);
    var g2 = clampLum(boost(c[3], 1.3), 0.1, 0.55);
    if (dist(ga, g2) < 45) g2 = mix(g2, c[4], 0.5);
    var gl = clampLum(c[4], 0.3, 0.8);
    var r = rng(hash(id || p.join('')));
    var x1 = 12 + r() * 76, y1 = 6 + r() * 46, x2 = 12 + r() * 76, y2 = 40 + r() * 52;
    return { base: b, fin: toLum(d, Math.min(0.05, lum(b) * 0.6)),
      manchas: [{ c: ga, a: 0.95, x: x1, y: y1, r: 56, elipse: false }, { c: g2, a: 0.9, x: x2, y: y2, r: 62, elipse: false }, { c: gl, a: 0.42, x: 50, y: 28, r: 44, elipse: true }] };
  }
  function fondo(p, id) {
    var k = capas(p, id);
    var g = function (m) { return 'radial-gradient(' + (m.elipse ? 'ellipse' : 'circle') + ' at ' + m.x.toFixed(1) + '% ' + m.y.toFixed(1) + '%,' + rgba(m.c, m.a) + ' 0,' + rgba(m.c, 0) + ' ' + m.r + '%)'; };
    return k.manchas.map(g).join(',') + ',linear-gradient(180deg,' + rgb(k.base) + ',' + rgb(k.fin) + ')';
  }
  /* Color de fondo de la cinta (hex), para las piezas de la web que van con los colores de la película (lomos, tira del duelo) */
  function base(p) { return r2h(capas(p, '').base); }

  /* Tamaño del título si no lo da quien llama: estimación por número de letras (262 × 178 unidades de diseño) */
  function ajusta(t) {
    var words = t.split(/\s+/), maxW = 262, maxH = 178, k = 0.62;
    for (var s = 44; s >= 15; s--) {
      var cw = s * k, line = 0, lines = 1, ok = true;
      for (var i = 0; i < words.length; i++) {
        var w = words[i].length * cw;
        if (w > maxW) { ok = false; break; }
        var add = (line ? cw : 0) + w;
        if (line + add > maxW) { lines++; line = w; } else { line += add; }
      }
      if (ok && lines * s * 0.94 <= maxH) return s;
    }
    return 15;
  }

  function decada(a) {
    a = +a; if (!a) return '';
    var d = Math.floor(a / 10) * 10;
    return 'Años ' + (d >= 2000 ? d : String(d).slice(2));
  }

  function paletaDe(f) {
    var p = f.paleta || (PALETAS[f.id] && PALETAS[f.id].p);
    if (!p) throw new Error('CintaVHS: falta la paleta de ' + f.id);
    return p;
  }

  function html(f) {
    var p = paletaDe(f), S = rayas(p), titulo = String(f.titulo || f.id).toUpperCase();
    var fs = f.fs ? +f.fs : ajusta(titulo) / 3;
    var num = f.numero != null ? f.numero : (String(f.id).match(/\d+/) || [''])[0];   // numero: '' → sin pegatina
    var bars = S.map(function (c, i) { return '<rect x="0" y="' + (262 + i * 24) + '" width="300" height="24.2" fill="#' + c + '"/>'; }).join('');
    var ficha = [f.anio, f.director].filter(Boolean).join(' · ');
    var dec = f.decada || decada(f.anio);
    return '<div class="cvhs' + (f.serie ? ' s-' + esc(f.serie) : '') + '" role="img" aria-label="' + esc(f.titulo || f.id) + (f.rec ? ', recomendada por el videoclub' : '') + (f.desc ? ', descubrimiento del videoclub' : '') + '" style="--anillo:#' + S[1] + '">' +
      '<div class="cvhs-top"><div class="cvhs-fondo" style="background:' + fondo(p, f.id) + '"></div><div class="cvhs-vel"></div></div>' +
      '<svg class="cvhs-art" viewBox="0 0 300 495" preserveAspectRatio="none" aria-hidden="true">' + bars +
      '<path d="M300,272 L214,336 Q202,348 214,360 L300,402 Z" fill="#17171a" stroke="#34343a" stroke-width="1.2"/></svg>' +
      '<div class="cvhs-marca" aria-hidden="true">MOVIERETOS</div>' + (dec ? '<div class="cvhs-dec" aria-hidden="true">' + esc(dec) + '</div>' : '') +
      (num ? '<div class="cvhs-num" aria-hidden="true"><small>Nº</small>' + esc(num) + '</div>' : '') +
      '<div class="cvhs-tit" style="font-size:' + fs.toFixed(2) + 'cqw">' + esc(titulo) + '</div>' +
      (ficha ? '<div class="cvhs-ficha">' + esc(ficha) + '</div>' : '') +
      '<div class="cvhs-pie" aria-hidden="true"><b>VIDEO CASSETTE</b>' + (f.oscar > 0 ? '<span class="cvhs-osc" title="' + f.oscar + ' Óscar">' + TROFEO + f.oscar + '</span>' : '') + '<i>VHS</i></div>' +
      carton(f.id) +
      (f.rec ? '<div class="cvhs-rec" aria-hidden="true"><i></i><span><b>Recomen-<br>dada</b><small>POR EL VIDEOCLUB</small></span></div>' : '') +
      (f.desc && !f.rec ? '<div class="cvhs-desc" aria-hidden="true"><i></i><span><b>Descubri-<br>miento</b><small>DEL VIDEOCLUB</small></span></div>' : '') + '</div>';
  }

  /* El cartón de la funda (tools/carton.py, public/textura/): el grano del papel, el desgaste y la luz. Cada cinta coge uno
     de los cuatro desgastes según su id y, a veces, volteado: así no hay dos iguales en una balda. */
  function usoDe(id) { var h = hash(String(id || '')); return { n: [0, 0, 1, 1, 1, 2, 2, 2, 3, 3][h % 10], fx: (h >>> 4) & 1, fy: ((h >>> 6) & 3) === 0 }; }
  function carton(id) {
    var u = usoDe(id);
    return '<i class="cvhs-grano" aria-hidden="true"></i><i class="cvhs-uso u' + u.n + (u.fx ? ' fx' : '') + (u.fy ? ' fy' : '') + '" aria-hidden="true"></i><i class="cvhs-luz" aria-hidden="true"></i>';
  }

  /* Estrella de oferta de los videoclubs (24 puntas), en % de su caja: la usan el CSS (clip-path) y el canvas */
  var ESTRELLA = [[50,0],[59,12],[74,5],[76,21],[92,21],[87,36],[100,46],[88,57],[95,72],[79,75],[77,91],[62,85],[50,98],[38,85],[23,91],[21,75],[5,72],[12,57],[0,46],[13,36],[8,21],[24,21],[26,5],[41,12]];

  /* La misma cinta en un canvas. x, y, w, h en píxeles; la cinta mide 300 × 495 unidades de diseño (1 cqw = w / 100).
     Las letras: las de la web (Big Shoulders Display, VT323, Courier Prime), que tienen que estar cargadas antes. */
  function pintar(ctx, x, y, w, h, f) {
    var p = paletaDe(f), S = rayas(p), k = capas(p, f.id), u = w / 300, cq = w / 100, topH = h * 262 / 495;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    ctx.fillStyle = '#dfe2e2'; ctx.fillRect(x, y, w, h);
    // Fondo desenfocado: degradado de base y las tres manchas de color (de abajo arriba, como en el CSS)
    var lg = ctx.createLinearGradient(0, y, 0, y + topH); lg.addColorStop(0, rgb(k.base)); lg.addColorStop(1, rgb(k.fin));
    ctx.fillStyle = lg; ctx.fillRect(x, y, w, topH);
    k.manchas.slice().reverse().forEach(function (m) {
      var cx = x + w * m.x / 100, cy = y + topH * m.y / 100;
      var corners = [[x, y], [x + w, y], [x, y + topH], [x + w, y + topH]];
      ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, topH); ctx.clip();
      var R, sy = 1;
      if (m.elipse) {  // «farthest-corner» con la proporción de «closest-side»
        var a0 = Math.min(cx - x, x + w - cx), b0 = Math.min(cy - y, y + topH - cy) || 1;
        var kk = Math.max.apply(0, corners.map(function (q) { return Math.hypot((q[0] - cx) / a0, (q[1] - cy) / b0); }));
        R = kk * a0; sy = b0 / a0;
      } else R = Math.max.apply(0, corners.map(function (q) { return Math.hypot(q[0] - cx, q[1] - cy); }));
      ctx.translate(cx, cy); ctx.scale(1, sy);
      var rg = ctx.createRadialGradient(0, 0, 0, 0, 0, R * m.r / 100);
      rg.addColorStop(0, rgba(m.c, m.a)); rg.addColorStop(1, rgba(m.c, 0));
      ctx.fillStyle = rg; ctx.fillRect(-R * 2, -R * 2 / sy, R * 4, R * 4 / sy);
      ctx.restore();
    });
    // Velo: rayas de vídeo y oscurecido hacia abajo
    ctx.fillStyle = 'rgba(0,0,0,.10)';
    for (var yy = y + topH - 0.33 * cq; yy > y - cq; yy -= cq) ctx.fillRect(x, yy, w, 0.33 * cq);
    var vg = ctx.createLinearGradient(0, y, 0, y + topH); vg.addColorStop(0, 'rgba(0,0,0,.20)'); vg.addColorStop(0.42, 'rgba(0,0,0,.28)'); vg.addColorStop(1, 'rgba(0,0,0,.76)');
    ctx.fillStyle = vg; ctx.fillRect(x, y, w, topH);
    // Rayas y cuña
    S.forEach(function (c, i) { ctx.fillStyle = '#' + c; ctx.fillRect(x, y + (262 + i * 24) * h / 495, w, 24.2 * h / 495); });
    ctx.save(); ctx.translate(x, y); ctx.scale(w / 300, h / 495);
    ctx.beginPath(); ctx.moveTo(300, 272); ctx.lineTo(214, 336); ctx.quadraticCurveTo(202, 348, 214, 360); ctx.lineTo(300, 402); ctx.closePath();
    ctx.fillStyle = '#17171a'; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#34343a'; ctx.stroke(); ctx.restore();
    // Rótulos de arriba
    ctx.textBaseline = 'top'; ctx.textAlign = 'left'; ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = cq;
    ctx.font = '400 ' + (4.6 * cq) + 'px "VT323", monospace'; ctx.fillText('MOVIERETOS', x + 5 * cq, y + 5 * cq);
    var dec = f.decada || decada(f.anio);
    if (dec) { ctx.globalAlpha = 0.85; ctx.font = '400 ' + (4.2 * cq) + 'px "VT323", monospace'; ctx.fillText(dec.toUpperCase(), x + 5 * cq, y + 10.2 * cq); ctx.globalAlpha = 1; }
    ctx.shadowBlur = 0;
    // Pegatina Nº (anillo del color de la colección si se da)
    var num = f.numero != null ? f.numero : (String(f.id).match(/\d+/) || [''])[0];   // numero: '' → sin pegatina
    if (num) {
      var rr = 6.665 * cq, nx = x + w - 4.67 * cq - rr, ny = y + 4 * cq + rr;
      ctx.beginPath(); ctx.arc(nx, ny, rr, 0, Math.PI * 2); ctx.fillStyle = f.anillo || ('#' + S[1]); ctx.fill();
      ctx.beginPath(); ctx.arc(nx, ny, rr - cq, 0, Math.PI * 2); ctx.fillStyle = '#f4f4f4'; ctx.fill();
      ctx.fillStyle = '#101010'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = '400 ' + (2.8 * cq) + 'px "VT323", monospace'; ctx.fillText('Nº', nx, ny - 0.8 * cq);
      ctx.font = '900 ' + (5.2 * cq) + 'px "Big Shoulders Display", Impact, sans-serif'; ctx.fillText(num, nx, ny + 3.6 * cq);
    }
    // Título, apoyado encima de las rayas
    var titulo = String(f.titulo || f.id).toUpperCase(), fsp = (f.fs ? +f.fs : ajusta(titulo) / 3) * cq, maxW = w - 9 * cq;
    ctx.font = '900 ' + fsp + 'px "Big Shoulders Display", Impact, sans-serif';
    var words = titulo.split(/\s+/), lines = [], cur = '';
    words.forEach(function (wd) { var t = cur ? cur + ' ' + wd : wd; if (cur && ctx.measureText(t).width > maxW) { lines.push(cur); cur = wd; } else cur = t; });
    if (cur) lines.push(cur);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#fff';
    ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 4 * cq; ctx.shadowOffsetY = 0.67 * cq;
    var lh = fsp * 0.9, by = y + h - 86.33 * cq - fsp * 0.18;
    for (var i = lines.length - 1; i >= 0; i--) { ctx.fillText(lines[i], x + 5 * cq, by); by -= lh; }
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
    // Ficha: año · dirección
    var ficha = [f.anio, f.director].filter(Boolean).join(' · ');
    if (ficha) {
      ctx.font = '700 ' + (3.6 * cq) + 'px "Courier Prime", monospace'; ctx.fillStyle = 'rgba(255,255,255,.86)'; ctx.textBaseline = 'top';
      while (ficha.length > 4 && ctx.measureText(ficha).width > w - 10.3 * cq) ficha = ficha.slice(0, -2) + '…';
      ctx.fillText(ficha, x + 5.33 * cq, y + 80 * cq);
    }
    // Pie: VIDEO CASSETTE, Óscar y VHS
    var pb = y + h - 5 * cq;
    ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#1b1b1f';
    ctx.font = '900 ' + (6 * cq) + 'px "Big Shoulders Display", Impact, sans-serif'; ctx.fillText('VIDEO CASSETTE', x + 5 * cq, pb - 0.4 * cq);
    ctx.font = '900 ' + (6.4 * cq) + 'px "Big Shoulders Display", Impact, sans-serif';
    var vw = ctx.measureText('VHS').width + 4 * cq, vx = x + w - 5 * cq - vw;
    ctx.lineWidth = 0.73 * cq; ctx.strokeStyle = '#1b1b1f'; ctx.strokeRect(vx, pb - 7.4 * cq, vw, 7.4 * cq); ctx.fillText('VHS', vx + 2 * cq, pb - 1.2 * cq);
    if (f.oscar > 0) {
      ctx.font = '900 ' + (5 * cq) + 'px "Big Shoulders Display", Impact, sans-serif';
      var t = f.oscar + ' ÓSCAR', ow = ctx.measureText(t).width + 4 * cq, ox = vx - 2.5 * cq - ow, oh = 7 * cq;
      ctx.beginPath(); var rad = oh / 2;
      ctx.moveTo(ox + rad, pb - oh); ctx.arcTo(ox + ow, pb - oh, ox + ow, pb, rad); ctx.arcTo(ox + ow, pb, ox, pb, rad); ctx.arcTo(ox, pb, ox, pb - oh, rad); ctx.arcTo(ox, pb - oh, ox + ow, pb - oh, rad); ctx.closePath();
      ctx.fillStyle = '#f4b41a'; ctx.fill(); ctx.fillStyle = '#2a1a00'; ctx.fillText(t, ox + 2 * cq, pb - 1.6 * cq);
    }
    // El cartón (grano, desgaste y luz), por encima del dibujo y por debajo de las pegatinas, como en la cinta de la web
    cartonCanvas(ctx, x, y, w, h, f.id);
    // Estrella «Recomendada por el videoclub»
    if (f.rec) {
      var sz = 32 * cq, sx = x + 1.5 * cq + sz / 2, sy = y + 14.5 * cq + sz / 2;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(-14 * Math.PI / 180);
      ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 2 * cq; ctx.shadowOffsetY = 1.3 * cq;
      ctx.beginPath(); ESTRELLA.forEach(function (q, i) { var px = (q[0] / 100 - 0.5) * sz, py = (q[1] / 100 - 0.5) * sz; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); }); ctx.closePath();
      ctx.fillStyle = '#f4b41a'; ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#2a1a00'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = '900 ' + (5.6 * cq) + 'px "Big Shoulders Display", Impact, sans-serif';
      ctx.fillText('RECOMEN-', 0, -2.2 * cq); ctx.fillText('DADA', 0, 3 * cq);
      ctx.font = '400 ' + (3.8 * cq) + 'px "VT323", monospace'; ctx.fillText('POR EL VIDEOCLUB', 0, 7.6 * cq);
      ctx.restore();
    }
    // Pegatina redonda «Descubrimiento del videoclub» (en el sitio de la estrella; si hay estrella, no sale)
    if (f.desc && !f.rec) {
      var dz = 31 * cq, dx = x + 2 * cq + dz / 2, dy = y + 15 * cq + dz / 2;
      ctx.save(); ctx.translate(dx, dy); ctx.rotate(-12 * Math.PI / 180);
      ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 2 * cq; ctx.shadowOffsetY = 1.3 * cq;
      ctx.beginPath(); ctx.arc(0, 0, dz / 2, 0, Math.PI * 2); ctx.fillStyle = '#c3e04a'; ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.beginPath(); ctx.arc(0, 0, dz / 2 - 1.25 * cq, 0, Math.PI * 2); ctx.lineWidth = 0.5 * cq; ctx.strokeStyle = '#1c2600'; ctx.stroke();
      ctx.fillStyle = '#1c2600'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = '900 ' + (5.4 * cq) + 'px "Big Shoulders Display", Impact, sans-serif';
      ctx.fillText('DESCUBRI-', 0, -2.2 * cq); ctx.fillText('MIENTO', 0, 2.8 * cq);
      ctx.font = '400 ' + (3.8 * cq) + 'px "VT323", monospace'; ctx.fillText('DEL VIDEOCLUB', 0, 7.4 * cq);
      ctx.restore();
    }
    ctx.restore();
  }

  /* Las texturas para el canvas, desde la carpeta de este archivo (en la web, /textura/) */
  var BASE = (function () { try { var c = document.currentScript; return c && c.src ? c.src.replace(/[^/]*$/, '') : '/'; } catch (e) { return '/'; } })();
  var TEX = null;
  function texturas() {
    if (!TEX) {
      TEX = { grano: new Image(), uso: [0, 1, 2, 3].map(function () { return new Image(); }) };
      var todas = [TEX.grano].concat(TEX.uso);
      TEX.listo = Promise.all(todas.map(function (im, i) {
        return new Promise(function (ok) { im.onload = im.onerror = ok; im.src = BASE + 'textura/' + (i ? 'uso-' + (i - 1) : 'grano') + '.webp'; });
      }));
    }
    return TEX.listo;
  }
  var lista = function (im) { return im && im.complete && im.naturalWidth > 0; };
  function cartonCanvas(ctx, x, y, w, h, id) {
    if (!TEX) { texturas(); return; }
    var u = usoDe(id), cq = w / 100;
    ctx.save();
    ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
    if (lista(TEX.grano)) {
      var t = 48 * cq, c = document.createElement('canvas'); c.width = c.height = Math.max(8, Math.round(t));
      c.getContext('2d').drawImage(TEX.grano, 0, 0, c.width, c.height);
      ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 0.7;
      ctx.translate(x, y); ctx.fillStyle = ctx.createPattern(c, 'repeat'); ctx.fillRect(0, 0, w, h); ctx.translate(-x, -y);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    var im = TEX.uso[u.n];
    if (lista(im)) {
      ctx.save(); ctx.translate(x + (u.fx ? w : 0), y + (u.fy ? h : 0)); ctx.scale(u.fx ? -1 : 1, u.fy ? -1 : 1);
      ctx.drawImage(im, 0, 0, w, h); ctx.restore();
    }
    // La luz: el borde de arriba y el de la izquierda, más claros; el de la derecha y el de abajo, más oscuros
    var g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, 'rgba(255,255,255,.14)'); g.addColorStop(0.06, 'rgba(255,255,255,0)'); g.addColorStop(0.24, 'rgba(255,255,255,0)');
    g.addColorStop(0.31, 'rgba(255,255,255,.07)'); g.addColorStop(0.40, 'rgba(255,255,255,0)'); g.addColorStop(0.84, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.22)');
    ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
    var v = ctx.createLinearGradient(0, y, 0, y + h);
    v.addColorStop(0, 'rgba(255,255,255,.10)'); v.addColorStop(0.08, 'rgba(255,255,255,0)'); v.addColorStop(0.9, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.2)');
    ctx.fillStyle = v; ctx.fillRect(x, y, w, h);
    ctx.restore();
  }

  root.CintaVHS = {
    html: html, pintar: pintar, texturas: texturas, carton: carton, rayas: rayas, fondo: fondo, capas: capas, base: base, ajusta: ajusta,
    usar: function (json) { PALETAS = (json && json.peliculas) || json || {}; },
    paleta: function (id) { return PALETAS[id] && PALETAS[id].p; }
  };
})(typeof window !== 'undefined' ? window : this);
