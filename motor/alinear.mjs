// Caligrabot · engine: shares out the strokes of each line among the letters of its text.
// First pass by size; then it learns the person's handwriting (small network) and shares them out again.

const TILDE = 'ijáéíóúüñÁÉÍÓÚÑ¿';
const ANCHO = { m: 1.5, w: 1.5, M: 1.5, W: 1.6, l: 0.25, i: 0.22, j: 0.45, r: 0.65, s: 0.65, t: 0.7, f: 0.75, e: 0.8, c: 0.7, I: 0.5, '1': 0.45, í: 0.25 };
/* typical [width, rise, drop] in x-heights */
function geom(ch) {
  const b = ch.normalize('NFD')[0];
  if (ch === '.') return [0.2, 0.2, 0]; if (ch === ',') return [0.25, 0.2, 0.35]; if (ch === ';') return [0.25, 0.9, 0.35];
  if (ch === ':') return [0.22, 0.9, 0]; if (ch === '-') return [0.6, 0.6, -0.4]; if (ch === '?') return [0.75, 1.6, 0.1]; if (ch === '¿') return [0.6, 1, 0.5];
  if (ch === '!' ) return [0.2, 1.7, 0]; if (ch === '¡') return [0.2, 1, 0.6]; if (ch === '(' || ch === ')') return [0.4, 1.7, 0.4]; if (ch === '/') return [0.9, 1.9, 0.2];
  const w = ANCHO[b] ?? (/[A-Z]/.test(b) ? 1.15 : 0.9);
  if (/[A-Z0-9]/.test(b)) return [w, 1.75, 0];
  if (b === 't') return [w, 1.5, 0];
  if ('bdfhkl'.includes(b)) return [w, 1.85, 0];
  if ('gyqj'.includes(b)) return [w, 1, 0.8];
  if (b === 'p') return [w, 1.1, 0.5];
  return [w, 1, 0];
}
const G = new Map(), geo = (c) => { if (!G.has(c)) G.set(c, geom(c)); return G.get(c); };
function costeGeo(ch, g) {
  const [w, up, dn] = geo(ch), q = (v, s) => Math.min(9, (v / s) ** 2) / 2;
  let c = q(g.an - w, 0.18 + 0.28 * w) + q(g.up - up, 0.32) + q(g.dn - dn, 0.28);
  const t = TILDE.includes(ch);
  if (t && !g.marca) c += 1.2; else if (!t && g.marca > 0.6) c += 0.6;
  return c;
}

