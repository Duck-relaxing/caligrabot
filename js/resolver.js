/* Caligrabot · maths and physics window: type the exercise and it goes onto the page already solved */
'use strict';
(function () {
  const AS = window.AS, KEY = 'caligrabot.mates.v1';
  const el = (t, p = {}, ...h) => { const e = Object.assign(document.createElement(t), p); e.append(...h); return e; };
  const QUE = [['auto', _t('Lo que toque (automático)')], ['simplificar', _t('Simplificar u operar')], ['factorizar', _t('Factorizar')], ['derivar', _t('Derivar')], ['integrar', _t('Integrar')], ['reduccion', _t('Sistema por reducción')], ['sustitucion', _t('Sistema por sustitución')], ['igualacion', _t('Sistema por igualación')]];
  const EJ = [[_t('Operaciones'), '1/2 + 3/4·(2/3 - 1/6)'], [_t('Raíces'), _t('raiz(12) + raiz(27)')], [_t('Ecuación'), '(x+1)/2 - (x-3)/3 = 1'], [_t('Segundo grado'), '2x^2 - 5x - 3 = 0'], [_t('Grado 3'), 'x^3 - 6x^2 + 11x - 6 = 0'], [_t('Sistema'), '2x + 3y = 7; x - y = 1'], [_t('Inecuación'), 'x^2 - x - 6 >= 0'], [_t('Polinomios'), '(x+3)^2 - 2(x-1)'], [_t('Factorizar'), _t('factoriza x^3 - 4x')], [_t('Derivada'), _t('derivada de x^2·sen(x)')], [_t('Integral'), _t('integral de x·e^x')], [_t('Integral definida'), _t('integral de x^2 entre 0 y 3')], [_t('Límite'), _t('(x^2-4)/(x-2) cuando x->2')], [_t('Despejar'), _t('despeja t en v = v_0 + a·t')], [_t('mcd y mcm'), _t('mcd y mcm de 24, 36')]];
  const TEC = [['√', 'raiz(', ')'], ['x²', '^2', ''], ['xⁿ', '^(', ')'], ['a/b', '(', ')/()'], ['·', '·', ''], [':', ':', ''], ['π', 'π', ''], ['∞', '∞', ''], ['≤', '<=', ''], ['≥', '>=', ''], ['→', '->', ''], ['| |', '|', '|']];

  AS.iniciarResolver = ({ settings, font, store, puede, meter }) => {
    let est = { tab: 'mates', texto: '', que: 'auto', notas: true, comprobar: true, tema: 'mrua', datos: {}, pide: {}, enun: '', apuntes: [] };
    try { const g = JSON.parse(store.get(KEY)); if (g && typeof g === 'object') est = { ...est, ...g, datos: g.datos || {}, pide: g.pide || {}, apuntes: Array.isArray(g.apuntes) ? g.apuntes : [] }; } catch {}
    if (!AS.temasFisica.some((t) => t.id === est.tema)) est.tema = 'mrua';
    let d = null, lineas = [], tP;
    const guardar = () => { if (puede()) store.set(KEY, JSON.stringify(est)); };

    const montar = () => {
      d = el('dialog', { className: 'dlg rs' });
      d.setAttribute('aria-label', _t('Mates y física'));
      const x = el('button', { type: 'button', className: 'dlg-x', textContent: '✕', ariaLabel: _t('Cerrar') });
      x.addEventListener('click', () => d.close());
      const tabs = el('div', { className: 'rs-tabs' }), cuerpo = el('div', { className: 'rs-c' }), vista = el('div', { className: 'rs-v' }), avisos = el('div', { className: 'rs-a' }), hoja = el('div', { className: 'rs-h' });
      avisos.setAttribute('role', 'status');
      const poner = el('button', { type: 'button', className: 'btn', textContent: _t('Añadir a mi hoja') });
      poner.addEventListener('click', () => { if (!lineas.length) return; const t = lineas.join('\n'); d.close(); meter(t); });
      vista.append(avisos, hoja);

      const opcion = (k, n) => { const c = el('input', { type: 'checkbox', checked: est[k] }); c.addEventListener('change', () => { est[k] = c.checked; calcular(); }); return el('label', { className: 'rs-o' }, c, ' ' + n); };
      const pestañas = [['mates', _t('Matemáticas')], ['fisica', _t('Física y química')], ['apuntes', _t('Apuntes')]];

      /* --- what gets written on the page, depending on the tab --- */
      const mates = () => {
        const L = est.texto.split('\n').map((s) => s.trim()).filter(Boolean), out = [], mal = [];
        L.forEach((s, i) => {
          try {
            const r = AS.pasosATexto(AS.resolver(s, est.que), { notas: est.notas, comprobar: est.comprobar });
            if (out.length) out.push('');
            if (L.length > 1) { if (r[0].startsWith('$')) r[0] = `**${i + 1})** ${r[0]}`; else r.unshift(`**${i + 1})** ${s}`); }
            out.push(...r);
          } catch (e) { mal.push([s, e instanceof AS.NoSe ? e.message : _t('Este no lo sé resolver.')]); }
        });
        return { out, mal, vacio: _t('Escribe un ejercicio o toca un ejemplo.') };
      };
      const fisica = () => {
        const t = AS.temasFisica.find((q) => q.id === est.tema), dat = est.datos[t.id] || {}, pide = est.pide[t.id];
        if (!pide) return { out: [], mal: [], vacio: _t('Rellena los datos y marca con «?» lo que quieres calcular.') };
        if (!Object.entries(dat).some(([k, v]) => k !== pide && String(v).trim())) return { out: [], mal: [], vacio: _t('Rellena los datos que te da el problema.') };
        try { return { out: AS.resolverFisica(t.id, dat, pide, { notas: est.notas, enunciado: est.enun }).lineas, mal: [] }; } catch (e) { return { out: [], mal: [['', e instanceof AS.NoSe ? e.message : _t('Este no lo sé resolver.')]] }; }
      };
      const apuntes = () => {
        const out = [];
        for (const k of est.apuntes) { const [c, i] = k.split(':'), l = c === 'm' ? AS.apuntesMates[i]?.l : AS.temasFisica.some((t) => t.id === i) ? AS.apuntesFisica(i) : null; if (l) { if (out.length) out.push(''); out.push(...l); } }
        return { out, mal: [], vacio: _t('Marca los temas que quieras.') };
      };
      const calcular = () => { guardar(); clearTimeout(tP); tP = setTimeout(pintar, 200); };
      const pintar = () => {
        const r = est.tab === 'mates' ? mates() : est.tab === 'fisica' ? fisica() : apuntes();
        lineas = r.out; poner.disabled = !lineas.length;
        avisos.replaceChildren(...r.mal.map(([s, m]) => el('p', { className: 'msg err' }, s ? el('b', { textContent: s + ' ' }) : '', m)));
        if (!lineas.length) { hoja.replaceChildren(r.mal.length ? '' : el('p', { className: 'hint', textContent: r.vacio || '' })); return; }
        const s = settings(), set = { ...s, op: { ...s.op, acabado: 'limpio' } }, pags = AS.layout(lineas.join('\n'), set, font);
        hoja.replaceChildren(...pags.slice(0, 6).map((p, i) => { const c = AS.renderPage(p, set); c.setAttribute('aria-label', _t`Vista previa, página ${i + 1}`); c.setAttribute('role', 'img'); return c; }));
        if (pags.length > 6) hoja.append(el('p', { className: 'hint', textContent: _t`Y ${pags.length - 6} páginas más.` }));
      };

      /* --- tabs --- */
      const verMates = () => {
        const t = el('textarea', { rows: 6, value: est.texto, spellcheck: false, placeholder: '2x^2 - 5x - 3 = 0' }); t.setAttribute('autocapitalize', 'off'); t.setAttribute('autocomplete', 'off');
        t.addEventListener('input', () => { est.texto = t.value; calcular(); });
        const mete = (a, b) => { const p = t.selectionStart, q = t.selectionEnd; t.setRangeText(a + t.value.slice(p, q) + b, p, q, 'end'); const c = p + a.length + (q - p); t.focus(); t.setSelectionRange(c, c); est.texto = t.value; calcular(); };
        const tec = el('div', { className: 'rs-t' }, ...TEC.map(([n, a, b]) => { const k = el('button', { type: 'button', textContent: n }); k.addEventListener('mousedown', (e) => e.preventDefault()); k.addEventListener('click', () => mete(a, b)); return k; }));
        const que = el('select', {}, ...QUE.map(([v, n]) => new Option(n, v, false, v === est.que))); que.addEventListener('change', () => { est.que = que.value; calcular(); });
        const ej = el('div', { className: 'rs-t' }, ...EJ.map(([n, s]) => { const k = el('button', { type: 'button', textContent: n, title: s }); k.addEventListener('click', () => { est.que = que.value = 'auto'; t.value = est.texto = (t.value.trim() ? t.value.replace(/\s*$/, '\n') : '') + s; calcular(); }); return k; }));
        const vaciar = el('button', { type: 'button', className: 'btn ghost-dark', textContent: _t('Vaciar') }); vaciar.addEventListener('click', () => { t.value = est.texto = ''; calcular(); t.focus(); });
        return [el('label', { className: 'field' }, _t('Tus ejercicios, uno por línea'), t), tec, el('label', { className: 'field' }, _t('Qué hago con ellos'), que), el('p', { className: 'rs-n', textContent: _t('Añadir un ejemplo') }), ej, opcion('notas', _t('Explicar cada paso')), opcion('comprobar', _t('Añadir la comprobación')), el('div', { className: 'row' }, vaciar)];
      };
      const verFisica = () => {
        const G = {}; for (const t of AS.temasFisica) (G[t.g] ||= []).push(t);
        const sel = el('select', {}, ...Object.entries(G).map(([g, L]) => { const o = el('optgroup', { label: g }); o.append(...L.map((t) => new Option(t.n, t.id, false, t.id === est.tema))); return o; })), tabla = el('div', { className: 'rs-d' });
        const enun = el('textarea', { rows: 2, value: est.enun, placeholder: _t('Si quieres que salga escrito encima') }); enun.addEventListener('input', () => { est.enun = enun.value; calcular(); });
        const filas = () => {
          const t = AS.temasFisica.find((q) => q.id === est.tema), dat = (est.datos[t.id] ||= {});
          tabla.replaceChildren(...Object.entries(t.v).map(([k, v]) => {
            const m = /^(.[^_]*)_(.+)$/.exec(k), pide = est.pide[t.id] === k, letra = el('b', {}, m ? m[1] : k, ...(m ? [el('sub', { textContent: m[2] })] : []));
            const i = el('input', { type: 'text', value: pide ? '' : dat[k] || '', placeholder: pide ? _t('lo calculo yo') : v.def ? `${AS.decimal(v.def)} ${v.u}` : v.u, disabled: pide, autocomplete: 'off' }); i.setAttribute('aria-label', v.n);
            i.addEventListener('input', () => { dat[k] = i.value; calcular(); });
            const q = el('button', { type: 'button', textContent: '?', title: _t('Calcular ') + v.n }); q.setAttribute('aria-pressed', String(pide)); q.setAttribute('aria-label', _t('Calcular ') + v.n);
            q.addEventListener('click', () => { est.pide[t.id] = pide ? '' : k; filas(); calcular(); });
            return el('div', { className: 'rs-f' + (pide ? ' pide' : '') }, el('span', {}, letra, ' ' + v.n), i, q);
          }));
        };
        sel.addEventListener('change', () => { est.tema = sel.value; filas(); calcular(); });
        filas();
        const vaciar = el('button', { type: 'button', className: 'btn ghost-dark', textContent: _t('Vaciar datos') }); vaciar.addEventListener('click', () => { est.datos[est.tema] = {}; est.pide[est.tema] = ''; est.enun = enun.value = ''; filas(); calcular(); });
        return [el('label', { className: 'field' }, _t('Tema'), sel), el('p', { className: 'hint', textContent: _t('Pon los datos con su unidad (72 km/h, 30 cm, 3·10^-6 C) y marca «?» en lo que te piden. Lo que no sepas, déjalo vacío.') }), tabla, el('label', { className: 'field' }, _t('Enunciado (opcional)'), enun), opcion('notas', _t('Explicar cada paso')), el('div', { className: 'row' }, vaciar)];
      };
      const verApuntes = () => {
        const casilla = (k, n) => { const c = el('input', { type: 'checkbox', checked: est.apuntes.includes(k) }); c.addEventListener('change', () => { est.apuntes = c.checked ? [...est.apuntes, k] : est.apuntes.filter((q) => q !== k); calcular(); }); return el('label', { className: 'rs-o' }, c, ' ' + n); };
        const G = {}; for (const t of AS.temasFisica) (G[t.g] ||= []).push(casilla('f:' + t.id, t.n));
        return [el('p', { className: 'hint', textContent: _t('Teoría y fórmulas ya hechas. Después puedes cambiar lo que quieras en tu texto.') }), ...[[_t('Matemáticas'), AS.apuntesMates.map((q, i) => casilla('m:' + i, q.n))], ...Object.entries(G)].map(([g, L], i) => { const D = el('details', { className: 'rs-g', open: !i }, el('summary', { textContent: g }), ...L); if (L.some((l) => l.firstChild.checked)) D.open = true; return D; })];
      };
      const ver = () => {
        tabs.replaceChildren(...pestañas.map(([k, n]) => { const b = el('button', { type: 'button', textContent: n }); b.setAttribute('aria-pressed', String(est.tab === k)); b.addEventListener('click', () => { est.tab = k; ver(); }); return b; }));
        cuerpo.replaceChildren(...(est.tab === 'mates' ? verMates() : est.tab === 'fisica' ? verFisica() : verApuntes()));
        guardar(); clearTimeout(tP); pintar();
      };
      d.append(el('div', { className: 'dlg-cab' }, el('h3', { textContent: _t('Mates y física') }), x), tabs, el('div', { className: 'rs-g2' }, cuerpo, vista), el('div', { className: 'rs-pie' }, poner));
      document.body.append(d);
      d.ver = ver;
    };
    AS.abrirResolver = () => { if (!d) montar(); d.ver(); d.showModal(); };
  };
})();
