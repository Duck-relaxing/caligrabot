// Caligrabot · cálculo pesado en un hilo aparte, para que la web siga respondiendo.
import { parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { analizar, dibujarRenglon, png } from './imagen.mjs';
import { prepararRenglon } from './alinear.mjs';
import { procesar } from './lectura.mjs';
import { seleccionar } from './seleccion.mjs';

const abrir = (f) => analizar(new Uint8Array(zlib.gunzipSync(fs.readFileSync(f.ruta))), f.w, f.h);

/* letra suelta sobre fondo blanco, para enseñársela a un modelo */
function muestra(g) {
  const k = 60 / g.ppe * 1.1, W = Math.max(112, Math.round(g.w * k) + 56), H = Math.max(112, Math.round(g.h * k) + 56), o = new Uint8Array(W * H).fill(255);
  const ox = (W - g.w * k) / 2, oy = (H - g.h * k) / 2;
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const x = (X - ox) / k - 0.5, y = (Y - oy) / k - 0.5, xi = Math.floor(x), yi = Math.floor(y), tx = x - xi, ty = y - yi;
    const v = (a, b) => (a < 0 || b < 0 || a >= g.w || b >= g.h ? 0 : g.a[b * g.w + a]);
    const s = (v(xi, yi) * (1 - tx) + v(xi + 1, yi) * tx) * (1 - ty) + (v(xi, yi + 1) * (1 - tx) + v(xi + 1, yi + 1) * tx) * ty;
    o[Y * W + X] = Math.round(255 - s * 0.93);
  }
  return png(o, W, H).toString('base64');
}
const b64 = (g) => ({ ...g, a: Buffer.from(g.a).toString('base64') });

if (workerData.tipo === 'renglones') {
  for (const [n, f] of workerData.fotos.entries()) {
    const pag = abrir(f);
    const rs = pag.renglones.map((R) => { const d = dibujarRenglon(pag, R); return { img: png(d.px, d.w, d.h).toString('base64'), max: Math.min(200, Math.round((R.x1 - R.x0) / pag.xh / 0.45) + 12) }; });
    parentPort.postMessage({ foto: n, girada: pag.girada, renglones: rs });
  }
} else if (workerData.tipo === 'procesar') {
  const rs = [];
  for (const [n, f] of workerData.fotos.entries()) {
    const pag = abrir(f);
    pag.renglones.forEach((R, i) => rs.push({ f: n, i, pag, P: prepararRenglon(pag, R), textos: workerData.lecturas.map((L) => L[n]?.[i] || '') }));
  }
  const out = await procesar(rs, { avisar: (v, t) => parentPort.postMessage({ avance: v / t }) });
  const sel = seleccionar(out.lineas, out.clases);
  parentPort.postMessage({
    fin: true, cuenta: sel.cuenta, textos: rs.map((r) => ({ f: r.f, t: r.texto || '' })),
    letras: sel.letras.map(b64), porRevisar: sel.porRevisar.map((g) => ({ ...b64(g), img: muestra(g) }))
  });
}