/* ---------- features of a group of strokes ---------- */
const GX = 18, GY = 22, BX = 10, BY = 10;
export const NF = GX * GY + BX * BY + 8;
function rasgos(pag, R, ps, out, o) {
  const { w, A, xh, sl } = pag;
  let u0 = Infinity, u1 = -Infinity, y0 = 1e9, y1 = -1e9, cx = 0;
  for (const p of ps) { u0 = Math.min(u0, p.u0); u1 = Math.max(u1, p.u1); y0 = Math.min(y0, p.y0); y1 = Math.max(y1, p.y1); cx += p.cx; }
  const b = R.base(cx / ps.length), um = (u0 + u1) / 2, cw = xh * 3 / GX, chh = xh * 3.4 / GY, top = b - 2.3 * xh;
  const bw = Math.max(u1 - u0 + 1, xh * 0.5), bh = Math.max(y1 - y0 + 1, xh * 0.5), bx0 = um - bw / 2, by0 = (y0 + y1) / 2 - bh / 2;
  let tinta = 0;
  const poner = (off, nx, ny, fx, fy, v) => {
    const x = Math.floor(fx), y = Math.floor(fy), tx = fx - x, ty = fy - y;
    if (x >= 0 && x < nx && y >= 0 && y < ny) out[off + y * nx + x] += v * (1 - tx) * (1 - ty);
    if (x + 1 >= 0 && x + 1 < nx && y >= 0 && y < ny) out[off + y * nx + x + 1] += v * tx * (1 - ty);
    if (x >= 0 && x < nx && y + 1 >= 0 && y + 1 < ny) out[off + (y + 1) * nx + x] += v * (1 - tx) * ty;
    if (x + 1 >= 0 && x + 1 < nx && y + 1 >= 0 && y + 1 < ny) out[off + (y + 1) * nx + x + 1] += v * tx * ty;
  };
  const e1 = 1.6 / (cw * chh), e2 = 1.3 / Math.max(1, (bw / BX) * (bh / BY)), o2 = o + GX * GY;
  for (const p of ps) for (const q of p.px) {
    const x = q % w, y = (q / w) | 0, v = A[q], u = x - sl * (b - y);
    tinta += v;
    poner(o, GX, GY, (u - um) / cw + GX / 2 - 0.5, (y - top) / chh - 0.5, v * e1);
    poner(o2, BX, BY, ((u - bx0) / bw) * BX - 0.5, ((y - by0) / bh) * BY - 0.5, v * e2);
  }
  for (let i = o; i < o2 + BX * BY; i++) if (out[i] > 1.3) out[i] = 1.3;
  // dot or accent on top
  let marca = 0, md = 0;
  for (const k of R.marcas) {
    const du = (k.cx - sl * (b - k.cy) - um) / xh, lim = 0.55 + (u1 - u0) / xh / 2;
    if (Math.abs(du) < lim) { const f = 1 - Math.abs(du) / lim * 0.6; if (f > marca) { marca = f; md = (k.x1 - k.x0 + 1) / xh; } }
  }
  const g = { an: (u1 - u0 + 1) / xh, up: (b - y0) / xh, dn: (y1 - b) / xh, marca };
  const f = o2 + BX * BY;
  out[f] = g.an; out[f + 1] = g.up; out[f + 2] = g.dn; out[f + 3] = Math.min(2, tinta / (xh * pag.trazo * 4)); out[f + 4] = marca; out[f + 5] = md;
  out[f + 6] = Math.min(3, ps.length / 2); out[f + 7] = Math.min(2, (y1 - y0 + 1) / (u1 - u0 + 1) / 2);
  return g;
}

/* all the possible groups of consecutive strokes in a line */
const MAXG = 7;
export function prepararRenglon(pag, R) {
  const N = R.prims.length, gr = [], idx = new Int32Array(N * MAXG).fill(-1);
  for (let i = 0; i < N; i++) {
    let u0 = Infinity, u1 = -Infinity;
    for (let g = 0; g < MAXG && i + g < N; g++) {
      const p = R.prims[i + g];
      if (p.tachon) break;
      u0 = Math.min(u0, p.u0); u1 = Math.max(u1, p.u1);
      if (g && u1 - u0 > pag.xh * 2.7) break;
      idx[i * MAXG + g] = gr.length;
      gr.push({ i, n: g + 1 });
    }
  }
  const F = new Float32Array(gr.length * NF);
  gr.forEach((q, k) => Object.assign(q, rasgos(pag, R, R.prims.slice(q.i, q.i + q.n), F, k * NF)));
  // gaps and cost of separating neighbouring strokes
  const hueco = new Float32Array(N + 1), corte = new Float32Array(N + 1);
  let der = -Infinity;
  for (let i = 1; i < N; i++) {
    der = Math.max(der, R.prims[i - 1].u1);
    hueco[i] = (R.prims[i].u0 - der) / pag.xh;
    corte[i] = R.prims[i].mancha === R.prims[i - 1].mancha ? 0.25 + 0.35 * Math.max(0, R.prims[i].corteI - 0.9) : 0;
  }
  const tam = R.prims.map((p) => p.area / (pag.xh * pag.trazo));
  return { R, N, gr, idx, F, hueco, corte, tam };
}

