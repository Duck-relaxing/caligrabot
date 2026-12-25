/* Caligrabot · turns an SVG file into pen strokes: only outlines, no fills. Labels are kept as text,
   so they can be written with the user's letters. Nothing from the file is ever put on the page:
   only numbers, colours and plain text are read from it. */
'use strict';
(function () {
  const AS = window.AS, LADO = 2000, MAXP = 40000, MAXN = 30; // units of the longest side, points per drawing, drawings kept
  const llano = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');

  /* ---------- transforms: [a b c d e f] ---------- */
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  const ap = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const escala = (m) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 0;
  const NUM = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi, nums = (s) => (String(s || '').match(NUM) || []).map(Number);
  const transforma = (s) => {
    let m = [1, 0, 0, 1, 0, 0];
    for (const [, f, a] of String(s || '').matchAll(/(\w+)\s*\(([^)]*)\)/g)) {
      const v = nums(a), r = ((v[0] || 0) * Math.PI) / 180;
      if (f === 'matrix' && v.length > 5) m = mul(m, v.slice(0, 6));
      else if (f === 'translate') m = mul(m, [1, 0, 0, 1, v[0] || 0, v[1] || 0]);
      else if (f === 'scale') m = mul(m, [v[0] ?? 1, 0, 0, v[1] ?? v[0] ?? 1, 0, 0]);
      else if (f === 'rotate') { const q = [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]; m = v.length > 2 ? mul(mul(mul(m, [1, 0, 0, 1, v[1], v[2]]), q), [1, 0, 0, 1, -v[1], -v[2]]) : mul(m, q); }
      else if (f === 'skewX') m = mul(m, [1, 0, Math.tan(r), 1, 0, 0]);
      else if (f === 'skewY') m = mul(m, [1, Math.tan(r), 0, 1, 0, 0]);
    }
    return m;
  };

  /* ---------- «d» of a path → lists of points. paso = longest step, in the units of the path ---------- */
  const trazar = (AS.trazarPath = (d, paso) => {
    const T = String(d || '').match(/[a-zA-Z]|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) || [], out = [];
    let i = 0, x = 0, y = 0, x0 = 0, y0 = 0, cx = 0, cy = 0, ant = '', c = '', L = null;
    const pasos = (l) => Math.max(3, Math.min(80, Math.ceil(l / paso))), es = () => i < T.length && !/^[a-z]$/i.test(T[i]), n = () => (es() ? +T[i++] : NaN);
    // the flags of an arc may come glued to the next number: «a1 1 0 01.5.5»
    const bandera = () => { const t = T[i]; if (t === undefined || !/^[01]/.test(t)) return n(); if (t.length === 1) i++; else T[i] = t.slice(1); return +t[0]; };
    const va = (a, b) => { if (!L) { L = [[x, y]]; out.push(L); } L.push([a, b]); x = a; y = b; };
    const cubica = (a, b, e, f, g, h) => { const X = x, Y = y, k = pasos(Math.hypot(a - X, b - Y) + Math.hypot(e - a, f - b) + Math.hypot(g - e, h - f)); for (let q = 1; q <= k; q++) { const t = q / k, u = 1 - t; va(u * u * u * X + 3 * u * u * t * a + 3 * u * t * t * e + t * t * t * g, u * u * u * Y + 3 * u * u * t * b + 3 * u * t * t * f + t * t * t * h); } cx = e; cy = f; };
    const cuadra = (a, b, g, h) => { const X = x, Y = y, k = pasos(Math.hypot(a - X, b - Y) + Math.hypot(g - a, h - b)); for (let q = 1; q <= k; q++) { const t = q / k, u = 1 - t; va(u * u * X + 2 * u * t * a + t * t * g, u * u * Y + 2 * u * t * b + t * t * h); } cx = a; cy = b; };
    const arco = (rx, ry, rot, gr, sw, X, Y) => {
      rx = Math.abs(rx); ry = Math.abs(ry);
      if (!rx || !ry || (X === x && Y === y)) return va(X, Y);
      const f = (rot * Math.PI) / 180, C = Math.cos(f), S = Math.sin(f), dx = (x - X) / 2, dy = (y - Y) / 2, p = C * dx + S * dy, q = -S * dx + C * dy, la = (p * p) / (rx * rx) + (q * q) / (ry * ry);
      if (la > 1) { rx *= Math.sqrt(la); ry *= Math.sqrt(la); }
      const z = Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * q * q - ry * ry * p * p) / (rx * rx * q * q + ry * ry * p * p))) * (gr === sw ? -1 : 1), u = (z * rx * q) / ry, v = (-z * ry * p) / rx;
      const ox = C * u - S * v + (x + X) / 2, oy = S * u + C * v + (y + Y) / 2, a0 = Math.atan2((q - v) / ry, (p - u) / rx);
      let da = Math.atan2((-q - v) / ry, (-p - u) / rx) - a0;
      if (sw && da < 0) da += 2 * Math.PI; else if (!sw && da > 0) da -= 2 * Math.PI;
      const k = pasos(Math.abs(da) * Math.max(rx, ry));
      for (let j = 1; j <= k; j++) { const a = a0 + (da * j) / k; j === k ? va(X, Y) : va(ox + C * rx * Math.cos(a) - S * ry * Math.sin(a), oy + S * rx * Math.cos(a) + C * ry * Math.sin(a)); }
    };
    while (i < T.length) {
      if (!es()) c = T[i++]; else if (!c || /z/i.test(c)) { i++; continue; } else if (c === 'M') c = 'L'; else if (c === 'm') c = 'l';
      const r = c === c.toLowerCase(), C = c.toUpperCase(), X = r ? x : 0, Y = r ? y : 0;
      if (C === 'Z') { if (L) { L.push([x0, y0]); L.cerrado = true; } x = x0; y = y0; L = null; ant = C; continue; }
      const v = [], quiere = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7 }[C];
      if (!quiere) { while (es()) i++; continue; }
      for (let k = 0; k < quiere; k++) v.push(C === 'A' && (k === 3 || k === 4) ? bandera() : n());
      if (v.some((q) => !Number.isFinite(q))) break; // broken from here on: what was read is kept, as browsers do
      if (C === 'M') { x = x0 = X + v[0]; y = y0 = Y + v[1]; L = null; }
      else if (C === 'L') va(X + v[0], Y + v[1]);
      else if (C === 'H') va(X + v[0], y);
      else if (C === 'V') va(x, Y + v[0]);
      else if (C === 'C') cubica(X + v[0], Y + v[1], X + v[2], Y + v[3], X + v[4], Y + v[5]);
      else if (C === 'S') cubica('CS'.includes(ant) && ant ? 2 * x - cx : x, 'CS'.includes(ant) && ant ? 2 * y - cy : y, X + v[0], Y + v[1], X + v[2], Y + v[3]);
      else if (C === 'Q') cuadra(X + v[0], Y + v[1], X + v[2], Y + v[3]);
      else if (C === 'T') cuadra('QT'.includes(ant) && ant ? 2 * x - cx : x, 'QT'.includes(ant) && ant ? 2 * y - cy : y, X + v[0], Y + v[1]);
      else arco(v[0], v[1], v[2], v[3], v[4], X + v[5], Y + v[6]);
      ant = C;
    }
    return out;
  });

  /* fewer points without it showing (Ramer-Douglas-Peucker, without recursion) */
  const simplifica = (p, tol) => {
    if (p.length < 3) return p;
    const si = new Uint8Array(p.length), pila = [[0, p.length - 1]];
    si[0] = si[p.length - 1] = 1;
    while (pila.length) {
      const [a, b] = pila.pop(), [ax, ay] = p[a], dx = p[b][0] - ax, dy = p[b][1] - ay, l = Math.hypot(dx, dy);
      let m = 0, k = 0;
      for (let i = a + 1; i < b; i++) { const q = l ? Math.abs((p[i][0] - ax) * dy - (p[i][1] - ay) * dx) / l : Math.hypot(p[i][0] - ax, p[i][1] - ay); if (q > m) { m = q; k = i; } }
      if (m > tol) { si[k] = 1; pila.push([a, k], [k, b]); }
    }
    return p.filter((_, i) => si[i]);
  };
  const caja = (P) => { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of P) for (const [x, y] of p) { if (x < a) a = x; if (x > c) c = x; if (y < b) b = y; if (y > d) d = y; } return [a, b, c, d]; };
  /* is it inside the shape, and not right on its edge? */
  const dentroDe = (P, x, y, par, borde) => {
    let w = 0;
    for (const p of P) for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
      const [ax, ay] = p[j], [bx, by] = p[i], dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
      if ((ax + dx * t - x) ** 2 + (ay + dy * t - y) ** 2 < borde * borde) return false;
      if (ay > y !== by > y && x < ax + (dx * (y - ay)) / dy) w += by > ay ? 1 : -1;
    }
    return par ? w % 2 !== 0 : w !== 0;
  };

  /* ---------- styles ---------- */
  const HEREDA = ['fill', 'stroke', 'fill-opacity', 'stroke-opacity', 'fill-rule', 'stroke-dasharray', 'visibility', 'font-size', 'text-anchor', 'dominant-baseline', 'color', 'marker-start', 'marker-mid', 'marker-end'], PROPIAS = ['display', 'opacity', 'alignment-baseline', 'marker'];
  const leerReglas = (doc) => {
    const R = [];
    for (const s of doc.getElementsByTagName('style')) for (const [, sel, cuerpo] of s.textContent.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const d = declara(cuerpo);
      if (!Object.keys(d).length) continue;
      for (const q of sel.split(',')) { const t = q.trim(); if (!t || t[0] === '@') continue; R.push({ t, d, e: (t.match(/#/g) || []).length * 100 + (t.match(/[.[:]/g) || []).length * 10 + (t.match(/(^|[\s>+~])[a-z]/gi) || []).length, i: R.length }); }
    }
    return R.sort((a, b) => a.e - b.e || a.i - b.i).slice(0, 3000);
  };
  const declara = (s) => { const o = {}; for (const q of String(s || '').split(';')) { const i = q.indexOf(':'), k = q.slice(0, i).trim().toLowerCase(); if (i > 0 && (HEREDA.includes(k) || PROPIAS.includes(k) || k === 'transform')) o[k] = q.slice(i + 1).replace(/!important/i, '').trim(); } return o; };
  let _x = null;
  const color = (c, propio) => {
    c = String(c || '').trim();
    if (!c || c === 'none' || c === 'transparent') return null;
    if (/^currentcolor$/i.test(c)) c = propio && !/^currentcolor$/i.test(propio) ? propio : '#000';
    if (/^(url|var|context)/i.test(c)) return '#777777';
    _x ||= AS.canvas(1, 1).getContext('2d');
    _x.fillStyle = '#000'; _x.fillStyle = c;
    const v = _x.fillStyle, m = /^rgba\((\d+), (\d+), (\d+), ([\d.]+)\)/.exec(v);
    if (m) return +m[4] < 0.05 ? null : '#' + [1, 2, 3].map((i) => (+m[i]).toString(16).padStart(2, '0')).join('');
    return /^#[0-9a-f]{6}$/i.test(v) ? v : '#000000';
  };
  const luz = (c) => (0.3 * parseInt(c.slice(1, 3), 16) + 0.59 * parseInt(c.slice(3, 5), 16) + 0.11 * parseInt(c.slice(5, 7), 16)) / 255;
  const medida = (v, em, ref) => { const m = /^\s*([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)\s*([a-z%]*)/i.exec(v ?? ''); if (!m) return 0; const n = +m[1], u = m[2].toLowerCase(); return u === '%' ? (n / 100) * ref : u === 'em' || u === 'rem' ? n * em : u === 'ex' ? n * em * 0.5 : n * ({ pt: 4 / 3, mm: 96 / 25.4, cm: 96 / 2.54, in: 96, pc: 16 }[u] || 1); };

  /* text of the file → { w, h, tr: [{ c, p }], tx: [{ x, y, s, t, al, r, c }], avisos } */
  AS.leerSVG = (texto) => {
    if (texto.length > 12e6) throw new Error(_t('Ese SVG es demasiado grande.'));
    let doc = new DOMParser().parseFromString(texto.replace(/<!DOCTYPE[\s\S]*?(\[[\s\S]*?\]\s*)?>/i, ''), 'image/svg+xml'), raiz = doc.documentElement;
    if (doc.getElementsByTagName('parsererror').length || raiz?.localName !== 'svg') {
      // copied from a web page, it may not be strict XML
      doc = new DOMParser().parseFromString(texto, 'text/html'); raiz = doc.querySelector('svg');
      if (!raiz) throw new Error(_t('Eso no es un SVG.'));
    }
    const reglas = leerReglas(raiz), avisos = new Set(), F = [], X = [], ids = new Map();
    for (const e of raiz.querySelectorAll('[id]')) if (!ids.has(e.id)) ids.set(e.id, e);
    const ref = (e) => ids.get(String(e.getAttribute('href') || e.getAttribute('xlink:href') || e.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '').replace(/^#/, ''));
    const vb = nums(raiz.getAttribute('viewBox')), W0 = vb.length === 4 && vb[2] > 0 ? vb[2] : medida(raiz.getAttribute('width'), 16, 0) || 0, H0 = vb.length === 4 && vb[3] > 0 ? vb[3] : medida(raiz.getAttribute('height'), 16, 0) || 0, zona = W0 && H0 ? [vb.length === 4 ? vb[0] : 0, vb.length === 4 ? vb[1] : 0, W0, H0] : null;
    const paso0 = Math.max(W0, H0, 1) / 160;
    let nodos = 0;

    const estilo = (e, P) => {
      const s = { opacity: '1', display: '', 'alignment-baseline': '' };
      for (const k of HEREDA) s[k] = P[k];
      const pon = (o) => { for (const k in o) { if (o[k] === 'inherit') s[k] = P[k]; else if (k === 'marker') s['marker-start'] = s['marker-mid'] = s['marker-end'] = o[k]; else s[k] = o[k]; } };
      for (const k of HEREDA.concat(PROPIAS)) { const v = e.getAttribute(k); if (v !== null && k !== 'marker') pon({ [k]: v.trim() }); }
      for (const r of reglas) { let ok = false; try { ok = e.matches(r.t); } catch {} if (ok) pon(r.d); }
      pon(declara(e.getAttribute('style')));
      s.tam = s['font-size'] === P['font-size'] ? P.tam : medida(s['font-size'], P.tam, P.tam) || P.tam;
      s.op = P.op * (Number.isFinite(parseFloat(s.opacity)) ? parseFloat(s.opacity) : 1);
      return s;
    };

    /* one shape: its strokes and, if it is filled, what it covers */
    const figura = (P, m, s, abierta) => {
      const Q = P.filter((p) => p.length > 1).map((p) => { const q = p.map(([x, y]) => ap(m, x, y)); q.cerrado = p.cerrado; return q; }).filter((q) => q.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y)));
      if (!Q.length || s.visibility === 'hidden' || s.visibility === 'collapse') return;
      const op = (k) => { const v = parseFloat(s[k]); return s.op * (Number.isFinite(v) ? v * (/%/.test(s[k]) ? 0.01 : 1) : 1); };
      let tr = op('stroke-opacity') > 0.04 ? color(s.stroke, s.color) : null, re = abierta || op('fill-opacity') < 0.04 ? null : color(s.fill, s.color);
      const tapa = re && op('fill-opacity') > 0.8;
      if (tr && luz(tr) > 0.94) tr = null; // white ink on white paper
      if (!tr && re) {
        // only filled: its outline is drawn, unless it is white or the background of the whole picture
        const [a, b, c, d] = caja(Q), z = zona && c - a > zona[2] * 0.97 && d - b > zona[3] * 0.97 && Q.length === 1 && Q[0].length < 12;
        if (z) return;
        if (luz(re) <= 0.94) { tr = re; for (const q of Q) if (!q.cerrado) q.push([...q[0]]); }
      }
      if (!tr && !tapa) return;
      F.push({ Q, c: tr, tapa, par: s['fill-rule'] === 'evenodd', dash: tr && s['stroke-dasharray'] && s['stroke-dasharray'] !== 'none' ? nums(s['stroke-dasharray']).map((v) => v * escala(m)) : null });
      if (tr) for (const [k, fin] of [['marker-end', true], ['marker-start', false]]) {
        if (!/url/.test(s[k] || '')) continue;
        // arrowheads: always the same simple one
        const q = fin ? Q[Q.length - 1] : [...Q[0]].reverse(), b = q[q.length - 1], L = Math.max(W0, H0) || 1000, t = Math.max(L / 110, Math.min(L / 28, escala(m) * 9));
        let i = q.length - 2; while (i > 0 && Math.hypot(b[0] - q[i][0], b[1] - q[i][1]) < t * 0.7) i--;
        const a = Math.atan2(b[1] - q[i][1], b[0] - q[i][0]), z = (g) => [b[0] - Math.cos(a + g) * t, b[1] - Math.sin(a + g) * t];
        F.push({ Q: [[z(0.45), b, z(-0.45)]], c: tr });
      }
    };
    const rotulo = (m, x, y, t, s, al, w) => {
      const c = color(s.fill, s.color);
      t = t.replace(/\s+/g, ' ').trim();
      if (!t || !c || s.op < 0.04 || s.visibility === 'hidden' || X.length > 3000) return;
      const [a, b] = ap(m, x, y), q = { x: a, y: b, s: s.tam * escala(m), t: t.slice(0, 300), al, r: Math.atan2(m[1], m[0]), c: luz(c) > 0.94 ? '#000000' : c };
      if (w) q.w = w * escala(m);
      if (q.s > 0 && Number.isFinite(a) && Number.isFinite(b)) X.push(q);
    };
    const baja = (s) => { const b = s['dominant-baseline'] + ' ' + s['alignment-baseline']; return /middle|central/.test(b) ? 0.34 : /hanging|text-before|top/.test(b) ? 0.78 : /text-after|bottom/.test(b) ? -0.2 : 0; };
    const AL = { middle: 'c', end: 'd' };
    const texto1 = (e, m, s) => {
      let x = 0, y = 0, run = null;
      const suelta = () => { if (run) rotulo(m, run.x, run.y + baja(run.s) * run.s.tam, run.t, run.s, AL[run.s['text-anchor']] || 'i'); run = null; };
      const baj = (n, s) => {
        const g = (k) => String(n.getAttribute(k) || '').trim().split(/[\s,]+/)[0], X = g('x'), Y = g('y'), dx = g('dx'), dy = g('dy');
        if (X || Y || dy || (dx && n.localName === 'text')) { suelta(); if (X) x = medida(X, s.tam, W0); if (Y) y = medida(Y, s.tam, H0); x += medida(dx, s.tam, W0); y += medida(dy, s.tam, H0); }
        for (const h of n.childNodes) {
          if (h.nodeType === 3 || h.nodeType === 4) { const t = h.data.replace(/\s+/g, ' '); if (!t.trim() && !run) continue; if (!run) run = { x, y, t: '', s }; run.t += t; }
          else if (h.nodeType === 1 && ['tspan', 'a', 'textPath'].includes(h.localName)) { const q = estilo(h, s); if (q.display !== 'none') baj(h, q); }
        }
      };
      baj(e, s); suelta();
    };
    const htmlTexto = (e) => { let t = ''; const b = (n) => { for (const h of n.childNodes) { if (h.nodeType === 3) t += h.data.replace(/\s+/g, ' '); else if (h.nodeType === 1 && !/^(style|script)$/i.test(h.localName)) { if (/^br$/i.test(h.localName)) t += '\n'; else { const bl = /^(div|p|li|h\d|tr)$/i.test(h.localName); if (bl && t.trim()) t += '\n'; b(h); if (bl) t += '\n'; } } } }; b(e); return t.split('\n').map((l) => l.trim()).filter(Boolean); };

    const FUERA = new Set(['defs', 'symbol', 'clippath', 'mask', 'pattern', 'marker', 'lineargradient', 'radialgradient', 'filter', 'style', 'script', 'title', 'desc', 'metadata', 'animate']);
    const visita = (e, m, P, prof) => {
      if (++nodos > 40000 || prof > 60) { avisos.add(_t('Es muy complejo: no he leído todo.')); return; }
      const tag = e.localName.toLowerCase();
      if (FUERA.has(tag) && prof) return;
      const s = estilo(e, P), g = (k, r = W0) => medida(e.getAttribute(k), s.tam, r);
      if (s.display === 'none' || s.op < 0.04) return;
      const M = mul(m, transforma(e.getAttribute('transform') || (/translate|matrix|rotate|scale/.test(s.transform || '') ? s.transform : '')));
      const k = paso0 / (escala(M) || 1);
      if (tag === 'g' || tag === 'a' || (tag === 'svg' && !prof)) { for (const h of e.children) visita(h, M, s, prof + 1); return; }
      if (tag === 'svg' || tag === 'symbol') { const v = nums(e.getAttribute('viewBox')); let q = mul(M, [1, 0, 0, 1, g('x'), g('y', H0)]); if (v.length === 4 && v[2] > 0 && v[3] > 0) { const w = P.usoW || g('width') || v[2], h = P.usoH || g('height', H0) || v[3], z = Math.min(w / v[2], h / v[3]); q = mul(q, [z, 0, 0, z, (w - v[2] * z) / 2 - v[0] * z, (h - v[3] * z) / 2 - v[1] * z]); } for (const h of e.children) visita(h, q, s, prof + 1); return; }
      if (tag === 'switch') { const h = [...e.children].find((q) => q.localName === 'text') || e.children[0]; if (h) visita(h, M, s, prof + 1); return; }
      if (tag === 'use') { const r = ref(e); if (!r || r.contains(e)) return; const q = mul(M, [1, 0, 0, 1, g('x'), g('y', H0)]), S = { ...s, usoW: g('width'), usoH: g('height', H0) }; if (r.localName.toLowerCase() === 'symbol') { const z = r.cloneNode(false), v = nums(z.getAttribute('viewBox')); let n = q; if (v.length === 4 && v[2] > 0 && v[3] > 0) { const w = S.usoW || medida(r.getAttribute('width'), 16, W0) || v[2], h = S.usoH || medida(r.getAttribute('height'), 16, H0) || v[3], f = Math.min(w / v[2], h / v[3]); n = mul(q, [f, 0, 0, f, (w - v[2] * f) / 2 - v[0] * f, (h - v[3] * f) / 2 - v[1] * f]); } const t = estilo(r, s); for (const h of r.children) visita(h, n, t, prof + 5); } else visita(r, q, S, prof + 5); return; }
      if (tag === 'text') return texto1(e, M, s);
      if (tag === 'foreignobject') {
        const L = htmlTexto(e), w = g('width'), h = g('height', H0), x = g('x'), y = g('y', H0), al = s.tam * 1.25;
        if (!L.length) return;
        const t = { ...s, fill: s.color || s.fill || '#000' };
        L.forEach((l, i) => rotulo(M, x + w / 2, y + h / 2 + (i - (L.length - 1) / 2) * al + s.tam * 0.34, l, t, 'c', w));
        return;
      }
      if (tag === 'image') { avisos.add(_t('Lleva una foto dentro: las fotos no se pueden dibujar.')); return; }
      if (tag === 'path') return figura(trazar(e.getAttribute('d'), k), M, s);
      if (tag === 'line') return figura([[[g('x1'), g('y1', H0)], [g('x2'), g('y2', H0)]]], M, s, true);
      if (tag === 'polyline' || tag === 'polygon') { const v = nums(e.getAttribute('points')), p = []; for (let i = 0; i + 1 < v.length; i += 2) p.push([v[i], v[i + 1]]); if (tag === 'polygon' && p.length) { p.push([...p[0]]); p.cerrado = true; } return figura([p], M, s); }
      if (tag === 'circle' || tag === 'ellipse') {
        const rx = tag === 'circle' ? g('r', Math.min(W0, H0)) : g('rx'), ry = tag === 'circle' ? rx : g('ry', H0), cx = g('cx'), cy = g('cy', H0), n = Math.max(14, Math.min(90, Math.ceil((Math.max(rx, ry) * 6.3) / k)));
        if (!(rx > 0 && ry > 0)) return;
        const p = Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos((i / n) * 2 * Math.PI) * rx, cy + Math.sin((i / n) * 2 * Math.PI) * ry]); p.cerrado = true;
        return figura([p], M, s);
      }
      if (tag === 'rect') {
        const w = g('width'), h = g('height', H0), x = g('x'), y = g('y', H0);
        if (!(w > 0 && h > 0)) return;
        let rx = g('rx'), ry = g('ry', H0); rx = Math.min(rx || ry, w / 2); ry = Math.min(ry || rx, h / 2);
        const p = rx > 0 ? trazar(`M${x + rx} ${y}H${x + w - rx}A${rx} ${ry} 0 0 1 ${x + w} ${y + ry}V${y + h - ry}A${rx} ${ry} 0 0 1 ${x + w - rx} ${y + h}H${x + rx}A${rx} ${ry} 0 0 1 ${x} ${y + h - ry}V${y + ry}A${rx} ${ry} 0 0 1 ${x + rx} ${y}Z`, k) : [Object.assign([[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]], { cerrado: true })];
        return figura(p, M, s);
      }
      for (const h of e.children) visita(h, M, s, prof + 1);
    };
    visita(raiz, [1, 0, 0, 1, 0, 0], { fill: '#000', stroke: 'none', 'font-size': '16', tam: 16, op: 1, color: '#000' }, 0);
    if (!F.some((f) => f.c) && !X.length) throw new Error(_t('En ese SVG no hay nada que se pueda dibujar con un boli.'));

    /* everything to units of 2000 for the longest side */
    let [a, b, c, d] = zona ? [zona[0], zona[1], zona[0] + zona[2], zona[1] + zona[3]] : caja([...F.flatMap((f) => f.Q), ...X.map((t) => [[t.x, t.y - t.s], [t.x + t.s * t.t.length * 0.5, t.y]])]);
    const E = LADO / Math.max(c - a, d - b, 1e-9), n1 = ([x, y]) => [(x - a) * E, (y - b) * E], AN = (c - a) * E, AL2 = (d - b) * E;
    for (const f of F) { f.Q = f.Q.map((q) => q.map(n1)); f.b = caja(f.Q); if (f.dash) f.dash = f.dash.map((v) => v * E); }
    let tr = [], gasto = 0;
    const parte = (p, fuera, paso) => {
      // cuts a line wherever «fuera» says so
      const out = []; let cur = [];
      const pon = (q) => { if (fuera(q[0], q[1])) { if (cur.length > 1) out.push(cur); cur = []; } else cur.push(q); };
      p.forEach((q, i) => { if (i) { const o = p[i - 1], n = Math.min(400, Math.ceil(Math.hypot(q[0] - o[0], q[1] - o[1]) / paso)); for (let k = 1; k < n; k++) pon([o[0] + ((q[0] - o[0]) * k) / n, o[1] + ((q[1] - o[1]) * k) / n]); } pon(q); });
      if (cur.length > 1) out.push(cur);
      return out;
    };
    for (const f of F) {
      if (f.tapa && gasto < 6e7) {
        // a filled shape hides whatever was drawn before underneath it
        const P = f.Q.map((q) => simplifica(q, 1.5)), nl = P.reduce((s, q) => s + q.length, 0), [x0, y0, x1, y1] = f.b, sig = [];
        for (const t of tr) {
          const z = t.b;
          if (z[0] > x1 || z[2] < x0 || z[1] > y1 || z[3] < y0) { sig.push(t); continue; }
          gasto += (t.p.length + (z[2] - z[0] + z[3] - z[1]) / 6) * nl;
          for (const p of parte(t.p, (x, y) => x > x0 && x < x1 && y > y0 && y < y1 && dentroDe(P, x, y, f.par, 3), 6)) { const q = simplifica(p, 0.7); sig.push({ c: t.c, p: q, b: caja([q]) }); }
        }
        tr = sig;
      }
      if (!f.c) continue;
      for (let p of f.Q) {
        if (zona) { const z = 8; if (f.b[0] < -z || f.b[1] < -z || f.b[2] > AN + z || f.b[3] > AL2 + z) { for (const q of parte(p, (x, y) => x < -z || y < -z || x > AN + z || y > AL2 + z, 10)) tr.push({ c: f.c, p: simplifica(q, 0.7), b: caja([q]) }); continue; } }
        p = simplifica(p, 0.7);
        const tot = f.dash?.reduce((s, v) => s + v, 0);
        if (!(tot > 12) || f.dash.length < 1) { tr.push({ c: f.c, p, b: caja([p]) }); continue; }
        // dashed line
        const D = f.dash.length % 2 ? [...f.dash, ...f.dash] : f.dash; let i = 0, q = D[0], on = true, cur = [p[0]];
        for (let j = 1; j < p.length; j++) { let [ox, oy] = p[j - 1], l = Math.hypot(p[j][0] - ox, p[j][1] - oy); while (l > q && l > 0) { const f1 = q / l; ox += (p[j][0] - ox) * f1; oy += (p[j][1] - oy) * f1; l -= q; if (on) { cur.push([ox, oy]); if (cur.length > 1) tr.push({ c: f.c, p: cur, b: caja([cur]) }); } on = !on; cur = [[ox, oy]]; i = (i + 1) % D.length; q = Math.max(0.5, D[i]); if (tr.length > 20000) break; } q -= l; if (on) cur.push(p[j]); }
        if (on && cur.length > 1) tr.push({ c: f.c, p: cur, b: caja([cur]) });
      }
    }
    // dots and crumbs that a pen can't draw
    tr = tr.filter((t) => t.p.length > 1 && t.b[2] - t.b[0] + t.b[3] - t.b[1] > 2);
    let tol = 0.7, tot = tr.reduce((s, t) => s + t.p.length, 0);
    while (tot > MAXP && tol < 12) { tol *= 1.5; tr = tr.map((t) => ({ ...t, p: simplifica(t.p, tol) })); if (tol > 3) tr = tr.filter((t) => t.b[2] - t.b[0] + t.b[3] - t.b[1] > tol * 3); tot = tr.reduce((s, t) => s + t.p.length, 0); }
    if (tol > 2) avisos.add(_t('Tiene muchísimo detalle: lo he simplificado para que el boli pueda con él.'));
    if (tot > MAXP) { tr = tr.sort((p, q) => q.b[2] - q.b[0] + q.b[3] - q.b[1] - (p.b[2] - p.b[0] + p.b[3] - p.b[1])); let s = 0; tr = tr.filter((t) => (s += t.p.length) <= MAXP); }
    const tx = X.map((t) => { const [x, y] = n1([t.x, t.y]); return { ...t, x, y, s: t.s * E, ...(t.w ? { w: t.w * E } : {}) }; }).filter((t) => t.s > 4 && t.x > -LADO * 0.05 && t.x < AN * 1.05 && t.y > -LADO * 0.05 && t.y < AL2 * 1.08);
    if (!tr.length && !tx.length) throw new Error(_t('En ese SVG no hay nada que se pueda dibujar con un boli.'));
    // the empty margins around it are cut off
    const ancho = (t) => t.s * 0.52 * t.t.length, zt = tx.map((t) => { const w = ancho(t), i = t.al === 'c' ? -w / 2 : t.al === 'd' ? -w : 0, C = Math.cos(t.r), S = Math.sin(t.r); return [[i, -t.s * 0.75], [i + w, -t.s * 0.75], [i, t.s * 0.25], [i + w, t.s * 0.25]].map(([u, v]) => [t.x + u * C - v * S, t.y + u * S + v * C]); });
    [a, b, c, d] = caja([...tr.map((t) => t.p), ...zt]);
    const R = (v) => Math.round(v);
    return { w: Math.max(1, R(c - a)), h: Math.max(1, R(d - b)), tr: tr.map((t) => [t.c, ...t.p.flatMap(([x, y]) => [R(x - a), R(y - b)])]), tx: tx.map((t) => ({ x: R(t.x - a), y: R(t.y - b), s: R(t.s), t: t.t, al: t.al, r: Math.round(t.r * 1000) / 1000, c: t.c, ...(t.w ? { w: R(t.w) } : {}) })), avisos: [...avisos] };
  };

  /* ---------- drawings kept on this device ---------- */
  const num = (v, a, b, d) => (Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d), hex = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#000000');
  /* what comes from storage or a file is checked before being used */
  AS.limpiarDibujos = (l) => (Array.isArray(l) ? l : []).slice(0, MAXN).map((d) => {
    if (!d || typeof d !== 'object') return null;
    const tr = (Array.isArray(d.tr) ? d.tr : []).slice(0, 20000).filter((t) => Array.isArray(t) && t.length > 4).map((t) => [hex(t[0]), ...t.slice(1, 1 + ((t.length - 1) & ~1)).map((v) => num(v, -9999, 9999, 0))]);
    const tx = (Array.isArray(d.tx) ? d.tx : []).slice(0, 3000).filter((t) => t && t.t).map((t) => ({ x: num(t.x, -9999, 9999, 0), y: num(t.y, -9999, 9999, 0), s: num(t.s, 1, 3000, 40), t: String(t.t).slice(0, 300), al: ['c', 'd'].includes(t.al) ? t.al : 'i', r: num(t.r, -7, 7, 0), c: hex(t.c), ...(t.w ? { w: num(t.w, 1, 9999, 100) } : {}) }));
    if (!tr.length && !tx.length) return null;
    return { n: AS.nombreDibujo(d.n), w: num(d.w, 1, 9999, LADO), h: num(d.h, 1, 9999, LADO), col: !!d.col, txt: d.txt !== false, tr, tx };
  }).filter(Boolean);
  /* a name that can be written after «:::dibujo» */
  AS.nombreDibujo = (n) => String(n || '').replace(/\.svg$/i, '').replace(/[\r\n:%]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 40) || _t('dibujo');
  AS.dibujos = [];
  AS.buscarDibujo = (n) => { const q = llano(n); return AS.dibujos.find((d) => llano(d.n) === q) || null; };
  AS.MAX_DIBUJOS = MAXN;
})();
