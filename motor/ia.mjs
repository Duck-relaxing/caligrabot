// Caligrabot · quién lee la letra. Todas las IA contestan a lo mismo: «lee estas imágenes».
//
//   ollama  modelos en este PC (lo normal: gratis y nada sale del ordenador)
//   claude  API de Claude, con clave de https://platform.claude.com
//   openai  API de OpenAI, con clave de https://platform.openai.com
//   codex   programa Codex instalado en este PC, con la cuenta con la que se haya iniciado sesión en él
//   otro    cualquier servicio compatible con «chat/completions» (LM Studio, OpenRouter, vLLM…)
//
// Los ajustes y las claves se guardan solo en este PC, en ajustes-ia.json (fuera de git), y nunca se
// devuelven a la página.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { preguntar, pedirOllama, abrirOllama } from './ollama.mjs';

const CLAUDE = (process.env.CLAUDE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
const OPENAI = (process.env.OPENAI_URL || 'https://api.openai.com/v1').replace(/\/$/, '');
const LOCALES = (process.env.CALIGRABOT_MODELOS || 'qwen3-vl:8b-instruct,gemma4:12b').split(',').map((s) => s.trim()).filter(Boolean);
// el orden cuenta: ante la duda manda la primera lectura
export const TIPOS = ['claude', 'openai', 'codex', 'otro', 'ollama'];
const INICIAL = {
  usar: ['ollama'],
  ollama: { modelos: LOCALES }, claude: { clave: '', modelo: 'claude-opus-5-6' }, openai: { clave: '', modelo: 'gpt-6.1-terra' },
  codex: { modelo: '' }, otro: { url: '', clave: '', modelo: '' }
};
const MODELO = /^[\w.:/@+-]{1,120}$/; // sin espacios ni comillas: también viaja en una orden de Codex

const fallo = (tipo, msg, mas = {}) => Object.assign(new Error(msg), { tipo }, mas);
// problemas que no se arreglan esperando: hay que avisar a la persona
const parar = (msg) => fallo('parar', msg, { parar: true });

/* ---------- ajustes ---------- */
export class Ajustes {
  constructor(archivo) {
    this.archivo = archivo; this.v = structuredClone(INICIAL);
    try { this.mezclar(JSON.parse(fs.readFileSync(archivo, 'utf8'))); } catch (e) { if (e.code !== 'ENOENT') console.error('[ajustes de IA] no se pueden leer:', e.message); }
  }
  mezclar(n) {
    const v = structuredClone(this.v), txt = (x, m = 300) => String(x ?? '').trim().slice(0, m);
    if (Array.isArray(n.usar)) v.usar = TIPOS.filter((t) => n.usar.includes(t));
    if (Array.isArray(n.ollama?.modelos)) v.ollama.modelos = [...new Set(n.ollama.modelos.map((m) => txt(m, 120)).filter(Boolean))].slice(0, 4);
    for (const t of ['claude', 'openai', 'codex', 'otro']) if (typeof n[t]?.modelo === 'string') v[t].modelo = txt(n[t].modelo, 120);
    if (typeof n.otro?.url === 'string') {
      const u = txt(n.otro.url).replace(/\/+$/, '');
      // con otra dirección, la clave guardada ya no vale: no se manda a un sitio distinto
      if (u !== v.otro.url && typeof n.otro.clave !== 'string') v.otro.clave = '';
      v.otro.url = u;
    }
    for (const t of ['claude', 'openai', 'otro']) if (typeof n[t]?.clave === 'string') v[t].clave = txt(n[t].clave);
    for (const m of [...v.ollama.modelos, v.claude.modelo, v.openai.modelo, v.codex.modelo, v.otro.modelo]) if (m && !MODELO.test(m)) throw new Error(`«${m.slice(0, 40)}» no parece el nombre de un modelo.`);
    for (const t of ['claude', 'openai', 'otro']) if (/[^\x21-\x7e]/.test(v[t].clave)) throw new Error('Esa clave tiene caracteres raros. Vuelve a copiarla.');
    if (v.otro.url) {
      let u; try { u = new URL(v.otro.url); } catch { throw new Error('La dirección del servicio no es válida.'); }
      const cerca = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[::1\])/.test(u.hostname);
      if (u.protocol !== 'https:' && !(u.protocol === 'http:' && cerca)) throw new Error('La dirección tiene que empezar por https:// (o ser de tu propia red).');
    }
    if (!v.ollama.modelos.length) v.ollama.modelos = [...LOCALES];
    this.v = v;
  }
  guardar(n) {
    const antes = this.v;
    this.mezclar(n);
    if (!this.v.usar.length) { this.v = antes; throw new Error('Marca al menos una IA para leer tu letra.'); }
    fs.writeFileSync(this.archivo + '.tmp', JSON.stringify(this.v, null, 2), { mode: 0o600 });
    fs.renameSync(this.archivo + '.tmp', this.archivo);
  }
  clave(t) { return this.v[t].clave || (t === 'claude' ? process.env.ANTHROPIC_API_KEY : t === 'openai' ? process.env.OPENAI_API_KEY : '') || ''; }
  /* lo que se puede enseñar en la página: las claves, nunca */
  publico() {
    const v = structuredClone(this.v);
    for (const t of ['claude', 'openai', 'otro']) { const propia = !!v[t].clave; delete v[t].clave; v[t].hayClave = propia ? 'guardada' : this.clave(t) ? 'entorno' : ''; }
    return v;
  }
}

