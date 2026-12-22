/* Caligrabot · custom cross-outs and doodles: draw them, scan them, or start from a ready-made one and change it.
   A custom one: { id, n, clase:'tach'|'dib', p (weight), modo, nat, alt, gr, tr:[[[x,y]…]], img:{src,x,y,w,h} }
   Cross-out: x from 0 to 1 is the word and y is in letter heights from the line. Doodle: everything between -1 and 1. */
'use strict';
(function () {
  const AS = window.AS;
  const el = (tag, props = {}, ...hijos) => { const e = Object.assign(document.createElement(tag), props); e.append(...hijos); return e; };
  const MAX = 30, num = (v, a, b, d) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.max(a, Math.min(b, +v)) : d);
  const r3 = (v) => Math.round(v * 1000) / 1000;

  AS.limpiarPropios = (l) => (Array.isArray(l) ? l : []).slice(0, MAX).map((p) => {
    if (!p || typeof p !== 'object') return null;
    const tr = (Array.isArray(p.tr) ? p.tr : []).slice(0, 400).map((s) => (Array.isArray(s) ? s : []).slice(0, 4000).filter((q) => Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])).map(([x, y]) => [num(x, -3, 4, 0), num(y, -3, 3, 0)])).filter((s) => s.length > 1);
    const i = p.img, img = i && typeof i.src === 'string' && /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(i.src) && i.src.length < 400000 ? { src: i.src, x: num(i.x, -3, 3, 0), y: num(i.y, -3, 3, -0.6), w: num(i.w, 0.02, 5, 1), h: num(i.h, 0.02, 5, 0.6) } : null;
    if (!tr.length && !img) return null;
    return { id: /^[\w-]{1,24}$/.test(p.id) ? p.id : Math.random().toString(36).slice(2, 10), n: String(p.n || _t('Mío')).slice(0, 40), clase: p.clase === 'dib' ? 'dib' : 'tach', p: num(p.p, 0, 100, 25), modo: p.modo === 'repite' ? 'repite' : 'estira', nat: num(p.nat, 0.3, 12, 3), alt: num(p.alt, 20, 300, 100), gr: num(p.gr, 20, 400, 100), tr, img };
  }).filter(Boolean);
  /* loads the scanned images; until then that cross-out only uses its lines */
  AS.prepararPropios = (l) => Promise.all(l.map(async (p) => {
    if (!p.img || p._c) return;
    const im = new Image();
    im.src = p.img.src;
    try { await im.decode(); } catch { p.img = null; return; }
    const c = AS.canvas(im.naturalWidth, im.naturalHeight);
    c.getContext('2d').drawImage(im, 0, 0);
    Object.defineProperty(p, '_c', { value: c, configurable: true });
  }));
  // anything starting with _ is a cache: it isn't saved
  AS.guardable = (l) => l.map((p) => Object.fromEntries(Object.entries(p).filter(([k]) => k[0] !== '_')));

  /* draws a custom one (or one of the normal cross-outs) in a small preview */
  AS.vistaTachon = (cv, tipo, propio, X = AS.XDEF, semilla = 5) => {
    const x = cv.getContext('2d'), W = cv.width, H = cv.height, dib = propio?.clase === 'dib';
    x.clearRect(0, 0, W, H); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
    const em = H * 0.62, y = H * 0.74, x0 = W * 0.13, x1 = W * 0.87, rnd = AS.mulberry(semilla);
    let items = [];
    if (dib) {
      const q = Math.min(W, H) * 0.42, cx = W / 2, cy = H / 2;
      if (propio._c) items.push({ t: 'im', p: propio, x: cx + propio.img.x * q, y: cy + propio.img.y * q, w: propio.img.w * q, h: propio.img.h * q, color: '#1f3f9a', a: 1 });
      items.push(...propio.tr.map((s) => ({ t: 'line', pts: s.map(([a, b]) => [cx + a * q, cy + b * q]), w: (H * 0.035 * propio.gr) / 100, color: '#1f3f9a' })));
    } else {
      x.fillStyle = '#8b93a5'; x.font = `${H * 0.62}px Caveat, cursive`; x.textAlign = 'center';
      x.fillText('palabra', W / 2, y, x1 - x0);
      items = propio ? AS.tachonPropio(propio, x0, x1, y, em, rnd, X, { color: '#1f3f9a', a: 1, w: em * 0.08 * (X.tGros / 100) }) : AS.tachon(tipo, x0, x1, y, em, rnd, X).map((q) => ({ t: 'line', pts: q.pts, w: em * q.w * (X.tGros / 100), color: '#1f3f9a' }));
    }
    items.forEach((it) => AS.drawItem(x, it, {}));
  };

  /* ---------- scanning: separates the drawings in a photo of a white sheet ---------- */
  AS.recortarDibujos = (src) => {
    const G = AS.grayOf(src, 1600), { w, h } = G, r = AS.normalize(G.g, w, h, Math.max(48, Math.round(w / 10))), bin = new Uint8Array(w * h);
    for (let i = 0; i < w * h; i++) bin[i] = r[i] < 0.66 ? 1 : 0;
    const { comps } = AS.components(bin, w, h), borde = (c) => (c.x0 <= 2 || c.y0 <= 2 || c.x1 >= w - 3 || c.y1 >= h - 3) && (c.x1 - c.x0 > w * 0.25 || c.y1 - c.y0 > h * 0.25 || c.area > w * h * 0.004);
    let L = comps.filter((c) => c.area > 14 && !borde(c)).map((c) => ({ ...c, n: 1 }));
    // joins what is close together: a cross-out can have several strokes
    const d = w * 0.022;
    for (let cambio = true; cambio; ) {
      cambio = false;
      fuera: for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
        const a = L[i], b = L[j];
        if (Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1) > d || Math.max(a.y0, b.y0) - Math.min(a.y1, b.y1) > d) continue;
        L[i] = { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1), area: a.area + b.area };
        L.splice(j, 1); cambio = true; break fuera;
      }
    }
    L = L.filter((c) => c.area > 90 && c.x1 - c.x0 > w * 0.02).sort((a, b) => b.area - a.area).slice(0, 24).sort((a, b) => a.y0 - b.y0 || a.x0 - b.x0);
    return L.map((c) => {
      const p = 3, X = Math.max(0, c.x0 - p), Y = Math.max(0, c.y0 - p), W = Math.min(w, c.x1 + p) - X, H = Math.min(h, c.y1 + p) - Y, k = Math.min(1, 420 / W, 300 / H);
      const a = AS.alphaCanvas(W, H, (x, y) => AS.inkAlpha(r[(y + Y) * w + x + X]));
      const o = AS.canvas(W * k, H * k), x = o.getContext('2d');
      x.imageSmoothingQuality = 'high'; x.drawImage(a, 0, 0, o.width, o.height);
      return o;
    });
  };

  /* ---------- drawing window ---------- */
  const NAT = 3.1; // width of the sample word, in letter heights
  AS.editarPropio = (p, clase, alGuardar, base) => {
    clase = p?.clase || clase;
    const dib = clase === 'dib', d = el('dialog', { className: 'dlg pr' }), W = dib ? 420 : 720, H = dib ? 420 : 300, cv = el('canvas', { width: W, height: H, className: 'pr-cv' });
    // from the screen to drawing coordinates and back
    const em = dib ? 180 : 150, ox = dib ? W / 2 : (W - NAT * em) / 2, oy = dib ? H / 2 : H * 0.68, ux = dib ? em : NAT * em;
    const aD = ([x, y]) => [(x - ox) / ux, (y - oy) / em], aP = ([x, y]) => [ox + x * ux, oy + y * em];
    const t = p ? { ...AS.guardable([p])[0], tr: p.tr.map((s) => s.map((q) => q.slice())), img: p.img && { ...p.img } } : { id: Math.random().toString(36).slice(2, 10), n: dib ? _t('Mi garabato') : _t('Mi tachón'), clase, p: 25, modo: 'estira', nat: NAT, alt: 100, gr: 100, tr: [], img: null };
    let capa = p?._c ? AS.canvas(p._c.width, p._c.height) : null, modo = 'boli', cur = null, goma = 26;
    if (capa) capa.getContext('2d').drawImage(p._c, 0, 0);
    if (base) t.tr = AS.tachon(base, 0, NAT, 0, 1, AS.mulberry(Math.floor(Math.random() * 1e6))).map((q) => q.pts.map(([x, y]) => [x / NAT, y]));
    const pasos = [], foto = () => { pasos.push({ tr: t.tr.map((s) => s.slice()), img: t.img && { ...t.img }, capa: capa && copia(capa) }); if (pasos.length > 40) pasos.shift(); };
    const copia = (c) => { const o = AS.canvas(c.width, c.height); o.getContext('2d').drawImage(c, 0, 0); return o; };
    const pintar = () => {
      const x = cv.getContext('2d');
      x.fillStyle = '#fff'; x.fillRect(0, 0, W, H);
      x.strokeStyle = '#a9c4e8'; x.lineWidth = 1;
      if (!dib) {
        x.beginPath(); x.moveTo(0, oy); x.lineTo(W, oy); x.stroke();
        x.fillStyle = '#c3c9d5'; x.font = `${em * 1.05}px Caveat, cursive`; x.textAlign = 'center';
        x.fillText('palabra', W / 2, oy, NAT * em);
      } else { x.setLineDash([4, 5]); x.strokeRect(ox - em, oy - em, em * 2, em * 2); x.setLineDash([]); }
      x.fillStyle = x.strokeStyle = '#1f3f9a';
      if (capa && t.img) {
        const c = copia(capa), y = c.getContext('2d'), [a, b] = aP([t.img.x, t.img.y]);
        y.globalCompositeOperation = 'source-in'; y.fillStyle = '#1f3f9a'; y.fillRect(0, 0, c.width, c.height);
        x.drawImage(c, a, b, t.img.w * ux, t.img.h * em);
      }
      x.lineCap = x.lineJoin = 'round'; x.lineWidth = (em * (dib ? 0.045 : 0.08) * t.gr) / 100;
      for (const s of cur ? [...t.tr, cur] : t.tr) { x.beginPath(); s.forEach((q, i) => { const [a, b] = aP(q); i ? x.lineTo(a, b) : x.moveTo(a, b); }); x.stroke(); }
      bD.disabled = !pasos.length;
      ok.disabled = !t.tr.length && !t.img;
    };
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [((e.clientX - r.left) * W) / r.width, ((e.clientY - r.top) * H) / r.height]; };
    const borrar = (q) => {
      const R = goma / 2, sale = [];
      for (const s of t.tr) {
        // cuts the stroke where the eraser passes
        let v = [];
        for (let i = 0; i < s.length; i++) {
          const a = aP(s[i]), fuera = Math.hypot(a[0] - q[0], a[1] - q[1]) > R;
          // long segments: the middle is checked too
          if (fuera && v.length) {
            const b = aP(v[v.length - 1]), L2 = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2, k = L2 ? Math.max(0, Math.min(1, ((q[0] - b[0]) * (a[0] - b[0]) + (q[1] - b[1]) * (a[1] - b[1])) / L2)) : 0, mx = b[0] + (a[0] - b[0]) * k, my = b[1] + (a[1] - b[1]) * k, dd = Math.hypot(mx - q[0], my - q[1]);
            if (dd < R) { const L = Math.sqrt(L2), corte = Math.sqrt(R * R - dd * dd) / L, p0 = Math.max(0, k - corte), p1 = Math.min(1, k + corte); v.push(aD([b[0] + (a[0] - b[0]) * p0, b[1] + (a[1] - b[1]) * p0])); if (v.length > 1) sale.push(v); v = [aD([b[0] + (a[0] - b[0]) * p1, b[1] + (a[1] - b[1]) * p1])]; }
          }
          if (fuera) v.push(s[i]); else { if (v.length > 1) sale.push(v); v = []; }
        }
        if (v.length > 1) sale.push(v);
      }
      t.tr = sale;
      if (capa && t.img) {
        const x = capa.getContext('2d'), [a, b] = aP([t.img.x, t.img.y]), kx = capa.width / (t.img.w * ux), ky = capa.height / (t.img.h * em);
        x.save(); x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.ellipse((q[0] - a) * kx, (q[1] - b) * ky, R * kx, R * ky, 0, 0, 7); x.fill(); x.restore();
      }
    };
    let ult = null;
    cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); foto(); ult = pos(e); if (modo === 'boli') cur = [aD(ult)]; else if (modo === 'goma') borrar(ult); pintar(); });
    cv.addEventListener('pointermove', (e) => {
      if (!ult) return;
      for (const ev of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
        const q = pos(ev);
        if (modo === 'boli') { if (Math.hypot(q[0] - ult[0], q[1] - ult[1]) > 1.6) { cur.push(aD(q)); ult = q; } }
        else if (modo === 'goma') { const n = Math.max(1, Math.ceil(Math.hypot(q[0] - ult[0], q[1] - ult[1]) / (goma * 0.35))); for (let i = 1; i <= n; i++) borrar([ult[0] + ((q[0] - ult[0]) * i) / n, ult[1] + ((q[1] - ult[1]) * i) / n]); ult = q; }
        else { const dx = (q[0] - ult[0]) / ux, dy = (q[1] - ult[1]) / em; t.tr = t.tr.map((s) => s.map(([x, y]) => [x + dx, y + dy])); if (t.img) { t.img.x += dx; t.img.y += dy; } ult = q; }
      }
      pintar();
    });
    const fin = () => { if (cur) { if (cur.length === 1) cur.push([cur[0][0] + 0.002, cur[0][1]]); t.tr.push(cur); cur = null; } ult = null; pintar(); };
    cv.addEventListener('pointerup', fin); cv.addEventListener('pointercancel', fin);

    const btn = (x, f, cl = 'btn ghost-dark') => { const b = el('button', { type: 'button', className: cl, textContent: x }); b.onclick = f; return b; };
    const modos = { boli: btn(_t('Dibujar'), () => poner('boli')), goma: btn(_t('Goma'), () => poner('goma')), mover: btn(_t('Mover'), () => poner('mover')) };
    const poner = (m) => { modo = m; for (const k in modos) modos[k].setAttribute('aria-pressed', k === m); cv.style.cursor = m === 'mover' ? 'move' : 'crosshair'; };
    const bD = btn(_t('↶ Deshacer'), () => { const q = pasos.pop(); if (!q) return; t.tr = q.tr; t.img = q.img; capa = q.capa; pintar(); });
    const bV = btn(_t('Vaciar'), () => { foto(); t.tr = []; t.img = null; capa = null; pintar(); });
    const info = el('p', { className: 'msg', role: 'status' }), hallados = el('div', { className: 'pr-h' });
    const file = el('input', { type: 'file', accept: 'image/*' }), lF = el('label', { className: 'btn ghost-dark file-btn' }, _t('Escanear una foto'), file);
    const poner1 = (c) => {
      foto();
      capa = c;
      const pr = c.width / c.height;
      if (dib) { const w = pr > 1 ? 2 : 2 * pr, h = w / pr; t.img = { x: -w / 2, y: -h / 2, w, h }; }
      else { const h = Math.max(0.1, Math.min(1, NAT / pr)); t.img = { x: 0, y: -0.27 - h / 2, w: 1, h }; }
      t.tr = [];
      pintar();
    };
    file.onchange = async () => {
      const f = file.files[0];
      file.value = '';
      if (!f) return;
      info.className = 'msg'; info.textContent = _t('Buscando dibujos en la foto…');
      try {
        const c = await AS.fileToCanvas(f), l = AS.recortarDibujos(c);
        if (!l.length) throw new Error(_t('No he encontrado nada. Hazlos en una hoja blanca, separados entre sí, y con buena luz.'));
        info.textContent = l.length > 1 ? _t`He encontrado ${l.length}. Toca el que quieras usar${alGuardar.varios ? _t(', o añádelos todos') : ''}.` : _t('Listo. Puedes retocarlo.');
        hallados.replaceChildren(...(l.length > 1 ? l.map((q) => { const b = btn('', () => poner1(copia(q)), 'pr-m'); b.append(q); b.setAttribute('aria-label', _t('Usar este')); return b; }) : []));
        if (l.length > 1 && alGuardar.varios) hallados.append(btn(_t`Añadir los ${l.length}`, () => {
          alGuardar.varios(l.map((q, i) => { poner1(copia(q)); return empaquetar(`${t.n} ${i + 1}`, true); }));
          d.close();
        }, 'btn'));
        poner1(copia(l[0]));
      } catch (err) { info.className = 'msg err'; info.textContent = err.message || _t('No se pudo leer la foto.'); }
    };
    const rango = (x, a, b, v, f) => { const i = el('input', { type: 'range', min: a, max: b, value: v }), o = el('output', { textContent: v + ' %' }); i.oninput = () => { o.textContent = i.value + ' %'; f(+i.value); pintar(); }; return el('label', { className: 'ed-l' }, x + ' ', o, i); };
    const nom = el('input', { type: 'text', maxLength: 40, value: t.n, className: 'pr-n' });
    const sel = el('select', {}, new Option(_t('Se estira hasta taparla'), 'estira'), new Option(_t('Se repite el dibujo'), 'repite'));
    sel.value = t.modo; sel.onchange = () => (t.modo = sel.value);
    /* ready to save: rounded coordinates and the image cropped to its ink */
    const empaquetar = (n, nuevo) => {
      const o = { ...t, n: n.trim() || t.n, id: nuevo ? Math.random().toString(36).slice(2, 10) : t.id, tr: t.tr.map((s) => s.map(([x, y]) => [r3(x), r3(y)])), img: t.img && capa ? { src: capa.toDataURL('image/png'), x: r3(t.img.x), y: r3(t.img.y), w: r3(t.img.w), h: r3(t.img.h) } : null };
      if (dib) {
        // the doodle is centred and fitted to its box
        const pt = [...o.tr.flat(), ...(o.img ? [[o.img.x, o.img.y], [o.img.x + o.img.w, o.img.y + o.img.h]] : [])], X = pt.map((q) => q[0]), Y = pt.map((q) => q[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), e = Math.max(...Y), k = 2 / Math.max(b - a, e - c, 0.05), mx = (a + b) / 2, my = (c + e) / 2;
        o.tr = o.tr.map((s) => s.map(([x, y]) => [r3((x - mx) * k), r3((y - my) * k)]));
        if (o.img) Object.assign(o.img, { x: (o.img.x - mx) * k, y: (o.img.y - my) * k, w: o.img.w * k, h: o.img.h * k });
      }
      return o;
    };
    const ok = btn(_t('Guardar'), () => { alGuardar(empaquetar(nom.value)); d.close(); }, 'btn');
    const cab = el('div', { className: 'dlg-cab' }, el('h3', { textContent: (p ? _t('Editar ') : _t('Crear ')) + (dib ? _t('garabato') : _t('tachón')) }), btn('✕', () => d.close(), 'dlg-x'));
    const barra = el('div', { className: 'ed-h' }, ...Object.values(modos), bD, bV, lF);
    if (!dib) {
      const s = el('select', { ariaLabel: _t('Partir de un tachón hecho') }, new Option(_t('Partir de uno hecho…'), ''), ...AS.TACHONES.map(([k, n]) => new Option(n, k)));
      s.onchange = () => { if (!s.value) return; foto(); capa = null; t.img = null; t.tr = AS.tachon(s.value, 0, NAT, 0, 1, AS.mulberry(Math.floor(Math.random() * 1e6))).map((q) => q.pts.map(([x, y]) => [x / NAT, y])); s.value = ''; pintar(); };
      barra.append(s);
    }
    const rG = el('input', { type: 'range', min: 8, max: 90, value: goma });
    rG.oninput = () => (goma = +rG.value);
    d.append(cab, el('p', { className: 'hint', textContent: dib ? _t('Dibuja dentro del cuadro. Saldrá en los márgenes cuando actives los garabatos.') : _t('Tacha la palabra como lo harías tú. Se adaptará al largo de cada palabra.') }), barra, cv, info, hallados,
      el('div', { className: 'pr-o' }, el('label', { className: 'ed-l' }, _t('Nombre '), nom), el('label', { className: 'ed-l' }, _t('Tamaño de la goma '), rG), rango(_t('Grosor de lo dibujado'), 20, 400, t.gr, (v) => (t.gr = v)), rango(dib ? _t('Tamaño') : _t('Altura al usarlo'), 20, 300, t.alt, (v) => (t.alt = v)), ...(dib ? [] : [el('label', { className: 'ed-l' }, _t('En palabras largas '), sel)])),
      el('div', { className: 'row' }, ok, btn(_t('Cancelar'), () => d.close())));
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
    poner('boli'); pintar();
    return { t, poner1, empaquetar };
  };
})();