/* text → list of letters with "there is a space before" */
export function letrasDe(texto) {
  const out = [];
  let esp = false;
  for (const ch of texto.normalize('NFC')) {
    if (/\s/.test(ch)) { esp = out.length > 0; continue; }
    if ('"\'“”«»´`'.includes(ch)) continue; // quotation marks: they go above, they aren't strokes of the line
    out.push({ ch, esp }); esp = false;
  }
  return out;
}

/* best assignment of strokes to letters. emis(letter, group) → cost */
export function repartir(P, letras, emis) {
  const M = letras.length, N = P.N, INF = 1e15;
  if (!M || !N) return { coste: INF, seg: [] };
  const D = new Float64Array((M + 1) * (N + 1)).fill(INF), op = new Int8Array((M + 1) * (N + 1));
  const at = (i, j) => i * (N + 1) + j;
  D[0] = 0;
  const saltoL = 6.5;
  for (let i = 0; i <= M; i++)
    for (let j = 0; j <= N; j++) {
      const d = D[at(i, j)];
      if (d >= INF) continue;
      if (j < N) { // leftover stroke
        const c = d + (P.R.prims[j].tachon ? 0.3 : 0.8 + Math.min(5, 1.6 * P.tam[j]));
        if (c < D[at(i, j + 1)]) { D[at(i, j + 1)] = c; op[at(i, j + 1)] = -1; }
      }
      if (i >= M) continue;
      { const c = d + saltoL; if (c < D[at(i + 1, j)]) { D[at(i + 1, j)] = c; op[at(i + 1, j)] = -2; } } // letter without a stroke
      if (j >= N) continue;
      const L = letras[i];
      let ini = P.corte[j];
      if (j > 0 && i > 0) {
        const h = P.hueco[j];
        ini += L.esp ? Math.max(0, 0.45 - h) * 2.2 : Math.max(0, h - 0.75) * 1.6;
      }
      let dentro = 0;
      for (let g = 0; g < MAXG; g++) {
        const k = P.idx[j * MAXG + g];
        if (k < 0) break;
        if (g) dentro += Math.max(0, P.hueco[j + g] - 0.05) * 5;
        const c = d + ini + dentro + emis(L.ch, k);
        const q = at(i + 1, j + g + 1);
        if (c < D[q]) { D[q] = c; op[q] = g + 1; }
      }
    }
  const seg = [];
  let i = M, j = N;
  while (i > 0 || j > 0) {
    const o = op[at(i, j)];
    if (o === -1) j--;
    else if (o === -2) i--;
    else { i--; j -= o; seg.push({ l: i, ch: letras[i].ch, j, n: o, k: P.idx[j * MAXG + o - 1] }); }
  }
  return { coste: D[at(M, N)], seg: seg.reverse() };
}
export const emisGeo = (P) => (ch, k) => costeGeo(ch, P.gr[k]);

