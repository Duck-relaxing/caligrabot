/* Caligrabot · letter editor and review of doubtful versions */
'use strict';
(function () {
  const AS = window.AS, $ = (s, r = document) => r.querySelector(s);
  const el = (tag, props = {}, ...hijos) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; };
  let app = null;

  /* ---------- undo ---------- */
  const pila = [];
  const foto = () => { const f = {}; for (const c in app.font.glyphs) f[c] = app.font.glyphs[c].slice(); return f; };
  const recordar = () => { pila.push(foto()); if (pila.length > 30) pila.shift(); pintarDeshacer(); };
  const pintarDeshacer = () => { $('#undoFont').disabled = !pila.length; };
  const deshacer = () => {
    const f = pila.pop();
    if (!f) return;
    for (const c in app.font.glyphs) delete app.font.glyphs[c];
    Object.assign(app.font.glyphs, f);
    pintarDeshacer(); app.changed();
  };
  const quitar = (g) => { const l = app.font.glyphs[g.ch], i = l ? l.indexOf(g) : -1; if (i >= 0) { l.splice(i, 1); if (!l.length) delete app.font.glyphs[g.ch]; } };
  const mover = (g, ch) => { quitar(g); g.ch = ch; g.revisada = true; (app.font.glyphs[ch] ||= []).push(g); };
  AS.fuente = { recordar, quitar };

  /* letter drawn on its line */
  const dibujar = (cv, g, em) => {
    const x = cv.getContext('2d'), W = cv.width, H = cv.height, base = H * 0.68, m = AS.medir(g), ox = W / 2 - ((m.izq + m.der) / 2) * em;
    x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    x.lineWidth = 1;
    for (const [y, c, d] of [[0, '#7fa8dc', []], [-0.5, '#c4d6ee', [4, 4]], [-1, '#e3e9f2', [2, 5]]]) { x.strokeStyle = c; x.setLineDash(d); x.beginPath(); x.moveTo(0, base + y * em + 0.5); x.lineTo(W, base + y * em + 0.5); x.stroke(); }
    x.setLineDash([]); x.imageSmoothingQuality = 'high';
    x.drawImage(g.img, ox + g.ox * em, base + g.oy * em, (g.img.width / g.ppe) * em, (g.img.height / g.ppe) * em);
    return { ox, base };
  };

  const ventana = (titulo, clase) => {
    const d = el('dialog', { className: 'dlg ' + clase }), cab = el('div', { className: 'dlg-cab' }, el('h3', { textContent: titulo })), x = el('button', { type: 'button', className: 'dlg-x', textContent: '✕', ariaLabel: _t('Cerrar') });
    x.onclick = () => d.close();
    cab.append(x); d.append(cab);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
    document.body.append(d);
    d.showModal();
    return d;
  };

  /* ---------- editor for one version ---------- */
  AS.editarLetra = (g, alGuardar) => {
    const d = ventana(_t`Editar «${g.ch}»`, 'ed'), S = 360, cv = el('canvas', { width: S, height: S, className: 'ed-cv' });
    // working copy: the original isn't touched until saving
    const img = AS.canvas(g.img.width, g.img.height);
    AS.ctx(img).drawImage(g.img, 0, 0);
    const t = { ...g, img, _m: null, _pf: null, _h: null, _url: null, strokes: null }, pasos = [];
    let esc = 1, dy = 0, modo = 'mover', goma = 14, geo = null, em = S * 0.5;
    const m0 = AS.medir(g);
    em = Math.min(S * 0.55, (S * 0.8) / Math.max(m0.ancho, 0.3), (S * 0.62) / Math.max(m0.sube, 0.4), (S * 0.29) / Math.max(m0.baja, 0.1));
    const vista = () => ({ ...t, ppe: g.ppe / esc, ox: g.ox * esc, oy: g.oy * esc + dy, _m: null });
    const pintar = () => {
      const v = vista();
      // the horizontal position is fixed with the original letter so it doesn't jump around when erasing
      v._m = { izq: m0.izq * esc, der: m0.der * esc };
      geo = dibujar(cv, v, em);
      geo.v = v;
      desh.disabled = !pasos.length;
    };
    const guardarPaso = () => { const c = AS.canvas(img.width, img.height); c.getContext('2d').drawImage(img, 0, 0); pasos.push({ c, esc, dy }); if (pasos.length > 40) pasos.shift(); };
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) * S) / r.width, ((e.clientY - r.top) * S) / r.height]; };
    let ult = null;
    const borrar = (a, b) => {
      // from the screen to the pixels of the letter image
      const v = geo.v, k = v.ppe / em, f = ([X, Y]) => [(X - geo.ox - v.ox * em) * k, (Y - geo.base - v.oy * em) * k], x = AS.ctx(img), p = f(a), q = f(b);
      x.save(); x.globalCompositeOperation = 'destination-out'; x.lineCap = 'round'; x.lineWidth = goma * k * 1.6;
      x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(q[0] + 0.01, q[1]); x.stroke(); x.restore();
    };
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); guardarPaso(); ult = pos(e); if (modo === 'goma') borrar(ult, ult); pintar(); });
    cv.addEventListener('pointermove', (e) => { if (!ult) return; const p = pos(e); if (modo === 'goma') borrar(ult, p); else dy += (p[1] - ult[1]) / em; ult = p; pintar(); });
    const fin = () => (ult = null);
    cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);

    const herr = el('div', { className: 'ed-h' });
    const bM = el('button', { type: 'button', className: 'btn ghost-dark', textContent: _t('↕ Subir o bajar') }), bG = el('button', { type: 'button', className: 'btn ghost-dark', textContent: _t('Goma') }), desh = el('button', { type: 'button', className: 'btn ghost-dark', textContent: _t('↶ Deshacer') });
    const poner = (m) => { modo = m; bM.setAttribute('aria-pressed', m === 'mover'); bG.setAttribute('aria-pressed', m === 'goma'); cv.style.cursor = m === 'goma' ? 'crosshair' : 'ns-resize'; tG.hidden = m !== 'goma'; };
    bM.onclick = () => poner('mover'); bG.onclick = () => poner('goma');
    desh.onclick = () => { const p = pasos.pop(); if (!p) return; const x = AS.ctx(img); x.clearRect(0, 0, img.width, img.height); x.drawImage(p.c, 0, 0); esc = p.esc; dy = p.dy; tam.value = Math.round(esc * 100); pintar(); };
    herr.append(bM, bG, desh);
    const rG = el('input', { type: 'range', min: 4, max: 50, value: goma }), tG = el('label', { className: 'ed-l' }, _t('Tamaño de la goma '), rG);
    rG.oninput = () => (goma = +rG.value);
    const tam = el('input', { type: 'range', min: 50, max: 180, value: 100 }), tL = el('label', { className: 'ed-l' }, _t('Tamaño de la letra '), tam);
    tam.addEventListener('pointerdown', guardarPaso);
    tam.oninput = () => { esc = tam.value / 100; pintar(); };
    const inp = el('input', { type: 'text', maxLength: 2, value: g.ch, className: 'ed-ch', ariaLabel: _t('Qué letra es') }), iL = el('label', { className: 'ed-l fila' }, _t('Es la letra '), inp);
    const ok = el('button', { type: 'button', className: 'btn', textContent: _t('Guardar') }), del = el('button', { type: 'button', className: 'btn ghost-dark danger', textContent: _t('Quitar esta versión') });
    ok.onclick = () => {
      const ch = [...inp.value.normalize('NFC').trim()][0] || g.ch, v = vista();
      recordar();
      const l = app.font.glyphs[g.ch], i = l ? l.indexOf(g) : -1, n = { id: AS.nextId(), ch, src: g.src, img, ppe: v.ppe, ox: v.ox, oy: v.oy, adv: g.adv * esc, strokes: null, revisada: true };
      // if something was erased at the sides, the width is worked out again
      const m = AS.medir(n);
      if (!m.area) { quitar(g); } else { n.ox -= m.izq; n._m = null; n.adv = m.ancho + 0.1; if (ch === g.ch && i >= 0) l[i] = n; else { quitar(g); (app.font.glyphs[ch] ||= []).push(n); } }
      app.changed(); d.close(); alGuardar?.();
    };
    del.onclick = () => { recordar(); quitar(g); app.changed(); d.close(); alGuardar?.(); };
    d.append(el('div', { className: 'ed-c' }, cv, el('div', { className: 'ed-p' }, herr, tG, tL, iL, el('p', { className: 'hint', textContent: _t('Arrastra sobre la letra para subirla o bajarla respecto al renglón, o usa la goma para limpiar manchas y restos.') }), el('div', { className: 'row' }, ok, del))));
    poner('mover'); pintar();
  };

  /* ---------- review ---------- */
  let dudas = [];
  const pendientes = () => dudas.filter((q) => !q.g.revisada && (app.font.glyphs[q.ch] || []).includes(q.g));
  /* recalculated when idle: it takes about a second */
  let tR;
  AS.repasar = () => {
    clearTimeout(tR);
    tR = setTimeout(() => {
      dudas = AS.revisar(app.font);
      const antes = app.font._dudosas ? [...app.font._dudosas].map((g) => g.id).join() : '';
      app.font._dudosas = new Set(dudas.filter((q) => q.nota >= 1.4).map((q) => q.g));
      const n = pendientes().length, b = $('#revFont');
      b.hidden = !n;
      b.textContent = _t`Revisar ${n} ${n === 1 ? _t('versión dudosa') : _t('versiones dudosas')}`;
      if ([...app.font._dudosas].map((g) => g.id).join() !== antes) app.redibujar();
    }, 700);
  };
  const revisar = () => {
    const d = ventana(_t('Versiones que no encajan'), 'rv'), cont = el('div', { className: 'rv-g' }), info = el('p', { className: 'hint' });
    const pintar = () => {
      const l = pendientes();
      info.textContent = l.length ? _t('He comparado todas tus letras entre sí. Mientras decides, las más dudosas no se usan al escribir.') : _t('No queda ninguna por revisar.');
      todo.hidden = !l.length;
      cont.replaceChildren(...l.map((q) => {
        const cv = el('canvas', { width: 220, height: 200 });
        dibujar(cv, q.g, Math.min(100, 190 / Math.max(0.4, AS.medir(q.g).ancho), 125 / Math.max(0.5, AS.medir(q.g).sube)));
        const acc = (texto, f, cl = '') => { const b = el('button', { type: 'button', className: cl, textContent: texto }); b.onclick = f; return b; };
        const caja = el('div', { className: 'rv-b' }, acc(_t('Quitar'), () => { recordar(); quitar(q.g); app.changed(); pintar(); }, 'mal'), acc(_t('Está bien'), () => { q.g.revisada = true; app.changed(); pintar(); }, 'bien'));
        if (q.otra) caja.append(acc(_t`Es «${q.otra}»`, () => { recordar(); mover(q.g, q.otra); app.changed(); pintar(); }));
        caja.append(acc(_t('Editar'), () => AS.editarLetra(q.g, pintar)));
        return el('div', { className: 'rv-t' }, cv, el('p', {}, el('b', { textContent: _t`«${q.ch}»` }), ' ' + q.motivo), caja);
      }));
    };
    const todo = el('div', { className: 'row' }), bT = el('button', { type: 'button', className: 'btn ghost-dark', textContent: _t('Quitar todas') }), bN = el('button', { type: 'button', className: 'btn ghost-dark', textContent: _t('Todas están bien') });
    bT.onclick = () => { recordar(); for (const q of pendientes()) if (app.font.glyphs[q.ch].length > 1 || q.otra) quitar(q.g); else q.g.revisada = true; app.changed(); pintar(); };
    bN.onclick = () => { for (const q of pendientes()) q.g.revisada = true; app.changed(); pintar(); };
    todo.append(bT, bN);
    d.append(info, todo, cont);
    pintar();
  };

  AS.iniciarEditor = (a) => {
    app = a;
    $('#undoFont').addEventListener('click', deshacer);
    $('#revFont').addEventListener('click', revisar);
    pintarDeshacer();
  };
})();
