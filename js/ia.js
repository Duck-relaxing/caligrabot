/* Caligrabot · ventana para elegir qué IA lee tu letra. Las claves van directas a tu PC y no vuelven a la página */
'use strict';
(function () {
  const AS = window.AS;
  const el = (t, p = {}, ...h) => { const e = Object.assign(document.createElement(t), p); e.append(...h); return e; };
  const IAS = [
    ['ollama', 'En este PC (Ollama)', 'Gratis y nada sale de tu ordenador. Puedes usar otros modelos que vean imágenes: escríbelos separados por comas, el mejor primero.'],
    ['claude', 'Claude', 'Con una clave de la API, que se crea en platform.claude.com. Se paga por uso, aparte de la suscripción de Claude.'],
    ['openai', 'ChatGPT (OpenAI)', 'Con una clave de la API, que se crea en platform.openai.com. Se paga por uso, aparte de la suscripción de ChatGPT.'],
    ['codex', 'Codex', 'Usa el programa Codex instalado en este PC, con la sesión que hayas iniciado en él («codex login»). Gasta de tu cuota de Codex. No hace falta clave.'],
    ['otro', 'Otro servicio', 'Cualquiera compatible con OpenAI: LM Studio, OpenRouter, vLLM… El modelo tiene que poder ver imágenes.']
  ];
  AS.iniciarIA = ({ api, alCambiar }) => {
    let d = null;
    const mandar = (ruta, dato) => api(ruta, { method: 'POST', body: JSON.stringify(dato || {}) });
    const montar = (v) => {
      d?.remove();
      d = el('dialog', { className: 'dlg ia' });
      d.setAttribute('aria-label', 'Elegir la IA que lee tu letra');
      const x = el('button', { type: 'button', className: 'dlg-x', textContent: '✕', ariaLabel: 'Cerrar' });
      x.addEventListener('click', () => d.close());
      const fin = el('p', { className: 'msg' }), marcas = {}, datos = {};
      fin.setAttribute('role', 'status');
      const tarjetas = IAS.map(([t, n, txt]) => {
        const c = (marcas[t] = el('input', { type: 'checkbox', checked: v.usar.includes(t) })), campos = el('div', { className: 'ia-c' }), sal = el('p', { className: 'msg' });
        sal.setAttribute('role', 'status');
        const lista = el('datalist', { id: 'ia-l-' + t });
        const campo = (rot, p) => { const i = el('input', { type: 'text', autocomplete: 'off', spellcheck: false, ...p }); i.setAttribute('autocapitalize', 'off'); campos.append(el('label', { className: 'field' }, rot, i)); return i; };
        const url = t === 'otro' && campo('Dirección', { value: v.otro.url, placeholder: 'http://localhost:1234/v1' });
        let quitar = false, clave = null;
        if (v[t].hayClave !== undefined) {
          clave = campo(t === 'otro' ? 'Clave (si la pide)' : 'Clave de la API', { type: 'password', autocomplete: 'new-password', placeholder: v[t].hayClave === 'guardada' ? 'Guardada. Escribe otra para cambiarla' : v[t].hayClave ? 'Se usa la de las variables de este PC' : 'Pégala aquí' });
          if (v[t].hayClave === 'guardada') { const b = el('button', { type: 'button', className: 'btn ghost-dark', textContent: 'Borrar la clave guardada' }); b.addEventListener('click', () => { quitar = true; clave.value = ''; clave.placeholder = 'Se borrará al guardar'; }); campos.append(b); }
        }
        const mod = campo(t === 'ollama' ? 'Modelos' : 'Modelo', { value: t === 'ollama' ? v.ollama.modelos.join(', ') : v[t].modelo, placeholder: t === 'codex' ? 'Vacío: el que uses normalmente' : '' });
        if (t !== 'ollama') mod.setAttribute('list', lista.id);
        datos[t] = () => ({ ...(t === 'ollama' ? { modelos: mod.value.split(',').map((s) => s.trim()).filter(Boolean) } : { modelo: mod.value.trim() }), ...(url ? { url: url.value.trim() } : {}), ...(clave && (clave.value.trim() || quitar) ? { clave: clave.value.trim() } : {}) });
        const pr = el('button', { type: 'button', className: 'btn ghost-dark', textContent: 'Guardar datos y comprobar' });
        pr.addEventListener('click', async () => {
          pr.disabled = true; sal.className = 'msg'; sal.textContent = 'Comprobando…';
          try {
            await mandar('ia', { [t]: datos[t]() });
            const r = await mandar('ia/probar/' + t);
            lista.replaceChildren(...r.modelos.map((m) => el('option', { value: m })));
            const mios = t === 'ollama' ? datos[t]().modelos : [mod.value.trim()].filter(Boolean), faltan = r.modelos.length ? mios.filter((m) => !r.modelos.includes(m) && !r.modelos.includes(m + ':latest')) : [];
            sal.className = 'msg ' + (faltan.length ? 'err' : 'ok');
            sal.textContent = r.texto + (faltan.length ? ` Pero no encuentro ${faltan.join(' ni ')}.` : '') + (faltan.length && r.modelos.length ? ` Hay: ${r.modelos.slice(0, 12).join(', ')}${r.modelos.length > 12 ? '…' : ''}` : '');
          } catch (e) { sal.className = 'msg err'; sal.textContent = e.message; }
          pr.disabled = false;
        });
        campos.append(lista, el('div', { className: 'row' }, pr), sal);
        const ver = () => { campos.hidden = !c.checked; };
        c.addEventListener('change', ver); ver();
        return el('section', { className: 'ia-t' }, el('label', { className: 'ia-n' }, c, el('b', { textContent: n })), el('p', { className: 'hint', textContent: txt }), campos);
      });
      const g = el('button', { type: 'button', className: 'btn', textContent: 'Guardar' });
      g.addEventListener('click', async () => {
        g.disabled = true;
        try {
          const usar = IAS.map(([t]) => t).filter((t) => marcas[t].checked);
          await mandar('ia', { usar, ...Object.fromEntries(usar.map((t) => [t, datos[t]()])) });
          d.close(); alCambiar();
        } catch (e) { fin.className = 'msg err'; fin.textContent = e.message; }
        g.disabled = false;
      });
      d.append(el('div', { className: 'dlg-cab' }, el('h3', { textContent: '¿Qué IA lee tu letra?' }), x),
        el('p', { className: 'hint', textContent: 'Con una basta. Si marcas varias, todas leen y se comparan entre sí: suele salir mejor, pero tarda y gasta más.' }),
        el('p', { className: 'ia-ojo', textContent: 'Menos la de este PC, todas funcionan por internet: los renglones de tus fotos se mandan a esa empresa.' }),
        ...tarjetas, el('div', { className: 'rs-pie' }, fin, g));
      document.body.append(d);
    };
    AS.abrirIA = async () => { montar(await api('ia')); d.showModal(); };
  };
})();
