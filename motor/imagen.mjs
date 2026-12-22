// Caligrabot · motor: de la foto a renglones y trazos. Solo números, sin navegador.
import zlib from 'node:zlib';

export const mediana = (a) => {
  if (!a.length) return 0;
  const s = Float64Array.from(a).sort();
  return s[s.length >> 1];
};
const cuantil = (a, q) => {
  if (!a.length) return 0;
  const s = Float64Array.from(a).sort();
  return s[Math.min(s.length - 1, Math.floor(s.length * q))];
};

/* divide entre el fondo local (percentil 90 por bloques): 1 = papel, 0 = tinta */
export function normalizar(g, w, h, B = 48) {
  const bw = Math.ceil(w / B), bh = Math.ceil(h / B), bg = new Float32Array(bw * bh), hist = new Uint32Array(256);
  for (let by = 0; by < bh; by++)
    for (let bx = 0; bx < bw; bx++) {
      hist.fill(0);
      let n = 0;
      for (let y = by * B; y < Math.min(h, by * B + B); y += 2)
        for (let x = bx * B; x < Math.min(w, bx * B + B); x += 2) { hist[g[y * w + x]]++; n++; }
      let cum = 0, v = 255;
      for (let k = 0; k < 256; k++) { cum += hist[k]; if (cum >= 0.9 * n) { v = k; break; } }
      bg[by * bw + bx] = v;
    }
  const bg2 = new Float32Array(bw * bh);
  for (let by = 0; by < bh; by++)
    for (let bx = 0; bx < bw; bx++) {
      let m = 40;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const X = bx + dx, Y = by + dy;
          if (X >= 0 && Y >= 0 && X < bw && Y < bh) m = Math.max(m, bg[Y * bw + X]);
        }
      bg2[by * bw + bx] = m;
    }
  const out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = Math.min(bh - 1, Math.max(0, y / B - 0.5)), y0 = fy | 0, y1 = Math.min(bh - 1, y0 + 1), ty = fy - y0;
    for (let x = 0; x < w; x++) {
      const fx = Math.min(bw - 1, Math.max(0, x / B - 0.5)), x0 = fx | 0, x1 = Math.min(bw - 1, x0 + 1), tx = fx - x0;
      const b = (bg2[y0 * bw + x0] * (1 - tx) + bg2[y0 * bw + x1] * tx) * (1 - ty) + (bg2[y1 * bw + x0] * (1 - tx) + bg2[y1 * bw + x1] * tx) * ty;
      out[y * w + x] = Math.min(1, g[y * w + x] / b);
    }
  }
  return out;
}
export const alfa = (r) => (r >= 0.78 ? 0 : r <= 0.36 ? 1 : (0.78 - r) / 0.42);

/* manchas de tinta conectadas; cada una guarda sus píxeles */
export function manchas(bin, w, h) {
  const visto = new Uint8Array(w * h), pila = new Int32Array(w * h), out = [];
  for (let i = 0; i < w * h; i++) {
    if (!bin[i] || visto[i]) continue;
    let sp = 0, n = 0;
    const ini = [];
    pila[sp++] = i; visto[i] = 1;
    while (sp) {
      const p = pila[--sp], x = p % w, y = (p / w) | 0;
      ini.push(p); n++;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          const q = ny * w + nx;
          if (bin[q] && !visto[q]) { visto[q] = 1; pila[sp++] = q; }
        }
    }
    out.push(medir(Int32Array.from(ini), w));
  }
  return out;
}
export function medir(px, w) {
  let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1, sx = 0, sy = 0;
  for (const p of px) {
    const x = p % w, y = (p / w) | 0;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    sx += x; sy += y;
  }
  return { px, x0, y0, x1, y1, area: px.length, cx: sx / px.length, cy: sy / px.length };
}

const interp = (pts, x) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++)
    if (x <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + ((d - b) * (x - a)) / (c - a); }
  return pts[pts.length - 1][1];
};

function suavizar(a, r) {
  const o = new Float32Array(a.length);
  let s = 0;
  for (let i = 0; i < a.length + r; i++) {
    if (i < a.length) s += a[i];
    if (i - 2 * r - 1 >= 0) s -= a[i - 2 * r - 1];
    if (i - r >= 0 && i - r < a.length) o[i - r] = s / (2 * r + 1);
  }
  return o;
}

