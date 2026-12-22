// Caligrabot · fail-safe conversation with Ollama: it retries, starts it if it is closed
// and, if there isn't enough graphics memory, moves part of the model (or all of it) to the processor. Slower, but it finishes.
import { spawn } from 'node:child_process';

export const OLLAMA = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');
export const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export async function pedirOllama(ruta, body, ms) {
  let r;
  try {
    r = await fetch(OLLAMA + ruta, { method: body ? 'POST' : 'GET', body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(ms) });
  } catch (err) {
    const e = new Error(err.name === 'TimeoutError' ? 'Ollama tarda demasiado.' : 'Ollama no está abierto.');
    e.tipo = err.name === 'TimeoutError' ? 'lento' : 'cerrado';
    throw e;
  }
  const t = await r.text();
  if (!r.ok) {
    const e = new Error(`Ollama respondió con un error (${r.status}): ${t.slice(0, 160)}`);
    e.tipo = /out of memory|cudaMalloc|unable to allocate|requires more system memory|failed to allocate/i.test(t) ? 'memoria' : r.status === 404 ? 'falta' : /repeat limit|aborted/i.test(t) ? 'bucle' : 'otro';
    throw e;
  }
  try { return JSON.parse(t); } catch { const e = new Error('Respuesta cortada de Ollama.'); e.tipo = 'otro'; throw e; }
}

let ultimo = 0;
/* if Ollama is closed on this PC, opens it (at most once a minute) */
export function abrirOllama() {
  if (process.env.OLLAMA_URL || Date.now() - ultimo < 60000) return;
  ultimo = Date.now();
  try { const p = spawn('ollama', ['serve'], { detached: true, stdio: 'ignore', windowsHide: true }); p.on('error', () => {}); p.unref(); } catch {}
}
export async function soltarModelos() {
  try { const { models = [] } = await pedirOllama('/api/ps', null, 5000); for (const m of models) await pedirOllama('/api/generate', { model: m.name, keep_alive: 0 }, 15000).catch(() => {}); } catch {}
}

/* One question with an image. Returns the text of the requested field, or null if the model gives nothing valid.
   PC problems (closed, out of memory) don't give up here: they throw an error and the job decides. */
const capas = new Map(); // model → layers on the graphics card when it doesn't fit whole
export async function preguntar(modelo, prompt, imagen, { max = 140, tokens = 260 } = {}) {
  const format = { type: 'object', properties: { texto: { type: 'string', maxLength: max } }, required: ['texto'] };
  for (let intento = 0; intento < 3; intento++) {
    const options = { temperature: intento ? 0.2 + 0.2 * intento : 0, num_ctx: 4096, num_predict: tokens };
    if (intento) options.repeat_penalty = 1.2;
    if (capas.has(modelo)) options.num_gpu = capas.get(modelo);
    try {
      const r = await pedirOllama('/api/chat', { model: modelo, stream: false, think: false, keep_alive: '10m', format, options, messages: [{ role: 'user', content: prompt, images: [imagen] }] }, capas.has(modelo) ? 900000 : 300000);
      const s = String(r.message?.content || '');
      let t;
      try { t = JSON.parse(s).texto; } catch { try { t = JSON.parse(s.slice(s.indexOf('{'), s.lastIndexOf('}') + 1)).texto; } catch { continue; } }
      if (typeof t !== 'string' || /(.{6,}?)\1{3,}/.test(t)) continue; // repetition loop
      return t.trim();
    } catch (e) {
      if (e.tipo === 'bucle' || e.tipo === 'otro' || e.tipo === 'lento') continue;
      if (e.tipo === 'memoria') { const c = capas.get(modelo); capas.set(modelo, c === undefined ? 24 : c > 10 ? 10 : 0); await soltarModelos(); }
      throw e;
    }
  }
  return null;
}
export const usoReducido = (m) => capas.get(m);
