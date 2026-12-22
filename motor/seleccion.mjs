// Caligrabot · engine: from the final assignments to the best versions of each letter.
import { mediana } from './imagen.mjs';

const CON_MARCA = 'ijáéíóúüñÁÉÍÓÚÑ¿';
const base = (c) => c.normalize('NFD')[0];
const BAJAS = 'aceomnrsuvxz';

/* each dot or accent goes with the closest letter that expects it */
function repartirMarcas(l) {
  const { P, pag } = l, R = P.R, xh = pag.xh, libres = [];
  for (const s of l.seg) { const ps = R.prims.slice(s.j, s.j + s.n); s.ps = ps; s.x0 = Math.min(...ps.map((p) => p.x0)); s.x1 = Math.max(...ps.map((p) => p.x1)); s.y0 = Math.min(...ps.map((p) => p.y0)); s.y1 = Math.max(...ps.map((p) => p.y1)); s.marcas = []; }
  const pares = [];
  R.marcas.forEach((m, mi) => l.seg.forEach((s) => {
    if (!CON_MARCA.includes(s.ch)) return;
    const dx = Math.max(0, s.x0 - m.cx, m.cx - s.x1), dy = Math.max(0, s.y0 - m.y1);
    if (dx < xh * 0.95 && dy < xh * 1.5) pares.push({ mi, s, d: dx + dy * 0.4 });
  }));
  pares.sort((a, b) => a.d - b.d);
  const uso = new Set();
  for (const p of pares) if (!uso.has(p.mi) && !p.s.marcas.length) { uso.add(p.mi); p.s.marcas.push(R.marcas[p.mi]); }
  // loose top bars (E, F, T, 5, 7…): they are part of the letter if they are right above it
  R.marcas.forEach((m, mi) => {
    if (uso.has(mi)) return;
    const s = l.seg.find((q) => /[A-Z57]/.test(q.ch) && Math.min(q.x1, m.x1) - Math.max(q.x0, m.x0) > (m.x1 - m.x0) * 0.4 && q.y0 - m.y1 < xh * 0.7 && m.x1 - m.x0 > xh * 0.3);
    if (s) s.marcas.push(m);
  });
}

/* cut-out of a letter with transparency */
function recorte(l, s) {
  const { pag } = l, { w, A } = pag, partes = [...s.ps, ...s.marcas], pad = 2;
  const x0 = Math.min(...partes.map((p) => p.x0)) - pad, x1 = Math.max(...partes.map((p) => p.x1)) + pad, y0 = Math.min(...partes.map((p) => p.y0)) - pad, y1 = Math.max(...partes.map((p) => p.y1)) + pad;
  const W = x1 - x0 + 1, H = y1 - y0 + 1, a = new Uint8Array(W * H), mio = new Uint8Array(W * H);
  for (const p of partes) for (const q of p.px) mio[(((q / w) | 0) - y0) * W + (q % w) - x0] = 1;
  // soft edge: pixels next to the letter that don't belong to another
  const ajeno = (X, Y) => { const gx = X + x0, gy = Y + y0; return gx < 0 || gy < 0 || gx >= w || gy >= pag.h || pag.bin[gy * w + gx]; };
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const q = Y * W + X;
    if (!mio[q]) {
      if (ajeno(X, Y)) continue;
      let v = 0;
      for (let dy = -1; dy <= 1 && !v; dy++) for (let dx = -1; dx <= 1; dx++) { const nx = X + dx, ny = Y + dy; if (nx >= 0 && ny >= 0 && nx < W && ny < H && mio[ny * W + nx]) { v = 1; break; } }
      if (!v) continue;
    }
    a[q] = Math.round(255 * A[(Y + y0) * w + X + x0]);
  }
  const cx = s.ps.reduce((t, p) => t + p.cx, 0) / s.ps.length;
  return { w: W, h: H, a, base: l.P.R.base(cx) - y0, izq: s.x0 - x0, der: s.x1 - x0 };
}

