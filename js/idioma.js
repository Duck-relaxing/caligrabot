/* Caligrabot · page language. The texts in the code are written in Spanish and act as keys:
   js/en.js holds the English for each one, and a text with no translation is shown as it is.
   Loaded in <head>, before everything else. */
'use strict';
(function () {
  const W = globalThis.window ||= globalThis, AS = W.AS ||= {}, doc = W.document, KEY = 'caligrabot.idioma';
  let guardado = null;
  if (doc) try { guardado = W.localStorage.getItem(KEY); } catch {}
  // chosen with the button; otherwise, the browser's language
  AS.idioma = /^(es|en)$/.test(guardado) ? guardado : /^(es|ca|gl|eu)\b/i.test(W.navigator?.language || 'es') ? 'es' : 'en';
  const EN = () => (AS.idioma === 'en' && AS.EN) || null;

  /* _t('text')  or  _t`text with ${values}` (its key has {0}, {1}… in their place) */
  const pon = (s, v) => s.replace(/\{(\d+)\}/g, (_, i) => v[i]);
  W._t = (s, ...v) => {
    const k = Array.isArray(s) ? s.reduce((a, q, i) => a + `{${i - 1}}` + q) : s, D = EN(), t = D && Object.hasOwn(D, k) ? D[k] : k;
    return Array.isArray(s) ? pon(t, v) : t;
  };

  /* messages that come from the server, in Spanish and with their values already in place */
  let moldes = null;
  AS.delServidor = (m) => {
    const D = EN(), S = AS.EN_SERVIDOR;
    if (!D || !m || typeof m !== 'string') return m;
    if (Object.hasOwn(S, m)) return S[m];
    moldes ||= Object.entries(S).filter(([k]) => /\{\d\}/.test(k)).sort((a, b) => b[0].replace(/\{\d\}/g, '').length - a[0].replace(/\{\d\}/g, '').length)
      .map(([k, t]) => [new RegExp('^' + k.split(/\{\d\}/).map((q) => q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('([\\s\\S]+?)') + '$'), t]);
    for (const [re, t] of moldes) { const r = re.exec(m); if (r) return pon(t, r.slice(1).map(AS.delServidor)); }
    return m;
  };

  /* numbers and function names as they are written in each language: 9,8 → 9.8, sen → sin… */
  const NOTA = { arcsen: 'arcsin', arctg: 'arctan', sen: 'sin', tg: 'tan', raiz: 'sqrt', mcd: 'gcd', mcm: 'lcm', días: 'days', años: 'years' };
  AS.decimal = (s) => (AS.idioma === 'en' ? String(s).replace(/(\d),(?=\d)/g, '$1.') : String(s));
  AS.notacion = (t) => AS.idioma !== 'en' || typeof t !== 'string' ? t : t.split(/(\$[^$]*\$)/).map((q, i) => (i % 2
    ? q.split(/("[^"]*")/).map((z, j) => (j % 2 ? z.replace(/^"(mcd|mcm|días|años)"$/, (_, k) => `"${NOTA[k]}"`) : AS.decimal(z.replace(/arcsen|arctg|sen|tg|raiz/g, (k) => NOTA[k])))).join('')
    : q.replace(/(?<!\p{L})(arcsen|arctg|sen|tg|mcd|mcm|días|años)(?!\p{L})/gu, (k) => NOTA[k]))).join('');
  /* what is typed in English, as the solver expects it: 1,500.5 → 1500,5 */
  AS.numeroEscrito = (s) => (AS.idioma === 'en' ? s.replace(/(?<![\d.,])\d{1,3}(?:,\d{3})+(?![\d,])/g, (m) => m.replace(/,/g, '')).replace(/(\d)\.(?=\d)/g, '$1,').replace(/(?<!\d)\.(?=\d)/g, '0,') : s);

  if (!doc) return;
  doc.documentElement.lang = AS.idioma;
  if (AS.idioma === 'en') doc.documentElement.classList.add('traduciendo');
  /* the page itself: whole sentences (with their bold and code inside), loose texts and labels */
  const DENTRO = new Set(['B', 'BR', 'CODE', 'SMALL', 'SPAN', 'A']), llano = (s) => s.replace(/\s+/g, ' ').trim();
  const frase = (e) => e.childNodes.length && llano(e.textContent) && [...e.querySelectorAll('*')].every((h) => DENTRO.has(h.tagName) && !(h.tagName === 'SPAN' && h.className === 'pair')) && [...e.childNodes].some((n) => n.nodeType === 3 && llano(n.data));
  AS.traducirPagina = (raiz, ver) => {
    const D = AS.EN, dame = (k) => { ver?.(k); return Object.hasOwn(D, k) ? D[k] : null; };
    const mira = (e) => {
      if (/^(SCRIPT|STYLE|LINK)$/.test(e.tagName)) return;
      for (const a of ['aria-label', 'title', 'placeholder']) { const t = e.hasAttribute(a) && dame(e.getAttribute(a)); if (t) e.setAttribute(a, t); }
      if (e.tagName === 'META') { const t = e.name === 'description' && dame(e.content); if (t) e.content = t; return; }
      if (frase(e)) { const t = dame(llano(e.innerHTML)); if (t) e.innerHTML = t; return; }
      for (const n of [...e.childNodes]) {
        if (n.nodeType === 1) mira(n);
        else if (n.nodeType === 3 && llano(n.data)) { const t = dame(llano(n.data)); if (t) n.data = n.data.replace(/^(\s*)[\s\S]*?(\s*)$/, (_, a, b) => a + t + b); }
      }
    };
    mira(raiz);
  };
  AS.traducir = () => { if (AS.idioma === 'en') AS.traducirPagina(doc.documentElement); doc.documentElement.classList.remove('traduciendo'); };
})();
