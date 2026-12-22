/* Caligrabot · captura de letra: plantilla, apuntes escaneados, dibujo, letra de muestra */
'use strict';
(function () {
  const AS = window.AS;

  /* Proporciones de una casilla (iguales en la plantilla y en el lienzo de dibujo):
     línea de mayúsculas 0.22, línea de x 0.47, línea base 0.72 → 1 em = 0.5 · alto */
  const T = (AS.TPL = {
    markers: [[15, 15], [195, 15], [15, 282], [195, 282]],
    x0: 22, y0: 42, cols: 9, rows: 10, cw: 166 / 9, ch: 23.3, strip: 5,
    chars: AS.ORDER
  });

  AS.renderTemplate = (dpi = 200) => {
    const k = dpi / 25.4, c = AS.canvas(210 * k, 297 * k), x = c.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    x.fillStyle = '#000';
    for (const [mx, my] of T.markers) x.fillRect((mx - 5) * k, (my - 5) * k, 10 * k, 10 * k);
    x.font = `600 ${5.2 * k}px Inter, Arial, sans-serif`;
    x.fillText('Caligrabot · Plantilla de letra', 25 * k, 18.5 * k);
    x.font = `${2.9 * k}px Inter, Arial, sans-serif`;
    x.fillStyle = '#333';
    x.fillText('Escribe un carácter por casilla con boli oscuro. Apoya cada letra en la línea gruesa.', 25 * k, 27 * k);
    x.fillText('Mayúsculas y números llegan a la línea superior. Haz la foto con las 4 marcas negras visibles.', 25 * k, 32 * k);
    x.fillText('Consejo: buena luz, sin sombras y la hoja lo más plana posible.', 25 * k, 37 * k);
    const Hw = T.ch - T.strip;
    [...T.chars].forEach((chr, i) => {
      const cx = T.x0 + (i % T.cols) * T.cw, cy = T.y0 + Math.floor(i / T.cols) * T.ch;
      x.strokeStyle = '#bdbdbd';
      x.lineWidth = 0.25 * k;
      x.setLineDash([]);
      x.strokeRect(cx * k, cy * k, T.cw * k, T.ch * k);
      x.fillStyle = '#8a8a8a';
      x.font = `${3.2 * k}px Inter, Arial, sans-serif`;
      x.fillText(chr, (cx + 1.3) * k, (cy + 3.9) * k);
      const line = (f, col, dash) => {
        x.strokeStyle = col;
        x.setLineDash(dash ? [0.8 * k, 0.8 * k] : []);
        x.beginPath();
        const y = (cy + T.strip + f * Hw) * k;
        x.moveTo((cx + 1) * k, y);
        x.lineTo((cx + T.cw - 1) * k, y);
        x.stroke();
      };
      line(0, '#e6e6e6', false);
      line(0.22, '#e2e2e2', true);
      line(0.47, '#e2e2e2', true);
      line(0.72, '#c4c4c4', false);
    });
    return c;
  };

  function sampler(G) {
    const { g, w, h } = G;
    return (X, Y) => {
      X = Math.min(w - 1.001, Math.max(0, X)); Y = Math.min(h - 1.001, Math.max(0, Y));
      const x0 = X | 0, y0 = Y | 0, tx = X - x0, ty = Y - y0, i = y0 * w + x0;
      return (g[i] * (1 - tx) + g[i + 1] * tx) * (1 - ty) + (g[i + w] * (1 - tx) + g[i + w + 1] * tx) * ty;
    };
  }

  /* Lee una plantilla rellena (foto o escaneo) y devuelve los glifos encontrados */
  AS.readTemplate = (src) => {
    const small = AS.grayOf(src, 1000);
    const r = AS.normalize(small.g, small.w, small.h, 40);
    const bin = new Uint8Array(r.length);
    for (let i = 0; i < r.length; i++) bin[i] = r[i] < 0.5 ? 1 : 0;
    const { comps } = AS.components(bin, small.w, small.h);
    const cands = comps
      .filter((c) => {
        const bw = c.x1 - c.x0 + 1, bh = c.y1 - c.y0 + 1;
        return c.area >= 30 && bw / bh > 0.6 && bw / bh < 1.7 && c.area / (bw * bh) > 0.72;
      })
      .sort((a, b) => b.area - a.area)
      .slice(0, 6)
      .map((c) => ({ x: (c.x0 + c.x1) / 2, y: (c.y0 + c.y1) / 2 }));
    if (cands.length < 4) throw new Error('No encuentro las 4 marcas negras de las esquinas. Haz la foto con la hoja entera visible.');
    const pick = (f) => cands.reduce((a, b) => (f(b) > f(a) ? b : a));
    const tl = pick((p) => -(p.x + p.y)), tr = pick((p) => p.x - p.y), bl = pick((p) => p.y - p.x), br = pick((p) => p.x + p.y);
    if (new Set([tl, tr, bl, br]).size < 4) throw new Error('Las marcas de las esquinas no se distinguen bien. Prueba con otra foto.');
    const big = AS.grayOf(src, 3000), f = big.w / small.w;
    const H = AS.homography(T.markers, [tl, tr, bl, br].map((p) => [p.x * f, p.y * f]));
    const sample = sampler(big), S = 8, Hw = T.ch - T.strip, out = [];
    [...T.chars].forEach((chr, i) => {
      const cx = T.x0 + (i % T.cols) * T.cw, cy = T.y0 + Math.floor(i / T.cols) * T.ch;
      const sx0 = cx + 0.9, sx1 = cx + T.cw - 0.9, sy0 = cy + T.strip + 0.6, sy1 = cy + T.ch - 0.9;
      const w = Math.round((sx1 - sx0) * S), h = Math.round((sy1 - sy0) * S), gr = new Float32Array(w * h);
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const [X, Y] = H(sx0 + (x + 0.5) / S, sy0 + (y + 0.5) / S);
          gr[y * w + x] = sample(X, Y);
        }
      const sorted = Float32Array.from(gr).sort();
      const paper = Math.max(60, sorted[Math.floor(sorted.length * 0.9)]);
      const al = new Float32Array(w * h);
      for (let k = 0; k < w * h; k++) al[k] = AS.inkAlpha(Math.min(1, gr[k] / paper));
      // borra renglones o columnas casi llenas (guías impresas, bordes)
      for (let y = 0; y < h; y++) {
        let n = 0;
        for (let x = 0; x < w; x++) n += al[y * w + x] > 0.5;
        if (n > w * 0.55) for (let x = 0; x < w; x++) al[y * w + x] = 0;
      }
      for (let x = 0; x < w; x++) {
        let n = 0;
        for (let y = 0; y < h; y++) n += al[y * w + x] > 0.5;
        if (n > h * 0.6) for (let y = 0; y < h; y++) al[y * w + x] = 0;
      }
      const b = new Uint8Array(w * h);
      let ink = 0;
      for (let k = 0; k < w * h; k++) { b[k] = al[k] > 0.5 ? 1 : 0; ink += b[k]; }
      if (ink < 18) return;
      const { lab, comps } = AS.components(b, w, h);
      const small2 = new Set(comps.filter((c) => c.area < 6).map((c) => c.id));
      const mask = AS.alphaCanvas(w, h, (x, y) => (small2.has(lab[y * w + x]) ? 0 : al[y * w + x]));
      const g = AS.makeGlyph({ ch: chr, src: 'plantilla', mask, ppe: 0.5 * Hw * S, baseY: (0.72 * Hw - 0.6) * S });
      if (g) out.push(g);
    });
    return out;
  };

  /* Segmenta una foto/PDF de apuntes en renglones y caracteres candidatos.
     Pensado para hojas sin pauta, con renglones juntos y algo torcidos. Si la foto está boca abajo, la gira. */
  AS.segmentNotes = (src, girada) => {
    const G = AS.grayOf(src, 2200), { w, h } = G;
    const r = AS.normalize(G.g, w, h, 48);
    const al = new Float32Array(w * h), bin = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) { al[i] = AS.inkAlpha(r[i]); bin[i] = r[i] < 0.6 ? 1 : 0; }
    // quita renglones impresos y márgenes (trazos muy largos)
    const kill = (i) => { bin[i] = 0; al[i] = 0; };
    for (let y = 0; y < h; y++) {
      let s = -1;
      for (let x = 0; x <= w; x++) {
        const on = x < w && bin[y * w + x];
        if (on && s < 0) s = x;
        if (!on && s >= 0) { if (x - s > w * 0.12) for (let k = s; k < x; k++) kill(y * w + k); s = -1; }
      }
    }
    for (let x = 0; x < w; x++) {
      let s = -1;
      for (let y = 0; y <= h; y++) {
        const on = y < h && bin[y * w + x];
        if (on && s < 0) s = y;
        if (!on && s >= 0) { if (y - s > h * 0.12) for (let k = s; k < y; k++) kill(k * w + x); s = -1; }
      }
    }
    const { lab, comps: all } = AS.components(bin, w, h);
    // fuera: ruido, manchas enormes y lo que toca el borde de la foto (mesa, sombra del borde de la hoja)
    const edge = (c) => c.x0 <= 1 || c.y0 <= 1 || c.x1 >= w - 2 || c.y1 >= h - 2;
    const comps = all.filter((c) => c.area >= 8 && c.y1 - c.y0 < h * 0.25 && c.x1 - c.x0 < w * 0.3 && !(edge(c) && c.area > 60));
    if (!comps.length) return { w, h, al, lab, lines: [] };
    const big = comps.filter((c) => c.area >= 20);
    const mh = AS.median((big.length ? big : comps).map((c) => c.y1 - c.y0 + 1));

    // centro de tinta de cada mancha y perfil horizontal de tinta por franjas verticales
    const S = Math.max(4, Math.min(12, Math.round(w / (mh * 10)))), SW = w / S;
    const keep = new Uint8Array(all.length + 1);
    for (const c of comps) keep[c.id] = 1;
    const sy = new Float64Array(all.length + 1), sx = new Float64Array(all.length + 1), sn = new Float64Array(all.length + 1);
    const prof = Array.from({ length: S }, () => new Float32Array(h));
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const id = lab[y * w + x];
        if (!id || !keep[id]) continue;
        sy[id] += y; sx[id] += x; sn[id]++;
        prof[Math.min(S - 1, Math.floor(x / SW))][y]++;
      }
    for (const c of comps) { c.cy = sy[c.id] / sn[c.id]; c.cx = sx[c.id] / sn[c.id]; }
    const smooth = (a, rad) => {
      const o = new Float32Array(a.length);
      let acc = 0;
      for (let i = 0; i < a.length + rad; i++) {
        if (i < a.length) acc += a[i];
        if (i - 2 * rad - 1 >= 0) acc -= a[i - 2 * rad - 1];
        const j = i - rad;
        if (j >= 0 && j < a.length) o[j] = acc / (2 * rad + 1);
      }
      return o;
    };
    const rad = Math.max(2, Math.round(mh * 0.3));
    const sp = prof.map((p) => smooth(smooth(p, rad), rad));
    // separación típica entre renglones (autocorrelación de los perfiles)
    let P = mh * 2, bestAc = -Infinity;
    for (let lag = Math.round(mh * 1.1); lag <= Math.round(mh * 5); lag++) {
      let ac = 0;
      for (const p of sp) { for (let y = 0; y + lag < h; y += 2) ac += p[y] * p[y + lag]; }
      // se favorece un poco el primer máximo (evita tomar el doble de la separación)
      ac /= Math.pow(lag, 0.15);
      if (ac > bestAc) { bestAc = ac; P = lag; }
    }
    // picos de tinta en cada franja = centros de renglón
    const peaks = sp.map((p) => {
      let mx = 0; for (let y = 0; y < h; y++) if (p[y] > mx) mx = p[y];
      const win = Math.max(2, Math.round(P * 0.35)), out = [];
      for (let y = 1; y < h - 1; y++) {
        if (p[y] < mx * 0.12 || p[y] < 0.5) continue;
        let isMax = true;
        for (let k = Math.max(0, y - win); k <= Math.min(h - 1, y + win); k++) if (p[k] > p[y] || (p[k] === p[y] && k < y)) { isMax = false; break; }
        if (isMax) out.push(y);
      }
      return out;
    });
    // une los picos de franja en franja siguiendo la inclinación de cada renglón
    let tracks = [];
    for (let s = 0; s < S; s++) {
      const xs = (s + 0.5) * SW, used = new Set();
      const cand = [];
      for (const tr of tracks) {
        if (s - tr.last > 2) continue;
        const n = tr.pts.length, [lx, ly] = tr.pts[n - 1];
        const slope = n >= 2 ? Math.max(-0.08, Math.min(0.08, (ly - tr.pts[n - 2][1]) / (lx - tr.pts[n - 2][0]))) : 0;
        const pred = ly + slope * (xs - lx);
        for (const y of peaks[s]) cand.push({ tr, y, d: Math.abs(y - pred) });
      }
      cand.sort((a, b) => a.d - b.d);
      const done = new Set();
      for (const c of cand) {
        if (c.d > P * 0.45 || done.has(c.tr) || used.has(c.y)) continue;
        c.tr.pts.push([xs, c.y]); c.tr.last = s; done.add(c.tr); used.add(c.y);
      }
      for (const y of peaks[s]) if (!used.has(y)) tracks.push({ pts: [[xs, y]], last: s });
    }
    const yAt = (pts, x) => {
      if (x <= pts[0][0]) return pts[0][1];
      for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i]; return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0); }
      return pts[pts.length - 1][1];
    };
    // une trozos del mismo renglón separados por un hueco grande
    tracks.sort((a, b) => a.pts[0][0] - b.pts[0][0]);
    for (let changed = true; changed; ) {
      changed = false;
      outer: for (const a of tracks)
        for (const b of tracks) {
          if (a === b || b.pts[0][0] <= a.pts[a.pts.length - 1][0]) continue;
          if (Math.abs(yAt(a.pts, b.pts[0][0]) - b.pts[0][1]) < P * 0.3) {
            a.pts.push(...b.pts); a.last = b.last; tracks = tracks.filter((t) => t !== b); changed = true; break outer;
          }
        }
    }
    // cada mancha va al renglón que pasa más cerca de su centro de tinta
    const lines = tracks.map((tr) => ({ pts: tr.pts, comps: [] }));
    for (const c of comps) {
      let best = null, bd = Infinity;
      for (const L of lines) { const d = Math.abs(c.cy - yAt(L.pts, c.cx)); if (d < bd) { bd = d; best = L; } }
      if (best && bd < P * 0.85) best.comps.push(c);
    }
    let lns = lines.filter((L) => L.comps.length >= 2 || L.comps.some((c) => c.area >= 20));
    lns.sort((a, b) => yAt(a.pts, w / 2) - yAt(b.pts, w / 2));

    // ¿boca abajo? los puntos de las íes y las tildes quedan por encima del renglón; si salen por debajo, se gira
    if (!girada) {
      let above = 0, below = 0;
      for (const L of lns)
        for (const c of L.comps) {
          if (c.area >= 20 && c.y1 - c.y0 + 1 > mh * 0.45) continue;
          const d = c.cy - yAt(L.pts, c.cx);
          if (d < -mh * 0.45) above++; else if (d > mh * 0.45) below++;
        }
      if (below > above * 1.5 && below >= 10) {
        const rot = AS.canvas(src.width, src.height), rx = rot.getContext('2d');
        rx.translate(src.width, src.height); rx.rotate(Math.PI); rx.drawImage(src, 0, 0);
        const sg = AS.segmentNotes(rot, true);
        sg.src = rot; sg.girada = true;
        return sg;
      }
    }
    const lines2 = lns;
    const out = [];
    for (const L of lines2) {
      L.comps.sort((a, b) => a.x0 - b.x0);
      const groups = [];
      for (const c of L.comps) {
        const g = groups[groups.length - 1];
        if (g) {
          const ov = Math.min(g.x1, c.x1) - Math.max(g.x0, c.x0);
          const mw = Math.min(g.x1 - g.x0, c.x1 - c.x0) + 1;
          const small = c.y1 - c.y0 + 1 < mh * 0.45 || g.y1 - g.y0 + 1 < mh * 0.45;
          if (ov >= 0.5 * mw || (small && ov >= 0.15 * mw)) {
            g.x0 = Math.min(g.x0, c.x0); g.x1 = Math.max(g.x1, c.x1);
            g.y0 = Math.min(g.y0, c.y0); g.y1 = Math.max(g.y1, c.y1);
            g.ids.add(c.id);
            continue;
          }
        }
        groups.push({ x0: c.x0, x1: c.x1, y0: c.y0, y1: c.y1, ids: new Set([c.id]) });
      }
      if (groups.length) out.push({ cands: groups, pts: L.pts });
    }
    // separa palabras: hueco grande entre candidatos
    for (const L of out) {
      const gaps = L.cands.slice(1).map((c, i) => c.x0 - L.cands[i].x1);
      const mg = AS.median(gaps.filter((g) => g > 0)) || mh * 0.3;
      L.cands.forEach((c, i) => (c.spaceBefore = i > 0 && gaps[i - 1] > Math.max(mg * 2.2, mh * 0.55)));
    }
    return { w, h, al, lab, lines: out, scale: G.scale, src, pitch: P, yAt };
  };

  /* guarda la máscara de cada candidato y libera los mapas grandes (para poder tener varias fotos a la vez) */
  AS.compactSeg = (seg) => {
    for (const L of seg.lines)
      for (const c of L.cands) {
        const { mask, x0, y0 } = AS.candMask(seg, c);
        c.mask = mask;
        c.mx0 = x0;
        c.my0 = y0;
      }
    seg.al = seg.lab = null;
    return seg;
  };

  /* parte un recuadro que contiene 2-3 letras pegadas por los "valles" de tinta */
  AS.splitCand = (c, n) => {
    const m = c.mask, w = m.width, h = m.height, d = AS.ctx(m).getImageData(0, 0, w, h).data;
    const col = new Float32Array(w);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) col[x] += d[(y * w + x) * 4 + 3];
    const cuts = [0];
    for (let i = 1; i < n; i++) {
      const t = Math.round((i * w) / n), r = Math.max(1, Math.round((w / n) * 0.35));
      let best = t, bv = Infinity;
      for (let x = Math.max(1, t - r); x <= Math.min(w - 2, t + r); x++) if (col[x] < bv) { bv = col[x]; best = x; }
      cuts.push(best);
    }
    cuts.push(w);
    const parts = [];
    for (let i = 0; i < n; i++) {
      const a = cuts[i], b = Math.max(a + 1, cuts[i + 1]);
      let top = h, bot = -1;
      for (let y = 0; y < h; y++) for (let x = a; x < b; x++) if (d[(y * w + x) * 4 + 3] > 60) { if (y < top) top = y; bot = y; }
      if (bot < 0) continue;
      const sub = AS.canvas(b - a, h);
      sub.getContext('2d').drawImage(m, -a, 0);
      parts.push({ mask: sub, mx0: c.mx0 + a, my0: c.my0, x0: c.mx0 + a, x1: c.mx0 + b - 1, y0: c.my0 + top, y1: c.my0 + bot });
    }
    return parts;
  };

  /* une varios recuadros (una letra detectada en trozos) */
  AS.mergeCands = (list) => {
    if (list.length === 1) return list[0];
    const ux0 = Math.min(...list.map((c) => c.mx0)), uy0 = Math.min(...list.map((c) => c.my0));
    const ux1 = Math.max(...list.map((c) => c.mx0 + c.mask.width)), uy1 = Math.max(...list.map((c) => c.my0 + c.mask.height));
    const mask = AS.canvas(ux1 - ux0, uy1 - uy0), x = mask.getContext('2d');
    for (const c of list) x.drawImage(c.mask, c.mx0 - ux0, c.my0 - uy0);
    return {
      mask, mx0: ux0, my0: uy0,
      x0: Math.min(...list.map((c) => c.x0)), x1: Math.max(...list.map((c) => c.x1)),
      y0: Math.min(...list.map((c) => c.y0)), y1: Math.max(...list.map((c) => c.y1))
    };
  };

  /* empareja el texto leído con los recuadros detectados (programación dinámica por anchuras).
     Devuelve un valor por recuadro: '' (descartar), '+' (une con el anterior), 1-3 caracteres. */
  const REL = (ch) =>
    /[iljí.,;:!¡'"|()1]/.test(ch) ? 0.42 : /[tfr\-]/.test(ch) ? 0.62 : /[mwMW]/.test(ch) ? 1.45 : /[A-ZÁÉÍÓÚÑ]/.test(ch) ? 1.12 : 1;
  function alignSeg(chars, cands) {
    const n = chars.length, m = cands.length;
    if (!n || !m) return { vals: cands.map(() => ''), cost: n || m ? 9 : 0 };
    const relSum = chars.reduce((a, c) => a + REL(c), 0);
    const unit = cands.reduce((a, c) => a + (c.x1 - c.x0 + 1), 0) / relSum;
    const wc = (w, r) => Math.abs(Math.log(Math.max(1, w) / (r * unit)));
    const dp = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(Infinity));
    const bk = Array.from({ length: n + 1 }, () => new Array(m + 1));
    dp[0][0] = 0;
    const relax = (i, j, ni, nj, cost, op) => {
      if (ni > n || nj > m) return;
      const v = dp[i][j] + cost;
      if (v < dp[ni][nj]) { dp[ni][nj] = v; bk[ni][nj] = [i, j, op]; }
    };
    const medW = AS.median(cands.map((c) => c.x1 - c.x0 + 1)), medH = AS.median(cands.map((c) => c.y1 - c.y0 + 1));
    for (let i = 0; i <= n; i++)
      for (let j = 0; j <= m; j++) {
        if (dp[i][j] === Infinity) continue;
        if (i < n && j < m) {
          const w = cands[j].x1 - cands[j].x0 + 1;
          relax(i, j, i + 1, j + 1, wc(w, REL(chars[i])), 1);
          if (i + 1 < n) relax(i, j, i + 2, j + 1, wc(w, REL(chars[i]) + REL(chars[i + 1])) + 0.7, 2);
          if (i + 2 < n) relax(i, j, i + 3, j + 1, wc(w, REL(chars[i]) + REL(chars[i + 1]) + REL(chars[i + 2])) + 1.3, 3);
          if (j + 1 < m) {
            // un punto, tilde o trocito pegado a su letra (i, j, ñ…) se une casi gratis
            const a = cands[j], b = cands[j + 1], gap = b.x0 - a.x1;
            const tiny = (c) => c.x1 - c.x0 + 1 < medW * 0.5 && c.y1 - c.y0 + 1 < medH * 0.45;
            // el punto va con la letra que tiene más cerca (distancia de su centro a cada letra), no con la vecina
            const dist = (t, c) => { const x = (t.x0 + t.x1) / 2; return x < c.x0 ? c.x0 - x : x > c.x1 ? x - c.x1 : 0; };
            const nearest = tiny(b)
              ? !cands[j + 2] || cands[j + 2].spaceBefore || dist(b, a) <= dist(b, cands[j + 2])
              : !cands[j - 1] || a.spaceBefore || dist(a, b) < dist(a, cands[j - 1]);
            const mark = (tiny(a) || tiny(b)) && nearest && gap < medW * 0.35 && !b.spaceBefore;
            const big = tiny(a) ? b : a;
            relax(i, j, i + 1, j + 2, mark ? wc(big.x1 - big.x0 + 1, REL(chars[i])) + 0.1 : wc(b.x1 - a.x0 + 1, REL(chars[i])) + 0.8, 'm');
          }
        }
        if (j < m) relax(i, j, i, j + 1, (cands[j].x1 - cands[j].x0 + 1) < medW * 0.35 ? 0.8 : 1.7, 's');
        if (i < n) relax(i, j, i + 1, j, 1.7, 'c');
      }
    const vals = cands.map(() => '');
    let i = n, j = m;
    while (i > 0 || j > 0) {
      const [pi, pj, op] = bk[i][j];
      if (op === 1 || op === 2 || op === 3) vals[pj] = chars.slice(pi, i).join('');
      else if (op === 'm') { vals[pj] = chars[pi]; vals[pj + 1] = '+'; }
      i = pi; j = pj;
    }
    return { vals, cost: dp[n][m] / Math.max(n, m) };
  }
  /* text: lo que leyó la IA para un trozo; cands: sus recuadros en orden */
  AS.alignText = (text, cands) => {
    const t = (text || '').normalize('NFC').trim();
    const words = t.split(/\s+/).filter(Boolean).map((w) => [...w]);
    const groups = [];
    cands.forEach((c, i) => { if (i === 0 || c.spaceBefore) groups.push([]); groups[groups.length - 1].push(i); });
    const out = cands.map(() => '');
    const apply = (chars, idx) => {
      const r = alignSeg(chars, idx.map((i) => cands[i]));
      // si el encaje es malo, mejor no etiquetar que etiquetar mal
      if (r.cost > 0.75) return 0;
      r.vals.forEach((v, k) => (out[idx[k]] = v));
      return 1;
    };
    if (words.length === groups.length) words.forEach((w, k) => apply(w, groups[k]));
    else apply(words.flat(), cands.map((_, i) => i));
    return out;
  };

  AS.candMask = (seg, c, pad = 2) => {
    const x0 = Math.max(0, c.x0 - pad), y0 = Math.max(0, c.y0 - pad);
    const x1 = Math.min(seg.w - 1, c.x1 + pad), y1 = Math.min(seg.h - 1, c.y1 + pad);
    const mask = AS.alphaCanvas(x1 - x0 + 1, y1 - y0 + 1, (x, y) => {
      const i = (y + y0) * seg.w + x + x0, l = seg.lab[i];
      return l && !c.ids.has(l) ? 0 : seg.al[i];
    });
    return { mask, x0, y0 };
  };

  /* convierte candidatos etiquetados en glifos, estimando línea base y tamaño por renglón */
  AS.notesToGlyphs = (seg, labeled /* [{li, c, ch}] */) => {
    const byLine = new Map();
    for (const it of labeled) {
      if (!byLine.has(it.li)) byLine.set(it.li, []);
      byLine.get(it.li).push(it);
    }
    const est = (items) => {
      const xh = items.filter((i) => AS.XH.includes(i.ch)).map((i) => i.c.y1 - i.c.y0 + 1);
      const tall = items.filter((i) => AS.TALL.includes(i.ch)).map((i) => i.c.y1 - i.c.y0 + 1);
      if (xh.length) return AS.median(xh) / 0.5;
      if (tall.length) return AS.median(tall);
      return 0;
    };
    const global = est(labeled) || AS.median(labeled.map((i) => i.c.y1 - i.c.y0 + 1)) / 0.7;
    const out = [];
    for (const items of byLine.values()) {
      // línea base como recta (Theil-Sen): aguanta renglones torcidos y letras sueltas raras
      const feet = items.filter((i) => !AS.DESC.includes(i.ch) && !AS.CHARS.punct.includes(i.ch)).map((i) => [(i.c.x0 + i.c.x1) / 2, i.c.y1]);
      const pts = feet.length ? feet : items.map((i) => [(i.c.x0 + i.c.x1) / 2, i.c.y1]);
      let slope = 0;
      if (pts.length >= 3) {
        const sl = [];
        for (let a = 0; a < pts.length; a++)
          for (let b = a + 1; b < pts.length; b++) if (Math.abs(pts[b][0] - pts[a][0]) > 4) sl.push((pts[b][1] - pts[a][1]) / (pts[b][0] - pts[a][0]));
        if (sl.length) slope = Math.max(-0.25, Math.min(0.25, AS.median(sl)));
      }
      const icpt = AS.median(pts.map(([px, py]) => py - slope * px));
      const ppe = est(items) || global;
      for (const it of items) {
        const { mask, y0 } = it.c.mask ? { mask: it.c.mask, y0: it.c.my0 } : AS.candMask(seg, it.c);
        const base = icpt + slope * ((it.c.x0 + it.c.x1) / 2);
        const g = AS.makeGlyph({ ch: it.ch, src: 'apuntes', mask, ppe, baseY: base + 0.5 - y0 });
        if (g) { if ('agree' in it) g.agree = it.agree; out.push(g); }
      }
    }
    return out;
  };

  /* ---------- lienzo de dibujo ---------- */
  AS.PAD = { size: 300, cap: 66, xh: 141, base: 216, desc: 285, em: 150 };
  AS.drawnGlyph = (ch, strokes) => {
    const P = AS.PAD, r = 0.03;
    const st = strokes.filter((s) => s.length).map((s) => s.map((p) => [p.x / P.em, (p.y - P.base) / P.em, p.p]));
    if (!st.length) return null;
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (const s of st) for (const [x, y] of s) { minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    for (const s of st) for (const p of s) p[0] -= minX;
    maxX -= minX;
    const ppe = 100, mask = AS.canvas((maxX + 4 * r) * ppe, (maxY - minY + 4 * r) * ppe), x = mask.getContext('2d');
    x.translate(2 * r * ppe, (2 * r - minY) * ppe);
    x.strokeStyle = x.fillStyle = '#000';
    x.lineCap = x.lineJoin = 'round';
    for (const s of st) {
      if (s.length === 1) {
        x.beginPath(); x.arc(s[0][0] * ppe, s[0][1] * ppe, r * ppe * 1.1, 0, 7); x.fill(); continue;
      }
      for (let i = 1; i < s.length; i++) {
        x.lineWidth = 2 * r * ppe * (0.7 + 0.6 * (s[i][2] ?? 0.5));
        x.beginPath();
        x.moveTo(s[i - 1][0] * ppe, s[i - 1][1] * ppe);
        x.lineTo(s[i][0] * ppe, s[i][1] * ppe);
        x.stroke();
      }
    }
    return AS.makeGlyph({
      ch, src: 'dibujo', mask, ppe, baseY: (2 * r - minY) * ppe, originX: 2 * r * ppe, adv: maxX + 0.14,
      strokes: st.map((s) => (s.length === 1 ? [[s[0][0], s[0][1]], [s[0][0] + 0.01, s[0][1]]] : s.map((p) => [p[0], p[1]])))
    });
  };

  /* ---------- letra de muestra (para lo que aún no has capturado) ---------- */
  const demo = new Map();
  AS.DEMO_FONT = "'Caveat', 'Segoe Print', 'Bradley Hand', cursive";
  AS.resetDemo = () => demo.clear();
  AS.demoGlyphs = (ch) => {
    if (demo.has(ch)) return demo.get(ch);
    const list = [];
    for (let v = 0; v < 2; v++) {
      const c = AS.canvas(280, 280), x = AS.ctx(c), fs = 130;
      x.font = `${v ? 600 : 400} ${fs}px ${AS.DEMO_FONT}`;
      const cap = x.measureText('H').actualBoundingBoxAscent || fs * 0.62;
      x.fillStyle = '#000';
      x.fillText(ch, 50, 200);
      const g = AS.makeGlyph({ ch, src: 'muestra', mask: c, ppe: cap, baseY: 200, originX: 50, adv: (x.measureText(ch).width / cap) * 0.96 });
      if (g) list.push(g);
    }
    demo.set(ch, list);
    return list;
  };
})();