/* lineas: output of procesar(). Returns { letras:[{ch, conf, w,h,a,base,izq,der,ppe}], porRevisar:[...], cuenta } */
export function seleccionar(lineas, clases, { maximo = 12 } = {}) {
  const todas = [], vistas = new Set(clases);
  for (const l of lineas) {
    repartirMarcas(l);
    const xh = l.pag.xh, alt = l.seg.filter((s) => BAJAS.includes(s.ch) && s.conf > 0.3).map((s) => { const g = l.P.gr[s.k]; return g.up; });
    l.xh = xh * (alt.length >= 5 ? Math.max(0.75, Math.min(1.5, mediana(alt))) : 1);
    const idx = new Map(clases.map((c, i) => [c, i + 1]));
    l.seg.forEach((s, i) => {
      const g = l.P.gr[s.k], b = base(s.ch), P = (c) => { const y = idx.get(c); return y ? l.probs[s.k * l.K + y] : 0; };
      // í = i with a different mark: the network may hesitate between them, but the mark settles it
      let conf = s.conf;
      if (b !== s.ch) conf = s.marcas.length ? Math.max(conf, P(s.ch) + P(b) * 0.9) : conf * 0.3;
      if (s.ch === 'í') {
        // a real accent (elongated), not the dot of an i
        const m = s.marcas[0], lar = m ? Math.hypot(m.x1 - m.x0 + 1, m.y1 - m.y0 + 1) / l.xh : 0;
        conf = lar > 0.48 ? P('í') + P('i') : 0;
      }
      if ('ij'.includes(s.ch) && !s.marcas.length) conf *= 0.35;
      // it is trusted more if the neighbours fit too, and if no stroke had to be cut
      const v = [l.seg[i - 1], l.seg[i + 1]].filter(Boolean).map((q) => q.conf), vec = v.length ? v.reduce((a, c) => a + c, 0) / v.length : 0.5;
      const cortes = (s.ps[0].corteI > 0) + (s.ps[s.ps.length - 1].corteD > 0);
      s.nota = conf + 0.12 * vec - 0.07 * cortes;
      s.confF = conf; s.vec = vec; s.g = g; s.rel = l.xh / xh;
      todas.push({ l, s });
    });
  }
  const por = new Map();
  for (const t of todas) { if (!por.has(t.s.ch)) por.set(t.s.ch, []); por.get(t.s.ch).push(t); }
  const letras = [], porRevisar = [], cuenta = {};
  const sacar = ({ l, s }) => ({ ch: s.ch, conf: +s.confF.toFixed(3), foto: l.f, ...recorte(l, s), ppe: l.xh * 2 });
  for (const [ch, v] of por) {
    if (':;'.includes(ch)) continue; // they are put together from the user's full stop and comma (below)
    v.sort((a, b) => b.s.nota - a.s.nota);
    const conocida = vistas.has(ch);
    // drop odd sizes: with many samples, anything far from the typical size is suspicious
    const an = mediana(v.map((t) => t.s.g.an / t.s.rel)), al = mediana(v.map((t) => (t.s.g.up + t.s.g.dn) / t.s.rel));
    const normal = (t) => v.length < 6 || (Math.abs(Math.log(t.s.g.an / t.s.rel / an)) < 0.62 && Math.abs(Math.log((t.s.g.up + t.s.g.dn) / t.s.rel / al)) < 0.4);
    const buenas = conocida ? v.filter((t) => t.s.confF >= 0.5 && t.s.confF > t.s.rivalP && normal(t)) : [];
    // variety: spreads the choice among the best, not just the first 12 that are nearly the same
    const top = buenas.slice(0, Math.max(maximo, Math.min(buenas.length, maximo * 2))), eleg = [];
    for (let i = 0; i < Math.min(maximo, top.length); i++) eleg.push(top[Math.floor((i * top.length) / Math.min(maximo, top.length))]);
    eleg.forEach((t) => letras.push(sacar(t)));
    const usadas = new Set(eleg);
    if (eleg.length < 4) v.filter((t) => !usadas.has(t) && normal(t)).slice(0, 7).forEach((t) => porRevisar.push({ ...sacar(t), faltan: 6 - eleg.length }));
    cuenta[ch] = { vistas: v.length, buenas: buenas.length, elegidas: eleg.length };
  }
  dosPuntos(letras);
  componer(letras, porRevisar, todas);
  return { letras, porRevisar, cuenta };
}

