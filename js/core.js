/* Caligrabot · core: utilities, image processing, glyphs */
'use strict';
(function () {
  const AS = (window.AS ||= {});

  /* it used to be called Autoscrito: what was saved under that name (handwriting, documents and settings) moves to the new one without being lost */
  AS.mudanza = (ls) => {
    for (const k of Object.keys(ls).filter((k) => k.startsWith('autoscrito.'))) {
      const n = 'caligrabot.' + k.slice(11), v = ls.getItem(k);
      if (ls.getItem(n) !== null) continue; // there's already something new: the old data stays where it is
      ls.removeItem(k); // remove first: both copies at once may not fit
      try { ls.setItem(n, v); } catch { ls.setItem(k, v); }
    }
  };
  try { AS.mudanza(localStorage); } catch {}

  AS.mulberry = function (a) {
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  AS.canvas = (w, h) => {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    return c;
  };
  AS.ctx = (c) => c.getContext('2d', { willReadFrequently: true });

  AS.CHARS = {
    lower: 'abcdefghijklmnñopqrstuvwxyz',
    upper: 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ',
    digits: '0123456789',
    accents: 'áéíóúüÁÉÍÓÚ',
    punct: '.,;:¿?¡!()-"\'@/'
  };
  AS.ORDER = Object.values(AS.CHARS).join('');
  AS.DESC = 'gjpqyç,;';
  AS.XH = 'acemnorsuvwxz';
  AS.TALL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789bdfhklt';

  AS.median = (a) => {
    if (!a.length) return 0;
    const s = [...a].sort((x, y) => x - y);
    return s[s.length >> 1];
  };

  /* ---------- loading files ---------- */
  AS.fileToCanvas = (file) =>
    new Promise((res, rej) => {
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.onload = () => {
        const c = AS.canvas(im.naturalWidth, im.naturalHeight);
        const x = c.getContext('2d');
        x.fillStyle = '#fff';
        x.fillRect(0, 0, c.width, c.height);
        x.drawImage(im, 0, 0);
        URL.revokeObjectURL(url);
        res(c);
      };
      im.onerror = () => { URL.revokeObjectURL(url); rej(new Error(_t('No se pudo leer la imagen.'))); };
      im.src = url;
    });

  let pdfLib = null;
  AS.loadPdfLib = () => {
    if (pdfLib) return pdfLib;
    pdfLib = new Promise((res, rej) => {
      const base = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
      const s = document.createElement('script');
      s.src = base + 'pdf.min.js';
      s.onload = () => {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = base + 'pdf.worker.min.js';
        res(window.pdfjsLib);
      };
      s.onerror = () => { pdfLib = null; rej(new Error(_t('No se pudo cargar el lector de PDF (¿sin conexión?).'))); };
      document.head.appendChild(s);
    });
    return pdfLib;
  };
  AS.openPdf = async (file) => {
    const lib = await AS.loadPdfLib();
    const doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
    return {
      pages: doc.numPages,
      render: async (n) => {
        const p = await doc.getPage(n);
        const vp0 = p.getViewport({ scale: 1 });
        const vp = p.getViewport({ scale: Math.min(3, 2400 / Math.max(vp0.width, vp0.height)) });
        const c = AS.canvas(vp.width, vp.height);
        const x = c.getContext('2d');
        x.fillStyle = '#fff';
        x.fillRect(0, 0, c.width, c.height);
        await p.render({ canvasContext: x, viewport: vp }).promise;
        return c;
      }
    };
  };

  /* ---------- image processing ---------- */
  AS.grayOf = (src, maxSide) => {
    let cv = src;
    const s = Math.min(1, maxSide / Math.max(src.width, src.height));
    if (s < 1) {
      cv = AS.canvas(src.width * s, src.height * s);
      const x = cv.getContext('2d');
      x.imageSmoothingQuality = 'high';
      x.drawImage(src, 0, 0, cv.width, cv.height);
    }
    const w = cv.width, h = cv.height;
    const d = AS.ctx(cv).getImageData(0, 0, w, h).data;
    const g = new Float32Array(w * h);
    for (let i = 0; i < w * h; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
    return { g, w, h, scale: w / src.width };
  };

  /* divides by the local background (90th percentile per block) → 1 = paper, 0 = ink */
  AS.normalize = (g, w, h, B) => {
    const bw = Math.ceil(w / B), bh = Math.ceil(h / B);
    const bg = new Float32Array(bw * bh), hist = new Uint32Array(256);
    for (let by = 0; by < bh; by++)
      for (let bx = 0; bx < bw; bx++) {
        hist.fill(0);
        let n = 0;
        for (let y = by * B; y < Math.min(h, by * B + B); y += 2)
          for (let x = bx * B; x < Math.min(w, bx * B + B); x += 2) { hist[g[y * w + x] | 0]++; n++; }
        let cum = 0, v = 255;
        for (let k = 0; k < 256; k++) { cum += hist[k]; if (cum >= 0.9 * n) { v = k; break; } }
        bg[by * bw + bx] = v;
      }
    const bg2 = new Float32Array(bw * bh);
    for (let by = 0; by < bh; by++)
      for (let bx = 0; bx < bw; bx++) {
        let m = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const X = bx + dx, Y = by + dy;
            if (X >= 0 && Y >= 0 && X < bw && Y < bh) m = Math.max(m, bg[Y * bw + X]);
          }
        bg2[by * bw + bx] = Math.max(40, m);
      }
    const out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      const fy = Math.min(bh - 1, Math.max(0, y / B - 0.5)), y0 = Math.floor(fy), y1 = Math.min(bh - 1, y0 + 1), ty = fy - y0;
      for (let x = 0; x < w; x++) {
        const fx = Math.min(bw - 1, Math.max(0, x / B - 0.5)), x0 = Math.floor(fx), x1 = Math.min(bw - 1, x0 + 1), tx = fx - x0;
        const b =
          (bg2[y0 * bw + x0] * (1 - tx) + bg2[y0 * bw + x1] * tx) * (1 - ty) +
          (bg2[y1 * bw + x0] * (1 - tx) + bg2[y1 * bw + x1] * tx) * ty;
        out[y * w + x] = Math.min(1, g[y * w + x] / b);
      }
    }
    return out;
  };

  AS.inkAlpha = (r) => (r >= 0.74 ? 0 : r <= 0.34 ? 1 : (0.74 - r) / 0.4);

  /* connected components (8 neighbours) */
  AS.components = (bin, w, h) => {
    const lab = new Int32Array(w * h), st = new Int32Array(w * h), comps = [];
    let id = 0;
    for (let i = 0; i < w * h; i++) {
      if (!bin[i] || lab[i]) continue;
      id++;
      let sp = 0, x0 = w, y0 = h, x1 = 0, y1 = 0, a = 0;
      st[sp++] = i; lab[i] = id;
      while (sp) {
        const p = st[--sp], x = p % w, y = (p - x) / w;
        a++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy;
            if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
            const q = ny * w + nx;
            if (bin[q] && !lab[q]) { lab[q] = id; st[sp++] = q; }
          }
      }
      comps.push({ id, x0, y0, x1, y1, area: a });
    }
    return { lab, comps };
  };

  /* ---------- glyphs ---------- */
  let GID = 1;
  AS.nextId = () => GID++;

  /* o: {ch, src, mask(canvas with alpha), ppe (px per em), baseY, originX?, adv?, strokes?} */
  AS.makeGlyph = (o) => {
    const c = o.mask, d = AS.ctx(c).getImageData(0, 0, c.width, c.height).data;
    let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
    for (let y = 0; y < c.height; y++)
      for (let x = 0; x < c.width; x++)
        if (d[(y * c.width + x) * 4 + 3] > 20) {
          if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
        }
    if (x1 < 0) return null;
    const pad = 2;
    x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad);
    x1 = Math.min(c.width - 1, x1 + pad); y1 = Math.min(c.height - 1, y1 + pad);
    const img = AS.canvas(x1 - x0 + 1, y1 - y0 + 1);
    img.getContext('2d').drawImage(c, -x0, -y0);
    const ox0 = o.originX ?? x0 + pad;
    return {
      id: AS.nextId(), ch: o.ch, src: o.src, img, ppe: o.ppe,
      ox: (x0 - ox0) / o.ppe,
      oy: (y0 - o.baseY) / o.ppe,
      adv: o.adv ?? (x1 - pad - ox0) / o.ppe + 0.13,
      strokes: o.strokes || null
    };
  };

  /* alpha mask → black canvas with transparency */
  AS.alphaCanvas = (w, h, fn) => {
    const c = AS.canvas(w, h), x = AS.ctx(c), id = x.createImageData(w, h), d = id.data;
    for (let y = 0; y < h; y++)
      for (let X = 0; X < w; X++) d[(y * w + X) * 4 + 3] = Math.round(255 * fn(X, y));
    x.putImageData(id, 0, 0);
    return c;
  };

  /* ---------- vector skeleton (for SVG / G-code) ---------- */
  function thin(b, w, h) {
    let changed = true;
    const del = [];
    const P = (x, y) => b[y * w + x];
    while (changed) {
      changed = false;
      for (let step = 0; step < 2; step++) {
        del.length = 0;
        for (let y = 1; y < h - 1; y++)
          for (let x = 1; x < w - 1; x++) {
            if (!b[y * w + x]) continue;
            const p2 = P(x, y - 1), p3 = P(x + 1, y - 1), p4 = P(x + 1, y), p5 = P(x + 1, y + 1),
              p6 = P(x, y + 1), p7 = P(x - 1, y + 1), p8 = P(x - 1, y), p9 = P(x - 1, y - 1);
            const B = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9;
            if (B < 2 || B > 6) continue;
            const A = (!p2 && p3 ? 1 : 0) + (!p3 && p4 ? 1 : 0) + (!p4 && p5 ? 1 : 0) + (!p5 && p6 ? 1 : 0) +
              (!p6 && p7 ? 1 : 0) + (!p7 && p8 ? 1 : 0) + (!p8 && p9 ? 1 : 0) + (!p9 && p2 ? 1 : 0);
            if (A !== 1) continue;
            if (step === 0 ? p2 * p4 * p6 || p4 * p6 * p8 : p2 * p4 * p8 || p2 * p6 * p8) continue;
            del.push(y * w + x);
          }
        for (const i of del) b[i] = 0;
        if (del.length) changed = true;
      }
    }
  }
  const N8 = [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]];
  function trace(b, w, h) {
    const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && b[y * w + x];
    const nb = (i) => {
      const x = i % w, y = (i - x) / w, r = [];
      for (const [dx, dy] of N8) {
        if (!on(x + dx, y + dy)) continue;
        // a diagonal is redundant if a shared straight neighbour already gets there
        if (dx && dy && (on(x + dx, y) || on(x, y + dy))) continue;
        r.push((y + dy) * w + x + dx);
      }
      return r;
    };
    const used = new Set(), N = w * h;
    const key = (a, c) => (a < c ? a * N + c : c * N + a);
    const walk = (s, first) => {
      const path = [s, first];
      used.add(key(s, first));
      let cur = first;
      for (;;) {
        const ns = nb(cur);
        if (ns.length !== 2) break;
        const nx = ns.find((n) => !used.has(key(cur, n)));
        if (nx === undefined) break;
        used.add(key(cur, nx));
        path.push(nx);
        cur = nx;
      }
      return path;
    };
    const pix = [], paths = [];
    for (let i = 0; i < N; i++) if (b[i]) pix.push(i);
    for (const p of pix) {
      const ns = nb(p);
      if (!ns.length) paths.push([p, p]);
      else if (ns.length !== 2) for (const n of ns) if (!used.has(key(p, n))) paths.push(walk(p, n));
    }
    for (const p of pix) for (const n of nb(p)) if (!used.has(key(p, n))) paths.push(walk(p, n));
    return paths.map((pt) => pt.map((i) => [i % w, (i - (i % w)) / w]));
  }
  function rdp(p, eps) {
    if (p.length < 3) return p;
    const [ax, ay] = p[0], [bx, by] = p[p.length - 1];
    const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), closed = L < 1.5;
    let mi = 0, md = 0;
    for (let i = 1; i < p.length - 1; i++) {
      // closed stroke (o, 0…): it is split at the point furthest from the start
      const d = closed ? Math.hypot(p[i][0] - ax, p[i][1] - ay) + eps : Math.abs(dy * p[i][0] - dx * p[i][1] + bx * ay - by * ax) / L;
      if (d > md) { md = d; mi = i; }
    }
    if (md <= eps) return [p[0], p[p.length - 1]];
    return rdp(p.slice(0, mi + 1), eps).slice(0, -1).concat(rdp(p.slice(mi), eps));
  }

  /* smooths without moving the ends (on closed strokes, all the way round) */
  const pulir = (p, veces) => {
    const n = p.length;
    if (n < 5) return p;
    const cerrado = Math.hypot(p[0][0] - p[n - 1][0], p[0][1] - p[n - 1][1]) < 1.5;
    for (let v = 0; v < veces; v++) {
      const q = p.map((c, i) => {
        if (!cerrado && (i === 0 || i === n - 1)) return c;
        const a = p[i === 0 ? n - 2 : i - 1], b = p[i === n - 1 ? 1 : i + 1];
        return [(a[0] + 2 * c[0] + b[0]) / 4, (a[1] + 2 * c[1] + b[1]) / 4];
      });
      if (cerrado) q[n - 1] = q[0];
      p = q;
    }
    return p;
  };
  /* image of a letter → lines along the centre of the stroke (in letter heights) */
  AS.glyphStrokes = (g) => {
    if (g.strokes) return g.strokes;
    // enlarged before thinning: with strokes of 2-3 pixels the ends of the letters were lost
    const s = Math.max(0.2, Math.min(6, 190 / g.ppe, 420 / Math.max(g.img.width, g.img.height))), m = 3;
    const w = Math.round(g.img.width * s) + 2 * m, h = Math.round(g.img.height * s) + 2 * m;
    const c = AS.canvas(w, h), x = AS.ctx(c);
    x.imageSmoothingQuality = 'high';
    x.drawImage(g.img, m, m, w - 2 * m, h - 2 * m);
    const d = x.getImageData(0, 0, w, h).data, b = new Uint8Array(w * h), tinta = new Uint8Array(w * h);
    let area = 0;
    for (let i = 0; i < w * h; i++) if (d[i * 4 + 3] > 95) { b[i] = tinta[i] = 1; area++; }
    thin(b, w, h);
    let paths = trace(b, w, h);
    const grosor = area / Math.max(1, paths.reduce((a, q) => a + q.length, 0));
    // free ends: those that don't share a point with another stroke
    const usos = new Map(), cl = (q) => q[0] + ',' + q[1];
    for (const q of paths) for (const u of [q[0], q[q.length - 1]]) usos.set(cl(u), (usos.get(cl(u)) || 0) + 1);
    const libre = (u) => usos.get(cl(u)) === 1;
    // drop the whiskers: loose branches shorter than the stroke thickness itself
    if (paths.length > 1) {
      const buenos = paths.filter((q) => q.length > grosor * 0.9 || !(libre(q[0]) !== libre(q[q.length - 1])));
      if (buenos.length) paths = buenos;
    }
    // the tips are extended as far as the ink goes
    const alargar = (q) => {
      const n = q.length, u = q[n - 1], a = q[Math.max(0, n - 1 - Math.max(4, Math.round(grosor)))], L = Math.hypot(u[0] - a[0], u[1] - a[1]);
      if (L < 1) return q;
      const dx = (u[0] - a[0]) / L, dy = (u[1] - a[1]) / L, out = q.slice();
      let k = 1;
      for (; k < grosor * 1.6; k++) { const X = Math.round(u[0] + dx * k), Y = Math.round(u[1] + dy * k); if (X < 0 || Y < 0 || X >= w || Y >= h || !tinta[Y * w + X]) break; }
      k = Math.max(0, k - 1 - grosor * 0.3);
      if (k >= 1) out.push([u[0] + dx * k, u[1] + dy * k]);
      return out;
    };
    g.strokes = paths
      .map((q) => { if (q.length > 3) { if (libre(q[q.length - 1])) q = alargar(q); if (libre(q[0])) q = alargar(q.slice().reverse()).reverse(); } return q; })
      .map((q) => rdp(pulir(q, Math.max(2, Math.round(grosor))), Math.max(0.35, 0.007 * s * g.ppe)))
      .map((q) => q.map(([px, py]) => [g.ox + (px - m + 0.5) / s / g.ppe, g.oy + (py - m + 0.5) / s / g.ppe]));
    return g.strokes;
  };

  /* ---------- homography (4 points) ---------- */
  function solve(A, B) {
    const n = B.length;
    for (let i = 0; i < n; i++) {
      let m = i;
      for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k;
      [A[i], A[m]] = [A[m], A[i]];
      [B[i], B[m]] = [B[m], B[i]];
      for (let k = i + 1; k < n; k++) {
        const f = A[k][i] / A[i][i];
        for (let j = i; j < n; j++) A[k][j] -= f * A[i][j];
        B[k] -= f * B[i];
      }
    }
    const x = new Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let s = B[i];
      for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j];
      x[i] = s / A[i][i];
    }
    return x;
  }
  AS.homography = (src, dst) => {
    const A = [], B = [];
    for (let i = 0; i < 4; i++) {
      const [x, y] = src[i], [u, v] = dst[i];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v);
    }
    const h = solve(A, B);
    return (x, y) => {
      const d = h[6] * x + h[7] * y + 1;
      return [(h[0] * x + h[1] * y + h[2]) / d, (h[3] * x + h[4] * y + h[5]) / d];
    };
  };

  /* ---------- download ---------- */
  AS.download = (blob, name) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  };

  /* minimal PDF with one JPEG image per page (A4) */
  AS.buildPDF = (pages) => {
    const W = 595.28, H = 841.89, enc = new TextEncoder(), parts = [], offs = [];
    let len = 0;
    const push = (d) => { if (typeof d === 'string') d = enc.encode(d); parts.push(d); len += d.length; };
    const obj = (n, body) => { offs[n] = len; push(n + ' 0 obj\n'); body(); push('\nendobj\n'); };
    push('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
    obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
    obj(2, () => push(`<< /Type /Pages /Kids [${pages.map((_, i) => 3 + 3 * i + ' 0 R').join(' ')}] /Count ${pages.length} >>`));
    pages.forEach((p, i) => {
      const n = 3 + 3 * i, cs = `q ${W} 0 0 ${H} 0 0 cm /Im0 Do Q`;
      obj(n, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`));
      obj(n + 1, () => { push(`<< /Length ${cs.length} >>\nstream\n`); push(cs); push('\nendstream'); });
      obj(n + 2, () => {
        push(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
        push(p.jpeg);
        push('\nendstream');
      });
    });
    const total = 3 + 3 * pages.length, xref = len;
    let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
    for (let i = 1; i < total; i++) x += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
    push(x);
    push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
    return new Blob(parts, { type: 'application/pdf' });
  };
  AS.canvasJpeg = (c, q = 0.9) => {
    const b64 = c.toDataURL('image/jpeg', q).split(',')[1], bin = atob(b64), u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return { jpeg: u, w: c.width, h: c.height };
  };
})();
