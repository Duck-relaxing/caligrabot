/* Caligrabot · window for choosing which AI reads the handwriting. Keys go straight to the user's PC and never come back to the page */
'use strict';
(function () {
  const AS = window.AS;
  const el = (t, p = {}, ...h) => { const e = Object.assign(document.createElement(t), p); e.append(...h); return e; };
  const IAS = [
    ['ollama', _t('En este PC (Ollama)'), _t('Gratis y nada sale de tu ordenador. Puedes usar otros modelos que vean imágenes: escríbelos separados por comas, el mejor primero.')],
    ['claude', _t('Claude'), _t('Con una clave de la API, que se crea en platform.claude.com. Se paga por uso, aparte de la suscripción de Claude.')],
    ['openai', _t('ChatGPT (OpenAI)'), _t('Con una clave de la API, que se crea en platform.openai.com. Se paga por uso, aparte de la suscripción de ChatGPT.')],
    ['codex', _t('Codex'), _t('Usa el programa Codex instalado en este PC, con la sesión que hayas iniciado en él («codex login»). Gasta de tu cuota de Codex. No hace falta clave.')],
    ['otro', _t('Otro servicio'), _t('Cualquiera compatible con OpenAI: LM Studio, OpenRouter, vLLM… El modelo tiene que poder ver imágenes.')]
  ];
  AS.iniciarIA = ({ api, alCambiar }) => {
    let d = null;
    const mandar = (ruta, dato) => api(ruta, { method: 'POST', body: JSON.stringify(dato || {}) });
    const montar = (v) => {
      d?.remove();
      d = el('dialog', { className: 'dlg ia' });
      d.setAttribute('aria-label', _t('Elegir la IA que lee tu letra'));
      const x = el('button', { type: 'button', className: 'dlg-x', textContent: '✕', ariaLabel: _t('Cerrar') });
      x.addEventListener('click', () => d.close());
      const fin = el('p', { className: 'msg' }), marcas = {}, datos = {};
      fin.setAttribute('role', 'status');
      const tarjetas = IAS.map(([t, n, txt]) => {
        const c = (marcas[t] = el('input', { type: 'checkbox', checked: v.usar.includes(t) })), campos = el('div', { className: 'ia-c' }), sal = el('p', { className: 'msg' });
        sal.setAttribute('role', 'status');
        const lista = el('datalist', { id: 'ia-l-' + t });
        const campo = (rot, p) => { const i = el('input', { type: 'text', autocomplete: 'off', spellcheck: false, ...p }); i.setAttribute('autocapitalize', 'off'); campos.append(el('label', { className: 'field' }, rot, i)); return i; };
        const url = t === 'otro' && campo(_t('Dirección'), { value: v.otro.url, placeholder: 'http://localhost:1234/v1' });
        let quitar = false, clave = null;
        if (v[t].hayClave !== undefined) {
          clave = campo(t === 'otro' ? _t('Clave (si la pide)') : _t('Clave de la API'), { type: 'password', autocomplete: 'new-password', placeholder: v[t].hayClave === 'guardada' ? _t('Guardada. Escribe otra para cambiarla') : v[t].hayClave ? _t('Se usa la de las variables de este PC') : _t('Pégala aquí') });
          if (v[t].hayClave === 'guardada') { const b = el('button', { type: 'button', className: 'btn ghost-dark', textContent: _t('Borrar la clave guardada') }); b.addEventListener('click', () => { quitar = true; clave.value = ''; clave.placeholder = _t('Se borrará al guardar'); }); campos.append(b); }
        }
        const mod = campo(t === 'ollama' ? _t('Modelos') : _t('Modelo'), { value: t === 'ollama' ? v.ollama.modelos.join(', ') : v[t].modelo, placeholder: t === 'codex' ? _t('Vacío: el que uses normalmente') : '' });
        if (t !== 'ollama') mod.setAttribute('list', lista.id);
        datos[t] = () => ({ ...(t === 'ollama' ? { modelos: mod.value.split(',').map((s) => s.trim()).filter(Boolean) } : { modelo: mod.value.trim() }), ...(url ? { url: url.value.trim() } : {}), ...(clave && (clave.value.trim() || quitar) ? { clave: clave.value.trim() } : {}) });
        const pr = el('button', { type: 'button', className: 'btn ghost-dark', textContent: _t('Guardar datos y comprobar') });
        pr.addEventListener('click', async () => {
          pr.disabled = true; sal.className = 'msg'; sal.textContent = _t('Comprobando…');
          try {
            await mandar('ia', { [t]: datos[t]() });
            const r = await mandar('ia/probar/' + t);
            lista.replaceChildren(...r.modelos.map((m) => el('option', { value: m })));
            const mios = t === 'ollama' ? datos[t]().modelos : [mod.value.trim()].filter(Boolean), faltan = r.modelos.length ? mios.filter((m) => !r.modelos.includes(m) && !r.modelos.includes(m + ':latest')) : [];
            sal.className = 'msg ' + (faltan.length ? 'err' : 'ok');
            sal.textContent = AS.delServidor(r.texto) + (faltan.length ? _t` Pero no encuentro ${faltan.join(_t(' ni '))}.` : '') + (faltan.length && r.modelos.length ? _t` Hay: ${r.modelos.slice(0, 12).join(', ')}${r.modelos.length > 12 ? '…' : ''}` : '');
          } catch (e) { sal.className = 'msg err'; sal.textContent = e.message; }
          pr.disabled = false;
        });
        campos.append(lista, el('div', { className: 'row' }, pr), sal);
        const ver = () => { campos.hidden = !c.checked; };
        c.addEventListener('change', ver); ver();
        return el('section', { className: 'ia-t' }, el('label', { className: 'ia-n' }, c, el('b', { textContent: n })), el('p', { className: 'hint', textContent: txt }), campos);
      });
      const g = el('button', { type: 'button', className: 'btn', textContent: _t('Guardar') });
      g.addEventListener('click', async () => {
        g.disabled = true;
        try {
          const usar = IAS.map(([t]) => t).filter((t) => marcas[t].checked);
          await mandar('ia', { usar, ...Object.fromEntries(usar.map((t) => [t, datos[t]()])) });
          d.close(); alCambiar();
        } catch (e) { fin.className = 'msg err'; fin.textContent = e.message; }
        g.disabled = false;
      });
      d.append(el('div', { className: 'dlg-cab' }, el('h3', { textContent: _t('¿Qué IA lee tu letra?') }), x),
        el('p', { className: 'hint', textContent: _t('Con una basta. Si marcas varias, todas leen y se comparan entre sí: suele salir mejor, pero tarda y gasta más.') }),
        el('p', { className: 'ia-ojo', textContent: _t('Menos la de este PC, todas funcionan por internet: los renglones de tus fotos se mandan a esa empresa.') }),
        ...tarjetas, el('div', { className: 'rs-pie' }, fin, g));
      document.body.append(d);
    };
    AS.abrirIA = async () => { montar(await api('ia')); d.showModal(); };
  };
})();