/* accented vowels that don't appear in the photos: the user's letter + one of their accents */
function componer(letras, porRevisar, todas) {
  const hay = new Set([...letras, ...porRevisar].map((g) => g.ch));
  const tildes = todas.filter((t) => 'éóáú'.includes(t.s.ch) && t.s.marcas.length && t.s.confF > 0.5).sort((a, b) => b.s.nota - a.s.nota).slice(0, 6);
  if (!tildes.length) return;
  for (const ch of 'áéíóúÁÉÍÓÚ') {
    if (hay.has(ch)) continue;
    const de = letras.filter((g) => g.ch === base(ch)).slice(0, 4);
    de.forEach((g, i) => {
      if (ch === 'í') return; // the i already has its dot
      const { l, s } = tildes[i % tildes.length], m = s.marcas[0], k = g.ppe / (l.xh * 2), mw = Math.max(1, Math.round((m.x1 - m.x0 + 1) * k)), mh = Math.max(1, Math.round((m.y1 - m.y0 + 1) * k));
      const hueco = Math.round(g.ppe * 0.07), sube = mh + hueco, izq = Math.max(0, Math.round((mw - (g.der - g.izq)) / 2)), W = Math.max(g.w + izq, mw + izq), H = g.h + sube, a = new Uint8Array(W * H);
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) a[(y + sube) * W + x + izq] = g.a[y * g.w + x];
      const x0 = Math.max(0, Math.min(W - mw, Math.round(izq + (g.izq + g.der) / 2 - mw / 2 + g.ppe * 0.04))), w = l.pag.w, mio = new Set(m.px);
      for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) { const q = (m.y0 + Math.floor(y / k)) * w + m.x0 + Math.floor(x / k); if (mio.has(q)) a[y * W + x + x0] = Math.max(a[y * W + x + x0], Math.round(255 * l.pag.A[q])); }
      letras.push({ ...g, ch, w: W, h: H, a, base: g.base + sube, izq: g.izq + izq, der: g.der + izq, compuesta: true });
    });
  }
}

/* ":" and ";" = the user's full stop above their full stop or comma */
function dosPuntos(letras) {
  const p = letras.filter((g) => g.ch === '.');
  if (p.length < 2) return;
  for (const [ch, de] of [[':', p], [';', letras.filter((g) => g.ch === ',')]])
    de.slice(0, 6).forEach((g, i) => {
      const q = p[(i * 5 + 1) % p.length], k = g.ppe / q.ppe, sube = Math.round(g.ppe * (0.36 + 0.02 * (i % 3)));
      const w2 = Math.max(1, Math.round(q.w * k)), h2 = Math.max(1, Math.round(q.h * k));
      // coordinates with the origin on the baseline and at the centre of each sign
      const cx = (g.izq + g.der) / 2, qx = ((q.izq + q.der) / 2) * k, dx = Math.round(cx - qx + (ch === ';' ? g.ppe * 0.04 : 0)), dy = Math.round(g.base - sube - q.base * k);
      const mx = Math.min(0, dx), my = Math.min(0, dy), W = Math.max(g.w, dx + w2) - mx, H = Math.max(g.h, dy + h2) - my, a = new Uint8Array(W * H);
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) a[(y - my) * W + x - mx] = g.a[y * g.w + x];
      for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const o = (y + dy - my) * W + x + dx - mx; a[o] = Math.max(a[o], q.a[Math.min(q.h - 1, Math.floor(y / k)) * q.w + Math.min(q.w - 1, Math.floor(x / k))]); }
      letras.push({ ...g, ch, w: W, h: H, a, base: g.base - my, izq: g.izq - mx, der: g.der - mx, compuesta: true });
    });
}