/* sigue cada renglón de izquierda a derecha aunque vaya torcido */
function buscarRenglones(cs, w, h, mh) {
  const S = Math.max(4, Math.min(14, Math.round(w / (mh * 9)))), SW = w / S;
  const prof = Array.from({ length: S }, () => new Float32Array(h));
  for (const c of cs) for (const p of c.px) prof[Math.min(S - 1, ((p % w) / SW) | 0)][(p / w) | 0]++;
  const rad = Math.max(2, Math.round(mh * 0.3)), sp = prof.map((p) => suavizar(suavizar(p, rad), rad));
  let P = mh * 2, mejor = -Infinity;
  for (let lag = Math.round(mh * 1.1); lag <= mh * 5; lag++) {
    let ac = 0;
    for (const p of sp) for (let y = 0; y + lag < h; y += 2) ac += p[y] * p[y + lag];
    ac /= Math.pow(lag, 0.15);
    if (ac > mejor) { mejor = ac; P = lag; }
  }
  const win = Math.max(2, Math.round(P * 0.35));
  const picos = sp.map((p) => {
    let mx = 0;
    for (const v of p) if (v > mx) mx = v;
    const o = [];
    for (let y = 1; y < h - 1; y++) {
      if (p[y] < mx * 0.12 || p[y] < 0.5) continue;
      let ok = true;
      for (let k = Math.max(0, y - win); k <= Math.min(h - 1, y + win); k++) if (p[k] > p[y] || (p[k] === p[y] && k < y)) { ok = false; break; }
      if (ok) o.push(y);
    }
    return o;
  });
  let tr = [];
  for (let s = 0; s < S; s++) {
    const xs = (s + 0.5) * SW, cand = [], uso = new Set(), hecho = new Set();
    for (const t of tr) {
      if (s - t.last > 2) continue;
      const n = t.pts.length, [lx, ly] = t.pts[n - 1];
      const m = n >= 2 ? Math.max(-0.08, Math.min(0.08, (ly - t.pts[n - 2][1]) / (lx - t.pts[n - 2][0]))) : 0;
      for (const y of picos[s]) cand.push({ t, y, d: Math.abs(y - ly - m * (xs - lx)) });
    }
    cand.sort((a, b) => a.d - b.d);
    for (const c of cand) {
      if (c.d > P * 0.45 || hecho.has(c.t) || uso.has(c.y)) continue;
      c.t.pts.push([xs, c.y]); c.t.last = s; hecho.add(c.t); uso.add(c.y);
    }
    for (const y of picos[s]) if (!uso.has(y)) tr.push({ pts: [[xs, y]], last: s });
  }
  tr.sort((a, b) => a.pts[0][0] - b.pts[0][0]);
  for (let cambio = true; cambio; ) {
    cambio = false;
    fuera: for (const a of tr)
      for (const b of tr) {
        if (a === b || b.pts[0][0] <= a.pts[a.pts.length - 1][0]) continue;
        if (Math.abs(interp(a.pts, b.pts[0][0]) - b.pts[0][1]) < P * 0.3) { a.pts.push(...b.pts); tr = tr.filter((t) => t !== b); cambio = true; break fuera; }
      }
  }
  return { tr, P };
}

