/* Caligrabot · solves maths step by step, with exact rules (no AI and no internet).
   Every result is checked before it is given: if something doesn't add up or it can't do it, it says so. */
'use strict';
(function () {
  const AS = (globalThis.window ||= globalThis).AS ||= {};
  class NoSe extends Error {}
  const nose = (t) => { throw new NoSe(t); };

  /* ---------- exact fractions ---------- */
  const abs = (a) => (a < 0n ? -a : a), mcd = (a, b) => { a = abs(a); b = abs(b); while (b) [a, b] = [b, a % b]; return a; }, mcm = (a, b) => abs(a * b) / (mcd(a, b) || 1n);
  const Q = (n, d = 1n) => { n = BigInt(n); d = BigInt(d); if (!d) nose(_t('Hay una división entre cero.')); if (d < 0n) { n = -n; d = -d; } const g = mcd(n, d) || 1n; return { n: n / g, d: d / g }; };
  const O = Q(0), I = Q(1), mas = (a, b) => Q(a.n * b.d + b.n * a.d, a.d * b.d), neg = (a) => ({ n: -a.n, d: a.d }), menos = (a, b) => mas(a, neg(b)), por = (a, b) => Q(a.n * b.n, a.d * b.d), entre = (a, b) => Q(a.n * b.d, a.d * b.n);
  const ig = (a, b) => a.n === b.n && a.d === b.d, sg = (a) => (a.n > 0n ? 1 : a.n < 0n ? -1 : 0), num = (a) => { const e = a.n / a.d, r = a.n % a.d; return Number(e) + Number(r) / Number(a.d); }, cmp = (a, b) => sg(menos(a, b));
  const elevar = (a, e) => { if (abs(BigInt(e)) > 400n) nose(_t('Ese exponente es demasiado grande.')); if (e < 0) return elevar(entre(I, a), -e); return Q(a.n ** BigInt(e), a.d ** BigInt(e)); };
  const raizN = (v, k) => { if (v < 0n) { if (k % 2) { const r = raizN(-v, k); return r === null ? null : -r; } return null; } let r = BigInt(Math.round(Math.pow(Number(v), 1 / k))); for (let q = r > 1n ? r - 2n : 0n; q <= r + 2n; q++) if (q ** BigInt(k) === v) return q; return null; };
  const raizQ = (a, k = 2) => { const n = raizN(a.n, k), d = raizN(a.d, k); return n === null || d === null ? null : Q(n, d); };
  /* √a = f·√r with r as small as possible */
  const sacar = (v, k = 2) => { let f = 1n, r = v; const K = BigInt(k); for (let p = 2n; p < 2000n && p ** K <= r; p++) while (r % p ** K === 0n) { r /= p ** K; f *= p; } const z = raizN(r, k); if (z !== null) { f *= z; r = 1n; } return [f, r]; };

  let DEC = false; // if the exercise has decimals, the answer has decimals
  const finito = (d) => { while (d % 2n === 0n) d /= 2n; while (d % 5n === 0n) d /= 5n; return d === 1n; };
  const coma = (a) => { const s = a.n < 0n ? '-' : ''; let n = abs(a.n), e = n / a.d, r = n % a.d, o = ''; while (r && o.length < 12) { r *= 10n; o += r / a.d; r %= a.d; } return s + e + (o ? ',' + o : ''); };
  const fq = (a) => (a.d === 1n ? String(a.n) : DEC && finito(a.d) ? coma(a) : `${a.n < 0n ? '-' : ''}(${abs(a.n)})/(${a.d})`);
  const aprox = (x, c = 4) => { const r = Number(x.toFixed(c)); return String(Object.is(r, -0) ? 0 : r).replace('.', ','); };

  /* ---------- from text to expression ---------- */
  const N = (v) => ({ t: 'n', v: typeof v === 'object' ? v : Q(v) }), V = (n) => ({ t: 'v', n }), F = (n, a) => ({ t: 'f', n, a }), POT = (a, b) => ({ t: '^', a, b: typeof b === 'number' ? N(b) : b }), DIV = (a, b) => ({ t: '/', a, b });
  const SUM = (a) => ({ t: '+', a }), PRO = (a) => ({ t: '*', a }), NEG = (a) => ({ t: 'neg', a });
  const FUNC = { arcsen: 'arcsen', arcsin: 'arcsen', arccos: 'arccos', arctg: 'arctg', arctan: 'arctg', sen: 'sen', sin: 'sen', cos: 'cos', tan: 'tg', tg: 'tg', ln: 'ln', log: 'log', exp: 'exp', raiz: 'raiz', sqrt: 'raiz' };
  const PAL = Object.keys(FUNC).sort((a, b) => b.length - a.length);
  const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹⁻ⁿ', SUPN = '0123456789-n';
  const limpiar = (s) => s.replace(/ra[ií]z\s+(?:cuadrada\s+)?de\s+/gi, 'raiz ').replace(/raíz/gi, 'raiz').replace(/\bcoseno(?:\s+de)?\b/gi, 'cos').replace(/\bseno(?:\s+de)?\b/gi, 'sen').replace(/\btangente(?:\s+de)?\b/gi, 'tg').replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁻ⁿ]+/g, (m) => '^(' + [...m].map((c) => SUPN[SUP.indexOf(c)]).join('') + ')').replace(/½/g, '(1/2)').replace(/[−–—]/g, '-').replace(/[×⋅*∙]/g, '·').replace(/÷/g, ':').replace(/\bpi\b/gi, 'π').replace(/√/g, 'raiz').replace(/[[]/g, '[').replace(/º/g, '°').replace(/%\s*de\b/g, '/100·').replace(/%/g, '/100').replace(/≤/g, '<=').replace(/≥/g, '>=');
  const leer = (texto) => {
    const s = limpiar(texto);
    let i = 0;
    const sp = () => { while (/\s/.test(s[i] || '')) i++; }, ve = (c) => { sp(); return s[i] === c; }, come = (c) => (ve(c) ? (i++, true) : false);
    const mal = () => nose(i >= s.length ? _t('Falta algo al final de la expresión.') : _t`No entiendo «${s.slice(i, i + 8)}».`);
    const suma = () => {
      const a = [];
      let sig = 1;
      for (;;) { if (come('+')) continue; if (come('-')) { sig = -sig; continue; } break; }
      const pon = (e) => a.push(sig < 0 ? (e.t === 'n' ? N(neg(e.v)) : NEG(e)) : e);
      pon(prod());
      for (;;) { if (come('+')) sig = 1; else if (come('-')) sig = -1; else break; while (ve('-') || ve('+')) if (come('-')) sig = -sig; else i++; pon(prod()); }
      return a.length > 1 ? SUM(a) : a[0];
    };
    const sigue = () => { sp(); const c = s[i]; return c !== undefined && /[\p{L}(√|[]/u.test(c) && !(c === '|' && enAbs); };
    let enAbs = 0;
    const une = (a, b) => (a.t === '*' ? PRO([...a.a, b]) : PRO([a, b]));
    const prod = () => {
      let L = [{ e: factor() }];
      const junta = () => { const q = L.map((z) => z.e); return q.length > 1 ? PRO(q) : q[0]; }, nu = (e) => e.t === 'n';
      for (;;) {
        if (come('·')) L.push({ e: factor(), x: 1 });
        else if (ve('/')) {
          // the numerator is whatever is right before the slash
          i++;
          const q = [L.pop()];
          while (L.length && q[0].e.t !== '/' && L[L.length - 1].e.t !== '/' && (!q[0].x || (!nu(q[0].e) && !nu(L[L.length - 1].e)))) q.unshift(L.pop());
          L.push({ e: DIV(q.length > 1 ? PRO(q.map((z) => z.e)) : q[0].e, factor()), x: q[0].x });
        } else if (come(':')) { let b = factor(); while (come('/')) b = DIV(b, factor()); L = [{ e: { t: '/', a: junta(), b, op: ':' } }]; }
        else if (sigue()) L.push({ e: factor() }); else return junta();
      }
    };
    const factor = () => {
      if (come('-')) { const f = factor(); return f.t === 'n' ? N(neg(f.v)) : NEG(f); }
      if (come('+')) return factor();
      const b = base();
      if (come('^')) { let e; if (come('{')) { e = suma(); if (!come('}')) mal(); } else e = factor(); return POT(b, e.t === 'p' ? e.a : e); }
      return b;
    };
    const par = () => { if (!come('(')) mal(); const e = suma(); if (!come(')')) nose(_t('Falta cerrar un paréntesis.')); return e; };
    const base = () => {
      sp();
      const r = s.slice(i);
      let m;
      if ((m = /^\d+(?:[.,]\d+)?/.exec(r))) { i += m[0].length; const [e, d = ''] = m[0].split(/[.,]/); if (d) DEC = true; if (come('°')) return { t: 'g', v: Q(BigInt(e + d), 10n ** BigInt(d.length)) }; return { ...N(Q(BigInt(e + d), 10n ** BigInt(d.length))), ...(d ? { dec: 1 } : {}) }; }
      if (s[i] === '(' ) { const e = par(); return e.t === 'n' && !(e.v.n < 0n) || e.t === 'v' ? e : { t: 'p', a: e }; }
      if (s[i] === '[') { i++; const e = suma(); if (!come(']')) nose(_t('Falta cerrar un corchete.')); return { t: 'p', a: e }; }
      if (s[i] === '|') { i++; enAbs++; const e = suma(); enAbs--; if (!come('|')) nose(_t('Falta cerrar un valor absoluto.')); return F('abs', e); }
      const w = PAL.find((n) => r.startsWith(n));
      if (w) {
        i += w.length;
        const f = FUNC[w];
        if (f === 'raiz') { let k = 2; if (come('[')) { m = /^\s*(\d+)\s*\]/.exec(s.slice(i)); if (!m) mal(); k = +m[1]; i += m[0].length; if (k < 2 || k > 20) nose(_t('Ese índice de raíz no vale.')); } sp(); const a = s[i] === '(' ? par() : base(); return { t: 'r', a, k }; }
        let pot = null, bas = null;
        if (f === 'log' && come('_')) { bas = come('(') ? (() => { const e = suma(); come(')'); return e; })() : base(); }
        if (come('^')) pot = base();
        sp();
        let a;
        if (s[i] === '(') a = par();
        else { a = factor(); while (sigue() && !PAL.some((n) => s.slice(i).startsWith(n)) && s[i] !== '(') a = une(a, factor()); }
        if ({ sen: 1, cos: 1, tg: 1 }[f] && a.t === 'n' && a.v.d === 1n && a.v.n >= 15n && a.v.n % 15n === 0n) a = { t: 'g', v: a.v };
        const e = f === 'exp' ? POT(V('e'), a) : { ...F(f, a), ...(bas ? { bas } : {}) };
        return pot ? POT(e, pot) : e;
      }
      if ((m = /^[Δ]?\p{L}(?:_(?:\{[^}]*\}|\([\p{L}\d]+\)|\d+|\p{L}+))?/u.exec(r))) { i += m[0].length; return V(m[0].replace(/[{}()]/g, '')); }
      return mal();
    };
    const e = suma();
    sp();
    if (i < s.length) mal();
    return e;
  };

  /* ---------- from expression to text ---------- */
  const esNeg = (e) => e.t === 'neg' || (e.t === 'q' && e.n < 0n) || (e.t === 'n' && sg(e.v) < 0) || (e.t === '*' && esNeg(e.a[0]));
  const quita = (e) => (e.t === 'neg' ? e.a : e.t === 'q' ? { ...e, n: -e.n } : e.t === 'n' ? N(neg(e.v)) : PRO([quita(e.a[0]), ...e.a.slice(1)]));
  const fraccion = (e) => e.t === 'q' || (e.t === 'n' && e.v.d !== 1n && !(DEC && finito(e.v.d)));
  const simple = (e) => e.t === 'g' || e.t === 'z' || (e.t === 'n' && sg(e.v) >= 0 && !fraccion(e)) || e.t === 'v' || e.t === 'f' || e.t === 'r';
  let DOS = false; // when undoing a square, both signs are written
  const S = (e) => {
    switch (e.t) {
      case 'n': return fq(e.v);
      case 'q': return `${e.n < 0n ? '-' : ''}(${abs(e.n)})/(${e.d})`;
      case 'v': return e.n.replace(/_(.+)$/, (m, a) => (a.length > 1 ? `_{${a}}` : m));
      case 'z': return e.n;
      case 'g': return fq(e.v) + '°';
      case 'p': return `(${S(e.a)})`;
      case 'neg': return '-' + (e.a.t === '+' || esNeg(e.a) ? `(${S(e.a)})` : S(e.a));
      case '+': return e.a.map((q, i) => (i ? (esNeg(q) ? ' - ' + S(suelto(quita(q))) : ' + ' + S(q)) : S(q))).join('');
      case 'f': return e.n === 'abs' ? `|${S(e.a)}|` : `${e.n}${e.bas ? (S(e.bas).length < 2 ? `_${S(e.bas)}` : `_(${S(e.bas)})`) : ''}(${S(e.a)})`;
      case 'r': return `${e.pm && DOS ? '±' : ''}raiz${e.k > 2 ? `[${e.k}]` : ''}(${S(e.a)})`;
      case '^': if (e.a.t === 'f' && !e.a.bas && ['sen', 'cos', 'tg', 'ln'].includes(e.a.n) && e.b.t === 'n' && e.b.v.d === 1n && e.b.v.n > 1n && e.b.v.n < 10n) return `${e.a.n}^${e.b.v.n}(${S(e.a.a)})`;
        return (simple(e.a) || e.a.t === 'p' ? (e.a.t === 'f' && e.a.n !== 'abs' ? `(${S(e.a)})` : S(e.a)) : `(${S(e.a)})`) + (e.b.t === 'n' && sg(e.b.v) >= 0 && e.b.v.d === 1n && e.b.v.n < 10n || (e.b.t === 'v' && e.b.n.length === 1) ? '^' + S(e.b) : `^(${S(e.b)})`);
      case '/': if (e.op === ':') return `${lado(e.a)}:${lado(e.b, 1)}`; if (esNeg(e.a)) return '-' + S(DIV(quita(e.a), e.b)); return `(${S(pel(e.a))})/(${S(pel(e.b))})`;
      case '*': {
        let o = '', ant = null;
        e.a.forEach((f, i) => {
          if (!i && f.t === 'n' && e.a.length > 1 && e.a[1].t !== 'n') { if (ig(f.v, I)) return; if (ig(f.v, neg(I))) { o = '-'; return; } }
          const s = lado(f, i), num = /^[\d]/.test(s) || (/^\(\d+\)\/\(/.test(s) && ant);
          const nn = (z) => z.t === 'n' || (z.t === 'p' && z.a.t === 'n'), b = f.t === '^' ? f.a : f, a = ant && (ant.t === '^' ? ant.a : ant);
          const junto = !ant || (!num && !(nn(f) && nn(ant)) && ((ant.t === 'n') || s[0] === '(' || (a.t === 'v' && b.t === 'v')) && !(s[0] === '(' && /^\(.*\)\/\(/.test(s)) && !(fraccion(ant) && f.t === '/'));
          o += (junto ? '' : '·') + s;
          ant = f;
        });
        return o || '1';
      }
    }
    return '?';
  };
  const suelto = (e) => (e.t === '+' ? { t: 'p', a: e } : e);
  const pel = (e) => (e.t === 'p' ? e.a : e);
  const lado = (e, i = 0) => (e.t === '+' || (i && esNeg(e)) || (e.t === '/' && e.op === ':' && i) || (i && e.t === '*') ? `(${S(e)})` : S(e));

  /* ---------- numerical value, for checking ---------- */
  const logB = (e, x) => (e.bas ? Math.log(x) / Math.log(val(e.bas, {})) : Math.log10(x));
  const val = (e, X) => {
    switch (e.t) {
      case 'n': return num(e.v); case 'q': return Number(e.n) / Number(e.d);
      case 'v': return e.n in X ? X[e.n] : e.n === 'π' ? Math.PI : e.n === 'e' ? Math.E : NaN;
      case 'g': return (num(e.v) * Math.PI) / 180;
      case 'p': return val(e.a, X); case 'neg': return -val(e.a, X);
      case '+': return e.a.reduce((a, q) => a + val(q, X), 0); case '*': return e.a.reduce((a, q) => a * val(q, X), 1);
      case '/': return val(e.a, X) / val(e.b, X);
      case '^': { const b = val(e.a, X), p = val(e.b, X); if (b < 0 && e.b.t === 'n' && e.b.v.d % 2n === 1n && e.b.v.d > 1n) return (e.b.v.n % 2n ? -1 : 1) * Math.pow(-b, p); return Math.pow(b, p); }
      case 'r': { const v = val(e.a, X); return v < 0 && e.k % 2 ? -Math.pow(-v, 1 / e.k) : e.k === 2 ? Math.sqrt(v) : Math.pow(v, 1 / e.k); }
      case 'f': { const v = val(e.a, X); return { sen: Math.sin, cos: Math.cos, tg: Math.tan, ln: Math.log, arcsen: Math.asin, arccos: Math.acos, arctg: Math.atan, abs: Math.abs, log: (x) => logB(e, x) }[e.n](v); }
    }
  };
  const letras = (e, o = new Set()) => { if (!e || typeof e !== 'object') return o; if (e.t === 'v') { if (e.n !== 'π' && e.n !== 'e') o.add(e.n); return o; } for (const k of ['a', 'b', 'bas']) { const q = e[k]; if (Array.isArray(q)) q.forEach((z) => letras(z, o)); else if (q) letras(q, o); } return o; };
  const PRUEBA = [0.37, 1.83, 2.61, -0.71, -1.57, 4.13, 0.913, 7.7, -3.31];
  const casi = (a, b) => Math.abs(a - b) <= 1e-7 * Math.max(1, Math.abs(a), Math.abs(b));
  /* are two expressions worth the same? Several numbers are tried */
  const iguales = (a, b, extra = []) => {
    const L = [...new Set([...letras(a), ...letras(b)])], P = L.length ? [...PRUEBA, ...extra] : [0];
    let bien = 0;
    for (let k = 0; k < P.length; k++) { const X = {}; L.forEach((n, i) => (X[n] = P[(k + i * 2) % P.length] + i * 0.113)); const p = val(a, X), q = val(b, X); if (!Number.isFinite(p) || !Number.isFinite(q)) continue; if (!casi(p, q)) return false; bien++; }
    return bien > 0;
  };

  /* ---------- polynomials in any letter: Map key → {c, m} ---------- */
  const clave = (m) => Object.keys(m).sort().map((k) => k + m[k]).join('');
  const mono = (c, m = {}) => ({ c, m });
  const reune = (L) => { const M = new Map(); for (const q of L) { const k = clave(q.m), a = M.get(k); if (a) a.c = mas(a.c, q.c); else M.set(k, { c: q.c, m: q.m }); } return ordena([...M.values()].filter((q) => sg(q.c))); };
  const grado = (m) => Object.values(m).reduce((a, b) => a + b, 0);
  const ordena = (L) => L.sort((a, b) => grado(b.m) - grado(a.m) || (clave(a.m) < clave(b.m) ? -1 : 1));
  const xMono = (a, b) => { const m = { ...a.m }; for (const k in b.m) m[k] = (m[k] || 0) + b.m[k]; return mono(por(a.c, b.c), m); };
  const xPoli = (A, B) => { if (A.length * B.length > 4000) nose(_t('Sale una expresión demasiado larga.')); return A.flatMap((a) => B.map((b) => xMono(a, b))); };
  /* expression → list of monomials (not combined if crudo). null if it isn't a polynomial */
  const poli = (e, crudo = false) => {
    const r = (() => {
      switch (e.t) {
        case 'n': return [mono(e.v)]; case 'v': return e.n === 'π' || e.n === 'e' ? null : [mono(I, { [e.n]: 1 })];
        case 'p': return poli(e.a, crudo); case 'neg': { const p = poli(e.a, crudo); return p && p.map((q) => mono(neg(q.c), q.m)); }
        case '+': { const o = []; for (const q of e.a) { const p = poli(q, crudo); if (!p) return null; o.push(...p); } return o; }
        case '*': { let o = [mono(I)]; for (const q of e.a) { const p = poli(q, crudo); if (!p) return null; o = xPoli(o, p); } return o; }
        case '/': { const a = poli(e.a, crudo), b = poli(e.b); if (!a || !b || b.length !== 1 || grado(b[0].m)) return null; return a.map((q) => mono(entre(q.c, b[0].c), q.m)); }
        case '^': { const a = poli(e.a, false); if (!a || e.b.t !== 'n' || e.b.v.d !== 1n || e.b.v.n < 0n || e.b.v.n > 30n) return null; let o = [mono(I)]; for (let i = 0; i < Number(e.b.v.n); i++) o = reune(xPoli(o, a)); return o; }
        case 'r': { const a = poli(e.a); if (!a) return null; if (!a.length) return []; if (a.length > 1 || grado(a[0].m)) return null; const q = raizQ(a[0].c, e.k); return q && [mono(q)]; }
      }
      return null;
    })();
    return r && (crudo ? r : reune(r));
  };
  const deMono = (q) => { const L = Object.keys(q.m).sort().filter((k) => q.m[k]).map((k) => (q.m[k] === 1 ? V(k) : POT(V(k), q.m[k]))); return !L.length ? N(q.c) : ig(q.c, I) && L.length === 1 ? L[0] : PRO(ig(q.c, I) ? L : [N(q.c), ...L]); };
  const dePoli = (L) => (!L.length ? N(0) : L.length === 1 ? deMono(L[0]) : SUM(L.map(deMono)));
  /* polynomial in one letter → [c0, c1, …] */
  const coef = (L, x) => { const o = []; for (const q of L) { if (Object.keys(q.m).some((k) => k !== x && q.m[k])) return null; const g = q.m[x] || 0; while (o.length <= g) o.push(O); o[g] = mas(o[g], q.c); } if (!o.length) o.push(O); while (o.length > 1 && !sg(o[o.length - 1])) o.pop(); return o; };
  const deCoef = (c, x) => dePoli(c.map((v, i) => mono(v, i ? { [x]: i } : {})).filter((q) => sg(q.c)).reverse());
  const evalua = (c, v) => c.reduceRight((a, k) => mas(por(a, v), k), O);
  const xCoef = (a, b) => { const o = Array(a.length + b.length - 1).fill(O); a.forEach((p, i) => b.forEach((q, j) => (o[i + j] = mas(o[i + j], por(p, q))))); return o; };
  const divCoef = (a, b) => { a = a.slice(); const q = Array(Math.max(1, a.length - b.length + 1)).fill(O); for (let i = a.length - b.length; i >= 0; i--) { q[i] = entre(a[i + b.length - 1], b[b.length - 1]); b.forEach((k, j) => (a[i + j] = menos(a[i + j], por(q[i], k)))); } while (a.length > 1 && !sg(a[a.length - 1])) a.pop(); return [q, a]; };
  const contenido = (c) => { const L = c.filter(sg), d = L.reduce((a, q) => mcm(a, q.d), 1n), n = L.reduce((a, q) => mcd(a, (q.n * d) / q.d), 0n); return Q(n || 1n, d); };
  const divisores = (n) => { n = abs(n); const o = []; if (n > 10n ** 12n) return [1n]; for (let i = 1n; i * i <= n && i < 100000n; i++) if (n % i === 0n) { o.push(i); if (i * i !== n) o.push(n / i); } return o.sort((a, b) => (a < b ? -1 : 1)); };
  const raizEntera = (c) => {
    const k = contenido(c), e = c.map((q) => entre(q, k).n), P = divisores(e[0]), R = divisores(e[e.length - 1]);
    for (const d of R) for (const p of P) for (const s of [1n, -1n]) { const v = Q(s * p, d); if (!sg(evalua(c, v))) return v; }
    return null;
  };

  /* ---------- factoring ---------- */
  const parRaiz = (x, r) => (sg(r) === 0 ? V(x) : r.d === 1n || DEC ? SUM([V(x), N(neg(r))]) : SUM([PRO([N(r.d), V(x)]), N(-r.n)]));
  const factores = (c0, x, pasos) => {
    // returns { k, F:[{c, e}] } with c = coefficients of each factor
    let c = c0.slice();
    const L = [], pon = (q) => { const y = L.find((z) => z.c.length === q.length && z.c.every((v, i) => ig(v, q[i]))); if (y) y.e++; else L.push({ c: q, e: 1 }); };
    let k = contenido(c); if (sg(c[c.length - 1]) < 0) k = neg(k);
    c = c.map((q) => entre(q, k));
    let g = 0; while (c.length > 1 && !sg(c[0])) { c.shift(); g++; }
    for (let i = 0; i < g; i++) pon([O, I]);
    const escribe = (resto) => S(producto(k, [...L, ...(resto ? [{ c: resto, e: 1 }] : [])], x));
    if (pasos && (g || !ig(k, I))) pasos.push({ n: g ? _t('Saco factor común') : _t('Saco factor común el número'), f: `= ${escribe(c.length > 1 || !ig(c[0], I) ? c : null)}`, c: 'ig' });
    while (c.length > 3) {
      const r = raizEntera(c);
      if (!r) break;
      const [q] = divCoef(c, [neg(r), I]);
      if (pasos) {
        const alto = c.slice().reverse(), baja = [alto[0]], prod = [];
        for (let i = 1; i < alto.length; i++) { const p = por(r, baja[i - 1]); prod.push(fq(p)); baja.push(mas(alto[i], p)); }
        pasos.push({ n: _t`Pruebo con los divisores de ${fq(abs(c[0].n) ? Q(abs(c[0].n)) : I)}. Con ${x} = $${fq(r)}$ da 0, así que hago Ruffini`, f: `ruf(${fq(r)}; ${alto.map(fq).join('&')}; ${prod.join('&')}; ${baja.map(fq).join('&')})` });
      }
      const nu = [Q(-r.n), Q(r.d)]; pon(nu); c = q.map((v) => entre(v, Q(r.d)));
      if (pasos) pasos.push({ n: _t('Queda'), f: `= ${escribe(c.length > 1 ? c : null)}`, c: 'ig' });
    }
    if (c.length === 3) {
      const [C, B, A] = c, D = menos(por(B, B), por(Q(4), por(A, C))), s = sg(D) >= 0 ? raizQ(D) : null;
      if (s) {
        const r1 = entre(menos(s, B), por(Q(2), A)), r2 = entre(menos(neg(s), B), por(Q(2), A));
        if (pasos) {
          const id = !sg(B) ? _t('Es una diferencia de cuadrados: a² − b² = (a + b)(a − b)') : ig(r1, r2) ? _t`Es un cuadrado perfecto: a² ${sg(B) > 0 ? '+' : '−'} 2ab + b² = (a ${sg(B) > 0 ? '+' : '−'} b)²` : null;
          if (id) pasos.push({ n: id }); else { pasos.push({ n: _t('Para el de segundo grado, resuelvo la ecuación'), f: `${S(deCoef(c, x))} = 0` }); formula2(c, x, pasos, true); }
        }
        for (const r of [r1, r2]) pon([Q(-r.n), Q(r.d)]);
        c = [I];
      }
    }
    if (c.length > 1) pon(c);
    return { k, F: L };
  };
  const producto = (k, L, x) => {
    const fs = L.map(({ c, e }) => { const b = deCoef(c, x), p = b.t === '+' ? { t: 'p', a: b } : b; return e > 1 ? POT(p, e) : p; });
    if (!fs.length) return N(k);
    return ig(k, I) && fs.length === 1 ? pel(fs[0]) : PRO(ig(k, I) ? fs : [N(k), ...fs]);
  };
  const factorizar = (e) => {
    const p = poli(e), L = [...letras(e)];
    if (!p || L.length !== 1) nose(_t('Solo sé factorizar polinomios con una letra.'));
    const x = L[0], c = coef(p, x), pasos = [{ f: S(e), c: 'ini' }];
    if (c.length < 2) nose(_t('No hay nada que factorizar.'));
    const d = S(dePoli(p)); if (d !== S(e)) pasos.push({ n: _t('Ordeno el polinomio'), f: `= ${d}`, c: 'ig' });
    const f = factores(c, x, pasos), r = S(producto(f.k, f.F, x));
    if (f.F.length === 1 && f.F[0].e === 1 && ig(f.k, I)) pasos.push({ n: _t('No tiene raíces fraccionarias: no se puede descomponer más') });
    return { pasos, fin: [{ f: `${d} = ${r}`, c: 'eq' }], base: e };
  };

  /* ---------- operations with numbers ---------- */
  const hay = (e, f) => { if (f(e)) return true; for (const k of ['a', 'b']) { const q = e[k]; if (Array.isArray(q) ? q.some((z) => hay(z, f)) : q && typeof q === 'object' && q.t && hay(q, f)) return true; } return false; };
  const esV = (e) => e.t === 'n' || e.t === 'q';
  const vq = (e) => (e.t === 'q' ? Q(e.n, e.d) : e.v);
  const mapa = (e, f) => { const o = { ...e }; for (const k of ['a', 'b']) { const q = e[k]; if (Array.isArray(q)) o[k] = q.map(f); else if (q && q.t) o[k] = f(q); } return o; };
  const frac = (e) => e.t === 'q' || (e.t === 'n' && e.v.d !== 1n);
  /* one round of calculation, in the usual order. Returns [expression, what was done] */
  const ronda = (e, notas) => {
    if (esV(e)) return e.t === 'q' && !e.fijo && mcd(e.n, e.d) > 1n ? (notas.add(_t('Simplifico')), N(Q(e.n, e.d))) : e.t === 'q' && !e.fijo ? N(Q(e.n, e.d)) : e;
    // brackets first
    const grupo = (q) => q.t === 'p' && !esV(q.a);
    if (e.t === 'p') { const r = ronda(e.a, notas); return esV(r) ? r : { t: 'p', a: r }; }
    if (hay(e, grupo)) {
      const baja = (q) => (q.t === 'p' ? (esV(q.a) ? q.a : (notas.add(_t('Primero los paréntesis')), ronda(q, notas))) : hay(q, grupo) ? mapa(q, baja) : q);
      return mapa(e, baja);
    }
    if (e.t === 'neg') { const r = ronda(e.a, notas); return r.t === 'n' ? N(neg(r.v)) : r.t === 'q' ? { ...r, n: -r.n } : NEG(r); }
    if (hay(e, (q) => q.t === 'q' && !q.fijo && mcd(q.n, q.d) > 1n)) { const baja = (q) => (q.t === 'q' ? ronda(q, notas) : mapa(q, baja)); return baja(e); }
    if (hay(e, (q) => q.t === '^' || q.t === 'r' || q.t === 'f')) {
      const baja = (q) => {
        if (q.t === '^') {
          if (q.a.t === 'p' && esV(q.a.a)) q = { ...q, a: q.a.a };
          if (!esV(q.a) || !esV(q.b)) return { ...q, a: esV(q.a) ? q.a : ronda(q.a, notas), b: esV(q.b) ? q.b : ronda(q.b, notas) };
          const b = vq(q.a), x = vq(q.b);
          notas.add(_t('Hago las potencias y las raíces'));
          if (x.d !== 1n) { const r = raizQ(b, Number(x.d)); return r ? N(elevar(r, Number(x.n))) : nose(_t('Sale una raíz que no es exacta.')); }
          if (!sg(b) && sg(x) <= 0) nose(sg(x) ? _t('Hay una división entre cero.') : _t('0 elevado a 0 no está definido.'));
          return N(elevar(b, Number(x.n)));
        }
        if (q.t === 'r') { if (!esV(q.a)) return { ...q, a: ronda(q.a, notas) }; notas.add(_t('Hago las potencias y las raíces')); return N(raizQ(vq(q.a), q.k) || nose('raiz')); }
        if (q.t === 'f') { if (q.n !== 'abs') nose('func'); if (!esV(q.a)) return { ...q, a: ronda(q.a, notas) }; const v = vq(q.a); return N(sg(v) < 0 ? neg(v) : v); }
        return mapa(q, baja);
      };
      return baja(e);
    }
    const mul = (q) => q.t === '*' || q.t === '/';
    if (hay(e, mul)) {
      const baja = (q) => {
        if (!mul(q)) return mapa(q, baja);
        const partes = Array.isArray(q.a) ? q.a : [q.a, q.b];
        if (!partes.every(esV)) return mapa(q, (z) => (esV(z) ? z : baja(z)));
        if (q.t === '/') {
          const a = vq(q.a), b = vq(q.b);
          if (!sg(b)) nose(_t('Hay una división entre cero.'));
          if (DEC && finito(entre(a, b).d)) { notas.add(_t('Multiplico y divido')); return N(entre(a, b)); }
          if (a.d === 1n && b.d === 1n) { const r = Q(a.n, b.n); if (r.d === 1n) { notas.add(_t('Multiplico y divido')); return N(r); } return { t: 'q', n: b.n < 0n ? -a.n : a.n, d: abs(b.n) }; }
          notas.add(_t('Para dividir fracciones, multiplico en cruz'));
          return { t: 'q', n: (b.n < 0n ? -1n : 1n) * a.n * b.d, d: a.d * abs(b.n) };
        }
        const v = q.a.map(vq);
        notas.add(_t('Multiplico y divido'));
        if (DEC || v.every((z) => z.d === 1n)) return N(v.reduce(por, I));
        return { t: 'q', n: v.reduce((a, z) => a * z.n, 1n), d: v.reduce((a, z) => a * z.d, 1n) };
      };
      return baja(e);
    }
    // only additions and subtractions left
    const v = e.a;
    if (!v.every(esV)) return mapa(e, (q) => ronda(q, notas));
    const den = v.map((q) => (q.t === 'q' ? q.d : q.v.d));
    if (DEC && den.every(finito) || den.every((d) => d === 1n)) { notas.add(_t('Sumo y resto')); return N(v.map(vq).reduce(mas, O)); }
    const m = den.reduce(mcm, 1n);
    if (den.every((d) => d === m)) { notas.add(_t('Sumo los numeradores')); return { t: 'q', n: v.reduce((a, q) => a + (q.t === 'q' ? q.n : q.v.n), 0n), d: m }; }
    notas.add(_t`Pongo el mismo denominador, ${m}`);
    return SUM(v.map((q) => { const z = vq(q); return { t: 'q', n: (z.n * m) / z.d, d: m, fijo: true }; }));
  };
  /* numbers with roots: Map radicand → coefficient */
  const raices = (e) => {
    const uno = (r, c) => new Map(sg(c) ? [[r, c]] : []), su = (A, B, s = I) => { const o = new Map(A); for (const [r, c] of B) { const v = mas(o.get(r) || O, por(c, s)); if (sg(v)) o.set(r, v); else o.delete(r); } return o; };
    const mu = (A, B) => { let o = new Map(); for (const [r, c] of A) for (const [q, d] of B) { const [f, z] = sacar(r * q); o = su(o, uno(z, por(por(c, d), Q(f)))); } return o; };
    const f = (q) => {
      switch (q.t) {
        case 'n': case 'q': return uno(1n, vq(q)); case 'p': return f(q.a); case 'neg': return su(new Map(), f(q.a), neg(I));
        case '+': return q.a.map(f).reduce((a, b) => su(a, b)); case '*': return q.a.map(f).reduce(mu);
        case '/': { const a = f(q.a), b = f(q.b); if (!b.size) nose(_t('Hay una división entre cero.')); if (b.size === 1) { const [r, c] = [...b][0]; return mu(a, uno(r, entre(I, por(c, Q(r))))); } if (b.size === 2) { const L = [...b], conj = new Map([L[0], [L[1][0], neg(L[1][1])]]), d = mu(b, conj); if (d.size === 1 && d.has(1n)) return mu(mu(a, conj), uno(1n, entre(I, d.get(1n)))); } return nose('raíces'); }
        case '^': { const b = f(q.a), x = q.b.t === 'n' ? q.b.v : nose('raíces'); if (x.d !== 1n || x.n < 0n || x.n > 12n) nose('raíces'); let o = uno(1n, I); for (let i = 0; i < Number(x.n); i++) o = mu(o, b); return o; }
        case 'r': { const a = f(q.a); if (q.k !== 2) nose('raíces'); if (!a.size) return a; if (a.size > 1 || !a.has(1n)) nose('raíces'); const v = a.get(1n); if (sg(v) < 0) nose(_t('La raíz cuadrada de un número negativo no es un número real.')); const [s, r] = sacar(v.n * v.d); return uno(r, Q(s, v.d)); }
      }
      return nose('raíces');
    };
    return f(e);
  };
  const deRaices = (M) => { const L = [...M].sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([r, c]) => { const q = { t: 'r', a: N(r), k: 2 }; if (r === 1n) return N(c); if (ig(c, I)) return q; if (c.d === 1n || DEC) return PRO([N(c), q]); const n = abs(c.n), z = DIV(n === 1n ? q : PRO([N(n), q]), N(c.d)); return sg(c) < 0 ? NEG(z) : z; }); return !L.length ? N(0) : L.length === 1 ? L[0] : SUM(L); };
  const inexacta = (e) => hay(e, (q) => { if (q.t !== 'r') return false; try { const p = poli(q.a); return !(p && (!p.length || raizQ(p[0].c, q.k))); } catch { return true; } });
  const SENO = { 0: [O, 1n], 30: [Q(1, 2), 1n], 45: [Q(1, 2), 2n], 60: [Q(1, 2), 3n], 90: [I, 1n] };
  const seno = (g) => { g = ((g % 360) + 360) % 360; const s = g > 180 ? -1 : 1; g %= 180; if (g > 90) g = 180 - g; const q = SENO[g]; return q && new Map(sg(q[0]) ? [[q[1], s < 0 ? neg(q[0]) : q[0]]] : []); };
  /* sin 30°, log 100, ln e… with their exact value; anything without one stays as it is */
  const conocidos = (e, lista = []) => {
    const q = mapa(e, (z) => conocidos(z, lista)), apunta = (v) => { lista.push(`${S(q)} = ${S(v)}`); return v.t === 'n' || v.t === 'r' ? v : { t: 'p', a: v }; };
    if (q.t === '^' && q.a.t === 'v' && q.a.n === 'e' && q.b.t === 'n' && !sg(q.b.v)) return apunta(N(1));
    if (q.t !== 'f') return q;
    const a = pel(q.a);
    if ({ sen: 1, cos: 1, tg: 1 }[q.n]) {
      if (letras(a).size || (a.t !== 'g' && !hay(a, (z) => z.t === 'v' && z.n === 'π') && !(a.t === 'n' && !sg(a.v)))) return q;
      const g = (val(a, {}) * 180) / Math.PI, k = Math.round(g); if (Math.abs(g - k) > 1e-9) return q;
      const x = seno(k), y = seno(k + 90); if (!x || !y) return q;
      if (q.n === 'tg' && !y.size) nose(_t('La tangente de ese ángulo no existe.'));
      return apunta(deRaices(q.n === 'sen' ? x : q.n === 'cos' ? y : raices(DIV(deRaices(x), { t: 'p', a: deRaices(y) }))));
    }
    if (q.n === 'ln') return a.t === 'v' && a.n === 'e' ? apunta(N(1)) : a.t === 'n' && ig(a.v, I) ? apunta(N(0)) : a.t === '^' && a.a.t === 'v' && a.a.n === 'e' && a.b.t === 'n' ? apunta(a.b) : q;
    if (q.n === 'log' && a.t === 'n' && sg(a.v) > 0) { const B = q.bas ? (q.bas.t === 'n' ? q.bas.v : null) : Q(10); if (B && sg(B) > 0 && !ig(B, I)) for (let k = -30; k <= 30; k++) if (ig(elevar(B, k), a.v)) return apunta(N(k)); }
    return q;
  };
  const calcular = (e) => {
    const pasos = [{ f: S(e), c: 'ini' }], e0 = e, lista = [];
    if (hay(e, (q) => q.t === 'f' && q.n !== 'abs')) {
      const c = conocidos(e, lista);
      if (!hay(c, (q) => (q.t === 'f' && q.n !== 'abs') || q.t === 'v' || q.t === 'g')) { const L = [...new Set(lista)]; if (c.t !== 'n' && c.t !== 'r' && c.t !== 'p') L.forEach((f, i) => pasos.push({ n: i ? null : _t('Pongo los valores que conozco'), f })); e = pel(c); pasos.push({ f: '= ' + S(e), c: 'ig' }); if (!hay(e, (q) => q.a) || S(deRaices(raices(e))) === S(e)) return { pasos, fin: [{ f: `${S(e0)} = ${S(e)}` }], base: e0 }; }
    }
    if (hay(e, (q) => (q.t === 'f' && q.n !== 'abs') || (q.t === 'v'))) { const v = val(e, {}); if (!Number.isFinite(v)) nose(_t('Ese cálculo no da un número real.')); if (hay(e, (q) => q.t === 'f' && ['sen', 'cos', 'tg'].includes(q.n) && !hay(q, (z) => z.t === 'g'))) pasos.push({ n: _t('El ángulo está en radianes') }); return { pasos, fin: [{ f: `${S(e)} ≈ ${aprox(v)}` }], base: e }; }
    if (inexacta(e)) {
      const M = raices(e), simp = (q) => { if (q.t !== 'r' || q.k !== 2) return mapa(q, simp); const a = simp(q.a), p = poli(a); return p && p.length === 1 ? deRaices(raices({ ...q, a: N(p[0].c) })) : { ...q, a }; };
      const s = S(simp(e)), r = S(deRaices(M));
      const q0 = pel(e), ra = (q) => q.t === 'r' || (q.t === '*' && q.a.some((z) => z.t === 'r'));
      if (q0.t === '^' && q0.b.t === 'n' && ig(q0.b.v, Q(2)) && pel(q0.a).t === '+' && pel(q0.a).a.length === 2) { const [a, b] = pel(q0.a).a, m = esNeg(b), B = m ? quita(b) : b, c2 = (z) => (simple(z) ? S(z) : `(${S(z)})`); pasos.push({ n: _t`Cuadrado de una ${m ? _t('resta') : _t('suma')}: a² ${m ? '−' : '+'} 2ab + b²`, f: `= ${c2(a)}^2 ${m ? '-' : '+'} 2·${c2(a)}·${c2(B)} + ${c2(B)}^2`, c: 'ig' }); }
      if (q0.t === '/' && q0.op !== ':') { const d = pel(q0.b), n = lado(pel(q0.a)); if (ra(d)) { const z = d.t === 'r' ? d : d.a.find((w) => w.t === 'r'); pasos.push({ n: _t('Multiplico arriba y abajo por la raíz'), f: `= (${n}·${S(z)})/(${S(d)}·${S(z)})`, c: 'ig' }); } else if (d.t === '+' && d.a.length === 2) { const c = SUM([d.a[0], esNeg(d.a[1]) ? quita(d.a[1]) : NEG(d.a[1])]); pasos.push({ n: _t('Multiplico arriba y abajo por el conjugado'), f: `= (${n}·(${S(c)}))/((${S(d)})(${S(c)}))`, c: 'ig' }); } }
      if (s !== S(e) && s !== r) pasos.push({ n: _t('Saco de las raíces lo que se puede'), f: '= ' + s, c: 'ig' });
      if (r !== S(e)) pasos.push({ n: s !== S(e) && !hay(e, (q) => q.t === '/' || q.t === '^') ? _t('Junto las raíces iguales') : _t('Opero'), f: '= ' + r, c: 'ig' });
      return { pasos, fin: [{ f: `${r}${/raiz/.test(r) ? ' ≈ ' + aprox(val(deRaices(M), {})) : ''}` }], base: e };
    }
    let a = e, ult = S(e);
    for (let i = 0; i < 60; i++) {
      const notas = new Set(), par = hay(a, (q) => q.t === 'p' && !esV(q.a)), b = ronda(a, notas), s = S(b); if (par) { const u = [...notas].slice(-1)[0] || _t('opero'); notas.clear(); notas.add(_t('Dentro del paréntesis, ') + u[0].toLowerCase() + u.slice(1)); }
      if (s !== ult) { pasos.push({ n: [...notas].slice(-1)[0], f: '= ' + s, c: 'ig' }); ult = s; }
      else if (esV(b) && !(b.t === 'q')) break;
      a = b;
      if (i > 55) nose(_t('El cálculo es demasiado largo.'));
    }
    return { pasos, fin: [{ f: S(a), c: 'fin' }], base: e };
  };

  /* ---------- expanding and simplifying ---------- */
  const terminos = (e) => (e.t === '+' ? e.a : e.t === 'p' ? terminos(e.a) : [e]);
  const conParen = (e) => hay(e, (q) => q.t === 'p' || (q.t === '^' && q.a.t !== 'v' && q.a.t !== 'n'));
  /* removes the brackets from each term without combining anything yet */
  const abrir = (e) => SUM(terminos(e).flatMap((t) => { const p = poli(t, true); return p.filter((q) => sg(q.c)).map(deMono); }));
  const textoS = (e) => (e.t === '+' && !e.a.length ? '0' : e.t === '+' && e.a.length === 1 ? S(e.a[0]) : S(e));
  const notables = (e, pasos) => {
    // (a ± b)² and (a + b)(a − b), with their formula
    for (const t of terminos(e)) for (const q of t.t === '*' ? t.a : [t.t === 'neg' ? t.a : t]) {
      if (q.t === '^' && q.b.t === 'n' && ig(q.b.v, Q(2))) { const p = poli(q.a); if (p && p.length === 2) { const [a, b] = p, s = sg(b.c) < 0, B = deMono(mono(s ? neg(b.c) : b.c, b.m)), A = deMono(a), c2 = (z) => (z.t === 'v' || (z.t === 'n' && !fraccion(z)) ? S(z) : `(${S(z)})`); pasos.push({ n: _t`Cuadrado de una ${s ? _t('resta') : _t('suma')}: a² ${s ? '−' : '+'} 2ab + b²`, f: `${S(q)} = ${c2(A)}^2 ${s ? '-' : '+'} 2·${c2(A)}·${c2(B)} + ${c2(B)}^2`, c: 'id' }); } }
    }
  };
  const simplificar = (e) => {
    const pasos = [{ f: S(e), c: 'ini' }], p = poli(e);
    if (!p) {
      const q = e.t === 'p' ? e.a : e, L = [...letras(e)];
      if (q.t === '/' && L.length === 1) {
        const x = L[0], a = poli(q.a), b = poli(q.b);
        if (a && b && b.length) {
          const A = coef(a, x), B = coef(b, x), fa = factores(A, x), fb = factores(B, x), sA = S(producto(fa.k, fa.F, x)), sB = S(producto(fb.k, fb.F, x));
          pasos.push({ n: _t('Factorizo arriba y abajo'), f: `= (${sA})/(${sB})`, c: 'ig' });
          let quitados = [];
          for (const f of fa.F) { const g = fb.F.find((z) => z.c.length === f.c.length && z.c.every((v, i) => ig(v, f.c[i]))); if (g) { const m = Math.min(f.e, g.e); f.e -= m; g.e -= m; quitados.push(S(deCoef(f.c, x))); } }
          const k = entre(fa.k, fb.k), up = producto(Q(k.n), fa.F.filter((f) => f.e), x), dn = producto(Q(k.d), fb.F.filter((f) => f.e), x), r = S(dn) === '1' ? S(up) : S(DIV(up, dn));
          if (r !== `(${sA})/(${sB})`) pasos.push({ n: quitados.length ? _t`Se va lo que se repite: ${quitados.map((z) => `$${z}$`).join(_t(' y '))}` : _t('Simplifico los números'), f: '= ' + r, c: 'ig' });
          return { pasos, fin: [{ f: r, c: 'fin' }], base: e };
        }
      }
      const s = claro(e), r = S(s);
      if (r === S(e) || r.length > S(e).length + 6) nose(_t('No sé simplificar más esa expresión.'));
      return { pasos: [...pasos, { n: _t('Junto lo que se parece'), f: '= ' + r, c: 'ig' }], fin: [{ f: r, c: 'fin' }], base: e };
    }
    notables(e, pasos);
    const ab = abrir(e), a = textoS(ab), r = S(dePoli(p));
    if (a !== S(e) && a !== r) pasos.push({ n: conParen(e) ? _t('Quito los paréntesis') : _t('Hago las multiplicaciones'), f: '= ' + a, c: 'ig' });
    // like terms, next to each other
    const G = new Map(); for (const q of poli(ab, true)) { const k = clave(q.m); (G.get(k) || G.set(k, []).get(k)).push(q); }
    if ([...G.values()].some((l) => l.length > 1) && G.size > 1) { const j = ordena([...G.values()].flat()), t = S(SUM(j.map(deMono))); if (t !== a) pasos.push({ n: _t('Junto los términos semejantes'), f: '= ' + t, c: 'ig' }); }
    if (r !== S(e)) pasos.push({ n: p.length === 1 && terminos(e).length === 1 ? _t('Multiplico los números y sumo los exponentes de cada letra') : a === r && conParen(e) ? _t('Quito los paréntesis y opero') : _t('Sumo los que se parecen'), f: '= ' + r, c: 'ig' });
    return { pasos, fin: [{ f: r, c: 'fin' }], base: e };
  };

  /* ---------- equations ---------- */
  const EQ = (a, b) => `${S(a)} = ${S(b)}`;
  const irr = (B, D, A) => {
    // (−B ± √D)/(2A) as simple as possible; returns the text and the value of both
    const [f, r] = sacar(D.n * D.d), den = por(Q(2), A), p = entre(neg(B), den), q0 = entre(Q(f, D.d), den), q = sg(q0) < 0 ? neg(q0) : q0, m = mcm(p.d, q.d), P = por(p, Q(m)).n, K = por(q, Q(m)).n, R = `${K === 1n ? '' : K}raiz(${r})`;
    const t = (s) => { const u = P ? `${P} ${s} ${R}` : (s === '-' ? '-' : '') + R; return m === 1n ? u : P ? `(${u})/(${m})` : `${s === '-' ? '-' : ''}(${R})/(${m})`; };
    return [['+', 1], ['-', -1]].map(([s, z]) => ({ t: t(s), v: num(p) + z * num(q) * Math.sqrt(Number(r)) }));
  };
  const formula2 = (c, x, pasos, corto) => {
    const [C, B, A] = c, P = (v) => (sg(v) < 0 || fraccion(N(v)) ? `(${fq(v)})` : fq(v)), D = menos(por(B, B), por(Q(4), por(A, C)));
    if (!corto) pasos.push({ n: _t('Uso la fórmula de segundo grado'), f: `${x} = (-b ± raiz(b^2 - 4·a·c))/(2·a)` });
    pasos.push({ n: _t`Aquí a = $${fq(A)}$, b = $${fq(B)}$ y c = $${fq(C)}$`, f: `${x} = (-${P(B)} ± raiz(${P(B)}^2 - 4·${P(A)}·${P(C)}))/(2·${P(A)})` });
    const bb = por(B, B), r4 = neg(por(Q(4), por(A, C)));
    pasos.push({ f: `${x} = (${fq(neg(B))} ± raiz(${fq(bb)} ${sg(r4) < 0 ? '-' : '+'} ${fq(sg(r4) < 0 ? neg(r4) : r4)}))/(${fq(por(Q(2), A))})` });
    pasos.push({ f: `${x} = (${fq(neg(B))} ± raiz(${fq(D)}))/(${fq(por(Q(2), A))})` });
    if (sg(D) < 0) { pasos.push({ n: _t`La raíz de un número negativo ($${fq(D)}$) no existe en los reales` }); return []; }
    if (!sg(D)) { const r = entre(neg(B), por(Q(2), A)); pasos.push({ n: _t('La raíz es 0: hay una sola solución, y es doble'), f: `${x} = (${fq(neg(B))})/(${fq(por(Q(2), A))}) = ${fq(r)}`, c: 'sol' }); return [{ q: r, t: fq(r), v: num(r), doble: true }]; }
    const s = raizQ(D);
    if (s) {
      pasos.push({ f: `${x} = (${fq(neg(B))} ± ${fq(s)})/(${fq(por(Q(2), A))})` });
      return [s, neg(s)].map((z, i) => { const u = mas(neg(B), z), r = entre(u, por(Q(2), A)); pasos.push({ f: `${x}_${i + 1} = (${fq(neg(B))} ${i ? '-' : '+'} ${fq(s)})/(${fq(por(Q(2), A))}) = (${fq(u)})/(${fq(por(Q(2), A))}) = ${fq(r)}` }); return { q: r, t: fq(r), v: num(r) }; });
    }
    const R = irr(B, D, A);
    R.forEach((r, i) => pasos.push({ f: `${x}_${i + 1} = ${r.t} ≈ ${aprox(r.v)}` }));
    return R;
  };
  /* solves p(x) = 0 and writes down the steps. Returns the real solutions */
  const dentroDe = (c, x, pasos) => { const P = [], r = raicesDe(c, x, P); pasos.push(...P.map((p) => ({ n: p.n, f: p.f }))); return r; };
  const raicesDe = (c, x, pasos) => {
    const n = c.length - 1;
    if (n > 2 && sg(c[0]) && c.slice(1, n).every((q) => !sg(q))) {
      const k = entre(neg(c[0]), c[n]), s = raizQ(k, n), R = `raiz[${n}](${fq(k)})`;
      pasos.push({ n: _t('Dejo sola la potencia'), f: `${x}^${n > 9 ? `(${n})` : n} = ${fq(k)}`, c: 'ec' });
      if (n % 2) { const v = Math.sign(num(k)) * Math.pow(Math.abs(num(k)), 1 / n); pasos.push({ n: _t`Hago la raíz de índice ${n}`, f: `${x} = ${R} ${s ? '= ' + fq(s) : '≈ ' + aprox(v)}` }); return [{ q: s, t: s ? fq(s) : R, v }]; }
      if (sg(k) < 0) { pasos.push({ n: _t('Una potencia de exponente par no puede ser negativa') }); return []; }
      const v = Math.pow(num(k), 1 / n); pasos.push({ n: _t`Hago la raíz de índice ${n}, con sus dos signos`, f: `${x} = ±${R} ${s ? '= ±' + fq(s) : '≈ ±' + aprox(v)}` });
      return [{ q: s, t: s ? fq(s) : R, v }, { q: s && neg(s), t: s ? fq(neg(s)) : '-' + R, v: -v }];
    }
    if (n === 1) { const r = entre(neg(c[0]), c[1]); return [{ q: r, t: fq(r), v: num(r) }]; }
    if (n === 2) {
      const [C, B, A] = c;
      if (!sg(B) && !sg(C)) { pasos.push({ f: `${x}^2 = 0`, c: 'ec' }); return [{ q: O, t: '0', v: 0, doble: true }]; }
      if (!sg(B)) {
        if (!ig(A, I)) pasos.push({ n: _t`Paso el número y divido entre $${fq(A)}$`, f: `${S(deCoef([O, O, A], x))} = ${fq(neg(C))}`, c: 'ec' });
        const k = entre(neg(C), A); pasos.push({ f: `${x}^2 = ${fq(k)}`, c: 'ec' });
        if (sg(k) < 0) { pasos.push({ n: _t('Un cuadrado no puede ser negativo') }); return []; }
        const s = raizQ(k); pasos.push({ n: _t('Hago la raíz, con sus dos signos'), f: `${x} = ±raiz(${fq(k)})${s ? ` = ±${fq(s)}` : ''}` });
        return s ? [s, neg(s)].map((r) => ({ q: r, t: fq(r), v: num(r) })) : irr(O, por(Q(4), k), I);
      }
      if (!sg(C)) {
        const L = deCoef([B, A], x), r = entre(neg(B), A);
        pasos.push({ n: _t`Saco ${x} factor común`, f: `${x}(${S(L)}) = 0`, c: 'ec' }, { n: _t('Un producto da 0 si uno de los dos es 0'), f: `${x} = 0` }, { f: `${S(L)} = 0 ⇒ ${x} = ${fq(r)}` });
        return [{ q: O, t: '0', v: 0 }, { q: r, t: fq(r), v: num(r) }];
      }
      return formula2(c, x, pasos);
    }
    if (n === 4 && !sg(c[1]) && !sg(c[3]) && sg(c[0])) {
      pasos.push({ n: _t`Es bicuadrada: llamo t a ${x}²`, f: `${S(deCoef([c[0], c[2], c[4]], 't'))} = 0` });
      const T = dentroDe([c[0], c[2], c[4]], 't', pasos), o = [];
      pasos.push({ n: _t`Vuelvo a la ${x}: ${x}² = t` });
      for (const t of T) {
        if (t.v < 0) { pasos.push({ f: _t`${x}^2 = ${t.t} ⇒ "no tiene solución real"` }); continue; }
        const s = t.q && raizQ(t.q);
        if (s) { pasos.push({ f: `${x}^2 = ${t.t} ⇒ ${x} = ±${fq(s)}` }); o.push(...(sg(s) ? [s, neg(s)] : [s]).map((r) => ({ q: r, t: fq(r), v: num(r) }))); }
        else if (t.q) { const R = irr(O, por(Q(4), t.q), I); pasos.push({ f: `${x}^2 = ${t.t} ⇒ ${x} = ±${R[0].t}` }); o.push(...R); }
        else { const v = Math.sqrt(t.v); pasos.push({ f: `${x} = ±raiz(${t.t}) ≈ ±${aprox(v)}` }); o.push({ t: `raiz(${t.t})`, v }, { t: `-raiz(${t.t})`, v: -v }); }
      }
      return o;
    }
    const f = factores(c, x, pasos.map ? (() => { const P = []; P._ = 1; return P; })() : null), P = [], g = factores(c, x, P);
    // the factoring steps, but set equal to 0
    pasos.push({ n: _t('Factorizo el polinomio') });
    for (const q of P) if (q.c === 'ig') pasos.push({ n: q.n, f: q.f.replace(/^= /, '') + ' = 0', c: 'ec' }); else if (!q.n || !/^Para el de segundo|^Es un/.test(q.n)) { if (!/^x_|±/.test(q.f || '') && !/^Aquí a/.test(q.n || '')) pasos.push(q); }
    pasos.push({ f: `${S(producto(g.k, g.F, x))} = 0`, c: 'ec' }, { n: _t('Igualo a 0 cada factor') });
    const o = [];
    for (const { c: k, e } of g.F) {
      if (k.length > 3) nose(_t('Queda un polinomio de grado ') + (k.length - 1) + _t(' sin raíces exactas, y ese tipo no sé resolverlo.'));
      if (k.length === 2) { const r = entre(neg(k[0]), k[1]); pasos.push({ f: S(deCoef(k, x)) === x ? `${x} = 0` : `${S(deCoef(k, x))} = 0 ⇒ ${x} = ${fq(r)}` }); o.push({ q: r, t: fq(r), v: num(r), doble: e > 1 }); }
      else { pasos.push({ f: `${S(deCoef(k, x))} = 0` }); o.push(...dentroDe(k, x, pasos)); }
    }
    return o;
  };
  const lados = (s) => { const L = s.split('='); if (L.length !== 2) nose(L.length < 2 ? _t('Falta el signo =.') : _t('Hay más de un signo =.')); return L.map(leer); };
  const elige = (L, pref) => (pref && L.includes(pref) ? pref : L.length === 1 ? L[0] : ['x', 'y', 'z', 't'].find((k) => L.includes(k)) || L[0]);
  /* term → { c, r }: number and the rest (for clearing denominators) */
  const partir = (t) => {
    if (t.t === 'neg') { const q = partir(t.a); return { c: neg(q.c), r: q.r }; }
    if (t.t === 'n') return { c: t.v, r: [] };
    if (t.t === '/') { const a = partir(t.a.t === 'p' ? t.a : t.a), b = poli(t.b); if (!b || b.length !== 1 || grado(b[0].m)) return { c: I, r: [t] }; return { c: entre(a.c, b[0].c), r: a.r }; }
    if (t.t === '*') { const L = t.a.map(partir); return { c: L.reduce((a, q) => por(a, q.c), I), r: L.flatMap((q) => q.r) }; }
    if (t.t === 'p' && t.a.t !== '+') return partir(t.a);
    return { c: I, r: [t.t === '+' ? { t: 'p', a: t } : t] };
  };
  const arma = (c, r) => (!r.length ? N(c) : ig(c, I) ? (r.length === 1 ? r[0] : PRO(r)) : PRO([N(c), ...r]));
  const signoRel = { '<': '>', '>': '<', '≤': '≥', '≥': '≤', '=': '=' };
  /* takes both sides to the form ax = b (or to a polynomial = 0). rel can be =, <, ≤… */
  const preparar = (a, b, x, pasos, rel = '=') => {
    const T = (p, q, n) => pasos.push({ n, f: `${textoS(p)} ${rel} ${textoS(q)}`, c: 'ec' });
    const den = [...terminos(a), ...terminos(b)].map((t) => partir(t).c.d).reduce(mcm, 1n);
    if (den > 1n && !DEC) {
      const f = (e) => SUM(terminos(e).map((t) => { const q = partir(t); return arma(por(q.c, Q(den)), q.r); }));
      const antes = den; a = f(a); b = f(b);
      T(a, b, _t`Multiplico todo por ${antes}, el mcm de los denominadores`);
    }
    if (conParen(a) || conParen(b) || [a, b].some((e) => hay(e, (q) => q.t === '*' && poli(q)?.length > 1))) { a = abrir(a); b = abrir(b); T(a, b, _t('Quito los paréntesis')); }
    return [a, b];
  };
  const lineal = (a, b, x, pasos, rel = '=') => {
    // ax + b rel cx + d
    let A = poli(a, true).filter((q) => sg(q.c)), B = poli(b, true).filter((q) => sg(q.c));
    const esX = (q) => (q.m[x] || 0) > 0;
    if (!A.some(esX) && B.some(esX)) { [A, B] = [B, A]; rel = signoRel[rel]; pasos.push({ n: _t('Le doy la vuelta'), f: `${S(B.length > 1 || A.length > 1 ? SUM(A.map(deMono)) : deMono(A[0]))} ${rel} ${B.length ? S(SUM(B.map(deMono))) : '0'}`, c: 'ec' }); }
    const cambia = (q) => mono(neg(q.c), q.m), txt = (L) => (L.length ? S(L.length > 1 ? SUM(L.map(deMono)) : deMono(L[0])) : '0');
    const iz = [...A.filter(esX), ...B.filter(esX).map(cambia)], de = [...B.filter((q) => !esX(q)), ...A.filter((q) => !esX(q)).map(cambia)];
    if (B.some(esX) || A.some((q) => !esX(q))) pasos.push({ n: B.some(esX) ? _t`Las ${x} a un lado y los números al otro` : _t('Paso los números al otro lado'), f: `${txt(iz)} ${rel} ${txt(de)}`, c: 'ec' });
    const p = reune(iz), q = reune(de), k = p.length ? p[0].c : O, m = q.length ? q[0].c : O, z = `${S(dePoli(p))} ${rel} ${S(dePoli(q))}`;
    if (iz.length > 1 || de.length > 1) pasos.push({ n: _t('Opero'), f: z, c: 'ec' });
    if (!sg(k)) return { k, m };
    const r = entre(m, k);
    let R = rel;
    if (!ig(k, I)) {
      if (sg(k) < 0) R = signoRel[rel];
      const div = k.d === 1n && m.d === 1n && !DEC ? `(${fq(sg(k) < 0 ? neg(m) : m)})/(${fq(sg(k) < 0 ? neg(k) : k)})` : null;
      const nota = ig(k, neg(I)) ? _t('Cambio el signo de los dos lados') : _t`Divido entre $${fq(k)}$`;
      pasos.push({ n: nota + (R !== rel ? _t(' y, como es negativo, se da la vuelta el signo') : ''), f: `${x} ${R} ${div && !ig(k, neg(I)) && div.replace(/^\(-/, '-(') !== fq(r) ? div.replace(/^\(-(\d+)\)/, '-($1)') + ' = ' : ''}${fq(r)}`, c: 'ec' });
    }
    return { k, m, r, rel: R };
  };
  const comprobacion = (a, b, x, r) => { const cambia = (e) => (e.t === 'v' && e.n === x ? (sg(r) < 0 || r.d !== 1n ? { t: 'p', a: N(r) } : N(r)) : mapa(e, cambia)); return cambia; };
  const ecuacion = (texto, op = {}) => {
    let [a, b] = lados(texto);
    const a0 = a, b0 = b, L = [...new Set([...letras(a), ...letras(b)])];
    if (!L.length) nose(_t('No hay ninguna incógnita.'));
    const x = elige(L, op.x), pasos = [{ f: EQ(a, b), c: 'ec' }];
    if (L.length > 1) return despejar(a, b, x, pasos);
    let sols = null, todas = false, condicion = false;
    if (poli(a) && poli(b)) {
      if (!hay(SUM([a, b]), (q) => q.t === 'v')) nose(_t('No hay ninguna incógnita.'));
      const dif = coef(reune([...poli(a), ...poli(b).map((q) => mono(neg(q.c), q.m))]), x);
      // already factored and equal to 0: no need to multiply it out
      const fact = b.t === 'n' && !sg(b.v) && (a.t === '*' || a.t === '^') && dif.length > 2;
      if (fact) {
        pasos.push({ n: _t('Un producto da 0 si alguno de sus factores es 0') });
        sols = [];
        for (const f of a.t === '*' ? a.a : [a]) { const q = f.t === '^' ? f.a : f, c = coef(poli(q), x); if (c.length < 2) continue; pasos.push({ f: `${S(pel(q))} = 0${c.length === 2 && S(pel(q)) !== x ? ` ⇒ ${x} = ${fq(entre(neg(c[0]), c[1]))}` : ''}` }); sols.push(...dentroDe(c, x, pasos)); }
      } else {
        [a, b] = preparar(a, b, x, pasos);
        const pa = coef(poli(a), x), pb = coef(poli(b), x);
        if (dif.length <= 2) {
          if (Math.max(pa.length, pb.length) > 2) pasos.push({ n: _t(`Los términos de mayor grado se van`), f: `${S(dePoli(reune([...poli(a), ...poli(b).filter((q) => (q.m[x] || 0) > 1).map((q) => mono(neg(q.c), q.m))])))} = ${S(dePoli(poli(b).filter((q) => (q.m[x] || 0) < 2)))}`, c: 'ec' });
          const A = Math.max(pa.length, pb.length) > 2 ? dePoli(reune([...poli(a), ...poli(b).filter((q) => (q.m[x] || 0) > 1).map((q) => mono(neg(q.c), q.m))])) : a, B = Math.max(pa.length, pb.length) > 2 ? dePoli(poli(b).filter((q) => (q.m[x] || 0) < 2)) : b;
          const r = lineal(A, B, x, pasos);
          if (!sg(r.k)) { if (sg(r.m)) { pasos.push({ n: _t('Eso es imposible') }); sols = []; } else { pasos.push({ n: _t('Eso se cumple siempre') }); todas = true; } }
          else sols = [{ q: r.r, t: fq(r.r), v: num(r.r) }];
        } else {
          let c = dif;
          const enorden = pb.length === 1 && ((!sg(pb[0]) && S(a) === S(deCoef(c, x))) || pa.filter(sg).length === 1);
          if (!enorden && sg(c[c.length - 1]) < 0) c = c.map(neg);
          if (!enorden) pasos.push({ n: _t('Lo paso todo a un lado y lo junto'), f: `${S(deCoef(c, x))} = 0`, c: 'ec' });
          const k = contenido(c), kk = sg(c[c.length - 1]) < 0 ? neg(k) : k;
          if (!ig(kk, I) && c.length === 3 && !DEC && sg(c[1])) { c = c.map((q) => entre(q, kk)); pasos.push({ n: kk.n === -1n && kk.d === 1n ? _t('Cambio todos los signos') : kk.d === 1n ? _t`Divido todo entre $${fq(kk)}$` : _t('Lo dejo con números más sencillos'), f: `${S(deCoef(c, x))} = 0`, c: 'ec' }); }
          sols = raicesDe(c, x, pasos);
        }
      }
    } else if (racional(a) && racional(b)) { sols = eqRacional(a, b, x, pasos); condicion = true; }
    else { sols = especial(a, b, x, pasos); condicion = true; }
    if (todas) return { pasos, fin: [{ f: _t('"Infinitas soluciones: vale cualquier número"') }], ec: [a0, b0, x], sols: null };
    const vistas = [];
    for (const s of sols) if (!vistas.some((q) => casi(q.v, s.v))) vistas.push(s);
    // real check: each solution, in the original equation
    const vale = vistas.filter((s) => { const p = val(a0, { [x]: s.v }), q = val(b0, { [x]: s.v }); return Number.isFinite(p) && Number.isFinite(q) && Math.abs(p - q) <= 1e-6 * Math.max(1, Math.abs(p), Math.abs(q)); });
    if (vale.length !== vistas.length) {
      if (!condicion) nose(_t('El resultado no pasa la comprobación, así que no lo escribo.'));
      for (const s of vistas) if (!vale.includes(s)) pasos.push({ n: _t`Al comprobar, $${x} = ${s.t || aprox(s.v)}$ no cumple la ecuación del principio: no vale` });
    }
    const fin = vale.length ? [{ f: vale.length > 1 ? vale.map((s, i) => `${x}_${i + 1} ${s.t ? '= ' + s.t : '≈ ' + aprox(s.v)}`).join(' ; ') : `${x} ${vale[0].t ? '= ' + vale[0].t : '≈ ' + aprox(vale[0].v)}` }] : [{ f: _t`"No tiene solución${pasos.some((p) => /\^/.test(p.f || '')) ? _t(' real') : ''}"` }];
    const e1 = vale.find((s) => s.q);
    let prueba = null;
    if (e1 && vale.length === 1) { const c = comprobacion(a0, b0, x, e1.q); prueba = { n: _t('Compruebo'), f: `${S(c(a0))} = ${S(c(b0))}`, c: 'num' }; const u = poli(c(a0)); if (u && S(c(b0)) !== S(dePoli(u))) prueba.f += ` ⇒ ${S(dePoli(u))} = ${S(dePoli(poli(c(b0)) || u))}`; }
    return { pasos, fin, prueba, ec: [a0, b0, x], sols: vale };
  };
  /* with x in the denominators */
  const racional = (e) => { if (poli(e)) return true; if (e.t === '/') return racional(e.a) && racional(e.b); if (e.t === 'p' || e.t === 'neg') return racional(e.a); if (e.t === '+' || e.t === '*') return e.a.every(racional); return false; };
  const comoFrac = (e, x) => {
    const p = poli(e); if (p) { const c = coef(p, x), m = Q(c.reduce((a, q) => mcm(a, q.d), 1n)); return [c.map((q) => por(q, m)), [m]]; }
    if (e.t === 'p') return comoFrac(e.a, x);
    if (e.t === 'neg') { const [a, b] = comoFrac(e.a, x); return [a.map(neg), b]; }
    if (e.t === '/') { const [a, b] = comoFrac(e.a, x), [c, d] = comoFrac(e.b, x); return [xCoef(a, d), xCoef(b, c)]; }
    if (e.t === '*') return e.a.map((q) => comoFrac(q, x)).reduce(([a, b], [c, d]) => [xCoef(a, c), xCoef(b, d)]);
    const L = e.a.map((q) => comoFrac(q, x)); return L.reduce(([a, b], [c, d]) => { const u = xCoef(a, d), v = xCoef(c, b); return [Array.from({ length: Math.max(u.length, v.length) }, (_, i) => mas(u[i] || O, v[i] || O)), xCoef(b, d)]; });
  };
  const eqRacional = (a, b, x, pasos) => {
    const T = [terminos(a), terminos(b)].map((L) => L.map((t) => comoFrac(t, x))), M = [];
    let kn = 1n;
    for (const [, d] of T.flat()) { const f = factores(d, x); kn = mcm(kn, abs(f.k.n)); for (const q of f.F) { const y = M.find((z) => z.c.length === q.c.length && z.c.every((v, i) => ig(v, q.c[i]))); if (y) y.e = Math.max(y.e, q.e); else M.push({ ...q }); } }
    const m = producto(Q(kn), M, x), mc = coef(poli(m), x);
    pasos.push({ n: _t`El mcm de los denominadores es $${S(m)}$. Multiplico todo por él` });
    const lado2 = (L) => SUM(L.map(([n, d]) => { const [q] = divCoef(mc, d), fk = q.length > 1 ? factores(q, x) : null, k = fk ? producto(fk.k, fk.F, x) : deCoef(q, x), z = deCoef(n, x); if (S(k) === '1') return z; if (S(z) === '1') return k; const p = (e) => (e.t === '+' ? { t: 'p', a: e } : e); return k.t === '*' ? PRO([...(z.t === 'n' && k.a[0].t === 'n' ? [N(por(z.v, k.a[0].v)), ...k.a.slice(1)] : z.t === 'n' ? [z, ...k.a] : [...k.a, p(z)])]) : z.t === 'n' ? PRO([z, p(k)]) : PRO([p(k), p(z)]); }));
    let p = lado2(T[0]), q = lado2(T[1]);
    pasos.push({ f: `${textoS(p)} = ${textoS(q)}`, c: 'ec' });
    if (conParen(p) || conParen(q)) { p = abrir(p); q = abrir(q); pasos.push({ n: _t('Quito los paréntesis'), f: `${textoS(p)} = ${textoS(q)}`, c: 'ec' }); }
    return resto(p, q, x, pasos);
  };
  /* carries on with an equation that is already polynomial */
  const resto = (p, q, x, pasos) => {
    let c = coef(reune([...poli(p), ...poli(q).map((z) => mono(neg(z.c), z.m))]), x); if (sg(c[c.length - 1]) < 0 && c.length > 2) c = c.map(neg);
    if (c.length <= 2 && Math.max(coef(poli(p), x).length, coef(poli(q), x).length) <= 2) { const r = lineal(p, q, x, pasos); if (!sg(r.k)) { if (!sg(r.m)) nose(_t('Se cumple siempre que los denominadores no sean 0.')); pasos.push({ n: _t('Eso es imposible') }); return []; } return [{ q: r.r, t: fq(r.r), v: num(r.r) }]; }
    pasos.push({ n: _t('Lo paso todo a un lado y lo junto'), f: `${S(deCoef(c, x))} = 0`, c: 'ec' });
    if (c.length === 1) { if (!sg(c[0])) nose(_t('Se cumple para infinitos valores.')); pasos.push({ n: _t('Eso es imposible') }); return []; }
    let d = c; const k = contenido(c), kk = sg(c[c.length - 1]) < 0 ? neg(k) : k;
    if (!ig(kk, I)) { d = c.map((z) => entre(z, kk)); pasos.push({ n: _t('La dejo más sencilla'), f: `${S(deCoef(d, x))} = 0`, c: 'ec' }); }
    const s = raicesDe(d, x, pasos);
    if (d.length === 2) pasos.push({ f: `${x} = ${s[0].t}` });
    return s;
  };
  /* roots, exponentials and logarithms: the function is isolated and undone */
  const especial = (a, b, x, pasos) => {
    const H = [], busca = (e) => { if ((e.t === 'r' || e.t === 'f' || (e.t === '^' && letras(e.b).has(x))) && letras(e).has(x)) { const s = S(e); if (!H.some((h) => h.s === s)) H.push({ s, e }); return; } for (const k of ['a', 'b']) { const q = e[k]; if (Array.isArray(q)) q.forEach(busca); else if (q?.t) busca(q); } };
    busca(a); busca(b);
    if (H.length !== 1) nose(_t('Ese tipo de ecuación todavía no sé resolverlo.'));
    const h = H[0], cambia = (e) => (S(e) === h.s ? V('Ψ') : mapa(e, cambia)), p = poli(cambia(a)), q = poli(cambia(b));
    if (!p || !q) nose(_t('Ese tipo de ecuación todavía no sé resolverlo.'));
    const D = reune([...p, ...q.map((z) => mono(neg(z.c), z.m))]), u = D.filter((z) => z.m['Ψ']), r = D.filter((z) => !z.m['Ψ']);
    if (u.length !== 1 || u[0].m['Ψ'] !== 1 || grado(u[0].m) !== 1) nose(_t('Ese tipo de ecuación todavía no sé resolverlo.'));
    const C = reune(r.map((z) => mono(entre(neg(z.c), u[0].c), z.m))), c = dePoli(C), f = h.e;
    if (`${S(f)} = ${S(c)}` !== pasos[0].f) pasos.push({ n: f.t === 'r' ? _t('Dejo la raíz sola') : f.t === '^' ? _t('Dejo sola la potencia') : _t('Dejo sola la función'), f: `${S(f)} = ${S(c)}`, c: 'ec' });
    const cte = C.every((z) => !grado(z.m)) ? (C[0]?.c || O) : null;
    if (f.t === 'r') {
      pasos.push({ n: f.k === 2 ? _t('Elevo los dos lados al cuadrado') : _t`Elevo los dos lados a ${f.k}`, f: `${S(f.a)} = ${cte ? `${sg(cte) < 0 ? `(${fq(cte)})` : fq(cte)}^${f.k}` : `(${S(c)})^${f.k}`}` });
      const d = dePoli(poli(POT({ t: 'p', a: c }, f.k)));
      if (!poli(f.a)) nose(_t('Ese tipo de ecuación todavía no sé resolverlo.'));
      pasos.push({ f: `${S(f.a)} = ${S(d)}` });
      return resto(f.a, d, x, pasos);
    }
    if (!cte) nose(_t('Ese tipo de ecuación todavía no sé resolverlo.'));
    if (f.t === '^') {
      const B = f.a.t === 'n' ? f.a.v : f.a.t === 'p' && f.a.a.t === 'n' ? f.a.a.v : f.a.t === 'v' && f.a.n === 'e' ? 'e' : nose(_t('Ese tipo de ecuación todavía no sé resolverlo.'));
      if (sg(cte) <= 0) { pasos.push({ n: _t('Una potencia de base positiva nunca da 0 ni un número negativo') }); return []; }
      if (!poli(f.b)) nose(_t('Ese tipo de ecuación todavía no sé resolverlo.'));
      if (B !== 'e') for (let k = -40; k <= 40; k++) if (ig(elevar(B, k), cte)) { pasos.push({ n: _t`Escribo $${fq(cte)}$ como potencia de $${fq(B)}$`, f: `${S(f)} = ${S(POT(N(B), k))}`, c: 'ec' }, { n: _t('Misma base, así que los exponentes son iguales'), f: `${S(f.b)} = ${k}`, c: 'ec' }); return resto(f.b, N(k), x, pasos).map((z) => z); }
      const e = coef(poli(f.b), x); if (e.length !== 2) nose(_t('Ese tipo de ecuación todavía no sé resolverlo.'));
      const lg = B === 'e' ? `ln(${fq(cte)})` : `(log(${fq(cte)}))/(log(${fq(B)}))`, vl = Math.log(num(cte)) / (B === 'e' ? 1 : Math.log(num(B)));
      pasos.push({ n: _t('Tomo logaritmos en los dos lados'), f: `${S(f.b)} = ${lg}` }, { f: `${S(f.b)} ≈ ${aprox(vl)}` });
      const v = (vl - num(e[0])) / num(e[1]); return [{ t: null, v }];
    }
    if (f.n === 'ln' || f.n === 'log') {
      const B = f.n === 'ln' ? 'e' : f.bas ? S(f.bas) : '10';
      pasos.push({ n: _t('Paso el logaritmo a potencia'), f: `${S(f.a)} = ${S(POT(B === 'e' ? V('e') : f.bas || N(10), N(cte)))}` });
      if (!poli(f.a)) nose(_t('Ese tipo de ecuación todavía no sé resolverlo.'));
      if (!sg(cte)) { pasos.push({ f: `${S(f.a)} = 1` }); return resto(f.a, N(1), x, pasos); }
      if (f.n !== 'ln' && cte.d === 1n && (!f.bas || f.bas.t === 'n')) { const v = elevar(f.bas ? f.bas.v : Q(10), Number(cte.n)); pasos.push({ f: `${S(f.a)} = ${fq(v)}` }); return resto(f.a, N(v), x, pasos); }
      const e = coef(poli(f.a), x); if (e.length !== 2) nose(_t('Ese tipo de ecuación todavía no sé resolverlo.'));
      const v = (Math.pow(f.n === 'ln' ? Math.E : f.bas ? val(f.bas, {}) : 10, num(cte)) - num(e[0])) / num(e[1]); return [{ t: null, v }];
    }
    return nose(_t('Ese tipo de ecuación todavía no sé resolverlo.'));
  };

  /* ---------- solving for a letter ---------- */
  const veces = (e, x) => { if (e.t === 'v') return e.n === x ? 1 : 0; let n = 0; for (const k of ['a', 'b']) { const q = e[k]; if (Array.isArray(q)) q.forEach((z) => (n += veces(z, x))); else if (q?.t) n += veces(q, x); } return n; };
  const pr = (L) => { const u = L.flatMap((q) => (q.t === '*' ? q.a : [q])).filter((q) => !(q.t === 'n' && ig(q.v, I))); return !u.length ? N(1) : u.length === 1 ? u[0] : PRO(u); };
  const despeja = (a, b, x) => {
    // returns [[left, right, what was done], …] until x is on its own
    const o = [];
    if (veces(a, x) + veces(b, x) !== 1) nose(_t`La letra ${x} sale varias veces y no sé despejarla.`);
    if (veces(b, x)) { [a, b] = [b, a]; o.push([a, b, _t('Le doy la vuelta')]); }
    for (let i = 0; i < 30 && a.t !== 'v'; i++) {
      const T = (e) => veces(e, x) > 0;
      if (a.t === 'p') { a = a.a; continue; }
      if (a.t === 'neg') { a = a.a; b = b.t === '+' ? SUM(b.a.map((q) => (esNeg(q) ? quita(q) : NEG(q)))) : esNeg(b) ? quita(b) : NEG(b); o.push([a, b, _t('Cambio el signo')]); continue; }
      if (a.t === '+') { const f = a.a.filter((q) => !T(q)); a = a.a.find(T); b = SUM([...terminos(b), ...f.map((q) => (esNeg(q) ? quita(q) : NEG(q)))]); if (b.a.length > 1 && b.a[0].t === 'n' && !sg(b.a[0].v)) b = b.a.length === 2 ? b.a[1] : SUM(b.a.slice(1)); o.push([a, b, _t('Lo que suma pasa restando, y al revés')]); continue; }
      if (a.t === '*') {
        // a fractional coefficient is removed by multiplying and dividing
        let arriba = [], abajo = [];
        for (const q of a.a) if (!T(q)) { if (q.t === 'n') { if (q.v.d !== 1n) arriba.push(N(q.v.d)); if (q.v.n !== 1n) abajo.push(N(q.v.n)); } else if (q.t === '/' ) { arriba.push(pel(q.b)); if (!(q.a.t === 'n' && ig(q.a.v, I))) abajo.push(pel(q.a)); } else abajo.push(q); }
        a = a.a.find(T);
        if (b.t === '/' && b.op !== ':') { abajo = [pel(b.b), ...abajo]; b = pel(b.a); }
        const u = arriba.length ? pr([...arriba, b.t === '+' ? { t: 'p', a: b } : b]) : b;
        b = abajo.length ? DIV(u, pr(abajo)) : u; o.push([a, b, _t('Lo que multiplica pasa dividiendo')]); continue;
      }
      if (a.t === '/') {
        const arr = T(a.a), par1 = (e) => (e.t === '+' ? { t: 'p', a: e } : e);
        if (arr) { const d = pel(a.b); a = a.a; b = b.t === '/' && b.op !== ':' ? DIV(pr([par1(pel(b.a)), par1(d)]), b.b) : pr([par1(b), par1(d)]); o.push([a, b, _t('Lo que divide pasa multiplicando')]); }
        else { const n = pel(a.a); a = pel(a.b); b = b.t === '/' && b.op !== ':' ? DIV(pr([par1(n), par1(pel(b.b))]), b.a) : DIV(n, b); o.push([a, b, _t('Cambio de sitio lo de abajo y lo de arriba')]); }
        continue;
      }
      if (a.t === '^' && T(a.a) && a.b.t === 'n' && a.b.v.d === 1n && a.b.v.n > 1n) { const k = Number(a.b.v.n); a = a.a; b = { t: 'r', a: pel(b), k, pm: k % 2 === 0 }; o.push([a, b, k === 2 ? _t('Quito el cuadrado con una raíz') : _t`Quito el exponente con una raíz de índice ${k}`]); continue; }
      if (a.t === 'r') { const k = a.k; a = a.a; b = POT(b.t === 'v' || b.t === 'n' ? b : { t: 'p', a: b }, k); o.push([a, b, _t('Quito la raíz elevando')]); continue; }
      if (a.t === 'f' && (a.n === 'ln' || a.n === 'log')) { const B = a.n === 'ln' ? V('e') : a.bas || N(10); a = a.a; b = POT(B, b); o.push([a, b, _t('Paso el logaritmo a potencia')]); continue; }
      if (a.t === '^' && T(a.b) && a.a.t === 'v' && a.a.n === 'e') { a = pel(a.b); b = F('ln', pel(b)); o.push([a, b, _t('Tomo logaritmos')]); continue; }
      if (a.t === 'f' && { sen: 1, cos: 1, tg: 1 }[a.n]) { const f = 'arc' + a.n; a = a.a; b = F(f, pel(b)); o.push([a, b, _t('Hago la función inversa')]); continue; }
      nose(_t`No sé despejar ${x} de ahí.`);
    }
    return o;
  };
  const despejar = (a, b, x, pasos) => {
    let P;
    const pa = poli(a), pb = poli(b);
    if (veces(a, x) + veces(b, x) > 1) {
      // it appears several times, but to the first power: group and take out the common factor
      if (!pa || !pb) nose(_t`La letra ${x} sale varias veces y no sé despejarla.`);
      const D = reune([...pa, ...pb.map((q) => mono(neg(q.c), q.m))]), con = D.filter((q) => q.m[x]), sin = D.filter((q) => !q.m[x]).map((q) => mono(neg(q.c), q.m));
      if (!con.length || con.some((q) => q.m[x] > 1)) nose(_t`No sé despejar ${x} de ahí.`);
      pasos.push({ n: _t`Lo que lleva ${x}, a un lado`, f: `${S(dePoli(con))} = ${S(dePoli(sin))}`, c: 'ec' });
      const k = dePoli(con.map((q) => { const m = { ...q.m }; delete m[x]; return mono(q.c, m); })), r = S(k) === '1' ? dePoli(sin) : DIV(dePoli(sin), k);
      if (con.length > 1) pasos.push({ n: _t`Saco ${x} factor común`, f: `${x}(${S(k)}) = ${S(dePoli(sin))}`, c: 'ec' });
      P = [[V(x), r, _t('Divido')]];
    } else P = despeja(a, b, x);
    const r = P.length ? P[P.length - 1][1] : b, dos = (f) => { DOS = true; try { return f().replace(/\+ ±/g, '±').replace(/- ±/g, '±'); } finally { DOS = false; } };
    // if the ± doesn't come out clean (2·±√…), only the positive root is written, and it says so
    const par = P.some(([, q]) => /±/.test(dos(() => S(q)))), limpio = par && P.every(([p, q]) => !/[^=( ]±/.test(dos(() => EQ(p, q)))), t = (f) => (limpio ? dos(f) : f());
    let ya = false;
    for (const [p, q, n] of P) { const aqui = par && !ya && q.t === 'r' && q.pm; if (aqui) ya = true; pasos.push({ n: aqui ? n + (limpio ? _t(', con sus dos signos') : _t(' (me quedo con la positiva)')) : n, f: t(() => EQ(pel(p), pel(q))) }); }
    // check: with arbitrary numbers, the result satisfies the equation
    const X = {}; [...letras(a), ...letras(b)].forEach((n, i) => (X[n] = 1.3 + i * 0.37)); X[x] = val(r, X);
    if (Number.isFinite(X[x]) && !casi(val(a, X), val(b, X))) nose(_t('El resultado no pasa la comprobación, así que no lo escribo.'));
    return { pasos, fin: [{ f: t(() => `${S(V(x))} = ${S(r)}`) }] };
  };

  /* ---------- inequalities ---------- */
  const inecuacion = (texto) => {
    const m = /^(.*?)(<=|>=|<|>)(.*)$/.exec(limpiar(texto)); if (!m || /[<>=]/.test(m[3])) nose(_t('Solo sé hacer inecuaciones con un signo.'));
    let rel = { '<=': '≤', '>=': '≥' }[m[2]] || m[2], a = leer(m[1]), b = leer(m[3]);
    const a0 = a, b0 = b, r0 = rel, L = [...new Set([...letras(a), ...letras(b)])];
    if (L.length !== 1 || !racional(a) || !racional(b)) nose(_t('Solo sé hacer inecuaciones de polinomios o fracciones con una letra.'));
    const x = L[0], pasos = [{ f: `${S(a)} ${rel} ${S(b)}`, c: 'ec' }], cumple = (v, r = r0) => { const p = val(a0, { [x]: v }), q = val(b0, { [x]: v }); return { '<': p < q, '>': p > q, '≤': p <= q, '≥': p >= q }[r]; };
    let D = null, c;
    if (poli(a) && poli(b)) { [a, b] = preparar(a, b, x, pasos, rel); c = coef(reune([...poli(a), ...poli(b).map((q) => mono(neg(q.c), q.m))]), x); }
    else {
      let [n, d] = comoFrac(SUM([a, NEG({ t: 'p', a: b })]), x); while (n.length > 1 && !sg(n[n.length - 1])) n.pop();
      for (const f of factores(d, x).F) for (let i = 0; i < f.e; i++) { const [q, z] = divCoef(n, f.c), [w] = divCoef(d, f.c); if (n.length >= f.c.length && !z.some(sg) && !divCoef(w, f.c)[1].every((v) => !sg(v)) === false) { n = q; d = w; } }
      c = n; D = d; const t = `(${S(deCoef(c, x))})/(${S(deCoef(D, x))})`; if (pasos[0].f !== `${t} ${rel} 0`) pasos.push({ n: _t('Lo paso todo a un lado, en una sola fracción'), f: `${t} ${rel} 0`, c: 'ec' });
    }
    const nada = _t('"No tiene solución"'), todo = _t(`"Vale cualquier número:" (-∞ ; +∞)`);
    const prueba = (f) => { for (let v = -60; v <= 60; v += 0.4931) if (f(v) !== cumple(v)) nose(_t('El resultado no pasa la comprobación, así que no lo escribo.')); };
    if (!D && c.length <= 2) {
      const r = lineal(a, b, x, pasos, rel);
      if (!sg(r.k)) { const si = cumple(0.123); prueba(() => si); return { pasos, fin: [{ f: si ? todo : nada }] }; }
      const v = num(r.r), men = '<≤'.includes(r.rel); prueba((q) => (men ? q < v : q > v));
      const I0 = men ? `(-∞ ; ${fq(r.r)}${r.rel === '≤' ? ']' : ')'}` : `${r.rel === '≥' ? '[' : '('}${fq(r.r)} ; +∞)`;
      return { pasos, fin: [{ f: `${x} ${r.rel} ${fq(r.r)} ${_t('"  o sea  "')} ${I0}` }] };
    }
    if (!D && (S(a) !== S(deCoef(c, x)) || S(b) !== '0')) pasos.push({ n: _t('Lo paso todo a un lado'), f: `${S(deCoef(c, x))} ${rel} 0`, c: 'ec' });
    pasos.push({ n: D ? _t('Busco dónde vale 0 lo de arriba') : _t('Primero busco dónde vale 0'), f: `${S(deCoef(c, x))} = 0` });
    const busca = (k) => { if (k.length < 2) { pasos.push({ n: _t('Nunca vale 0') }); return []; } const z = dentroDe(k, x, pasos); if (k.length === 2) pasos.push({ f: `${x} = ${z[0].t}` }); return z; }, arr = busca(c);
    let aba = []; if (D) { pasos.push({ n: _t('Y lo de abajo (ahí no existe, así que no entra)'), f: `${S(deCoef(D, x))} = 0` }); aba = busca(D); }
    const fuera = (s) => aba.some((z) => casi(z.v, s.v)), R = [...arr, ...aba].sort((p, q) => p.v - q.v).filter((s, i, l) => !i || !casi(l[i - 1].v, s.v)), cer = '≤≥'.includes(rel);
    const cortes = [-Infinity, ...R.map((r) => r.v), Infinity], f = (v) => { const h = (k) => k.reduceRight((p, q) => p * v + num(q), 0); return h(c) / (D ? h(D) : 1); }, pos = '>≥'.includes(rel), T = [], sel = [];
    if (R.length) pasos.push({ n: _t('Miro el signo en cada trozo con un número de prueba') });
    for (let i = 0; i < cortes.length - 1; i++) {
      const [p, q] = [cortes[i], cortes[i + 1]], v = !R.length ? 0 : p === -Infinity ? Math.floor(q - 1) : q === Infinity ? Math.ceil(p + 1) : Math.floor(q) > p && Math.floor(q) < q ? Math.floor(q) : (p + q) / 2, s = f(v) > 0;
      T.push(_t`${i ? '(' + R[i - 1].t : '(-∞'} ; ${i < R.length ? R[i].t : '+∞'}) "con" ${x} = ${aprox(v)} "sale" ${aprox(f(v))} ${s ? '> 0' : '< 0'}`); sel.push(s === pos);
    }
    if (R.length) T.forEach((t) => pasos.push({ f: t }));
    // joins consecutive pieces that hold
    const out = [];
    for (let i = 0; i < sel.length; i++) { if (sel[i]) { let j = i; while (sel[j + 1] && cer && !fuera(R[j])) j++; out.push([i, j]); i = j; } else if (cer && i < R.length && !sel[i + 1] && !fuera(R[i])) out.push([i, 'p']); }
    const txt = out.map(([i, j]) => (j === 'p' ? `${x} = ${R[i].t}` : `${i ? (cer && !fuera(R[i - 1]) ? '[' : '(') + R[i - 1].t : '(-∞'} ; ${j < R.length ? R[j].t + (cer && !fuera(R[j]) ? ']' : ')') : '+∞)'}`));
    prueba((v) => out.some(([i, j]) => j !== 'p' && v > cortes[i] && v < cortes[j + 1]));
    return { pasos, fin: [{ f: !out.length ? nada : out.length === 1 && out[0][0] === 0 && out[0][1] === R.length ? todo : `${out.every((q) => q[1] !== 'p') ? `${x} ∈ ` : ''}${txt.join(' ∪ ')}` }] };
  };

  /* ---------- systems ---------- */
  const sistema = (texto, metodo = 'reduccion') => {
    const E = texto.split(/[;\n]/).map((s) => s.trim()).filter(Boolean).map(lados), L = [...new Set(E.flatMap(([a, b]) => [...letras(a), ...letras(b)]))].sort();
    if (L.length !== E.length || L.length < 2 || L.length > 4) nose(_t('Hacen falta tantas ecuaciones como letras (de 2 a 4), separadas por punto y coma.'));
    const sis = (R) => `sis(${R.join(' ; ')})`, pasos = [{ f: sis(E.map(([a, b]) => EQ(a, b))) }];
    // rows: coefficients of each letter and constant term
    let M = E.map(([a, b]) => { const p = poli(a), q = poli(b); if (!p || !q) nose(_t('Solo sé hacer sistemas lineales.')); const D = reune([...p, ...q.map((z) => mono(neg(z.c), z.m))]); if (D.some((z) => grado(z.m) > 1)) nose(_t('Solo sé hacer sistemas lineales.')); return [...L.map((n) => D.find((z) => z.m[n])?.c || O), neg(D.find((z) => !grado(z.m))?.c || O)]; });
    const fila = (f) => `${S(dePoli(L.map((n, i) => mono(f[i], { [n]: 1 })).filter((q) => sg(q.c))))} = ${fq(f[L.length])}`;
    const ent = M.map((f) => { const m = f.reduce((a, q) => mcm(a, q.d), 1n); return m > 1n && !DEC ? f.map((q) => por(q, Q(m))) : f; });
    M = ent;
    if (sis(M.map(fila)) !== pasos[0].f) pasos.push({ n: _t('Lo dejo ordenado'), f: sis(M.map(fila)) });
    const M0 = M.map((f) => f.slice()), sol = {}, fin = () => {
      const X = Object.fromEntries(L.map((n) => [n, num(sol[n])]));
      for (const [a, b] of E) if (!casi(val(a, X), val(b, X))) nose(_t('El resultado no pasa la comprobación, así que no lo escribo.'));
      return { pasos, fin: [{ f: L.map((n) => `${n} = ${fq(sol[n])}`).join(' ; ') }], prueba: { n: _t('Compruebo en una de las del principio'), f: (() => { const k = E.map((z) => EQ(...z).length), Z = E[k.indexOf(Math.max(...k))]; const c = (e) => (e.t === 'v' && sol[e.n] ? (sg(sol[e.n]) < 0 || sol[e.n].d !== 1n ? { t: 'p', a: N(sol[e.n]) } : N(sol[e.n])) : mapa(e, c)); return `${S(c(Z[0]))} = ${S(dePoli(poli(c(Z[1]))))}`; })(), c: 'num' }, sol };
    };
    const raro = (k) => ({ pasos: [...pasos, { f: `0 = ${fq(k)}` }, { n: sg(k) ? _t('Eso es imposible: las ecuaciones se contradicen') : _t('Se cumple siempre: las ecuaciones dicen lo mismo') }], fin: [{ f: sg(k) ? _t('"No tiene solución (sistema incompatible)"') : _t('"Infinitas soluciones (compatible indeterminado)"') }], raro: true });
    if (L.length === 2) {
      const [x, y] = L, [[a, b, c], [d, e, f]] = M;
      if (!sg(menos(por(a, e), por(b, d)))) {
        // parallel, or the same line
        const i = sg(a) || sg(d) ? 0 : 1, k = M[0][i], h = M[1][i], u = mcm(k.n || 1n, h.n || 1n), p = sg(k) ? entre(Q(u), k) : I, q = sg(h) ? entre(Q(u), h) : I;
        if (sg(k) && sg(h)) { const A = M[0].map((z) => por(z, p)), B = M[1].map((z) => por(z, q)); if (sis([A, B].map(fila)) !== pasos[pasos.length - 1].f) pasos.push({ n: _t('Igualo los coeficientes'), f: sis([A, B].map(fila)) }); pasos.push({ n: _t('Resto las dos ecuaciones') }); return raro(menos(A[2], B[2])); }
        return raro(sg(k) ? f : c);
      }
      const uno = (n, k, r) => { sol[n] = entre(r, k); if (!ig(k, I)) pasos.push({ f: `${S(PRO([N(k), V(n)]))} = ${fq(r)}` }); pasos.push({ f: `${n} = ${fq(sol[n])}` }); };
      const sustituye = (n, m) => {
        // once one letter is known, the other comes from the most convenient equation
        const jn = L.indexOf(n), jm = 1 - jn, F0 = M0.filter((g) => sg(g[jm])).sort((p, q) => Number(abs(p[jm].n) - abs(q[jm].n)))[0], v = sol[n], t = sg(v) < 0 || v.d !== 1n ? `(${fq(v)})` : fq(v), parte = (j) => (!sg(F0[j]) ? '' : S(PRO([N(F0[j]), V('Ψ')])).replace('Ψ', j === jn ? (ig(F0[j], I) || ig(F0[j], neg(I)) ? t : '·' + t) : L[j]));
        const s = [0, 1].map(parte).filter(Boolean).join(' + ').replace(/\+ -/g, '- ');
        pasos.push({ n: _t`Pongo $${n} = ${fq(v)}$ en $${fila(F0)}$`, f: `${s} = ${fq(F0[2])}` });
        const r = menos(F0[2], por(F0[jn], v)); uno(m, F0[jm], r);
      };
      if (metodo === 'reduccion') {
        const s = [0, 1].sort((i, j) => { const c1 = (k) => (sg(M[0][k]) && sg(M[1][k]) ? num(Q(mcm(M[0][k].n, M[1][k].n))) : -1); return c1(i) - c1(j); })[0], o = 1 - s;
        if (!sg(M[0][s]) || !sg(M[1][s])) { const i = sg(M[0][s]) ? 1 : 0; pasos.push({ n: _t`La ecuación $${fila(M[i])}$ solo tiene ${L[o]}` }); uno(L[o], M[i][o], M[i][2]); }
        else {
          const u = Q(mcm(M[0][s].n, M[1][s].n)), p = entre(u, M[0][s]), q0 = entre(u, M[1][s]), P = sg(p) < 0 ? neg(p) : p, q = sg(p) < 0 ? neg(q0) : q0, K = neg(q), A = M[0].map((z) => por(z, P)), B = M[1].map((z) => por(z, K));
          if (!ig(P, I) || !ig(K, I)) pasos.push({ n: [[P, _t('primera')], [K, _t('segunda')]].filter(([z]) => !ig(z, I)).map(([z, n]) => _t`la ${n} por $${fq(z)}$`).join(_t(' y ')).replace(/^/, _t('Para que se vaya la ') + L[s] + _t(', multiplico ')), f: sis([A, B].map(fila)) });
          const R = A.map((z, i) => mas(z, B[i]));
          pasos.push({ n: _t`Sumo las dos y se va la ${L[s]}` }); uno(L[o], R[o], R[2]);
        }
        sustituye(L[o], L[s]);
        return fin();
      }
      // substitution and equating: the letter that is easiest to isolate
      const cand = M.flatMap((g, i) => [0, 1].filter((j) => sg(g[j])).map((j) => ({ i, j, k: g[j] }))).sort((p, q) => num(Q(abs(p.k.n))) - num(Q(abs(q.k.n))) || sg(q.k) - sg(p.k));
      const desp = (g, j) => { const o = 1 - j, k = g[j], n = dePoli([mono(neg(g[o]), { [L[o]]: 1 }), mono(g[2])].filter((q) => sg(q.c)).sort((p, q) => grado(p.m) - grado(q.m))); if (ig(k, I)) return n; if (sg(k) < 0) { const w = dePoli([mono(neg(g[2])), mono(g[o], { [L[o]]: 1 })].filter((q) => sg(q.c)).sort((p, q) => sg(q.c) - sg(p.c))); return ig(k, neg(I)) ? w : DIV(w, N(neg(k))); } return DIV(n, N(k)); };
      let j, o, ec;
      const sigue = (p, q) => { const n = L[o]; const z = []; [p, q] = preparar(p, q, n, z); const r = lineal(p, q, n, z); pasos.push(...z.map((w) => ({ ...w, c: undefined }))); sol[n] = r.r; };
      if (metodo === 'igualacion' && [0, 1].some((k) => sg(M[0][k]) && sg(M[1][k]))) {
        j = [0, 1].filter((k) => sg(M[0][k]) && sg(M[1][k])).sort((p, q) => num(Q(abs(M[0][p].n * M[1][p].n))) - num(Q(abs(M[0][q].n * M[1][q].n))))[0]; o = 1 - j;
        const A = desp(M[0], j), B = desp(M[1], j);
        pasos.push({ n: _t`Despejo la ${L[j]} en las dos`, f: sis([`${L[j]} = ${S(A)}`, `${L[j]} = ${S(B)}`]) }, { n: _t('Las igualo'), f: EQ(A, B) }); sigue(A, B); ec = A;
      } else {
        ({ j } = cand[0]); o = 1 - j; const i = cand[0].i, A = desp(M[i], j), g = M[1 - i];
        pasos.push({ n: _t`Despejo la ${L[j]} en $${fila(M[i])}$`, f: `${L[j]} = ${S(A)}` });
        const T = L.map((n, q) => (!sg(g[q]) ? null : q === j ? (ig(g[q], I) ? (A.t === '+' ? { t: 'p', a: A } : A) : PRO([N(g[q]), A.t === 'v' || A.t === '/' ? A : { t: 'p', a: A }])) : deMono(mono(g[q], { [n]: 1 })))).filter(Boolean), iz = T.length > 1 ? SUM(T) : T[0];
        pasos.push({ n: _t('Lo cambio en la otra ecuación'), f: EQ(iz, N(g[2])) }); sigue(iz, N(g[2])); ec = A;
      }
      const v = sol[L[o]], mete = (e) => (e.t === 'v' ? (sg(v) < 0 || v.d !== 1n ? { t: 'p', a: N(v) } : N(v)) : mapa(e, mete)), r = poli(ec.t === 'n' ? ec : mete(ec)); sol[L[j]] = r.length ? r[0].c : O;
      pasos.push({ n: _t`Con esa ${L[o]} saco la ${L[j]}`, f: `${L[j]} = ${S(mete(ec))} = ${fq(sol[L[j]])}` });
      return fin();
    }
    // three or more: Gauss
    const n = L.length;
    for (let i = 0; i < n; i++) {
      const p = M.slice(i).map((f, k) => [f, k + i]).filter(([f]) => sg(f[i])).sort(([f], [g]) => num(Q(abs(f[i].n), f[i].d)) - num(Q(abs(g[i].n), g[i].d)))[0];
      if (!p) { M.sort((f, g) => (f.slice(0, n).some(sg) ? 0 : 1) - (g.slice(0, n).some(sg) ? 0 : 1)); return gaussRaro(); }
      if (p[1] !== i) { [M[i], M[p[1]]] = [M[p[1]], M[i]]; pasos.push({ n: _t('Cambio el orden de las ecuaciones'), f: sis(M.map(fila)) }); }
      const que = [];
      for (let k = i + 1; k < n; k++) if (sg(M[k][i])) { const u = Q(mcm(M[i][i].n, M[k][i].n)); let a = entre(u, M[k][i]), b = entre(u, M[i][i]); if (sg(a) < 0) { a = neg(a); b = neg(b); } M[k] = M[k].map((z, q) => menos(por(z, a), por(M[i][q], b))); const c1 = (z) => (ig(z, I) ? '' : fq(z) + '·'); que.push(`$E_${k + 1} = ${c1(a)}E_${k + 1} ${sg(b) < 0 ? '+' : '-'} ${c1(sg(b) < 0 ? neg(b) : b)}E_${i + 1}$`); }
      if (que.length) { if (M.some((f) => !f.slice(0, n).some(sg))) return gaussRaro(que); pasos.push({ n: _t`Quito la ${L[i]} de abajo: ${que.join(_t(' y '))}`, f: sis(M.map(fila)) }); }
    }
    function gaussRaro(que) { const malo = M.find((f) => !f.slice(0, n).some(sg) && sg(f[n])); if (que) pasos.push({ n: que.join(_t(' y ')) }); pasos.push({ f: sis(M.map((f) => (f.slice(0, n).some(sg) ? fila(f) : `0 = ${fq(f[n])}`))) }); return { ...raro(malo ? malo[n] : O) }; }
    pasos.push({ n: _t('Ahora voy de abajo arriba') });
    for (let i = n - 1; i >= 0; i--) {
      const f = M[i], sab = L.map((_, k) => k).filter((k) => k > i && sg(f[k])), r = sab.reduce((a, k) => menos(a, por(f[k], sol[L[k]])), f[n]);
      if (sab.length) pasos.push({ f: `${[S(PRO([N(f[i]), V(L[i])])), ...sab.map((k) => (() => { const v = sol[L[k]], t = sg(v) < 0 || v.d !== 1n ? `(${fq(v)})` : fq(v); return ig(f[k], I) ? t : ig(f[k], neg(I)) ? '-' + t : `${fq(f[k])}·${t}`; })())].join(' + ').replace(/\+ -/g, '- ')} = ${fq(f[n])}` });
      sol[L[i]] = entre(r, f[i]);
      pasos.push({ f: `${ig(f[i], I) ? '' : `${S(PRO([N(f[i]), V(L[i])]))} = ${fq(r)} ⇒ `}${L[i]} = ${fq(sol[L[i]])}` });
    }
    return fin();
  };

  /* ---------- simplifying any expression (for derivatives and integrals) ---------- */
  const simp = (e) => {
    const nn = (q) => q.t === 'n', cero = (q) => nn(q) && !sg(q.v);
    switch (e.t) {
      case 'n': case 'v': return e;
      case 'q': return N(Q(e.n, e.d));
      case 'p': return simp(e.a);
      case 'neg': return simp(PRO([N(-1), e.a]));
      case 'f': { const a = simp(e.a); if (e.n === 'ln') { if (a.t === 'v' && a.n === 'e') return N(1); if (nn(a) && ig(a.v, I)) return N(0); if (a.t === '^' && a.a.t === 'v' && a.a.n === 'e') return a.b; } if ((e.n === 'sen' || e.n === 'tg') && cero(a)) return N(0); if (e.n === 'cos' && cero(a)) return N(1); return { ...e, a }; }
      case 'r': { const a = simp(e.a); if (nn(a)) { const r = raizQ(a.v, e.k); if (r) return N(r); } return { ...e, a }; }
      case '/': return simp(PRO([e.a, POT(e.b.t === 'p' ? e.b.a : e.b, -1)]));
      case '^': {
        const a = simp(e.a), b = simp(e.b);
        if (nn(b)) { if (!sg(b.v)) return N(1); if (ig(b.v, I)) return a; if (nn(a) && b.v.d === 1n && (sg(a.v) || sg(b.v) > 0)) return N(elevar(a.v, Number(b.v.n))); if (a.t === '^' && nn(a.b)) return simp(POT(a.a, N(por(a.b.v, b.v)))); if (a.t === '^' && b.v.d === 1n) return simp(POT(a.a, PRO([b, a.b]))); if (a.t === '*' && b.v.d === 1n) return simp(PRO(a.a.map((q) => POT(q, b)))); if (a.t === 'r' && b.v.d === 1n && b.v.n % BigInt(a.k) === 0n) return simp(POT(a.a, N(Q(b.v.n, BigInt(a.k))))); }
        if (nn(a) && ig(a.v, I)) return N(1);
        return POT(a, b);
      }
      case '*': {
        let c = I; const M = new Map();
        const mete = (q) => {
          if (q.t === '*') return q.a.forEach(mete);
          if (nn(q)) { c = por(c, q.v); return; }
          let b = q, x = N(1);
          if (q.t === '^' ) { b = q.a; x = q.b; }
          if (b.t === '+' && nn(x)) { // the common number comes out
            const k = b.a.map((z) => (nn(z) ? z.v : z.t === '*' && nn(z.a[0]) ? z.a[0].v : I)), m = contenido(k), s = sg(k[0]) < 0 ? neg(m) : m;
            if (x.v.d === 1n && !ig(s, I)) { c = por(c, elevar(s, Number(x.v.n))); b = simp(SUM(b.a.map((z) => PRO([N(entre(I, s)), z])))); }
          }
          const kk = S(b), y = M.get(kk); if (y) y.x = simp(SUM([y.x, x])); else M.set(kk, { b, x });
        };
        e.a.map(simp).forEach(mete);
        if (!sg(c)) return N(0);
        const L = [...M.values()].map(({ b, x }) => simp2(b, x)).filter((q) => { if (nn(q)) { c = por(c, q.v); return false; } return true; });
        if (!L.length) return N(c);
        if (L.length === 1 && L[0].t === '+' && !ig(c, I)) return SUM(L[0].a.map((z) => simp(PRO([N(c), z]))));
        L.sort((p, q) => rango(p) - rango(q));
        return ig(c, I) && L.length === 1 ? L[0] : PRO(ig(c, I) ? L : [N(c), ...L]);
      }
      case '+': {
        const M = new Map(), mete = (q) => { if (q.t === '+') return q.a.forEach(mete); let c = I, r = q; if (nn(q)) { c = q.v; r = N(1); } else if (q.t === '*' && nn(q.a[0])) { c = q.a[0].v; r = q.a.length === 2 ? q.a[1] : PRO(q.a.slice(1)); } const k = r.t === '*' ? r.a.map(S).sort().join('·') : S(r), y = M.get(k); if (y) y.c = mas(y.c, c); else M.set(k, { c, r }); };
        e.a.map(simp).forEach(mete);
        const L = [...M.values()].filter((q) => sg(q.c)).map(({ c, r }) => (nn(r) ? N(c) : ig(c, I) ? r : r.t === '*' ? PRO([N(c), ...r.a]) : PRO([N(c), r])));
        if (!L.length) return N(0);
        if (L.length === 1) return L[0];
        const T = SUM(L), pt = hay(T, (q) => (q.t === '*' || q.t === '^') && hay(q, (z) => z.t === '+')) && poli(T);
        if (pt && pt.length && grado(pt[0].m) < 7) return dePoli(pt);
        if (!L.every((q) => poli(q))) return T;
        const g = (q) => { const p = poli(q); return p && p.length ? -grado(p[0].m) : 1; };
        return SUM(L.map((q, i) => [q, i]).sort((a, b) => (nn(a[0]) ? 99 : g(a[0])) - (nn(b[0]) ? 99 : g(b[0])) || a[1] - b[1]).map((q) => q[0]));
      }
    }
    return e;
  };
  const simp2 = (b, x) => (x.t === 'n' && !sg(x.v) ? N(1) : x.t === 'n' && ig(x.v, I) ? b : b.t === 'r' && x.t === 'n' && x.v.d === 1n && x.v.n % BigInt(b.k) === 0n ? simp(POT(b.a, N(Q(x.v.n, BigInt(b.k))))) : POT(b, x));
  const rango = (q) => { const b = q.t === '^' ? q.a : q; return b.t === 'v' && b.n !== 'e' ? 0 : b.t === '+' ? 1 : b.t === 'v' ? 2 : b.t === 'r' ? 3 : 4; };
  /* only tidies up: no ·1, no products inside products, no sums of one term */
  const liso = (e) => {
    const f = mapa(e, liso), uno = (q) => q.t === 'n' && ig(q.v, I);
    if (f.t === 'p' && !['+', 'neg'].includes(f.a.t)) return f.a;
    if (f.t === '+') { const L = f.a.filter((q) => !(q.t === 'n' && !sg(q.v))).map((q) => (q.t === 'neg' && (q.a.t === 'p' && !['+', 'neg'].includes(q.a.a.t)) ? NEG(q.a.a) : q)); return !L.length ? N(0) : L.length === 1 ? L[0] : SUM(L); }
    if (f.t === '*') { const L = f.a.flatMap((q) => (q.t === '*' ? q.a : [q])).filter((q) => !uno(q)); return !L.length ? N(1) : L.length === 1 ? pel(L[0]) : PRO(L); }
    if (f.t === '/' && uno(f.b)) return pel(f.a);
    return f;
  };
  /* negative exponents below and fractional ones as roots, so it looks the way it is written by hand */
  const bonito = (e) => {
    if (e.t === '+') return SUM(e.a.map(bonito));
    if (e.t === 'f' || e.t === 'r' || e.t === 'neg') return { ...e, a: bonito(e.a) };
    if (e.t !== '*' && e.t !== '^') return e;
    const L = e.t === '*' ? e.a : [e], up = [], dn = [];
    let c = I;
    for (const q of L) {
      if (q.t === 'n') { c = por(c, q.v); continue; }
      if (q.t !== '^') { up.push(bonito(q)); continue; }
      const b = bonito(q.a), x = q.b;
      if (x.t !== 'n') { up.push(POT(b.t === '+' ? { t: 'p', a: b } : b, bonito(x))); continue; }
      const m = abs(x.v.n), k = Number(x.v.d), z = k > 1 ? { t: 'r', a: m > 1n ? POT(b, Number(m)) : b, k } : m > 1n ? POT(b, Number(m)) : b;
      (sg(x.v) < 0 ? dn : up).push(z);
    }
    const enF = dn.length > 0 || (c.d !== 1n && !(DEC && finito(c.d)) && up.length && !up.every((q) => poli(q)));
    if (!enF) return !up.length ? N(c) : ig(c, I) ? (up.length === 1 ? up[0] : PRO(up)) : PRO([N(c), ...up]);
    const s = sg(c) < 0, n = abs(c.n), arr = [...(n !== 1n || !up.length ? [N(n)] : []), ...up], aba = [...(c.d !== 1n ? [N(c.d)] : []), ...dn], f = DIV(arr.length > 1 ? PRO(arr) : arr[0], aba.length > 1 ? PRO(aba) : aba[0]);
    return s ? NEG(f) : f;
  };
  const claro = (e) => { const s = simp(e), p = poli(s), alta = hay(e, (q) => q.t === '^' && q.b.t === 'n' && sg(q.b.v) > 0 && cmp(q.b.v, Q(3)) >= 0 && hay(q.a, (z) => z.t === '+')); return p && !alta ? dePoli(p) : bonito(s); };

  /* ---------- derivatives ---------- */
  const dep = (e, x) => veces(e, x) > 0;
  const dv = (e, x) => {
    if (!dep(e, x)) return N(0);
    switch (e.t) {
      case 'v': return N(1); case 'p': return dv(e.a, x); case 'neg': return NEG(dv(e.a, x));
      case '+': return SUM(e.a.map((q) => dv(q, x)).filter((q) => !(q.t === 'n' && !sg(q.v))));
      case '*': { const k = e.a.filter((q) => !dep(q, x)), v = e.a.filter((q) => dep(q, x)); if (v.length === 1) return PRO([...k, par2(dv(v[0], x))]); const [u, ...r] = v, w = r.length > 1 ? PRO(r) : r[0], s = SUM([PRO([par2(dv(u, x)), w]), PRO([u, par2(dv(w, x))])]); return k.length ? PRO([...k, { t: 'p', a: s }]) : s; }
      case '/': if (!dep(e.b, x)) return DIV(dv(e.a, x), e.b); if (!dep(e.a, x)) return NEG(DIV(PRO([par2(e.a), par2(dv(e.b, x))]), POT(par2(e.b), 2))); return DIV(SUM([PRO([par2(dv(e.a, x)), par2(e.b)]), NEG(PRO([par2(e.a), par2(dv(e.b, x))]))]), POT(par2(e.b), 2));
      case '^': {
        if (!dep(e.b, x)) { const n = e.b, m = n.t === 'n' ? N(menos(n.v, I)) : SUM([n, N(-1)]), b = ig(m.v || O, I) ? e.a : POT(e.a, m), d = claro(dv(e.a, x)); return pr2([n, b, d]); }
        const d = claro(dv(e.b, x));
        if (!dep(e.a, x)) return e.a.t === 'v' && e.a.n === 'e' ? pr2([e, d]) : pr2([e, F('ln', pel(e.a)), d]);
        return PRO([e, { t: 'p', a: SUM([PRO([par2(d), F('ln', pel(e.a))]), DIV(PRO([par2(e.b), par2(dv(e.a, x))]), e.a)]) }]);
      }
      case 'r': return e.k === 2 ? DIV(dv(e.a, x), PRO([N(2), e])) : DIV(dv(e.a, x), PRO([N(e.k), { t: 'r', a: POT(par2(e.a), e.k - 1), k: e.k }]));
      case 'f': {
        const d = claro(dv(e.a, x)), u = e.a;
        switch (e.n) {
          case 'abs': return DIV(pr2([d, u]), e);
          case 'sen': return pr2([F('cos', u), d]); case 'cos': return NEG(pr2([F('sen', u), d])); case 'tg': return DIV(d, POT(F('cos', u), 2));
          case 'ln': return DIV(d, u); case 'log': return DIV(d, PRO([par2(u), F('ln', e.bas || N(10))]));
          case 'arcsen': return DIV(d, { t: 'r', a: SUM([N(1), NEG(POT(par2(u), 2))]), k: 2 }); case 'arccos': return NEG(DIV(d, { t: 'r', a: SUM([N(1), NEG(POT(par2(u), 2))]), k: 2 })); case 'arctg': return DIV(d, SUM([N(1), POT(par2(u), 2)]));
        }
      }
    }
    return nose(_t('No sé derivar eso.'));
  };
  const par2 = (e) => (e.t === '+' || e.t === 'neg' ? { t: 'p', a: e } : e);
  const pr2 = (L) => { const u = L.filter((q) => !(q.t === 'n' && ig(q.v, I))).map(par2); return !u.length ? N(1) : u.length === 1 ? pel(u[0]) : PRO(u); };
  const regla = (t, x) => {
    const e = t.t === 'neg' || t.t === 'p' ? t.a : t;
    const v = e.t === '*' ? e.a.filter((q) => dep(q, x)) : [];
    const D = (q) => S(claro(dv(q, x)));
    if (e.t === '*' && v.length > 1) { const u = v[0], w = v.length > 2 ? PRO(v.slice(1)) : v[1]; return { n: _t("Producto: (u·v)' = u'·v + u·v'"), f: `u = ${S(pel(u))} ; u' = ${D(u)} ; v = ${S(pel(w))} ; v' = ${D(w)}` }; }
    if (e.t === '/' && dep(e.b, x) && dep(e.a, x)) return { n: _t("Cociente: (u/v)' = (u'·v − u·v')/v²"), f: `u = ${S(pel(e.a))} ; u' = ${D(e.a)} ; v = ${S(pel(e.b))} ; v' = ${D(e.b)}` };
    if (e.t === '/' && dep(e.b, x)) return { n: _t("Cociente con un número arriba: (k/v)' = −k·v'/v²"), f: `v = ${S(pel(e.b))} ; v' = ${D(e.b)}` };
    const f = v.length === 1 ? v[0] : e, u = f.t === '^' ? (dep(f.b, x) ? f.b : f.a) : f.t === 'f' || f.t === 'r' ? f.a : null;
    if (u && pel(u).t !== 'v') { const q = pel(u), T = f.t === '^' ? (dep(f.b, x) ? (f.a.n === 'e' ? "(e^{u})' = e^{u}·u'" : "(a^{u})' = a^{u}·ln a·u'") : "(u^{n})' = n·u^{n−1}·u'") : f.t === 'r' ? "(√u)' = u'/(2√u)" : { sen: "(sen u)' = cos u·u'", cos: "(cos u)' = −sen u·u'", tg: "(tg u)' = u'/cos² u", ln: "(ln u)' = u'/u" }[f.n]; return { n: _t`Regla de la cadena${T ? ': ' + T : ''}`, f: `u = ${S(q)} ; u' = ${D(q)}` }; }
    return null;
  };
  const derivar = (e, x0) => {
    const x = elige([...letras(e)].length ? [...letras(e)] : ['x'], x0), pasos = [{ f: `f(${x}) = ${S(e)}` }], T = terminos(e);
    if (T.length > 1) pasos.push({ n: _t('Derivo cada término por separado') });
    for (const t of T) { const r = regla(t, x); if (r) pasos.push(r); }
    const d = liso(dv(e, x)), r = claro(d), a = S(d), b = S(r);
    // check with the definition of the derivative
    let bien = 0;
    for (const v of PRUEBA) { const X = (q) => ({ [x]: q }), D = (h) => (val(e, X(v + h)) - val(e, X(v - h))) / (2 * h), n = D(1e-5); if (!(Math.abs(n - D(3e-5)) <= 1e-5 * Math.max(1, Math.abs(n)))) continue; for (const q of [d, r]) { const z = val(q, X(v)); if (Number.isFinite(n) && Number.isFinite(z)) { if (Math.abs(n - z) > 1e-4 * Math.max(1, Math.abs(z))) nose(_t('El resultado no pasa la comprobación, así que no lo escribo.')); bien++; } } }
    if (!bien) nose(_t('No he podido comprobar esa derivada.'));
    if (pasos.length < 2) pasos.push({ n: _t('Es una derivada inmediata') });
    if (a !== b) pasos.push({ n: _t('Aplico las reglas'), f: `f'(${x}) = ${a}` }, { n: _t('Opero y simplifico'), f: `f'(${x}) = ${b}` });
    return { pasos, fin: [{ f: `f'(${x}) = ${b}` }], d: r };
  };

  /* ---------- integrals ---------- */
  const pdx = (t) => (t === '1' ? '' : t + '·');
  const lin1 = (e, x) => { const p = poli(e), c = p && coef(p, x); return c && c.length === 2 ? c : null; };
  let REG = null;
  const RINT = { p: '∫x^{n} dx = x^{n+1}/(n+1)', l: '∫1/x dx = ln|x|', e: '∫e^{x} dx = e^{x}', a: '∫a^{x} dx = a^{x}/ln a', s: '∫sen x dx = −cos x', c: '∫cos x dx = sen x', t: '∫1/cos² x dx = tg x', g: '∫tg x dx = −ln|cos x|', k: '∫k dx = k·x', q: '∫1/(1+x²) dx = arctg x', Q: '∫1/(x²+a²) dx = (1/a)·arctg(x/a)' }, usa = (k, r) => (REG && REG.add(k), r);
  /* quotient of polynomials → [numerator, denominator] as coefficients, or null */
  const fracX = (e, x) => {
    const p = poli(e); if (p) { const c = coef(p, x); return c && [c, [I]]; }
    if (e.t === 'p') return fracX(e.a, x);
    if (e.t === 'neg') { const q = fracX(e.a, x); return q && [q[0].map(neg), q[1]]; }
    if (e.t === '^' && e.b.t === 'n' && e.b.v.d === 1n && e.b.v.n < 0n && e.b.v.n > -7n) { const q = poli(POT(e.a, N(neg(e.b.v)))), c = q && coef(q, x); return c && [[I], c]; }
    if (e.t === '/') { const a = fracX(e.a, x), b = fracX(e.b, x); return a && b && [xCoef(a[0], b[1]), xCoef(a[1], b[0])]; }
    if (e.t === '*') { const L = e.a.map((q) => fracX(q, x)); return L.every(Boolean) ? L.reduce(([a, b], [c, d]) => [xCoef(a, c), xCoef(b, d)]) : null; }
    return null;
  };
  /* integral of a quotient of polynomials: division, partial fractions, logarithms and arctangents */
  const intRacional = (g, x, pasos, K) => {
    const nd = fracX(g, x); if (!nd || nd[1].length < 2 || nd[1].length > 8 || nd[0].length > 12) return null;
    const f = factores(nd[1], x), FA = f.F;
    if (FA.some((q) => q.c.length > 3 || (q.c.length === 3 && (q.e > 1 || sg(menos(por(q.c[1], q.c[1]), por(Q(4), por(q.c[0], q.c[2])))) >= 0)))) return null;
    const cn = contenido(nd[0]), kk = entre(cn, f.k), kt = simp(K ? PRO([K, N(kk)]) : N(kk)); // the numbers come out
    let n = nd[0].map((v) => entre(v, cn)), quitado = false;
    for (const q of FA) q.e0 = q.e;
    for (const q of FA) while (q.e && n.length >= q.c.length && n.some(sg)) { const [a, r] = divCoef(n, q.c); if (r.some(sg)) break; n = a; q.e--; quitado = true; }
    const L = FA.filter((q) => q.e), pot = (c, e) => Array.from({ length: e }).reduce((a) => xCoef(a, c), [I]), D = L.reduce((a, q) => xCoef(a, pot(q.c, q.e)), [I]), pD = L.length ? producto(I, L, x) : null;
    const fr = (c) => `(${S(deCoef(c, x))})/(${S(pel(pD))})`;
    if (!ig(kk, I) || (K && (f.F.length > 1 || quitado))) { const t = S(bonito(kt)); pasos.push({ n: _t('Saco fuera el número'), f: `${S(bonito(simp(K ? PRO([K, g]) : g)))} = ${t === '-1' ? '-' : t + '·'}(${S(deCoef(nd[0].map((v) => entre(v, cn)), x))})/(${S(pel(producto(I, L.length && !quitado ? L : FA.map((q) => ({ ...q, e: q.e0 })), x)))})`, c: 'id' }); }
    const fuera = (r) => (ig(kk, I) ? r : PRO([N(kk), r.t === '+' ? { t: 'p', a: r } : r]));
    if (quitado) pasos.push({ n: _t('Simplifico la fracción'), f: `(${S(deCoef(nd[0].map((v) => entre(v, cn)), x))})/(${S(pel(producto(I, FA.map((q) => ({ ...q, e: q.e0 })), x)))}) = ${pD ? fr(n) : S(deCoef(n, x))}`, c: 'id' });
    const out = [];
    let R = n;
    if (!pD) { usa('p'); return fuera(prim(deCoef(n, x), x, pasos, 1)); }
    if (n.length >= D.length) { const [q, r] = divCoef(n, D); R = r; pasos.push({ n: _t('Arriba hay tanto grado o más que abajo: divido los polinomios'), f: `${fr(n)} = ${S(deCoef(q, x))}${!R.some(sg) ? '' : sg(R[R.length - 1]) < 0 ? ` - ${fr(R.map(neg))}` : ` + ${fr(R)}`}`, c: 'id' }); out.push(prim(deCoef(q, x), x, pasos, 1)); }
    if (!R.some(sg)) return fuera(out[0]);
    // unknowns: one for each power of a degree 1 factor, two for each of degree 2
    const W = [];
    for (const q of L) if (q.c.length === 2) for (let j = 1; j <= q.e; j++) W.push({ q, j, g: 0 }); else W.push({ q, j: 1, g: 1 }, { q, j: 1, g: 0 });
    const cof = W.map((w) => { const c = divCoef(D, pot(w.q.c, w.j))[0]; return w.g ? [O, ...c] : c; }), m = W.length;
    const M = Array.from({ length: m }, (_, i) => [...cof.map((c) => c[i] || O), R[i] || O]);
    for (let i = 0; i < m; i++) { const p = M.findIndex((r, k) => k >= i && sg(r[i])); if (p < 0) return null; [M[i], M[p]] = [M[p], M[i]]; M[i] = M[i].map((v, _, r) => entre(v, r[i])); for (let k = 0; k < m; k++) if (k !== i && sg(M[k][i])) { const z = M[k][i]; M[k] = M[k].map((v, j) => menos(v, por(z, M[i][j]))); } }
    W.forEach((w, i) => (w.v = M[i][m]));
    const den = (w) => { const b = deCoef(w.q.c, x); return w.j > 1 ? POT(suelto(b), w.j) : b; }, letra = (i) => 'ABCDEFGH'[i];
    if (m > (L[0].c.length - 1)) {
      const trozo = (i) => (W[i].g ? `(${letra(i)}${x} + ${letra(i + 1)})/(${S(den(W[i]))})` : `(${letra(i)})/(${S(den(W[i]))})`), van = W.map((_, i) => i).filter((i) => !(i && W[i - 1].g));
      pasos.push({ n: _t('La separo en fracciones simples'), f: `${fr(R)} = ${van.map(trozo).join(' + ')}` });
      const cofS = (i) => { const c = divCoef(D, pot(W[i].q.c, W[i].j))[0]; if (c.length < 2) return ''; const h = factores(c, x), e = producto(h.k, h.F, x); return e.t === '+' ? `(${S(e)})` : S(e); };
      pasos.push({ n: _t('Multiplico por el denominador'), f: `${S(deCoef(R, x))} = ${van.map((i) => (W[i].g ? `(${letra(i)}${x} + ${letra(i + 1)})` : letra(i)) + (cofS(i) ? `·${cofS(i)}` : '')).join(' + ')}` });
      const hechas = new Set();
      W.forEach((w, i) => { if (w.g || w.q.c.length !== 2 || w.j !== w.q.e) return; const r = neg(entre(w.q.c[0], w.q.c[1])), k = evalua(cof[i], r); hechas.add(i); pasos.push({ n: hechas.size === 1 ? _t`Doy a ${x} los valores que anulan cada factor` : undefined, f: `${x} = ${fq(r)} ⇒ ${fq(evalua(R, r))} = ${ig(k, I) ? '' : ig(k, neg(I)) ? '-' : `${fq(k)}·`}${letra(i)}${ig(k, I) ? '' : ` ⇒ ${letra(i)} = ${fq(w.v)}`}` }); });
      const faltan = W.map((_, i) => i).filter((i) => !hechas.has(i));
      if (faltan.length) pasos.push({ n: hechas.size ? _t('Las que faltan salen igualando los coeficientes') : _t('Igualo los coeficientes de los dos lados'), f: faltan.map((i) => `${letra(i)} = ${fq(W[i].v)}`).join(' ; ') });
    }
    const T = []; // fractions with their numbers in
    W.forEach((w, i) => { if (i && W[i - 1].g) return; const c = w.g ? [W[i + 1].v, w.v] : [w.v]; if (c.some(sg)) T.push({ w, c: c.length > 1 && !sg(c[1]) ? [c[0]] : c }); });
    if (m > (L[0].c.length - 1)) pasos.push({ n: _t('Queda'), f: `${fr(R)} = ${T.map((t, i) => { const k = Q(1n, t.c.reduce((a, q) => mcm(a, q.d), 1n)), c = t.c.map((v) => entre(v, k)), menosUno = sg(c[c.length - 1]) < 0, e = DIV(deCoef(menosUno ? c.map(neg) : c, x), ig(k, I) ? den(t.w) : PRO([N(Q(k.d)), suelto(den(t.w))])); return (i ? (menosUno ? ' - ' : ' + ') : menosUno ? '-' : '') + S(e); }).join('')}`, c: 'id' });
    for (const { w, c } of T) {
      const base = deCoef(w.q.c, x), sb = suelto(base);
      if (w.q.c.length === 2) { const a = w.q.c[1]; out.push(w.j === 1 ? usa('l', PRO([N(entre(c[0], a)), F('ln', F('abs', base))])) : usa('p', PRO([N(entre(c[0], por(a, Q(1 - w.j)))), POT(sb, 1 - w.j)]))); continue; }
      const [c0, b, a] = w.q.c, Mx = c[1] || O, k = entre(Mx, por(Q(2), a)), r = menos(c[0], por(k, b));
      if (sg(Mx) && sg(r)) pasos.push({ n: _t('Preparo el logaritmo y el arcotangente'), f: `(${S(deCoef(c, x))})/(${S(base)}) = ${S(N(k))}·(${S(deCoef([b, por(Q(2), a)], x))})/(${S(base)}) ${sg(r) < 0 ? '-' : '+'} ${S(DIV(N(sg(r) < 0 ? neg(r) : r), base))}`, c: 'id' });
      if (sg(Mx)) usa('l', out.push(PRO([N(k), F('ln', F('abs', base))])));
      if (sg(r)) {
        const h = entre(b, por(Q(2), a)), z = menos(entre(c0, a), por(h, h)), del = menos(por(Q(4), por(a, c0)), por(b, b));
        if (sg(b)) { const cu = SUM([POT({ t: 'p', a: deCoef([h, I], x) }, 2), N(z)]); pasos.push({ n: _t('Completo el cuadrado'), f: `${S(base)} = ${S(ig(a, I) ? cu : PRO([N(a), { t: 'p', a: cu }]))}`, c: 'id' }); }
        // ∫ r/(ax²+bx+c) = 2r/√Δ · arctan((2ax+b)/√Δ),  √Δ = f√q
        const [ff, q] = sacar(del.n), md = [por(Q(2), a).n, b.n, ff].reduce((u, v) => mcd(u, abs(v)), 0n), ar = [Q(b.n, md), Q(por(Q(2), a).n, md)], fd = ff / md, rq = q === 1n ? null : { t: 'r', a: N(Q(q)), k: 2 };
        if (ig(del, Q(4)) && ig(a, I) && !sg(b)) usa('q'); else usa('Q');
        const den2 = rq ? (fd === 1n ? rq : PRO([N(Q(fd)), rq])) : N(Q(fd)), arg = !rq && fd === 1n ? deCoef(ar, x) : DIV(deCoef(ar, x), den2), kk = entre(por(Q(2), r), Q(ff * q));
        out.push(PRO([N(kk), ...(rq ? [rq] : []), F('arctg', arg)]));
      }
    }
    return fuera(out.length > 1 ? SUM(out) : out[0]);
  };
  const prim = (e, x, pasos, nivel = 0) => {
    if (nivel > 6) nose(_t('Esa integral no sé hacerla.'));
    const s = simp(e);
    if (!dep(s, x)) return usa('k', PRO([s, V(x)]));
    if (s.t === '+') return SUM(s.a.map((q) => prim(q, x, pasos, nivel + 1)));
    const L = s.t === '*' ? s.a : [s], k = L.filter((q) => !dep(q, x)), v = L.filter((q) => dep(q, x)), K = k.length ? pr(k) : null, con = (r) => (K ? PRO([K, r.t === '+' ? { t: 'p', a: r } : r]) : r), g = v.length === 1 ? v[0] : PRO(v);
    const basica = (f) => {
      // functions of (ax + b)
      const b = f.t === '^' ? (dep(f.b, x) ? f.b : f.a) : f.t === 'f' || f.t === 'r' ? f.a : f, c = lin1(b, x);
      const w = (r) => (c && !ig(c[1], I) ? PRO([N(entre(I, c[1])), r]) : r);
      if (f.t === 'v') return usa('p', DIV(POT(V(x), 2), N(2)));
      if (!c) return null;
      if (f.t === 'r') return basica(POT(f.a, N(Q(1, f.k))));
      if (f.t === '^' && !dep(f.b, x) && f.b.t === 'n') { if (ig(f.b.v, neg(I))) return usa('l', w(F('ln', F('abs', f.a)))); const n = mas(f.b.v, I); return usa('p', w(PRO([N(entre(I, n)), POT(f.a, N(n))]))); }
      if (f.t === '^' && f.a.t === 'v' && f.a.n === 'e') return usa('e', w(f));
      if (f.t === '^' && f.a.t === 'n' && !dep(f.a, x)) return usa('a', w(DIV(f, F('ln', f.a))));
      if (f.t === '^' && f.a.t === 'f' && f.a.n === 'cos' && f.b.t === 'n' && ig(f.b.v, Q(-2))) { const q = lin1(f.a.a, x); if (q) return PRO([N(entre(I, q[1])), F('tg', f.a.a)]); }
      if (f.t === 'f' && f.n === 'sen') return usa('s', w(PRO([N(-1), F('cos', b)])));
      if (f.t === 'f' && f.n === 'cos') return usa('c', w(F('sen', b)));
      if (f.t === 'f' && f.n === 'tg') return usa('g', w(PRO([N(-1), F('ln', F('abs', F('cos', b)))])));
      return null;
    };
    if (v.length === 1) { if (g.t === '^' && g.a.t === 'f' && g.a.n === 'cos' && g.b.t === 'n' && ig(g.b.v, Q(-2)) && lin1(g.a.a, x)) return usa('t', con(PRO([N(entre(I, lin1(g.a.a, x)[1])), F('tg', g.a.a)]))); const r = basica(g); if (r) return con(r); }
    // plain powers of x
    const p = poli(s); if (p && p.length > 1 && v.length > 1) return prim(dePoli(p), x, pasos, nivel + 1);
    // 1/(1 + x²)
    if (g.t === '^' && g.b.t === 'n' && ig(g.b.v, neg(I))) { const c = poli(g.a) && coef(poli(g.a), x); if (c && c.length === 3 && !sg(c[1]) && ig(c[0], I) && ig(c[2], I)) return usa('q', con(F('arctg', V(x)))); }
    // change of variable: something inside whose derivative is outside
    const dentro = []; const mira = (e) => { if (e.t === '^') { dentro.push(e.a); if (dep(e.b, x)) dentro.push(e.b); } if (e.t === 'f' || e.t === 'r') dentro.push(e.a, e); for (const q of ['a', 'b']) { const z = e[q]; if (Array.isArray(z)) z.forEach(mira); else if (z?.t) mira(z); } }; mira(g);
    for (const u of dentro) {
      if (!dep(u, x) || u.t === 'v') continue;
      const du = simp(dv(u, x)), us = S(simp(u)), q = simp(PRO([g, POT(du, -1)])), mete = (z) => (S(z) === us ? V('u') : mapa(z, mete)), h = simp(mete(q));
      const alt = dep(h, x) && poli(PRO([g])) === null ? (() => { const a = poli(du); return a ? simp(mete(simp(PRO([...v.filter((z) => !poli(z)), N(1)])))) : h; })() : h;
      for (const c of [h, alt]) if (!dep(c, x) && (dep(c, 'u') || c.t === 'n')) {
        // make sure it really comes out the same
        const vuelta = (z) => (z.t === 'v' && z.n === 'u' ? u : mapa(z, vuelta)); if (!iguales(PRO([vuelta(c), du]), g)) continue;
        pasos.push({ n: _t('Cambio de variable'), f: `u = ${S(bonito(simp(u)))} ; du = ${pdx(S(suelto(bonito(du))))}dx` }, { f: `int(${S(bonito(simp(K ? PRO([K, c]) : c)))}; u)` });
        const r = prim(c, 'u', pasos, nivel + 1); pasos.push({ f: `= ${S(bonito(simp(K ? PRO([K, r]) : r)))}` }, { n: _t('Deshago el cambio') }); return con(vuelta(r));
      }
    }
    { const r = intRacional(g, x, pasos, K); if (r) return con(r); }
    // squares of sine, cosine and tangent
    if (g.t === '^' && g.b.t === 'n' && ig(g.b.v, Q(2)) && g.a.t === 'f' && lin1(g.a.a, x)) {
      const a = g.a.a, dob = simp(PRO([N(2), suelto(a)])), n = g.a.n, sa = S(bonito(a)), sd = S(bonito(dob));
      if (n === 'sen' || n === 'cos') { const m = n === 'sen'; pasos.push({ n: _t('Uso el ángulo doble'), f: `${n}^2(${sa}) = (1 ${m ? '-' : '+'} cos(${sd}))/(2)`, c: 'id' }); return con(prim(SUM([N(Q(1, 2)), PRO([N(Q(m ? -1 : 1, 2)), F('cos', dob)])]), x, pasos, nivel + 1)); }
      if (n === 'tg') { pasos.push({ n: _t('Sumo y resto 1'), f: `tg^2(${sa}) = (1)/(cos^2(${sa})) - 1`, c: 'id' }); return con(prim(SUM([POT(F('cos', a), -2), N(-1)]), x, pasos, nivel + 1)); }
    }
    // e^(ax)·sin(bx): by parts twice, and the same one comes back
    if (v.length === 2) {
      const E = v.find((q) => q.t === '^' && q.a.t === 'v' && q.a.n === 'e' && lin1(q.b, x)), T = v.find((q) => q.t === 'f' && (q.n === 'sen' || q.n === 'cos') && lin1(q.a, x));
      if (E && T) {
        const a = lin1(E.b, x)[1], b = lin1(T.a, x)[1], se = T.n === 'sen', O2 = F(se ? 'cos' : 'sen', T.a), s1 = se ? neg(I) : I, B = (z) => S(bonito(simp(z))), ia = entre(I, a);
        const k1 = por(s1, entre(b, a)), k2 = por(k1, ia), kI = neg(entre(por(b, b), por(a, a))); // I = E·T/a + k1∫E·O2 ;  ∫E·O2 = E·O2/a − s1·(b/a)·I
        const mas2 = (z, t) => (sg(z) < 0 ? ' - ' : ' + ') + (ig(abs(z.n) === z.d ? I : z, I) ? '' : `${fq(sg(z) < 0 ? neg(z) : z)}·`) + t, eo = B(PRO([E, O2]));
        pasos.push({ n: _t('Llamo I a la integral. Por partes: ∫u·dv = u·v − ∫v·du'), f: `u = ${S(T)} ; du = ${pdx(S(suelto(bonito(simp(dv(T, x))))))}dx ; dv = ${pdx(S(E))}dx ; v = ${B(PRO([N(ia), E]))}` });
        pasos.push({ f: `I = ${B(PRO([N(ia), E, T]))}${mas2(k1, `int(${eo}; ${x})`)}` });
        pasos.push({ n: _t('Otra vez por partes, y vuelve a salir I'), f: `I = ${B(PRO([N(ia), E, T]))}${mas2(k2, eo)}${mas2(kI, 'I')}` });
        const fac = menos(I, kI), der = SUM([PRO([N(ia), E, T]), PRO([N(k2), E, O2])]);
        pasos.push({ n: _t('Paso la I al otro lado y la despejo'), f: `${fq(fac)}·I = ${B(der)}` });
        return con(PRO([N(entre(I, fac)), { t: 'p', a: der }]));
      }
    }
    // by parts: ln first; otherwise, the polynomial
    const iLn = v.findIndex((q) => q.t === 'f' && ['ln', 'arctg'].includes(q.n)), iP = v.findIndex((q) => poli(q));
    let u, w;
    if (iLn >= 0) { u = v[iLn]; const r = v.filter((_, i) => i !== iLn); w = r.length ? (r.length > 1 ? PRO(r) : r[0]) : N(1); } else if (iP >= 0 && v.length > 1) { u = v[iP]; const r = v.filter((_, i) => i !== iP); w = r.length > 1 ? PRO(r) : r[0]; }
    if (u) {
      const g0 = REG; REG = null; const W = simp(prim(w, x, [], nivel + 1)); REG = g0; const du = simp(dv(u, x)), bn = (z) => S(suelto(bonito(simp(z)))), resto = simp(PRO([W, du])), kt = K ? S(suelto(bonito(simp(K)))) + '·' : '';
      pasos.push({ n: _t('Por partes: ∫u·dv = u·v − ∫v·du'), f: `u = ${S(bonito(u))} ; du = ${pdx(bn(du))}dx ; dv = ${pdx(bn(w))}dx ; v = ${S(bonito(W))}` });
      pasos.push({ f: `${kt}int(${S(bonito(simp(g)))}; ${x}) = ${kt ? kt + '(' : ''}${S(bonito(simp(PRO([u, W]))))} - int(${S(bonito(resto))}; ${x})${kt ? ')' : ''}` });
      return con(SUM([PRO([u, W]), PRO([N(-1), { t: 'p', a: prim(resto, x, pasos, nivel + 1) }])]));
    }
    return nose(_t('Esa integral no sé hacerla.'));
  };
  const integrar = (e, a, b, x0) => {
    const L = [...letras(e)], x = elige(L.length ? L : ['x'], x0), pasos = [{ f: `int(${S(e)}; ${x}${a ? `; ${S(a)}; ${S(b)}` : ''})` }];
    let f = e; const p = poli(e);
    if (p && conParen(e) && !hay(e, (q) => q.t === '^' && q.b.t === 'n' && q.b.v.n > 3n && hay(q.a, (z) => z.t === '+'))) { f = dePoli(p); pasos.push({ n: _t('Primero opero dentro'), f: `= int(${S(f)}; ${x}${a ? `; ${S(a)}; ${S(b)}` : ''})` }); }
    else if (e.t === '/' && poli(e.a) && poli(e.b)?.length === 1 && poli(e.a).length > 1) { f = SUM(terminos(pel(e.a)).map((t) => DIV(t, e.b))); pasos.push({ n: _t('Separo la fracción'), f: `= int(${S(bonito(simp(f)))}; ${x})` }); }
    if (terminos(f).length > 1) pasos.push({ n: _t('La integral de una suma es la suma de las integrales'), f: terminos(f).map((t, i) => { const g = i && esNeg(t); return `${i ? (g ? ' - ' : ' + ') : ''}int(${S(g ? quita(t) : t)}; ${x})`; }).join('') });
    REG = new Set(); const R = prim(f, x, pasos), sR = simp(R), qR = sR.t === '+' ? sR.a.filter((q) => dep(q, x)) : [], r = bonito(qR.length > 1 ? SUM(qR) : qR[0] || sR), d = dv(r, x), reg = [...REG].map((k) => RINT[k]); REG = null; const cam = pasos.findIndex((q) => /^Deshago/.test(q.n || '')); if (reg.length && !pasos.some((q) => /^Por partes/.test(q.n || ''))) pasos.splice(cam > 0 ? cam - 1 : pasos.length, 0, ...reg.map((n) => ({ n: _t('Uso que ') + n })));
    let bien = 0; for (const v of PRUEBA) { const n = val(e, { [x]: v }), z = val(d, { [x]: v }); if (Number.isFinite(n) && Number.isFinite(z)) { if (Math.abs(n - z) > 1e-6 * Math.max(1, Math.abs(n))) nose(_t('El resultado no pasa la comprobación, así que no lo escribo.')); bien++; } }
    if (!bien) nose(_t('No he podido comprobar esa integral.'));
    if (!a) return { pasos, fin: [{ f: `${pasos[0].f} = ${S(r)} + C` }], F: r };
    pasos.push({ n: _t('Una primitiva es'), f: `F(${x}) = ${S(r)}` });
    const mete = (v) => { const h = (z) => (z.t === 'v' && z.n === x ? par2(v) : mapa(z, h)); return h(r); }, A = mete(a), B = mete(b), vA = val(A, {}), vB = val(B, {});
    if (!Number.isFinite(vA) || !Number.isFinite(vB)) nose(_t('La función no está definida en todo el intervalo.'));
    // the numerical integral has to match (and it reveals jumps)
    const lo = val(a, {}), hi = val(b, {}), n = 4000; let sm = 0; for (let i = 0; i <= n; i++) sm += val(e, { [x]: lo + ((hi - lo) * i) / n }) * (i === 0 || i === n ? 1 : i % 2 ? 4 : 2); sm *= (hi - lo) / (3 * n);
    if (!(Math.abs(sm - (vB - vA)) <= 1e-3 * Math.max(1, Math.abs(sm)))) nose(_t('La función no es continua en ese intervalo, y ese caso no sé hacerlo.'));
    const exx = (z) => { try { return raices(conocidos(z)); } catch { return null; } }, pA = exx(A), pB = exx(B), dif = pA && pB ? raices(SUM([{ t: 'p', a: deRaices(pB) }, NEG({ t: 'p', a: deRaices(pA) })])) : null;
    pasos.push({ n: _t('Regla de Barrow: F(b) − F(a)'), f: `barrow(${S(r)}; ${S(a)}; ${S(b)}) = (${S(B)}) - (${S(A)})` });
    if (dif) { const t = S(deRaices(pA)); pasos.push({ f: `= ${S(deRaices(pB))} - ${t[0] === '-' || / /.test(t) ? `(${t})` : t}` }); }
    return { pasos, fin: [{ f: `${pasos[0].f} = ${dif ? S(deRaices(dif)) : aprox(vB - vA)}`.replace(/ = (?=[^=]*$)/, dif ? ' = ' : ' ≈ ') }], v: vB - vA };
  };

  /* ---------- limits ---------- */
  const limite = (e, hacia, x0) => {
    const L = [...letras(e)], x = elige(L.length ? L : ['x'], x0), inf = /^\s*([+-]?)\s*(∞|inf|infinito)\s*$/i.exec(hacia), sI = inf && inf[1] === '-' ? -1 : 1, ptxt = inf ? (sI < 0 ? '-∞' : '+∞') : null, a = inf ? null : leer(hacia), lm = (z) => `lim(${x}→${ptxt || S(a)}; ${S(z)})`, pasos = [{ f: lm(e) }];
    const cerca = (z, lado) => { // numerical value it approaches
      const v = inf ? [1e3, 1e4, 1e5].map((q) => val(z, { [x]: sI * q })) : [1e-3, 1e-4, 1e-5].map((q) => val(z, { [x]: val(a, {}) + lado * q })); return v; };
    const listo = (t, v) => {
      for (const l of inf ? [1] : [1, -1]) { const q = cerca(e, l), u = q[2]; if (!Number.isFinite(u) && Math.abs(v) !== Infinity) continue; const ok = Math.abs(v) === Infinity ? Math.sign(q[1]) === Math.sign(v) && Math.abs(q[1]) > Math.abs(q[0]) : Math.abs(u - v) < 2e-2 * Math.max(1, Math.abs(v)); if (!ok) nose(_t('El resultado no pasa la comprobación, así que no lo escribo.')); }
      return { pasos, fin: [{ f: `${lm(e)} = ${t}` }], v };
    };
    const q = e.t === 'p' ? e.a : e, fr = q.t === '/' ? q : null, A = fr && poli(fr.a), B = fr && poli(fr.b), pe = poli(e);
    if (inf) {
      if (pe) { const c = coef(pe, x), g = c.length - 1; if (!g) return listo(fq(c[0]), num(c[0])); const s = sg(c[g]) * (sI < 0 && g % 2 ? -1 : 1); pasos.push({ n: _t('En el infinito manda el término de mayor grado'), f: `lim(${x}→${ptxt}; ${S(deMono(mono(c[g], { [x]: g })))})` }); return listo(s > 0 ? '+∞' : '-∞', s * Infinity); }
      if (A && B) {
        const c = coef(A, x), d = coef(B, x), g = c.length - 1, h = d.length - 1; pasos.push({ n: _t('Sale $(∞)/(∞)$, una indeterminación. Comparo los grados') });
        const t = (k, n) => S(deMono(mono(k[n], n ? { [x]: n } : {}))), an = `lim(${x}→${ptxt}; (${t(c, g)})/(${t(d, h)}))`;
        if (g === h) { const r = entre(c[g], d[h]); pasos.push({ n: _t('Mismo grado: queda el cociente de los coeficientes'), f: `${an} = ${fq(r)}` }); return listo(fq(r), num(r)); }
        if (g < h) { pasos.push({ n: _t('Gana el de abajo, así que tiende a 0'), f: `${an} = 0` }); return listo('0', 0); }
        const s = sg(entre(c[g], d[h])) * (sI < 0 && (g - h) % 2 ? -1 : 1); pasos.push({ n: _t('Gana el de arriba, así que se va a infinito'), f: `${an} = ${s > 0 ? '+∞' : '-∞'}` }); return listo(s > 0 ? '+∞' : '-∞', s * Infinity);
      }
      nose(_t('Ese límite no sé hacerlo.'));
    }
    const mete = (z) => { const f = (w) => (w.t === 'v' && w.n === x ? par2(esNeg(a) ? { t: 'p', a } : a) : mapa(w, f)); return f(z); }, exacto = (z) => { try { const p = poli(mete(z)); return p ? (p.length ? p[0].c : O) : null; } catch { return null; } }, v = val(e, { [x]: val(a, {}) });
    if (Number.isFinite(v)) { const p = exacto(e), t = p ? fq(p) : null; pasos.push({ n: _t`Cambio la ${x} por $${S(a)}$`, f: `${S(mete(e))} ${t ? '=' : '≈'} ${t || aprox(v)}` }); return listo(t || aprox(v), v); }
    if (!fr) nose(_t('Ese límite no sé hacerlo.'));
    let n = fr.a, d = fr.b;
    const X = { [x]: val(a, {}) }, vn = val(n, X), vd = val(d, X);
    if (Math.abs(vd) < 1e-12 && Math.abs(vn) > 1e-9) {
      const l = cerca(e, -1)[2] > 0 ? '+∞' : '-∞', r = cerca(e, 1)[2] > 0 ? '+∞' : '-∞';
      pasos.push({ n: _t('Queda un número entre 0: miro por los dos lados'), f: `${`lim(${x}→${S(a)}^{-}; ${S(e)})`} = ${l}` }, { f: `lim(${x}→${S(a)}^{+}; ${S(e)}) = ${r}` });
      if (l === r) return { pasos, fin: [{ f: `${lm(e)} = ${l}` }] };
      return { pasos: [...pasos, { n: _t('No coinciden') }], fin: [{ f: _t('"No existe el límite"') }] };
    }
    if (Math.abs(vd) > 1e-12 || Math.abs(vn) > 1e-9) nose(_t('Ese límite no sé hacerlo.'));
    pasos.push({ n: _t('Sale $(0)/(0)$, una indeterminación') });
    const av = exacto(V(x));
    if (A && B && av) {
      const y = [neg(av), I]; let c = coef(A, x), k = coef(B, x);
      while (!sg(evalua(c, av)) && !sg(evalua(k, av))) {
        const [c2] = divCoef(c, y), [k2] = divCoef(k, y), s = S(deCoef(y, x)), pz = (z) => { const t = S(deCoef(z, x)); return t === '1' ? '' : `(${t})`; };
        pasos.push({ n: _t('Factorizo y se va lo que se repite'), f: `lim(${x}→${S(a)}; ((${s})${pz(c2)})/((${s})${pz(k2)})) = lim(${x}→${S(a)}; ${S(deCoef(k2, x)) === '1' ? S(deCoef(c2, x)) : `(${S(deCoef(c2, x))})/(${S(deCoef(k2, x))})`})` }); c = c2; k = k2;
      }
      const r1 = evalua(c, av), r2 = evalua(k, av); if (!sg(r2)) { const r = limite(DIV(deCoef(c, x), deCoef(k, x)), hacia, x); return { pasos: [...pasos, ...r.pasos.slice(1)], fin: r.fin }; }
      const r = entre(r1, r2); if (r2.n !== 1n || r2.d !== 1n) pasos.push({ n: _t`Cambio la ${x} por $${S(a)}$`, f: `(${fq(r1)})/(${fq(r2)})${fq(r) === `(${fq(r1)})/(${fq(r2)})` ? '' : ' = ' + fq(r)}` }); else pasos.push({ n: _t`Cambio la ${x} por $${S(a)}$`, f: `= ${fq(r)}` });
      return listo(fq(r), num(r));
    }
    for (let i = 0; i < 4; i++) {
      n = claro(dv(n, x)); d = claro(dv(d, x)); pasos.push({ n: _t("L'Hôpital: derivo arriba y abajo"), f: lm(liso(DIV(n, d))) });
      const p = val(n, X), q2 = val(d, X); if (Math.abs(q2) < 1e-12 && Math.abs(p) < 1e-9) continue; if (Math.abs(q2) < 1e-12) nose(_t('Ese límite no sé hacerlo.'));
      const u = p / q2, eN = exacto(simp(n)), eD = exacto(simp(d)), conocido = (z) => { const s = simp(mete(z)); return s.t === 'n' ? s.v : null; }, z1 = eN || conocido(n), z2 = eD || conocido(d), t = z1 && z2 ? fq(entre(z1, z2)) : aprox(u); pasos.push({ n: _t`Cambio la ${x} por $${S(a)}$`, f: `${z1 && z2 ? '=' : '≈'} ${t}` }); return listo(t, u);
    }
    return nose(_t('Ese límite no sé hacerlo.'));
  };

  /* ---------- gcd and lcm ---------- */
  const primos = (n) => { const o = []; for (let p = 2n; p * p <= n; p++) { if (p > 1000000n) nose(_t('Ese número es demasiado grande.')); let e = 0; while (n % p === 0n) { n /= p; e++; } if (e) o.push([p, e]); } if (n > 1n) o.push([n, 1]); return o; };
  const tp = (L) => L.map(([p, e]) => (e > 1 ? `${p}^${e < 10 ? e : `(${e})`}` : p)).join('·') || '1';
  const divisor = (nums, que) => {
    const L = nums.map((s) => { if (!/^\d+$/.test(s.trim()) || !BigInt(s)) nose(_t('Para el mcd y el mcm hacen falta números naturales.')); return BigInt(s); }), P = L.map(primos), pasos = [{ n: _t('Descompongo en factores primos') }, ...L.map((n, i) => ({ f: `${n} = ${tp(P[i])}`, c: 'num' }))], T = [...new Set(P.flat().map((q) => q[0]))].sort((a, b) => (a < b ? -1 : 1)), exp = (l, p) => l.find((q) => q[0] === p)?.[1] || 0, fin = [], val0 = (q) => q.reduce((a, [p, e]) => a * p ** BigInt(e), 1n);
    if (que !== 'mcm') { const q = T.map((p) => [p, Math.min(...P.map((l) => exp(l, p)))]).filter((z) => z[1]), v = val0(q); if (v !== L.reduce(mcd)) nose('mal'); pasos.push({ n: _t('mcd: los que se repiten en todos, con el menor exponente'), f: `"mcd" = ${tp(q)}${tp(q) === String(v) ? '' : ` = ${v}`}` }); fin.push({ f: `"mcd"(${L.join(' ; ')}) = ${v}` }); }
    if (que !== 'mcd') { const q = T.map((p) => [p, Math.max(...P.map((l) => exp(l, p)))]), v = val0(q); if (v !== L.reduce(mcm)) nose('mal'); pasos.push({ n: _t('mcm: todos, con el mayor exponente'), f: `"mcm" = ${tp(q)}${tp(q) === String(v) ? '' : ` = ${v}`}` }); fin.push({ f: `"mcm"(${L.join(' ; ')}) = ${v}` }); }
    return { pasos, fin };
  };

  /* ---------- general input ---------- */
  /* goes over what was written: every equality has to be one, and every equation has to hold for the solutions */
  const repasar = (r) => {
    r.pasos = r.pasos.filter((p, i, l) => !(p.f && i && l.slice(0, i).reverse().find((q) => q.f)?.f.replace(/^= /, '') === p.f.replace(/^= /, '')));
    const falla = () => nose(_t('Un paso no pasa la comprobación, así que no lo escribo.'));
    const ev = (s) => leer(s.replace(/±/g, '+'));
    for (const p of [...r.pasos, ...(r.prueba ? [r.prueba] : []), ...r.fin]) {
      if (!p.c || !p.f) continue;
      if (p.c === 'ig' && r.base && !iguales(ev(p.f.replace(/^=\s*/, '')), r.base)) falla();
      if (p.c === 'fin' && r.base && !iguales(ev(p.f), r.base)) falla();
      if (p.c === 'eq' || p.c === 'id' || p.c === 'num') for (const t of p.f.split('⇒')) { const L = t.split('=').map(ev); for (const q of L.slice(1)) if (!iguales(L[0], q)) falla(); }
      if (p.c === 'ec' && r.ec && r.sols) for (const s of r.sols) { const L = p.f.split('=').map(ev), X = { [r.ec[2]]: s.v }, a = val(L[0], X); for (const q of L.slice(1)) { const b = val(q, X); if (!(Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(a), Math.abs(b), Math.abs(s.v) ** 3))) falla(); } }
    }
    return r;
  };
  const QUE = [
    [/^\s*(?:deriva(?:da)?(?:r)?(?:\s+de)?|d\/dx)\s*:?\s*/i, 'derivar'], [/^\s*(?:integra(?:l|r)?(?:\s+de)?|∫)\s*:?\s*/i, 'integrar'], [/^\s*(?:l[ií]m(?:ite)?(?:\s+de)?)\s*:?\s*/i, 'limite'], [/^\s*(?:factoriza(?:r)?)\s*:?\s*/i, 'factorizar'],
    [/^\s*(?:simplifica(?:r)?|desarrolla(?:r)?)\s*:?\s*/i, 'simplificar'], [/^\s*(?:calcula(?:r)?|opera(?:r)?)\s*:?\s*/i, 'auto'], [/^\s*(?:resuelve|resolver)\s*:?\s*/i, 'auto'], [/^\s*despeja(?:r)?\s*:?\s*/i, 'despejar']
  ];
  /* input typed in English, turned into the words the rest understands */
  const N0 = '([-+]?[^\\s;]+(?:\\s*[·*/^+-]\\s*[^\\s;]+)*)';
  const INGLES = [
    [/[?.]\s*$/, ''], [/^\s*(?:please\s+)?(?:find|calculate|compute|evaluate|work\s+out|what\s+is|take)\s+(?:the\s+)?/i, ''], [/^\s*the\s+/i, ''],
    [/^\s*(?:derivative\s+of|differentiate|derive)\s+/i, 'derivada de '], [/^\s*(?:(?:definite\s+)?integral\s+of|integrate|antiderivative\s+of|primitive\s+of)\s+/i, 'integral de '], [/^\s*lim(?:it)?\s+(?:as\s+)?([a-z])\s*(?:->|→|(?:approaches|goes\s+to|tends\s+to)\s)\s*(\S+)\s+of\s+(.+)$/i, 'limite de $3 cuando $1->$2'], [/^\s*limit(?:\s+of)?\s+/i, 'limite de '], [/^\s*lim\s+of\s+/i, 'limite de '],
    [/^\s*(?:factor|factori[sz]e)\s+/i, 'factoriza '], [/^\s*(?:simplify|expand)\s+/i, 'simplifica '],
    [/^\s*(?:solve|isolate|rearrange)\s+(?:for\s+)?(\p{L}(?:_\w+)?)\s+(?:in|from)\s+(.+)$/iu, 'despeja $1 en $2'], [/^\s*(?:solve|rearrange)\s+(.+?)\s+for\s+(\p{L}(?:_\w+)?)\s*$/iu, 'despeja $2 en $1'], [/^\s*solve\s+/i, 'resuelve '],
    [/\b(?:gcd|gcf|hcf|greatest\s+common\s+(?:divisor|factor)|highest\s+common\s+factor)\b/gi, 'mcd'], [/\b(?:lcm|(?:least|lowest)\s+common\s+multiple)\b/gi, 'mcm'], [/^(\s*mc[dm])\s+and\s+(?:the\s+)?(mc[dm])/i, 'mcd y mcm'],
    [/\bsquare\s+root\s+of\s+/gi, 'raiz '], [/\binfinity\b/gi, 'infinito'], [/\bcosine(?:\s+of)?\b/gi, 'cos'], [/\bsine(?:\s+of)?\b/gi, 'sen'], [/\btangent(?:\s+of)?\b/gi, 'tg'],
    [/[\s,;]+(?:as|when)\s+([a-z])\s*(?:->|→|(?:approaches|goes\s+to|tends\s+to)\s)\s*/i, ' cuando $1->'], [/\b([a-z])\s+(?:approaches|goes\s+to|tends\s+to)\s+/i, '$1->']
  ];
  const deIngles = (s) => {
    const div = /\b(?:gcd|gcf|hcf|lcm|common)\b/i.test(s); if (!div) s = AS.numeroEscrito(s);
    for (const [re, a] of INGLES) s = s.replace(re, a);
    if (/^\s*integral de /.test(s)) s = s.replace(new RegExp(`\\s+(?:from|between)\\s+${N0}\\s+(?:to|and)\\s+${N0}\\s*$`, 'i'), ' entre $1 y $2');
    if (/^\s*mc[dm]/.test(s)) return s.replace(/\s+of\s+/i, ' de ').replace(/(\d)[\s,]+and\s+(?=\d)/gi, '$1 y ');
    if (s.includes('=')) s = s.replace(/\s*,?\s+and\s+(?=[^=]*=)/gi, '; ');
    const m = /^despeja (\S+) en (.+)$/.exec(s); // with a single letter it is an equation, not a rearrangement
    if (m) { try { const L = m[2].split('=').map(leer), T = new Set(L.flatMap((e) => [...letras(e)])); if (T.size === 1 && T.has(m[1])) return m[2]; } catch {} }
    return s;
  };
  AS.resolver = (texto, que = 'auto') => {
    let s = texto.trim().replace(/^\$|\$$/g, '').trim();
    if (AS.idioma === 'en') s = deIngles(s);
    if (!s) nose(_t('No has escrito nada.'));
    if (s.length > 400) nose(_t('Ese ejercicio es demasiado largo.'));
    DEC = false;
    for (const [re, q] of QUE) if (re.test(s)) { const r = s.replace(re, ''); if (r) { s = r; if (q !== 'auto' || que === 'auto') que = q; } break; }
    // a word problem isn't a calculation: better to say so than to multiply letters
    const pal = s.replace(/_\{?[\p{L}\d]+\}?/gu, ' ').replace(/coseno|seno|tangente|cuadrada|arcsen|arccos|arctg|arcsin|arctan|sen|sin|cos|tan|tg|cotg|sec|ln|log|ra[ií]z|sqrt|abs|cuando|tiende|entre|desde|hasta|infinito|inf|mcd|mcm|pi|alfa|beta|theta|omega|lambda/gi, ' ').match(/\p{L}{4,}|\p{L}{3,}\s+\p{L}{2,}/gu) || [];
    if (pal.length) nose(_t('Eso parece un enunciado con palabras. Escríbeme solo la cuenta o la ecuación, por ejemplo: 3x + 5 = 20'));
    const m = /^\s*(mcd|mcm|mcd\s+y\s+mcm)\s*(?:de|\()?\s*([\d\s;,y]+)\)?\s*$/i.exec(s);
    if (m || que === 'mcd') return repasar(divisor((m ? m[2] : s).split(/[^\d]+/).filter(Boolean), m && !/y/i.test(m[1]) ? m[1].toLowerCase() : 'los dos'));
    const cambia = (z) => z.replace(/^\s*f\s*\(\s*x\s*\)\s*=\s*|^\s*y\s*=\s*/i, '');
    if (que === 'auto' && /->|→|tiende\s+a/.test(s)) que = 'limite';
    if (que === 'derivar') { const x = leer(cambia(s)); return repasar(derivar(x)); }
    if (que === 'integrar') {
      let a = null, b = null, z = cambia(s).replace(/\s*·?\s*d[a-z]\s*(?=$|entre|desde|de\s)/i, ' ');
      const r = /^(.*?)\s+(?:entre|desde|de)\s+(.+?)\s+(?:y|hasta|a)\s+(.+)$/i.exec(z);
      if (r) { z = r[1]; a = leer(r[2]); b = leer(r[3]); if (letras(a).size || letras(b).size) nose(_t('Los límites de integración tienen que ser números.')); }
      return repasar(integrar(leer(z), a, b));
    }
    if (que === 'limite') {
      const f = '([-+]?\\s*(?:∞|infinito|inf|[^\\s;]+))', r = new RegExp(`^(.*?)[\\s;,]*(?:cuando\\s+|con\\s+)?([a-z])\\s*(?:->|→|tiende\\s+a)\\s*${f}\\s*$`, 'i').exec(s) || (() => { const q = new RegExp(`^\\(?\\s*([a-z])\\s*(?:->|→|tiende\\s+a)\\s*${f}[\\s;,]*(?:de\\s+)?(.+)$`, 'i').exec(s); return q && [0, q[3], q[1], q[2].replace(/\)$/, '')]; })();
      if (!r) nose(_t('Dime a qué tiende, por ejemplo: (x^2-4)/(x-2) cuando x->2'));
      return repasar(limite(leer(cambia(r[1])), r[3], r[2]));
    }
    if (que === 'despejar') { const r = /^(?:la\s+)?([\p{L}](?:_\w+)?)\s+(?:de|en)\s+(.+)$/u.exec(s); if (!r) nose(_t('Escríbelo así: despeja t en v = v_0 + a·t')); const [a, b] = lados(r[2]); return despejar(a, b, r[1], [{ f: EQ(a, b) }]); }
    if (/[;\n]/.test(s) && s.includes('=')) return repasar(sistema(s, /^(sustitucion|igualacion|reduccion)$/.test(que) ? que : 'reduccion'));
    if (/^(sustitucion|igualacion|reduccion)$/.test(que)) nose(_t('Un sistema son varias ecuaciones separadas por punto y coma: 2x + y = 5; x - y = 1'));
    if (/[<>≤≥]/.test(s)) return repasar(inecuacion(s));
    if (s.includes('=')) return repasar(ecuacion(s));
    const e = leer(s);
    if (que === 'factorizar') return repasar(factorizar(e));
    return repasar(letras(e).size ? simplificar(e) : calcular(e));
  };
  /* steps → text with the page's formatting */
  AS.pasosATexto = (r, { notas = true, recuadro = true, comprobar = true } = {}) => {
    const o = [], F0 = (f) => (/^"[^"]*"$/.test(f) ? f.slice(1, -1) : `$${f}$`);
    for (const p of [...r.pasos, ...(comprobar && r.prueba ? [r.prueba] : [])]) { if (p.n && (notas || !p.f)) o.push(p.n + (p.f ? ':' : '.')); if (p.f) o.push(F0(p.f)); }
    // if the last step is already the solution, it isn't repeated without a box
    const fin = r.fin.map((p) => F0(p.f));
    if (recuadro) o.push(...fin.map((f) => '> ' + f)); else for (const f of fin) if (o[o.length - 1] !== f) o.push(f);
    return o.map(AS.notacion);
  };
  AS.NoSe = NoSe;
  AS.mat = { leer, S, val, letras, despeja, V, N, Q, aprox, mapa, veces, EQ, iguales, conDecimales: (v) => (DEC = v) };
})();