/* ---------- preguntar por internet ---------- */
async function pedir(quien, url, { cabeceras = {}, body, ms = 180000 } = {}) {
  let r, t;
  try {
    r = await fetch(url, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...cabeceras }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms), redirect: 'error' });
    t = await r.text();
  } catch { throw fallo('red', `No consigo conectar con ${quien.replace(/^El/, 'el')}.`); }
  let d = null; try { d = JSON.parse(t); } catch {}
  if (r.ok) { if (!d) throw fallo('red', `${quien} ha contestado algo que no entiendo.`); return d; }
  const e = d?.error || {}, msg = String(e.message || (typeof d?.error === 'string' ? d.error : '') || t).replace(/\s+/g, ' ').slice(0, 220), cod = [e.code, e.type, e.details?.error_code].join(' ');
  if (r.status === 401 || r.status === 403) throw parar(`${quien} no acepta la clave: revísala en «Elegir la IA»`);
  if (r.status === 402 || /insufficient_quota|billing|credit_balance|spend_limit|usage_limit/.test(cod) || (r.status === 400 && /credit balance|usage limits/i.test(msg))) throw parar(`Tu cuenta de ${quien.replace(/^El /, 'ese ')} no tiene saldo o ha llegado a su límite`);
  if (r.status === 404) throw parar(`${quien} no tiene ese modelo o la dirección no es correcta`);
  if (r.status === 429 || r.status === 408 || r.status === 409 || r.status >= 500) {
    const s = Number(r.headers.get('retry-after'));
    throw fallo('limite', `${quien} está ocupado.`, { esperar: s > 0 ? Math.min(s, 300) : 0 });
  }
  throw fallo('mal', `${quien} no ha aceptado la petición (${r.status}): ${msg}`, { detalle: msg });
}
/* algunos modelos no admiten ciertos extras: si se quejan de uno, se quita y no se vuelve a mandar */
const sinExtra = new Map();
async function conExtras(id, extras, enviar) {
  if (!sinExtra.has(id)) sinExtra.set(id, new Set());
  const no = sinExtra.get(id);
  for (;;) {
    const si = extras.filter((x) => !no.has(x.n));
    try { return await enviar(new Set(si.map((x) => x.n))); } catch (e) {
      const x = e.tipo === 'mal' && si.find((q) => q.re.test(e.detalle));
      if (!x) { if (e.tipo === 'mal') e.parar = true; throw e; }
      no.add(x.n);
    }
  }
}

const UNO = { type: 'object', properties: { texto: { type: 'string', description: 'Lo que está escrito en la imagen' } }, required: ['texto'], additionalProperties: false };
const SOLO_JSON = '\n\nContesta solo con un JSON de esta forma: {"texto": "…"}';
/* saca el texto de la respuesta; null si no vale */
function leerTexto(s) {
  s = String(s || '');
  for (const c of [s, s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)]) { try { const t = JSON.parse(c).texto; if (typeof t === 'string') return /(.{6,}?)\1{3,}/.test(t) ? null : t.trim(); } catch {} }
  return null;
}

