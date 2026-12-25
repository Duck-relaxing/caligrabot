/* Caligrabot · diagrams written as text: mind maps, brace outlines, trees, flowcharts, timelines and cycles.
   They go between «:::mapa» and «:::». This only decides where each thing goes, in letter heights (em);
   render.js writes the labels with the user's letters and draws the lines freehand. */
'use strict';
(function () {
  const AS = window.AS;
  const TIPOS = {
    mapa: ['mapa', 'mapa mental', 'map', 'mindmap', 'mind map'],
    llaves: ['llaves', 'esquema', 'sinoptico', 'cuadro sinoptico', 'braces', 'outline'],
    arbol: ['arbol', 'organigrama', 'jerarquia', 'tree', 'hierarchy'],
    flujo: ['flujo', 'diagrama', 'diagrama de flujo', 'flow', 'flowchart', 'diagram'],
    linea: ['linea', 'linea de tiempo', 'cronologia', 'timeline'],
    ciclo: ['ciclo', 'cycle']
  };
  const llano = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');
  AS.tipoEsquema = (s) => { const q = llano(s); return Object.keys(TIPOS).find((k) => TIPOS[k].includes(q)) || null; };

  /* ---------- labels ---------- */
  const ALTO = 1, BAJO = 0.4, PASO = 1.6; // capitals, tails and distance between lines
  /* words = [{ q, w, a, d }] → node with its text split into lines no wider than max */
  const etiqueta = (words, esp, max) => {
    const total = words.reduce((a, p) => a + p.w, 0) + esp * Math.max(0, words.length - 1), n = Math.max(1, Math.ceil(total / max));
    // even lines: a bit more than the average, but never past the maximum
    const mayor = Math.max(0, ...words.map((p) => p.w)), tope = Math.max(mayor, Math.min(max, n > 1 ? (total / n) * 1.18 : max)), L = [];
    let cur = [], cw = 0;
    for (const p of words) {
      if (cur.length && cw + esp + p.w > tope) { L.push({ ws: cur, w: cw }); cur = []; cw = 0; }
      cw += (cur.length ? esp : 0) + p.w; cur.push(p);
    }
    if (cur.length) L.push({ ws: cur, w: cw });
    let y = 0;
    L.forEach((l, i) => {
      l.a = Math.max(ALTO, ...l.ws.map((p) => p.a || 0)); l.d = Math.max(BAJO, ...l.ws.map((p) => p.d || 0));
      y += i ? Math.max(PASO, L[i - 1].d + l.a + 0.2) : l.a;
      l.y = y;
    });
    return { L, tw: Math.max(0.4, ...L.map((l) => l.w)), th: L.length ? y + L[L.length - 1].d : ALTO + BAJO };
  };
  const FORMA = {
    nada: (e) => [e.tw, e.th],
    caja: (e) => [e.tw + 1, e.th + 0.6],
    ovalo: (e) => [e.tw * 1.28 + 1.1, e.th * 1.3 + 0.7],
    rombo: (e) => { const w = e.tw * 1.55 + 1.2; return [w, e.th / (1 - e.tw / w) + 0.2]; }
  };
  const nodo = (words, esp, max, forma) => { const e = etiqueta(words, esp, max), [w, h] = FORMA[forma](e); return { ...e, forma, w, h }; };

  /* ---------- text → tree ---------- */
  const quitaMarca = (s) => s.replace(/^\s*(?:[-*•+]|\d{1,2}[.)])\s+/, '').trim();
  const desnuda = (s) => { const m = /^[\w-]*(?:\(\((.+)\)\)|\{\{(.+)\}\}|\[(.+)\])$/.exec(s); return m ? (m[1] || m[2] || m[3]).replace(/^"|"$/g, '') : s; };
  const arbolDe = (lineas) => {
    let L = lineas.filter((l) => l.trim());
    const mer = /^\s*mindmap\s*$/i.test(L[0] || '');
    if (mer) L = L.slice(1);
    const raices = [], pila = [];
    for (const l of L) {
      const ind = /^\s*/.exec(l)[0].replace(/\t/g, '    ').length + (/^\s*[-*•+]\s/.test(l) ? 0.5 : 0), s = quitaMarca(l), n = { s: mer ? desnuda(s) : s, h: [] };
      if (!n.s) continue;
      while (pila.length && pila[pila.length - 1].ind >= ind) pila.pop();
      (pila.length ? pila[pila.length - 1].n.h : raices).push(n);
      pila.push({ ind, n });
    }
    // everything at the same level: the first line is the main idea and the rest hang from it
    const r = raices[0];
    if (r && raices.length > 1) r.h.push(...raices.slice(1));
    return r || null;
  };
  const recorre = (n, f, niv = 0, padre = null) => { f(n, niv, padre); n.h.forEach((q) => recorre(q, f, niv + 1, n)); };

  /* ---------- drawing primitives ---------- */
  const lienzo = () => ({ textos: [], trazos: [], cajas: [] });
  const escribeEn = (D, n, col = 'tinta', al = 'c') => {
    const y0 = n.y + (n.h - n.th) / 2, x0 = n.x + (n.w - n.tw) / 2;
    for (const l of n.L) D.textos.push({ ws: l.ws, w: l.w, x: al === 'c' ? x0 + (n.tw - l.w) / 2 : x0, y: y0 + l.y, col, s: n.s0 || 1 });
  };
  const ovalo = (cx, cy, rx, ry) => { const p = []; for (let a = -2.2; a <= 4.25; a += 0.16) p.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]); return p; };
  const marco = (D, n, col = 'acento') => {
    const { x, y, w, h } = n, cx = x + w / 2, cy = y + h / 2;
    if (n.forma === 'caja') D.trazos.push({ caja: 1, pts: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], col });
    else if (n.forma === 'rombo') D.trazos.push({ caja: 1, pts: [[cx, y], [x + w, cy], [cx, y + h], [x, cy]], col });
    else if (n.forma === 'ovalo') D.trazos.push({ curva: 1, pts: ovalo(cx, cy, w / 2, h / 2), col });
    D.cajas.push(n);
  };
  const bezier = (a, b, c, d) => { const p = []; for (let i = 0; i <= 18; i++) { const t = i / 18, u = 1 - t; p.push([0, 1].map((k) => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k])); } return p; };
  /* arrowhead at the end of a line, following its last stretch */
  const punta = (pts, col, t = 0.42) => {
    const b = pts[pts.length - 1];
    let i = pts.length - 2;
    while (i > 0 && Math.hypot(b[0] - pts[i][0], b[1] - pts[i][1]) < t * 0.8) i--;
    const a = Math.atan2(b[1] - pts[i][1], b[0] - pts[i][0]), q = (g) => [b[0] - Math.cos(a + g) * t, b[1] - Math.sin(a + g) * t];
    return { pts: [q(0.5), b, q(-0.5)], col };
  };
  const cierra = (D) => {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const ve = (x, y) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); };
    for (const t of D.trazos) for (const [x, y] of t.pts) ve(x, y);
    for (const t of D.textos) { ve(t.x, t.y - ALTO * 1.1 * t.s); ve(t.x + t.w * t.s, t.y + BAJO * t.s); for (const p of t.ws) if (p.a) { ve(t.x, t.y - p.a * t.s); ve(t.x, t.y + p.d * t.s); } }
    if (x0 > x1) return null;
    for (const t of D.trazos) t.pts = t.pts.map(([x, y]) => [x - x0, y - y0]);
    for (const t of D.textos) { t.x -= x0; t.y -= y0; }
    for (const c of D.cajas) { c.x -= x0; c.y -= y0; }
    return { ...D, w: x1 - x0, h: y1 - y0 };
  };

  /* ---------- trees that grow sideways (mind map and braces) ---------- */
  const alturas = (n, sep) => { const t = n.h.length ? n.h.reduce((a, q) => a + alturas(q, sep), 0) + sep(n) * (n.h.length - 1) : 0; n.tot = t; return (n.H = Math.max(n.c.h, t)); };
  const ponLado = (n, x, dir, y0, sep, hueco) => {
    const c = n.c;
    let y = y0 + (n.H - n.tot) / 2;
    for (const q of n.h) { ponLado(q, x + dir * (c.w + hueco), dir, y, sep, hueco); y += q.H + sep(n); }
    const medio = n.h.length ? (n.h[0].cy + n.h[n.h.length - 1].cy) / 2 : y0 + n.H / 2;
    n.cy = Math.max(y0 + c.h / 2, Math.min(y0 + n.H - c.h / 2, medio));
    c.x = dir > 0 ? x : x - c.w; c.y = n.cy - c.h / 2;
  };

  const mapa = (lineas, T, o) => {
    const r = arbolDe(lineas);
    if (!r) return null;
    recorre(r, (n, niv) => { n.niv = niv; n.c = nodo(T.trocear(n.s), T.esp, niv ? o.max : o.max * 1.1, niv > 1 ? 'nada' : niv ? 'caja' : 'ovalo'); if (niv > 1) n.c.h += 0.25; });
    const D = lienzo(), sep = (n) => (n.niv ? 0.45 : 0.9), HU = 1.7;
    r.h.forEach((q) => alturas(q, sep));
    // the first branches go to the right until half the height is reached; the rest, to the left
    const total = r.h.reduce((a, q) => a + q.H, 0), lados = [[], []];
    let ac = 0;
    for (const q of r.h) { lados[o.uno || ac + q.H / 2 <= total / 2 || !lados[0].length ? 0 : 1].push(q); ac += q.H; }
    const alto = lados.map((l) => l.reduce((a, q) => a + q.H, 0) + 0.9 * Math.max(0, l.length - 1)), H = Math.max(r.c.h, ...alto);
    r.c.x = 0; r.c.y = H / 2 - r.c.h / 2; r.cy = H / 2;
    lados.forEach((l, k) => { let y = (H - alto[k]) / 2; for (const q of l) { ponLado(q, k ? -HU * 1.25 : r.c.w + HU * 1.25, k ? -1 : 1, y, sep, HU); y += q.H + 0.9; } });
    marco(D, r.c, 'titulo'); escribeEn(D, r.c, 'titulo');
    const cx = r.c.w / 2;
    lados.forEach((l, k) => {
      const d = k ? -1 : 1;
      l.forEach((q, i) => {
        const yq = q.cy, xq = k ? q.c.x + q.c.w : q.c.x;
        // it leaves the oval pointing towards its branch
        const a = Math.atan2((yq - r.cy) * 0.8, d * (Math.abs(xq - cx))), t = 1 / Math.hypot(Math.cos(a) / (r.c.w / 2), Math.sin(a) / (r.c.h / 2)), p = [cx + Math.cos(a) * t, r.cy + Math.sin(a) * t];
        D.trazos.push({ curva: 1, pts: bezier(p, [p[0] + d * 0.8, p[1] + (yq - p[1]) * 0.35], [xq - d * 1.1, yq], [xq, yq]), col: 'acento' });
        recorre(q, (n, niv) => {
          if (!niv) { marco(D, n.c); escribeEn(D, n.c); } else {
            // deeper ideas go on a line, joined to the one before
            escribeEn(D, n.c); D.cajas.push(n.c);
            const y = n.c.y + n.c.h; D.trazos.push({ pts: [[n.c.x - (d < 0 ? 0.1 : 0), y], [n.c.x + n.c.w + (d > 0 ? 0.1 : 0), y]], col: 'acento' });
          }
          const sale = [d > 0 ? n.c.x + n.c.w : n.c.x, niv ? n.c.y + n.c.h : n.cy];
          for (const h of n.h) { const e = [d > 0 ? h.c.x : h.c.x + h.c.w, h.c.y + h.c.h]; D.trazos.push({ curva: 1, pts: bezier(sale, [sale[0] + d * HU * 0.55, sale[1]], [e[0] - d * HU * 0.55, e[1]], e), col: 'acento' }); }
        });
      });
    });
    return cierra(D);
  };

  /* brace opening to the right, between y0 and y1, with its tip at x */
  const llave = (x, y0, y1, w) => {
    const m = (y0 + y1) / 2, r = Math.min(w, (y1 - y0) / 4), c = x + w / 2, p = [];
    const q = (a, b, d) => { for (let i = 0; i <= 6; i++) { const t = i / 6, u = 1 - t; p.push([u * u * a[0] + 2 * u * t * b[0] + t * t * d[0], u * u * a[1] + 2 * u * t * b[1] + t * t * d[1]]); } };
    q([x + w, y0], [c, y0], [c, y0 + r]); q([c, m - r], [c, m], [x, m]); q([x, m], [c, m], [c, m + r]); q([c, y1 - r], [c, y1], [x + w, y1]);
    return p;
  };
  const llaves = (lineas, T, o) => {
    const r = arbolDe(lineas);
    if (!r) return null;
    recorre(r, (n, niv) => { n.niv = niv; n.c = nodo(T.trocear(n.s), T.esp, n.h.length ? o.max : o.max * 1.5, 'nada'); });
    const D = lienzo(), sep = (n) => (n.niv ? 0.4 : 0.8), HU = 1.5;
    alturas(r, sep); ponLado(r, 0, 1, 0, sep, HU);
    recorre(r, (n, niv) => {
      D.cajas.push(n.c); escribeEn(D, n.c, niv ? 'tinta' : 'titulo', 'i');
      if (!n.h.length) return;
      const x = n.c.x + n.c.w + 0.35, a = n.h[0].c, z = n.h[n.h.length - 1].c, y0 = Math.min(a.y, n.cy - 0.7), y1 = Math.max(z.y + z.h, n.cy + 0.7);
      // the tip of the brace points at the middle of its idea
      const m = n.cy, b = llave(x, y0, y1, 0.75), c0 = (y0 + y1) / 2;
      D.trazos.push({ curva: 1, pts: b.map(([px, py]) => [px, py <= c0 ? y0 + ((py - y0) * (m - y0)) / (c0 - y0) : m + ((py - c0) * (y1 - m)) / (y1 - c0)]), col: 'acento' });
    });
    return cierra(D);
  };

  /* ---------- tree from top to bottom ---------- */
  const arbol = (lineas, T, o) => {
    const r = arbolDe(lineas);
    if (!r) return null;
    const D = lienzo(), SX = 0.9, SY = 1.7, ultimos = (n) => o.pila && n.h.length > 1 && n.h.every((q) => !q.h.length), altos = [];
    recorre(r, (n, niv) => { n.niv = niv; n.c = nodo(T.trocear(n.s), T.esp, o.max, 'caja'); if (!(n.enPila = n.padreEnPila)) altos[niv] = Math.max(altos[niv] || 0, n.c.h); if (ultimos(n)) n.h.forEach((q) => (q.padreEnPila = true)); });
    const ys = []; altos.forEach((h, i) => (ys[i] = i ? ys[i - 1] + altos[i - 1] + SY : 0));
    /* W = width of the whole branch; ax = where its box is centred, from the left */
    const mide = (n) => {
      if (!n.h.length) { n.W = n.c.w; n.ax = n.c.w / 2; return; }
      if (ultimos(n)) { n.h.forEach(mide); const w = Math.max(...n.h.map((q) => q.c.w)) + 0.9; n.ax = Math.max(n.c.w / 2, 0.5); n.W = Math.max(n.c.w, n.ax - n.c.w / 2 + 0.4 + w); return; }
      n.h.forEach(mide);
      const s = n.h.reduce((a, q) => a + q.W, 0) + SX * (n.h.length - 1);
      let x = 0; n.h.forEach((q) => { q.dx = x; x += q.W + SX; });
      const z = n.h[n.h.length - 1], m = (n.h[0].dx + n.h[0].ax + z.dx + z.ax) / 2, falta = Math.max(0, n.c.w / 2 - m);
      n.h.forEach((q) => (q.dx += falta)); n.ax = m + falta; n.W = Math.max(s + falta, n.ax + n.c.w / 2);
    };
    mide(r);
    const pon = (n, x) => {
      const c = n.c, cx = x + n.ax;
      c.x = cx - c.w / 2; c.y = ys[n.niv];
      marco(D, c, n.niv ? 'acento' : 'titulo'); escribeEn(D, c, n.niv ? 'tinta' : 'titulo');
      if (!n.h.length) return;
      if (ultimos(n)) {
        // last level as a list hanging from its box
        const xb = c.x + 0.4;
        let y = c.y + c.h + 0.6;
        for (const q of n.h) { q.c.x = xb + 0.9; q.c.y = y; marco(D, q.c); escribeEn(D, q.c); D.trazos.push({ pts: [[xb, y + q.c.h / 2], [q.c.x, y + q.c.h / 2]], col: 'acento' }); y += q.c.h + 0.5; }
        const z = n.h[n.h.length - 1].c; D.trazos.push({ pts: [[xb, c.y + c.h], [xb, z.y + z.h / 2]], col: 'acento' });
        return;
      }
      const yh = ys[n.niv + 1], ym = yh - SY / 2;
      n.h.forEach((q) => pon(q, x + q.dx));
      const xs = n.h.map((q) => q.c.x + q.c.w / 2);
      if (xs.length === 1 && Math.abs(xs[0] - cx) < 0.05) { D.trazos.push({ pts: [[cx, c.y + c.h], [cx, yh]], col: 'acento' }); return; }
      D.trazos.push({ pts: [[cx, c.y + c.h], [cx, ym]], col: 'acento' }, { pts: [[Math.min(...xs, cx), ym], [Math.max(...xs, cx), ym]], col: 'acento' }, ...xs.map((a) => ({ pts: [[a, ym], [a, yh]], col: 'acento' })));
    };
    pon(r, 0);
    return cierra(D);
  };

  /* ---------- timeline ---------- */
  /* Mermaid's timelines start with «timeline» and sometimes a title */
  const limpiaLinea = (l) => { const L = l.filter((q) => q.trim()); if (!/^\s*timeline\s*$/i.test(L[0] || '')) return L; return L.slice(1).filter((q) => !/^\s*(title|section)\b/i.test(q)).map((q) => q.trim()); };
  const linea = (lineas, T, o) => {
    const F = [];
    for (const l of limpiaLinea(lineas)) {
      if (!l.trim()) continue;
      const s = quitaMarca(l), m = /^(.{1,30}?)\s*(?::(?!\d)|\s[-–—]\s|\|)\s*(.+)$/.exec(s);
      if (/^\s/.test(l) && F.length && !m) { F[F.length - 1].d += ' ' + s; continue; } // indented: continues the one above
      F.push(m ? { f: m[1].trim(), d: m[2] } : { f: '', d: s });
    }
    if (!F.length) return null;
    const D = lienzo();
    for (const q of F) q.cf = q.f ? nodo(T.trocear(q.f), T.esp, Math.min(7, o.W * 0.25), 'nada') : null;
    const wf = Math.max(0, ...F.map((q) => q.cf?.w || 0)), xl = wf ? wf + 0.8 : 0.3, xt = xl + 0.9;
    let y = 0.3;
    for (const q of F) {
      const c = nodo(T.trocear(q.d), T.esp, Math.max(4, o.W - xt - 0.2), 'nada'), h = Math.max(c.h, q.cf?.h || 0);
      c.x = xt; c.y = y; D.cajas.push(c); escribeEn(D, c, 'tinta', 'i');
      if (q.cf) { q.cf.x = wf - q.cf.w; q.cf.y = y; D.cajas.push(q.cf); escribeEn(D, q.cf, 'titulo'); }
      const p = []; for (let a = 0; a < 6.8; a += 0.6) p.push([xl + Math.cos(a) * 0.17, y + 0.62 + Math.sin(a) * 0.17]);
      D.trazos.push({ curva: 1, pts: p, col: 'titulo' });
      y += h + 0.75;
    }
    D.trazos.unshift({ pts: [[xl, 0], [xl, y - 0.1]], col: 'acento' });
    D.trazos.push(punta([[xl, 0], [xl, y - 0.1]], 'acento'));
    return cierra(D);
  };

  /* ---------- cycle ---------- */
  const dentro = (c, m, x, y) => x > c.x - m && x < c.x + c.w + m && y > c.y - m && y < c.y + c.h + m;
  const ciclo = (lineas, T, o) => {
    const S = lineas.flatMap((l) => l.split(/\s*(?:[-–—]{1,2}>|→)\s*/)).map(quitaMarca).filter(Boolean);
    if (S.length > 2 && llano(S[0]) === llano(S[S.length - 1])) S.pop(); // written as a closed chain
    if (!S.length) return null;
    const D = lienzo(), N = S.map((s) => nodo(T.trocear(s), T.esp, o.max, 'caja')), n = N.length;
    if (n === 1) { N[0].x = N[0].y = 0; marco(D, N[0]); escribeEn(D, N[0]); return cierra(D); }
    let r = 1.5;
    const ang = (i) => -Math.PI / 2 + (i * 2 * Math.PI) / n;
    for (let v = 0; v < 200; v++, r *= 1.04) {
      N.forEach((c, i) => { c.x = Math.cos(ang(i)) * r - c.w / 2; c.y = Math.sin(ang(i)) * r * o.alto - c.h / 2; });
      if (N.every((a, i) => N.every((b, j) => j <= i || a.x > b.x + b.w + 0.9 || b.x > a.x + a.w + 0.9 || a.y > b.y + b.h + 0.9 || b.y > a.y + a.h + 0.9)) && N.every((c, i) => arco(i).length > 5)) break;
    }
    /* the piece of the circle between two boxes */
    function arco(i) {
      const a = N[i], b = N[(i + 1) % n], p = [];
      for (let k = 0; k <= 90; k++) {
        const t = ang(i) + (k / 90) * ((2 * Math.PI) / n), x = Math.cos(t) * r, y = Math.sin(t) * r * o.alto;
        if (dentro(a, 0.2, x, y)) { p.length = 0; continue; }
        if (dentro(b, 0.2, x, y)) break;
        p.push([x, y]);
      }
      return Math.hypot(...[0, 1].map((k) => (p[p.length - 1]?.[k] || 0) - (p[0]?.[k] || 0))) > 1.5 ? p : [];
    }
    N.forEach((c, i) => { marco(D, c); escribeEn(D, c); const p = arco(i); if (p.length) D.trazos.push({ curva: 1, pts: p, col: 'titulo' }, punta(p, 'titulo')); });
    return cierra(D);
  };

  /* ---------- flowchart ---------- */
  const FLECHA = /\s*(?:[-–—]\s?\(([^()]*)\)\s?(?:[-–—]{0,2}>|→)|(?:[-–—]{1,3}>|={1,2}>|→)(?:\|([^|]*)\|)?)\s*/;
  const grafo = (lineas) => {
    const N = new Map(), E = [];
    let mer = false;
    const nodoDe = (s) => {
      s = s.trim().replace(/;$/, '');
      let id = s, txt = s, forma = null;
      if (mer) {
        const m = /^([\w.-]+)\s*(\(\[|\(\(|\[\[|\[|\(|\{\{?)\s*"?(.+?)"?\s*(?:\]\)|\)\)|\]\]|\]|\)|\}\}?)$/.exec(s);
        if (m) { id = m[1]; txt = m[3]; forma = m[2][0] === '{' ? 'rombo' : m[2][0] === '(' ? 'ovalo' : 'caja'; }
        txt = txt.replace(/<br\s*\/?>/gi, ' ');
      }
      const k = mer ? id : llano(s), v = N.get(k);
      if (v) { if (forma) Object.assign(v, { s: txt, forma }); return v; }
      const q = { s: txt, forma, ent: [], sal: [], i: N.size };
      N.set(k, q);
      return q;
    };
    for (let l of lineas) {
      if (!l.trim() || /^\s*%%/.test(l)) continue;
      if (/^\s*(graph|flowchart)\b/i.test(l)) { mer = true; continue; }
      if (mer && /^\s*(style|classDef|class|linkStyle|click|subgraph|end|direction)\b/.test(l)) continue;
      if (mer) l = l.replace(/--\s+([^->|]+?)\s+-->/g, '-->|$1|');
      else l = quitaMarca(l);
      let ant = null, rot = '';
      for (;;) {
        const m = FLECHA.exec(l), s = m ? l.slice(0, m.index) : l;
        if (s.trim()) { const q = nodoDe(s); if (ant) E.push({ a: ant, b: q, rot }); ant = q; }
        if (!m) break;
        rot = (m[1] ?? m[2] ?? '').trim().replace(/^"|"$/g, ''); l = l.slice(m.index + m[0].length);
      }
    }
    return { N: [...N.values()], E };
  };
  const EXTREMO = /^(inicio|comienzo|empezar|fin|final|start|begin|end|stop)$/;
  const formaDe = (q) => q.forma || (/^¿|\?$/.test(q.s.trim()) ? 'rombo' : EXTREMO.test(llano(q.s)) ? 'ovalo' : 'caja');

  /* places n things in a row as close as possible to where they want to be, keeping their order and gaps */
  const enFila = (quiere, ancho, sep) => {
    const off = [0];
    for (let i = 1; i < quiere.length; i++) off[i] = off[i - 1] + (ancho[i - 1] + ancho[i]) / 2 + sep(i);
    const B = [];
    quiere.forEach((q, i) => { B.push({ s: q - off[i], n: 1 }); while (B.length > 1 && B[B.length - 2].s / B[B.length - 2].n > B[B.length - 1].s / B[B.length - 1].n) { const z = B.pop(); B[B.length - 1].s += z.s; B[B.length - 1].n += z.n; } });
    const out = [];
    for (const b of B) for (let k = 0; k < b.n; k++) out.push(b.s / b.n + off[out.length]);
    return out;
  };

  const flujo = (lineas, T, o) => {
    const { N, E } = grafo(lineas);
    if (!N.length) return null;
    const D = lienzo();
    for (const q of N) { q.c = nodo(T.trocear(q.s), T.esp, formaDe(q) === 'rombo' ? o.max * 0.8 : o.max, formaDe(q)); q.w = q.c.w; }
    // arrows that would close a loop are laid out backwards, and drawn the right way round
    const est = new Map();
    for (const e of E) e.a.sal.push(e);
    const orden = [], baja = (q) => { est.set(q, 1); for (const e of q.sal) { if (e.a === e.b) { e.propio = true; continue; } if (est.get(e.b) === 1) e.vuelta = true; else if (!est.has(e.b)) baja(e.b); } est.set(q, 2); orden.unshift(q); };
    const llega = new Set(E.filter((e) => e.a !== e.b).map((e) => e.b));
    for (const q of N) if (!llega.has(q) && !est.has(q)) baja(q);
    for (const q of N) if (!est.has(q)) baja(q);
    const F = E.filter((e) => !e.propio).map((e) => ({ e, a: e.vuelta ? e.b : e.a, b: e.vuelta ? e.a : e.b }));
    for (const q of N) q.capa = 0;
    for (const q of orden) for (const f of F) if (f.a === q) f.b.capa = Math.max(f.b.capa, q.capa + 1);
    const C = [];
    for (const q of N) (C[q.capa] ||= []).push(q);
    // an arrow that skips levels goes through an empty slot in each one, so it never crosses a box
    for (const f of F) {
      f.paso = [f.a];
      for (let k = f.a.capa + 1; k < f.b.capa; k++) { const v = { hueco: true, w: 0.5, capa: k }; C[k].push(v); f.paso.push(v); }
      f.paso.push(f.b);
    }
    const tramos = [];
    for (const f of F) for (let i = 1; i < f.paso.length; i++) tramos.push({ f, i, a: f.paso[i - 1], b: f.paso[i] });
    const arriba = new Map(), abajo = new Map(), pone = (m, k, v) => { if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
    for (const t of tramos) { pone(abajo, t.a, t.b); pone(arriba, t.b, t.a); }
    /* order within each level: the fewer crossings, the better */
    const numera = () => C.forEach((l) => l.forEach((q, i) => (q.p = i)));
    const cruces = () => { let n = 0; const G = new Map(); for (const t of tramos) pone(G, t.a.capa, t); for (const l of G.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) if ((l[i].a.p - l[j].a.p) * (l[i].b.p - l[j].b.p) < 0) n++; return n; };
    numera();
    let mejor = C.map((l) => [...l]), mc = cruces();
    for (let v = 0; v < 24 && mc; v++) {
      const sube = v % 2, m = sube ? abajo : arriba, ks = [...C.keys()]; if (sube) ks.reverse();
      for (const k of ks) { const b = new Map(C[k].map((q) => { const l = m.get(q); return [q, l ? l.reduce((a, z) => a + z.p, 0) / l.length : q.p]; })); C[k].sort((x, y) => b.get(x) - b.get(y) || (v % 4 > 1 ? y.p - x.p : x.p - y.p)); C[k].forEach((q, i) => (q.p = i)); }
      const n = cruces(); if (n < mc) { mc = n; mejor = C.map((l) => [...l]); }
    }
    mejor.forEach((l, i) => (C[i] = l)); numera();
    /* position: each one centred between those it is joined to */
    const sep = (l) => (i) => (l[i].hueco && l[i - 1].hueco ? 0.5 : 1.1) + (l[i].propio || l[i - 1].propio ? 1 : 0);
    for (const e of E) if (e.propio) e.a.propio = true;
    C.forEach((l) => { const x = enFila(l.map(() => 0), l.map((q) => q.w), sep(l)); l.forEach((q, i) => (q.x = x[i])); });
    for (let v = 0; v < 40; v++) {
      const ks = [...C.keys()]; if (v % 2) ks.reverse();
      for (const k of ks) {
        const l = C[k], q0 = l.map((q) => { const z = v >= 36 ? [...(arriba.get(q) || []), ...(abajo.get(q) || [])] : (v % 2 ? abajo : arriba).get(q) || []; return z.length ? z.reduce((a, b) => a + b.x, 0) / z.length : q.x; }), x = enFila(q0, l.map((q) => q.w), sep(l));
        l.forEach((q, i) => (q.x = x[i]));
      }
    }
    const rotulos = tramos.some((t) => t.f.e.rot), SY = rotulos ? 2.5 : 1.5;
    let y = 0;
    const Y = C.map((l) => { const h = Math.max(0.2, ...l.map((q) => q.c?.h || 0)), r = [y, y + h]; y += h + SY; return r; });
    for (const q of N) { q.c.x = q.x - q.w / 2; q.c.y = Y[q.capa][0] + (Y[q.capa][1] - Y[q.capa][0] - q.c.h) / 2; marco(D, q.c, formaDe(q) === 'ovalo' ? 'titulo' : 'acento'); escribeEn(D, q.c); }
    /* where each arrow leaves and arrives: spread out along the side, in the order of the other end */
    const borde = (q, x, abj) => {
      const c = q.c, cx = q.x, cy = c.y + c.h / 2, u = Math.min(1, Math.abs(x - cx) / (c.w / 2));
      const m = c.forma === 'rombo' ? (1 - u) * (c.h / 2) : c.forma === 'ovalo' ? Math.sqrt(1 - u * u) * (c.h / 2) : c.h / 2;
      return cy + (abj ? m : -m);
    };
    for (const q of N) for (const abj of [true, false]) {
      const l = tramos.filter((t) => (abj ? t.a : t.b) === q).sort((s, t) => (abj ? s.b.x - t.b.x : s.a.x - t.a.x)), n = l.length;
      const lados = abj && q.c.forma === 'rombo' && n > 1;
      l.forEach((t, i) => {
        const x = lados ? q.x + (i / (n - 1) - 0.5) * q.w : q.x + (i - (n - 1) / 2) * Math.min(1.1, (q.w * (q.c.forma === 'caja' ? 0.75 : 0.5)) / n), p = [x, borde(q, x, abj)];
        if (abj) t.p0 = p; else t.p1 = p;
      });
    }
    const hechos = [], segs = [];
    for (const f of F) {
      const p = [], mios = tramos.filter((t) => t.f === f);
      for (const t of mios) { const a = t.p0 || [t.a.x, Y[t.a.capa][0]], b = t.p1 || [t.b.x, Y[t.b.capa][1]]; p.push(a, [a[0], Y[t.a.capa][1]], [b[0], Y[t.b.capa][0]], b); t.g = [[a[0], Y[t.a.capa][1]], [b[0], Y[t.b.capa][0]]]; segs.push({ f, g: t.g }); }
      const q = redondea(p.filter((z, i) => !i || Math.hypot(z[0] - p[i - 1][0], z[1] - p[i - 1][1]) > 0.02));
      if (f.e.vuelta) q.reverse();
      f.t0 = f.e.vuelta ? mios[mios.length - 1] : mios[0];
      D.trazos.push({ curva: 1, pts: q, col: 'acento' }, punta(q, 'acento'));
    }
    // an arrow to itself: a loop on the right-hand side
    for (const e of E) if (e.propio) { const c = e.a.c, x = c.x + c.w, m = c.y + c.h / 2, k = c.forma === 'caja' ? 0 : 0.35, p = bezier([x - k, m - 0.45], [x + 1.1, m - 0.9], [x + 1.1, m + 0.9], [x - k + 0.05, m + 0.45]); D.trazos.push({ curva: 1, pts: p, col: 'acento' }, punta(p, 'acento', 0.3)); }
    /* text of the arrows: next to the line, wherever it bothers least */
    for (const f of F) {
      if (!f.e.rot) continue;
      const s = 0.8, c = nodo(T.trocear(f.e.rot), T.esp, 9, 'nada'), [a, b] = f.t0.g, w = c.w * s, h = c.h * s;
      let ele = null;
      for (const t of [0.5, 0.3, 0.7]) for (const d of b[0] < a[0] - 0.1 ? [-1, 1] : [1, -1]) for (const l of [0.25, 0.6]) {
        const yy = a[1] + (b[1] - a[1]) * t, inc = Math.abs((b[0] - a[0]) / (b[1] - a[1] || 1)) * h * 0.5, x0 = a[0] + (b[0] - a[0]) * t + d * (l + Math.min(2.5, inc)) - (d < 0 ? w : 0), r = { x: x0, y: yy - h / 2, w, h };
        let mal = (t === 0.5 ? 0 : 0.2) + l + (d < 0 ? 0.05 : 0);
        for (const z of hechos) if (r.x < z.x + z.w + 0.1 && z.x < r.x + r.w + 0.1 && r.y < z.y + z.h && z.y < r.y + r.h) mal += 20;
        for (const q of N) if (dentro(q.c, 0.05, r.x, q.c.y + q.c.h / 2) || (r.x < q.c.x + q.c.w && q.c.x < r.x + w)) if (r.y < q.c.y + q.c.h && q.c.y < r.y + h) mal += 10;
        for (const g of segs) for (let k = 0; k <= 12; k++) { const u = k / 12, x = g.g[0][0] + (g.g[1][0] - g.g[0][0]) * u, yv = g.g[0][1] + (g.g[1][1] - g.g[0][1]) * u; if (dentro(r, 0.05, x, yv)) { mal += 3; break; } }
        if (!ele || mal < ele.mal) ele = { mal, r };
      }
      hechos.push(ele.r);
      for (const l of c.L) D.textos.push({ ws: l.ws, w: l.w, x: ele.r.x + ((c.tw - l.w) * s) / 2, y: ele.r.y + l.y * s, col: 'titulo', s });
    }
    return cierra(D);
  };
  /* rounds the corners of a line a little */
  const redondea = (p) => {
    const out = [p[0]];
    for (let i = 1; i < p.length - 1; i++) {
      const [a, b, c] = [p[i - 1], p[i], p[i + 1]], la = Math.hypot(a[0] - b[0], a[1] - b[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), d = Math.min(0.45, la / 2, lc / 2);
      const s = [b[0] + ((a[0] - b[0]) * d) / la, b[1] + ((a[1] - b[1]) * d) / la], e = [b[0] + ((c[0] - b[0]) * d) / lc, b[1] + ((c[1] - b[1]) * d) / lc];
      for (let k = 0; k <= 4; k++) { const t = k / 4, u = 1 - t; out.push([u * u * s[0] + 2 * u * t * b[0] + t * t * e[0], u * u * s[1] + 2 * u * t * b[1] + t * t * e[1]]); }
    }
    out.push(p[p.length - 1]);
    return out;
  };

  /* ---------- too big for one sheet: two smaller ones ---------- */
  AS.partirEsquema = (tipo, lineas) => {
    if (tipo === 'linea') { const L = limpiaLinea(lineas), c = L.findIndex((l, i) => i >= L.length / 2 && !/^\s/.test(l)); return c > 0 ? [L.slice(0, c), L.slice(c)] : null; }
    if (!['mapa', 'llaves', 'arbol'].includes(tipo)) return null;
    const r = arbolDe(lineas);
    if (!r) return null;
    const cuenta = (n) => 1 + n.h.reduce((a, q) => a + cuenta(q), 0), tot = cuenta(r), A = [], B = [], escribe = (n) => { const o = []; recorre(n, (q, niv) => o.push('  '.repeat(niv) + q.s)); return o; };
    // one branch with almost everything: it is drawn on its own afterwards, and here only its name stays
    let g = null;
    recorre(r, (n, niv) => { const c = cuenta(n); if (niv && n.h.length && (!g || Math.abs(c - tot / 2) < Math.abs(g.c - tot / 2))) g = { n, c }; });
    if (g && (r.h.length < 2 || Math.max(...r.h.map(cuenta)) > tot * 0.65)) { const b = escribe(g.n); g.n.h = []; return [escribe(r), b]; }
    if (r.h.length < 2) return null;
    let ac = 0;
    for (const q of r.h) { (A.length && (ac + cuenta(q) / 2 > tot / 2) ? B : A).push(q); ac += cuenta(q); }
    if (!B.length) B.push(A.pop());
    return [A, B].map((h) => escribe({ s: r.s, h }));
  };

  /* ---------- choosing the size ---------- */
  const HACE = { mapa, llaves, arbol, flujo, linea, ciclo };
  const PRUEBAS = {
    mapa: [{ max: 10 }, { max: 7.5 }, { max: 5.5 }, { max: 9, uno: true }, { max: 6, uno: true }], llaves: [{ max: 11 }, { max: 8 }, { max: 6 }, { max: 4.5 }],
    arbol: [{ max: 9 }, { max: 6.5 }, { max: 5 }, { max: 9, pila: true }, { max: 6.5, pila: true }], flujo: [{ max: 11 }, { max: 8 }, { max: 6 }, { max: 4.5 }],
    linea: [{}], ciclo: [{ max: 9, alto: 1 }, { max: 7, alto: 1.2 }, { max: 5.5, alto: 1.3 }]
  };
  /* T = { trocear(text) → words measured in em, esp }. W, H = room in px; em = letter size in px.
     Returns the drawing in em with k = px per em, as large as it fits without going over the normal size */
  AS.colocarEsquema = (tipo, lineas, T, W, H, em) => {
    const mide = (D) => { const k = Math.min(W / D.w, H / D.h, em); return { ...D, k, f: k / em }; };
    if (tipo === 'linea') {
      // the lines get longer as the letter gets smaller, so each size is tried
      let mejor = null;
      for (let f = 1; f > 0.3; f *= 0.94) {
        const D = linea(lineas, T, { W: W / (em * f) });
        if (!D) return null;
        const M = mide(D);
        if (M.k > em * f * 0.999) return M;
        if (!mejor || M.k > mejor.k) mejor = M;
      }
      return mejor;
    }
    const L = [];
    for (const o of PRUEBAS[tipo]) {
      const D = HACE[tipo](lineas, T, o);
      if (!D) return null;
      const M = mide(D); M.uno = o.uno; L.push(M);
      if (M.f === 1) break;
    }
    // the first ones look best: a later one has to give a clearly bigger letter
    const elige = (l) => l.reduce((a, b) => (!a || b.f > a.f * 1.08 ? b : a), null);
    // and a mind map looks better with branches on both sides, even if the letter is a bit smaller
    const dos = elige(L.filter((q) => !q.uno));
    return dos.f > 0.7 ? dos : elige(L);
  };
})();
