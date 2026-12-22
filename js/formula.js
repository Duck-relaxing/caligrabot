/* Caligrabot · handwritten formulas: fractions, roots, powers, systems, integrals…
   They are typed between dollar signs, as on a calculator: $x = (-b ± raiz(b^2-4a·c))/(2a)$
   This only decides where each thing goes; render.js supplies the letters in the user's handwriting. */
'use strict';
(function () {
  const AS = (globalThis.window ||= globalThis).AS ||= {};
  const FUN = ['arcsen', 'arcsin', 'arccos', 'arctg', 'arctan', 'sen', 'sin', 'cos', 'tan', 'tg', 'ln', 'log', 'mcm', 'mcd', 'Ruffini'];
  const NOM = { pi: 'π', inf: '∞', alfa: 'α', beta: 'β', omega: 'ω', lambda: 'λ', delta: 'Δ', theta: 'θ', rho: 'ρ', mu: 'μ', phi: 'φ' };
  const ESP = ['raiz', 'sqrt', 'sis', 'int', 'lim', 'ruf', 'barrow'];
  const REL = '=<>≤≥≠≈→⇒∈';
  const LISTA = [...FUN, ...ESP, ...Object.keys(NOM)].sort((a, b) => b.length - a.length);

  const trocear = (s) => {
    s = s.replace(/<=/g, '≤').replace(/>=/g, '≥').replace(/!=/g, '≠').replace(/~=/g, '≈').replace(/=>/g, '⇒').replace(/->/g, '→').replace(/\+-/g, '±').replace(/\*/g, '·').replace(/−/g, '-');
    const T = [];
    for (let i = 0; i < s.length;) {
      const r = s.slice(i);
      let m;
      if (/^\s/.test(r)) { i++; continue; }
      if ((m = /^"([^"]*)"/.exec(r))) T.push({ k: 'txt', s: m[1] });
      else if ((m = /^\d+(?:[.,]\d+)*/.exec(r))) T.push({ k: 'num', s: m[0] });
      else if (/^\p{L}/u.test(r)) {
        const w = LISTA.find((n) => r.startsWith(n));
        if (w) { T.push(NOM[w] ? { k: 'let', s: NOM[w] } : { k: FUN.includes(w) ? 'fun' : 'esp', s: w }); i += w.length; continue; }
        const u = AS.indice && AS.indice(r[0]);
        T.push({ k: 'let', s: r[0] }); i++; continue;
      } else {
        const u = AS.indice && AS.indice(r[0]);
        if (u) {
          // x² and x₁ typed as they are
          let q = '', j = i, v;
          while (j < s.length && (v = AS.indice(s[j])) && v.pos === u.pos) { q += v.c; j++; }
          T.push({ k: 'op', s: u.pos > 0 ? '^' : '_' }, { k: 'op', s: '{' }, ...trocear(q), { k: 'op', s: '}' });
          i = j; continue;
        }
        if (r[0] === '√') { T.push({ k: 'esp', s: 'raiz' }); i++; continue; }
        T.push({ k: 'op', s: r[0] }); i++; continue;
      }
      i += m[0].length;
    }
    return T;
  };

  const PAR = { '(': ')', '[': ']', '{': '}' };
  /* from text to tree. It never fails: whatever it doesn't understand is written as it is */
  const leer = (s) => {
    const T = trocear(s);
    let p = 0;
    const es = (c) => T[p] && T[p].k === 'op' && T[p].s === c;
    const fila = (fin) => {
      const out = [];
      let ini = 0;
      while (p < T.length && !(T[p].k === 'op' && fin.includes(T[p].s))) {
        if (es('/')) {
          p++;
          let a = out.splice(ini);
          if (!a.length || p >= T.length) { out.push(...a, { k: 'op', s: '/' }); ini = out.length; continue; }
          a = a.length === 1 && a[0].k === 'par' && a[0].l === '(' ? a[0].a : a;
          const b = grupo();
          out.push({ k: 'frac', a, b });
          continue;
        }
        const t = T[p];
        if (t.k === 'op' && !(t.s in PAR) && t.s !== '|') { p++; if (t.s === "'" && out.length) { const u = out.pop(); out.push({ k: 'fila', a: [u, { k: 'let', s: "'" }] }); } else { out.push({ k: 'op', s: t.s }); ini = out.length; } continue; }
        if (t.s === '|' && fin.includes('|')) break;
        out.push(atomo());
      }
      return out;
    };
    const cierra = (c) => { if (es(c)) p++; };
    /* what follows / or ^: brackets aren't written */
    const grupo = () => {
      if (es('-') || es('+') || es('±')) { const s = T[p++].s; return [{ k: 'op', s }, ...(p < T.length ? grupo() : [])]; }
      if (p >= T.length) return [];
      if ((es('(') || es('{')) ) { const q = p, l = T[p++].s, a = fila([PAR[l]]); cierra(PAR[l]); if (es('^') || es('_')) { p = q; return [atomo()]; } return a; }
      if (T[p].k === 'op' && !(T[p].s in PAR)) return [{ k: 'op', s: T[p++].s }];
      return [atomo()];
    };
    const indice = () => {
      if (es('(') || es('{')) { const l = T[p++].s, a = fila([PAR[l]]); cierra(PAR[l]); return a; }
      if (es('-') || es('+')) { const s = T[p++].s; return [{ k: 'op', s }, ...(p < T.length ? indice() : [])]; }
      if (p >= T.length) return [];
      const t = T[p++];
      return [t.k === 'esp' && (t.s === 'raiz' || t.s === 'sqrt') ? (p--, atomo()) : t];
    };
    const args = () => { const a = []; if (!es('(')) return [grupo()]; p++; for (;;) { a.push(fila([';', ')'])); if (es(';')) { p++; continue; } cierra(')'); return a; } };
    const atomo = () => {
      const t = T[p++];
      let n = t;
      if (t.k === 'op' && t.s in PAR) { const f = t.s === '{' ? ['}'] : [')', ']'], a = fila(f), r = T[p] && T[p].k === 'op' && f.includes(T[p].s) ? T[p++].s : PAR[t.s]; n = { k: 'par', l: t.s, r, a }; }
      else if (t.k === 'op' && t.s === '|') { const a = fila(['|']); cierra('|'); n = { k: 'par', l: '|', r: '|', a }; }
      else if (t.k === 'esp') {
        if (t.s === 'raiz' || t.s === 'sqrt') { let i = null; if (es('[')) { p++; i = fila([']']); cierra(']'); } n = { k: 'raiz', i, a: args()[0] || [] }; }
        else if (t.s === 'ruf') { const q = args(); n = { k: 'ruf', q: q.map((f) => { const c = [[]]; for (const e of f) if (e.k === 'op' && e.s === '&') c.push([]); else c[c.length - 1].push(e); return c; }) }; }
        else n = { k: t.s, q: args() };
      }
      while (es('^') || es('_')) { const c = T[p++].s, e = indice(); n = n.k === 'idx' && !n[c] ? { ...n, [c]: e } : { k: 'idx', b: n, [c]: e }; }
      return n;
    };
    const out = [];
    while (p < T.length) { out.push(...fila([])); if (p < T.length) out.push({ k: 'op', s: T[p++].s }); }
    return out;
  };

  const EJE = 0.32; // height at which =, + and the fraction bar go
  const alto = (c) => (/[a-zñα-ω]/.test(c) ? (/[bdfhklti]/.test(c) ? 0.95 : /[βθλ]/.test(c) ? 0.92 : 0.56) : /[+\-=·<>≤≥≠≈±→⇒:]/.test(c) ? 0.62 : /[.,;]/.test(c) ? 0.15 : /\d/.test(c) ? 1.04 : 0.96);
  const bajo = (c) => (/[gjpqyñç,;βμρφ]/.test(c) && c !== 'ñ' ? 0.34 : /[()[\]|]/.test(c) ? 0.16 : 0.03);

  /* lays out a tree. adv(c) = width of a letter (in em). Returns { w, a, d, p } in px, with
     p = [{ c, x, y, s }] for letters and [{ l:[[x,y]…], s }] for lines */
  AS.colocarFormula = (arbol, em, adv, idx = 0.6) => {
    const mover = (b, x, y) => b.p.map((q) => (q.l ? { ...q, l: q.l.map(([a, c]) => [a + x, c + y]) } : { ...q, x: q.x + x, y: q.y + y }));
    const vacia = () => ({ w: 0, a: 0, d: 0, p: [] });
    const junta = (o, b, x, y = 0) => { o.p.push(...mover(b, x, y)); o.a = Math.max(o.a, b.a - y); o.d = Math.max(o.d, b.d + y); o.w = Math.max(o.w, x + b.w); };
    const texto = (t, s) => { const o = vacia(); let x = 0; for (const c of t) { if (c !== ' ') { o.p.push({ c, x, y: 0, s }); o.a = Math.max(o.a, alto(c) * s); o.d = Math.max(o.d, bajo(c) * s); } x += adv(c) * s; } o.w = x; return o; };
    const cerco = (c, a, d, s) => {
      // brackets and braces sized to what they enclose
      const y0 = -a - 0.08 * s, y1 = d + 0.08 * s, h = y1 - y0, m = (y0 + y1) / 2, w = Math.min(0.42 * s, 0.16 * s + h * 0.07), izq = '([{'.includes(c), f = (x) => (izq ? w - x * w : x * w);
      const L = c === '|' ? [[0.05 * s, y0], [0.05 * s, y1]]
        : '()'.includes(c) ? [0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map((t) => [f(Math.sin(Math.PI * t) ** 0.7 || 0), y0 + h * t])
          : '[]'.includes(c) ? [[f(0.1), y0], [f(0.9), y0], [f(0.9), y1], [f(0.1), y1]]
            : [[f(0), y0], [f(0.45), y0 + 0.07 * s], [f(0.5), y0 + h * 0.25], [f(0.5), m - 0.12 * s], [f(1), m], [f(0.5), m + 0.12 * s], [f(0.5), y1 - h * 0.25], [f(0.45), y1 - 0.07 * s], [f(0), y1]];
      return { w: (c === '|' ? 0.1 * s : w) + 0.05 * s, a: -y0, d: y1, p: [{ l: L, s }] };
    };
    const fila = (N, s, prof = 0) => {
      const o = vacia();
      let x = 0, ant = null;
      N.forEach((n, i) => {
        let b, izq = 0, der = 0;
        if (n.k === 'op') {
          const uni = !ant || (ant.k === 'op' && ant.s !== '!' && ant.s !== '%' && ant.s !== '°');
          b = texto(n.s, s);
          if (REL.includes(n.s)) { izq = ant ? 0.2 : 0; der = 0.22; }
          else if ('+-±∪∩'.includes(n.s)) { izq = uni ? 0 : 0.13; der = uni ? 0.02 : 0.14; }
          else if ('·:×÷'.includes(n.s)) izq = der = 0.07;
          else if (n.s === ';') der = 0.25;
          else if (n.s === ',') der = 0.15;
        } else {
          b = caja(n, s, prof);
          if (n.k === 'fun' || (n.k === 'idx' && n.b.k === 'fun')) { izq = ant && ant.k !== 'op' ? 0.1 : 0; der = N[i + 1] && N[i + 1].k !== 'par' ? 0.14 : 0.02; }
          else if (['frac', 'raiz', 'ruf'].includes(n.k)) { izq = ant && ant.k !== 'op' ? 0.08 : 0; der = 0.06; }
          else if (n.k === 'txt') izq = ant ? 0.12 : 0;
        }
        x += izq * s; junta(o, b, x); x += b.w + der * s;
        ant = n;
      });
      o.w = x;
      return o;
    };
    const caja = (n, s, prof) => {
      const min = (k) => Math.max(em * 0.5, s * k);
      if (n.k === 'num' || n.k === 'let' || n.k === 'fun' || n.k === 'txt' || n.k === 'op') return texto(n.s, s);
      if (n.k === 'fila') return fila(n.a, s, prof);
      if (n.k === 'par') {
        const b = fila(n.a, s, prof), o = vacia();
        if (b.a <= 1.06 * s && b.d <= 0.36 * s && n.l !== '|') { const l = texto(n.l, s), r = texto(n.r, s); junta(o, l, 0); junta(o, b, l.w); junta(o, r, l.w + b.w); return o; }
        const l = cerco(n.l, b.a, b.d, s), r = cerco(n.r, b.a, b.d, s);
        junta(o, l, 0); junta(o, b, l.w + 0.05 * s); junta(o, r, l.w + b.w + 0.1 * s);
        return o;
      }
      if (n.k === 'frac') {
        const t = min(prof ? 0.8 : 0.88), a = fila(n.a, t, prof + 1), b = fila(n.b, t, prof + 1), w = Math.max(a.w, b.w) + 0.24 * s, o = vacia(), y = -EJE * s;
        junta(o, a, (w - a.w) / 2, y - 0.17 * s - a.d); junta(o, b, (w - b.w) / 2, y + 0.18 * s + b.a);
        o.p.push({ l: [[0, y], [w, y]], s }); o.w = w;
        return o;
      }
      if (n.k === 'raiz') {
        const b = fila(n.a, s, prof), o = vacia(), h = b.a + 0.2 * s, pie = Math.max(0.02 * s, b.d), x0 = n.i ? 0.2 * s : 0, x1 = x0 + 0.42 * s;
        if (n.i) { const i = fila(n.i, min(0.5), prof + 1); junta(o, i, 0, -h * 0.5 - 0.1 * s); }
        o.p.push({ l: [[x0, -h * 0.42], [x0 + 0.1 * s, -h * 0.5], [x0 + 0.24 * s, pie], [x1, -h], [x1 + b.w + 0.1 * s, -h - 0.02 * s]], s });
        junta(o, b, x1 + 0.04 * s); o.w = x1 + b.w + 0.16 * s; o.a = Math.max(o.a, h + 0.04 * s); o.d = Math.max(o.d, pie);
        return o;
      }
      if (n.k === 'idx') {
        const b = caja(n.b, s, prof), t = min(idx), o = vacia();
        junta(o, b, 0);
        let w = b.w;
        if (n['_']) { const e = fila(n['_'], t, prof + 1); junta(o, e, b.w - 0.02 * s, b.d + 0.16 * s); w = Math.max(w, b.w + e.w); }
        if (n['^']) { const e = fila(n['^'], t, prof + 1); junta(o, e, b.w + 0.01 * s, -Math.max(0.46 * s, b.a - 0.36 * s) - e.d); w = Math.max(w, b.w + e.w + 0.03 * s); }
        o.w = w;
        return o;
      }
      if (n.k === 'sis') {
        const F = n.q.map((q) => fila(q, s, prof)), o = vacia(), sep = 0.38 * s, H = F.reduce((a, f) => a + f.a + f.d, 0) + sep * (F.length - 1);
        let y = -EJE * s - H / 2;
        const l = cerco('{', H / 2 + EJE * s, H / 2 - EJE * s, s);
        junta(o, l, 0);
        for (const f of F) { junta(o, f, l.w + 0.12 * s, y + f.a); y += f.a + f.d + sep; }
        return o;
      }
      if (n.k === 'int') {
        const o = vacia(), f = fila(n.q[0] || [], s, prof), v = fila(n.q[1] || [], s, prof), h0 = Math.max(1.25 * s, f.a + 0.2 * s), h1 = Math.max(0.5 * s, f.d + 0.2 * s), w = 0.5 * s;
        o.p.push({ l: [[w, -h0 + 0.12 * s], [w * 0.78, -h0], [w * 0.58, -h0 + 0.2 * s], [w * 0.5, (h1 - h0) / 2], [w * 0.4, h1 - 0.2 * s], [w * 0.22, h1], [0, h1 - 0.12 * s]], s });
        o.a = h0; o.d = h1;
        let x = w + 0.06 * s;
        if (n.q[2]) { const t = min(0.55), a = fila(n.q[2], t, 1), b = fila(n.q[3] || [], t, 1); junta(o, a, w * 0.62, h1 + 0.12 * s); junta(o, b, w + 0.05 * s, -h0 + 0.2 * s); x = Math.max(x, w * 0.62 + a.w * 0.6, w + b.w) + 0.1 * s; }
        junta(o, f, x); x += f.w + 0.14 * s;
        const d = texto('d', s); junta(o, d, x); junta(o, v, x + d.w); o.w = x + d.w + v.w;
        return o;
      }
      if (n.k === 'lim') {
        const o = vacia(), l = texto('lim', s), b = fila(n.q[0] || [], min(0.58), 1), w = Math.max(l.w, b.w), f = fila(n.q[1] || [], s, prof);
        junta(o, l, (w - l.w) / 2); junta(o, b, (w - b.w) / 2, 0.2 * s + b.a); junta(o, f, w + 0.3 * s);
        return o;
      }
      if (n.k === 'barrow') {
        const o = vacia(), f = fila(n.q[0] || [], s, prof), l = cerco('[', f.a, f.d, s), r = cerco(']', f.a, f.d, s), t = min(0.55);
        junta(o, l, 0); junta(o, f, l.w + 0.04 * s); const x = l.w + f.w + 0.08 * s; junta(o, r, x);
        const a = fila(n.q[1] || [], t, 1), b = fila(n.q[2] || [], t, 1); junta(o, a, x + r.w, f.d + 0.12 * s); junta(o, b, x + r.w, -f.a + 0.18 * s);
        return o;
      }
      if (n.k === 'ruf') {
        // synthetic division: root; coefficients; products; results
        const [r, C, P, S] = n.q, o = vacia(), B = (q) => fila(q || [], s, prof), c = C.map(B), q = [vacia(), ...(P || []).map(B)], z = (S || []).map(B), raiz = B(r[0]), lh = 1.3 * s, x0 = raiz.w + 0.25 * s;
        const anc = c.map((b, i) => Math.max(b.w, q[i]?.w || 0, z[i]?.w || 0) + 0.6 * s);
        const y0 = -EJE * s - lh * 0.75;
        junta(o, raiz, 0, y0 + lh);
        let x = x0 + 0.2 * s;
        const xs = [];
        c.forEach((b, i) => { xs.push(x); const der = x + anc[i] - 0.3 * s; junta(o, b, der - b.w, y0); if (q[i]) junta(o, q[i], der - q[i].w, y0 + lh); if (z[i]) junta(o, z[i], der - z[i].w, y0 + 2.25 * lh); x += anc[i]; });
        const yr = y0 + 1.32 * lh, y3 = y0 + 2.5 * lh, ul = xs[xs.length - 1] - 0.08 * s;
        o.p.push({ l: [[x0, y0 - 0.95 * s], [x0, yr + 0.1 * s]], s }, { l: [[0, yr], [x, yr]], s }, { l: [[ul, y3], [ul, yr + 0.12 * s]], s });
        o.w = x; o.d = Math.max(o.d, y3); o.a = Math.max(o.a, 0.95 * s - y0);
        return o;
      }
      return texto(n.s || '', s);
    };
    return fila(arbol, em);
  };
  AS.leerFormula = leer;
  /* splits a long formula at its = and its + − so it fits on several lines */
  AS.partirFormula = (arbol) => {
    const out = [[]];
    arbol.forEach((n, i) => {
      const corta = n.k === 'op' && i && (REL.includes(n.s) || ('+-±'.includes(n.s) && arbol[i - 1].k !== 'op'));
      if (corta) out.push([]);
      out[out.length - 1].push(n);
    });
    return out;
  };
})();