const cabClaude = (clave) => ({ 'x-api-key': clave, 'anthropic-version': '2026-10-21' });
async function conClaude(aj, modelo, prompt, img, gasto) {
  const clave = aj.clave('claude');
  if (!clave) throw parar('Falta la clave de Claude: ponla en «Elegir la IA»');
  const d = await conExtras('claude:' + modelo, [{ n: 'fallbacks', re: /fallback/i }, { n: 'effort', re: /effort/i }, { n: 'format', re: /output_config|schema|format/i }], (x) => pedir('Claude', CLAUDE + '/v1/messages', {
    cabeceras: { ...cabClaude(clave), ...(x.has('fallbacks') ? { 'anthropic-beta': 'server-side-fallback-2026-07-01' } : {}) },
    body: {
      model: modelo, max_tokens: 4096, // sitio de sobra para lo que piense antes de contestar
      ...(x.has('fallbacks') ? { fallbacks: 'default' } : {}),
      output_config: x.has('effort') || x.has('format') ? { ...(x.has('effort') ? { effort: 'low' } : {}), ...(x.has('format') ? { format: { type: 'json_schema', schema: UNO } } : {}) } : undefined,
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: img } }, { type: 'text', text: prompt + (x.has('format') ? '' : SOLO_JSON) }] }]
    }
  }));
  gasto(d.usage?.input_tokens, d.usage?.output_tokens);
  if (d.stop_reason !== 'end_turn') return null; // negativa, corte o respuesta sin la forma pedida
  return leerTexto((d.content || []).filter((c) => c.type === 'text').at(-1)?.text);
}

async function conOpenAI(aj, modelo, prompt, img, gasto) {
  const clave = aj.clave('openai');
  if (!clave) throw parar('Falta la clave de OpenAI: ponla en «Elegir la IA»');
  const d = await conExtras('openai:' + modelo, [{ n: 'effort', re: /reasoning|effort/i }], (x) => pedir('OpenAI', OPENAI + '/responses', {
    cabeceras: { authorization: 'Bearer ' + clave },
    body: {
      model: modelo, store: false, max_output_tokens: 4096, ...(x.has('effort') ? { reasoning: { effort: 'low' } } : {}),
      text: { format: { type: 'json_schema', name: 'lectura', schema: UNO, strict: true } },
      input: [{ role: 'user', content: [{ type: 'input_text', text: prompt }, { type: 'input_image', image_url: 'data:image/png;base64,' + img, detail: 'high' }] }]
    }
  }));
  gasto(d.usage?.input_tokens, d.usage?.output_tokens);
  if (d.status && d.status !== 'completed') return null;
  return leerTexto((d.output || []).filter((o) => o.type === 'message').flatMap((o) => o.content || []).filter((c) => c.type === 'output_text').map((c) => c.text).join(''));
}

async function conOtro(aj, modelo, prompt, img, gasto) {
  const { url } = aj.v.otro, clave = aj.clave('otro');
  if (!url || !modelo) throw parar('Faltan la dirección o el modelo del otro servicio: ponlos en «Elegir la IA»');
  const d = await conExtras('otro:' + url + modelo, [{ n: 'format', re: /response_format|json_schema|schema|format/i }, { n: 'tope', re: /max_completion_tokens/i }], (x) => pedir('El servicio', url + '/chat/completions', {
    cabeceras: clave ? { authorization: 'Bearer ' + clave } : {}, ms: 600000, // puede ser un modelo local lento
    body: {
      model: modelo, ...(x.has('tope') ? { max_completion_tokens: 4096 } : {}),
      ...(x.has('format') ? { response_format: { type: 'json_schema', json_schema: { name: 'lectura', schema: UNO, strict: true } } } : {}),
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt + SOLO_JSON }, { type: 'image_url', image_url: { url: 'data:image/png;base64,' + img } }] }]
    }
  }));
  gasto(d.usage?.prompt_tokens, d.usage?.completion_tokens);
  return leerTexto(d.choices?.[0]?.message?.content);
}