/* foto (gris 0-255) → { w, h, A (alfa de tinta), xh, trazo, sl, girada, renglones:[{base(x), marcas, prims}] } */
export function analizar(g, w, h, girada = false) {
  const r = normalizar(g, w, h), bin = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) bin[i] = r[i] < 0.64 ? 1 : 0;
  // fuera el borde de la hoja y la mesa: manchas grandes que tocan el borde de la foto
  for (const c of manchas(bin, w, h))
    if ((c.x0 <= 2 || c.y0 <= 2 || c.x1 >= w - 3 || c.y1 >= h - 3) && (c.x1 - c.x0 > w * 0.08 || c.y1 - c.y0 > h * 0.05)) for (const p of c.px) bin[p] = 0;
  // fuera líneas impresas y márgenes (trazos rectos larguísimos)
  const barrer = (n, m, at, lim) => {
    for (let a = 0; a < n; a++) {
      let s = -1;
      for (let b = 0; b <= m; b++) {
        const on = b < m && bin[at(a, b)];
        if (on && s < 0) s = b;
        if (!on && s >= 0) { if (b - s > lim) for (let k = s; k < b; k++) bin[at(a, k)] = 0; s = -1; }
      }
    }
  };
  barrer(h, w, (y, x) => y * w + x, w * 0.12);
  barrer(w, h, (x, y) => y * w + x, h * 0.12);
  let todas = manchas(bin, w, h).filter((c) => c.area >= 6 && c.y1 - c.y0 < h * 0.25 && c.x1 - c.x0 < w * 0.35 &&
    !((c.x0 <= 2 || c.y0 <= 2 || c.x1 >= w - 3 || c.y1 >= h - 3) && c.area > 60 && (c.y1 - c.y0 > h * 0.03 || c.x1 - c.x0 > w * 0.06)));
  // borde de la hoja: palos rectos y finos pegados al margen de la foto
  todas = todas.filter((c) => {
    const an = c.x1 - c.x0 + 1, al = c.y1 - c.y0 + 1;
    const borde = c.x0 < w * 0.02 || c.x1 > w * 0.985 || c.y0 < h * 0.012 || c.y1 > h * 0.988;
    return !(borde && (al > an * 3.5 && al > h * 0.005 || an > al * 4 && an > w * 0.012));
  });
  const grandes = todas.filter((c) => c.area >= 25);
  if (grandes.length < 3) return { w, h, renglones: [], girada };
  const mh = mediana(grandes.map((c) => c.y1 - c.y0 + 1));
  const { tr, P } = buscarRenglones(todas, w, h, mh);
  tr.sort((a, b) => interp(a.pts, w / 2) - interp(b.pts, w / 2));
  const L = tr.map((t) => ({ pts: t.pts, cs: [] }));
  const cerca = (x, y) => { let b = null, bd = Infinity; for (const l of L) { const d = Math.abs(y - interp(l.pts, x)); if (d < bd) { bd = d; b = l; } } return bd < P * 0.85 ? b : null; };
  const sueltas = [];
  for (const c of todas) {
    // letras de dos renglones que se tocan: se reparten sus píxeles entre los renglones
    if (c.y1 - c.y0 > P * 1.35) {
      const por = new Map();
      for (const p of c.px) { const l = cerca(p % w, (p / w) | 0); if (l) { if (!por.has(l)) por.set(l, []); por.get(l).push(p); } }
      for (const [l, px] of por) if (px.length >= 12) l.cs.push(medir(Int32Array.from(px), w));
      continue;
    }
    // comas, puntos y tildes entre dos renglones: van con la letra que tienen más cerca
    const l = cerca(c.cx, c.cy), peq = Math.max(c.y1 - c.y0, c.x1 - c.x0) < mh * 0.8 && c.area < mh * mh * 0.22;
    if (peq && (!l || Math.abs(c.cy - interp(l.pts, c.cx)) > P * 0.27)) { sueltas.push(c); continue; }
    if (l) { l.cs.push(c); c.l = l; }
  }
  const conL = todas.filter((c) => c.l);
  for (const c of sueltas) {
    let b = null, bd = Infinity;
    for (const o of conL) {
      const dx = Math.max(0, o.x0 - c.x1, c.x0 - o.x1), dy = Math.max(0, o.y0 - c.y1, c.y0 - o.y1);
      if (dx > mh * 1.5 || dy > mh * 1.6) continue;
      // lo que está debajo de una letra (coma, punto) solo puede bajar un poco; una tilde puede ir algo más arriba
      const d = Math.hypot(dx, dy * (c.cy > o.cy ? 1.5 : 1)) + 0.35 * Math.abs(c.cy - interp(o.l.pts, c.cx));
      if (d < bd) { bd = d; b = o.l; }
    }
    (b || cerca(c.cx, c.cy))?.cs.push(c);
  }
  const vivos = L.filter((l) => l.cs.filter((c) => c.area >= 25).length >= 2);
  // ¿boca abajo? puntos y tildes deben quedar encima del renglón
  if (!girada) {
    let arriba = 0, abajo = 0;
    for (const l of vivos) for (const c of l.cs) {
      if (c.area >= 25 && c.y1 - c.y0 + 1 > mh * 0.45) continue;
      const d = c.cy - interp(l.pts, c.cx);
      if (d < -mh * 0.45) arriba++; else if (d > mh * 0.45) abajo++;
    }
    if (abajo > arriba * 1.5 && abajo >= 10) return analizar(Uint8Array.from(g).reverse(), w, h, true);
  }
  // grosor del trazo
  const tramos = [];
  for (let y = 0; y < h; y += 3) { let s = 0; for (let x = 0; x < w; x++) { if (bin[y * w + x]) s++; else { if (s && s < 40) tramos.push(s); s = 0; } } }
  const trazo = Math.max(2, mediana(tramos));
  // altura de la x: moda de las alturas de manchas medianas
  const hs = grandes.map((c) => c.y1 - c.y0 + 1).filter((v) => v > trazo * 2.2 && v < mh * 3);
  let xh = mh, vot = -1;
  for (let v = Math.round(mh * 0.5); v <= mh * 1.5; v++) { let n = 0; for (const q of hs) n += Math.exp(-(((q - v) / (mh * 0.12)) ** 2)); if (n > vot) { vot = n; xh = v; } }
  const A = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) A[i] = alfa(r[i]);
  // inclinación de la letra (toda la hoja)
  let sl = 0, ms = -1;
  for (let s = -0.3; s <= 0.61; s += 0.05) {
    let sc = 0;
    for (const l of vivos) {
      const cols = new Float32Array(w + 400);
      for (const c of l.cs) { const b = c.y1; for (const p of c.px) { const u = Math.round((p % w) - s * (b - ((p / w) | 0))) + 200; cols[u]++; } }
      for (const v of cols) sc += v * v;
    }
    if (sc > ms) { ms = sc; sl = s; }
  }
  const pag = { w, h, A, bin, xh, trazo, sl, P, girada, renglones: [] };
  for (const l of vivos) { const R = renglon(pag, l); if (R.prims.length) pag.renglones.push(R); }
  return pag;
}

