/* Caligrabot · expert mode panel */
'use strict';
(function () {
  const AS = window.AS, $ = (s, r = document) => r.querySelector(s);
  const el = (tag, props = {}, ...hijos) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; };
  const btn = (x, f, cl = 'xb', t = '') => { const b = el('button', { type: 'button', className: cl, textContent: x, title: t }); b.onclick = f; return b; };
  const KEY = 'caligrabot.perfiles.v1';
  const JUEGOS = [[_t('Mayúsculas'), 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZÁÉÍÓÚÜ'], [_t('Minúsculas'), 'abcdefghijklmnñopqrstuvwxyzáéíóúü'], [_t('Vocales'), 'aeiouáéíóúüAEIOUÁÉÍÓÚ'], [_t('Las que bajan'), 'gjpqy'], [_t('Las altas'), 'bdfhklt'], [_t('Con tilde'), 'áéíóúñüÁÉÍÓÚÑ'], [_t('Números'), '0123456789'], [_t('Signos'), '.,;:¿?¡!()"\'-/%+=€']];

  AS.iniciarExperto = ({ prefs, update, pintarBasico, basicos, store, msg, puede, aplicarHoja, leerHoja }) => {
    const raiz = $('#experto'), boton = $('#xBoton'), pintores = [], secciones = [];
    let montado = false;
    const x = () => prefs.op.x || {}, val = (k) => x()[k] ?? AS.XDEF[k];
    const tras = () => { contar(); update(); };
    const poner = (k, v) => {
      const o = { ...x() }, d = AS.XDEF[k];
      if (typeof v === 'object' ? JSON.stringify(v) === JSON.stringify(d) : v === d) delete o[k]; else o[k] = v;
      if (Object.keys(o).length) prefs.op.x = o; else delete prefs.op.x;
      if (prefs.xOff) { prefs.xOff = false; act.checked = true; }
      tras();
    };
    const cambiados = () => Object.keys(x()).length + (prefs.propios || []).filter((p) => p.p > 0).length;
    const contar = () => {
      const n = cambiados(), a = $('#xAviso');
      boton.textContent = _t`${raiz.hidden ? _t('Abrir') : _t('Cerrar')} modo experto`;
      a.hidden = !n;
      quitar.textContent = prefs.xOff ? _t('Encenderlos') : _t('Apagarlos');
      a.firstChild.textContent = prefs.xOff ? _t('Tus ajustes de experto están apagados. ') : _t`${n} ${n === 1 ? _t('ajuste') : _t('ajustes')} de experto en uso. `;
      for (const s of secciones) { const c = s.claves.filter((k) => k in x()).length; s.num.textContent = c ? `${c}` : ''; s.num.hidden = !c; }
    };

    /* ---------- one row: slider + exact number + back to normal ---------- */
    const deslizador = (nombre, ayuda, { min, max, paso, uni, leer, escribir, normal }) => {
      const r = el('input', { type: 'range', min, max, step: paso, ariaLabel: nombre }), n = el('input', { type: 'number', min, max, step: paso, ariaLabel: nombre + _t(', número exacto') }), v = btn('↺', () => { escribir(normal()); pinta(); }, 'xr', _t('Volver a lo normal'));
      const pinta = () => { const q = leer(); r.value = q; if (document.activeElement !== n) n.value = q; v.style.visibility = q === normal() ? 'hidden' : 'visible'; };
      const pon = (q) => { if (Number.isFinite(q)) { escribir(Math.max(min, Math.min(max, q))); pinta(); } };
      r.oninput = () => pon(+r.value);
      n.oninput = () => { if (n.value !== '') pon(parseFloat(n.value)); };
      n.onblur = pinta;
      const f = el('div', { className: 'xf' }, el('span', { className: 'xn', textContent: nombre }), el('span', { className: 'xv' }, n, el('i', { textContent: uni }), v), r);
      if (ayuda) f.append(el('small', { textContent: ayuda }));
      f.pinta = pinta; f.busca = `${nombre} ${ayuda || ''}`.toLowerCase();
      pintores.push(pinta);
      return f;
    };
    const fila = (a) => {
      const [k, nombre, d, tipo, b, paso, uni, ayuda] = a;
      if (typeof tipo === 'number') return deslizador(nombre, ayuda, { min: tipo, max: b, paso, uni: uni || '', leer: () => val(k), escribir: (v) => poner(k, AS.valorX(k, v)), normal: () => d });
      let c, pinta;
      const v = btn('↺', () => { poner(k, d); pinta(); }, 'xr', _t('Volver a lo normal')), ver = () => (v.style.visibility = val(k) === d ? 'hidden' : 'visible');
      if (tipo === 'lista') { c = el('select', { ariaLabel: nombre }, ...b.map(([o, t]) => new Option(t, o))); c.onchange = () => { poner(k, c.value); ver(); }; pinta = () => { c.value = val(k); ver(); }; }
      else if (tipo === 'si') { c = el('input', { type: 'checkbox', ariaLabel: nombre }); c.onchange = () => { poner(k, c.checked); ver(); }; pinta = () => { c.checked = val(k); ver(); }; }
      else if (tipo === 'color') { c = el('input', { type: 'color', ariaLabel: nombre }); c.oninput = () => { poner(k, c.value); c.classList.remove('sin'); ver(); }; pinta = () => { c.value = val(k) || '#808080'; c.classList.toggle('sin', !val(k)); ver(); }; }
      else { c = el('input', { type: 'text', maxLength: b, ariaLabel: nombre }); c.oninput = () => { poner(k, c.value.slice(0, b)); ver(); }; pinta = () => { if (document.activeElement !== c) c.value = val(k); ver(); }; }
      const f = el('div', { className: 'xf' + (tipo === 'texto' ? ' ancha' : '') }, el('span', { className: 'xn', textContent: nombre }), tipo === 'texto' ? v : el('span', { className: 'xv' }, c, v));
      if (tipo === 'texto') f.append(c);
      if (ayuda) f.append(el('small', { textContent: ayuda }));
      f.busca = `${nombre} ${ayuda || ''}`.toLowerCase();
      pintores.push(pinta);
      return f;
    };

    /* ---------- list with percentages: cross-outs, mistakes or doodles ---------- */
    const reparto = (clave, nombres, clase) => {
      const caja = el('div', { className: 'xp' }), avisa = el('p', { className: 'msg' });
      const mios = () => (clase ? (prefs.propios || []).filter((p) => p.clase === clase) : []);
      const cambia = (pesos, propios) => {
        if (clase === 'tach') { prefs.op.tipoTach = 'mezcla'; pintarBasico(); }
        if (propios) mios().forEach((p) => p.id in propios && (p.p = propios[p.id]));
        poner(clave, pesos);
      };
      const todo = (f) => { const q = {}, m = {}; let i = 0; for (const [k] of nombres) q[k] = f(k, i++); for (const p of mios()) m[p.id] = f('p:' + p.id, i++); cambia(q, m); pinta(); };
      const guardarPropio = (p) => { prefs.propios ||= []; const i = prefs.propios.findIndex((q) => q.id === p.id); if (i >= 0) prefs.propios[i] = p; else prefs.propios.push(p); if (clase === 'tach') { prefs.op.tipoTach = 'mezcla'; pintarBasico(); } AS.prepararPropios([p]).then(() => { pinta(); tras(); }); };
      guardarPropio.varios = (l) => l.forEach(guardarPropio);
      const nuevo = (base) => ((prefs.propios || []).length >= 30 ? msg(avisa, _t('Ya tienes 30: borra alguno para añadir más.'), 'err') : AS.editarPropio(null, clase, guardarPropio, base));
      const pinta = () => {
        const pe = val(clave), l = [...nombres.map(([k, n]) => ({ k, n, p: pe[k] })), ...mios().map((p) => ({ k: 'p:' + p.id, n: p.n, p: p.p, mio: p }))], t = l.reduce((a, q) => a + q.p, 0);
        const uno = (q, v) => { if (q.mio) { q.mio.p = v; cambia({ ...val(clave) }); } else cambia({ ...val(clave), [q.k]: v }); };
        avisa.className = 'msg'; avisa.replaceChildren();
        const off = clase === 'tach' ? !prefs.op.tach && !val('nTach') : clase === 'dib' ? !prefs.op.garab : false;
        if (off) avisa.append(clase === 'tach' ? _t('Los tachones están apagados. ') : _t('Los garabatos están apagados. '), btn(_t('Encenderlos'), () => { if (clase === 'tach') poner('nTach', 6); else { prefs.op.garab = 50; pintarBasico(); tras(); } pintar(); }));
        else if (clase === 'tach' && prefs.op.tipoTach !== 'mezcla') avisa.append(_t`Ahora solo se usa «${nombres.find((q) => q[0] === prefs.op.tipoTach)?.[1]}». Al tocar algo aquí se vuelve a la mezcla.`);
        else if (!t) avisa.append(_t('Con todos a 0 no sale ninguno.'));
        caja.replaceChildren(...l.map((q) => {
          const ch = el('input', { type: 'checkbox', checked: q.p > 0, ariaLabel: _t`Usar ${q.n}` }), n = el('input', { type: 'number', min: 0, max: 100, step: 0.5, value: q.p, ariaLabel: _t`Peso de ${q.n}` }), pc = el('b', { textContent: t ? Math.round((q.p / t) * 1000) / 10 + ' %' : '0 %' });
          ch.onchange = () => { uno(q, ch.checked ? (l.find((z) => z.p > 0)?.p || 25) : 0); pinta(); };
          n.onchange = () => { uno(q, Math.max(0, Math.min(100, parseFloat(n.value) || 0))); pinta(); };
          const f = el('div', { className: 'xt' + (q.p > 0 ? '' : ' no') }, ch);
          if (clase) { const cv = el('canvas', { width: clase === 'dib' ? 88 : 200, height: 88 }); f.append(cv); clase === 'dib' && !q.mio ? garabato(cv, q.k) : AS.vistaTachon(cv, q.k, q.mio, { ...AS.XDEF, ...x() }); }
          f.append(el('span', { className: 'xtn', textContent: q.n }), el('span', { className: 'xtp' }, n, pc));
          const h = el('span', { className: 'xth' }, btn(_t('Solo este'), () => { todo((k) => (k === q.k ? 100 : 0)); }));
          if (q.mio) h.append(btn(_t('Editar'), () => AS.editarPropio(q.mio, clase, guardarPropio)), btn(_t('Borrar'), () => { if (confirm(_t`¿Borrar «${q.n}»?`)) { prefs.propios = prefs.propios.filter((p) => p !== q.mio); pinta(); tras(); } }, 'xb mal'));
          else if (clase === 'tach') h.append(btn(_t('Modificar'), () => nuevo(q.k), 'xb', _t('Hace una copia tuya que puedes cambiar')));
          f.append(h);
          return f;
        }));
      };
      const barra = el('div', { className: 'xh' });
      if (clase) barra.append(btn(clase === 'tach' ? _t('✎ Dibujar o escanear el mío') : _t('✎ Dibujar o escanear uno'), () => nuevo(), 'xb fuerte'));
      barra.append(btn(_t('Todos por igual'), () => todo(() => 10)), btn(_t('Al azar'), () => { let k; do { k = {}; todo((q) => (k[q] = Math.random() < 0.3 ? 0 : Math.round(5 + Math.random() * 95))); } while (!Object.values(k).some((v) => v)); }), btn(_t('Lo normal'), () => { poner(clave, { ...AS.XDEF[clave] }); pinta(); }));
      pintores.push(pinta);
      return el('div', {}, avisa, barra, caja);
    };
    const garabato = (cv, k) => {
      // drawn with the page's own engine, so it looks the same
      const c = cv.getContext('2d'), i = AS.DIBUJOS.findIndex((d) => d[0] === k);
      c.fillStyle = '#fff'; c.fillRect(0, 0, 88, 88); c.strokeStyle = '#1f3f9a'; c.lineWidth = 3; c.lineCap = c.lineJoin = 'round';
      for (const s of AS.GARABATOS[i](AS.mulberry(4))) { c.beginPath(); s.forEach(([a, b], j) => (j ? c.lineTo(44 + a * 34, 44 + b * 34) : c.moveTo(44 + a * 34, 44 + b * 34))); c.stroke(); }
    };

    /* ---------- letter-by-letter rules ---------- */
    const reglas = () => {
      const caja = el('div', { className: 'xg' });
      const lista = () => val('reglas'), guarda = (l) => poner('reglas', l);
      const pinta = () => {
        caja.replaceChildren(...lista().map((r, i) => {
          const cambia = (k, v) => { const l = lista().slice(); l[i] = { ...l[i], [k]: v }; guarda(l); };
          const on = el('input', { type: 'checkbox', checked: !r.off, ariaLabel: _t('Usar esta regla') });
          on.onchange = () => { cambia('off', !on.checked); pinta(); };
          const l = el('input', { type: 'text', value: r.l, maxLength: 200, placeholder: _t('Letras: g j p q y'), className: 'xl', ariaLabel: _t('Letras de la regla') });
          l.oninput = () => cambia('l', l.value);
          const s = el('select', { ariaLabel: _t('Poner un grupo de letras') }, new Option(_t('Grupo…'), ''), ...JUEGOS.map(([n, v]) => new Option(n, v)));
          s.onchange = () => { if (s.value) { l.value = [...new Set(l.value.replace(/\s/g, '') + s.value)].join(''); cambia('l', l.value); s.value = ''; } };
          const pos = el('select', { ariaLabel: _t('Dónde') }, new Option(_t('En cualquier sitio'), ''), new Option(_t('Al empezar palabra'), 'ini'), new Option(_t('En medio de palabra'), 'med'), new Option(_t('Al acabar palabra'), 'fin'));
          pos.value = r.pos; pos.onchange = () => cambia('pos', pos.value);
          const vers = el('input', { type: 'text', value: r.vers, maxLength: 60, placeholder: 'todas', ariaLabel: _t('Versiones') });
          vers.oninput = () => cambia('vers', vers.value);
          const col = el('input', { type: 'color', value: r.color || '#808080', className: r.color ? '' : 'sin', ariaLabel: _t('Color') }), qc = btn(_t('Quitar color'), () => { cambia('color', ''); pinta(); });
          col.oninput = () => { cambia('color', col.value); col.classList.remove('sin'); };
          const n0 = pintores.length, filas = AS.REGLA.map(([k, n, d, a, b, p, u]) => { const f = deslizador(n, k === 'y' ? _t('Más: hacia arriba') : '', { min: a, max: b, paso: p, uni: u, leer: () => lista()[i]?.[k] ?? d, escribir: (v) => cambia(k, v), normal: () => d }); f.pinta(); return f; });
          pintores.length = n0; // these rows are rebuilt completely each time
          return el('div', { className: 'xk' + (r.off ? ' no' : '') }, el('div', { className: 'xk1' }, on, l, s), el('div', { className: 'xk2' }, pos, btn(_t('Duplicar'), () => { const q = lista().slice(); q.splice(i + 1, 0, { ...r }); guarda(q); pinta(); }), btn(_t('Borrar'), () => { guarda(lista().filter((_, j) => j !== i)); pinta(); }, 'xb mal')),
            el('div', { className: 'xs' }, ...filas), el('div', { className: 'xk3' }, el('label', {}, _t('Usar solo las versiones nº '), vers), el('label', {}, _t('Color '), col), ...(r.color ? [qc] : [])));
        }));
        if (!lista().length) caja.append(el('p', { className: 'hint', textContent: _t('Cada regla cambia unas letras concretas: súbelas, bájalas, gíralas, hazlas más grandes o dales más espacio. Por ejemplo, la «g» y la «j» más abajo, o la última letra de cada palabra más ancha.') }));
      };
      const nueva = (r) => { if (lista().length < 40) { guarda([...lista(), AS.nuevaRegla(r)]); pinta(); } };
      pintores.push(pinta);
      return el('div', {}, el('div', { className: 'xh' }, btn(_t('+ Nueva regla'), () => nueva({ l: '' }), 'xb fuerte'), btn(_t('Bajar g j p q y'), () => nueva({ l: 'gjpqy', y: -10 })), btn(_t('Mayúsculas grandes'), () => nueva({ l: JUEGOS[0][1], s: 125 })), btn(_t('Estirar la última letra'), () => nueva({ l: JUEGOS[1][1], pos: 'fin', sx: 130, p: 60 })), btn(_t('Alguna letra torcida'), () => nueva({ l: JUEGOS[1][1], rot: 12, p: 8 }))), caja);
    };

    /* ---------- profiles ---------- */
    const perfiles = () => {
      let l = [];
      try { l = JSON.parse(store.get(KEY)) || []; } catch {}
      if (!Array.isArray(l)) l = [];
      const sel = el('select', { ariaLabel: _t('Mis estilos guardados') }), m = el('p', { className: 'msg', role: 'status' }), file = el('input', { type: 'file', accept: '.json,application/json' });
      const pinta = () => sel.replaceChildren(new Option(l.length ? _t('Elige un estilo guardado…') : _t('Aún no has guardado ninguno'), ''), ...l.map((p, i) => new Option(p.n, i)));
      const guarda = () => { if (!puede()) return msg(m, _t('Activa «Guardar mi letra en este dispositivo» para conservarlos.'), 'err'); if (!store.set(KEY, JSON.stringify(l))) msg(m, _t('No queda espacio en este navegador.'), 'err'); };
      const actual = () => { const op = { ...prefs.op }, usados = (prefs.propios || []).filter((p) => p.p > 0); return { app: 'caligrabot-estilo', v: 1, op, hoja: leerHoja(), propios: AS.guardable(usados) }; };
      const carga = async (d) => {
        prefs.op = AS.limpiarOp(d.op); prefs.xOff = false; act.checked = true;
        // the style's own cross-outs are added to the existing ones; the others stay, but unused
        const nuevos = AS.limpiarPropios(d.propios), ids = new Set(nuevos.map((p) => p.id));
        await AS.prepararPropios(nuevos);
        prefs.propios = [...nuevos, ...(prefs.propios || []).filter((p) => !ids.has(p.id)).map((p) => { p.p = 0; return p; })].slice(0, 30);
        aplicarHoja(d.hoja || {});
        pintarBasico(); pintar(); tras();
      };
      sel.onchange = () => { const p = l[+sel.value]; if (sel.value !== '' && p) carga(p.d).then(() => msg(m, _t`Estilo «${p.n}» puesto.`, 'ok')); };
      file.onchange = async () => {
        const f = file.files[0];
        file.value = '';
        if (!f) return;
        try { const d = JSON.parse(await f.text()); if (!['caligrabot-estilo', 'autoscrito-estilo'].includes(d?.app)) throw new Error(_t('Ese archivo no es un estilo de Caligrabot.')); await carga(d); msg(m, _t('Estilo importado. Guárdalo si quieres conservarlo.'), 'ok'); } catch (err) { msg(m, err instanceof SyntaxError ? _t('Ese archivo no es un estilo de Caligrabot.') : err.message, 'err'); }
      };
      pinta();
      return el('div', { className: 'xperf' }, sel, el('div', { className: 'xh' },
        btn(_t('Guardar este estilo'), () => { const n = prompt(_t('Nombre del estilo'), sel.value !== '' ? l[+sel.value].n : _t`Mi estilo ${l.length + 1}`); if (!n?.trim()) return; const q = { n: n.trim().slice(0, 40), d: actual() }, i = l.findIndex((p) => p.n === q.n); if (i >= 0) l[i] = q; else l.push(q); pinta(); sel.value = i >= 0 ? i : l.length - 1; msg(m, _t`Guardado como «${q.n}».`, 'ok'); guarda(); }, 'xb fuerte'),
        btn(_t('Borrar'), () => { if (sel.value === '') return msg(m, _t('Elige primero cuál borrar.'), 'err'); if (confirm(_t`¿Borrar el estilo «${l[+sel.value].n}»?`)) { l.splice(+sel.value, 1); pinta(); guarda(); } }, 'xb mal'),
        btn(_t('Exportar'), () => AS.download(new Blob([JSON.stringify(actual())], { type: 'application/json' }), _t('mi-estilo.caligrabot.json'))), el('label', { className: 'xb file-btn' }, _t('Importar'), file)), m);
    };

    /* ---------- assembly ---------- */
    const pintar = () => { if (montado) pintores.forEach((f) => f()); contar(); };
    const act = el('input', { type: 'checkbox', checked: !prefs.xOff });
    act.onchange = () => { prefs.xOff = !act.checked; tras(); };
    const montar = () => {
      montado = true;
      const busca = el('input', { type: 'search', placeholder: _t('Buscar un ajuste: coma, tachón, margen…'), className: 'xq', ariaLabel: _t('Buscar un ajuste') }), nada = el('p', { className: 'hint', textContent: _t('No hay ningún ajuste con ese nombre.'), hidden: true });
      const cuerpo = el('div', { className: 'xc' });
      const seccion = (titulo, claves, ...hijos) => {
        const num = el('em', { hidden: true }), d = el('details', {}, el('summary', {}, el('span', { textContent: titulo }), num), ...hijos);
        secciones.push({ d, num, claves, titulo: titulo.toLowerCase() }); cuerpo.append(d);
        return d;
      };
      // the normal settings, with an exact number and more range
      seccion(_t('Ajustes normales, con número exacto'), [], el('div', { className: 'xs' }, ...basicos.map((b) => deslizador(b.n, b.ayuda, b))));
      for (const [titulo, clase, l] of AS.EXPERTO) {
        const filas = l.map(fila), grupo = el('div', { className: 'xs' }, ...filas), claves = l.map((a) => a[0]), hijos = [];
        const numericos = l.filter((a) => typeof a[3] === 'number');
        const dado = btn(_t('🎲 Al azar'), () => { for (const [k, , d, a, b] of numericos) { const lado = Math.random() < 0.5 ? a : b, q = clase === 'azar' ? a + Math.random() * (b - a) : Math.random() < 0.35 ? d : d + (lado - d) * Math.pow(Math.random(), 2) * 0.6; const v = AS.valorX(k, q); if (k[0] === 'n' && /^n[TRE]/.test(k)) continue; const o = { ...x() }; if (v === d) delete o[k]; else o[k] = v; prefs.op.x = o; } if (!Object.keys(x()).length) delete prefs.op.x; pintar(); tras(); });
        const vuelta = btn(_t('↺ Todo a lo normal'), () => { const o = { ...x() }; [...claves, ...extra].forEach((k) => delete o[k]); if (Object.keys(o).length) prefs.op.x = o; else delete prefs.op.x; pintar(); tras(); });
        const extra = { tachones: ['pT', 'pE'], dibujos: ['pD'], reglas: ['reglas'] }[clase] || [];
        if (clase === 'tachones') hijos.push(el('h5', { textContent: _t('Qué tachones salen y cuánto') }), reparto('pT', AS.TACHONES, 'tach'), el('h5', { textContent: _t('Cuántos y cómo') }));
        if (clase === 'dibujos') hijos.push(reparto('pD', AS.DIBUJOS, 'dib'));
        if (clase === 'reglas') hijos.push(reglas());
        if (l.length) hijos.push(grupo);
        if (clase === 'tachones') hijos.push(el('h5', { textContent: _t('Qué error comete antes de tachar') }), reparto('pE', AS.ERRORES));
        hijos.push(el('div', { className: 'xh pie' }, ...(numericos.length ? [dado] : []), vuelta));
        seccion(titulo, [...claves, ...extra], ...hijos);
      }
      busca.oninput = () => {
        const q = busca.value.trim().toLowerCase().normalize('NFD').replace(/\p{M}/gu, '');
        let hay = 0;
        for (const s of secciones) {
          const tit = s.titulo.normalize('NFD').replace(/\p{M}/gu, '').includes(q);
          let n = 0;
          s.d.querySelectorAll('.xf').forEach((f) => { const si = !q || tit || (f.busca || '').normalize('NFD').replace(/\p{M}/gu, '').includes(q); f.hidden = !si; if (si) n++; });
          s.d.hidden = !!q && !n && !tit; if (!s.d.hidden) hay++;
          s.d.open = !!q && (n > 0 || tit) && hay < 5;
        }
        nada.hidden = !!hay;
      };
      raiz.append(el('label', { className: 'xon' }, act, el('span', { textContent: _t('Usar mis ajustes de experto') })), el('p', { className: 'hint', textContent: _t('Apágalo para comparar sin perder nada. Pulsa «Otra variación» para ver más ejemplos con los mismos ajustes.') }), perfiles(), busca, nada, cuerpo,
        el('div', { className: 'xh pie' }, btn(_t('↺ Quitar todos los ajustes de experto'), () => { if (!confirm(_t('¿Volver a lo normal? Tus tachones y garabatos dibujados se conservan, pero dejan de usarse.'))) return; delete prefs.op.x; (prefs.propios || []).forEach((p) => (p.p = 0)); pintar(); tras(); }, 'xb mal'), btn(_t('Ver la hoja ↓'), () => $('.preview-col').scrollIntoView({ block: 'start' }), 'xb verhoja')));
      pintores.forEach((f) => f());
    };
    boton.onclick = () => { raiz.hidden = !raiz.hidden; if (!montado) montar(); contar(); if (!raiz.hidden) pintar(); boton.setAttribute('aria-expanded', String(!raiz.hidden)); };
    const quitar = btn(_t('Apagarlos'), () => { prefs.xOff = !prefs.xOff; act.checked = !prefs.xOff; tras(); });
    $('#xAviso').append(el('span'), quitar);
    AS.repintarExperto = pintar;
    AS.olvidarPerfiles = () => store.del(KEY);
    contar();
  };
})();
