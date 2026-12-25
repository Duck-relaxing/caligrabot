/* Caligrabot · window for diagrams (from text) and drawings (from an SVG file) */
'use strict';
(function () {
  const AS = window.AS, KEY = 'caligrabot.esquemas.v1', KEY_D = 'caligrabot.dibujos.v1';
  const el = (t, p = {}, ...h) => { const e = Object.assign(document.createElement(t), p); e.append(...h); return e; };
  const EN = AS.idioma === 'en', COD = EN ? { mapa: 'mindmap', llaves: 'braces', arbol: 'tree', flujo: 'flow', linea: 'timeline', ciclo: 'cycle', dib: 'drawing' } : { mapa: 'mapa', llaves: 'llaves', arbol: 'árbol', flujo: 'flujo', linea: 'línea de tiempo', ciclo: 'ciclo', dib: 'dibujo' };
  const PESTAÑAS = [['mapa', _t('Mapa mental')], ['llaves', _t('Llaves')], ['arbol', _t('Árbol')], ['flujo', _t('Diagrama de flujo')], ['linea', _t('Línea de tiempo')], ['ciclo', _t('Ciclo')], ['dib', _t('Dibujo (SVG)')]];
  const SANGRA = _t('La primera línea es la idea principal. Pon espacios delante de lo que cuelga de la línea de arriba: cuantos más espacios, más adentro.');
  const AYUDA = {
    mapa: SANGRA, llaves: SANGRA, arbol: SANGRA,
    flujo: _t('Una flecha es «->». Con texto: «-(sí)->». Lo que termina en «?» sale como pregunta, en rombo. Para volver a un paso, escribe lo mismo otra vez.'),
    linea: _t('Una línea por fecha: la fecha, dos puntos y lo que pasó.'),
    ciclo: _t('Un paso por línea. El último vuelve solo al primero.')
  };
  const EJ = {
    mapa: _t('La célula\n  Núcleo\n    Guarda el ADN\n    Dirige la célula\n  Citoplasma\n    Mitocondrias: energía\n    Ribosomas: proteínas\n  Membrana\n    Protege\n    Deja pasar sustancias\n  Tipos\n    Animal\n    Vegetal'),
    llaves: _t('Palabras\n  Variables\n    Sustantivo\n    Adjetivo\n    Verbo\n    Pronombre\n  Invariables\n    Adverbio\n    Preposición\n    Conjunción'),
    arbol: _t('Seres vivos\n  Animales\n    Vertebrados\n    Invertebrados\n  Plantas\n    Con flores\n    Sin flores\n  Hongos'),
    flujo: _t('Inicio -> Leer el problema -> ¿Lo entiendo?\n¿Lo entiendo? -(no)-> Leer el problema\n¿Lo entiendo? -(sí)-> Apuntar los datos -> Resolver -> Fin'),
    linea: _t('1492: Colón llega a América\n1789: Revolución francesa\n1914-1918: Primera Guerra Mundial\n1939-1945: Segunda Guerra Mundial\n1969: El ser humano llega a la Luna'),
    ciclo: _t('Evaporación\nCondensación\nPrecipitación\nFiltración')
  };

  AS.iniciarEsquemas = ({ settings, font, store, puede, meter, alCambiar }) => {
    let est = { tab: 'mapa', textos: {}, dib: '', tam: 70 };
    try { const g = JSON.parse(store.get(KEY)); if (g && typeof g === 'object') est = { ...est, ...g, textos: g.textos && typeof g.textos === 'object' ? g.textos : {}, tam: Math.max(10, Math.min(100, +g.tam || 70)) }; } catch {}
    if (!PESTAÑAS.some(([k]) => k === est.tab)) est.tab = 'mapa';
    try { AS.dibujos = AS.limpiarDibujos(JSON.parse(store.get(KEY_D) || '[]')); } catch { AS.dibujos = []; }
    let d = null, codigo = '', tP;
    const guardar = () => { if (puede()) store.set(KEY, JSON.stringify(est)); };
    const guardarDibujos = () => !puede() || store.set(KEY_D, JSON.stringify(AS.dibujos));
    AS.guardarDibujos = guardarDibujos;
    AS.olvidarEsquemas = () => { store.del(KEY); store.del(KEY_D); };

    const montar = () => {
      d = el('dialog', { className: 'dlg rs' });
      d.setAttribute('aria-label', _t('Esquemas y dibujos'));
      const x = el('button', { type: 'button', className: 'dlg-x', textContent: '✕', ariaLabel: _t('Cerrar') });
      x.addEventListener('click', () => d.close());
      const tabs = el('div', { className: 'rs-tabs' }), cuerpo = el('div', { className: 'rs-c' }), vista = el('div', { className: 'rs-v' }), avisos = el('div', { className: 'rs-a' }), hoja = el('div', { className: 'rs-h' });
      avisos.setAttribute('role', 'status');
      const poner = el('button', { type: 'button', className: 'btn', textContent: _t('Añadir a mi hoja') });
      poner.addEventListener('click', () => { if (!codigo) return; d.close(); meter(codigo); });
      vista.append(avisos, hoja);
      const aviso = (t, mal) => avisos.replaceChildren(...(t ? [el('p', { className: 'msg' + (mal ? ' err' : ''), textContent: t })] : []));

      const calcular = () => { guardar(); clearTimeout(tP); tP = setTimeout(pintar, 220); };
      const pintar = () => {
        const t = String(est.textos[est.tab] || '').replace(/\s+$/, '');
        if (est.tab === 'dib') { const q = AS.buscarDibujo(est.dib); codigo = q ? `:::${COD.dib} ${q.n} ${est.tam}%` : ''; }
        // a line with just ::: would close the block early
        else codigo = t.trim() ? `:::${COD[est.tab]}\n${t.split('\n').filter((l) => !/^\s*(:::|```)/.test(l)).join('\n')}\n:::` : '';
        poner.disabled = !codigo;
        if (!codigo) { hoja.replaceChildren(el('p', { className: 'hint', textContent: est.tab === 'dib' ? _t('Elige un archivo SVG para verlo dibujado.') : _t('Escribe algo o toca «Poner un ejemplo».') })); return; }
        const s = settings(), set = { ...s, op: { ...s.op, acabado: 'limpio', garab: 0, manchas: 0, borron: 0 } }, pags = AS.layout(codigo, set, font);
        hoja.replaceChildren(...pags.slice(0, 5).map((p, i) => {
          const c = AS.renderPage(p, set), y = p.items.reduce((a, q) => Math.max(a, q.y ?? 0, ...(q.pts ? q.pts.map((z) => z[1]) : [])), 0), f = c.width / AS.PAGE.W, h = Math.min(c.height, Math.round((y + 60) * f));
          // only the written part of the sheet, so it is seen larger
          const o = AS.canvas(c.width, Math.max(h, Math.round(c.width * 0.3))); o.getContext('2d').drawImage(c, 0, 0);
          o.setAttribute('role', 'img'); o.setAttribute('aria-label', _t`Vista previa, página ${i + 1}`);
          return o;
        }));
        if (est.tab !== 'dib') aviso(pags.letraMenor < 12 ? _t`Es muy grande para una hoja: la letra sale de ${AS.decimal(((pags.letraMenor * 210) / AS.PAGE.W).toFixed(1).replace('.', ','))} mm. Mejor divídelo en varios.` : '');
        if (pags.length > 5) hoja.append(el('p', { className: 'hint', textContent: _t`Y ${pags.length - 5} páginas más.` }));
      };

      const boton = (t, f, c = '') => { const b = el('button', { type: 'button', textContent: t, className: c }); b.addEventListener('mousedown', (e) => e.preventDefault()); b.addEventListener('click', f); return b; };
      const verTexto = (k) => {
        const t = el('textarea', { rows: 13, value: est.textos[k] || '', spellcheck: false, placeholder: EJ[k] });
        t.setAttribute('autocapitalize', 'sentences');
        const cambia = () => { est.textos[k] = t.value; calcular(); };
        t.addEventListener('input', cambia);
        const mete = (x) => { t.focus(); t.setRangeText(x, t.selectionStart, t.selectionEnd, 'end'); cambia(); };
        const arbol = ['mapa', 'llaves', 'arbol'].includes(k);
        // a new line starts as far in as the one above
        if (arbol) t.addEventListener('keydown', (e) => { if (e.key !== 'Enter' || e.isComposing || e.shiftKey || e.ctrlKey) return; const v = t.value, i = v.lastIndexOf('\n', t.selectionStart - 1) + 1, m = /^[ \t]*/.exec(v.slice(i, t.selectionStart))[0]; if (m) { e.preventDefault(); mete('\n' + m); } });
        const mueve = (dentro) => {
          const v = t.value, a = t.selectionStart, b = t.selectionEnd, i = v.lastIndexOf('\n', a - 1) + 1, f = v.indexOf('\n', b) < 0 ? v.length : v.indexOf('\n', b), L = v.slice(i, f).split('\n'), N = L.map((l) => (dentro ? '  ' + l : l.replace(/^(\t| {1,2})/, '')));
          t.focus(); t.setRangeText(N.join('\n'), i, f, 'end'); t.setSelectionRange(Math.max(i, a + N[0].length - L[0].length), Math.max(i, b + N.join('').length - L.join('').length)); cambia();
        };
        const teclas = arbol ? [boton(_t('→ Más adentro'), () => mueve(true)), boton(_t('← Más afuera'), () => mueve(false))] : k === 'flujo' ? [boton('->', () => mete(' -> ')), boton(_t('-(sí)->'), () => mete(_t(' -(sí)-> '))), boton(_t('-(no)->'), () => mete(' -(no)-> '))] : [];
        const ej = boton(_t('Poner un ejemplo'), () => { if (t.value.trim() && t.value !== EJ[k] && !confirm(_t('¿Cambiar lo que has escrito por el ejemplo?'))) return; t.value = EJ[k]; cambia(); }), va = boton(_t('Vaciar'), () => { t.value = ''; cambia(); t.focus(); });
        return [el('p', { className: 'hint', textContent: AYUDA[k] }), el('label', { className: 'field' }, _t('Tu esquema'), t), el('div', { className: 'rs-t' }, ...teclas, ej, va), el('p', { className: 'hint', textContent: k === 'flujo' ? _t('También entiende el código de Mermaid (graph, flowchart). Colores, subrayado y fórmulas funcionan igual que en tu texto.') : k === 'mapa' ? _t('También entiende el código de Mermaid (mindmap). Colores, subrayado y fórmulas funcionan igual que en tu texto.') : _t('Colores, subrayado y fórmulas funcionan igual que en tu texto.') })];
      };

      const entra = (texto, nombre) => {
        try {
          const r = AS.leerSVG(texto);
          if (AS.dibujos.length >= AS.MAX_DIBUJOS) throw new Error(_t`Ya tienes ${AS.MAX_DIBUJOS} dibujos: borra alguno para añadir más.`);
          const base = AS.nombreDibujo(nombre);
          let n = base;
          for (let i = 2; AS.buscarDibujo(n); i++) n = `${base} ${i}`;
          AS.dibujos.push({ n, w: r.w, h: r.h, col: false, txt: true, tr: r.tr, tx: r.tx });
          est.dib = n;
          const ok = guardarDibujos(); guardar();
          return [[...r.avisos, ...(ok ? [] : [_t('No cabe en la memoria del navegador: podrás usarlo ahora, pero no se guardará al cerrar.')])].join(' '), false];
        } catch (e) { return [e.message || _t('No se pudo abrir.'), true]; }
      };
      const abre = async (fs) => {
        const M = [];
        for (const f of [...fs].slice(0, 10)) {
          let r;
          if (f.size > 12e6) r = [_t('Ese SVG es demasiado grande.'), true];
          else if (!/\.svg$/i.test(f.name) && f.type !== 'image/svg+xml') r = [_t('Tiene que ser un archivo .svg. Una foto (JPG o PNG) no vale.'), true];
          else r = entra(await f.text(), f.name);
          if (r[0]) M.push([`${f.name}: ${r[0]}`, r[1]]);
        }
        alCambiar(); ver();
        if (M.length) avisos.replaceChildren(...M.map(([t, mal]) => el('p', { className: 'msg' + (mal ? ' err' : ''), textContent: t })));
      };
      d.addEventListener('dragover', (e) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault(); });
      d.addEventListener('drop', (e) => { if (!e.dataTransfer?.files.length) return; e.preventDefault(); est.tab = 'dib'; abre(e.dataTransfer.files); });

      const verDibujo = () => {
        const f = el('input', { type: 'file', accept: '.svg,image/svg+xml', multiple: true });
        f.addEventListener('change', () => { const q = [...f.files]; f.value = ''; if (q.length) abre(q); });
        const pega = el('textarea', { rows: 4, spellcheck: false, placeholder: '<svg …>' }), usar = el('button', { type: 'button', className: 'btn ghost-dark', textContent: _t('Usar este código') });
        usar.addEventListener('click', () => { if (!pega.value.trim()) return; const [t, mal] = entra(pega.value, _t('dibujo')); if (!mal) { alCambiar(); ver(); } aviso(t, mal); });
        const act = AS.buscarDibujo(est.dib), S = [];
        if (AS.dibujos.length) S.push(el('p', { className: 'rs-n', textContent: _t('Tus dibujos') }), el('div', { className: 'rs-t' }, ...AS.dibujos.map((q) => { const b = el('button', { type: 'button', textContent: q.n }); b.setAttribute('aria-pressed', String(q === act)); b.addEventListener('click', () => { est.dib = q.n; ver(); }); return b; })));
        if (act) {
          const o = el('output', { textContent: est.tam + ' %' }), r = el('input', { type: 'range', min: 10, max: 100, step: 5, value: est.tam });
          r.addEventListener('input', () => { est.tam = +r.value; o.textContent = est.tam + ' %'; calcular(); });
          const casilla = (k, n) => { const c = el('input', { type: 'checkbox', checked: act[k] }); c.addEventListener('change', () => { act[k] = c.checked; guardarDibujos(); alCambiar(); calcular(); }); return el('label', { className: 'rs-o' }, c, ' ' + n); };
          const borra = el('button', { type: 'button', className: 'btn ghost-dark danger', textContent: _t('Borrar este dibujo') });
          borra.addEventListener('click', () => { if (!confirm(_t`¿Borrar «${act.n}»? No se puede deshacer.`)) return; AS.dibujos.splice(AS.dibujos.indexOf(act), 1); est.dib = AS.dibujos[0]?.n || ''; guardarDibujos(); alCambiar(); ver(); });
          S.push(el('label', { className: 'field' }, el('span', {}, _t('Tamaño en la hoja '), o), r), casilla('col', _t('Con sus colores (si no, todo con tu boli)')), ...(act.tx.length ? [casilla('txt', _t('Escribir sus textos con mi letra'))] : []), borra);
        }
        return [el('p', { className: 'hint', textContent: _t('Solo se dibujan las líneas y los contornos, como haría un boli: los rellenos y las fotos no salen.') }), el('label', { className: 'btn ghost-dark file-btn' }, _t('Elegir un archivo SVG'), f), ...S, el('details', { className: 'rs-g' }, el('summary', { textContent: _t('O pegar el código') }), pega, usar)];
      };

      const ver = () => {
        tabs.replaceChildren(...PESTAÑAS.map(([k, n]) => { const b = el('button', { type: 'button', textContent: n }); b.setAttribute('aria-pressed', String(est.tab === k)); b.addEventListener('click', () => { est.tab = k; ver(); }); return b; }));
        if (est.tab === 'dib' && !AS.buscarDibujo(est.dib)) est.dib = AS.dibujos[0]?.n || '';
        aviso(''); cuerpo.replaceChildren(...(est.tab === 'dib' ? verDibujo() : verTexto(est.tab)));
        guardar(); clearTimeout(tP); pintar();
      };
      d.append(el('div', { className: 'dlg-cab' }, el('h3', { textContent: _t('Esquemas y dibujos') }), x), tabs, el('div', { className: 'rs-g2' }, cuerpo, vista), el('div', { className: 'rs-pie' }, poner));
      document.body.append(d);
      d.ver = ver;
    };
    AS.abrirEsquemas = () => { if (!d) montar(); d.ver(); d.showModal(); };
  };
})();
