// Caligrabot · engine: combines what each model read, using the ink as the referee.
import { letrasDe, repartir } from './alinear.mjs';

const limpiar = (t) => (t || '').normalize('NFC').replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();
const palabras = (t) => limpiar(t).split(' ').filter(Boolean);

/* word-by-word differences between two readings: [{a0,a1,b0,b1}] */
function diferencias(a, b) {
  const n = a.length, m = b.length, D = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i][j] = a[i] === b[j] ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) { i++; j++; continue; }
    const a0 = i, b0 = j;
    while ((i < n || j < m) && !(i < n && j < m && a[i] === b[j])) { if (j >= m || (i < n && D[i + 1][j] >= D[i][j + 1])) i++; else j++; }
    out.push({ a0, a1: i, b0, b1: j });
  }
  return out;
}
/* how well a text fits the ink. Each well-explained letter "saves"; invented ones cost */
export const encaje = (P, texto, emis, ahorro = 0.6) => {
  const L = letrasDe(texto);
  return L.length ? repartir(P, L, emis).coste - ahorro * L.length : P.tam.reduce((a, t) => a + 0.8 + Math.min(5, 1.6 * t), 0);
};
/* textos: the models' readings, most reliable first. It starts from that one and only changes a difference
   if the ink makes it clear (margen) */
const MARGEN = 2;
export function combinar(P, textos, emis, margen = MARGEN) {
  const ts = [...new Set(textos.map(limpiar).filter(Boolean))];
  if (!ts.length) return { texto: '', acuerdo: 0 };
  const con = ts.map((t) => ({ t, c: encaje(P, t, emis) }));
  // if the first one is nonsense for that ink (loop, wrong line), it starts from another
  con.sort((a, b) => (a.c - b.c > 25 ? 1 : b.c - a.c > 25 ? -1 : 0));
  let w = palabras(con[0].t), c = con[0].c;
  for (const o of con.slice(1)) {
    const v = palabras(o.t);
    let hs = diferencias(w, v);
    for (let q = hs.length - 1; q >= 0; q--) {
      const h = hs[q], prueba = [...w.slice(0, h.a0), ...v.slice(h.b0, h.b1), ...w.slice(h.a1)], cp = encaje(P, prueba.join(' '), emis);
      if (cp < c - margen) { w = prueba; c = cp; }
    }
  }
  return { texto: w.join(' '), coste: c };
}

/* Full process after reading. renglones = [{ P, textos:[...] }].
   It alternates: choose the best reading according to the ink ↔ learn the handwriting and share out the strokes. */
export async function procesar(renglones, { vueltas = 6, avisar = () => {}, respiro = async () => {} } = {}) {
  const { aprender, emisGeo, emisRed } = await import('./alinear.mjs');
  const vivos = renglones.filter((r) => r.P.N && r.textos.some((t) => limpiar(t)));
  const elegir = (l, emis) => {
    l.texto = combinar(l.P, l.textos, emis).texto;
    l.letras = letrasDe(l.texto);
    Object.assign(l, repartir(l.P, l.letras, emis));
  };
  for (const l of vivos) { elegir(l, emisGeo(l.P)); await respiro(); }
  let mod;
  for (let v = 0; v < vueltas; v++) {
    mod = aprender(vivos, { pasadas: v < 2 ? 6 : v < vueltas - 1 ? 9 : 14, sem: v + 1 });
    await respiro();
    const K = mod.clases.length + 1;
    for (const [li, l] of vivos.entries()) {
      l.probs = mod.redes[li % mod.pliegues].probs(l.P.F, l.P.gr.length); l.K = K;
      elegir(l, emisRed(l.P, l.probs, K, mod.idx, v < 1 ? 0.6 : 0.3));
      for (const s of l.seg) puntuar(l, s, mod.idx);
    }
    await respiro();
    avisar(v + 1, vueltas);
  }
  return { lineas: vivos, idx: mod?.idx, clases: mod?.clases || [] };
}
/* confidence in a letter: the probability given by the network that hasn't seen it, and which other letter it could be */
function puntuar(l, s, idx) {
  const y = idx.get(s.ch), o = s.k * l.K;
  s.conf = y ? l.probs[o + y] : 0;
  let m = -1, mv = 0;
  for (let k = 0; k < l.K; k++) if (k !== y && l.probs[o + k] > mv) { mv = l.probs[o + k]; m = k; }
  s.rival = m; s.rivalP = mv;
}