/* ---------- Codex: un programa de este PC. Se le pasan varias imágenes de una vez, porque arrancarlo cuesta ---------- */
const WIN = process.platform === 'win32';
function codex(args, { entrada = '', cwd, ms }) {
  return new Promise((ok, mal) => {
    // en Windows puede ser codex.cmd y necesita la consola; los argumentos son siempre nuestros y sin espacios
    const p = WIN ? spawn(['codex', ...args].join(' '), { cwd, shell: true, windowsHide: true }) : spawn('codex', args, { cwd });
    let sal = '', tarde = false;
    const suma = (d) => { sal = (sal + d).slice(-6000); };
    const reloj = setTimeout(() => { tarde = true; if (WIN) spawn('taskkill', ['/T', '/F', '/PID', String(p.pid)], { windowsHide: true, stdio: 'ignore' }); else p.kill('SIGKILL'); }, ms);
    p.stdout.on('data', suma); p.stderr.on('data', suma); p.stdin.on('error', () => {});
    p.on('error', () => { clearTimeout(reloj); mal(parar('No encuentro Codex en este PC: instálalo e inicia sesión con «codex login»')); });
    p.on('close', (c) => { clearTimeout(reloj); tarde ? mal(fallo('red', 'Codex tarda demasiado.')) : ok({ c, sal }); });
    p.stdin.end(entrada);
  });
}
const noEsta = (r) => r.c === 127 || (WIN && /not recognized|no se reconoce|9009/i.test(r.sal)) || r.c === 9009;
async function conCodex(modelo, prompt, imgs) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'caligrabot-'));
  try {
    imgs.forEach((s, i) => fs.writeFileSync(path.join(dir, `${i + 1}.png`), Buffer.from(s, 'base64')));
    fs.writeFileSync(path.join(dir, 'forma.json'), JSON.stringify({ type: 'object', properties: { textos: { type: 'array', items: { type: 'string' }, description: `${imgs.length} textos, uno por imagen y en el mismo orden` } }, required: ['textos'], additionalProperties: false }));
    const args = ['exec', '--skip-git-repo-check', '--ephemeral', '--sandbox', 'read-only', '--output-schema', 'forma.json', '--output-last-message', 'sale.json', ...(modelo ? ['--model', modelo] : []), ...imgs.flatMap((_, i) => ['--image', `${i + 1}.png`]), '-'];
    const entrada = `Te adjunto ${imgs.length} imagen(es) independientes, en orden. No uses herramientas ni busques nada: solo míralas. Para cada una por separado:\n\n${prompt}\n\nDevuelve en «textos» exactamente ${imgs.length} elemento(s), uno por imagen y en el mismo orden (texto vacío si no hay nada legible).`;
    const r = await codex(args, { entrada, cwd: dir, ms: 600000 });
    if (noEsta(r)) throw parar('No encuentro Codex en este PC: instálalo e inicia sesión con «codex login»');
    let L = null; try { L = JSON.parse(fs.readFileSync(path.join(dir, 'sale.json'), 'utf8')).textos; } catch {}
    if (Array.isArray(L) && L.length === imgs.length && L.every((s) => typeof s === 'string')) return L.map((s) => s.trim());
    if (/not logged in|codex login|401 unauthorized|sign in/i.test(r.sal)) throw parar('Codex no tiene la sesión iniciada: ejecuta «codex login» en una ventana de comandos');
    if (/usage limit|quota|billing/i.test(r.sal)) throw parar('Has llegado al límite de uso de Codex');
    if (/model.{0,60}(not supported|not found|does not exist)/i.test(r.sal)) throw parar('Codex no puede usar ese modelo');
    if (r.c && imgs.length === 1) throw fallo('red', 'Codex ha fallado.');
    return null; // número de textos equivocado o respuesta rara
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

/* ---------- lo que usa el resto ---------- */
const NOMBRES = { claude: 'Claude', openai: 'ChatGPT', codex: 'Codex', otro: 'otro servicio' };
const partir = (id) => { const i = id.indexOf('|'); return i < 0 ? ['ollama', id] : [id.slice(0, i), id.slice(i + 1)]; };
export const nombre = (id) => { const [t, m] = partir(id); return NOMBRES[t] || (/qwen/i.test(m) ? 'Qwen' : /gemma/i.test(m) ? 'Gemma' : m.split(':')[0]); };
export const esLocal = (id) => partir(id)[0] === 'ollama';
/* cuántas imágenes por pregunta y cuántas preguntas a la vez */
export const ritmo = (id) => ({ ollama: { lote: 1, juntas: 1 }, claude: { lote: 1, juntas: 4 }, openai: { lote: 1, juntas: 4 }, codex: { lote: 8, juntas: 1 }, otro: { lote: 1, juntas: 1 } })[partir(id)[0]];

export class Lectores {
  constructor(ajustes) { this.aj = ajustes; }
  /* las IA elegidas, la más fiable primero: ['claude|claude-opus-5-6', 'qwen3-vl:8b-instruct', …] */
  async lista() {
    const { v } = this.aj, out = [];
    for (const t of v.usar) {
      if (t !== 'ollama') { out.push(`${t}|${v[t].modelo}`); continue; }
      const have = new Set(((await pedirOllama('/api/tags', null, 5000)).models || []).flatMap((m) => [m.name, m.model]));
      out.push(...v.ollama.modelos.filter((m) => have.has(m) || have.has(m + ':latest')));
    }
    return out;
  }
  async estado() {
    const { v } = this.aj, fuera = v.usar.filter((t) => t !== 'ollama'), base = (ids) => ({ modelos: ids.map(nombre), fuera: fuera.map((t) => NOMBRES[t]) });
    for (const t of ['claude', 'openai']) if (v.usar.includes(t) && !this.aj.clave(t)) return { ok: false, ...base([]), motivo: `falta la clave de ${NOMBRES[t]}` };
    if (v.usar.includes('otro') && !(v.otro.url && v.otro.modelo)) return { ok: false, ...base([]), motivo: 'faltan los datos del otro servicio' };
    try {
      const l = await this.lista();
      if (v.usar.includes('ollama') && !l.some(esLocal)) return { ok: false, ...base([]), motivo: `falta el modelo de lectura en Ollama (ollama pull ${v.ollama.modelos[0]})` };
      return { ok: true, ...base(l) };
    } catch {
      abrirOllama();
      return { ok: true, ...base([...fuera.map((t) => t + '|'), ...v.ollama.modelos]), abriendo: true }; // los trabajos esperan a que esté listo
    }
  }
  /* imgs en base64 → un texto por imagen (null si no ha dado nada válido) */
  async leer(id, prompt, imgs, op, gasto = () => {}) {
    const [t, m] = partir(id);
    if (t === 'ollama') return [await preguntar(m, prompt, imgs[0], op)];
    if (t === 'codex') {
      const L = await conCodex(m, prompt, imgs);
      if (L) return L;
      if (imgs.length === 1) return [null];
      const k = imgs.length >> 1; // se ha liado con tantas: por mitades
      return [...(await this.leer(id, prompt, imgs.slice(0, k), op, gasto)), ...(await this.leer(id, prompt, imgs.slice(k), op, gasto))];
    }
    const f = { claude: conClaude, openai: conOpenAI, otro: conOtro }[t];
    return Promise.all(imgs.map(async (img) => { const r = await f(this.aj, m, prompt, img, gasto); return r === null ? f(this.aj, m, prompt, img, gasto) : r; }));
  }
  /* comprueba de verdad que una IA contesta, y qué modelos ofrece */
  async probar(t) {
    if (t === 'ollama') { const L = ((await pedirOllama('/api/tags', null, 5000)).models || []).map((m) => m.name); return { modelos: L, texto: L.length ? 'Ollama funciona.' : 'Ollama funciona, pero no tiene ningún modelo.' }; }
    if (t === 'codex') {
      const r = await codex(['login', 'status'], { cwd: os.tmpdir(), ms: 30000 });
      if (noEsta(r)) throw parar('No encuentro Codex en este PC');
      if (r.c) throw parar('Codex está instalado, pero sin sesión: ejecuta «codex login» en una ventana de comandos');
      return { modelos: [], texto: 'Codex está instalado y con la sesión iniciada.' };
    }
    if (t === 'claude') {
      const clave = this.aj.clave('claude'); if (!clave) throw parar('Falta la clave de Claude');
      const d = await pedir('Claude', CLAUDE + '/v1/models?limit=100', { cabeceras: cabClaude(clave), ms: 20000 });
      return { modelos: (d.data || []).map((m) => m.id), texto: 'Claude acepta tu clave.' };
    }
    if (t === 'openai') {
      const clave = this.aj.clave('openai'); if (!clave) throw parar('Falta la clave de OpenAI');
      const d = await pedir('OpenAI', OPENAI + '/models', { cabeceras: { authorization: 'Bearer ' + clave }, ms: 20000 });
      return { modelos: (d.data || []).map((m) => m.id).filter((m) => /^(gpt|o\d)/.test(m) && !/audio|realtime|image|tts|transcribe|search|instruct|embedding/.test(m)), texto: 'OpenAI acepta tu clave.' };
    }
    if (t === 'otro') {
      const { url } = this.aj.v.otro, clave = this.aj.clave('otro'); if (!url) throw parar('Falta la dirección del servicio');
      const d = await pedir('El servicio', url + '/models', { cabeceras: clave ? { authorization: 'Bearer ' + clave } : {}, ms: 20000 });
      return { modelos: (d.data || []).map((m) => m.id).filter(Boolean).slice(0, 400), texto: 'El servicio contesta.' };
    }
    throw new Error('No conozco esa IA.');
  }
}
