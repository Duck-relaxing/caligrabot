/* Caligrabot · formatting bar, opening files and saved documents */
'use strict';
(function () {
  const AS = window.AS, $ = (s) => document.querySelector(s);

  /* ---------- formatting bar ---------- */
  const BOTONES = [
    [_t('Título'), 'linea', '# ', _t('Título grande subrayado')], [_t('Subtítulo'), 'linea', '## '], [_t('• Lista'), 'linea', '- '], [_t('1. Lista'), 'num', ''], [_t('☐ Tarea'), 'linea', '[ ] ', _t('Casilla. Con [x] sale marcada')], [_t('Recuadro'), 'linea', '> '],
    [_t('Subrayar'), 'rodea', '==', _t('Subrayador fosforito')], [_t('Color'), 'rodea', '**', _t('En el color de los títulos')], [_t('Tachar'), 'rodea', '~~'], [_t('Encima'), 'rodea', '^^', _t('Como una palabra olvidada')],
    [_t('Fórmula'), 'par$', '$', _t('Entre dólares: fracciones, raíces, potencias…')], ['x²', 'par', '^{'], ['x₂', 'par', '_{'], [_t('Centrar'), 'linea', ':c: '], [_t('Derecha'), 'linea', ':d: '], [_t('Línea'), 'suelto', '---'], [_t('Página nueva'), 'suelto', '===']
  ];
  const escribir = (t, a, b, texto, s0, s1) => {
    t.focus(); t.setSelectionRange(a, b);
    // this way Ctrl+Z works in the text box; if the browser doesn't support it, the text is changed directly
    let ok = false;
    try { ok = document.execCommand('insertText', false, texto); } catch {}
    if (!ok) { t.setRangeText(texto, a, b, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); }
    t.setSelectionRange(s0, s1);
  };
  const aplicar = (t, tipo, m) => {
    const v = t.value, a = t.selectionStart, b = t.selectionEnd, sel = v.slice(a, b);
    if (tipo === 'rodea' || tipo === 'par' || tipo === 'par$') {
      const fin = tipo === 'par' ? '}' : m, x = sel || (tipo === 'par' ? '2' : tipo === 'par$' ? '(a)/(b)' : 'texto');
      if (sel && v.slice(a - m.length, a) === m && v.slice(b, b + fin.length) === fin) return escribir(t, a - m.length, b + fin.length, sel, a - m.length, b - m.length); // remove
      return escribir(t, a, b, m + x + fin, a + m.length, a + m.length + x.length);
    }
    const i = v.lastIndexOf('\n', a - 1) + 1, f = v.indexOf('\n', b) < 0 ? v.length : v.indexOf('\n', b);
    if (tipo === 'suelto') { const x = (i === f ? '' : v.slice(i, f) + '\n') + m + '\n'; return escribir(t, i, f, x, i + x.length, i + x.length); }
    const marca = /^(#{1,2} |- |> |\[[ xX]\] |:[cd]: |\d{1,3}[.)] )/, L = v.slice(i, f).split('\n'), ya = tipo === 'linea' && L.every((l) => l.startsWith(m));
    const x = L.map((l, k) => { const limpio = l.replace(marca, ''); return ya ? limpio : (tipo === 'num' ? `${k + 1}. ` : m) + limpio; }).join('\n');
    escribir(t, i, f, x, L.length > 1 ? i : i + x.length, i + x.length);
  };

  /* ---------- opening Word (.docx), .txt and .md ---------- */
  const descomprimir = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
  const leerZip = async (buf, nombre) => {
    const v = new DataView(buf), u = new Uint8Array(buf);
    let e = u.length - 22;
    while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) return null;
    let p = v.getUint32(e + 16, true);
    for (let n = v.getUint16(e + 10, true); n > 0; n--) {
      const met = v.getUint16(p + 10, true), tam = v.getUint32(p + 20, true), ln = v.getUint16(p + 28, true), le = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true), des = v.getUint32(p + 42, true);
      if (new TextDecoder().decode(u.subarray(p + 46, p + 46 + ln)) === nombre) {
        const ini = des + 30 + v.getUint16(des + 26, true) + v.getUint16(des + 28, true), d = u.subarray(ini, ini + tam);
        return new TextDecoder().decode(met ? await descomprimir(d) : d);
      }
      p += 46 + ln + le + lc;
    }
    return null;
  };
  const deWord = async (buf) => {
    const xml = await leerZip(buf, 'word/document.xml');
    if (!xml) throw new Error(_t('No parece un documento de Word (.docx).'));
    const doc = new DOMParser().parseFromString(xml, 'application/xml'), W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main', at = (e, n) => e?.getAttributeNS(W, n) || '', uno = (e, n) => e?.getElementsByTagNameNS(W, n)[0];
    const out = [];
    let cont = 0;
    for (const p of doc.getElementsByTagNameNS(W, 'p')) {
      let t = '', abierto = '';
      const cerrar = (m) => { if (abierto !== m) { t += abierto + m; abierto = m; } };
      for (const r of p.getElementsByTagNameNS(W, 'r')) {
        const pr = uno(r, 'rPr'), si = (n) => { const q = uno(pr, n); return q && !['0', 'false', 'none'].includes(at(q, 'val')); };
        let s = '';
        for (const h of r.childNodes) { if (h.localName === 't') s += h.textContent; else if (h.localName === 'tab') s += ' '; else if (h.localName === 'br') s += '\n'; }
        if (!s) continue;
        const va = at(uno(pr, 'vertAlign'), 'val');
        if (va === 'superscript' || va === 'subscript') { cerrar(''); t += (va === 'superscript' ? '^{' : '_{') + s + '}'; continue; }
        cerrar(si('strike') ? '~~' : si('highlight') ? '==' : si('b') && s.trim() ? '**' : '');
        t += s;
      }
      cerrar('');
      t = t.replace(/\s+$/, '');
      const pp = uno(p, 'pPr'), est = at(uno(pp, 'pStyle'), 'val'), num = uno(pp, 'numPr'), jc = at(uno(pp, 'jc'), 'val'), limpio = t.replace(/\*\*/g, '');
      if (!t) { out.push(''); cont = 0; continue; }
      if (/^(t[ií]tulo1?|title|heading1|ttulo1?)$/i.test(est)) out.push('# ' + limpio);
      else if (/^(t[ií]tulo|heading|ttulo|subt)/i.test(est)) out.push('## ' + limpio);
      else if (num) out.push(/n[uú]m/i.test(est) ? `${++cont}. ${t}` : '- ' + t);
      else out.push((jc === 'center' ? ':c: ' : jc === 'right' || jc === 'end' ? ':d: ' : '') + t);
      if (!num) cont = 0;
    }
    return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
  };
  AS.leerTexto = async (f) => {
    if (f.size > 20e6) throw new Error(_t('El archivo es demasiado grande.'));
    if (/\.docx$/i.test(f.name)) return deWord(await f.arrayBuffer());
    if (/\.(doc|odt|pdf|rtf)$/i.test(f.name)) throw new Error(_t('Ese formato no lo puedo abrir. Guárdalo como .docx o .txt.'));
    const b = await f.arrayBuffer();
    try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
  };

  /* ---------- documents ---------- */
  const KEY = 'caligrabot.docs.v1';
  AS.iniciarTextos = ({ store, prefs, update, msg, puede }) => {
    const t = $('#text'), barra = $('#formato'), sel = $('#docSel');
    for (const [n, tipo, m, ayuda] of BOTONES) {
      const b = document.createElement('button');
      b.type = 'button'; b.textContent = n; b.title = ayuda || n;
      b.addEventListener('mousedown', (e) => e.preventDefault()); // keeps the selection
      b.addEventListener('click', () => aplicar(t, tipo, m));
      barra.append(b);
    }
    let docs = [];
    try { docs = JSON.parse(store.get(KEY)) || []; } catch {}
    if (!Array.isArray(docs) || !docs.length) docs = [{ id: 'd1', n: _t('Mis apuntes'), t: t.value }];
    let act = docs.find((d) => d.id === prefs.doc) || docs[0];
    if (prefs.text && act) act.t = t.value;
    else if (act) t.value = act.t;
    prefs.doc = act.id;
    let tG;
    const guardar = () => { clearTimeout(tG); tG = setTimeout(() => { if (puede() && !store.set(KEY, JSON.stringify(docs))) msg($('#docMsg'), _t('No queda espacio en este navegador: descarga tus textos o borra alguno.'), 'err'); }, 500); };
    const pintar = () => { sel.replaceChildren(...docs.map((d) => new Option(d.n, d.id, false, d === act))); $('#docDel').disabled = docs.length < 2; };
    const abrir = (d) => { act = d; prefs.doc = d.id; t.value = d.t; pintar(); update(); guardar(); };
    const cuenta = () => { const n = (t.value.match(/[\p{L}\p{N}]+/gu) || []).length; msg($('#docMsg'), _t`${n} ${n === 1 ? _t('palabra') : _t('palabras')}`); };
    t.addEventListener('input', () => { act.t = t.value; cuenta(); guardar(); });
    sel.addEventListener('change', () => { abrir(docs.find((d) => d.id === sel.value)); cuenta(); });
    const nuevo = (n, x) => { const d = { id: 'd' + Date.now().toString(36) + docs.length, n: n.slice(0, 60), t: x }; docs.push(d); abrir(d); cuenta(); };
    $('#docNew').addEventListener('click', () => { const n = prompt(_t('Nombre del documento'), _t`Apuntes ${docs.length + 1}`); if (n && n.trim()) { nuevo(n.trim(), ''); t.focus(); } });
    $('#docRen').addEventListener('click', () => { const n = prompt(_t('Nombre del documento'), act.n); if (n && n.trim()) { act.n = n.trim().slice(0, 60); pintar(); guardar(); } });
    $('#docDel').addEventListener('click', () => { if (docs.length > 1 && confirm(_t`¿Borrar «${act.n}»? No se puede deshacer.`)) { const i = docs.indexOf(act); docs.splice(i, 1); abrir(docs[Math.max(0, i - 1)]); cuenta(); } });
    $('#docOpen').addEventListener('change', async (e) => {
      const f = e.target.files[0];
      e.target.value = '';
      if (!f) return;
      try { const x = await AS.leerTexto(f); if (!x.trim()) throw new Error(_t('Ese archivo no tiene texto.')); nuevo(f.name.replace(/\.[^.]+$/, ''), x); msg($('#docMsg'), _t`Abierto «${f.name}».`, 'ok'); } catch (err) { msg($('#docMsg'), err.message || _t('No se pudo abrir.'), 'err'); }
    });
    pintar(); cuenta();
    // adds a piece at the end, in its own paragraph (can be undone with Ctrl+Z)
    AS.meterTexto = (x) => { const v = t.value, a = v.replace(/\s+$/, '').length, s = (a ? '\n\n' : '') + x + '\n'; escribir(t, a, v.length, s, a + s.length, a + s.length); t.scrollTop = t.scrollHeight; };
    AS.nombreDoc = () => act.n;
    AS.olvidarDocs = () => store.del(KEY);
    AS.guardarDocs = guardar;
  };
})();
