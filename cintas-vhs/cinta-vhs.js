/* MovieRetos · Cinta VHS · modelo C
   Uso:
     CintaVHS.html({id:'az001', titulo:'Moulin Rouge', anio:2001, director:'Baz Luhrmann', numero:'001',
                    paleta:['000000','200c0c','cd1914','811310','e1b892']})   → devuelve el HTML de la cinta
     // o carga paletas.json una vez y pasa solo el id:
     CintaVHS.usar(await (await fetch('paletas.json')).json());
     el.innerHTML = CintaVHS.html({id:'az001', titulo:'Moulin Rouge', anio:2001, director:'Baz Luhrmann'});
   paleta = [oscuro, base, acento, acento2, claro] en hex sin #.  Hace falta cinta-vhs.css. */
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

  /* fondo generado solo con la paleta (sin imagen del cartel) */
  function fondo(p, id) {
    var c = p.map(h2r), d = c[0], b = c[1];
    if (lum(b) > 0.34) b = toLum(mix(d, c[2], 0.4), 0.16);     // fondos claros → tono oscuro del cartel
    b = clampLum(b, 0.02, 0.3);
    var ga = clampLum(boost(c[2], 1.3), 0.15, 0.62);
    var g2 = clampLum(boost(c[3], 1.3), 0.1, 0.55);
    if (dist(ga, g2) < 45) g2 = mix(g2, c[4], 0.5);
    var gl = clampLum(c[4], 0.3, 0.8);
    var r = rng(hash(id || p.join(''))), x1 = 12 + r() * 76, y1 = 6 + r() * 46, x2 = 12 + r() * 76, y2 = 40 + r() * 52;
    var g = function (col, a, x, y, rad, shape) { return 'radial-gradient(' + shape + ' at ' + x.toFixed(1) + '% ' + y.toFixed(1) + '%,' + rgba(col, a) + ' 0,' + rgba(col, 0) + ' ' + rad + '%)'; };
    return [g(ga, 0.95, x1, y1, 56, 'circle'), g(g2, 0.9, x2, y2, 62, 'circle'), g(gl, 0.42, 50, 28, 44, 'ellipse'),
            'linear-gradient(180deg,' + rgb(b) + ',' + rgb(toLum(d, Math.min(0.05, lum(b) * 0.6))) + ')'].join(',');
  }

  /* tamaño del título: el mayor que quepa en la zona (262 x 180 unidades de diseño) */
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

  function html(f) {
    var p = f.paleta || (PALETAS[f.id] && PALETAS[f.id].p);
    if (!p) throw new Error('CintaVHS: falta la paleta de ' + f.id);
    var S = rayas(p), titulo = String(f.titulo || f.id).toUpperCase(), s = ajusta(titulo);
    var num = f.numero || (String(f.id).match(/\d+/) || [''])[0];
    var bars = S.map(function (c, i) { return '<rect x="0" y="' + (262 + i * 24) + '" width="300" height="24.2" fill="#' + c + '"/>'; }).join('');
    var ficha = [f.anio, f.director].filter(Boolean).join(' · ');
    var dec = decada(f.anio);
    return '<div class="cvhs" role="img" aria-label="' + esc(f.titulo || f.id) + '" style="--anillo:#' + S[1] + '">' +
      '<div class="cvhs-top"><div class="cvhs-fondo" style="background:' + fondo(p, f.id) + '"></div><div class="cvhs-vel"></div></div>' +
      '<svg class="cvhs-art" viewBox="0 0 300 495" preserveAspectRatio="none" aria-hidden="true">' + bars +
      '<path d="M300,272 L214,336 Q202,348 214,360 L300,402 Z" fill="#17171a" stroke="#34343a" stroke-width="1.2"/></svg>' +
      '<div class="cvhs-marca">MOVIERETOS</div>' + (dec ? '<div class="cvhs-dec">' + dec + '</div>' : '') +
      (num ? '<div class="cvhs-num"><small>Nº</small>' + esc(num) + '</div>' : '') +
      '<div class="cvhs-tit" style="font-size:' + (s / 3).toFixed(2) + 'cqw">' + esc(titulo) + '</div>' +
      (ficha ? '<div class="cvhs-ficha">' + esc(ficha) + '</div>' : '') +
      '<div class="cvhs-pie"><b>VIDEO CASSETTE</b><i>VHS</i></div></div>';
  }

  root.CintaVHS = {
    html: html, rayas: rayas, fondo: fondo, ajusta: ajusta,
    usar: function (json) { PALETAS = (json && json.peliculas) || json || {}; },
    paleta: function (id) { return PALETAS[id] && PALETAS[id].p; }
  };
})(typeof window !== 'undefined' ? window : this);