/* ---------- small neural network (one hidden layer) ---------- */
const azar = (s) => () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export class Red {
  constructor(K, H = 64, sem = 1) {
    const r = azar(sem);
    this.K = K; this.H = H;
    this.a = new Float32Array(NF * H).map(() => (r() - 0.5) * 2 * Math.sqrt(3 / NF)); this.ab = new Float32Array(H).fill(0.05);
    this.b = new Float32Array(H * K).map(() => (r() - 0.5) * 2 * Math.sqrt(3 / H)); this.bb = new Float32Array(K);
    this.r = r;
  }
  oculta(X, o, h) {
    const { a, ab, H } = this;
    h.set(ab);
    for (let i = 0; i < NF; i++) { const v = X[o + i]; if (v) { const q = i * H; for (let j = 0; j < H; j++) h[j] += v * a[q + j]; } }
    for (let j = 0; j < H; j++) if (h[j] < 0) h[j] = 0;
  }
  salida(h, p) {
    const { b, bb, H, K } = this;
    let m = -Infinity;
    p.set(bb);
    for (let j = 0; j < H; j++) { const v = h[j]; if (v) { const q = j * K; for (let k = 0; k < K; k++) p[k] += v * b[q + k]; } }
    for (let k = 0; k < K; k++) if (p[k] > m) m = p[k];
    let s = 0;
    for (let k = 0; k < K; k++) s += p[k] = Math.exp(p[k] - m);
    for (let k = 0; k < K; k++) p[k] /= s;
  }
  probs(X, n) {
    const out = new Float32Array(n * this.K), h = new Float32Array(this.H), p = new Float32Array(this.K);
    for (let i = 0; i < n; i++) { this.oculta(X, i * NF, h); this.salida(h, p); out.set(p, i * this.K); }
    return out;
  }
  /* datos: [{X, o, y, peso}] */
  entrenar(datos, pasadas, lr = 0.0015) {
    const { H, K, a, ab, b, bb, r } = this;
    const P = [a, ab, b, bb], Gd = P.map((p) => new Float32Array(p.length)), M1 = P.map((p) => new Float32Array(p.length)), M2 = P.map((p) => new Float32Array(p.length));
    const x = new Float32Array(NF), h = new Float32Array(H), p = new Float32Array(K), dh = new Float32Array(H), vivos = new Uint8Array(H);
    const LOTE = 48, tot = Math.ceil((datos.length * pasadas) / LOTE);
    let t = 0;
    for (let ep = 0; ep < pasadas; ep++) {
      for (let i = datos.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [datos[i], datos[j]] = [datos[j], datos[i]]; }
      for (let s = 0; s < datos.length; s += LOTE) {
        const lote = datos.slice(s, s + LOTE);
        Gd.forEach((g) => g.fill(0));
        for (const d of lote) {
          // variation: small shifts and dropout
          const dx = ((r() * 3) | 0) - 1, dy = ((r() * 3) | 0) - 1, f = 0.85 + r() * 0.3;
          x.fill(0);
          for (let yy = 0; yy < GY; yy++) { const Y = yy + dy; if (Y < 0 || Y >= GY) continue; for (let xx = 0; xx < GX; xx++) { const Xx = xx + dx; if (Xx >= 0 && Xx < GX) x[Y * GX + Xx] = d.X[d.o + yy * GX + xx] * f; } }
          for (let i = GX * GY; i < NF; i++) x[i] = d.X[d.o + i] * (r() < 0.05 ? 0 : 1);
          this.oculta(x, 0, h);
          for (let j = 0; j < H; j++) { vivos[j] = h[j] > 0 && r() > 0.15 ? 1 : 0; h[j] = vivos[j] ? h[j] / 0.85 : 0; }
          this.salida(h, p);
          dh.fill(0);
          const sv = 0.06 / K; // smoothing: tolerates the odd wrong label
          for (let k = 0; k < K; k++) p[k] = (p[k] - sv - (k === d.y ? 0.94 : 0)) * d.peso;
          for (let j = 0; j < H; j++) { if (!vivos[j]) continue; const q = j * K, v = h[j]; let e = 0; for (let k = 0; k < K; k++) { Gd[2][q + k] += v * p[k]; e += b[q + k] * p[k]; } dh[j] = e / 0.85; }
          for (let k = 0; k < K; k++) Gd[3][k] += p[k];
          for (let j = 0; j < H; j++) Gd[1][j] += dh[j];
          for (let i = 0; i < NF; i++) { const v = x[i]; if (v) { const q = i * H; for (let j = 0; j < H; j++) Gd[0][q + j] += v * dh[j]; } }
        }
        t++;
        const l = lr * Math.min(1, t / 40) * (0.05 + 0.95 * 0.5 * (1 + Math.cos((Math.PI * t) / tot)));
        const c1 = 1 - Math.pow(0.9, t), c2 = 1 - Math.pow(0.999, t);
        for (let q = 0; q < 4; q++) {
          const w = P[q], g = Gd[q], m1 = M1[q], m2 = M2[q], wd = q % 2 ? 0 : 1e-4;
          for (let i = 0; i < w.length; i++) {
            const gi = g[i] / lote.length + wd * w[i];
            m1[i] = 0.9 * m1[i] + 0.1 * gi; m2[i] = 0.999 * m2[i] + 0.001 * gi * gi;
            w[i] -= (l * (m1[i] / c1)) / (Math.sqrt(m2[i] / c2) + 1e-8);
          }
        }
      }
    }
  }
}

