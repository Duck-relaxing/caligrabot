/* Caligrabot · interface */
'use strict';
{
  const AS = window.AS;
  const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
  const KEY = 'caligrabot.letra.v1', KEY_R = 'caligrabot.recordar', KEY_P = 'caligrabot.prefs.v1';
  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); return true; } catch { return false; } },
    del: (k) => { try { localStorage.removeItem(k); } catch {} }
  };
  const msg = (el, text, kind = '') => { el.textContent = text; el.className = 'msg ' + kind; };
  const tick = () => new Promise((r) => setTimeout(r, 30));

  /* ================= the user's handwriting ================= */
  const font = (AS.font = { glyphs: {} });
  const addGlyph = (g) => {
    const L = (font.glyphs[g.ch] ||= []);
    L.push(g);
    if (L.length > 12) L.shift();
  };
  const allGlyphs = () => Object.values(font.glyphs).flat();
  const r3 = (n) => Math.round(n * 1000) / 1000;
  const serialize = () => ({
    app: 'caligrabot', v: 1,
    glyphs: allGlyphs().map((g) => ({
      ch: g.ch, src: g.src, ppe: r3(g.ppe), ox: r3(g.ox), oy: r3(g.oy), adv: r3(g.adv),
      img: g.img.toDataURL('image/png'), rv: g.revisada ? 1 : undefined,
      strokes: g.src === 'dibujo' ? g.strokes.map((s) => s.map(([x, y]) => [r3(x), r3(y)])) : undefined
    }))
  });
  const deserialize = async (data) => {
    if (!data || !['caligrabot', 'autoscrito'].includes(data.app) || !Array.isArray(data.glyphs)) throw new Error(_t('El archivo no es una letra de Caligrabot.'));
    let n = 0;
    for (const o of data.glyphs) {
      if (typeof o.ch !== 'string' || typeof o.img !== 'string' || !o.img.startsWith('data:image/')) continue;
      const im = new Image();
      im.src = o.img;
      try { await im.decode(); } catch { continue; }
      const c = AS.canvas(im.naturalWidth, im.naturalHeight);
      c.getContext('2d').drawImage(im, 0, 0);
      addGlyph({ id: AS.nextId(), ch: o.ch, src: o.src || 'importada', img: c, ppe: +o.ppe, ox: +o.ox, oy: +o.oy, adv: +o.adv, strokes: Array.isArray(o.strokes) ? o.strokes : null, revisada: !!o.rv });
      n++;
    }
    return n;
  };
  let saveT;
  const persist = () => {
    clearTimeout(saveT);
    saveT = setTimeout(() => {
      if (!$('#remember').checked) return;
      if (!store.set(KEY, JSON.stringify(serialize()))) msg($('#fontStat'), _t('No queda espacio en este navegador: exporta tu letra para no perderla.'), 'err');
    }, 400);
  };
  const changed = () => { renderFontGrid(); renderQueue(); persist(); dirty = true; AS.repasar(); };

  /* ================= tabs ================= */
  let step = 1;
  const showStep = (n) => {
    step = n;
    $$('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(+b.dataset.step === n)));
    [1, 2, 3].forEach((i) => ($('#step' + i).hidden = i !== n));
    if (n > 1) refresh(true);
  };
  $$('.tabs button').forEach((b) => b.addEventListener('click', () => showStep(+b.dataset.step)));
  $$('[data-go]').forEach((b) => b.addEventListener('click', () => { showStep(+b.dataset.go); $('#app').scrollIntoView(); }));
  $$('.methods button').forEach((b) =>
    b.addEventListener('click', () => {
      $$('.methods button').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      $$('.m').forEach((m) => (m.hidden = m.id !== 'm-' + b.dataset.m));
      if (b.dataset.m === 'draw') sizePad();
    })
  );
  $$('.drop').forEach((d) => {
    d.addEventListener('dragenter', () => d.classList.add('over'));
    ['dragleave', 'drop'].forEach((e) => d.addEventListener(e, () => d.classList.remove('over')));
  });

  /* ================= "Your handwriting" grid ================= */
  let selChar = null;
  const urlOf = (g) => (g._url ||= g.img.toDataURL());
  const sortChars = (a, b) => {
    const ia = AS.ORDER.indexOf(a), ib = AS.ORDER.indexOf(b);
    return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
  };
  function renderFontGrid() {
    const chars = Object.keys(font.glyphs).filter((c) => font.glyphs[c].length).sort(sortChars);
    const n = allGlyphs().length;
    $('#fontStat').className = 'stat';
    $('#fontStat').textContent = chars.length
      ? _t`${chars.length} caracteres · ${n} variantes. Los signos que falten se hacen con tu propio trazo.`
      : _t('Aún no has capturado ninguna letra. Empieza dibujando, con la plantilla o escaneando apuntes.');
    const grid = $('#fontGrid');
    grid.innerHTML = '';
    for (const c of chars) {
      const b = document.createElement('button');
      b.type = 'button';
      b.title = _t`«${c}» · ${font.glyphs[c].length} variante(s)`;
      b.className = c === selChar ? 'sel' : '';
      const im = document.createElement('img');
      im.src = urlOf(font.glyphs[c][0]);
      im.alt = c;
      const s = document.createElement('small');
      s.textContent = font.glyphs[c].length > 1 ? '×' + font.glyphs[c].length : '';
      b.append(im, s);
      b.addEventListener('click', () => { selChar = selChar === c ? null : c; renderFontGrid(); });
      grid.append(b);
    }
    const vr = $('#variantRow');
    const list = selChar && font.glyphs[selChar];
    vr.hidden = !(list && list.length);
    vr.innerHTML = '';
    if (vr.hidden) return;
    const p = document.createElement('p');
    p.textContent = _t`Versiones de «${selChar}». Toca una para editarla.`;
    vr.append(p);
    list.forEach((g) => {
      const f = document.createElement('figure');
      const im = document.createElement('img');
      im.src = urlOf(g);
      im.alt = selChar;
      im.title = _t('Editar');
      im.addEventListener('click', () => AS.editarLetra(g));
      if (font._dudosas?.has(g)) f.className = 'dudosa';
      const x = document.createElement('button');
      x.type = 'button';
      x.textContent = '✕';
      x.setAttribute('aria-label', _t('Borrar variante'));
      x.addEventListener('click', () => {
        AS.fuente.recordar();
        list.splice(list.indexOf(g), 1);
        if (!list.length) { delete font.glyphs[selChar]; selChar = null; }
        changed();
      });
      f.append(im, x);
      vr.append(f);
    });
  }

  $('#remember').addEventListener('change', (e) => {
    store.set(KEY_R, e.target.checked ? '1' : '0');
    if (e.target.checked) { persist(); savePrefs(); AS.guardarDocs(); AS.guardarDibujos(); }
    else { store.del(KEY); store.del(KEY_P); AS.olvidarDocs(); AS.olvidarEsquemas(); AS.olvidarPerfiles(); }
  });
  $('#exportFont').addEventListener('click', () => {
    if (!allGlyphs().length) return msg($('#fontStat'), _t('Todavía no hay letras que exportar.'), 'err');
    AS.download(new Blob([JSON.stringify(serialize())], { type: 'application/json' }), _t('mi-letra.caligrabot.json'));
  });
  $('#importFont').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      AS.fuente.recordar();
      const n = await deserialize(JSON.parse(await f.text()));
      changed();
      msg($('#fontStat'), _t`Importadas ${n} variantes.`, 'ok');
    } catch (err) {
      msg($('#fontStat'), err.message || _t('No se pudo importar el archivo.'), 'err');
    }
  });
  let clearArmed = false;
  $('#clearFont').addEventListener('click', (e) => {
    if (!clearArmed) {
      clearArmed = true;
      e.target.textContent = _t('¿Seguro? Pulsa otra vez');
      setTimeout(() => { clearArmed = false; e.target.textContent = _t('Borrar todo'); }, 3000);
      return;
    }
    clearArmed = false;
    e.target.textContent = _t('Borrar todo');
    AS.fuente.recordar();
    for (const k of Object.keys(font.glyphs)) delete font.glyphs[k];
    selChar = null;
    store.del(KEY);
    changed();
  });

  /* ================= drawing ================= */
  const P = AS.PAD, pad = $('#pad');
  let strokes = [], cur = null, queue = [], qi = 0, dpr = 1;
  function sizePad() {
    dpr = Math.min(3, window.devicePixelRatio || 1);
    pad.width = P.size * dpr;
    pad.height = P.size * dpr;
    drawPad();
  }
  function drawPad() {
    const x = pad.getContext('2d');
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.fillStyle = '#fff';
    x.fillRect(0, 0, P.size, P.size);
    const ln = (y, col, dash, w = 1) => {
      x.strokeStyle = col; x.lineWidth = w; x.setLineDash(dash);
      x.beginPath(); x.moveTo(10, y); x.lineTo(P.size - 10, y); x.stroke();
    };
    ln(P.cap, '#d6dae6', [5, 5]);
    ln(P.xh, '#d6dae6', [5, 5]);
    ln(P.base, '#7c9be0', [], 2);
    ln(P.desc, '#eceef4', [2, 5]);
    x.setLineDash([]);
    x.fillStyle = '#c7ccd9';
    x.font = '12px Inter, sans-serif';
    x.fillText(_t('mayúsculas'), 12, P.cap - 5);
    x.fillText(_t('minúsculas'), 12, P.xh - 5);
    x.fillText(_t('línea base'), 12, P.base - 6);
    x.strokeStyle = '#1f3f9a';
    x.fillStyle = '#1f3f9a';
    x.lineCap = x.lineJoin = 'round';
    for (const s of strokes) {
      if (s.length === 1) { x.beginPath(); x.arc(s[0].x, s[0].y, 5, 0, 7); x.fill(); continue; }
      for (let i = 1; i < s.length; i++) {
        x.lineWidth = 9 * (0.7 + 0.6 * s[i].p);
        x.beginPath(); x.moveTo(s[i - 1].x, s[i - 1].y); x.lineTo(s[i].x, s[i].y); x.stroke();
      }
    }
  }
  const pt = (e) => {
    const r = pad.getBoundingClientRect();
    return { x: ((e.clientX - r.left) * P.size) / r.width, y: ((e.clientY - r.top) * P.size) / r.height, p: e.pointerType === 'pen' && e.pressure ? e.pressure : 0.5 };
  };
  pad.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    pad.setPointerCapture(e.pointerId);
    cur = [pt(e)];
    strokes.push(cur);
    drawPad();
  });
  pad.addEventListener('pointermove', (e) => {
    if (!cur) return;
    for (const ev of e.getCoalescedEvents ? e.getCoalescedEvents() : [e]) cur.push(pt(ev));
    drawPad();
  });
  ['pointerup', 'pointercancel'].forEach((t) => pad.addEventListener(t, () => (cur = null)));

  const buildQueue = () => {
    const c = queue[qi];
    queue = [...new Set($$('#setChips input:checked').map((i) => AS.CHARS[i.value]).join(''))];
    qi = Math.max(0, queue.indexOf(c));
    renderQueue();
  };
  function renderQueue() {
    const q = $('#padQueue');
    q.innerHTML = '';
    queue.forEach((c, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = c;
      b.className = (font.glyphs[c]?.length ? 'done' : '') + (i === qi ? ' cur' : '');
      b.setAttribute('aria-label', _t`Carácter ${c}`);
      b.addEventListener('click', () => { qi = i; strokes = []; drawPad(); renderQueue(); });
      q.append(b);
    });
    const c = queue[qi] ?? '—';
    $('#padChar').textContent = c;
    const n = font.glyphs[c]?.length || 0;
    $('#padCount').textContent = n ? _t` (ya tienes ${n}; guarda otra para más variedad)` : '';
  }
  const nextChar = () => {
    if (!queue.length) return;
    for (let k = 1; k <= queue.length; k++) {
      const j = (qi + k) % queue.length;
      if (!font.glyphs[queue[j]]?.length) { qi = j; return; }
    }
    qi = (qi + 1) % queue.length;
  };
  const savePad = () => {
    const c = queue[qi];
    if (!c || !strokes.length) return;
    const g = AS.drawnGlyph(c, strokes);
    strokes = [];
    if (g) addGlyph(g);
    nextChar();
    drawPad();
    changed();
  };
  $('#padSave').addEventListener('click', savePad);
  $('#padUndo').addEventListener('click', () => { strokes.pop(); drawPad(); });
  $('#padClear').addEventListener('click', () => { strokes = []; drawPad(); });
  $('#padSkip').addEventListener('click', () => { strokes = []; qi = (qi + 1) % Math.max(1, queue.length); drawPad(); renderQueue(); });
  $$('#setChips input').forEach((i) => i.addEventListener('change', buildQueue));
  document.addEventListener('keydown', (e) => {
    if (step !== 1 || $('#m-draw').hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName)) return;
    if (e.key === 'Enter') { e.preventDefault(); savePad(); }
    if ((e.ctrlKey || e.metaKey) && e.key === 'z') { e.preventDefault(); strokes.pop(); drawPad(); }
  });

  /* ================= files (image or PDF) ================= */
  const MAX_FOTOS = 10;
  const isPdf = (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
  /* turns a list of files into up to `max` images (each PDF page counts as one) */
  const filesToCanvases = async (files, max, onProgress) => {
    const out = [];
    let skipped = 0, cut = false;
    for (const f of files) {
      if (out.length >= max) { cut = true; break; }
      if (isPdf(f)) {
        const pdf = await AS.openPdf(f);
        for (let p = 1; p <= pdf.pages; p++) {
          if (out.length >= max) { cut = true; break; }
          onProgress?.(_t`Abriendo ${f.name} (página ${p})…`);
          out.push({ name: pdf.pages > 1 ? _t`${f.name} · pág. ${p}` : f.name, canvas: await pdf.render(p) });
        }
      } else if (f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name)) {
        onProgress?.(_t`Abriendo ${f.name}…`);
        out.push({ name: f.name, canvas: await AS.fileToCanvas(f) });
      } else skipped++;
    }
    return { list: out, skipped, cut };
  };
  const extraNote = (r, max) =>
    (r.cut ? _t` Solo se usan ${max} imágenes como máximo; el resto se ha ignorado.` : '') +
    (r.skipped ? _t` ${r.skipped} archivo(s) no eran imágenes ni PDF.` : '');

  /* ================= template ================= */
  $('#tplDown').addEventListener('click', async () => {
    await document.fonts.ready;
    AS.download(AS.buildPDF([AS.canvasJpeg(AS.renderTemplate(200), 0.92)]), _t('plantilla-caligrabot.pdf'));
  });
  $('#tplPng').addEventListener('click', async () => {
    await document.fonts.ready;
    AS.renderTemplate(200).toBlob((b) => AS.download(b, _t('plantilla-caligrabot.png')));
  });
  $('#tplFile').addEventListener('change', async (e) => {
    const files = [...e.target.files], m = $('#tplMsg');
    e.target.value = '';
    if (!files.length) return;
    try {
      const r = await filesToCanvases(files, MAX_FOTOS, (t) => msg(m, t));
      let total = 0;
      const fails = [];
      for (let i = 0; i < r.list.length; i++) {
        msg(m, _t`Leyendo plantilla ${i + 1} de ${r.list.length}…`);
        await tick();
        try {
          const gs = AS.readTemplate(r.list[i].canvas);
          if (!gs.length) throw new Error(_t('casillas vacías'));
          gs.forEach(addGlyph);
          total += gs.length;
        } catch (err) {
          fails.push(_t`${r.list[i].name}: ${err.message}`);
        }
        r.list[i].canvas = null;
      }
      if (total) changed();
      const ok = r.list.length - fails.length;
      msg(
        m,
        (total ? _t`Listo: ${total} caracteres añadidos desde ${ok} plantilla(s).` : _t('No se pudo leer ninguna plantilla.')) +
          (fails.length ? _t(' Sin leer → ') + fails.join(' · ') : '') + extraNote(r, MAX_FOTOS),
        total ? (fails.length ? '' : 'ok') : 'err'
      );
    } catch (err) {
      msg(m, err.message || _t('No se pudo leer la plantilla.'), 'err');
    }
  });

  /* ================= scanned notes (up to 10 photos) ================= */
  let scans = [];
  const thumb = (c) => {
    const mask = c.mask, t = AS.canvas(48, 48), x = t.getContext('2d');
    x.fillStyle = '#fff';
    x.fillRect(0, 0, 48, 48);
    const k = Math.min(42 / mask.width, 42 / mask.height, 3);
    x.drawImage(mask, (48 - mask.width * k) / 2, (48 - mask.height * k) / 2, mask.width * k, mask.height * k);
    return t;
  };
  const scanInputs = (s) => [...s.el.querySelectorAll('.scan-lines input')];
  function align(s) {
    // each typed line is matched with the boxes of its line (copes with joined or split letters)
    const lines = s.text.value.split('\n');
    const inputs = scanInputs(s);
    inputs.forEach((i) => (i.value = ''));
    s.seg.lines.forEach((L, li) => {
      if (!lines[li]?.trim()) return;
      const vals = AS.alignText(lines[li], L.cands);
      inputs.filter((i) => +i.dataset.li === li).forEach((i) => (i.value = vals[+i.dataset.ci] || ''));
    });
    countLabels();
  }
  function countLabels() {
    let n = 0;
    for (const s of scans) {
      const k = scanInputs(s).filter((i) => i.value.trim()).length;
      s.count.textContent = k ? _t`${k} etiquetados` : _t('sin etiquetar');
      n += k;
    }
    $('#scanCount').textContent = n ? _t`${n} caracteres etiquetados en ${scans.length} foto(s)` : _t('Etiqueta al menos un carácter');
    $('#scanWork').hidden = !scans.length;
  }
  function buildScan(s, open) {
    const total = s.seg.lines.reduce((a, l) => a + l.cands.length, 0);
    const d = document.createElement('details');
    d.className = 'scan-item';
    d.open = open;
    const sum = document.createElement('summary');
    const title = document.createElement('span');
    title.className = 'scan-title';
    title.textContent = s.name;
    const info = document.createElement('span');
    info.className = 'scan-info';
    info.textContent = total ? _t`${total} caracteres · ${s.seg.lines.length} renglones · ` : _t('No se han encontrado letras');
    s.count = document.createElement('span');
    info.append(s.count);
    const rm = document.createElement('button');
    rm.type = 'button';
    rm.className = 'scan-rm';
    rm.textContent = _t('Quitar');
    rm.setAttribute('aria-label', _t`Quitar ${s.name}`);
    rm.addEventListener('click', (e) => {
      e.preventDefault();
      scans = scans.filter((x) => x !== s);
      d.remove();
      countLabels();
      msg($('#scanMsg'), _t`${scans.length} de ${MAX_FOTOS} fotos cargadas.`);
    });
    sum.append(title, info, rm);
    d.append(sum);
    if (total) {
      const view = document.createElement('div');
      view.className = 'scan-view';
      view.append(s.preview);
      const lab = document.createElement('label');
      lab.className = 'field';
      lab.textContent = _t('Escribe lo que pone en esta foto, un renglón por línea');
      s.text = document.createElement('textarea');
      s.text.rows = 3;
      s.text.placeholder = _t('Copia aquí el texto de la foto, renglón a renglón');
      s.text.addEventListener('input', () => align(s));
      lab.append(s.text);
      const lines = document.createElement('div');
      lines.className = 'scan-lines';
      s.seg.lines.forEach((L, li) => {
        const row = document.createElement('div');
        row.className = 'scan-line';
        L.cands.forEach((c, ci) => {
          const cd = document.createElement('div');
          cd.className = 'cand' + (c.spaceBefore ? ' sp' : '');
          const inp = document.createElement('input');
          inp.maxLength = 3;
          inp.placeholder = '?';
          inp.dataset.li = li;
          inp.dataset.ci = ci;
          inp.setAttribute('aria-label', _t`${s.name}, renglón ${li + 1}, carácter ${ci + 1}`);
          cd.append(thumb(c), inp);
          row.append(cd);
        });
        lines.append(row);
      });
      lines.addEventListener('input', countLabels);
      d.append(view, lab, lines);
    } else {
      s.text = document.createElement('textarea');
      const p = document.createElement('p');
      p.className = 'msg err';
      p.textContent = _t('Prueba con una foto más nítida, con buena luz y sin sombras.');
      d.append(p);
    }
    s.el = d;
    return d;
  }
  /* small image with the detected boxes */
  const previewOf = (canvas, seg) => {
    const k = Math.min(1, 1000 / seg.w), pv = AS.canvas(seg.w * k, seg.h * k), x = pv.getContext('2d');
    x.drawImage(canvas, 0, 0, pv.width, pv.height);
    x.lineWidth = 1.5;
    seg.lines.forEach((L, i) => {
      x.strokeStyle = i % 2 ? '#e0a400' : '#1f5fe0';
      for (const c of L.cands) x.strokeRect((c.x0 - 1) * k, (c.y0 - 1) * k, (c.x1 - c.x0 + 3) * k, (c.y1 - c.y0 + 3) * k);
    });
    return pv;
  };
  /* ---------- automatic reading: the PC does the work and carries on even if the page is closed ---------- */
  const KEY_T = 'caligrabot.trabajo';
  let iaLocal = null; // null = not checked yet, {ok, modelos, fuera, motivo, configurable}
  const api = async (ruta, op = {}) => {
    const r = await fetch('api/' + ruta, { cache: 'no-store', ...op });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw Object.assign(new Error(d.error ? AS.delServidor(d.error) : _t('El servidor no respondió.')), { status: r.status });
    return d;
  };
  const comprobarIA = async () => {
    try { iaLocal = await api('estado'); iaLocal.motivo = AS.delServidor(iaLocal.motivo); } catch { iaLocal = { ok: false, motivo: _t('esta copia de la web no tiene el servidor local') }; }
    const el = $('#iaStatus');
    el.className = 'msg ' + (iaLocal.ok ? 'ok' : '');
    el.textContent = iaLocal.ok
      ? _t`Lectura automática activada con ${iaLocal.modelos.join(_t(' y '))}. No tienes que escribir nada. ` + (iaLocal.fuera?.length ? _t`Los renglones de tus fotos se mandan por internet a ${iaLocal.fuera.join(_t(' y '))} y gasta de tu cuenta.` : _t('Se hace en tu PC y tus fotos no salen a internet.'))
      : _t`Lectura automática no disponible: ${iaLocal.motivo}. Puedes escribir lo que pone debajo de cada foto.`;
    $('#iaElegir').hidden = !iaLocal.configurable && iaLocal.modelos === undefined;
    return iaLocal.ok;
  };
  AS.iniciarIA({ api, alCambiar: comprobarIA });
  $('#iaElegir').addEventListener('click', () => {
    if (!iaLocal?.configurable) return msg($('#scanMsg'), _t('Por seguridad, la IA solo se elige desde el propio PC: abre allí http://localhost:') + (location.port || 80) + '.');
    AS.abrirIA().catch((e) => msg($('#scanMsg'), e.message, 'err'));
  });
  // greyscale photo at a good resolution, which is all the PC needs
  const subirFoto = async (id, name, canvas) => {
    const G = AS.grayOf(canvas, 2800), px = new Uint8Array(G.w * G.h);
    for (let i = 0; i < px.length; i++) px[i] = G.g[i];
    for (let n = 0; ; n++) {
      try { return await api(`trabajo/${id}/foto?w=${G.w}&h=${G.h}&nombre=${encodeURIComponent(name)}`, { method: 'POST', body: px }); } catch (err) {
        if (err.status || n >= 4) throw err; // wifi dropped: try again
        await new Promise((r) => setTimeout(r, 1500 * (n + 1)));
      }
    }
  };
  const verTrabajo = (t) => {
    const box = $('#scanJob');
    box.hidden = !t;
    if (!t) return;
    $('#jobBar').value = t.avance;
    $('#jobTxt').textContent = `${Math.round(t.avance * 100)} % · ${AS.delServidor(t.texto)}`;
    $('#jobAviso').textContent = AS.delServidor(t.aviso) || (t.estado === 'fallo' ? '' : _t('Puedes cerrar esta página o bloquear el móvil: tu PC sigue trabajando y lo verás al volver.'));
    $('#jobRetry').hidden = t.estado !== 'fallo';
    $('#jobTxt').className = 'msg' + (t.estado === 'fallo' ? ' err' : '');
  };
  const desdeB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const aGlifo = (o) => {
    const a = desdeB64(o.a);
    return AS.makeGlyph({ ch: o.ch, src: 'apuntes', mask: AS.alphaCanvas(o.w, o.h, (x, y) => a[y * o.w + x] / 255), ppe: o.ppe, baseY: o.base, originX: o.izq, adv: (o.der - o.izq) / o.ppe + 0.1 });
  };
  let siguiendo = null;
  const olvidar = async (id) => {
    if (siguiendo === id) siguiendo = null;
    store.del(KEY_T); verTrabajo(null);
    await api('trabajo/' + id, { method: 'DELETE' }).catch(() => {});
  };
  const recoger = async (id, yaGuardadas, gasto) => {
    const r = await api(`trabajo/${id}/resultado`), m = $('#scanMsg');
    let n = 0;
    if (!yaGuardadas) {
      for (const o of r.letras) { const g = aGlifo(o); if (g) { addGlyph(g); n++; } }
      if (n) changed();
      store.set(KEY_T, JSON.stringify({ id, guardadas: true })); // if the page is reloaded, they aren't added twice
    }
    verTrabajo(null);
    const dudas = r.dudas.map((o) => ({ g: aGlifo(o), opciones: o.opciones })).filter((d) => d.g);
    const nd = mostrarDudas(dudas, () => olvidar(id));
    if (!nd) olvidar(id);
    const dist = new Set(r.letras.map((o) => o.ch)).size;
    if (yaGuardadas) return msg(m, nd ? _t('Quedan estas letras dudosas por responder.') : '', 'ok');
    msg(m, n
      ? _t`Listo: he aprendido ${dist} letras y signos de tu letra (${n} versiones) sin que escribas nada.` + (nd ? _t` Tengo ${nd === 1 ? _t("una duda: te la") : nd + _t(" dudas: te las")} pregunto aquí debajo.` : '') + (gasto ? _t` La lectura ha gastado unos ${Math.max(1, Math.round(gasto / 1000))} mil tokens de tu cuenta.` : '')
      : _t('No he encontrado letra legible en esas fotos. Prueba con fotos más cercanas y con buena luz.'), n ? 'ok' : 'err');
  };
  const seguir = async (id, guardadas) => {
    siguiendo = id;
    while (siguiendo === id) {
      try {
        const t = await api('trabajo/' + id);
        if (siguiendo !== id) return;
        if (t.estado === 'listo') { siguiendo = null; return await recoger(id, guardadas, t.gasto); }
        verTrabajo(t);
      } catch (err) {
        if (err.status === 404) { siguiendo = null; store.del(KEY_T); verTrabajo(null); return msg($('#scanMsg'), _t('Ese escaneo ya no está en el PC.'), 'err'); }
        $('#scanJob').hidden = false;
        $('#jobAviso').textContent = _t('No llego al PC ahora mismo. En cuanto vuelva la conexión sigo mostrando el progreso.');
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
  };
  const retomar = async () => {
    let g = null;
    try { g = JSON.parse(store.get(KEY_T)); } catch {}
    if (g?.id) return seguir(g.id, g.guardadas);
    // on the PC itself: scans started from another device
    const l = (await api('trabajos').catch(() => [])).filter((t) => t.estado !== 'subiendo').sort((a, b) => b.creado - a.creado);
    const b = $('#jobOtro');
    b.hidden = !l.length;
    if (l.length) { b.textContent = l[0].estado === 'listo' ? _t('Traer aquí el escaneo terminado desde otro dispositivo') : _t('Ver aquí el escaneo empezado desde otro dispositivo'); b.onclick = () => { b.hidden = true; store.set(KEY_T, JSON.stringify({ id: l[0].id })); seguir(l[0].id); }; }
  };
  $('#jobCancel').addEventListener('click', () => { const id = siguiendo || JSON.parse(store.get(KEY_T) || '{}').id; if (id && confirm(_t('¿Cancelar este escaneo? Se perderá lo que lleva hecho.'))) { olvidar(id); msg($('#scanMsg'), _t('Escaneo cancelado.')); } });
  $('#jobRetry').addEventListener('click', () => siguiendo && api(`trabajo/${siguiendo}/reintentar`, { method: 'POST' }).catch(() => {}));
  const escanearEnPC = async (files, m) => {
    if (siguiendo) return msg(m, _t('Ya hay un escaneo en marcha. Espera a que termine o cancélalo.'), 'err');
    const t = await api('trabajo', { method: 'POST', body: JSON.stringify({ idioma: AS.idioma }) });
    let n = 0, malas = 0, cut = false;
    try {
      for (const f of files) {
        if (n >= MAX_FOTOS) { cut = true; break; }
        let r;
        try { r = await filesToCanvases([f], MAX_FOTOS - n, (x) => msg(m, x)); } catch { malas++; continue; }
        malas += r.skipped; cut ||= r.cut;
        for (const q of r.list) { n++; msg(m, _t`Enviando la foto ${n} a tu PC… No cierres la página todavía.`); await subirFoto(t.id, q.name, q.canvas); q.canvas.width = q.canvas.height = 1; }
      }
      if (!n) throw new Error(_t('No he podido abrir ninguna de esas fotos.'));
      await api(`trabajo/${t.id}/empezar`, { method: 'POST' });
    } catch (err) { api('trabajo/' + t.id, { method: 'DELETE' }).catch(() => {}); throw err; }
    store.set(KEY_T, JSON.stringify({ id: t.id }));
    msg(m, _t`${n} foto(s) en tu PC.` + (cut ? _t` Solo caben ${MAX_FOTOS}: el resto no se ha enviado.` : '') + (malas ? _t` ${malas} archivo(s) no se han podido abrir.` : ''), malas ? '' : 'ok');
    seguir(t.id);
  };

  /* ---------- doubtful letters: ask about them ---------- */
  const glyphCanvas = (g, h = 64) => {
    const sc = h / 1.6 / g.ppe, w = Math.max(1, g.img.width * sc), hh = Math.max(1, g.img.height * sc);
    const c = AS.canvas(Math.max(40, w + 16), h), x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.strokeStyle = '#9ec3ec'; x.beginPath(); x.moveTo(0, h * 0.72 + 0.5); x.lineTo(c.width, h * 0.72 + 0.5); x.stroke();
    const ink = AS.canvas(w, hh), ix = ink.getContext('2d');
    ix.drawImage(g.img, 0, 0, w, hh); ix.globalCompositeOperation = 'source-in'; ix.fillStyle = '#111'; ix.fillRect(0, 0, w, hh);
    x.drawImage(ink, (c.width - w) / 2, h * 0.72 + g.oy * (h / 1.6));
    return c;
  };
  const mostrarDudas = (elegidas, alTerminar) => {
    const box = $('#dudas');
    if (!elegidas.length) { box.hidden = true; return 0; }
    box.hidden = false;
    box.innerHTML = _t`<h4>¿Qué letra es? <small>${elegidas.length} dudas</small></h4>
      <p class="hint">De estas tengo pocas muestras y no estoy seguro. Toca la letra correcta, escríbela si no está, o marca ✕ si no es una letra.</p>
      <div class="dudas-grid"></div>
      <div class="row"><button class="btn" id="dudasOk">Guardar respuestas</button><button class="btn ghost-dark" id="dudasNo">Saltar</button><span class="msg" id="dudasMsg"></span></div>`;
    const grid = box.querySelector('.dudas-grid');
    for (const d of elegidas) {
      const card = document.createElement('div');
      card.className = 'duda';
      card.append(glyphCanvas(d.g));
      const opts = document.createElement('div');
      opts.className = 'duda-ops';
      const pick = (v, btn) => {
        d.respuesta = v;
        card.classList.toggle('hecha', v !== undefined);
        card.classList.toggle('nula', v === null);
        opts.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b === btn));
        if (btn) inp.value = '';
      };
      for (const o of d.opciones) {
        const b = document.createElement('button');
        b.type = 'button'; b.textContent = o; b.title = _t('Es una «') + o + '»';
        b.onclick = () => pick(o, b);
        opts.append(b);
      }
      const inp = document.createElement('input');
      inp.maxLength = 1; inp.placeholder = '…'; inp.setAttribute('aria-label', _t('Otra letra'));
      inp.oninput = () => { const v = inp.value.trim(); pick(v || undefined, null); };
      const no = document.createElement('button');
      no.type = 'button'; no.className = 'no'; no.textContent = '✕'; no.title = _t('No es una letra');
      no.onclick = () => { inp.value = ''; pick(null, no); };
      opts.append(inp, no);
      card.append(opts);
      grid.append(card);
    }
    box.querySelector('#dudasOk').onclick = () => {
      let n = 0;
      for (const d of elegidas) if (d.respuesta) { d.g.ch = d.respuesta; addGlyph(d.g); n++; }
      if (n) changed();
      box.hidden = true;
      alTerminar();
      msg($('#scanMsg'), _t`Gracias: ${n} letra(s) más añadidas a tu letra.`, 'ok');
    };
    box.querySelector('#dudasNo').onclick = () => { box.hidden = true; alTerminar(); };
    return elegidas.length;
  };

  /* turns what has been labelled into glyphs: '+' joins with the previous one, 2-3 letters are split */
  const glyphsFromScan = (s) => {
    const items = [];
    let prev = null;
    for (const inp of scanInputs(s)) {
      const v = inp.value.trim(), li = +inp.dataset.li, c = s.seg.lines[li].cands[+inp.dataset.ci];
      if (!v) { prev = null; continue; }
      if (v === '+') { if (prev && prev.li === li) prev.parts.push(c); continue; }
      const chars = [...v].slice(0, 3);
      if (chars.length === 1) { prev = { li, ch: chars[0], parts: [c] }; items.push(prev); continue; }
      AS.splitCand(c, chars.length).forEach((p, k) => chars[k] && items.push({ li, ch: chars[k], parts: [p] }));
      prev = null;
    }
    return AS.notesToGlyphs(s.seg, items.map((it) => ({ li: it.li, ch: it.ch, c: AS.mergeCands(it.parts) })));
  };
  const addScans = () => {
    let total = 0, used = 0;
    scans = scans.filter((s) => {
      if (!scanInputs(s).some((i) => i.value.trim())) return true;
      const gs = glyphsFromScan(s);
      gs.forEach(addGlyph);
      total += gs.length;
      used++;
      s.el.remove(); // photos already used are removed so letters aren't duplicated
      return false;
    });
    countLabels();
    if (total) changed();
    return { total, used };
  };

  $('#scanFile').addEventListener('change', async (e) => {
    const files = [...e.target.files], m = $('#scanMsg');
    e.target.value = '';
    if (!files.length) return;
    if (iaLocal?.ok || (await comprobarIA())) {
      try { await escanearEnPC(files, m); } catch (err) { msg(m, err.message || _t('No se pudieron enviar las fotos.'), 'err'); }
      return;
    }
    const room = MAX_FOTOS - scans.length;
    if (room <= 0) return msg(m, _t`Ya tienes ${MAX_FOTOS} fotos cargadas. Añádelas a tu letra o quita alguna antes de subir más.`, 'err');
    const nota = (r) => (r.cut ? _t` Has elegido más de las que caben: solo se han cargado ${r.list.length}.` : '') + (r.skipped ? _t` ${r.skipped} archivo(s) no eran imágenes ni PDF.` : '');
    try {
      const r = await filesToCanvases(files, room, (t) => msg(m, t));
      const nuevas = [];
      for (let i = 0; i < r.list.length; i++) {
        msg(m, _t`Buscando caracteres en la foto ${i + 1} de ${r.list.length}…`);
        await tick();
        const raw = AS.segmentNotes(r.list[i].canvas);
        const src = raw.src || r.list[i].canvas; // if it was upside down, it already comes rotated
        const seg = AS.compactSeg(raw);
        const s = { name: r.list[i].name + (raw.girada ? _t(' (girada)') : ''), seg, preview: previewOf(src, seg) };
        seg.src = null;
        scans.push(s);
        nuevas.push(s);
        $('#scanItems').append(buildScan(s, false));
        r.list[i].canvas = null;
      }
      countLabels();
      const found = nuevas.reduce((a, s) => a + s.seg.lines.reduce((b, l) => b + l.cands.length, 0), 0);
      if (!found) return msg(m, _t('No he encontrado letras. Prueba con fotos más nítidas, con buena luz y sin sombras.') + nota(r), 'err');

      nuevas[0]?.el && (nuevas[0].el.open = true);
      msg(m, _t`${nuevas.length} foto(s) analizadas, ${found} caracteres detectados. Escribe debajo de cada una lo que pone.` + nota(r), 'ok');
    } catch (err) {
      msg(m, err.message || _t('No se pudo abrir el archivo.'), 'err');
    }
  });
  $('#scanAdd').addEventListener('click', () => {
    const { total, used } = addScans();
    if (!total) return msg($('#scanMsg'), _t('Escribe qué letra es cada recuadro antes de añadirlas.'), 'err');
    msg($('#scanMsg'), _t`Añadidos ${total} caracteres a tu letra desde ${used} foto(s).`, 'ok');
  });

  /* ================= step 2: text and settings ================= */
  const SAMPLE_ES = `# Tema 4 · La fotosíntesis
Proceso por el que las plantas transforman la ==energía de la luz== en energía química que pueden almacenar.

## Fases
- Fase luminosa: ocurre en los tilacoides y produce ATP y NADPH.
- Fase oscura o ciclo de Calvin: fija el CO2 en el estroma del cloroplasto.

> Ecuación general:
> 6 CO2 + 6 H2O + luz = glucosa + 6 O2

Factores que influyen: **intensidad de la luz**, temperatura y concentración de CO2.

---
## Para repasar
- ¿Dónde ocurre cada fase?
- ¿Qué moléculas se producen en la fase luminosa?`, SAMPLE = _t(SAMPLE_ES);

  const COLORS = [[_t('Azul'), '#1f3f9a'], [_t('Negro'), '#23242a'], [_t('Rojo'), '#b3262d'], [_t('Verde'), '#1f6b46'], [_t('Morado'), '#5b2a86']];
  const prefs = { color: '#1f3f9a', titleColor: '#b3262d', seed: 1 };
  try { Object.assign(prefs, JSON.parse(store.get(KEY_P) || '{}')); } catch {}
  if ([SAMPLE_ES, AS.EN[SAMPLE_ES]].includes(prefs.text)) prefs.text = SAMPLE; // untouched: shown in the language of the page
  $('#text').value = prefs.text || SAMPLE;
  const ponerRango = (id, v) => { const i = $('#' + id); v = +v; if (!Number.isFinite(v)) return; if (v > +i.max) i.max = v; if (v < +i.min) i.min = v; i.value = v; };
  for (const id of ['imp', 'size', 'lh', 'slant']) if (prefs[id] != null) ponerRango(id, prefs[id]);
  if (prefs.paper) { const r = $(`#papers input[value="${prefs.paper}"]`); if (r) r.checked = true; }

  $$('.swatches').forEach((box) => {
    const key = box.dataset.for;
    const paint = () => box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === prefs[key])));
    COLORS.forEach(([n, c]) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.style.background = c;
      b.dataset.c = c;
      b.title = b.ariaLabel = n;
      b.addEventListener('click', () => { prefs[key] = c; inp.value = c; paint(); update(); });
      box.append(b);
    });
    const inp = document.createElement('input');
    inp.type = 'color';
    inp.value = prefs[key];
    inp.title = inp.ariaLabel = _t('Otro color');
    inp.addEventListener('input', () => { prefs[key] = inp.value; paint(); update(); });
    box.append(inp);
    paint();
  });

  /* ---------- options to make it look handwritten ---------- */
  const GRUPOS = [
    [_t('Calidad de la letra'), [
      ['pulir', _t('Pulir el trazo'), _t('Iguala grosor, tamaño y altura entre fotos distintas y deja los bordes nítidos')],
      ['optico', _t('Separación pareja'), _t('Acerca o aleja cada pareja de letras según su forma')]
    ]],
    [_t('Márgenes de la hoja'), [
      ['mI', _t('Izquierda'), '', 'mm'], ['mD', _t('Derecha'), '', 'mm'], ['mS', _t('Arriba'), '', 'mm'], ['mF', _t('Abajo'), '', 'mm'],
      ['margV', _t('Margen izquierdo irregular'), _t('Cada renglón empieza en un sitio un poco distinto')], ['margT', _t('Margen que se va torciendo'), _t('Al bajar por la hoja, el texto se va hacia un lado')],
      ['margD', _t('Final de renglón irregular'), _t('Unos renglones se quedan cortos y otros se pasan')], ['margA', _t('Altura irregular'), _t('Cada hoja empieza y acaba a distinta altura')]
    ]],
    [_t('Pulso y forma de escribir'), [
      ['girV', _t('Letras torcidas')], ['tamV', _t('Tamaños desiguales')], ['baseV', _t('Letras que suben y bajan')], ['espV', _t('Espacios desiguales')],
      ['torcV', _t('Renglones torcidos')], ['cansa', _t('Cansancio'), _t('Cuanto más avanza la hoja, peor letra')],
      ['sepL', _t('Separación entre letras'), '', 'junto'], ['sepP', _t('Separación entre palabras'), '', 'junto']
    ]],
    [_t('Equivocaciones y tachones'), [
      ['tach', _t('Tachones'), _t('Se equivoca, lo tacha y lo vuelve a escribir bien')],
      ['tipoTach', _t('Forma de tachar'), '', [['mezcla', _t('Mezcla')], ...AS.TACHONES.map(([k, n]) => [k, n])]],
      ['repa', _t('Letras repasadas'), _t('Escribe una letra encima de otra')], ['enci', _t('Palabras metidas encima'), _t('Olvida una palabra y la añade arriba')],
      ['tipex', _t('Típex')], ['tildes', _t('Tildes olvidadas'), _t('Cambia tu texto: se deja algunas tildes sin poner')]
    ]],
    [_t('Boli y tinta'), [
      ['boli', _t('Tipo de boli'), '', [['boli', _t('Bolígrafo')], ['gel', _t('Gel')], ['pluma', _t('Pluma')], ['lapiz', _t('Lápiz')], ['rotulador', _t('Rotulador')]]],
      ['grosor', _t('Grosor'), '', 'fino'], ['presion', _t('Cambios de presión')], ['seco', _t('Boli que falla')], ['manchas', _t('Manchas de tinta')], ['borron', _t('Borrones de la mano')]
    ]],
    [_t('Papel y acabado'), [
      ['garab', _t('Garabatos en los márgenes')], ['arrugas', _t('Papel arrugado')],
      ['agujeros', _t('Agujeros de archivador'), '', 'si'], ['doblez', _t('Hoja doblada'), '', 'si'], ['cafe', _t('Marca de café'), '', 'si'], ['dorso', _t('Se transparenta el dorso'), '', 'si'],
      ['acabado', _t('Acabado'), '', [['limpio', _t('Limpio')], ['escaner', _t('Escaneado')], ['foto', _t('Foto con el móvil')]]]
    ]]
  ];
  const ESTILOS = {
    Natural: { imp: 45 },
    [_t('Muy cuidado')]: { imp: 22, op: { pulir: 85, optico: 100, girV: 35, baseV: 35, torcV: 25, margV: 25, presion: 30 } },
    [_t('Apuntes de clase')]: { imp: 55, op: { torcV: 65, margV: 75, margT: 22, margD: 35, margA: 25, espV: 65, tach: 34, repa: 30, enci: 14, presion: 60, garab: 22, agujeros: true } },
    [_t('Con prisa')]: { imp: 78, op: { girV: 65, tamV: 65, baseV: 70, espV: 75, torcV: 85, margV: 88, margT: 50, margD: 60, margA: 40, cansa: 45, sepL: 38, tach: 48, repa: 40, enci: 28, presion: 70, seco: 14 } },
    [_t('Examen')]: { imp: 60, op: { torcV: 60, margV: 62, margT: 35, margD: 45, margA: 20, cansa: 70, tach: 42, tipoTach: 'raya', repa: 34, enci: 30, tipex: 24, presion: 65, borron: 12 } },
    [_t('Un desastre')]: { imp: 95, op: { pulir: 30, optico: 40, girV: 85, tamV: 80, baseV: 85, espV: 90, torcV: 95, margV: 100, margT: 85, margD: 90, margA: 70, cansa: 80, tach: 72, repa: 60, enci: 45, tipex: 30, presion: 85, seco: 40, manchas: 45, borron: 55, garab: 60, arrugas: 40, cafe: true, doblez: true } }
  };
  prefs.op = AS.limpiarOp(prefs.op);
  prefs.propios = AS.limpiarPropios(prefs.propios);
  const pintores = [];
  GRUPOS.forEach(([titulo, ops]) => {
    const d = document.createElement('details'), s = document.createElement('summary'), g = document.createElement('div');
    s.textContent = titulo; g.className = 'grupo'; d.append(s, g);
    for (const [k, nombre, ayuda, tipo] of ops) {
      const l = document.createElement('label'), n = document.createElement('span');
      n.textContent = nombre; l.append(n);
      let c;
      if (Array.isArray(tipo)) {
        c = document.createElement('select');
        tipo.forEach(([v, x]) => c.add(new Option(x, v)));
        c.addEventListener('change', () => { prefs.op[k] = c.value; marcarEstilo(); update(); });
        pintores.push(() => (c.value = prefs.op[k]));
      } else if (tipo === 'si') {
        c = document.createElement('input'); c.type = 'checkbox'; l.className = 'si'; l.prepend(c);
        c.addEventListener('change', () => { prefs.op[k] = c.checked; marcarEstilo(); update(); });
        pintores.push(() => (c.checked = !!prefs.op[k]));
      } else {
        const o = document.createElement('output');
        n.append(' ', o);
        c = document.createElement('input'); c.type = 'range'; c.min = tipo === 'mm' ? 5 : 0; c.max = tipo === 'mm' ? 70 : 100; c.step = 1;
        const ver = () => {
          const v = prefs.op[k];
          o.textContent = tipo === 'mm' ? v + ' mm' : tipo === 'fino' ? (v < 35 ? _t('fino') : v > 65 ? _t('grueso') : _t('normal')) : tipo === 'junto' ? (v < 40 ? _t('juntas') : v > 60 ? _t('separadas') : _t('normal')) : v === 0 ? _t('nada') : v + ' %';
        };
        c.addEventListener('input', () => { prefs.op[k] = +c.value; ver(); AS.repintarExperto?.(); if (tipo !== 'mm') marcarEstilo(); update(); });
        pintores.push(() => { c.value = prefs.op[k]; ver(); });
      }
      if (tipo !== 'si') l.append(c);
      if (ayuda) { const h = document.createElement('small'); h.textContent = ayuda; l.append(h); }
      g.append(l);
    }
    $('#opciones').append(d);
  });
  const pintarOpciones = () => pintores.forEach((f) => f());
  const marcarEstilo = (n = '') => { prefs.estilo = n; $$('#estilos button[data-e]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.e === n))); };
  const ponerEstilo = (n, imp, op) => {
    // margin sizes are the user's: a style doesn't change them, only how uneven they are
    const { mI, mD, mS, mF } = prefs.op;
    const x = prefs.op.x; // it doesn't touch anything set in expert mode either
    prefs.op = { ...AS.OPC, mI, mD, mS, mF, ...op, ...(x ? { x } : {}) }; $('#imp').value = imp; pintarOpciones(); marcarEstilo(n); AS.repintarExperto?.(); update(); };
  for (const n in ESTILOS) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = n; b.dataset.e = n;
    b.addEventListener('click', () => ponerEstilo(n, ESTILOS[n].imp, ESTILOS[n].op));
    $('#estilos').append(b);
  }
  {
    // everything at random except forgetting accents, because that changes what was written
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'azar'; b.textContent = _t('🎲 Sorpréndeme');
    b.addEventListener('click', () => {
      const a = (m, M) => Math.round(m + Math.random() * (M - m)), quiza = (p, M) => (Math.random() < p ? a(8, M) : 0), uno = (l) => l[Math.floor(Math.random() * l.length)], sn = (p) => Math.random() < p, op = {};
      for (const k of ['girV', 'tamV', 'baseV', 'espV', 'torcV', 'margV']) op[k] = a(20, 95);
      Object.assign(op, {
        margT: quiza(0.65, 90), margD: quiza(0.75, 90), margA: quiza(0.5, 80), cansa: quiza(0.5, 80), sepL: a(35, 62), sepP: a(35, 72), tach: quiza(0.8, 70), repa: quiza(0.6, 60), enci: quiza(0.45, 45), tipex: quiza(0.3, 45),
        tipoTach: sn(0.6) ? 'mezcla' : uno(['raya', 'doble', 'onda', 'muelle', 'garabato', 'aspa']), boli: uno(['boli', 'boli', 'gel', 'pluma', 'lapiz', 'rotulador']), grosor: a(30, 75), presion: a(20, 90),
        seco: quiza(0.35, 50), manchas: quiza(0.35, 50), borron: quiza(0.35, 55), garab: quiza(0.5, 70), arrugas: quiza(0.4, 60), agujeros: sn(0.35), doblez: sn(0.3), cafe: sn(0.2), dorso: sn(0.35), acabado: uno(['limpio', 'limpio', 'escaner', 'foto'])
      });
      prefs.seed = a(1, 99999);
      ponerEstilo('', a(35, 95), op);
    });
    $('#estilos').append(b);
  }

  const settings = () => ({
    op: prefs.xOff ? { ...prefs.op, x: undefined } : prefs.op, propios: prefs.xOff ? [] : prefs.propios,
    // margins in px (the sheet is 210 × 297 mm)
    margin: Math.round((prefs.op.mI * AS.PAGE.W) / 210), marginR: Math.round((prefs.op.mD * AS.PAGE.W) / 210), top: Math.round((prefs.op.mS * AS.PAGE.W) / 210), bottom: Math.round((prefs.op.mF * AS.PAGE.W) / 210),
    imp: $('#imp').value / 100, size: +$('#size').value, lh: $('#lh').value / 100, slant: +$('#slant').value,
    color: prefs.color, titleColor: prefs.titleColor, accent: (!prefs.xOff && prefs.op.x?.acento) || prefs.titleColor, hlColor: (!prefs.xOff && prefs.op.x?.hlColor) || '#ffd84a',
    paper: $('#papers input:checked').value, seed: prefs.seed
  });
  const outputs = () => {
    $('#oImp').textContent = $('#imp').value + ' %';
    $('#oSize').textContent = (($('#size').value * 25.4) / 150).toFixed(1) + ' mm';
    $('#oLh').textContent = (($('#size').value * $('#lh').value) / 100 * 25.4 / 150).toFixed(1) + _t(' mm entre renglones');
    $('#oSlant').textContent = $('#slant').value + '°';
  };
  let prefT;
  const savePrefs = () => {
    clearTimeout(prefT);
    prefT = setTimeout(() => {
      if (!$('#remember').checked) return;
      const s = settings();
      store.set(KEY_P, JSON.stringify({ ...prefs, propios: AS.guardable(prefs.propios), text: $('#text').value, imp: $('#imp').value, size: $('#size').value, lh: $('#lh').value, slant: $('#slant').value, paper: s.paper }));
    }, 500);
  };
  let dirty = true, pages = [], set = null, renderT;
  pintarOpciones();
  marcarEstilo(prefs.estilo ?? (JSON.stringify(prefs.op) === JSON.stringify(AS.OPC) && $('#imp').value === '45' ? _t('Natural') : ''));
  const update = () => { outputs(); dirty = true; savePrefs(); clearTimeout(renderT); renderT = setTimeout(() => refresh(), 220); };
  ['imp', 'size', 'lh', 'slant', 'text'].forEach((id) => $('#' + id).addEventListener('input', update));
  $('#imp').addEventListener('input', () => marcarEstilo());
  $$('#papers input').forEach((i) => i.addEventListener('change', update));
  AS.iniciarTextos({ store, prefs, update, msg, puede: () => $('#remember').checked });
  AS.iniciarResolver({ settings, font, store, puede: () => $('#remember').checked, meter: (x) => { AS.meterTexto(x); msg($('#docMsg'), _t('Añadido al final de tu texto. Puedes cambiar lo que quieras.'), 'ok'); } });
  AS.iniciarEsquemas({ settings, font, store, puede: () => $('#remember').checked, alCambiar: () => { dirty = true; if (step > 1) refresh(true); }, meter: (x) => { AS.meterTexto(x); msg($('#docMsg'), _t('Añadido al final de tu texto. Puedes cambiar lo que quieras.'), 'ok'); } });
  $('#abrirEsquemas').addEventListener('click', () => AS.abrirEsquemas());
  $('#abrirMates').addEventListener('click', () => AS.abrirResolver());
  AS.iniciarEditor({ font, changed, redibujar: () => { dirty = true; if (step > 1) refresh(true); } });
  {
    const rango = (id, n, min, max, uni, normal, ayuda) => ({ n, min, max, paso: 1, uni, ayuda, leer: () => +$('#' + id).value, escribir: (v) => { ponerRango(id, Math.round(v)); if (id === 'imp') marcarEstilo(); update(); }, normal: () => normal });
    const basicos = [
      rango('imp', _t('Imperfección'), 0, 100, '%', 45, _t('Multiplica todo lo del pulso')), rango('size', _t('Tamaño de letra'), 14, 110, 'px', 32, _t('10 px son 1,7 mm')), rango('lh', _t('Interlineado'), 90, 400, '%', 175, _t('Respecto al tamaño de letra')), rango('slant', _t('Inclinación'), -35, 35, '°', 0),
      { n: _t('Semilla general'), ayuda: _t('El mismo número da siempre la misma hoja'), min: 1, max: 99999, paso: 1, uni: '', leer: () => prefs.seed || 1, escribir: (v) => { prefs.seed = Math.round(v); update(); }, normal: () => 1 },
      ...GRUPOS.flatMap((g) => g[1]).filter(([, , , t]) => t !== 'si' && !Array.isArray(t)).map(([k, n, ayuda, t]) => ({ n: t === 'mm' ? _t('Margen: ') + n.toLowerCase() : n, ayuda, min: t === 'mm' ? 3 : 0, max: AS.TOPE[k] || 100, paso: 1, uni: t === 'mm' ? 'mm' : '%', leer: () => prefs.op[k], escribir: (v) => { prefs.op[k] = Math.round(v); pintarOpciones(); if (t !== 'mm') marcarEstilo(); update(); }, normal: () => AS.OPC[k] }))
    ];
    const pintarColores = [];
    $$('.swatches').forEach((box) => pintarColores.push(() => { const v = prefs[box.dataset.for]; box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.c === v))); box.querySelector('input').value = v; }));
    AS.iniciarExperto({
      prefs, update, store, msg, basicos, puede: () => $('#remember').checked, pintarBasico: () => { pintarOpciones(); marcarEstilo(); },
      leerHoja: () => ({ imp: +$('#imp').value, size: +$('#size').value, lh: +$('#lh').value, slant: +$('#slant').value, color: prefs.color, titleColor: prefs.titleColor, paper: $('#papers input:checked').value, seed: prefs.seed }),
      aplicarHoja: (h) => {
        for (const [id, a, b] of [['imp', 0, 100], ['size', 14, 110], ['lh', 90, 400], ['slant', -35, 35]]) if (Number.isFinite(h[id])) ponerRango(id, Math.max(a, Math.min(b, h[id])));
        for (const k of ['color', 'titleColor']) if (/^#[0-9a-f]{6}$/i.test(h[k])) prefs[k] = h[k];
        if (Number.isFinite(h.seed)) prefs.seed = Math.max(1, Math.min(99999, Math.round(h.seed)));
        const q = [...$$('#papers input')].find((i) => i.value === h.paper);
        if (q) q.checked = true;
        pintarColores.forEach((f) => f());
      }
    });
    if (prefs.propios.length) AS.prepararPropios(prefs.propios).then(() => { dirty = true; if (step > 1) refresh(true); AS.repintarExperto(); });
  }
  $('#zoom').addEventListener('input', (e) => $('#preview').style.setProperty('--zoom', e.target.value + '%'));
  $('#reseed').addEventListener('click', () => { prefs.seed = (prefs.seed || 1) + 1; AS.repintarExperto(); update(); });

  const ensureLayout = () => {
    if (!dirty && pages.length) return;
    set = settings();
    pages = AS.layout($('#text').value, set, font);
    dirty = false;
  };
  function refresh(force) {
    if (step === 1 && !force) return;
    ensureLayout();
    const pv = $('#preview');
    pv.innerHTML = '';
    pages.forEach((p, i) => {
      const f = document.createElement('figure');
      const c = AS.renderPage(p, set);
      c.setAttribute('aria-label', _t`Página ${i + 1}`);
      const cap = document.createElement('figcaption');
      cap.textContent = _t`Página ${i + 1} de ${pages.length}`;
      f.append(c, cap);
      pv.append(f);
    });
    const miss = pages.missing.filter((c) => c.trim()), hechas = pages.hechas.filter((c) => c.trim());
    msg(
      $('#missing'),
      !allGlyphs().length
        ? _t('Vista previa con la letra de muestra. Captura tu letra en el paso 1 para verla con la tuya.')
        : miss.length
          ? _t`Aún no tienes ${miss.length} caracteres y salen con la letra de muestra: ${miss.slice(0, 24).join(' ')}${miss.length > 24 ? ' …' : ''}`
          : hechas.length ? _t`Todo está escrito con tu letra. Estos signos los he hecho con tu trazo: ${hechas.slice(0, 24).join(' ')}` : _t('Todo el texto está escrito con tu letra.'),
      miss.length || !allGlyphs().length ? '' : 'ok'
    );
    $$('.pageSel').forEach((s) => {
      const v = s.value;
      s.innerHTML = pages.map((_, i) => `<option value="${i}">${i + 1}</option>`).join('');
      if (v && +v < pages.length) s.value = v;
    });
  }

  /* ================= step 3: export ================= */
  const busy = async (btn, fn) => {
    const t = btn.textContent;
    btn.disabled = true;
    btn.textContent = _t('Generando…');
    await tick();
    try { ensureLayout(); await fn(); msg($('#expMsg'), btn.id === 'doPrint' ? _t('Listo para imprimir.') : _t('Descarga lista.'), 'ok'); }
    catch (err) { msg($('#expMsg'), _t('No se pudo generar: ') + (err.message || err), 'err'); }
    btn.disabled = false;
    btn.textContent = t;
  };
  const pageOf = (id) => pages[+$('#' + id).value || 0];
  const nombre = () => (AS.nombreDoc?.() || 'apuntes').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'apuntes';
  $('#doPrint').addEventListener('click', (e) =>
    busy(e.target, async () => {
      // a hidden frame with each page at real A4 size and no margins
      const f = document.createElement('iframe');
      f.style.cssText = 'position:fixed;right:0;bottom:0;width:1px;height:1px;border:0;opacity:0';
      document.body.append(f);
      const d = f.contentDocument, urls = [];
      d.head.innerHTML = '<style>@page{size:A4;margin:0}body{margin:0}img{display:block;width:210mm;height:296.8mm;page-break-after:always;break-after:page}img:last-child{page-break-after:auto;break-after:auto}</style>';
      for (const p of pages) {
        const c = AS.renderPage(p, set, Infinity, 2), b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.92)), im = d.createElement('img');
        im.src = URL.createObjectURL(b); urls.push(im.src); d.body.append(im); c.width = c.height = 1;
        await new Promise((r) => { im.onload = im.onerror = r; });
      }
      f.contentWindow.focus(); f.contentWindow.print();
      setTimeout(() => { f.remove(); urls.forEach((u) => URL.revokeObjectURL(u)); }, 60000);
    })
  );
  $('#dlPdf').addEventListener('click', (e) =>
    busy(e.target, async () => {
      const out = [];
      const k = +$('#pdfK').value;
      for (const [i, p] of pages.entries()) { msg($('#expMsg'), _t`Preparando la página ${i + 1} de ${pages.length}…`); await tick(); const c = AS.renderPage(p, set, Infinity, k); out.push(AS.canvasJpeg(c, 0.92)); c.width = c.height = 1; }
      AS.download(AS.buildPDF(out), nombre() + '.pdf');
    })
  );
  $('#dlPng').addEventListener('click', (e) =>
    busy(e.target, () => new Promise((res) => AS.renderPage(pageOf('pngPage'), set, Infinity, 2).toBlob((b) => { AS.download(b, _t`${nombre()}-pag${+$('#pngPage').value + 1}.png`); res(); })))
  );
  $('#dlSvg').addEventListener('click', (e) =>
    busy(e.target, () => AS.download(new Blob([AS.pageSVG(pageOf('svgPage'), set, $('#svgHl').checked)], { type: 'image/svg+xml' }), _t`pagina-${+$('#svgPage').value + 1}.svg`))
  );
  $('#dlGcode').addEventListener('click', (e) =>
    busy(e.target, () => {
      const o = {
        mode: $('#gcMode').value, up: +$('#gcUp').value, down: +$('#gcDown').value, feed: +$('#gcFeed').value || 2500,
        travel: 6000, zFeed: 1000, ox: +$('#gcOx').value || 0, oy: +$('#gcOy').value || 0
      };
      AS.download(new Blob([AS.pageGcode(pageOf('gcPage'), set, o)], { type: 'text/plain' }), _t`pagina-${+$('#gcPage').value + 1}.gcode`);
    })
  );
  /* ---------- Bambu Lab ---------- */
  const num = (id, d, a, b) => { const v = parseFloat(String($(id).value).replace(',', '.')); return Math.max(a, Math.min(b, Number.isFinite(v) ? v : d)); };
  const enlace = (n, t) => `<a href="https://makerworld.com/en/models/${n}" target="_blank" rel="noopener">${t}</a>`;
  const TUBO = _t('y el tubo <a href="https://makerworld.com/en/search/models?keyword=improved%20pen%20plotter%20tube%20UMTS" target="_blank" rel="noopener">Improved Pen Plotter Tube for UMTS (Parametric)</a>, de Mister Anderson, con el agujero de tu boli');
  const FALU = _t`el cabezal ${enlace(2029113, _t('Modular System'))} de Falu`, H2 = _t`Todavía no conocemos un soporte comprobado para un Bic Cristal en esta impresora. Lo más parecido es el portabolis del módulo oficial de corte de Bambu Lab con un ${enlace(1834961, _t('adaptador para bolis finos'))} (de 5 a 10 mm)`,
    AVISO_H2 = _t('<b>No conectes el cable del módulo:</b> si la impresora lo detecta durante una impresión, para el trabajo. No está comprobado que sin cable no lo detecte: la primera vez haz las marcas (archivo 2) con el módulo puesto pero <b>sin boli</b>, a ver si sigue hasta el final');
  const SOPORTE = {
    p2s: _t`Imprime en PETG el cabezal ${enlace(3127692, 'P2S Pen Plotter Toolhead')} ${TUBO}.`, x2d: _t`Imprime en PETG el cabezal ${enlace(3334658, 'X2D Pen Plotter Toolhead')} ${TUBO}.`,
    a1: _t`Imprime en PETG ${FALU}, versión «Series A», ${TUBO}.`, x1c: _t`Imprime en PETG ${FALU}, versión «Series X y P», ${TUBO}.`,
    h2s: _t`${H2}. ${AVISO_H2}. Después mide dónde queda el boli y apúntalo arriba. Con la funda de 3DPlotter, que es de pago, las medidas publicadas son 0 a los lados, 28 delante y 12 más abajo.`, h2d: _t`${H2}. ${AVISO_H2}. Después mide dónde queda el boli y apúntalo arriba. También existe un ${enlace(2276043, _t('adaptador sin electrónica'))}, pero está hecho para un lápiz y un Bic Cristal puede no caber.`,
    h3c: _t('Todavía no conocemos un soporte comprobado para un Bic Cristal en esta impresora. El oficial, DrawTool, está pensado para sus propios rotuladores. Si encuentras o diseñas uno, mide dónde queda el boli y apúntalo arriba.')
  };
  Object.assign(SOPORTE, { a1mini: SOPORTE.a1, x1: SOPORTE.x1c, x1e: SOPORTE.x1c, p1s: SOPORTE.x1c, p1p: SOPORTE.x1c, a2l: _t`${H2}. ${AVISO_H2}. Después mide dónde queda el boli y apúntalo arriba.`, h2dpro: SOPORTE.h2d, h2c: SOPORTE.h2d, p3c: SOPORTE.h3c });
  /* what you need to know about the nozzle on printers with two of them or with a changer */
  const BOQUILLA = {
    x2d: _t('Tiene dos boquillas y el archivo no puede elegir una. <b>Antes de cada archivo, deja activa la izquierda</b> en la pantalla de la impresora, y mide siempre desde ella. Con la otra, el dibujo saldría desplazado.'),
    h2d: _t('Tiene dos boquillas. El archivo usa <b>la derecha</b>: limpia esa y mide siempre desde ella.'),
    h2c: _t('El archivo usa <b>la boquilla derecha</b>, la del cambiador: deja una punta puesta y limpia, y mide desde ella. Al empezar, el cabezal pasa por el cambiador: es normal. Nadie lo ha probado aún en una de verdad, así que en el ensayo ten la mano en el interruptor.'),
    h3c: _t('Guarda las puntas en un cambiador y el archivo <b>coge una al empezar</b>: ten una puesta y limpia en el primer hueco. Es la parte que menos hemos podido comprobar. En el ensayo ten la mano en el interruptor y, si la cama sube y el cabezal no lleva punta, apágala.')
  };
  Object.assign(BOQUILLA, { h2dpro: BOQUILLA.h2d, p3c: BOQUILLA.h3c });
  const B = AS.BAMBU, BIC = 147, coma = (v) => (AS.idioma === 'en' ? String(v) : String(v).replace('.', ','));
  $('#p2Modelo').innerHTML = [[_t('Serie P'), 'p1p p1s p2s p3c'], [_t('Serie A'), 'a1mini a1 a2l'], [_t('Serie X'), 'x1 x1c x1e x2d'], [_t('Serie H'), 'h2s h2d h2dpro h2c h3c']].map(([t, l]) => `<optgroup label="${t}">${l.split(' ').map((k) => `<option value="${k}">${B[k].nombre}</option>`).join('')}</optgroup>`).join('');
  $('#p2Modelo').value = B[store.get('caligrabot.bambu')] ? store.get('caligrabot.bambu') : 'p2s';
  const p2Clave = () => 'caligrabot.bambu.' + $('#p2Modelo').value;
  const p2Guardadas = () => { try { const m = JSON.parse(store.get(p2Clave())); return Array.isArray(m) && m.length === 3 && m.every(Number.isFinite) ? m : null; } catch { return null; } };
  /* the measurements in the boxes; null if not filled in */
  const p2Medidas = () => { const v = ['#p2Dx', '#p2Dy', '#p2Z'].map((id) => { const t = $(id).value.trim().replace(',', '.'); return t === '' ? NaN : +t; }); return v.every(Number.isFinite) ? [v[0] * +$('#p2Lado').value || 0, v[1] * +$('#p2Frente').value || 0, v[2]] : null; };
  const p2M = (tipo) => {
    const M = B[$('#p2Modelo').value], m = p2Medidas();
    if (m) return AS.bambuMedidas(M, ...m);
    if (tipo === 'ensayo') return M; // with no pen fitted, approximate measurements are fine
    throw new Error(_t`Para la ${M.nombre} primero hay que medir dónde queda el boli. Apúntalo en «Dónde queda el boli en tu soporte». El ensayo sin boli sí puedes hacerlo ya.`);
  };
  const p2Pinta = () => {
    const M = B[$('#p2Modelo').value], g = p2Guardadas(), m = g || (M.medidas === 'faltan' ? null : [...M.boli, M.z]), pita = M.tono.length > 0, mini = M.cama[0] < 210;
    [['#p2Dx', 0], ['#p2Dy', 1], ['#p2Z', 2]].forEach(([id, i]) => { $(id).value = m ? Math.abs(m[i]) : ''; });
    $('#p2Lado').value = m && m[0] > 0 ? 1 : -1; $('#p2Frente').value = m && m[1] > 0 ? 1 : -1;
    $('#p2MedDet').open = !m; $('#p2MedFab').hidden = M.medidas === 'faltan';
    $('#p2Hoja').querySelector('[value=a4]').disabled = mini; if (mini) $('#p2Hoja').value = 'a5';
    $('#p2Estado').innerHTML = `<b>${M.nombre}:</b> ` + (g ? _t('usa las medidas que has puesto tú.') : { probada: _t('el ensayo sin boli ya se ha hecho en una de verdad. Con boli, todavía no.'), publicadas: _t('con las medidas publicadas para el soporte. Comprobada con simulación, no en una impresora de verdad: empieza por el ensayo.'), faltan: _t('comprobada con simulación, no en una impresora de verdad. Falta medir dónde queda el boli en tu soporte.') }[M.medidas]);
    const alto = BIC - (m ? m[2] : M.z), justo = M.bic - alto;
    $('#p2Soporte').innerHTML = [SOPORTE[M.clave],
      _t('Para un <b>Bic Cristal</b>, mídelo con un calibre de esquina a esquina y elige el agujero justo por encima. Bic da 8,3 mm: suele ser el de 8,5. Quítale el capuchón y usa el boli entero.'),
      justo < 8 ? _t`Un Bic Cristal sobresale unos ${Math.round(alto / 10)} cm por encima de la boquilla y <b>choca con la tapa: quítala</b>, y también lo que tengas encima, antes de poner el boli.` : justo < 20 ? _t`Un Bic Cristal sobresale unos ${Math.round(alto / 10)} cm por encima de la boquilla y pasa <b>muy justo</b> bajo la tapa. Compruébalo a mano y, si roza, quítala.` : ''
    ].concat(BOQUILLA[M.clave] || [], BOQUILLA[M.clave] ? _t('Haz las marcas y la escritura seguidas, sin imprimir nada entre medias, y mira en las marcas que el sitio coincide.') : []).filter(Boolean).map((t) => `<li>${t}</li>`).join('');
    $('#p2Pon').innerHTML = _t`La impresora busca su origen, va al centro${pita ? _t(', pita') : _t(', se queda quieta')} y espera. <b>Ahora</b> pon el soporte. No lo pongas antes de que ${pita ? _t('pite') : _t('pare en el centro. Esta impresora no pita, así que no le quites ojo')}.`;
    $('#p2Avisa').textContent = (pita ? _t('Cuando va a seguir pita, se aleja del papel y vuelve a pitar: a los 8 segundos baja despacio y escribe.') : _t('Cuando va a seguir, el boli se aleja 2 cm del papel: a los 8 segundos baja despacio y escribe.')) + _t(' En cuanto se mueva, manos fuera.');
    $('#p2Gira').innerHTML = _t`Si la hoja no cabe de una vez, a mitad de trabajo se para${pita ? _t(' y pita') : ''}: gira la hoja media vuelta y vuelve a ponerla en las mismas marcas. Antes de seguir avisa igual; luego la cama y el boli se juntan unos 6 cm: no dejes la mano en medio.`;
    const sobra = ['a4', 'a5'].map((h) => { try { return [h.toUpperCase(), Math.round(AS.bambuSobresale(m ? AS.bambuMedidas(M, ...m) : M, h) / 10)]; } catch { return [h, 0]; } }).filter((q) => q[1] > 0);
    $('#p2Sobra').textContent = (mini ? _t('En esta impresora solo cabe el A5. ') : '') + sobra.map(([h, c]) => _t`El ${h} sobresale ${c > 1 ? _t('unos ') : ''}${c} cm por delante de la cama: es normal, pero comprueba en el ensayo que no roza nada.`).join(' '); $('#p2Sobra').hidden = !$('#p2Sobra').textContent;
    p2Info();
  };
  const p2Op = () => ({ presion: num('#p2Fuerza', 0.3, 0, 1), vel: num('#p2Vel', 35, 10, 100), espera: +$('#p2Espera').value || 240, porColor: !!$('#p2Color').value });
  const p2Info = () => {
    if (step !== 3 || !pages.length) return;
    try {
      const h = $('#p2Hoja').value, M = p2M('ensayo'), p = AS.bambuPagina(pageOf('p2Page'), M, h);
      if (!p.length) return msg($('#p2Info'), _t('Esta página está vacía.'));
      const g = AS.bambuGcode(p, M, p2Op(), 'x');
      msg($('#p2Info'), _t`Unos ${Math.max(1, Math.round(g.segundos / 60))} minutos, ${g.trazos} trazos.` + (g.giro ? _t(' Tendrás que girar la hoja una vez.') : '') + (h === 'a5' ? _t(' En A5 la letra sale al 70 % de su tamaño.') : ''));
    } catch (err) { msg($('#p2Info'), err.message, 'err'); }
  };
  ['p2Page', 'p2Hoja', 'p2Color', 'p2Espera', 'p2Vel', 'p2Fuerza'].forEach((id) => $('#' + id).addEventListener('change', p2Info));
  $('#p2Modelo').addEventListener('change', (e) => { store.set('caligrabot.bambu', e.target.value); p2Pinta(); });
  ['p2Dx', 'p2Lado', 'p2Dy', 'p2Frente', 'p2Z'].forEach((id) => $('#' + id).addEventListener('change', () => {
    const m = p2Medidas(), M = B[$('#p2Modelo').value];
    if (!m) { store.del(p2Clave()); return p2Info(); }
    try { AS.bambuMedidas(M, ...m); } catch (err) { return msg($('#p2Info'), err.message, 'err'); }
    if (m.join() === [...M.boli, M.z].join() && M.medidas !== 'faltan') store.del(p2Clave()); else store.set(p2Clave(), JSON.stringify(m));
    p2Pinta();
  }));
  $('#p2MedFab').addEventListener('click', () => { store.del(p2Clave()); p2Pinta(); });
  p2Pinta();
  $$('[data-step="3"],[data-go="3"]').forEach((b) => b.addEventListener('click', () => setTimeout(p2Info, 50)));
  const p2Bajar = (btn, tipo) => busy(btn, () => p2Crear(tipo).catch((err) => { msg($('#p2Info'), err.message, 'err'); throw err; }));
  const p2Crear = async (tipo) => {
    const h = $('#p2Hoja').value, n = +$('#p2Page').value + 1, M = p2M(tipo);
    const p = tipo === 'marcas' ? AS.bambuMarcas(M, h) : AS.bambuPagina(pageOf('p2Page'), M, h);
    if (!p.length) throw new Error(_t('esta página está vacía.'));
    const titulo = tipo === 'marcas' ? _t`Marcas ${h.toUpperCase()}` : _t`${tipo === 'ensayo' ? _t('Ensayo sin boli') : _t('Escribir')} pagina ${n} ${h.toUpperCase()}`;
    const g = AS.bambuGcode(p, M, { ...p2Op(), aire: tipo === 'ensayo' }, titulo);
    const cual = { marcas: _t('2-marcas'), ensayo: _t('1-ensayo'), escribir: _t('3-escribir') }[tipo];
    AS.download(await AS.bambu3mf(g, p, M, titulo), `${M.clave}-${cual}-${h}${tipo === 'marcas' ? '' : _t`-pag${n}`}.gcode.3mf`);
  };
  $('#p2Ensayo').addEventListener('click', (e) => p2Bajar(e.target, 'ensayo'));
  $('#p2Marcas').addEventListener('click', (e) => p2Bajar(e.target, 'marcas'));
  $('#p2Escribir').addEventListener('click', (e) => p2Bajar(e.target, 'escribir'));

  $('#gcMode').addEventListener('change', (e) => {
    const servo = e.target.value === 'servo';
    $('#gcUp').value = servo ? 90 : 4;
    $('#gcDown').value = servo ? 30 : 0;
  });

  /* ================= animated cover ================= */
  const HERO = _t(`# Biología · La célula
Es la unidad básica de todos los seres vivos.
- Procariota: sin núcleo definido.
- Eucariota: con ==núcleo== y orgánulos.
> La mitocondria produce la **energía** (ATP).`);
  function hero() {
    const cv = $('#heroCanvas'), x = cv.getContext('2d');
    const hs = { W: 1000, H: 720, size: 36, lh: 1.72, imp: 0.5, slant: 0, color: '#1f3f9a', titleColor: '#c62f3a', accent: '#c62f3a', hlColor: '#ffd84a', paper: 'rayado', seed: 3, top: 34, margin: 112, marginR: 46, bottom: 10 };
    const p = AS.layout(HERO, hs, { glyphs: {} })[0];
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return x.drawImage(AS.renderPage(p, hs), 0, 0);
    const paper = AS.paper(hs), ink = AS.canvas(1000, 720), ix = ink.getContext('2d'), hl = AS.canvas(1000, 720), hx = hl.getContext('2d');
    let n = 0;
    const t0 = performance.now();
    const frame = () => {
      const goal = Math.min(p.items.length, Math.ceil((p.items.length * (performance.now() - t0)) / 3500));
      while (n < goal) AS.drawItem(ix, p.items[n++]);
      if (n >= p.items.length) { for (const h of p.hl) AS.drawHl(hx, h, hs.hlColor); }
      x.globalCompositeOperation = 'source-over';
      x.drawImage(paper, 0, 0);
      x.globalCompositeOperation = 'multiply';
      x.drawImage(hl, 0, 0);
      x.drawImage(ink, 0, 0);
      x.globalCompositeOperation = 'source-over';
      if (n < p.items.length) requestAnimationFrame(frame);
      else x.drawImage(AS.renderPage(p, hs), 0, 0);
    };
    frame();
  }

  /* ================= language ================= */
  {
    const b = $('#idioma'), otro = AS.idioma === 'es' ? 'en' : 'es';
    b.textContent = { en: 'English', es: 'Español' }[otro]; b.lang = otro;
    b.title = { en: 'Show the page in English', es: 'Ver la página en español' }[otro];
    b.addEventListener('click', () => {
      if (!$('#remember').checked && allGlyphs().length && !confirm(_t('Al cambiar de idioma la página se vuelve a cargar y perderás tu letra, porque no se guarda en este dispositivo. ¿Seguir?'))) return;
      store.set('caligrabot.idioma', otro); location.reload();
    });
  }

  /* ================= start-up ================= */
  (async () => {
    outputs();
    if (store.get(KEY_R) === '0') $('#remember').checked = false;
    try { await Promise.race([Promise.all([document.fonts.load("130px 'Caveat'"), document.fonts.load("600 130px 'Caveat'")]), new Promise((r) => setTimeout(r, 2500))]); } catch {}
    AS.resetDemo();
    hero();
    if ($('#remember').checked) {
      const saved = store.get(KEY);
      if (saved) { try { await deserialize(JSON.parse(saved)); AS.repasar(); } catch {} }
    }
    buildQueue();
    sizePad();
    renderFontGrid();
    comprobarIA().then((ok) => ok && retomar());
    window.addEventListener('resize', () => { if (Math.min(3, window.devicePixelRatio || 1) !== dpr) sizePad(); });
  })();
}
