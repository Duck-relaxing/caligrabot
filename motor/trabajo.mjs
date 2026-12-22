// Caligrabot · trabajos de escaneo. Todo el progreso va a disco: si se corta algo, sigue donde iba.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { randomUUID } from 'node:crypto';
import { Worker } from 'node:worker_threads';
import { abrirOllama, espera } from './ollama.mjs';
import { nombre, esLocal, ritmo } from './ia.mjs';

const LEER = `La imagen es un solo renglón de unos apuntes escritos a mano en español por un estudiante.

Transcribe exactamente lo que está escrito, carácter por carácter, tal como lo escribió la persona:
- Respeta mayúsculas y minúsculas, tildes, la ñ, los números y los signos de puntuación.
- No corrijas la ortografía y no añadas nada que no esté escrito.
- Omite tachones. Si no hay texto legible, devuelve el texto vacío.`;
const LETRA = `La imagen es un solo carácter escrito a mano por una persona que escribe en español: una letra (mayúscula o minúscula, con su tilde si la lleva), un número o un signo de puntuación.

Responde solo con ese carácter. Si no se distingue o hay más de uno, responde "?".`;

export class Trabajos {
  constructor(dir, lectores) {
    this.dir = dir; this.lectores = lectores; this.lista = new Map(); this.activo = null;
    this.pausa = [5, 10, 20, 30, 60];
    fs.mkdirSync(dir, { recursive: true });
    for (const id of fs.readdirSync(dir)) {
      try {
        const t = JSON.parse(fs.readFileSync(path.join(dir, id, 'trabajo.json'), 'utf8'));
        if (Date.now() - t.creado > 14 * 864e5) { fs.rmSync(path.join(dir, id), { recursive: true, force: true }); continue; }
        this.lista.set(id, t);
      } catch {}
    }
  }
  ruta(t, ...f) { return path.join(this.dir, t.id, ...f); }
  // escribe en un archivo aparte y lo cambia de golpe: un corte de luz no deja nada a medias
  escribir(t, nombre, dato) { const f = this.ruta(t, nombre); fs.writeFileSync(f + '.tmp', dato); fs.renameSync(f + '.tmp', f); }
  guardar(t) { if (this.lista.has(t.id)) this.escribir(t, 'trabajo.json', JSON.stringify(t)); }

  crear() {
    if (this.lista.size >= 20) throw new Error('Hay demasiados escaneos guardados.');
    const t = { id: randomUUID(), creado: Date.now(), estado: 'subiendo', fotos: [], texto: 'Subiendo fotos…', avance: 0 };
    fs.mkdirSync(this.ruta(t), { recursive: true });
    this.lista.set(t.id, t); this.guardar(t);
    return t;
  }
  subir(t, { w, h, nombre }, px) {
    if (t.estado !== 'subiendo' || t.fotos.length >= 10) throw new Error('No se pueden añadir más fotos.');
    if (!(w >= 50 && h >= 50 && w <= 4000 && h <= 4000) || px.length !== w * h) throw new Error('Foto no válida.');
    const n = t.fotos.length;
    this.escribir(t, `foto${n}.gz`, zlib.gzipSync(px, { level: 1 }));
    t.fotos.push({ w, h, nombre: String(nombre || 'foto').slice(0, 80) });
    this.guardar(t);
  }
  empezar(t) { if (t.estado === 'subiendo' && t.fotos.length) { t.estado = 'cola'; t.texto = 'En cola…'; this.guardar(t); } this.mover(); }
  reintentar(t) { if (t.estado === 'fallo') { t.estado = 'cola'; t.fallos = 0; t.texto = 'En cola…'; this.guardar(t); } this.mover(); }
  borrar(t) { this.lista.delete(t.id); if (this.hilo && this.activo === t) this.hilo.terminate(); fs.rmSync(this.ruta(t), { recursive: true, force: true }); }
  resultado(t) { return fs.readFileSync(this.ruta(t, 'resultado.json')); }