/* línea base local + trazos cortables + marcas (puntos, tildes) */
function renglon(pag, l) {
  const { w, xh, trazo, sl } = pag;
  const cuerpo = l.cs.filter((c) => { const a = c.y1 - c.y0 + 1; return a > xh * 0.6 && a < xh * 2.4 && c.x1 - c.x0 < xh * 4; });
  const obs = cuerpo.map((c) => [c.cx, c.y1 - interp(l.pts, c.cx)]);
  const medLoc = (x) => {
    if (!obs.length) return xh * 0.5;
    let rad = xh * 5, v = [];
    while (v.length < Math.min(5, obs.length)) { v = obs.filter((o) => Math.abs(o[0] - x) < rad); rad *= 1.5; }
    return cuantil(v.map((o) => o[1]), 0.45);
  };
  const pasos = [];
  for (let x = 0; x <= w; x += xh * 2) pasos.push([x, medLoc(x) + interp(l.pts, x)]);
  // suaviza la línea base
  const base2 = pasos.map((p, i) => [p[0], (pasos[Math.max(0, i - 1)][1] + 2 * p[1] + pasos[Math.min(pasos.length - 1, i + 1)][1]) / 4]);
  const base = (x) => interp(base2, x);

  const marcas = [], prims = [];
  for (const c of l.cs) {
    const b = base(c.cx), an = c.x1 - c.x0 + 1, al = c.y1 - c.y0 + 1;
    if (c.y1 < b - xh * 0.72 && al < xh * 0.95 && an < xh * 1.1 && c.area < xh * xh * 0.4) { marcas.push(c); continue; }
    // tachón: mancha grande y muy densa
    const dens = c.area / (an * al);
    c.tachon = (an > xh * 1.5 && al > xh * 0.8 && c.area > trazo * xh * 9 && dens > 0.38) || (an > xh * 3.2 && al < xh * 0.9);
    prims.push(...cortar(pag, c, b));
  }
  prims.sort((a, b) => a.ux - b.ux);
  prims.forEach((p, i) => (p.i = i));
  return { base, marcas, prims, x0: Math.min(...l.cs.map((c) => c.x0)), x1: Math.max(...l.cs.map((c) => c.x1)), cs: l.cs };
}

