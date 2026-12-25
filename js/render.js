/* Caligrabot · layout, paper, ink and export (PNG, PDF, SVG, G-code) */
'use strict';
(function () {
  const AS = window.AS;
  AS.PAGE = { W: 1240, H: 1754 }; // A4 at 150 dpi

  const geo = (set) => {
    const W = set.W || AS.PAGE.W, H = set.H || AS.PAGE.H, em = set.size, lh = em * set.lh;
    const top = set.top ?? Math.round(H * 0.085), left = set.margin ?? Math.round(W * 0.13);
    const right = W - (set.marginR ?? Math.round(W * 0.07));
    const maxLines = Math.max(1, Math.floor((H - top - (set.bottom ?? H * 0.05)) / lh));
    return { W, H, em, lh, top, left, right, maxLines };
  };

  /* freehand line between two points */
  function wobble(x0, y0, x1, y1, amp, rnd) {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(L / 14));
    const nx = -(y1 - y0) / (L || 1), ny = (x1 - x0) / (L || 1), pts = [];
    let off = 0, v = 0;
    for (let i = 0; i <= n; i++) {
      v = v * 0.7 + (rnd() * 2 - 1) * amp * 0.5;
      off = off * 0.85 + v;
      const t = i / n;
      pts.push([x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off]);
    }
    return pts;
  }

  const inline = (s) => {
    const out = [];
    let hl = false, acc = false, del = null, ins = false;
    for (let i = 0; i < s.length; i++) {
      if (s.startsWith('~~', i)) { del = del ? null : {}; i++; continue; }
      if (s.startsWith('^^', i)) { ins = !ins; i++; continue; }
      // $…$ is a formula. A price (5$ or $5 and $6) stays as it is
      const mt = s[i] === '$' && /^\$(?!\s)([^$\n]*[^\s$])\$(?!\d)/.exec(s.slice(i));
      if (mt) { out.push({ c: '', hl, acc, del, mat: AS.leerFormula(mt[1]) }); i += mt[0].length - 1; continue; }
      // H_{2}O and x^{2}: subscripts and superscripts (typing ₂ or ² also works)
      const ix = /^([_^])\{([^}\n]{1,24})\}/.exec(s.slice(i, i + 28));
      if (ix) { for (const c of ix[2]) out.push({ c, hl, acc, del, ins, idx: ix[1] === '^' ? 1 : -1 }); i += ix[0].length - 1; continue; }
      const fr = { '½': '12', '¼': '14', '¾': '34', '⅓': '13', '⅔': '23' }[s[i]];
      if (fr) { out.push({ c: fr[0], hl, acc, del, ins, idx: 1 }, { c: '/', hl, acc, del, ins }, { c: fr[1], hl, acc, del, ins, idx: -1 }); continue; }
      const un = AS.indice && AS.indice(s[i]);
      if (un) { out.push({ c: un.c, hl, acc, del, ins, idx: un.pos }); continue; }
      if (s.startsWith('==', i)) { hl = !hl; i++; continue; }
      if (s.startsWith('**', i)) { acc = !acc; i++; continue; }
      out.push({ c: s[i], hl, acc, del, ins });
    }
    return out;
  };

  const parse = (text) => {
    const L = text.replace(/\r/g, '').split('\n'), B = [];
    for (let i = 0; i < L.length; i++) {
      const l = L[i];
      // «:::mapa» … «:::» is a diagram and «:::dibujo Name 60%», a drawing. Mermaid's own fences work too
      const ab = /^\s*(?::::|```)\s*([^:`\s][^:`]*?)\s*$/.exec(l), mer = ab && l.includes('```') && /^mermaid$/i.test(ab[1]), tipo = ab && AS.tipoEsquema && (mer ? 'flujo' : l.includes('`') ? null : AS.tipoEsquema(ab[1]));
      const db = ab && !tipo && /^(?:dibujo|drawing)\s+(.+?)(?:\s+(\d{1,3})\s*%)?$/i.exec(ab[1]);
      if (db && !mer) { B.push({ t: 'dib', n: db[1], an: db[2] ? Math.max(10, Math.min(100, +db[2])) : 70 }); continue; }
      if (tipo) {
        // if the closing mark is missing, it ends at the first blank line, so the rest of the page isn't lost
        let f = i + 1;
        while (f < L.length && !/^\s*(:::|```)/.test(L[f])) f++;
        const cerrado = f < L.length && /^\s*(:::|```)\s*$/.test(L[f]);
        if (!cerrado) { f = i + 1; while (f < L.length && !L[f].trim()) f++; while (f < L.length && L[f].trim() && !/^\s*(:::|```)/.test(L[f])) f++; }
        const lines = L.slice(i + 1, f), que = mer && /^\s*(mindmap|timeline)\s*$/i.exec(lines.find((q) => q.trim()) || '');
        B.push({ t: 'esq', tipo: que ? (que[1].toLowerCase() === 'mindmap' ? 'mapa' : 'linea') : tipo, lines });
        i = cerrado ? f : f - 1;
        continue;
      }
      if (/^#\s/.test(l)) B.push({ t: 'h1', s: l.slice(2) });
      else if (/^##\s/.test(l)) B.push({ t: 'h2', s: l.slice(3) });
      else if (/^>/.test(l)) {
        const lines = [];
        while (i < L.length && /^>/.test(L[i])) lines.push(L[i++].replace(/^>\s?/, ''));
        i--;
        B.push({ t: 'box', lines });
      } else if (/^[-*•]\s/.test(l)) B.push({ t: 'li', s: l.slice(2) });
      else if (/^-{3,}\s*$/.test(l)) B.push({ t: 'hr' });
      else if (/^={3,}\s*$/.test(l)) B.push({ t: 'page' });
      else if (/^:[cd]:/.test(l)) B.push({ t: 'p', s: l.slice(3).trim(), al: l[1] });
      else if (/^\[[ xX]\]\s/.test(l)) B.push({ t: 'num', n: l[1] === ' ' ? '☐' : '☑', s: l.slice(4) });
      else if (/^(\d{1,3}[.)]|[a-z]\))\s+\S/.test(l)) { const m = /^(\S+)\s+(.*)$/.exec(l); B.push({ t: 'num', n: m[1], s: m[2] }); }
      else if (!l.trim()) B.push({ t: 'gap' });
      else B.push({ t: 'p', s: l });
    }
    return B;
  };

  /* ---------- realism options (0-100). Untouched: 50 = as always, 0 = none ---------- */
  AS.OPC = {
    pulir: 60, optico: 85,
    tamV: 50, girV: 50, baseV: 50, espV: 50, torcV: 50, margV: 50, cansa: 0, sepL: 50, sepP: 50,
    mI: 27, mD: 15, mS: 25, mF: 15, margT: 0, margD: 0, margA: 0, // margins in mm and how uneven they are
    tach: 0, repa: 0, enci: 0, tipex: 0, tildes: 0, tipoTach: 'mezcla',
    boli: 'boli', grosor: 50, presion: 50, seco: 0, manchas: 0, borron: 0,
    garab: 0, arrugas: 0, agujeros: false, doblez: false, cafe: false, dorso: false, acabado: 'limpio'
  };
  const opc = (set) => ({ ...AS.OPC, ...(set.op || {}) });
  const exp = (set) => ({ ...AS.XDEF, ...(set.op?.x || {}) });

  const CONFUNDE = { b: 'v', v: 'b', g: 'j', j: 'g', c: 's', s: 'c', z: 's', m: 'n', n: 'm', a: 'e', e: 'a', o: 'u', u: 'o', i: 'e', l: 'r', r: 'l', d: 't', t: 'd', p: 'q', q: 'p', y: 'i' };
  /* a misspelt word the way someone in a hurry would write it. P = weights of each kind of mistake */
  const equivocar = (w, sig, rnd, P = AS.XDEF.pE, pares = CONFUNDE) => {
    const L = w.replace(/[^\p{L}]/gu, ''), n = L.length, tot = Object.values(P).reduce((a, b) => a + b, 0), k = rnd() * tot;
    const a1 = P.adelanta, a2 = a1 + P.medias, a3 = a2 + P.orden, a4 = a3 + P.come, a5 = a4 + P.confunde;
    if (!tot) return '';
    if (sig && sig.length > 2 && k < a1) return sig.replace(/[^\p{L}]/gu, '').slice(0, 2 + Math.floor(rnd() * 5));
    if (n >= 4 && k < a2 && P.medias) return L.slice(0, 2 + Math.floor(rnd() * (n - 2)));
    const i = 1 + Math.floor(rnd() * Math.max(1, n - 2));
    if (k < a3 && P.orden) return L.slice(0, i) + (L[i + 1] || '') + (L[i] || '') + L.slice(i + 2);
    if (k < a4 && P.come) return L.slice(0, i) + L.slice(i + 1);
    if (P.confunde && (k < a5 || !P.repite)) {
      const c = L[i] || L[0], q = pares[c.toLowerCase()] || 'e';
      return L.slice(0, i) + q + L.slice(i + 1);
    }
    return P.repite ? L.slice(0, i) + (L[i] || '') + L.slice(i) : '';
  };
  /* how many words go by between events: from the slider (v) or, if asked for, an exact number per 100 (n) */
  const ritmo = (v, rnd, k = 1, n = 0, irreg = 0.5) => {
    if (!v && !n) return () => false;
    const cada = n ? 100 / n : (7 + 140 * Math.pow(1 - v / 100, 2.4)) * k, sig = () => cada * (1 - irreg + 2 * irreg * rnd());
    let falta = n ? cada * (irreg ? rnd() : 0.5) + 0.5 : cada * (0.15 + rnd() * 0.6);
    return () => { if (--falta > 0) return false; falta = (n ? falta : 0) + sig(); return true; };
  };

  /* strokes of a cross-out between x0 and x1 on line y. X = expert settings */
  const tachon = (AS.tachon = (tipo, x0, x1, y, em, rnd, X = AS.XDEF) => {
    const sale = X.tSale / 100, tb = X.tOnda / 100;
    y -= (X.tAlto / 100) * em;
    const J = () => (rnd() * 2 - 1) * tb, m = y - em * 0.27, a = em * 0.06, W = x1 - x0, out = [], b = a * sale;
    const recta = (dy, w = 0.075) => out.push({ pts: wobble(x0 - em * (0.06 + rnd() * 0.12) * sale, m + dy + J() * a, x1 + em * (0.06 + rnd() * 0.14) * sale, m + dy + J() * a * 1.6, tb, rnd), w });
    if (tipo === 'raya') recta(0);
    else if (tipo === 'doble') { recta(-em * 0.07); recta(em * 0.08); }
    else if (tipo === 'triple') { recta(-em * 0.15); recta(0); recta(em * 0.15); }
    else if (tipo === 'aspa') {
      out.push({ pts: wobble(x0 - b, y - em * 0.62, x1 + b, y + em * 0.06, 1.2 * tb, rnd), w: 0.08 });
      out.push({ pts: wobble(x1 + b, y - em * 0.66, x0 - b, y + em * 0.1, 1.2 * tb, rnd), w: 0.08 });
    } else if (tipo === 'onda') {
      const pts = [], n = Math.max(3, Math.round(W / (em * 0.2)));
      for (let i = 0; i <= n * 4; i++) { const f = i / (n * 4); pts.push([x0 - b + (W + 2 * b) * f, m + Math.sin(f * n * Math.PI * 2) * em * 0.13 * (0.75 + rnd() * 0.4) + J()]); }
      out.push({ pts, w: 0.07 });
    } else if (tipo === 'muelle') {
      const pts = [], n = Math.max(3, Math.round(W / (em * 0.17)));
      for (let i = 0; i <= n * 12; i++) { const f = i / (n * 12), q = f * n * Math.PI * 2; pts.push([x0 + W * f + Math.cos(q) * em * 0.17, m + Math.sin(q) * em * (0.25 + 0.05 * Math.sin(f * 9)) + J() * 0.5]); }
      out.push({ pts, w: 0.07 });
    } else if (tipo === 'zigzag') {
      const pts = [], n = Math.max(3, Math.round(W / (em * 0.24)));
      for (let i = 0; i <= n; i++) pts.push([x0 - b + (W + 2 * b) * (i / n), m + (i % 2 ? -1 : 1) * em * (0.2 + rnd() * 0.08) + J() * a]);
      out.push({ pts, w: 0.075 });
    } else if (tipo === 'diagonales') {
      const n = Math.max(3, Math.round(W / (em * 0.2)));
      for (let i = 0; i < n; i++) { const c = x0 + (W * (i + 0.5)) / n + J() * a; out.push({ pts: wobble(c - em * 0.14, y + em * (0.03 + rnd() * 0.06), c + em * 0.14, y - em * (0.5 + rnd() * 0.12), 0.5 * tb, rnd), w: 0.07 }); }
    } else if (tipo === 'bloque') {
      // a single line going back and forth until everything is covered
      const pts = [], n = 9;
      for (let i = 0; i <= n; i++) { const h = y - em * 0.56 + (em * 0.62 * i) / n; for (const q of i % 2 ? [1, 0.66, 0.33, 0] : [0, 0.33, 0.66, 1]) pts.push([x0 - b + (W + 2 * b) * q + J() * a * 0.6, h + J() * a * 0.35]); }
      out.push({ pts, w: 0.105 });
    } else {
      // scribble: dense back-and-forth that is almost unreadable
      for (let v = 0; v < 2; v++) {
        const pts = [], paso = em * (0.075 + rnd() * 0.035), n = Math.max(6, Math.ceil(W / paso));
        for (let i = 0; i <= n; i++) pts.push([x0 - b + (W + 2 * b) * (i / n) + (i % 2 ? em * 0.12 : 0) * (v ? -1 : 1), (i % 2 ? y - em * (0.5 + rnd() * 0.16) : y + em * (0.02 + rnd() * 0.1))]);
        out.push({ pts, w: 0.085 });
      }
    }
    return out;
  });
  /* a cross-out drawn or scanned by the user. In x, 0-1 is the space the word takes; in y, letter heights from the line */
  const tachonPropio = (AS.tachonPropio = (p, x0, x1, y, em, rnd, X, item) => {
    const W = x1 - x0, n = p.modo === 'repite' ? Math.max(1, Math.round(W / (p.nat * em))) : 1, w = W / n, alt = p.alt / 100, tb = X.tOnda / 100, out = [];
    y -= (X.tAlto / 100) * em;
    for (let i = 0; i < n; i++) {
      // each time it comes out a little different, as when done by hand
      const dy = (rnd() - 0.5) * em * 0.08 * tb, e = 1 + (rnd() - 0.5) * 0.12 * tb, inc = (rnd() - 0.5) * 0.05 * tb, X0 = x0 + i * w;
      const f = ([a, b]) => [X0 + a * w, y + dy + (-0.27 + (b + 0.27) * alt * e) * em + (a - 0.5) * inc * w];
      if (p._c) { const [ax, ay] = f([p.img.x, p.img.y]), [bx, by] = f([p.img.x + p.img.w, p.img.y + p.img.h]); out.push({ t: 'im', p, x: ax, y: ay, w: bx - ax, h: by - ay, color: item.color, a: item.a }); }
      for (const s of p.tr) out.push({ ...item, t: 'line', pts: s.map(f), w: (item.w * p.gr) / 100 });
    }
    return out;
  });

  /* bored doodles for the margins: polylines in a box from -1 to 1 */
  const GARABATOS = AS.GARABATOS = [
    (r) => [Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5; return [Math.cos(a), Math.sin(a)]; })],
    (r) => [Array.from({ length: 60 }, (_, i) => [Math.cos(i / 4) * (i / 60), Math.sin(i / 4) * (i / 60)])],
    (r) => { const c = (x, y, q, a0 = 0, a1 = 6.5) => Array.from({ length: 22 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / 21; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }); return [c(0, 0, 1), c(-0.35, -0.25, 0.08), c(0.35, -0.25, 0.08), c(0, 0.05, 0.55, 0.35, 2.8)]; },
    (r) => [Array.from({ length: 32 }, (_, i) => { const a = (i / 31) * Math.PI * 2; return [Math.pow(Math.sin(a), 3), -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16]; })],
    (r) => { const o = []; for (let k = 0; k < 6; k++) { const b = (k * Math.PI) / 3; o.push(Array.from({ length: 14 }, (_, i) => { const a = (i / 13) * Math.PI * 2; return [Math.cos(b) * 0.62 + Math.cos(a) * 0.32, Math.sin(b) * 0.62 + Math.sin(a) * 0.32]; })); } return [Array.from({ length: 14 }, (_, i) => [Math.cos(i / 2) * 0.27, Math.sin(i / 2) * 0.27]), ...o]; },
    (r) => [[[-0.8, -0.3], [0.3, -0.3], [0.3, 0.8], [-0.8, 0.8], [-0.8, -0.3]], [[-0.3, -0.8], [0.8, -0.8], [0.8, 0.3]], [[-0.8, -0.3], [-0.3, -0.8]], [[0.3, -0.3], [0.8, -0.8]], [[0.3, 0.8], [0.8, 0.3]]],
    (r) => [[[-1, 0.2], [-0.3, -0.3], [0.2, 0.3], [0.9, -0.2]], [[0.45, -0.4], [0.95, -0.22], [0.7, 0.25]]],
    (r) => [Array.from({ length: 13 }, (_, i) => [-1 + i / 6, i % 2 ? -0.4 : 0.4])],
    (r) => [[[-0.4, -1], [-0.55, 1]], [[0.4, -1], [0.25, 1]], [[-1, -0.35], [1, -0.4]], [[-1, 0.35], [1, 0.3]], Array.from({ length: 10 }, (_, i) => [Math.cos(i / 1.4) * 0.22 - 0.05, Math.sin(i / 1.4) * 0.22]), [[0.5, 0.5], [0.9, 0.9]], [[0.9, 0.5], [0.5, 0.9]]]
  ];

  /* Returns [{items:[...]}] — one entry per page */
  AS.layout = (text, set, font) => {
    const G = geo(set), { H, em, lh, top, left, right, maxLines } = G;
    const rnd = AS.mulberry((set.seed || 1) * 9973 + 7 + (set.op?.x?.sem0 || 0) * 15485863), J = () => rnd() * 2 - 1, imp = set.imp;
    // each thing with its own randomness: turning one on doesn't change the others
    const op = opc(set), X = exp(set), propios = set.propios || [], azar = (n) => AS.mulberry((set.seed || 1) * 7919 + n * 104729 + (X['sem' + n] || 0) * 15485863), rE = azar(1), rD = azar(2), rM = azar(3), rB = azar(4), JD = () => rD() * 2 - 1;
    const k50 = (v) => v / 50, kT = k50(op.tamV), kG = k50(op.girV), kB = k50(op.baseV), kE = k50(op.espV), kL = k50(op.torcV), kM = k50(op.margV);
    AS.hueco = X.hueco / 100;
    const espacio = (X.espPal / 100) * (0.55 + 0.9 * op.sepP / 100), aire = (op.sepL - 50) / 50 * 0.09 + X.espLet / 100, gros = 1 + (op.grosor - 50) / 50 * (op.grosor > 50 ? 0.9 : 0.5);
    const pautado = ['rayado', 'cuadriculado', 'milimetrado'].includes(set.paper);
    const irr = X.ritmoAz / 100, tocaTachar = ritmo(op.tach, rE, 1, X.nTach, irr), tocaTipex = ritmo(op.tipex, rE, 1.3, X.nTipex, irr), tocaEncima = ritmo(op.enci, rE, 1.4, X.nEnci, irr), tocaRepasar = ritmo(op.repa, rE, 0.8, X.nRepa, irr);
    // which cross-out comes next: the built-in ones and the user's, by their percentage
    const pesosT = { ...X.pT }, mios = new Map(propios.map((p) => ['p:' + p.id, p]));
    for (const p of propios) if (p.clase === 'tach') pesosT['p:' + p.id] = p.p;
    const queTachon = () => (op.tipoTach === 'mezcla' ? AS.sortear(pesosT, rE()) || 'raya' : op.tipoTach);
    const bolsa = (s) => new Set(s.toLowerCase().split(/[\s,;]+/).filter(Boolean)), siempre = bolsa(X.siempre), nunca = bolsa(X.nunca);
    const pares = X.pares.trim() ? {} : CONFUNDE;
    if (pares !== CONFUNDE) for (const q of X.pares.toLowerCase().split(/[\s,;]+/)) { const [a, b] = [...q.replace(/[^\p{L}]/gu, '')]; if (a && b) { pares[a] = b; pares[b] ||= a; } }
    // letter-by-letter rules
    const rL = azar(5), reglas = new Map(), medias = new Map(), fx = X.ancho / 100;
    for (const q of X.reglas) if (!q.off) for (const c of new Set(q.l.replace(/\s/g, ''))) { if (!reglas.has(c)) reglas.set(c, []); reglas.get(c).push(q); }
    /* how much wider a letter gets on average because of its rules, to work out where to break the line */
    const media = (c) => {
      let m = medias.get(c);
      if (!m) {
        m = { f: fx, mas: 0 };
        for (const q of reglas.get(c) || []) { const p = (q.p / 100) * (q.pos ? 0.4 : 1); m.f *= 1 + ((q.s * q.sx) / 1e4 - 1) * p; m.mas += ((q.izq + q.der) / 100) * p; }
        medias.set(c, m);
      }
      return m;
    };
    const RECTA = { y: 0, s: 1, sx: fx, rot: 0, k: 0, izq: 0, der: 0, a: 1, az: 1, color: '' };
    /* pos: 0 start of word, 1 middle, 2 end, 3 single letter */
    const ajuste = (c, pos) => {
      const l = reglas.get(c);
      if (!l) return RECTA;
      const e = { ...RECTA };
      for (const q of l) {
        if (q.pos && !(q.pos === 'ini' ? pos === 0 || pos === 3 : q.pos === 'fin' ? pos === 2 || pos === 3 : pos === 1)) continue;
        if (q.p < 100 && rL() * 100 >= q.p) continue;
        e.y += q.y / 100; e.s *= q.s / 100; e.sx *= q.sx / 100; e.rot += q.rot; e.k += q.k / 100; e.izq += q.izq / 100; e.der += q.der / 100; e.a *= q.a / 100; e.az *= q.az / 100;
        if (q.color) e.color = q.color;
      }
      return e;
    };
    let pendAnt = 0, margen = 0;
    const cansancio = () => 1 + (op.cansa / 100) * (X.canF / 100) * Math.max(0, Math.min(1, ((pages.length - 1) * (X.canHoja / 100) + Math.max(0, ln) / maxLines - X.canIni / 100) / (1 - X.canIni / 100)));
    const slantK = Math.tan(((set.slant || 0) * Math.PI) / 180);
    const pages = [], missing = new Set();
    let page, ln = -1;
    const newPage = () => {
      page = { items: [], hl: [] }; pages.push(page); ln = -1;
      // not every sheet starts or ends at the same height (on lined paper, whole lines are skipped)
      const v = op.margA / 100, tope = Math.min(X.mAlt, maxLines * (X.mAlt > 4 ? 0.4 : 0.15)), baja = v * rB() * tope, acaba = v * rB() * tope;
      page.dy = lh * (pautado ? Math.round(baja) : baja * 1.2 - v * 0.8);
      page.max = Math.max(3, maxLines - Math.ceil(Math.max(0, page.dy) / lh) - Math.round(acaba));
      // which way the margin drifts on this sheet: almost always inwards, and with a slight curve
      page.giro = (rB() < X.mDentro / 100 ? 1 : -0.55) * (0.65 + rB() * 0.35); page.curva = 0.7 + rB() * 1.1; page.onda = rB() * 6.28;
    };
    const mm = G.W / 210;
    /* how far in each line starts on the left and how much it falls short of (or runs over) the right edge */
    const bordes = (i) => {
      const f = Math.min(1, Math.max(0, i) / Math.max(8, page.max - 1)), T = op.margT / 100, D = op.margD / 100;
      let izq = T * mm * (X.mGiro * page.giro * Math.pow(f, page.curva) + 3 * Math.sin(f * 7 + page.onda));
      const V = Math.max(0, op.margV - 50) / 50;
      if (V) izq += V * mm * (rB() < X.mIzqP / 100 ? X.mIzqG * rB() : X.mIzq * (rB() - 0.35)); // each line starts wherever the hand lands
      let der = 0;
      if (D) der = rB() < X.mDerP / 100 ? -D * mm * X.mDerS * rB() : D * mm * X.mDerC * Math.pow(rB(), 1.6); // sometimes it runs over; it almost always falls short
      izq = Math.max(5 * mm - left, Math.min((right - left) * 0.3, izq));
      der = Math.max(right - (G.W - 4.5 * mm), Math.min((right - left) * 0.35, der));
      return { izq, der };
    };
    newPage();
    const take = () => {
      ln++;
      if (ln >= page.max) { newPage(); ln = 0; }
      return top + page.dy + lh * (ln + 1);
    };
    const skip = () => { if (ln >= 0 && ln < page.max - 1) ln++; };

    const fP = op.pulir / 100, optico = op.optico / 100, listas = new Map(), hechas = new Set();
    const gRef = Object.keys(font.glyphs).length ? AS.referencia(font).grosor : 0.085;
    /* tam = size relative to normal text: in titles and superscripts the pen is the same, so the stroke doesn't fully grow or shrink */
    const variants = (c, tam = 1) => {
      const kt = c + '|' + Math.round(tam * 10);
      let v = listas.get(kt);
      if (v) return v;
      v = font.glyphs[c] || [];
      // letter-by-letter rules: use only certain versions and change the thickness
      let masG = 0, elegidas = null;
      for (const q of reglas.get(c) || []) { masG += q.g; const n = (q.vers.match(/\d+/g) || []).map(Number); if (n.length) elegidas = n; }
      if (elegidas) { const l = v.filter((_, i) => elegidas.includes(i + 1)); if (l.length) v = l; }
      else if (X.nVers) v = v.slice(0, X.nVers);
      // versions the review marks as suspicious aren't used if there are others
      if (!elegidas && v.length > 3 && font._dudosas && fP) { const l = v.filter((g) => !font._dudosas.has(g)); if (l.length >= 3) v = l; }
      // if all of them are suspicious (a "k" that is really an "r"), better one made with the user's stroke
      if (!v.length || (!elegidas && fP && font._dudosas && v.every((g) => font._dudosas.has(g)))) { const h = AS.completar(c, font); if (h.length) { v = h; hechas.add(c); } }
      if (!v.length) { v = AS.demoGlyphs(c); if (v.length) missing.add(c); }
      const extra = ((op.grosor - 50) / 50) * (op.grosor > 50 ? 0.034 : 0.02) + (tam === 1 ? 0 : (gRef / 2) * (1 / tam - 1) * 0.75) + masG * 0.0004;
      v = v.map((g) => AS.pulir(g, font, fP, extra));
      listas.set(kt, v);
      return v;
    };
    const apr = optico ? AS.ajusteMedio(font, fP) * optico : 0;
    const advOf = (c) => {
      if (c === ' ') return espacio;
      const v = variants(c), m = media(c);
      return ((v.length ? v.reduce((a, g) => a + g.adv, 0) / v.length : 0.4) + aire + apr) * m.f + m.mas;
    };

    // never the same version of a letter twice in a row: that's what gives a font away most
    const ultima = new Map();
    const elegir = (c, v) => {
      const n = Math.min(X.noRep, v.length - 1), u = ultima.get(c) || [];
      let i = Math.floor(rnd() * v.length);
      if (n === 1 && i === u[0]) i = (i + 1 + Math.floor(rnd() * (v.length - 1))) % v.length;
      else if (n > 1) while (u.slice(0, n).includes(i)) i = (i + 1) % v.length;
      ultima.set(c, [i, ...u].slice(0, 8));
      return v[i];
    };
    const escribible = (s) => [...s].every((c) => variants(c).length);
    /* puts mistakes among the words of a paragraph */
    const accidentes = (words, frec) => {
      const out = [], txt = (w) => (w || []).map((q) => q.c).join('');
      words.forEach((w, i) => {
        const s = txt(w), libre = !w.some((q) => q.hl || q.del || q.ins || q.mat), letras = s.replace(/[^\p{L}]/gu, '').length, base = w[0];
        if (op.tildes) for (const q of w) if ('áéíóúÁÉÍÓÚ'.includes(q.c) && rE() < op.tildes / 100) q.c = q.c.normalize('NFD')[0];
        const como = (m) => [...m].map((c) => ({ c, hl: false, acc: base.acc }));
        const w0 = s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''), fallar = (sig) => {
          let mal = equivocar(s, sig, rE, X.pE, pares);
          // when an exact amount is requested, it keeps trying until something different comes out
          if (X.nTach || X.nTipex || siempre.size) for (let q = 0; q < 6 && (!mal || mal === s); q++) mal = equivocar(s, sig, rE, X.pE, pares);
          return mal;
        };
        if (libre && siempre.has(w0)) {
          const mal = fallar(txt(words[i + 1])), del = { tipo: queTachon() };
          if (mal && mal !== s && escribible(mal)) out.push(como(mal).map((q) => ({ ...q, del })));
        } else if (libre && letras >= X.tachMin && (!X.tachMax || letras <= X.tachMax) && !nunca.has(w0) && rE() < frec) {
          if (tocaTachar()) {
            const mal = fallar(txt(words[i + 1])), del = { tipo: queTachon() };
            if (mal && mal !== s && escribible(mal)) out.push(como(mal).map((q) => ({ ...q, del })));
          } else if (tocaTipex()) {
            const mal = fallar('');
            if (mal && mal !== s && escribible(mal)) w.debajo = como(mal);
          } else if (i && i < words.length - 1 && letras <= X.enciMax && tocaEncima()) w.forEach((q) => (q.ins = true));
          else if (w.length > 1 && tocaRepasar()) {
            const k = 1 + Math.floor(rE() * (w.length - 1)), c = w[k].c, q = pares[c.toLowerCase()];
            if (/\p{L}/u.test(c)) w[k] = { ...w[k], repaso: q && rE() < X.repaOtra / 100 && variants(q).length ? q : c };
          }
        }
        out.push(w);
      });
      return out;
    };

    const ink = set.color, title = set.titleColor;

    /* lays out a paragraph; returns [{y, x0, x1, page}] per line */
    const paragraph = (chars, o) => {
      const sc = o.scale || 1, indent = o.indent || 0, hang = o.hang ?? indent, width = (o.right ?? right) - left;
      const words = [];
      let w = [];
      for (const ch of chars) {
        if (ch.c === ' ' || ch.c === '\t') { if (w.length) words.push(w); w = []; }
        else w.push(ch);
      }
      if (w.length) words.push(w);
      if (!words.length) return [];
      words.splice(0, words.length, ...accidentes(words, o.frec ?? 1));
      // formulas are measured once; if they don't fit on one line, they are split at their signs
      const colocar = (arbol) => AS.colocarFormula(arbol, sc * em, advOf, X.idxTam / 100), max0 = width - Math.max(indent, hang) - em * 0.6;
      for (let i = 0; i < words.length; i++) {
        const wd = words[i], k = wd.findIndex((q) => q.mat && !q.caja);
        if (k < 0) continue;
        const ch = wd[k], b = colocar(ch.mat), T = b.w > max0 * 0.98 ? AS.partirFormula(ch.mat) : null;
        if (!T || T.length < 2) { ch.caja = b; i--; continue; }
        const trozos = T.map((t, j) => ({ ...ch, mat: t, caja: colocar(t), pega: !!j }));
        words.splice(i, 1, [...wd.slice(0, k), trozos[0]], ...trozos.slice(1).map((q) => [q]));
        words[i + T.length - 1].push(...wd.slice(k + 1));
        i--;
      }
      const hueco = (wd) => (wd[0].pega ? 0.2 : espacio) * sc * em;
      const wWidth = (wd) => wd.reduce((a, ch) => a + (ch.caja ? ch.caja.w + 0.06 * em : advOf(ch.c) * sc * em * (ch.idx ? X.idxTam / 100 : 1)), 0);
      const lines = [];
      let cur = [], cw = 0, first = true;
      // inside a box all the lines shift by the same amount as its frame
      const borde = () => { const b = bordes((ln + 1 + lines.length) % page.max); return o.recuadro ? { izq: o.corre, der: Math.max(0, b.der) } : b; };
      let bd = borde();
      const avail = () => width - (first ? indent : hang) - bd.izq - bd.der;
      const cerrar = (w) => { lines.push({ words: w, ind: (first ? indent : hang) + bd.izq, izq: bd.izq, der: bd.der }); first = false; bd = borde(); };
      for (const wd of words) {
        if (wd[0].ins && !cur.length) wd.forEach((q) => (q.ins = false)); // the start of the line is written normally
        const ww = wd[0].ins ? 0.2 * em : wWidth(wd), sp = hueco(wd);
        if (cur.length && !wd[0].ins && cw + sp + ww > avail()) { cerrar(cur); cur = []; cw = 0; }
        if (!cur.length && ww > avail() && !wd.some((q) => q.mat)) {
          // word longer than the line: it is cut
          let part = [], pw = 0;
          for (const ch of wd) {
            const a = advOf(ch.c) * sc * em * (ch.idx ? X.idxTam / 100 : 1);
            if (part.length && pw + a > avail()) { cerrar([part]); part = []; pw = 0; }
            part.push(ch); pw += a;
          }
          cur = [part]; cw = pw;
          continue;
        }
        cw += (cur.length ? sp : 0) + ww;
        cur.push(wd);
      }
      if (cur.length) cerrar(cur);

      const res = [];
      for (const Lw of lines) {
        // a big fraction or root needs more room: lines are skipped above and below, without splitting it between two sheets
        const cajas = Lw.words.flat().filter((q) => q.caja).map((q) => q.caja), arr = Math.max(0, ...cajas.map((b) => b.a)), aba = Math.max(0, ...cajas.map((b) => b.d));
        const mas = Math.max(0, Math.ceil((arr - lh * 0.86) / lh)), menos = Math.max(0, Math.ceil((aba - lh * 0.3) / lh));
        if (mas + menos && ln + 1 + mas + menos >= page.max && ln > 0) newPage();
        for (let q = 0; q < mas; q++) take();
        const y = take();
        const can = cansancio(), fT = kT * can, fG = kG * can, fB = kB * can, fE = kE * can;
        // neighbouring lines tilt in a similar way, as when the hand moves down
        const slope = (pendAnt = pendAnt * (X.memR / 100) * Math.min(1, kL) + J() * imp * (X.aSlope / 100) * kL * can), amp = imp * (X.aOnda / 100) * em * (0.4 + 0.6 * kL) * can, ph = rnd() * 6.28;
        const flota = JD() * imp * lh * (pautado ? 0.02 : 0.07) * kL * (X.aFlota / 100) - (X.subir / 100) * em;
        margen = Math.max(0, Math.min(em * 1.3 * Math.sqrt(kM), margen * 0.8 + JD() * imp * em * 0.55 * Math.max(0, kM - 0.5)));
        let x = Lw.ind + J() * imp * 0.12 * em * kM + margen;
        if (o.al) {
          const lin = Lw.words.reduce((a, wd, i) => a + (wd[0].ins ? 0 : wWidth(wd)) + (i ? hueco(wd) : 0), 0);
          x += Math.max(0, width - Lw.der - x - lin) * (o.al === 'c' ? 0.5 : 1);
        }
        const x0 = left + x;
        // if it isn't going to fit, the letters are squeezed a little, as anyone does on reaching the edge
        // (recalculated at each word with what is left)
        let cabe = 1;
        const tope = Math.min(width - Lw.der + em * 0.3, G.W - 3.5 * mm - left);
        const quedan = Lw.words.map((wd, i) => (wd[0].ins ? em * 0.05 : Math.max(wWidth(wd), wd.debajo ? wWidth(wd.debajo) : 0)) + (i ? hueco(wd) : 0));
        for (let i = quedan.length - 2; i >= 0; i--) quedan[i] += quedan[i + 1];
        const apretar = (i, px) => (cabe = Math.max(1 - X.apMin / 100, Math.min(1, (tope - px) / (quedan[i] * (1 + 0.03 * imp * (kE + kT) / 2)))));
        let hlStart = null;
        const alt = (px) => flota + slope * px + amp * Math.sin(px / (em * (X.lOnda / 6.25)) + ph);
        // cross-outs: one stroke for each run of crossed-out letters
        let delIni = null, delId = null;
        const flushDel = (endX) => {
          if (!delId) return;
          const tipo = delId.tipo || (delId.tipo = queTachon()), mio = mios.get(tipo), yT = y + alt((delIni + endX) / 2), pinta = { color: X.tColor || o.color, a: X.tAlfa / 100 };
          for (let q = 0; q < X.tPasa; q++) {
            if (mio) page.items.push(...tachonPropio(mio, left + delIni, left + endX, yT, sc * em, rE, X, { ...pinta, w: sc * em * 0.08 * gros * (X.tGros / 100) }));
            else for (const t of tachon(tipo, left + delIni, left + endX, yT, sc * em, rE, X)) page.items.push({ t: 'line', pts: t.pts, ...pinta, w: sc * em * t.w * gros * (X.tGros / 100) });
          }
          delId = null;
        };
        const flushHl = (endX) => { if (hlStart !== null) { page.hl.push({ x0: left + hlStart - 0.08 * em, x1: left + endX + 0.05 * em, y: y - (X.subir / 100) * em, h: sc * em, sk: J() * 2 }); hlStart = null; } };
        Lw.words.forEach((wd, wi) => {
          apretar(wi, x);
          if (wi) {
            const spc = hueco(wd) * cabe * Math.max(X.espMin / 100, 1 + J() * (X.aPal / 100) * imp * fE + (fE > 1.2 && rD() < 0.08 ? rD() * 0.7 * imp : 0));
            if (delId && delId !== wd[0].del) flushDel(x);
            if (!(wd[0].hl && hlStart !== null)) flushHl(x);
            x += spc;
          }
          /* one letter; returns how far it advances */
          let ant = null; // previous letter of the word, to adjust the gap between the two
          const letra = (c, col, px, py, esc, extra = {}, fija = false, pos = 1) => {
            const v = variants(c, Math.round((esc / em) * 10) / 10);
            if (!v.length) return 0.4 * esc;
            const g = elegir(c, v); const R = ajuste(c, pos);
            let s = esc * Math.max(0.3, 1 + J() * (X.aTam / 100) * imp * fT * R.az) * Math.max(0.4, 1 + (op.cansa / 100) * (X.canTam / 100) * (can - 1)) * R.s;
            let junta = 0;
            if (ant && optico && Math.abs(py - ant.py) < em * 0.3) junta = AS.ajustePar(ant.g, ant.s, g, s) * ant.s * optico * cabe * R.sx;
            px += junta + R.izq * esc * cabe;
            if (!fija) ant = { g, s, py };
            const sobra = left + px + g.adv * s * R.sx - (G.W - 2 * mm);
            if (sobra > 0) { s *= 0.8; px = Math.max(3 * mm - left, Math.min(px, G.W - 2 * mm - left - g.adv * s * R.sx)); }
            if (left + px < 0) px = -left;
            page.items.push({
              t: 'g', g, x: left + px, y: y + J() * (X.aBase / 100) * imp * em * fB * R.az + py - R.y * esc, s,
              sx: Math.max(0.3, 1 + JD() * (X.aAncho / 100) * imp * fT * R.az) * R.sx, rot: ((J() * X.aGir * imp * fG * R.az + R.rot) * Math.PI) / 180, k: slantK + JD() * (X.aInc / 100) * imp * fG * R.az + R.k,
              color: R.color || col, a: Math.max(X.presMin / 100, 1 - rnd() * (X.presR / 100) * imp * Math.min(1.4, k50(op.presion)) - (op.presion / 100) * (X.presA / 100) * (0.5 + 0.5 * Math.sin(px / (em * X.presL) + ph * 2))) * R.a, ...extra
            });
            return ((g.adv + aire) * s * R.sx + J() * (X.aHueco / 100) * imp * em * fE * R.az + (R.izq + R.der) * esc) * cabe + junta;
          };
          const col = (ch) => (ch.acc ? set.accent : o.color), sitio = (i, n) => (n === 1 ? 3 : i === 0 ? 0 : i === n - 1 ? 2 : 1);
          if (wd[0].ins) {
            // forgotten word: it is squeezed in above, with its mark
            const e = sc * em * (X.enciTam / 100), an = wd.reduce((a, ch) => a + advOf(ch.c) * e, 0), yy = alt(x);
            let px = Math.max(0, Math.min(right - left - an, x - an / 2));
            const pm = left + x - espacio * em * 0.2;
            ant = null;
            // the mark: two strokes making a point, just one, or nothing
            const pico = [[pm - em * 0.17, y + yy + em * 0.1, pm, y + yy - em * 0.3], [pm, y + yy - em * 0.3, pm + em * 0.15, y + yy + em * 0.1]];
            const marca = { pico, uve: pico.map(([a, b, c, d]) => [a, 2 * (y + yy - em * 0.55) - b, c, 2 * (y + yy - em * 0.55) - d]), raya: [[pm - em * 0.05, y + yy + em * 0.12, pm + em * 0.05, y + yy - em * 0.55]], nada: [] }[X.enciMarca];
            for (const q of marca) page.items.push({ t: 'line', pts: wobble(...q, 0.6, rE), color: o.color, w: em * 0.065 * gros });
            wd.forEach((ch, i) => (px += letra(ch.c, col(ch), px, yy - em * (X.enciAlt / 100), e, {}, false, sitio(i, wd.length))));
            x += em * 0.05;
            return;
          }
          if (wd.debajo) {
            // correction fluid: the mistake, the white patch and the right text on top
            let px = x;
            wd.debajo.forEach((ch, i) => (px += letra(ch.c, col(ch), px, alt(px), sc * em, { tapado: true }, false, sitio(i, wd.debajo.length))));
            ant = null;
            const fin = Math.max(px, x + wWidth(wd)), yy = y + alt(x), pts = [], tm = X.txMargen / 100, x0 = left + x - em * 0.12 * tm, x1 = left + fin + em * 0.06 * tm, n = Math.max(4, Math.round((x1 - x0) / (em * 0.35)));
            for (let i = 0; i <= n; i++) pts.push([x0 + ((x1 - x0) * i) / n, yy - em * (0.8 + rE() * 0.14 + 0.35 * (tm - 1))]);
            pts.push([x1 + em * 0.08 * rE(), yy - em * 0.35]);
            for (let i = n; i >= 0; i--) pts.push([x0 + ((x1 - x0) * i) / n, yy + em * (0.14 + rE() * 0.12 + 0.25 * (tm - 1))]);
            pts.push([x0 - em * 0.08 * rE(), yy - em * 0.3]);
            page.items.push({ t: 'tx', pts });
          }
          for (const [ci, ch] of wd.entries()) {
            const pos = sitio(ci, wd.length), rm = X.repaMueve / 100;
            if (ch.hl && hlStart === null) hlStart = x;
            if (!ch.hl) flushHl(x);
            if (ch.del !== delId) flushDel(x);
            if (ch.del && !delId) { delId = ch.del; delIni = x; }
            if (ch.repaso) { letra(ch.repaso, col(ch), x + JD() * em * 0.02 * rm, alt(x), sc * em, {}, true, pos); letra(ch.c, col(ch), x + JD() * em * 0.025 * rm, alt(x) + JD() * em * 0.02 * rm, sc * em, {}, true, pos); }
            if (ch.caja) {
              // formula: each sign in its place and the bars freehand
              const yy = alt(x), cl = col(ch), W = ch.caja.w, fe = Math.min(1, cabe);
              for (const q of ch.caja.p) {
                ant = null;
                if (q.c) letra(q.c, cl, x + q.x * fe, yy + q.y, q.s, {}, true, 3);
                else {
                  const pts = q.l.map(([a, b]) => [left + x + a * fe, y + yy + b]), rec = pts.length === 2, dib = [];
                  // straight lines with a tremble; curves, smoothed
                  if (rec) dib.push(...wobble(...pts[0], ...pts[1], 0.3 + imp, rE));
                  else pts.forEach((a, i) => { if (i) { const b = pts[i - 1], n = Math.max(2, Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) / (em * 0.12))); for (let z = 1; z <= n; z++) dib.push([b[0] + ((a[0] - b[0]) * z) / n + (rE() - 0.5) * em * 0.02 * imp, b[1] + ((a[1] - b[1]) * z) / n + (rE() - 0.5) * em * 0.02 * imp]); } else dib.push(a); });
                  let v = dib;
                  if (!rec) for (let z = 0; z < 2; z++) v = v.map((c, i) => (i && i < v.length - 1 ? [(v[i - 1][0] + 2 * c[0] + v[i + 1][0]) / 4, (v[i - 1][1] + 2 * c[1] + v[i + 1][1]) / 4] : c));
                  page.items.push({ t: 'line', pts: v, color: cl, w: em * 0.075 * gros });
                }
              }
              ant = null;
              x += (W + 0.06 * em) * fe;
              continue;
            }
            const mini = ch.idx ? X.idxTam / 100 : 1;
            x += letra(ch.c, col(ch), x, alt(x) + (ch.idx ? (ch.idx > 0 ? -X.idxSube / 100 : X.idxBaja / 100) * em * sc : 0), sc * em * mini, {}, false, pos);
          }
        });
        flushDel(x);
        flushHl(x);
        res.push({ y, x0, x1: left + x, page, izq: Lw.izq, arr, aba });
        for (let q = 0; q < menos; q++) take();
      }
      return res;
    };

    const line = (pg, x0, y0, x1, y1, color, w) =>
      pg.items.push({ t: 'line', pts: wobble(x0, y0, x1, y1, 0.6 + imp * 1.6, rnd), color, w: (w || em * 0.07) * gros });

    /* ---------- diagrams and drawings ---------- */
    const rS = azar(5), JS = () => rS() * 2 - 1;
    /* a line made of points, redrawn with a hand's tremble: amp in px */
    const aMano = (pts, amp) => {
      const out = [];
      let dx = 0, dy = 0, vx = 0, vy = 0, sobra = 0;
      const mueve = () => { vx = vx * 0.7 + JS() * amp * 0.4; vy = vy * 0.7 + JS() * amp * 0.4; dx = dx * 0.86 + vx; dy = dy * 0.86 + vy; };
      pts.forEach((p, i) => {
        if (i) {
          const o = pts[i - 1], l = Math.hypot(p[0] - o[0], p[1] - o[1]), n = Math.max(1, Math.ceil(l / 14));
          for (let q = 1; q <= n; q++) { if ((sobra += l / n) > 9) { mueve(); sobra = 0; } out.push([o[0] + ((p[0] - o[0]) * q) / n + dx, o[1] + ((p[1] - o[1]) * q) / n + dy]); }
        } else { mueve(); out.push([p[0] + dx, p[1] + dy]); }
      });
      return out;
    };
    const esp0 = espacio;
    /* text → words measured in letter heights */
    const troceado = new Map();
    const trocear = (s) => {
      if (troceado.has(s)) return troceado.get(s);
      const P = [];
      let w = [];
      for (const ch of [...inline(s), { c: ' ' }]) { if (ch.c === ' ' || ch.c === '\t') { if (w.length) P.push(w); w = []; } else w.push(ch); }
      const R = P.map((q) => {
        const o = { q, w: 0, a: 0, d: 0 };
        for (const ch of q) {
          if (ch.mat) { ch.caja = AS.colocarFormula(ch.mat, 1, advOf, X.idxTam / 100); o.a = Math.max(o.a, ch.caja.a); o.d = Math.max(o.d, ch.caja.d); o.w += ch.caja.w + 0.06; }
          else o.w += advOf(ch.c) * (ch.idx ? X.idxTam / 100 : 1);
        }
        return o;
      });
      troceado.set(s, R);
      return R;
    };
    /* writes words with the user's letters: k = letter height in px, gira = angle, cabe = how squeezed */
    const rotular = (pg, words, x, y, k, col, gira = 0, cabe = 1) => {
      const C = Math.cos(gira), S = Math.sin(gira), tam = Math.max(0.4, Math.round((k / em) * 5) / 5), base = JS() * imp * k * 0.02 * kB, pend = JS() * imp * 0.008 * kL;
      const sitio = (u, v) => [x + u * C - v * S, y + u * S + v * C];
      let u = 0;
      const letra = (c, u, v, s, cl, pos) => {
        const L = variants(c, tam);
        if (!L.length) return;
        const g = elegir(c, L), R = ajuste(c, pos), z = s * Math.max(0.3, 1 + JS() * (X.aTam / 100) * imp * kT * R.az * 0.8) * R.s, [px, py] = sitio(u + R.izq * s * cabe, v + base + u * pend + JS() * (X.aBase / 100) * imp * s * kB * R.az * 0.8 - R.y * s);
        pg.items.push({ t: 'g', g, x: px, y: py, s: z, sx: Math.max(0.3, 1 + JS() * (X.aAncho / 100) * imp * kT * R.az) * R.sx * cabe, rot: gira + ((JS() * X.aGir * imp * kG * R.az + R.rot) * Math.PI) / 180, k: slantK + JS() * (X.aInc / 100) * imp * kG * R.az + R.k, color: R.color || cl, a: Math.max(X.presMin / 100, 1 - rS() * (X.presR / 100) * imp * Math.min(1.4, k50(op.presion))) * R.a });
      };
      words.forEach((p, i) => {
        if (i) u += esp0 * k * cabe;
        const u0 = u;
        p.q.forEach((ch, j) => {
          const cl = ch.acc ? set.accent : col, pos = p.q.length === 1 ? 3 : j === 0 ? 0 : j === p.q.length - 1 ? 2 : 1;
          if (ch.caja) {
            for (const q of ch.caja.p) { if (q.c) letra(q.c, u + q.x * k * cabe, q.y * k, q.s * k, cl, 3); else pg.items.push({ t: 'line', pts: aMano(q.l.map(([a, b]) => sitio(u + a * k * cabe, b * k)), imp * 0.4), color: cl, w: em * 0.07 * gros }); }
            u += (ch.caja.w + 0.06) * k * cabe;
          } else {
            const m = ch.idx ? X.idxTam / 100 : 1;
            letra(ch.c, u, ch.idx ? (ch.idx > 0 ? -X.idxSube / 100 : X.idxBaja / 100) * k : 0, k * m, cl, pos);
            u += advOf(ch.c) * k * m * cabe;
          }
        });
        if (p.q[0].hl && !gira) pg.hl.push({ x0: x + u0 - 0.08 * k, x1: x + u + 0.05 * k, y, h: k, sk: JS() * 2 });
        if (p.q[0].del) { const [a, b] = sitio(u0, 0), [c] = sitio(u, 0); if (!gira) for (const t of tachon('raya', a, c, b, k, rS, X)) pg.items.push({ t: 'line', pts: t.pts, color: X.tColor || col, w: em * t.w * gros, a: X.tAlfa / 100 }); }
      });
    };
    /* finds room for something of h px: on this sheet if it fits, otherwise on a new one. Returns where it starts */
    const aire0 = em * 0.75, libre = () => (page.max - 1 - ln) * lh - aire0;
    const sitioPara = (h) => {
      if (h > libre() + 1 && ln >= 0) newPage();
      const y = top + page.dy + lh * (ln + 1) + aire0;
      ln = Math.min(page.max - 1, ln + Math.max(1, Math.ceil((h + aire0 - em * 0.15) / lh)));
      return y;
    };
    const ANCHO = right - left - em * 0.3, colDe = { tinta: ink, titulo: title, acento: set.accent };
    let menor = Infinity; // smallest letter used in a diagram
    const esquema = (tipo, lines, prof = 0) => {
      const T = { trocear, esp: esp0 }, alto = page.max * lh - aire0;
      let D = AS.colocarEsquema(tipo, lines, T, ANCHO, alto, em);
      if (!D) return;
      // too much for one sheet: it goes in two pieces
      const dos = D.f < (tipo === 'linea' ? 0.8 : 0.5) && prof < 7 && AS.partirEsquema(tipo, lines);
      if (dos) { for (const l of dos) esquema(tipo, l, prof + 1); return; }
      // if with a slightly smaller letter it fits in what is left of this sheet, better than leaving a gap
      if (ln >= 0 && D.h * D.k > libre() && libre() > alto * 0.2) { const E = AS.colocarEsquema(tipo, lines, T, ANCHO, libre(), em); if (E && E.f > D.f * 0.82) D = E; }
      menor = Math.min(menor, D.k);
      const k = D.k, y0 = sitioPara(D.h * k), pg = page, x0 = left + (tipo === 'llaves' || tipo === 'linea' ? em * 0.1 : (right - left - D.w * k) / 2) + JS() * imp * em * 0.2, w = em * 0.07 * gros, amp = (0.5 + imp * 1.5) * Math.min(1, k / 26);
      for (const t of D.trazos) {
        const p = t.pts.map(([a, b]) => [x0 + a * k, y0 + b * k]);
        let pts;
        if (t.curva) pts = aMano(p, amp * 0.9);
        else {
          // straight sides: each corner misses by a little, as without a ruler
          const o = em * 0.06 * imp, q = t.caja ? [...p, p[0]] : p;
          pts = [];
          for (let i = 1; i < q.length; i++) pts.push(...wobble(q[i - 1][0] + (t.caja ? JS() * o : 0), q[i - 1][1] + (t.caja ? JS() * o : 0), q[i][0] + (t.caja ? JS() * o : 0), q[i][1] + (t.caja ? JS() * o : 0), amp * 0.6, rS));
        }
        pg.items.push({ t: 'line', pts, color: colDe[t.col], w });
      }
      for (const t of D.textos) rotular(pg, t.ws, x0 + t.x * k, y0 + t.y * k, k * t.s, colDe[t.col]);
    };
    const dibujo = (b) => {
      const d = AS.buscarDibujo && AS.buscarDibujo(b.n);
      if (!d) { paragraph(inline(_t`(Falta el dibujo «${b.n}»)`), { color: ink, al: 'c', frec: 0 }); return; }
      const alto = page.max * lh - aire0;
      let k = Math.min((ANCHO * b.an) / 100 / d.w, alto / d.h);
      if (ln >= 0 && d.h * k > libre() && libre() > d.h * k * 0.8) k = libre() / d.h;
      const y0 = sitioPara(d.h * k), pg = page, x0 = left + (right - left - d.w * k) / 2, tinta = (c) => (!d.col || (parseInt(c.slice(1, 3), 16) < 48 && parseInt(c.slice(3, 5), 16) < 48 && parseInt(c.slice(5, 7), 16) < 48) ? ink : c);
      for (const t of d.tr) {
        const p = [];
        for (let i = 1; i < t.length; i += 2) p.push([x0 + t[i] * k, y0 + t[i + 1] * k]);
        const l = p.reduce((a, q, i) => a + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
        // small details tremble less, or they would be unrecognisable
        pg.items.push({ t: 'line', pts: aMano(p, imp * 1.5 * Math.min(1, l / (em * 5))), color: tinta(t[0]), w: em * 0.07 * gros });
      }
      if (d.txt) for (const t of d.tx) {
        const W = trocear(t.t), an = W.reduce((a, q) => a + q.w, 0) + esp0 * Math.max(0, W.length - 1), s = t.s * k, hueco = Math.max(0.1, (t.w ? Math.max(t.w, t.s * 2) : t.s * 0.56 * t.t.length) * k), f = Math.min(1, hueco / (an * s || 1)), e = s * Math.max(0.55, f), c = Math.max(0.6, f / Math.max(0.55, f)), des = -(an * e * c) * (t.al === 'c' ? 0.5 : t.al === 'd' ? 1 : 0);
        rotular(pg, W, x0 + t.x * k + des * Math.cos(t.r), y0 + t.y * k + des * Math.sin(t.r), e, tinta(t.c), t.r, c);
      }
    };

    for (const b of parse(text)) {
      if (b.t === 'esq') { esquema(b.tipo, b.lines); continue; }
      if (b.t === 'dib') { dibujo(b); continue; }
      if (b.t === 'page') { if (page.items.length) newPage(); continue; }
      if (b.t === 'gap') { skip(); continue; }
      if (b.t === 'hr') {
        const y = take();
        const b = bordes(ln);
        line(page, left + b.izq, y - lh * 0.35, right - b.der, y - lh * 0.35, ink, em * 0.06);
        continue;
      }
      if (b.t === 'h1' || b.t === 'h2') {
        if (ln >= 0 && b.t === 'h1') skip();
        const h1 = b.t === 'h1', r = paragraph(inline(b.s), { scale: (h1 ? X.h1Tam : X.h2Tam) / 100, color: title, frec: X.hError / 100, al: X.hAl === 'i' ? '' : X.hAl });
        const sub = h1 ? X.h1Sub : X.h2Sub, sep = (X.hSep - X.subir) / 100, gr = em * 0.075 * (X.hGros / 100);
        for (const L of r) {
          if (sub === 'una' || sub === 'dos') line(L.page, L.x0 - em * 0.1, L.y + em * sep, L.x1 + em * 0.15, L.y + em * (sep - 0.04) + J() * em * 0.06, title, gr);
          if (sub === 'dos') line(L.page, L.x0 - em * 0.05, L.y + em * (sep + 0.16), L.x1 + em * 0.1, L.y + em * (sep + 0.13) + J() * em * 0.06, title, gr);
          if (sub === 'onda') { const pts = [], n = Math.max(8, Math.round((L.x1 - L.x0) / (em * 0.07))); for (let i = 0; i <= n; i++) pts.push([L.x0 - em * 0.05 + ((L.x1 - L.x0 + em * 0.1) * i) / n, L.y + em * (sep + 0.055 * Math.sin(i * 0.9) * (0.8 + rnd() * 0.4))]); L.page.items.push({ t: 'line', pts, color: title, w: gr * gros }); }
        }
        continue;
      }
      if (b.t === 'li') {
        const r = paragraph(inline(b.s), { indent: em * (X.lSang / 100), color: ink });
        if (r[0]) {
          const { page: pg, y, izq } = r[0], cx = left + izq + em * 0.38, cy = y - em * (0.3 + X.subir / 100), vt = X.vinTam / 100, rr = em * 0.085 * vt, pts = [];
          for (let a = 0; a <= 6.6; a += 0.7) pts.push([cx + Math.cos(a) * rr * (1 + J() * 0.2), cy + Math.sin(a) * rr]);
          const e = em * 0.16 * vt, forma = { guion: [[[-e, 0], [e, 0]]], flecha: [[[-e * 1.2, 0], [e * 1.2, 0]], [[e * 0.4, -e * 0.7], [e * 1.25, 0], [e * 0.4, e * 0.7]]], cuadro: [[[-e * 0.8, -e * 0.8], [e * 0.8, -e * 0.8], [e * 0.8, e * 0.8], [-e * 0.8, e * 0.8], [-e * 0.8, -e * 0.85]]], aspa: [[[-e * 0.7, -e * 0.7], [e * 0.7, e * 0.7]], [[e * 0.7, -e * 0.7], [-e * 0.7, e * 0.7]]] }[X.vin];
          if (forma) for (const s of forma) pg.items.push({ t: 'line', pts: s.map(([a, b]) => [cx + a + J() * em * 0.012, cy + b + J() * em * 0.012]), color: ink, w: em * 0.075 * gros });
          else pg.items.push({ t: 'line', pts, color: ink, w: em * 0.09 * vt });
        }
        continue;
      }
      if (b.t === 'box') {
        if (ln >= 0) skip();
        const corre = bordes(ln + 1).izq;
        const rows = [], starts = new Map([[page, page.items.length]]);
        for (const s of b.lines) {
          const r = s.trim() ? paragraph(inline(s), { indent: em * 0.55, right: right - em * 0.55, color: ink, recuadro: true, corre }) : [{ y: take(), page }];
          rows.push(...r);
        }
        skip();
        // one box for each page it takes up
        const segs = new Map();
        for (const r of rows) { if (!segs.has(r.page)) segs.set(r.page, []); segs.get(r.page).push(r); }
        for (const [pg, ys] of segs) {
          const y0 = Math.min(...ys.map((r) => r.y - Math.max(lh * 0.8, (r.arr || 0) + em * 0.25))), y1 = Math.max(...ys.map((r) => r.y + Math.max(lh * 0.36, (r.aba || 0) + em * 0.25))), x0 = left + em * 0.1 + corre, x1 = right - em * 0.05;
          const o = em * 0.12 * (X.rSale / 100), tq = (0.5 + imp) * (X.rTiem / 100), pts = [
            ...wobble(x0 - o, y0, x1 + o * 0.5, y0 + J() * 2, tq, rnd),
            ...wobble(x1, y0 - o * 0.5, x1 + J() * 3, y1 + o, tq, rnd),
            ...wobble(x1 + o, y1, x0 - o * 0.3, y1 + J() * 2, tq, rnd),
            ...wobble(x0, y1 + o * 0.4, x0 + J() * 3, y0 - o, tq, rnd)
          ];
          pg.items.splice(starts.get(pg) ?? 0, 0, { t: 'box', x0, y0, x1, y1, pts, color: set.accent, w: em * 0.07 * (X.rGros / 100), fondo: X.rFondo / 100 });
        }
        continue;
      }
      if (b.t === 'num') {
        // numbered list or checkbox: the other lines align with the text, not with the number
        const n = inline(b.n + ' '), hang = n.reduce((a, q) => a + advOf(q.c) * em, 0) + em * 0.08;
        paragraph([...n, ...inline(b.s)], { color: ink, hang });
        continue;
      }
      paragraph(inline(b.s), { color: ink, al: b.al, ...(X.sangria && !b.al ? { indent: X.sangria * mm, hang: 0 } : {}) });
      for (let q = 0; q < X.parr; q++) skip();
    }
    // doodles in the margin, and blots and smudges from the hand
    const suyos = propios.filter((p) => p.clase === 'dib' && p.p > 0), tG = X.garT / 100, pD = { ...X.pD };
    for (const p of suyos) pD['p:' + p.id] = p.p;
    const comun = !suyos.length && !set.op?.x?.pD;
    pages.forEach((pg, n) => {
      const usadas = [];
      const nG = Math.round((op.garab / 100) * X.garN * (0.7 + rM() * 0.6)) || (op.garab && !n ? 1 : 0), finY = pg.items.reduce((a, q) => Math.max(a, q.y ?? 0), top);
      for (let i = 0; i < nG; i++) {
        for (let intento = 0; intento < 12; intento++) {
          // in the left margin, or at the bottom if there is free space
          const abajo = finY < H * 0.75 && rM() < X.garAb / 100, q = Math.min(H * 0.16, abajo ? em * (0.8 + rM() * 1.1) * tG : Math.min(left * 0.42, em * (0.6 + rM() * 0.6) * tG, tG === 1 ? left * 0.3 : Infinity));
          const cx = abajo ? left + q + rM() * (right - left - 2 * q) : Math.max(q + 8, (left - em * 0.6) * (0.3 + rM() * 0.4)), cy = abajo ? finY + lh * 1.6 + q + rM() * Math.max(1, H * 0.94 - finY - lh * 1.6 - 2 * q) : top + rM() * (H * 0.88 - top);
          if (usadas.some((u) => Math.hypot(u[0] - cx, u[1] - cy) < u[2] + q + em * 0.4)) continue;
          usadas.push([cx, cy, q]);
          const a = (rM() - 0.5) * 0.6, c = Math.cos(a), s = Math.sin(a);
          const cual = comun ? null : AS.sortear(pD, rM()), mio = cual && mios.get(cual), col = X.garColor || ink;
          if (!comun && !cual) break;
          const e = mio ? mio.alt / 100 : 1;
          if (mio?._c) pg.items.push({ t: 'im', p: mio, x: cx + mio.img.x * q * e, y: cy + mio.img.y * q * e, w: mio.img.w * q * e, h: mio.img.h * q * e, color: col, a: 0.85 });
          if (mio) { for (const st of mio.tr) pg.items.push({ t: 'line', pts: st.map(([X, Y]) => [cx + (X * c - Y * s) * q * e, cy + (X * s + Y * c) * q * e]), color: col, w: em * 0.065 * gros * (mio.gr / 100), a: 0.85 }); break; }
          const iD = comun ? Math.floor(rM() * GARABATOS.length) : AS.DIBUJOS.findIndex((d) => d[0] === cual);
          for (const st of GARABATOS[iD](rM)) pg.items.push({ t: 'line', pts: st.map(([X, Y]) => [cx + (X * c - Y * s) * q + (rM() - 0.5) * q * 0.07, cy + (X * s + Y * c) * q + (rM() - 0.5) * q * 0.07]), color: col, w: em * 0.06 * gros, a: 0.85 });
          break;
        }
      }
      const letras = pg.items.filter((q) => q.t === 'g');
      if (!letras.length) return;
      const donde = () => letras[Math.floor(rM() * letras.length)];
      for (let i = Math.round((op.manchas / 100) * X.manN * (0.6 + rM() * 0.8)) || (op.manchas ? 1 : 0); i > 0; i--) {
        const q = donde(), rr = em * (0.03 + Math.pow(rM(), 3) * (X.manT / 100)), bx = q.x + (rM() - 0.5) * em * 3, by = q.y + (rM() - 0.7) * em * 1.4, pts = [];
        for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, z = rr * (0.82 + rM() * 0.36); pts.push([bx + Math.cos(a) * z, by + Math.sin(a) * z]); }
        pg.items.push({ t: 'mancha', pts, color: ink, a: 0.75 + rM() * 0.25 });
        if (rr > em * 0.12) for (let k = 0; k < 3; k++) { const a = rM() * 6.3, d = rr * (1.4 + rM() * 1.6), z = rr * 0.16; pg.items.push({ t: 'mancha', pts: [0, 1, 2, 3, 4, 5].map((v) => [bx + Math.cos(a) * d + Math.cos(v) * z, by + Math.sin(a) * d + Math.sin(v) * z]), color: ink, a: 0.8 }); }
      }
      for (let i = Math.round((op.borron / 100) * X.borN * (0.6 + rM() * 0.8)) || (op.borron ? 1 : 0); i > 0; i--) {
        const q = donde();
        pg.items.push({ t: 'borron', x: q.x - em * rM(), y: q.y - em * 1.1, w: em * (2 + rM() * 4), h: em * (1.4 + rM() * 1.2), d: em * (0.25 + rM() * (X.borL / 100)), a: (0.05 + rM() * 0.05) * (X.borA / 100) });
      }
    });
    pages.forEach((pg, i) => { pg.n = i; pg.dorso = pages[i % 2 ? i - 1 : i + 1] || pg; });
    pages.missing = [...missing];
    pages.hechas = [...hechas];
    pages.letraMenor = menor;
    pages.geo = G;
    return pages;
  };

  /* ---------- paper ---------- */
  const paperCache = new Map();
  AS.paper = (set, k = 1) => {
    const G = geo(set), Xp = exp(set), key = [k, set.paper, G.W, G.H, G.lh, G.top, G.left, G.maxLines, Xp.pColor, Xp.lColor, Xp.lFuerza, Xp.lGros, Xp.cuadro, Xp.mLinea, Xp.mColor, Xp.mPos].join('|');
    if (paperCache.has(key)) return paperCache.get(key);
    const c = AS.canvas(G.W * k, G.H * k), x = c.getContext('2d'), rnd = AS.mulberry(42);
    x.scale(k, k);
    const { W, H, lh, top, left } = G;
    // colour of a line: its own or the chosen one, with the chosen strength
    const tono = (r, g, b, a, hex = Xp.lColor, f = Xp.lFuerza / 100) => { if (hex) [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)); return `rgba(${r},${g},${b},${Math.min(1, a * f)})`; };
    const lg = Xp.lGros / 100;
    if (set.paper === 'pergamino') {
      x.fillStyle = '#efdfb6';
      x.fillRect(0, 0, W, H);
      for (let i = 0; i < 70; i++) {
        const px = rnd() * W, py = rnd() * H, r = 60 + rnd() * 260, g = x.createRadialGradient(px, py, 0, px, py, r);
        const dark = rnd() < 0.6;
        g.addColorStop(0, dark ? 'rgba(150,105,45,0.10)' : 'rgba(255,248,225,0.22)');
        g.addColorStop(1, 'rgba(150,105,45,0)');
        x.fillStyle = g;
        x.fillRect(px - r, py - r, 2 * r, 2 * r);
      }
      x.strokeStyle = 'rgba(120,85,35,0.07)';
      x.lineWidth = 1;
      for (let i = 0; i < 900; i++) {
        const px = rnd() * W, py = rnd() * H, a = rnd() * 0.6 - 0.3, l = 8 + rnd() * 30;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
      }
      const v = x.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
      v.addColorStop(0, 'rgba(110,70,20,0)');
      v.addColorStop(1, 'rgba(110,70,20,0.38)');
      x.fillStyle = v;
      x.fillRect(0, 0, W, H);
    } else {
      x.fillStyle = Xp.pColor || { blanco: '#ffffff', reciclado: '#e9e2d3' }[set.paper] || '#fdfdfb';
      x.fillRect(0, 0, W, H);
      if (set.paper === 'reciclado') {
        for (let i = 0; i < 2600; i++) {
          const px = rnd() * W, py = rnd() * H, a = rnd() * 6.28, l = 2 + rnd() * 11;
          x.strokeStyle = rnd() < 0.6 ? 'rgba(110,90,60,0.16)' : 'rgba(255,255,255,0.35)';
          x.lineWidth = 0.6 + rnd();
          x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke();
        }
      }
      if (set.paper === 'puntos') {
        const st = lh * (Xp.cuadro / 100);
        x.fillStyle = tono(80, 95, 130, 0.38);
        for (let y = top % st; y < H; y += st) for (let X = left % st; X < W; X += st) { x.beginPath(); x.arc(X, y, Math.max(1.1, W / 900) * lg, 0, 7); x.fill(); }
      }
      if (set.paper === 'milimetrado') {
        const st = W / 210;
        for (const [n, c] of [[1, tono(226, 120, 80, 0.16)], [5, tono(226, 120, 80, 0.22)], [10, tono(226, 120, 80, 0.36)]]) {
          x.strokeStyle = c; x.lineWidth = lg;
          for (let y = 0; y < H; y += st * n) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
          for (let X = 0; X < W; X += st * n) { x.beginPath(); x.moveTo(X, 0); x.lineTo(X, H); x.stroke(); }
        }
      }
      if (set.paper === 'rayado') {
        x.strokeStyle = tono(70, 125, 200, 0.38);
        x.lineWidth = Math.max(1, W / 900) * lg;
        for (let k = 1; top + lh * k < H - 10; k++) {
          const y = Math.round(top + lh * k) + 0.5;
          x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke();
        }
        x.strokeStyle = tono(220, 70, 80, 0.55, Xp.mColor, 1);
        x.lineWidth = Math.max(1.5, W / 600) * lg;
        const mx = left - G.em * 0.45 + (Xp.mPos * W) / 210;
        if (Xp.mLinea) { x.beginPath(); x.moveTo(mx, 0); x.lineTo(mx, H); x.stroke(); }
      }
      if (set.paper === 'cuadriculado') {
        const step = lh * (Xp.cuadro / 100);
        x.strokeStyle = tono(90, 140, 200, 0.24);
        x.lineWidth = lg;
        for (let y = top % step; y < H; y += step) { x.beginPath(); x.moveTo(0, Math.round(y) + 0.5); x.lineTo(W, Math.round(y) + 0.5); x.stroke(); }
        for (let X = left % step; X < W; X += step) { x.beginPath(); x.moveTo(Math.round(X) + 0.5, 0); x.lineTo(Math.round(X) + 0.5, H); x.stroke(); }
      }
    }
    if (paperCache.size > 12) paperCache.clear();
    paperCache.set(key, c);
    return c;
  };

  /* ---------- ink ---------- */
  const tint = new Map();
  /* tinted letter, with the chosen thickness and type of pen. Returns { c, m } (m = added margin in px) */
  const tinted = (g, color, op) => {
    const gr = op && !g.pulida ? Math.round(op.grosor / 5) * 5 : 50, pl = op?.boli === 'pluma', ro = op?.boli === 'rotulador' ? 14 : 0;
    const k = g.id + color + gr + (pl ? 'p' : '') + ro;
    let o = tint.get(k);
    if (!o) {
      const gordo = Math.max(0, gr - 50) / 50 * 0.032 * g.ppe + ro / 50 * 0.032 * g.ppe, d = pl ? 0.02 * g.ppe + gordo : gordo, m = Math.ceil(d + 1);
      const c = AS.canvas(g.img.width + 2 * m, g.img.height + 2 * m), x = AS.ctx(c);
      if (d > 0.2) {
        // fountain pen: it only thickens diagonally, like a flat nib; the rest, evenly
        const n = pl ? 5 : 8;
        for (let i = 0; i < n; i++) { const [dx, dy] = pl ? [((i / (n - 1)) * 2 - 1) * d, -((i / (n - 1)) * 2 - 1) * d] : [Math.cos((i / n) * 6.2832) * d, Math.sin((i / n) * 6.2832) * d]; x.drawImage(g.img, m + dx, m + dy); }
      }
      x.drawImage(g.img, m, m);
      if (gr < 50) {
        // thinner: the soft edge of the stroke is trimmed
        const id = x.getImageData(0, 0, c.width, c.height), q = id.data, u = ((50 - gr) / 50) * 150;
        for (let i = 3; i < q.length; i += 4) q[i] = q[i] <= u ? 0 : ((q[i] - u) / (255 - u)) * 255;
        x.putImageData(id, 0, 0);
      }
      x.globalCompositeOperation = 'source-in';
      x.fillStyle = color;
      x.fillRect(0, 0, c.width, c.height);
      if (tint.size > 1500) tint.clear();
      tint.set(k, (o = { c, m }));
    }
    return o;
  };
  let grain;
  const grainTile = () => {
    if (grain) return grain;
    grain = AS.canvas(192, 192);
    const x = grain.getContext('2d'), id = x.createImageData(192, 192), r = AS.mulberry(7);
    for (let i = 0; i < 192 * 192; i++) id.data[i * 4 + 3] = r() < 0.5 ? r() * 70 : 0;
    x.putImageData(id, 0, 0);
    return grain;
  };

  /* areas where the pen doesn't write well: thin lines along the stroke */
  const fallos = new Map();
  const falloTile = (v, seed, X) => {
    const k = [v, seed, X.secoN, X.secoT].join('|'), tz = X.secoT / 100;
    if (fallos.has(k)) return fallos.get(k);
    const c = AS.canvas(700, 700), x = c.getContext('2d'), r = AS.mulberry(seed * 13 + 5);
    x.lineCap = 'round';
    for (let z = Math.round(v / 100 * X.secoN) + 1; z > 0; z--) {
      const cx = r() * 700, cy = r() * 700, R = (30 + r() * 90) * tz;
      for (let i = 0; i < 60; i++) {
        const a = r() * 6.28, d = Math.sqrt(r()) * R, px = cx + Math.cos(a) * d * 1.8, py = cy + Math.sin(a) * d * 0.5, l = 3 + r() * 9;
        x.strokeStyle = `rgba(0,0,0,${0.35 + r() * 0.6})`;
        x.lineWidth = 0.7 + r() * 1.6;
        x.beginPath(); x.moveTo(px, py); x.lineTo(px + l * 0.5, py - l); x.stroke();
      }
    }
    if (fallos.size > 8) fallos.clear();
    fallos.set(k, c);
    return c;
  };

  const poly = (x, pts) => { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); };

  /* image of a scanned cross-out or doodle, tinted */
  const tenida = (p, color) => {
    const t = (p._t ||= new Map());
    if (!t.has(color)) {
      const c = AS.canvas(p._c.width, p._c.height), x = c.getContext('2d');
      x.drawImage(p._c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height);
      if (t.size > 12) t.clear();
      t.set(color, c);
    }
    return t.get(color);
  };
  AS.drawItem = (x, it, op) => {
    if (it.t === 'im') {
      x.globalAlpha = it.a;
      x.drawImage(tenida(it.p, it.color), it.x, it.y, it.w, it.h);
      x.globalAlpha = 1;
    } else if (it.t === 'g') {
      const g = it.g;
      x.save();
      x.translate(it.x, it.y);
      x.rotate(it.rot);
      if (it.k) x.transform(1, 0, -it.k, 1, 0, 0);
      if (it.sx) x.scale(it.sx, 1);
      x.globalAlpha = it.a;
      const { c, m } = tinted(g, it.color, op), e = it.s / g.ppe;
      x.drawImage(c, g.ox * it.s - m * e, g.oy * it.s - m * e, c.width * e, c.height * e);
      x.restore();
    } else if (it.t === 'mancha' || it.t === 'tx') {
      x.save();
      // correction fluid erases the ink underneath (leaving a very faint trace); the white is painted on the paper
      if (it.t === 'tx') { x.globalCompositeOperation = 'destination-out'; x.globalAlpha = 1 - (op?.x?.txDeja ?? 6) / 100; } else { x.globalAlpha = it.a; x.fillStyle = it.color; }
      poly(x, it.pts); x.closePath(); x.fill();
      x.restore();
    } else if (it.t === 'borron') {
      // the hand drags the fresh ink
      const w = Math.min(it.w, x.canvas.width / x.getTransform().a - it.x - it.d), sx = Math.max(0, it.x), sy = Math.max(0, it.y);
      if (w < 4) return;
      const kk = x.getTransform().a, c = AS.canvas(w * kk, it.h * kk);
      c.getContext('2d').drawImage(x.canvas, sx * kk, sy * kk, w * kk, it.h * kk, 0, 0, c.width, c.height);
      x.save();
      for (let k = 1; k <= 9; k++) { x.globalAlpha = it.a * (1.5 - k / 9); x.drawImage(c, sx + (it.d * k) / 9, sy + k * 0.35, w, it.h); }
      x.restore();
    } else if (it.t === 'line' || it.t === 'box') {
      if (it.fondo) { x.globalAlpha = it.fondo; x.fillStyle = it.color; x.fillRect(it.x0, it.y0, it.x1 - it.x0, it.y1 - it.y0); }
      x.strokeStyle = it.color;
      x.lineWidth = it.w;
      x.lineCap = x.lineJoin = 'round';
      x.globalAlpha = it.a ?? 1;
      poly(x, it.pts);
      x.stroke();
      x.globalAlpha = 1;
    }
  };
  AS.drawHl = (x, h, color, X = AS.XDEF) => {
    const al = X.hlAlto / 100;
    x.save();
    x.globalAlpha = X.hlAlfa / 100;
    x.fillStyle = color;
    x.beginPath();
    const t = h.y - h.h * (0.27 + 0.43 * al), b = h.y + h.h * (-0.27 + 0.43 * al);
    x.moveTo(h.x0 + h.sk, t); x.lineTo(h.x1 + h.sk, t + 2); x.lineTo(h.x1 - h.sk, b); x.lineTo(h.x0 - h.sk, b - 2);
    x.closePath();
    x.fill();
    x.restore();
  };

  /* things on the paper that go under the ink */
  const adornar = (x, G, op, page, set, X) => {
    const { W, H } = G, r = AS.mulberry((set.seed || 1) * 37 + 11 + (page.n || 0) * 101 + X.sem6 * 7907);
    if (op.dorso && page.dorso) {
      const c = AS.canvas(W, H), q = c.getContext('2d');
      page.dorso.items.forEach((it) => it.t !== 'borron' && AS.drawItem(q, it, op));
      x.save();
      x.globalAlpha = X.dorA / 100; x.translate(W, 0); x.scale(-1, 1);
      for (const [a, b] of [[-1.5, 0], [1.5, 0], [0, 1.5]]) x.drawImage(c, a, b);
      x.restore();
    }
    if (op.cafe) {
      let cx = W * (0.55 + r() * 0.35), cy = H * (0.2 + r() * 0.65);
      const R = W * (0.1 + r() * 0.035) * (X.cafT / 100), a0 = r() * 6.28, cf = X.cafF / 100;
      if (X.cafX) cx = (W * X.cafX) / 100;
      if (X.cafY) cy = (H * X.cafY) / 100;
      x.save();
      x.globalCompositeOperation = 'multiply';
      for (let k = 0; k < 26; k++) {
        const q = R + (r() - 0.5) * W * 0.008, a = a0 + r() * 0.8;
        x.strokeStyle = `rgba(140,88,36,${Math.min(1, (0.03 + r() * 0.07) * cf)})`; x.lineWidth = 1 + r() * W * 0.006;
        x.beginPath(); x.ellipse(cx + (r() - 0.5) * 4, cy + (r() - 0.5) * 4, q, q * 0.985, 0, a, a + 3.4 + r() * 2.6); x.stroke();
      }
      const g = x.createRadialGradient(cx, cy, R * 0.2, cx, cy, R); g.addColorStop(0, 'rgba(150,100,45,0.03)'); g.addColorStop(1, 'rgba(150,100,45,0.09)');
      x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
      for (let k = 0; k < 4; k++) { x.fillStyle = 'rgba(140,88,36,0.16)'; x.beginPath(); x.arc(cx + (r() - 0.5) * R * 4, cy + (r() - 0.5) * R * 3.4, 2 + r() * W * 0.006, 0, 7); x.fill(); }
      x.restore();
    }
  };
  /* light and shadow on the paper, over the ink */
  const relieve = (x, G, op, page, set, X) => {
    const { W, H } = G, r = AS.mulberry((set.seed || 1) * 53 + 29 + (page.n || 0) * 211 + X.sem6 * 7907);
    const pliegue = (x0, y0, x1, y1, f0) => {
      const f = Math.min(1.33, f0);
      const L = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / L, ny = (x1 - x0) / L, d = W * 0.018;
      const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, g = x.createLinearGradient(mx - nx * d, my - ny * d, mx + nx * d, my + ny * d);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.47, `rgba(40,40,60,${0.16 * f})`); g.addColorStop(0.5, `rgba(255,255,255,${0.75 * f})`); g.addColorStop(0.56, `rgba(40,40,60,${0.09 * f})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g;
      x.beginPath(); x.moveTo(x0 - nx * d, y0 - ny * d); x.lineTo(x1 - nx * d, y1 - ny * d); x.lineTo(x1 + nx * d, y1 + ny * d); x.lineTo(x0 + nx * d, y0 + ny * d); x.fill();
    };
    if (op.doblez) {
      const a = [0, H * (0.5 + (r() - 0.5) * 0.01), W, H * (0.5 + (r() - 0.5) * 0.012)], b = [W * (0.5 + (r() - 0.5) * 0.01), 0, W * (0.5 + (r() - 0.5) * 0.012), H], df = X.dobF / 100;
      if (X.dobH) pliegue(...a, 0.8 * df);
      if (X.dobV) pliegue(...b, 0.65 * df);
    }
    for (let i = Math.round((op.arrugas / 100) * X.arrN); i > 0; i--) {
      let px = r() * W, py = r() * H, a = r() * 6.28;
      const f = (0.12 + r() * 0.3) * (X.arrF / 100);
      for (let k = 0; k < 3 + r() * 4; k++) { const l = W * (0.04 + r() * 0.12), qx = px + Math.cos(a) * l, qy = py + Math.sin(a) * l; pliegue(px, py, qx, qy, f); px = qx; py = qy; a += (r() - 0.5) * 1.3; }
    }
    if (op.agujeros) {
      const cx = W * 0.038, R = W * 0.0145 * (X.agT / 100), n = X.agN;
      for (const f of n === 4 ? [0.135, 0.38, 0.62, 0.865] : Array.from({ length: n }, (_, i) => (n === 1 ? 0.5 : n === 2 ? 0.37 + i * 0.26 : 0.09 + (0.82 * i) / (n - 1)))) {
        const cy = H * f, g = x.createRadialGradient(cx + R * 0.25, cy + R * 0.3, R * 0.3, cx, cy, R);
        g.addColorStop(0, '#8b8f99'); g.addColorStop(1, '#5e626c');
        x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill();
        x.strokeStyle = 'rgba(0,0,0,0.18)'; x.lineWidth = 1.5; x.stroke();
      }
    }
  };
  /* final look: scanned sheet or photo taken with a phone */
  const acabar = (c, G, op, page, set, k, X) => {
    if (op.acabado === 'limpio') return c;
    const { W, H } = G, r = AS.mulberry((set.seed || 1) * 71 + 3 + (page.n || 0) * 307 + X.sem6 * 7907), o = AS.canvas(W * k, H * k), x = o.getContext('2d'), foto = op.acabado === 'foto';
    x.scale(k, k);
    x.imageSmoothingQuality = 'high';
    if (foto) {
      // wooden table
      x.fillStyle = X.mesa; x.fillRect(0, 0, W, H);
      for (let i = 0; i < 260; i++) { x.strokeStyle = r() < 0.5 ? 'rgba(40,22,10,0.22)' : 'rgba(170,125,85,0.16)'; x.lineWidth = 1 + r() * 4; const y = r() * H; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(W * 0.3, y + (r() - 0.5) * 24, W * 0.7, y + (r() - 0.5) * 24, W, y + (r() - 0.5) * 14); x.stroke(); }
    } else { x.fillStyle = '#f1f1ef'; x.fillRect(0, 0, W, H); }
    const a = (r() - 0.5) * (foto ? 0.03 : 0.012) * (X.fGiro / 100), e = foto ? X.fZoom / 100 : 0.992;
    x.save();
    x.translate(W / 2 + (r() - 0.5) * W * (foto ? 0.012 : 0.004), H / 2 + (r() - 0.5) * H * (foto ? 0.01 : 0.003)); x.rotate(a); x.scale(e, e);
    x.shadowColor = foto ? 'rgba(0,0,0,0.55)' : 'rgba(0,0,0,0.18)'; x.shadowBlur = (foto ? 26 : 6) * k; x.shadowOffsetX = (foto ? 6 : 1) * k; x.shadowOffsetY = (foto ? 9 : 1) * k;
    x.drawImage(c, -W / 2, -H / 2, W, H);
    x.restore();
    if (foto) {
      // lamp light from one side and the shadow of whoever takes the photo
      const lx = W * (r() < 0.5 ? 0.15 : 0.85), g = x.createRadialGradient(lx, H * 0.1, W * 0.1, lx, H * 0.1, H * 1.05);
      g.addColorStop(0, 'rgba(255,238,205,0.10)'); g.addColorStop(0.45, 'rgba(120,95,70,0.07)'); g.addColorStop(1, `rgba(35,28,40,${X.fSombra / 100})`);
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.globalCompositeOperation = 'multiply'; x.fillStyle = X.fTono; x.fillRect(0, 0, W, H); x.globalCompositeOperation = 'source-over';
    } else { const g = x.createLinearGradient(0, 0, W * 0.06, 0); g.addColorStop(0, `rgba(0,0,0,${X.eSombra / 100})`); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, W * 0.06, H); }
    // camera noise
    const n = AS.canvas(160, 160), nx = n.getContext('2d'), id = nx.createImageData(160, 160);
    for (let i = 0; i < 160 * 160; i++) { const v = r() < 0.5 ? 0 : 255; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = Math.min(255, r() * (foto ? 16 : 9) * (X.fRuido / 100)); }
    nx.putImageData(id, 0, 0);
    x.fillStyle = x.createPattern(n, 'repeat'); x.fillRect(0, 0, W, H);
    return o;
  };

  /* k = scale: 1 for the screen (150 dpi), 2 for printing (300 dpi) */
  AS.renderPage = (page, set, upto = Infinity, k = 1) => {
    const G = geo(set), op = opc(set), X = exp(set), c = AS.canvas(G.W * k, G.H * k), x = c.getContext('2d');
    x.scale(k, k);
    x.drawImage(AS.paper(set, k), 0, 0, G.W, G.H);
    adornar(x, G, op, page, set, X);
    const items = page.items.slice(0, upto);
    for (const it of items) if (it.t === 'tx') { x.save(); x.fillStyle = X.txColor || '#fefefe'; x.shadowColor = 'rgba(60,60,80,0.35)'; x.shadowBlur = 3; x.shadowOffsetY = 1; poly(x, it.pts); x.closePath(); x.fill(); x.restore(); }
    const ink = AS.canvas(G.W * k, G.H * k), ix = ink.getContext('2d');
    ix.scale(k, k);
    ix.imageSmoothingQuality = 'high';
    for (const h of page.hl) AS.drawHl(ix, h, set.hlColor, X);
    items.forEach((it) => AS.drawItem(ix, it, op));
    ix.globalCompositeOperation = 'destination-out';
    // each pen leaves its texture: gel and felt-tip hardly any, pencil a lot
    const veces = { boli: 1, pluma: 0.5, gel: 0, rotulador: 0, lapiz: 3 }[op.boli] ?? 1, grano = X.textura < 0 ? veces : X.textura;
    ix.fillStyle = ix.createPattern(grainTile(), 'repeat');
    for (let v = grano, z = 0; v > 0; v--, z++) { ix.save(); ix.globalAlpha = Math.min(1, v); ix.translate(z * 53, z * 31); ix.fillRect(-z * 53, -z * 31, G.W, G.H); ix.restore(); }
    if (op.seco) { ix.fillStyle = ix.createPattern(falloTile(op.seco, set.seed || 1, X), 'repeat'); ix.fillRect(0, 0, G.W, G.H); }
    x.globalCompositeOperation = 'multiply';
    x.globalAlpha = (op.boli === 'lapiz' ? 0.8 : op.boli === 'rotulador' ? 0.93 : 1) * (X.tintaA / 100);
    x.drawImage(ink, 0, 0, G.W, G.H);
    if (op.boli === 'gel' || op.boli === 'pluma') { x.globalAlpha = 0.35; x.drawImage(ink, 0, 0, G.W, G.H); } // heavier ink
    x.globalAlpha = 1;
    x.globalCompositeOperation = 'source-over';
    relieve(x, G, op, page, set, X);
    return acabar(c, G, op, page, set, k, X);
  };

  /* ---------- vectors ---------- */
  const tp = (it, [px, py]) => {
    const X = (px * (it.sx || 1) - it.k * py) * it.s, Y = py * it.s, c = Math.cos(it.rot), s = Math.sin(it.rot);
    return [c * X - s * Y + it.x, s * X + c * Y + it.y];
  };
  const pagePolys = (AS.pagePolys = (page) => {
    const out = [];
    for (const it of page.items) {
      // the plotter can't erase or smudge: what is covered with correction fluid, and the blots, aren't drawn
      if (it.tapado || ['tx', 'mancha', 'borron'].includes(it.t)) continue;
      if (it.t === 'im') {
        // scanned items become lines along the centre of the stroke
        const p = it.p, g = (p._v ||= { img: p._c, ppe: p._c.width, ox: 0, oy: 0 }), ry = p._c.width / p._c.height;
        for (const st of AS.glyphStrokes(g)) out.push({ pts: st.map(([a, b]) => [it.x + a * it.w, it.y + b * ry * it.h]), color: it.color });
        continue;
      }
      if (it.t === 'g') for (const st of AS.glyphStrokes(it.g)) out.push({ pts: st.map((p) => tp(it, p)), color: it.color });
      else out.push({ pts: it.pts, color: it.color, w: it.w });
    }
    return out;
  });
  const f2 = (n) => Math.round(n * 100) / 100;
  const dPath = (pts) => pts.map(([a, b], i) => (i ? 'L' : 'M') + f2(a) + ' ' + f2(b)).join('');

  AS.pageSVG = (page, set, withHl = true) => {
    const G = geo(set), sw = f2(set.size * 0.075);
    let s = `<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 ${G.W} ${G.H}">\n`;
    if (withHl && page.hl.length)
      s += `<g id="resaltado" fill="${set.hlColor}" opacity="${exp(set).hlAlfa / 100}">${page.hl.map((h) => `<rect x="${f2(h.x0)}" y="${f2(h.y - h.h * 0.7)}" width="${f2(h.x1 - h.x0)}" height="${f2(h.h * 0.86)}"/>`).join('')}</g>\n`;
    const byColor = new Map();
    for (const p of pagePolys(page)) {
      if (!byColor.has(p.color)) byColor.set(p.color, []);
      byColor.get(p.color).push(p);
    }
    for (const [col, ps] of byColor)
      s += `<g id="tinta-${col.replace('#', '')}" fill="none" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">\n${ps.map((p) => `<path d="${dPath(p.pts)}"/>`).join('\n')}\n</g>\n`;
    return s + '</svg>';
  };

  AS.pageGcode = (page, set, o) => {
    const G = geo(set), mm = 210 / G.W;
    let polys = pagePolys(page).map((p) => p.pts.map(([x, y]) => [x * mm + o.ox, (G.H - y) * mm + o.oy]));
    // greedy order to minimise travel
    const ordered = [];
    let cx = 0, cy = 0;
    while (polys.length) {
      let bi = 0, bd = 1e18, rev = false;
      polys.forEach((p, i) => {
        const a = p[0], b = p[p.length - 1];
        const da = (a[0] - cx) ** 2 + (a[1] - cy) ** 2, db = (b[0] - cx) ** 2 + (b[1] - cy) ** 2;
        if (da < bd) { bd = da; bi = i; rev = false; }
        if (db < bd) { bd = db; bi = i; rev = true; }
      });
      let p = polys.splice(bi, 1)[0];
      if (rev) p = p.slice().reverse();
      ordered.push(p);
      [cx, cy] = p[p.length - 1];
    }
    const up = o.mode === 'servo' ? `M3 S${o.up}` : `G0 Z${o.up}`;
    const down = o.mode === 'servo' ? `M3 S${o.down}\nG4 P0.15` : `G1 Z${o.down} F${o.zFeed}`;
    const L = [
      _t('; Caligrabot · G-code para plotter / impresora 3D con bolígrafo'),
      _t`; Página A4 (210 x 297 mm), origen abajo a la izquierda + desplazamiento (${o.ox}, ${o.oy}) mm`,
      _t('G21 ; milímetros'), _t('G90 ; coordenadas absolutas'), up
    ];
    const n = (v) => v.toFixed(2);
    for (const p of ordered) {
      L.push(`G0 X${n(p[0][0])} Y${n(p[0][1])} F${o.travel}`, down);
      for (let i = 1; i < p.length; i++) L.push(`G1 X${n(p[i][0])} Y${n(p[i][1])} F${o.feed}`);
      L.push(up);
    }
    L.push(`G0 X${n(o.ox)} Y${n(o.oy)} F${o.travel}`, o.mode === 'servo' ? 'M5' : '', _t('; fin'));
    return L.join('\n');
  };
})();