  /* atiende los trabajos de uno en uno, para no saturar el PC */
  async mover() {
    if (this.activo) return;
    const t = [...this.lista.values()].filter((x) => !['subiendo', 'listo', 'fallo'].includes(x.estado)).sort((a, b) => a.creado - b.creado)[0];
    if (!t) return;
    this.activo = t;
    let fallos = t.fallos || 0;
    try { await this.hacer(t); t.fallos = 0; } catch (e) {
      if (this.lista.has(t.id)) {
        console.error('[trabajo]', e.parar ? e.message : e.stack || e.message);
        if (e.parar) { t.estado = 'fallo'; t.aviso = ''; t.texto = e.message + '. Lo ya leído está guardado: arréglalo o elige otra IA y pulsa «Reintentar».'; this.guardar(t); this.activo = null; return this.mover(); }
        t.fallos = ++fallos; t.texto = 'Ha habido un tropiezo; lo vuelvo a intentar desde donde iba…';
        if (fallos >= 6) { t.estado = 'fallo'; t.texto = 'No he podido terminar este escaneo (' + e.message + '). Lo ya leído está guardado: pulsa «Reintentar».'; }
        try { this.guardar(t); } catch {}
        await espera(1000 * this.pausa[Math.min(fallos, this.pausa.length) - 1]);
      }
    }
    this.activo = null;
    this.mover();
  }
  vivo(t) { if (!this.lista.has(t.id)) throw new Error('cancelado'); }
  hilar(t, datos, alMensaje) {
    return new Promise((ok, mal) => {
      let fin = null;
      const h = (this.hilo = new Worker(new URL('./obrero.mjs', import.meta.url), { workerData: datos, resourceLimits: { maxOldGenerationSizeMb: 3000 } }));
      h.on('message', (m) => { if (m.fin) fin = m; else alMensaje(m); });
      h.on('error', mal);
      h.on('exit', (c) => { this.hilo = null; c && !fin ? mal(new Error('El cálculo se detuvo (' + c + ').')) : ok(fin); });
    });
  }
  /* pregunta a una IA sin rendirse por problemas del PC o de la conexión. Devuelve undefined si no hay manera de usarla */
  async insistir(t, modelo, prompt, imgs, op) {
    const gasto = (a, b) => { t.gasto = (t.gasto || 0) + (a || 0) + (b || 0); };
    for (let n = 0; ; n++) {
      this.vivo(t);
      try { const r = await this.lectores.leer(modelo, prompt, imgs, op, gasto); t.aviso = ''; return r; } catch (e) {
        if (e.parar) throw e;
        if (!esLocal(modelo)) { t.aviso = e.message + ' Lo vuelvo a intentar solo.'; await espera(e.esperar ? 1000 * e.esperar : 1000 * this.pausa[Math.min(n, this.pausa.length - 1)]); continue; }
        if (e.tipo === 'falta') return undefined;
        if (e.tipo === 'cerrado') abrirOllama();
        t.aviso = e.tipo === 'memoria' ? `${nombre(modelo)} no cabe en la gráfica: lo intento usando también el procesador (más lento).` : 'Ollama no responde: lo estoy volviendo a abrir y sigo solo.';
        // con otro modelo que sí funcione no hace falta esperar eternamente a este
        if (e.tipo === 'memoria' && n >= 5 && (t.modelosOk || []).some((m) => m !== modelo)) return undefined;
        await espera(1000 * this.pausa[Math.min(n, this.pausa.length - 1)]);
      }
    }
  }
  /* reparte las imágenes en preguntas y hace varias a la vez si esa IA lo permite. Devuelve false si no hay manera de usarla */
  async repartir(t, modelo, prompt, tareas, alLeer) {
    const { lote, juntas } = ritmo(modelo), grupos = [];
    for (let i = 0; i < tareas.length; i += lote) grupos.push(tareas.slice(i, i + lote));
    let k = 0, sirve = true, error = null;
    await Promise.all(Array.from({ length: juntas }, async () => {
      while (sirve && !error && k < grupos.length) {
        const g = grupos[k++];
        try {
          const r = await this.insistir(t, modelo, prompt, g.map((q) => q.img), g[0].op);
          if (r === undefined) sirve = false; else g.forEach((q, i) => alLeer(q, r[i]));
        } catch (e) { error ||= e; }
      }
    }));
    if (error) throw error;
    return sirve;
  }
  marcar(t, avance, texto) {
    t.avance = avance; t.texto = texto;
    const ya = Date.now();
    if (!this.ult || ya - this.ult > 2000) { this.ult = ya; this.guardar(t); }
  }

