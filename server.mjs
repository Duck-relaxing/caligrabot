// Caligrabot · local server
// Serves the site to your network (phone included) and reads your handwriting. By default it does so on your own PC and nothing leaves
// it; only if you choose Claude, ChatGPT, Codex or another service are the lines in your photos sent to them.
//
//   node server.mjs
//
// Optional variables: PORT (8767), HOST (0.0.0.0; use 127.0.0.1 to keep everyone else on your network out),
// OLLAMA_URL (http://127.0.0.1:11434), CALIGRABOT_MODELOS (Ollama models separated by commas),
// ANTHROPIC_API_KEY and OPENAI_API_KEY (if you'd rather not save the keys from the site).

import http from 'node:http';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Trabajos } from './motor/trabajo.mjs';
import { Ajustes, Lectores, TIPOS } from './motor/ia.mjs';
import './js/idioma.js'; // the messages in this window follow the computer's language
import './js/en.js';

const { AS, _t } = globalThis;

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8767;
const HOST = process.env.HOST || '0.0.0.0';
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' };

const ajustes = new Ajustes(process.env.AJUSTES_IA || path.join(here, 'ajustes-ia.json')), lectores = new Lectores(ajustes);
const trabajos = new Trabajos(process.env.TRABAJOS || path.join(here, 'trabajos'), lectores);

/* does the request come from this very PC? (and not from another site pretending to be it) */
const esteEquipo = (req) => /^(::1|::ffff:127\.|127\.)/.test(req.socket.remoteAddress || '') && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host || '');

const json = (res, code, obj) => {
  res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(typeof obj === 'string' || Buffer.isBuffer(obj) ? obj : JSON.stringify(obj));
};
const cuerpo = (req, limite) => new Promise((ok, mal) => {
  const p = []; let n = 0;
  req.on('data', (d) => { n += d.length; if (n > limite) { mal(new Error('Foto demasiado grande.')); req.destroy(); } else p.push(d); });
  req.on('end', () => ok(Buffer.concat(p))); req.on('error', mal);
});
const publico = (t) => ({ id: t.id, creado: t.creado, estado: t.estado, texto: t.texto, aviso: t.aviso || '', avance: t.avance, fotos: t.fotos.length, gasto: t.gasto || 0 });

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) {
      // only the site itself can send things (not another page open in the browser)
      const o = req.headers.origin;
      if (o && new URL(o).host !== req.headers.host) return json(res, 403, { error: 'Origen no permitido.' });
      if (url.pathname === '/api/estado') return json(res, 200, { ...(await lectores.estado()), configurable: esteEquipo(req) });
      // choosing the AI and entering keys: only from the PC itself
      if (url.pathname.startsWith('/api/ia')) {
        if (!esteEquipo(req)) return json(res, 403, { error: 'Esto solo se puede cambiar desde el propio PC, en http://localhost:' + PORT });
        if (url.pathname === '/api/ia' && req.method === 'GET') return json(res, 200, ajustes.publico());
        if (url.pathname === '/api/ia' && req.method === 'POST') { ajustes.guardar(JSON.parse((await cuerpo(req, 20000)).toString('utf8'))); return json(res, 200, ajustes.publico()); }
        const p = url.pathname.match(/^\/api\/ia\/probar\/(\w+)$/);
        if (p && TIPOS.includes(p[1]) && req.method === 'POST') { await cuerpo(req, 1000); return json(res, 200, await lectores.probar(p[1])); }
        return json(res, 405, { error: 'Petición no válida.' });
      }
      // the list of scans can only be seen from the PC itself
      if (url.pathname === '/api/trabajos' && req.method === 'GET') {
        return json(res, 200, esteEquipo(req) ? [...trabajos.lista.values()].map(publico) : []);
      }
      if (url.pathname === '/api/trabajo' && req.method === 'POST') { let d = {}; try { d = JSON.parse((await cuerpo(req, 1000)).toString('utf8')) || {}; } catch {} return json(res, 200, publico(trabajos.crear(d.idioma))); }
      const m = url.pathname.match(/^\/api\/trabajo\/([0-9a-f-]{36})(?:\/(foto|empezar|reintentar|resultado))?$/), t = m && trabajos.lista.get(m[1]);
      if (!t) return json(res, 404, { error: 'Ese escaneo ya no existe.' });
      if (m[2] === 'foto' && req.method === 'POST') {
        const q = url.searchParams, px = await cuerpo(req, 16.1e6);
        trabajos.subir(t, { w: +q.get('w'), h: +q.get('h'), nombre: q.get('nombre') }, px);
        return json(res, 200, publico(t));
      }
      if (m[2] === 'empezar' && req.method === 'POST') { trabajos.empezar(t); return json(res, 200, publico(t)); }
      if (m[2] === 'reintentar' && req.method === 'POST') { trabajos.reintentar(t); return json(res, 200, publico(t)); }
      if (m[2] === 'resultado' && req.method === 'GET') return t.estado === 'listo' ? json(res, 200, trabajos.resultado(t)) : json(res, 409, { error: 'Aún no ha terminado.' });
      if (!m[2] && req.method === 'GET') return json(res, 200, publico(t));
      if (!m[2] && req.method === 'DELETE') { trabajos.borrar(t); return json(res, 200, { ok: true }); }
      return json(res, 405, { error: 'Petición no válida.' });
    }
    // site files (only the ones the page uses)
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
    if (!(rel === 'index.html' || /^(css|js|js\/bambu)\/[\w-][\w.-]*$/.test(rel))) { res.writeHead(404); return res.end('No encontrado'); }
    const data = await fs.readFile(path.join(here, rel));
    res.writeHead(200, { 'content-type': MIME[path.extname(rel)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(data);
  } catch (err) {
    if (err.code === 'ENOENT') { res.writeHead(404); return res.end('No encontrado'); }
    console.error('[error]', err.message);
    if (!res.headersSent) json(res, 400, { error: err.message });
  }
});
process.on('unhandledRejection', (e) => console.error('[uncaught]', e?.message || e));

server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? _t`Ya hay algo funcionando en el puerto ${PORT}: probablemente la web ya está abierta.` : e.message);
  process.exit(1);
});
server.listen(PORT, HOST, async () => {
  const ips = Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal).map((i) => i.address);
  console.log(`Caligrabot: http://localhost:${PORT}`);
  if (HOST === '0.0.0.0') for (const ip of ips) console.log(_t`  desde el móvil: http://${ip}:${PORT}`);
  const e = await lectores.estado();
  console.log(e.abriendo ? _t('Abriendo Ollama…') : e.ok ? _t`Lectura lista con ${e.modelos.join(' + ')}.` : _t`Aviso: ${AS.delServidor(e.motivo)}`);
  trabajos.mover(); // carries on with whatever was left half done
});