/* corta una mancha por los puntos donde solo cruza un trazo fino (enlaces entre letras) */
let CID = 1;
function cortar(pag, c, b) {
  const { w, xh, trazo, sl } = pag, id = CID++;
  const U = (p) => (p % w) - sl * (b - ((p / w) | 0));
  let lo = Infinity, hi = -Infinity;
  for (const p of c.px) { const u = U(p); if (u < lo) lo = u; if (u > hi) hi = u; }
  const n = Math.floor(hi - lo) + 1, an = n;
  const fin = (m, corteI, corteD) => {
    let u0 = Infinity, u1 = -Infinity;
    for (const p of m.px) { const u = U(p); if (u < u0) u0 = u; if (u > u1) u1 = u; }
    return { ...m, u0, u1, ux: (u0 + u1) / 2, mancha: id, corteI, corteD, tachon: c.tachon };
  };
  if (an < xh * 0.75 || c.tachon) return [fin(c, 0, 0)];
  const col = new Float32Array(n), top = new Float32Array(n).fill(1e9), bot = new Float32Array(n).fill(-1);
  for (const p of c.px) { const k = Math.floor(U(p) - lo), y = (p / w) | 0; col[k]++; if (y < top[k]) top[k] = y; if (y > bot[k]) bot[k] = y; }
  const s = suavizar(col, 1), cand = [];
  const R = Math.max(2, Math.round(xh * 0.16));
  for (let k = Math.round(xh * 0.18); k < n - xh * 0.18; k++) {
    if (s[k] > trazo * 2.3) continue;
    let min = true;
    for (let q = Math.max(0, k - R); q <= Math.min(n - 1, k + R); q++) if (s[q] < s[k] || (s[q] === s[k] && q < k)) { min = false; break; }
    if (min) cand.push({ k, c: s[k] / trazo });
  }
  // en trozos muy anchos sin mínimos claros se fuerza algún corte por donde menos tinta haya
  let ant = 0;
  const ext = [];
  for (const q of [...cand, { k: n }]) {
    while (q.k - ant > xh * 1.7) {
      let mk = -1, mv = Infinity;
      for (let k = Math.round(ant + xh * 0.55); k < Math.min(q.k - xh * 0.4, ant + xh * 1.4); k++) if (s[k] < mv) { mv = s[k]; mk = k; }
      if (mk < 0) break;
      ext.push({ k: mk, c: mv / trazo }); ant = mk;
    }
    ant = q.k;
  }
  const cs = [...cand, ...ext].sort((a, b) => a.k - b.k);
  if (!cs.length) return [fin(c, 0, 0)];
  const lim = cs.map((q) => q.k), part = Array.from({ length: cs.length + 1 }, () => []);
  for (const p of c.px) { const k = U(p) - lo; let i = 0; while (i < lim.length && k >= lim[i]) i++; part[i].push(p); }
  const out = [];
  part.forEach((px, i) => { if (px.length >= 4) out.push(fin(medir(Int32Array.from(px), w), i ? cs[i - 1].c : 0, i < cs.length ? cs[i].c : 0)); });
  return out;
}

/* ---------- PNG en escala de grises ---------- */
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function png(px, w, h, canales = 1) {
  const tipo = { 1: 0, 2: 4, 3: 2 }[canales], fila = w * canales, raw = Buffer.alloc((fila + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(px.buffer, px.byteOffset + y * fila, fila).copy(raw, y * (fila + 1) + 1);
  const trozo = (t, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = tipo;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), trozo('IHDR', ih), trozo('IDAT', zlib.deflateSync(raw)), trozo('IEND', Buffer.alloc(0))]);
}

/* renglón limpio y enderezado, para que lo lean los modelos. alto = px que medirá la «x» */
export function dibujarRenglon(pag, R, alto = 30) {
  const { w, h, A, xh } = pag, k = alto / xh, m = xh * 0.8;
  const x0 = Math.max(0, R.x0 - m), x1 = Math.min(w - 1, R.x1 + m), W = Math.ceil((x1 - x0) * k);
  let up = xh * 1.6, dn = xh * 0.7;
  for (const c of R.cs) { const b = R.base(c.cx); up = Math.max(up, Math.min(xh * 3.2, b - c.y0)); dn = Math.max(dn, Math.min(xh * 1.9, c.y1 - b)); }
  up += xh * 0.4; dn += xh * 0.4;
  const H = Math.ceil((up + dn) * k);
  // solo la tinta de este renglón (con un pequeño halo)
  const ax = Math.floor(x0), aw = Math.ceil(x1) - ax + 1;
  const mio = new Uint8Array(aw * h);
  for (const c of R.cs) for (const p of c.px) {
    const x = (p % w) - ax, y = (p / w) | 0;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && X < aw && Y >= 0 && Y < h) mio[Y * aw + X] = 1; }
  }
  const val = (X, Y) => { if (X < 0 || Y < 0 || X >= w || Y >= h) return 0; const q = X - ax; return q >= 0 && q < aw && mio[Y * aw + q] ? A[Y * w + X] : 0; };
  const out = new Uint8Array(W * H).fill(255);
  for (let X = 0; X < W; X++) {
    const sx = x0 + X / k, b = R.base(sx), xi = Math.floor(sx), tx = sx - xi;
    for (let Y = 0; Y < H; Y++) {
      const sy = b - up + Y / k, yi = Math.floor(sy), ty = sy - yi;
      const v = (val(xi, yi) * (1 - tx) + val(xi + 1, yi) * tx) * (1 - ty) + (val(xi, yi + 1) * (1 - tx) + val(xi + 1, yi + 1) * tx) * ty;
      if (v > 0.02) out[Y * W + X] = Math.round(255 - 235 * Math.min(1, v));
    }
  }
  return { px: out, w: W, h: H };
}