  async hacer(t) {
    t.estado = 'trabajando';
    const fotos = t.fotos.map((f, n) => ({ ...f, ruta: this.ruta(t, `foto${n}.gz`) }));
    this.marcar(t, 0.01, 'Separando los renglones…');
    const hojas = [];
    await this.hilar(t, { tipo: 'renglones', fotos }, (m) => (hojas[m.foto] = m));
    this.vivo(t);
    const total = hojas.reduce((a, q) => a + q.renglones.length, 0);
    if (!total) return this.acabar(t, { letras: [], dudas: [], cuenta: {}, textos: [] });

    // --- lectura: cada modelo, renglón a renglón, guardando cada respuesta ---
    let modelos;
    for (;;) { this.vivo(t); modelos = await this.lectores.lista().catch(() => []); if (modelos.length) break; abrirOllama(); t.aviso = 'Esperando a Ollama…'; await espera(5000); }
    t.aviso = '';
    const lecturas = [], nom = nombre;
    t.modelosOk = [];
    for (const [mi, m] of modelos.entries()) {
      const arch = `lee-${m.replace(/[^\w.-]/g, '_')}.json`;
      let L = [];
      try { L = JSON.parse(fs.readFileSync(this.ruta(t, arch), 'utf8')); } catch {}
      const tareas = [];
      for (const [f, q] of hojas.entries()) {
        L[f] ||= [];
        for (const [i, r] of q.renglones.entries()) if (typeof L[f][i] !== 'string') tareas.push({ f, i, img: r.img, op: { max: r.max, tokens: Math.round(r.max * 1.2) + 60 } });
      }
      let hechos = total - tareas.length;
      const contar = () => this.marcar(t, 0.02 + (0.8 * (mi * total + hechos)) / (modelos.length * total), `${nom(m)} lee tu letra: ${hechos} de ${total} renglones`);
      contar();
      const sirve = await this.repartir(t, m, LEER, tareas, (q, x) => {
        if (!this.lista.has(t.id)) return; // cancelado mientras contestaba
        L[q.f][q.i] = x || ''; hechos++;
        this.escribir(t, arch, JSON.stringify(L)); contar();
      });
      if (sirve) { lecturas.push(L); t.modelosOk.push(m); }
    }
    if (!lecturas.length) throw new Error('Ningún modelo ha podido leer.');

    // --- aprender la letra ---
    this.marcar(t, 0.83, 'Aprendiendo tu letra…');
    const sal = await this.hilar(t, { tipo: 'procesar', fotos, lecturas }, (m) => this.marcar(t, 0.83 + 0.09 * m.avance, 'Aprendiendo tu letra y ajustando los cortes…'));
    this.vivo(t);

    // --- letras poco frecuentes: se confirman mirándolas sueltas ---
    const rev = sal.porRevisar, usar = [...t.modelosOk].reverse();
    let k = 0;
    for (const g of rev) g.votos = [];
    for (const [mi, m] of usar.entries()) {
      const ver = () => this.marcar(t, 0.92 + (0.07 * k) / Math.max(1, rev.length * usar.length), `${nom(m)} revisa las letras poco frecuentes…`);
      ver();
      await this.repartir(t, m, LETRA, rev.map((g) => ({ g, img: g.img, op: { max: 3, tokens: 30 } })), (q, x) => { q.g.votos[mi] = x || '?'; k++; ver(); });
      for (const g of rev) g.votos[mi] ??= '?';
    }
    const letras = sal.letras, dudas = [], n = {};
    for (const g of rev) {
      const si = g.votos.filter((v) => igual(v, g.ch)).length, { img, votos, faltan, ...limpio } = g;
      n[g.ch] ||= { si: 0, duda: 0 };
      if (si && si >= g.votos.length / 2 && n[g.ch].si < faltan) { n[g.ch].si++; letras.push(limpio); }
      else if (n[g.ch].duda < 2) { n[g.ch].duda++; dudas.push({ ...limpio, opciones: [...new Set([g.ch, ...votos.filter((v) => [...v].length === 1 && /[\p{L}\p{N}]/u.test(v))])].slice(0, 3) }); }
    }
    // solo se pregunta por letras de las que hay pocas; primero las que no hay ninguna
    const hay = (c) => letras.filter((g) => g.ch === c).length;
    dudas.sort((a, b) => hay(a.ch) - hay(b.ch) || b.conf - a.conf);
    this.acabar(t, { letras, dudas: dudas.filter((d) => hay(d.ch) < 3).slice(0, 30), cuenta: sal.cuenta, textos: sal.textos });
  }
  acabar(t, r) {
    this.vivo(t);
    this.escribir(t, 'resultado.json', JSON.stringify(r));
    Object.assign(t, { estado: 'listo', avance: 1, texto: 'Terminado', aviso: '', terminado: Date.now() });
    this.guardar(t);
    // las fotos ya no hacen falta: se borran en cuanto se termina
    for (const f of fs.readdirSync(this.ruta(t))) if (/^(foto|lee-)/.test(f)) fs.rmSync(this.ruta(t, f), { force: true });
  }
}
const MISMA = 'cosuvwxzpk';
const igual = (v, ch) => { v = (v || '').normalize('NFC').trim(); return v === ch || (v.toLowerCase() === ch.toLowerCase() && MISMA.includes(ch.toLowerCase())); };