/* learns from the current assignments. lineas: [{P, letras, seg}]. Returns { clases, idx, redes } with cross-validation */
export function aprender(lineas, { pliegues = 3, pasadas = 10, min = 4, sem = 1 } = {}) {
  const n = new Map();
  for (const l of lineas) for (const s of l.seg) n.set(s.ch, (n.get(s.ch) || 0) + 1);
  const clases = [...n].filter(([, c]) => c >= min).map(([c]) => c).sort(), idx = new Map(clases.map((c, i) => [c, i + 1])); // 0 = junk
  // with few photos there are few samples: they are gone over more times
  const total = [...n.values()].reduce((a, b) => a + b, 0);
  pasadas = Math.round(pasadas * Math.max(1, Math.min(3, 4500 / Math.max(1, total))));
  const redes = [];
  for (let f = 0; f < pliegues; f++) redes.push(entrenarPliegue(lineas, idx, n, f, pliegues, pasadas, sem));
  return { clases, idx, redes, pliegues };
}
export function entrenarPliegue(lineas, idx, n, f, pliegues, pasadas, sem) {
  const r = azar(sem * 101 + f), datos = [];
  lineas.forEach((l, li) => {
    if (pliegues > 1 && li % pliegues === f) return;
    const buenos = new Set(l.seg.map((s) => s.k));
    for (const s of l.seg) { const y = idx.get(s.ch); if (y) datos.push({ X: l.P.F, o: s.k * NF, y, peso: Math.min(2.5, Math.sqrt(60 / n.get(s.ch))) }); }
    // junk: groups that don't match any letter (half letters, joined letters)
    const cuantos = l.seg.length;
    for (let q = 0; q < cuantos; q++) { const k = (r() * l.P.gr.length) | 0; if (!buenos.has(k)) datos.push({ X: l.P.F, o: k * NF, y: 0, peso: 0.8 }); }
  });
  const red = new Red(idx.size + 1, 64, sem * 7 + f);
  red.entrenar(datos, pasadas);
  return red;
}
export function emisRed(P, probs, K, idx, mezcla = 0.35) {
  return (ch, k) => {
    const y = idx.get(ch), g = costeGeo(ch, P.gr[k]);
    if (!y) return 3 + g * 0.7;
    return Math.min(7.5, -Math.log(probs[k * K + y] + 1e-4)) + mezcla * Math.min(6, g);
  };
}

/* full loop: lineas = [{P, letras}] → adds seg, coste and conf (prob. of each letter according to the network that has NOT seen it) */
export function aprenderYRepartir(lineas, { vueltas = 5, avisar = () => {} } = {}) {
  for (const l of lineas) Object.assign(l, repartir(l.P, l.letras, emisGeo(l.P)));
  let mod;
  for (let v = 0; v < vueltas; v++) {
    mod = aprender(lineas, { pasadas: v < 2 ? 7 : 12, sem: v + 1 });
    lineas.forEach((l, li) => {
      const K = mod.clases.length + 1;
      l.probs = mod.redes[li % mod.pliegues].probs(l.P.F, l.P.gr.length); l.K = K;
      Object.assign(l, repartir(l.P, l.letras, emisRed(l.P, l.probs, K, mod.idx, v < 1 ? 0.6 : 0.3)));
      for (const s of l.seg) { const y = mod.idx.get(s.ch); s.conf = y ? l.probs[s.k * K + y] : 0; }
    });
    const cs = lineas.flatMap((l) => l.seg.map((s) => s.conf));
    avisar(v + 1, { letras: cs.length, media: cs.reduce((a, b) => a + b, 0) / cs.length, seguras: cs.filter((c) => c > 0.6).length });
  }
  return mod;
}
