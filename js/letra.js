/* Caligrabot · letter quality: polishing, optical spacing, missing characters and review */
'use strict';
(function () {
  const AS = window.AS;
  const BAJAN = 'gjpqyç,;¿ß', SIN_TOCAR = '.,;:\'"·-_~^*°ºª()[]{}/\\|';
  const mediana = AS.median;

  /* ---------- distance to the edge of the ink (exact, in pixels) ---------- */
  function edt1(f, n, d, v, z) {
    let k = 0;
    v[0] = 0; z[0] = -1e20; z[1] = 1e20;
    for (let q = 1; q < n; q++) {
      let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
      k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
    }
    k = 0;
    for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[q] = (q - v[k]) * (q - v[k]) + f[v[k]]; }
  }
  function distancia(dentro, w, h) {
    const g = new Float64Array(w * h), m = Math.max(w, h), f = new Float64Array(m), d = new Float64Array(m), v = new Int32Array(m), z = new Float64Array(m + 1);
    for (let i = 0; i < w * h; i++) g[i] = dentro[i] ? 0 : 1e12;
    for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) f[y] = g[y * w + x]; edt1(f, h, d, v, z); for (let y = 0; y < h; y++) g[y * w + x] = d[y]; }
    for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) f[x] = g[y * w + x]; edt1(f, w, d, v, z); for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]); }
    return g;
  }

  const largoTrazos = (g) => AS.glyphStrokes(g).reduce((a, s) => { for (let i = 1; i < s.length; i++) a += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]); return a; }, 0);
  /* measurements of a letter, in capital heights (em). Worked out once */
  AS.medir = (g) => {
    if (g._m) return g._m;
    const w = g.img.width, h = g.img.height, d = AS.ctx(g.img).getImageData(0, 0, w, h).data;
    let mx = 0, area = 0, x0 = w, x1 = -1, y0 = h, y1 = -1;
    for (let i = 3; i < d.length; i += 4) if (d[i] > mx) mx = d[i];
    const u = mx * 0.42;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > u) { area++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 0; }
    const L = largoTrazos(g), e = g.ppe, f = new Uint8Array((w + 2) * (h + 2)).fill(1);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > u) f[(y + 1) * (w + 2) + x + 1] = 0;
    let gordo = 0;
    for (const v of distancia(f, w + 2, h + 2)) if (v > gordo) gordo = v; // radius of the thickest area
    return (g._m = { gordo: (2 * gordo - 1) / e, mx, area: area / e / e, largo: L, grosor: L > 0.25 ? area / e / e / L : 0, sube: -(g.oy + y0 / e), baja: g.oy + (y1 + 1) / e, izq: g.ox + x0 / e, der: g.ox + (x1 + 1) / e, alto: (y1 - y0 + 1) / e, ancho: (x1 - x0 + 1) / e });
  };

  /* typical values of the whole handwriting: stroke thickness and measurements of each character */
  AS.referencia = (font) => {
    const todas = Object.values(font.glyphs).flat().filter((g) => g.img), n = todas.length, sello = n + '|' + todas.reduce((a, g) => (a + g.id * 7) % 1e9, 0);
    if (font._ref && font._ref.sello === sello) return font._ref;
    const gr = todas.map((g) => AS.medir(g).grosor).filter((v) => v > 0.02), por = {};
    for (const c in font.glyphs) {
      const v = font.glyphs[c].filter((g) => g.img).map(AS.medir);
      if (v.length) por[c] = { n: v.length, alto: mediana(v.map((m) => m.alto)), sube: mediana(v.map((m) => m.sube)), baja: mediana(v.map((m) => m.baja)), ancho: mediana(v.map((m) => m.ancho)), largo: mediana(v.map((m) => m.largo)) };
    }
    return (font._ref = { sello, grosor: gr.length ? mediana(gr) : 0.09, por, hechas: new Map(), pulidas: new Map() });
  };

  /* Polished version of a letter: same drawing, but sharp, with the thickness evened out with the rest
     and without staying much bigger, smaller, higher or lower than its siblings. f = strength 0-1;
     extra = how much to thicken or thin the stroke on each side (in em) */
  AS.pulir = (g, font, f, extra = 0) => {
    if (!f || !g.img || g.src === 'muestra') return g;
    const R = AS.referencia(font), k = g.id + '|' + Math.round(f * 20) + '|' + Math.round(extra * 250);
    if (R.pulidas.has(k)) return R.pulidas.get(k);
    const m = AS.medir(g), c = R.por[g.ch];
    // size and position: they move towards what is typical for that letter, without making them all equal
    let esc = 1, dy = 0;
    if (c && c.n > 2 && !SIN_TOCAR.includes(g.ch) && m.alto > 0.1) {
      esc = Math.max(0.7, Math.min(1.45, Math.pow(c.alto / m.alto, 0.65 * f)));
      const apoyo = BAJAN.includes(g.ch) ? c.baja : Math.max(-0.05, Math.min(0.06, c.baja));
      dy = (apoyo - m.baja * esc) * 0.8 * f;
    } else if (g.ch === '.') dy = (0.03 - m.baja) * 0.85 * f;
    // enlarged, and the edge is recalculated from the distance to the ink: it comes out clean at any size
    const ppe = 115, s = Math.min(8, ppe / g.ppe), P = Math.ceil(ppe * 0.05) + 2;
    const w = Math.round(g.img.width * s) + 2 * P, h = Math.round(g.img.height * s) + 2 * P, cv = AS.canvas(w, h), x = AS.ctx(cv);
    x.imageSmoothingQuality = 'high';
    x.drawImage(g.img, P, P, w - 2 * P, h - 2 * P);
    const id = x.getImageData(0, 0, w, h), d = id.data, a = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) a[i] = d[i * 4 + 3];
    // short smoothing to remove the staircase of the photo
    const r = Math.max(1, Math.round(s * 0.55)), b = new Float32Array(w * h), q = new Float32Array(w * h), n = 2 * r + 1;
    for (let y = 0; y < h; y++) { let t = 0; for (let X = -r; X < w; X++) { if (X + r < w) t += a[y * w + X + r]; if (X - r - 1 >= 0) t -= a[y * w + X - r - 1]; if (X >= 0) b[y * w + X] = t / n; } }
    for (let X = 0; X < w; X++) { let t = 0; for (let y = -r; y < h; y++) { if (y + r < h) t += b[(y + r) * w + X]; if (y - r - 1 >= 0) t -= b[(y - r - 1) * w + X]; if (y >= 0) q[y * w + X] = t / n; } }
    const u = m.mx * 0.4, dentro = new Uint8Array(w * h), fuera = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { const v = q[i] > u ? 1 : 0; dentro[i] = v; fuera[i] = 1 - v; }
    const D = distancia(dentro, w, h), F = distancia(fuera, w, h);
    const eN = s * g.ppe; // pixels per em of the new image, before changing the size
    let mas = 0;
    if (m.grosor) mas = Math.max(-0.3 * m.grosor, Math.min(0.45 * m.grosor, ((R.grosor / esc - m.grosor) / 2) * f)) * eN;
    mas += Math.max(-0.32 * (m.grosor || 0.08), extra) * eN;
    for (let i = 0; i < w * h; i++) {
      // signed distance: positive inside the ink
      const v = (dentro[i] ? F[i] : -D[i]) + mas + 0.2, t = Math.max(0, Math.min(1, v / 1.5 + 0.5));
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = 0; d[i * 4 + 3] = 255 * t;
    }
    x.putImageData(id, 0, 0);
    const o = { id: 'p' + k, pulida: true, ch: g.ch, src: g.src, img: cv, ppe: eN / esc, ox: (g.ox - P / eN) * esc, oy: (g.oy - P / eN) * esc + dy, adv: g.adv * esc, orig: g };
    // the lines for the plotter come from the original, with the same change of size and position
    Object.defineProperty(o, 'strokes', { configurable: true, enumerable: true, get() { const v = AS.glyphStrokes(g).map((t) => t.map(([X, Y]) => [X * esc, Y * esc + dy])); Object.defineProperty(o, 'strokes', { value: v, writable: true }); return v; }, set(v) { Object.defineProperty(o, 'strokes', { value: v, writable: true }); } });
    if (R.pulidas.size > 3000) R.pulidas.clear();
    R.pulidas.set(k, o);
    return o;
  };

  /* ---------- optical spacing ---------- */
  const B0 = -1.5, BP = 0.1, BN = 21; // horizontal strips of 0.1 em, from 1.5 above to 0.6 below
  const perfil = (g) => {
    if (g._pf) return g._pf;
    const w = g.img.width, h = g.img.height, d = AS.ctx(g.img).getImageData(0, 0, w, h).data, L = new Float32Array(BN).fill(Infinity), D = new Float32Array(BN).fill(-Infinity);
    for (let y = 0; y < h; y++) {
      const b = Math.floor((g.oy + y / g.ppe - B0) / BP);
      if (b < 0 || b >= BN) continue;
      let i = 0, j = w - 1;
      while (i < w && d[(y * w + i) * 4 + 3] < 90) i++;
      if (i === w) continue;
      while (d[(y * w + j) * 4 + 3] < 90) j--;
      L[b] = Math.min(L[b], g.ox + i / g.ppe); D[b] = Math.max(D[b], g.ox + (j + 1) / g.ppe);
    }
    return (g._pf = { L, D });
  };
  AS.hueco = 0.13; // ideal gap; expert mode changes it
  /* how much to correct the normal advance so the visible gap between a and b is even (in em) */
  AS.ajustePar = (a, sa, b, sb) => {
    if (!a.img || !b.img) return 0;
    // a full stop or a comma doesn't slip under its neighbour: in "3,6" it would get lost
    const min = '.,;:'.includes(a.ch) || '.,;:'.includes(b.ch) ? -0.03 : -0.3;
    const A = perfil(a), B = perfil(b), k = sb / sa;
    let max = -Infinity, suma = 0, n = 0;
    for (let i = 0; i < BN; i++) {
      if (A.D[i] === -Infinity) continue;
      // the strips above and below are checked too: two diagonal strokes can also touch
      let l = Infinity;
      for (let j = Math.max(0, i - 1); j <= Math.min(BN - 1, i + 1); j++) l = Math.min(l, B.L[j] * k + (j === i ? 0 : 0.03));
      if (l === Infinity) continue;
      const v = A.D[i] - l;
      if (v > max) max = v;
      suma += v; n++;
    }
    if (!n) return Math.max(min, -0.04); // they don't meet at any height (for example "r" and a full stop)
    // mostly by the closest point, and a little by the average gap
    const ideal = AS.hueco + 0.8 * max + 0.2 * (suma / n);
    return Math.max(min, Math.min(0.16, ideal - a.adv));
  };

  /* average correction between ordinary letters, to work out how much room a word will take */
  AS.ajusteMedio = (font, f) => {
    const R = AS.referencia(font), k = 'aj' + Math.round(f * 20) + '|' + AS.hueco;
    if (R[k] !== undefined) return R[k];
    const l = [...'eaosrnidltcu'].filter((c) => (font.glyphs[c] || []).length).map((c) => AS.pulir(font.glyphs[c][0], font, f));
    let s = 0, n = 0;
    for (const a of l) for (const b of l) { s += AS.ajustePar(a, 1, b, 1); n++; }
    return (R[k] = n ? s / n : 0);
  };

  /* ---------- missing characters, made with the user's stroke ---------- */
  const arco = (cx, cy, rx, ry, a0, a1, n = 18) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]; });
  const X = 0.5; // height of the lowercase letters
  const DIB = {
    '+': [[[0.05, -0.32], [0.55, -0.34]], [[0.3, -0.58], [0.3, -0.07]]], '=': [[[0.05, -0.42], [0.53, -0.43]], [[0.05, -0.22], [0.53, -0.22]]],
    '×': [[[0.06, -0.5], [0.44, -0.12]], [[0.44, -0.5], [0.06, -0.12]]], '÷': [[[0.05, -0.32], [0.5, -0.33]], [[0.27, -0.54], [0.28, -0.53]], [[0.27, -0.12], [0.28, -0.11]]],
    '±': [[[0.05, -0.42], [0.5, -0.43]], [[0.28, -0.64], [0.28, -0.22]], [[0.05, -0.06], [0.5, -0.07]]], '<': [[[0.48, -0.56], [0.06, -0.32], [0.48, -0.08]]], '>': [[[0.06, -0.56], [0.48, -0.32], [0.06, -0.08]]],
    '≤': [[[0.48, -0.62], [0.06, -0.4], [0.48, -0.2]], [[0.06, -0.06], [0.48, -0.06]]], '≥': [[[0.06, -0.62], [0.48, -0.4], [0.06, -0.2]], [[0.06, -0.06], [0.48, -0.06]]], '≠': [[[0.05, -0.42], [0.53, -0.43]], [[0.05, -0.22], [0.53, -0.22]], [[0.42, -0.62], [0.14, -0.02]]],
    '≈': [[[0.04, -0.4], [0.16, -0.47], [0.3, -0.4], [0.44, -0.36], [0.54, -0.44]], [[0.04, -0.2], [0.16, -0.27], [0.3, -0.2], [0.44, -0.16], [0.54, -0.24]]],
    '%': [arco(0.17, -0.76, 0.13, 0.16, -80, 290), arco(0.6, -0.18, 0.13, 0.16, -80, 290), [[0.66, -0.94], [0.1, 0.02]]],
    '*': [[[0.2, -0.92], [0.2, -0.56]], [[0.04, -0.83], [0.36, -0.65]], [[0.36, -0.83], [0.04, -0.65]]], '#': [[[0.24, -0.85], [0.14, 0]], [[0.5, -0.85], [0.4, 0]], [[0.04, -0.57], [0.62, -0.6]], [[0.02, -0.26], [0.58, -0.29]]],
    '_': [[[0, 0.06], [0.55, 0.05]]], '|': [[[0.05, -1], [0.05, 0.18]]], '\\': [[[0.04, -0.98], [0.46, 0.08]]], '^': [[[0.04, -0.66], [0.2, -0.94], [0.37, -0.66]]], '~': [[[0.04, -0.3], [0.15, -0.4], [0.3, -0.31], [0.43, -0.26], [0.54, -0.36]]],
    '(': [[[0.24, -1.02], [0.09, -0.76], [0.05, -0.42], [0.1, -0.1], [0.26, 0.16]]], ')': [[[0.05, -1.02], [0.2, -0.76], [0.25, -0.42], [0.19, -0.1], [0.03, 0.16]]],
    '[': [[[0.26, -1], [0.06, -1], [0.06, 0.12], [0.26, 0.12]]], ']': [[[0.04, -1], [0.24, -1], [0.24, 0.12], [0.04, 0.12]]],
    '{': [[[0.3, -1], [0.17, -0.94], [0.17, -0.56], [0.05, -0.44], [0.17, -0.32], [0.17, 0.05], [0.3, 0.12]]], '}': [[[0.04, -1], [0.17, -0.94], [0.17, -0.56], [0.29, -0.44], [0.17, -0.32], [0.17, 0.05], [0.04, 0.12]]],
    '€': [arco(0.42, -0.46, 0.33, 0.46, -50, -310), [[0.0, -0.56], [0.46, -0.58]], [[0.0, -0.36], [0.42, -0.38]]], '$': [[[0.45, -0.76], [0.28, -0.86], [0.1, -0.74], [0.16, -0.54], [0.38, -0.4], [0.44, -0.2], [0.26, -0.06], [0.05, -0.16]], [[0.27, -1], [0.25, 0.08]]],
    '@': [arco(0.42, -0.36, 0.14, 0.17, -20, 340), [[0.57, -0.54], [0.56, -0.26], [0.68, -0.22], [0.78, -0.4]], arco(0.42, -0.38, 0.38, 0.44, -4, -310)], '&': [[[0.62, -0.02], [0.2, -0.62], [0.24, -0.86], [0.4, -0.84], [0.4, -0.64], [0.08, -0.32], [0.1, -0.06], [0.34, 0], [0.6, -0.36]]],
    '→': [[[0.04, -0.32], [0.74, -0.33]], [[0.52, -0.5], [0.75, -0.33], [0.53, -0.14]]], '←': [[[0.75, -0.32], [0.05, -0.33]], [[0.27, -0.5], [0.04, -0.33], [0.26, -0.14]]], '↑': [[[0.25, 0], [0.25, -0.8]], [[0.08, -0.58], [0.25, -0.82], [0.42, -0.58]]], '↓': [[[0.25, -0.82], [0.25, 0]], [[0.08, -0.24], [0.25, 0], [0.42, -0.24]]], '⇒': [[[0.04, -0.42], [0.6, -0.42]], [[0.04, -0.22], [0.6, -0.22]], [[0.5, -0.58], [0.76, -0.32], [0.5, -0.06]]], '⇔': [[[0.2, -0.42], [0.72, -0.42]], [[0.2, -0.22], [0.72, -0.22]], [[0.3, -0.58], [0.04, -0.32], [0.3, -0.06]], [[0.62, -0.58], [0.88, -0.32], [0.62, -0.06]]],
    '√': [[[0.02, -0.36], [0.12, -0.42], [0.26, 0], [0.48, -0.96], [0.86, -0.97]]], '∞': [Array.from({ length: 41 }, (_, i) => { const a = (i / 40) * Math.PI * 2; return [0.42 + 0.38 * Math.cos(a) / (1 + Math.sin(a) ** 2), -0.3 + 0.5 * Math.sin(a) * Math.cos(a) / (1 + Math.sin(a) ** 2)]; })],
    'ω': [[[0.1, -0.46], [0.03, -0.2], [0.14, 0], [0.27, -0.1], [0.29, -0.3], [0.31, -0.1], [0.45, 0], [0.56, -0.2], [0.48, -0.46]]], 'φ': [arco(0.25, -0.24, 0.21, 0.24, -90, 270), [[0.27, -0.72], [0.23, 0.26]]], 'ρ': [[[0.03, 0.3], [0.08, -0.3], [0.24, -0.5], [0.42, -0.32], [0.34, -0.06], [0.18, 0], [0.07, -0.12]]], 'σ': [arco(0.22, -0.23, 0.18, 0.23, -60, 300), [[0.24, -0.46], [0.56, -0.47]]], 'ε': [[[0.38, -0.42], [0.2, -0.5], [0.08, -0.38], [0.24, -0.27], [0.05, -0.14], [0.18, 0], [0.38, -0.08]]], '∈': [[[0.46, -0.56], [0.18, -0.54], [0.05, -0.3], [0.18, -0.06], [0.46, -0.04]], [[0.06, -0.3], [0.42, -0.31]]], '∪': [[[0.05, -0.62], [0.06, -0.2], [0.27, 0], [0.48, -0.2], [0.5, -0.62]]], '∩': [[[0.05, 0], [0.06, -0.42], [0.27, -0.62], [0.48, -0.42], [0.5, 0]]], 'ℝ': [[[0.08, 0], [0.08, -0.9], [0.42, -0.86], [0.46, -0.6], [0.2, -0.46], [0.58, 0]], [[0.18, -0.88], [0.18, -0.02]]], '∅': [arco(0.27, -0.42, 0.22, 0.36, -90, 270), [[0.5, -0.9], [0.04, 0.06]]], 'η': [[[0.05, -0.46], [0.08, 0]], [[0.08, -0.3], [0.26, -0.5], [0.38, -0.36], [0.38, 0.28]]], '°': [arco(0.12, -0.86, 0.1, 0.1, -80, 290, 12)], 'π': [[[0.02, -0.46], [0.12, -0.52], [0.62, -0.5]], [[0.2, -0.5], [0.16, 0]], [[0.46, -0.5], [0.46, -0.06], [0.58, 0]]], 'Δ': [[[0.38, -0.92], [0.04, 0], [0.74, 0], [0.38, -0.94]]], 'Σ': [[[0.58, -0.88], [0.06, -0.9], [0.36, -0.46], [0.04, 0], [0.62, -0.02]]],
    'α': [[[0.56, -0.48], [0.4, -0.12], [0.2, 0], [0.05, -0.2], [0.18, -0.46], [0.36, -0.36], [0.46, -0.06], [0.6, -0.02]]], 'β': [[[0.06, 0.28], [0.1, -0.7], [0.26, -0.92], [0.42, -0.76], [0.2, -0.5], [0.44, -0.4], [0.4, -0.08], [0.1, -0.06]]], 'θ': [arco(0.24, -0.45, 0.19, 0.46, -90, 270), [[0.06, -0.46], [0.42, -0.47]]], 'λ': [[[0.04, -0.9], [0.16, -0.86], [0.46, 0]], [[0.27, -0.52], [0.03, 0]]], 'μ': [[[0.1, -0.5], [0.06, 0.32]], [[0.09, -0.16], [0.2, 0], [0.36, -0.1], [0.42, -0.5], [0.42, -0.06], [0.52, 0]]], 'Ω': [[[0.04, 0], [0.24, 0], [0.24, -0.1], [0.06, -0.4], [0.2, -0.86], [0.5, -0.86], [0.64, -0.4], [0.46, -0.1], [0.46, 0], [0.68, 0]]], '∫': [[[0.38, -1.02], [0.26, -1.06], [0.2, -0.86], [0.16, 0.06], [0.08, 0.24], [0, 0.18]]],
    '☐': [[[0.04, -0.62], [0.62, -0.64], [0.63, -0.04], [0.05, -0.02], [0.04, -0.66]]], '☑': [[[0.04, -0.62], [0.62, -0.64], [0.63, -0.04], [0.05, -0.02], [0.04, -0.66]], [[0.16, -0.36], [0.3, -0.14], [0.72, -0.82]]],
    K: [[[0.08, -0.92], [0.07, 0]], [[0.52, -0.9], [0.09, -0.42], [0.56, 0]]], k: [[[0.06, -0.95], [0.05, 0]], [[0.38, -0.5], [0.07, -0.22], [0.42, 0]]], W: [[[0.02, -0.88], [0.22, 0], [0.42, -0.62], [0.62, 0], [0.84, -0.88]]], w: [[[0.02, -0.48], [0.15, 0], [0.3, -0.36], [0.45, 0], [0.6, -0.48]]],
    X: [[[0.06, -0.88], [0.56, 0]], [[0.56, -0.88], [0.04, 0]]], x: [[[0.04, -0.48], [0.4, 0]], [[0.4, -0.48], [0.03, 0]]], Y: [[[0.04, -0.88], [0.29, -0.44]], [[0.58, -0.88], [0.29, -0.44], [0.27, 0]]], Z: [[[0.05, -0.86], [0.56, -0.87], [0.05, 0], [0.6, -0.01]]], z: [[[0.05, -0.47], [0.38, -0.48], [0.04, 0], [0.42, -0.01]]],
    H: [[[0.08, -0.9], [0.07, 0]], [[0.56, -0.9], [0.56, 0]], [[0.07, -0.44], [0.56, -0.47]]], T: [[[0.02, -0.88], [0.62, -0.89]], [[0.32, -0.88], [0.31, 0]]], V: [[[0.03, -0.88], [0.29, 0], [0.56, -0.88]]], F: [[[0.09, 0], [0.09, -0.88], [0.54, -0.9]], [[0.09, -0.46], [0.42, -0.47]]], I: [[[0.08, -0.88], [0.44, -0.88]], [[0.26, -0.88], [0.26, 0]], [[0.06, 0], [0.46, 0]]],
    J: [[[0.12, -0.88], [0.56, -0.88]], [[0.4, -0.88], [0.38, -0.16], [0.2, 0], [0.04, -0.14]]], G: [[[0.56, -0.74], [0.34, -0.9], [0.08, -0.62], [0.08, -0.22], [0.32, 0], [0.58, -0.14], [0.58, -0.4], [0.36, -0.4]]], B: [[[0.09, 0], [0.09, -0.88], [0.36, -0.84], [0.4, -0.6], [0.1, -0.46], [0.46, -0.36], [0.44, -0.06], [0.09, 0]]], Q: [arco(0.34, -0.45, 0.3, 0.45, -90, 270), [[0.42, -0.2], [0.68, 0.06]]],
    '0': [arco(0.25, -0.45, 0.2, 0.45, -90, 270)], '7': [[[0.05, -0.88], [0.5, -0.89], [0.2, 0]]], '9': [arco(0.24, -0.66, 0.18, 0.22, 0, 360), [[0.42, -0.66], [0.38, 0]]], '!': [[[0.1, -0.95], [0.08, -0.28]], [[0.08, -0.03], [0.09, -0.02]]], '¡': [[[0.09, -0.5], [0.1, -0.49]], [[0.09, -0.24], [0.07, 0.44]]], "'": [[[0.08, -0.98], [0.05, -0.76]]], '"': [[[0.08, -0.98], [0.05, -0.76]], [[0.24, -0.98], [0.21, -0.76]]],
    '«': [[[0.24, -0.46], [0.06, -0.27], [0.24, -0.08]], [[0.44, -0.46], [0.26, -0.27], [0.44, -0.08]]], '»': [[[0.06, -0.46], [0.24, -0.27], [0.06, -0.08]], [[0.26, -0.46], [0.44, -0.27], [0.26, -0.08]]], '·': [[[0.08, -0.32], [0.09, -0.31]]], '•': [[[0.1, -0.3], [0.13, -0.3], [0.12, -0.27], [0.1, -0.28]]], '…': [[[0.06, -0.02], [0.07, -0.02]], [[0.28, -0.02], [0.29, -0.02]], [[0.5, -0.02], [0.51, -0.02]]], '-': [[[0.04, -0.28], [0.32, -0.29]]], '?': [[[0.04, -0.72], [0.14, -0.92], [0.36, -0.88], [0.38, -0.66], [0.2, -0.48], [0.19, -0.26]], [[0.18, -0.03], [0.19, -0.02]]], '/': [[[0.46, -0.98], [0.04, 0.08]]]
  };
  const IGUAL = { '′': "'", '–': '-', '—': '-', '−': '-', '‘': "'", '’': "'", '´': "'", '`': "'", '“': '"', '”': '"', '„': '"', '⋅': '·', '∙': '·', 'µ': 'μ', '∆': 'Δ', '∑': 'Σ', '□': '☐', '✓': '☑', 'º': '°' };
  const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻⁼⁽⁾ⁿ', SUPER_N = '0123456789+-=()n', SUBI = '₀₁₂₃₄₅₆₇₈₉₊₋₌₍₎', SUBI_N = '0123456789+-=()';
  AS.indice = (c) => { let i = SUPER.indexOf(c); if (i >= 0) return { c: SUPER_N[i], pos: 1 }; i = SUBI.indexOf(c); return i >= 0 ? { c: SUBI_N[i], pos: -1 } : null; };

  /* draws some lines with the thickness of the user's stroke, a little shaky */
  const aTrazo = (ch, lineas, grosor, rnd) => {
    const J = (a) => (rnd() * 2 - 1) * a, k = 1 + J(0.05), sk = J(0.05), ppe = 150, P = 0.16;
    const L = lineas.map((l) => {
      const p = [];
      // in-between points so it shakes a little and the corners get rounded
      l.forEach((a, i) => { if (!i) return p.push(a); const b = l[i - 1], n = Math.max(1, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / 0.13)); for (let q = 1; q <= n; q++) p.push([b[0] + ((a[0] - b[0]) * q) / n, b[1] + ((a[1] - b[1]) * q) / n]); });
      const dx = J(0.02), dy = J(0.02);
      let v = p.map(([x, y]) => [x * k + sk * -y + dx + J(0.008), y * k + dy + J(0.008)]);
      for (let z = 0; z < 2; z++) v = v.map((c, i) => (i && i < v.length - 1 ? [(v[i - 1][0] + 2 * c[0] + v[i + 1][0]) / 4, (v[i - 1][1] + 2 * c[1] + v[i + 1][1]) / 4] : c));
      return v;
    });
    const t = L.flat(), x0 = Math.min(...t.map((p) => p[0])) - P, y0 = Math.min(...t.map((p) => p[1])) - P, x1 = Math.max(...t.map((p) => p[0])) + P, y1 = Math.max(...t.map((p) => p[1])) + P;
    const c = AS.canvas((x1 - x0) * ppe, (y1 - y0) * ppe), x = AS.ctx(c);
    x.lineCap = x.lineJoin = 'round'; x.strokeStyle = '#000';
    for (const l of L) { x.lineWidth = grosor * ppe * (0.94 + rnd() * 0.14); x.beginPath(); l.forEach(([a, b], i) => (i ? x.lineTo((a - x0) * ppe, (b - y0) * ppe) : x.moveTo((a - x0) * ppe, (b - y0) * ppe))); x.stroke(); }
    return { id: AS.nextId(), ch, src: 'hecha', img: c, ppe, ox: x0, oy: y0, adv: x1 - P + 0.1, strokes: L };
  };
  /* combines several of the user's letters into one: [{g, x, y, s}] in em */
  const juntar = (ch, partes) => {
    const ppe = 150, caja = partes.map(({ g, x, y, s }) => [x + g.ox * s, y + g.oy * s, x + (g.ox + g.img.width / g.ppe) * s, y + (g.oy + g.img.height / g.ppe) * s]);
    const x0 = Math.min(...caja.map((c) => c[0])), y0 = Math.min(...caja.map((c) => c[1])), x1 = Math.max(...caja.map((c) => c[2])), y1 = Math.max(...caja.map((c) => c[3]));
    const c = AS.canvas((x1 - x0) * ppe, (y1 - y0) * ppe), x = AS.ctx(c);
    x.imageSmoothingQuality = 'high';
    partes.forEach(({ g }, i) => x.drawImage(g.img, (caja[i][0] - x0) * ppe, (caja[i][1] - y0) * ppe, (caja[i][2] - caja[i][0]) * ppe, (caja[i][3] - caja[i][1]) * ppe));
    return { id: AS.nextId(), ch, src: 'hecha', img: c, ppe, ox: x0, oy: y0, adv: Math.max(...partes.map(({ g, x: X, s }) => X + g.adv * s)), strokes: partes.flatMap(({ g, x: X, y, s }) => AS.glyphStrokes(g).map((t) => t.map(([a, b]) => [X + a * s, y + b * s]))) };
  };
  /* versions of a character that was never written, made from what there is. [] if it can't be done */
  AS.completar = (ch, font) => {
    const R = AS.referencia(font);
    if (!Object.keys(R.por).length) return [];
    if (R.hechas.has(ch)) return R.hechas.get(ch);
    R.hechas.set(ch, []); // avoids endless loops
    const de = (c) => font.glyphs[c] || [], rnd = AS.mulberry(ch.codePointAt(0) * 131 + 7), tres = (f) => [0, 1, 2, 3].map(f);
    let out = [];
    const N = ch.normalize('NFD'), b = N[0], marca = N.slice(1);
    if (IGUAL[ch]) out = de(IGUAL[ch]).length ? de(IGUAL[ch]) : AS.completar(IGUAL[ch], font);
    else if (N.length > 1) {
      // accents, diaeresis and ñ: the user's letter with a mark on top made with their stroke
      const base = de(b).length ? de(b) : AS.completar(b, font);
      if (base.length) out = tres((i) => {
        let g = base[(i * 5) % base.length], m = AS.medir(g), cx = (m.izq + m.der) / 2, y = -m.sube - 0.12;
        const M = { '\u0301': [[[cx - 0.02, y], [cx + 0.12, y - 0.2]]], '\u0300': [[[cx + 0.03, y], [cx - 0.11, y - 0.2]]], '\u0308': [[[cx - 0.12, y - 0.05], [cx - 0.11, y - 0.04]], [[cx + 0.1, y - 0.05], [cx + 0.11, y - 0.04]]], '\u0303': [[[cx - 0.18, y - 0.04], [cx - 0.08, y - 0.11], [cx + 0.05, y - 0.05], [cx + 0.18, y - 0.12]]], '\u0302': [[[cx - 0.13, y], [cx, y - 0.16], [cx + 0.13, y]]], '\u0327': [[[cx, 0], [cx + 0.07, 0.12], [cx - 0.06, 0.2]]] }[marca];
        return M ? juntar(ch, [{ g, x: 0, y: 0, s: 1 }, { g: aTrazo(ch, M, R.grosor, rnd), x: 0, y: 0, s: 1 }]) : null;
      }).filter(Boolean);
    } else if ((ch === 'w' || ch === 'W') && (de('v').length || de('V').length)) {
      const v = ch === 'W' && de('V').length ? de('V') : de('v'), s = ch === 'W' && !de('V').length ? 1.75 : 1;
      out = tres((i) => { const a = v[(i * 3) % v.length], c = v[(i * 3 + 1) % v.length], w = (AS.medir(a).der - AS.medir(c).izq) * s; return juntar(ch, [{ g: a, x: 0, y: 0, s }, { g: c, x: w - 0.05, y: 0, s }]); });
    } else if (ch === '…' && de('.').length) out = tres((i) => juntar(ch, [0, 1, 2].map((k) => ({ g: de('.')[(i * 3 + k) % de('.').length], x: k * 0.24, y: 0, s: 1 }))));
    else if ('COSVXZ'.includes(ch) && de(ch.toLowerCase()).length) out = tres((i) => { const l = de(ch.toLowerCase()); return juntar(ch, [{ g: l[(i * 3) % l.length], x: 0, y: 0, s: 1.75 }]); });
    else if ('cosvxz'.includes(ch) && de(ch.toUpperCase()).length) out = tres((i) => { const l = de(ch.toUpperCase()); return juntar(ch, [{ g: l[(i * 3) % l.length], x: 0, y: 0, s: 0.57 }]); });
    else if (ch === '!' && de('.').length && de('l').length) out = tres((i) => juntar(ch, [{ g: de('l')[(i * 3) % de('l').length], x: 0.02, y: -0.27, s: 0.72 }, { g: de('.')[(i * 3) % de('.').length], x: 0, y: 0, s: 1 }]));
    else if (DIB[ch]) out = tres(() => aTrazo(ch, DIB[ch], R.grosor, rnd));
    R.hechas.set(ch, out);
    return out;
  };
  AS.sePuedeCompletar = (ch) => !!(DIB[ch] || IGUAL[ch] || ch.normalize('NFD').length > 1 || 'COSVXZcosvxz…'.includes(ch));

  /* ---------- review: finds versions that don't fit in with the rest ---------- */
  const NX = 14, NY = 20;
  const huella = (g) => {
    if (g._h) return g._h;
    // the letter on a fixed grid (real position and size) and blurred. All by hand: the browser's blur
    // doesn't always give the same result
    const w = g.img.width, h = g.img.height, d = AS.ctx(g.img).getImageData(0, 0, w, h).data, m = AS.medir(g), cx = (m.izq + m.der) / 2, k = NX / 1.3;
    let v = new Float32Array(NX * NY), s = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = d[(y * w + x) * 4 + 3];
      if (a < 30) continue;
      const X = (g.ox + (x + 0.5) / g.ppe - cx) * k + NX / 2 - 0.5, Y = (g.oy + (y + 0.5) / g.ppe) * k + NY * 0.68 - 0.5, i = Math.floor(X), j = Math.floor(Y), tx = X - i, ty = Y - j;
      for (const [p, q, f] of [[i, j, (1 - tx) * (1 - ty)], [i + 1, j, tx * (1 - ty)], [i, j + 1, (1 - tx) * ty], [i + 1, j + 1, tx * ty]]) if (p >= 0 && q >= 0 && p < NX && q < NY) v[q * NX + p] += (a * f) / 255;
    }
    // thickness mustn't count: a full cell is worth the same as a very full one
    const lleno = Math.pow(g.ppe / k, 2) * 0.45;
    for (let i = 0; i < v.length; i++) v[i] = Math.min(1, v[i] / lleno);
    for (let z = 0; z < 2; z++) {
      const o = new Float32Array(v.length);
      for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) { let a = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = x + i, q = y + j; if (p >= 0 && q >= 0 && p < NX && q < NY) a += v[q * NX + p] * (i ? 1 : 2) * (j ? 1 : 2); } o[y * NX + x] = a / 16; }
      v = o;
    }
    for (let i = 0; i < v.length; i++) s += v[i] * v[i];
    s = Math.sqrt(s) || 1;
    for (let i = 0; i < v.length; i++) v[i] /= s;
    return (g._h = v);
  };
  const lejos = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i] * b[i]; return 1 - s; };
  const cercanos = (h, l, n) => { const d = l.map((g) => lejos(h, huella(g))).sort((p, q) => p - q).slice(0, n); return d.length ? d.reduce((a, b) => a + b, 0) / d.length : 1; };
  /* separate pieces of ink: [{area, x0, x1, y0, y1}] in em */
  const trozos = (g) => {
    const w = g.img.width, h = g.img.height, d = AS.ctx(g.img).getImageData(0, 0, w, h).data, b = new Uint8Array(w * h), e = g.ppe;
    for (let i = 0; i < w * h; i++) b[i] = d[i * 4 + 3] > 80 ? 1 : 0;
    return AS.components(b, w, h).comps.map((c) => ({ area: c.area / e / e, x0: g.ox + c.x0 / e, x1: g.ox + c.x1 / e, y0: g.oy + c.y0 / e, y1: g.oy + c.y1 / e }));
  };
  const PIEZAS = (ch) => ('ijáéíóúñÁÉÍÓÚÑ:;¿?!¡"=%«»ü'.includes(ch) ? 2 : /[EFTHAKkth5÷…]/.test(ch) ? 3 : 1);
  AS.revisar = (font) => {
    const out = [], letras = Object.keys(font.glyphs), R = AS.referencia(font), todas = letras.flatMap((c) => font.glyphs[c]);
    // what difference is normal between two versions of the same letter
    const propias = new Map(), norm = [];
    for (const c of letras) for (const g of font.glyphs[c]) { const o = font.glyphs[c].filter((q) => q !== g); if (o.length >= 3) { const d = cercanos(huella(g), o, 3); propias.set(g, d); norm.push(d); } }
    const tip = norm.length ? mediana(norm) : 0.15;
    const PAREJAS = [['O', 'o', '0', '°'], ['C', 'c', '('], ['S', 's', '5'], ['U', 'u', 'v', 'V'], ['P', 'p'], ['X', 'x', '×'], ['Z', 'z', '2'], ['1', 'l', 'I', '/', '|'], ['q', '9'], ['.', ',', '-', "'"], ['i', 'í', ':', ';', '!'], ['n', 'ñ'], ['a', 'á'], ['e', 'é'], ['o', 'ó'], ['u', 'ú'], ['A', 'Á'], ['E', 'É'], ['U', 'Ú'], ['F', 'f'], ['b', '6'], ['r', 'v', 'Y'], ['4', 'U', 'u'], ['K', 'k'], ['g', 'y', '9'], ['n', '^'], ['¿', 'd']];
    const parecidas = (a, b) => PAREJAS.some((p) => p.includes(a) && p.includes(b));
    for (const c of letras) {
      const v = font.glyphs[c], nT = v.map((g) => (g.img ? trozos(g).filter((q) => q.area > 0.004).length : 1)), normal = Math.max(PIEZAS(c), v.length > 2 ? mediana(nT) : 1), des = v.map((g) => propias.get(g)).filter((d) => d !== undefined), med = des.length ? mediana(des) : tip;
      for (const g of v) {
        if (g.revisada || !g.img || SIN_TOCAR.includes(c)) continue;
        const h = huella(g), m = AS.medir(g), mot = [];
        let nota = 0;
        const propio = propias.get(g);
        // does it look more like another letter?
        let otra = null, od = Infinity;
        for (const q of letras) { if (q === c || parecidas(q, c) || (c.normalize('NFD').length > 1 && q.normalize('NFD').length < 2) || font.glyphs[q].length < 3 || SIN_TOCAR.includes(q)) continue; const d = cercanos(h, font.glyphs[q], 3); if (d < od) { od = d; otra = q; } }
        if (otra && od < tip * (propio === undefined ? 1.1 : 0.85) && (propio === undefined || (od < propio * 0.4 && propio > tip * 2.2))) { mot.push(_t`se parece más a una «${otra}»`); nota += 3; } else otra = null;
        if (propio !== undefined && propio > Math.max(med * 2.1, tip * 2.4)) { mot.push(_t('es muy distinta de las demás')); nota += propio / Math.max(med, tip * 0.6) / 2; }
        // blots: areas much thicker than the user's stroke
        if (m.gordo > R.grosor * 2.35 && m.largo > 0.3) { mot.push(_t('tiene un borrón')); nota += m.gordo / R.grosor / 1.6; }
        const pl = R.por[c];
        if (pl && pl.n >= 4 && m.largo > pl.largo * 1.75 && m.largo > 1.2) { mot.push(_t('tiene trazos de más')); nota += 1.4; }
        // leftovers from another letter
        const t = trozos(g).filter((q) => q.area > 0.004);
        if (t.length > normal) { mot.push(_t('lleva restos sueltos')); nota += 1; }
        const p = R.por[c];
        if (p && p.n >= 4 && (m.alto > p.alto * 1.6 || m.alto < p.alto * 0.55)) { mot.push(m.alto > p.alto ? _t('es mucho más grande') : _t('es mucho más pequeña')); nota += 1.5; }
        if (mot.length) out.push({ g, ch: c, motivo: mot.join(_t(' y ')), nota, otra });
      }
    }
    return out.sort((a, b) => b.nota - a.nota);
  };
})();
