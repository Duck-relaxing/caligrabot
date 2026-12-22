/* Caligrabot · escribir con una impresora Bambu Lab y un boli
   Genera un .gcode.3mf que se abre en Bambu Studio como un trabajo ya laminado.
   Nunca calienta ni extruye. El origen se busca SIN el boli puesto.
   Ideas de seguridad y formato del paquete: p1s-pen-plotter de gtls64 (licencia MIT). */
'use strict';
(function () {
  const AS = window.AS;

  /* Una familia por manera de arrancar. Todas las órdenes están copiadas del G-code oficial que genera Bambu Studio para
     cada modelo: una orden que una impresora entiende puede no significar lo mismo en otra.
       frio     apagar boquillas y cama
       limpio   estado conocido, venga de donde venga. Lo de las detecciones importa: si una falsa alarma pausa el trabajo,
                el cabezal se va al vertedero con el boli puesto
       motores, separa   corriente normal y apartar la cama de la boquilla antes de buscar el origen
       origen   buscar el origen, SIN soporte ni boli
                H2C, H3C y P3C guardan las puntas en un cambiador: hay que cogerla antes de buscar la altura, como hace su inicio oficial.
                Al terminar NO se devuelve: el cabezal iría al cambiador con el boli puesto
       fin      dejar los motores como los deja su final oficial
       tono     pitidos; las que no tienen (P1P, P1S y X1E) avisan separando el boli del papel */
  const F1 = ['M104 S0', 'M140 S0'], F2 = ['M104 S0 T0', 'M104 S0 T1', 'M140 S0'], F3 = ['M104 S0 G', ...F2];
  const VENT = ['M106 S0', 'M106 P2 S0', 'M106 P3 S0'], tono = (...t) => ['M17', 'M400 S1', 'M1006 S1', ...t.map((x) => 'M1006 ' + x), 'M1006 W'];
  const T99 = tono('A56 B9 L99 C56 D9 M99 E56 F9 N99', 'A61 B9 L99 C61 D9 M99 E61 F9 N99'), T50 = tono('A56 B9 L50 C56 D9 M50 E56 F9 N50', 'A61 B9 L50 C61 D9 M50 E61 F9 N50');
  const VISTA = ['M1003 S0', 'M993 A0 B0 C0', 'M981 S0 P20000', 'M1015.3 S0', 'M1015.4 S0 K0', 'M220 S100', 'G29.1 Z0', 'G29.2 S0', ...VENT];
  const separa = (a, b) => ['G91', `G380 S2 Z${a} F1200`, `G380 S2 Z-12 F1200`, 'G90'].concat(b || []);
  const P1 = { frio: F1, limpio: ['M1003 S0', 'M981 S0 P20000', 'M220 S100', 'G29.1 Z0', 'G29.2 S0', ...VENT], motores: [], separa: ['G91', 'M17 Z0.4', 'G380 S2 Z30 F300', 'G380 S2 Z-25 F300', 'G1 Z5 F300', 'G90', 'M17 X1.2 Y1.2 Z0.75'], origen: ['G28', 'T1000'], fin: 'M17 X0.8 Y0.8 Z0.5', tono: [] };
  const X1 = { ...P1, tono: tono('A49 B20 L100 C44 D20 M100 E41 F20 N100') };
  const H2 = (dos, x, z, herr) => ({
    frio: dos ? F2 : F1, limpio: ['M630 S0 P0', 'M1003 S0', 'M141 S0', 'G392 S0', ...VISTA.slice(1), 'M106 P6 S0', ...(dos ? ['M106 P9 S0'] : [])], motores: ['M17', 'M17 D', 'M481 S0'], separa: separa(z),
    // la boquilla se elige siempre igual: con dos, la otra movería las coordenadas unos 25 mm. T1000 es la derecha
    origen: [...(herr === 'H2C' ? ['M640 S', 'M640.1 R', 'M641', 'G28 X T300', 'T1000', 'G150.3', 'M640.1 S', 'M640.4', 'G150.1 F18000', 'G150.3 F18000', 'M400 P200'] : ['G28 X T300']), ...(dos ? [] : ['T1000 O0']), 'M1009 Q1 L1', 'G91', 'G380 S2 Z30 F1200', 'G90', `G1 X${x} Y160 F30000`, 'G28 Z P0 T250', 'M1009 Q1 L0', 'G91', 'G1 Z5 F1200', 'G90', ...(herr === 'H2D' ? ['T1001 O0', 'T1000', 'M400 P200'] : []), dos ? 'G28 R' : 'G28', 'G90'], fin: 'M18', tono: T99
  });
  const TRES = (x, y) => ({
    frio: F3, limpio: ['M630 S0 P0', 'M630 S1 P0', 'M1003 S0', 'M141 S0', 'G34 K0', 'M981 S0 P20000', 'M1015.3 S0', 'M220 S100', 'G29.1 Z0', 'G29.2 S0', ...VENT, 'M106 P10 S0', ...(x === 165 ? ['M106 P15 S0'] : [])],
    motores: ['M17', 'M17 D', 'M481 S0', 'M620.29 P', 'M620 M', 'M620 T0', 'M650.5 P1', 'M650.5 W L20 F600', 'M650.8 C1', 'M650.11 E0', 'M620.35 S1'], separa: separa(27),
    // M650.1 S0 coge la punta. Sin ella, G28 Z subiría la cama contra un cabezal vacío
    origen: ['M650.4 H F', 'G28 X T300', 'M650.1 S0', ...(x === 165 ? ['G150.1 F8000'] : []), 'G150.3 F8000', 'M400 P200', 'M1009 Q1 L1', 'G90', 'G150.1', `G1 X${x} Y${y} F30000`, 'G28 Z P0 T250 U1', 'M1009 Q1 L0', 'G91', 'G1 Z5 F1200', 'G90', 'G28 X R', 'G150.1', `G1 X${x} Y${y} F18000`, 'G28 Z U1'], fin: 'M18', tono: tono('A57 B10 L99 C57 D10 M99 E57 F10 N99', 'A61 B9 L99 C61 D9 M99 E61 F9 N99')
  });
  const NUEVA = { frio: F1, limpio: [...VISTA, 'M106 P10 S0'], motores: ['M17', 'M17 D'], separa: separa(22), origen: ['G28'], fin: 'M18', tono: T50 };

  /* Una entrada por impresora.
     cama = ancho y fondo. x = hasta dónde va la boquilla (en las de dos boquillas, lo que alcanzan las dos).
     minY = lo más adelante que va la boquilla, para que el soporte no toque la puerta.
     boli = punta del boli respecto a la boquilla: [derecha +, atrás +]. z = altura de la boquilla cuando el boli toca el papel.
     medidas = 'probada' | 'publicadas' (por quien hizo el soporte) | 'faltan' (las tiene que medir el usuario; las de aquí
     solo sirven para el ensayo sin boli). bic = altura libre sobre la boquilla: un Bic Cristal sobresale unos 13 cm. */
  AS.BAMBU = {
    x1c: { nombre: 'X1 Carbon', id: 'BL-P001', cama: [256, 256], minY: 44, boli: [-28, -35], z: 14, poner: [128, 100], medidas: 'publicadas', bic: 90, ...X1 },
    x1: { nombre: 'X1', id: 'BL-P002', cama: [256, 256], minY: 44, boli: [-28, -35], z: 14, poner: [128, 100], medidas: 'publicadas', bic: 90, ...X1 },
    x1e: { nombre: 'X1E', id: 'C13', cama: [256, 256], minY: 44, boli: [-28, -35], z: 14, poner: [128, 100], medidas: 'publicadas', bic: 90, ...P1, limpio: ['M141 S0', ...P1.limpio] },
    x2d: { nombre: 'X2D', id: 'N6', cama: [256, 256], x: [21, 256], minY: 44, boli: [-29, -35], z: 14, poner: [128, 100], medidas: 'publicadas', bic: 133, boquillas: '0 1', ...NUEVA, frio: F2, limpio: ['M141 S0', ...NUEVA.limpio], origen: ['G28 X T300 R', 'G1 Y128 F30000', 'G1 X128', 'G28 Z P0 T400', 'G91', 'G1 Z5 F1200', 'G90', 'G28 R'] },
    p1p: { nombre: 'P1P', id: 'C11', cama: [256, 256], minY: 44, boli: [-28, -35], z: 14, poner: [128, 100], medidas: 'publicadas', bic: 250, ...P1 },
    p1s: { nombre: 'P1S', id: 'C12', cama: [256, 256], minY: 44, boli: [-28, -35], z: 14, poner: [128, 100], medidas: 'publicadas', bic: 90, ...P1 },
    p2s: { nombre: 'P2S', id: 'N7', cama: [256, 256], minY: 44, boli: [-29, -35], z: 17, poner: [128, 100], medidas: 'probada', bic: 141, ...NUEVA },
    p3c: { nombre: 'P3C', id: 'N11', cama: [256, 256], minY: 44, boli: [0, -40], z: 17, poner: [128, 100], medidas: 'faltan', bic: 187, ...TRES(128, 128) },
    a1mini: { nombre: 'A1 mini', id: 'N1', cama: [180, 180], minY: 28, boli: [0, -28], z: 12, poner: [90, 90], medidas: 'publicadas', bic: 180, ...P1, limpio: ['M630 S0 P0', 'M1003 S0', 'G392 S0', 'M1007 S0', 'M981 S0 P20000', 'M220 S100', 'G29.2 S0', ...VENT], separa: ['G91', 'G380 S2 Z30 F1200', 'G380 S3 Z-20 F1200', 'G1 Z5 F1200', 'G90', 'M17 X0.7 Y0.9 Z0.5'], origen: ['G28 T145'], fin: 'M18 X Y Z', tono: tono('A43 B10 L100 C39 D10 M100 E46 F10 N100') },
    a1: { nombre: 'A1', id: 'N2S', cama: [256, 256], minY: 28, boli: [0, -28], z: 14, poner: [128, 100], medidas: 'publicadas', bic: 256, ...P1, origen: ['G28'], limpio: ['M630 S0 P0', 'M1003 S0', 'G392 S0', 'M1007 S0', 'M981 S0 P20000', 'M220 S100', 'G29.2 S0', ...VENT], separa: ['G91', 'G380 S2 Z40 F1200', 'G380 S3 Z-15 F1200', 'G90', 'M17 X0.65 Y1.2 Z0.6'], fin: 'M18 X Y Z', tono: tono('A44 B20 L100 C39 D20 M60 E48 F20 N60') },
    a2l: { nombre: 'A2L', id: 'N9', cama: [330, 320], minY: 28, boli: [0, -28], z: 12, poner: [165, 150], medidas: 'faltan', bic: 325, ...NUEVA, limpio: ['M1007 S0', ...VISTA], motores: ['T1000 O0', 'M17', 'M17 D'], origen: ['G28 X Z P0 T300 W', 'G91', 'G1 Z5 F1200', 'G90', 'G28 R'], tono: tono('A56 B9 L30 C56 D9 M30 E56 F9 N30', 'A61 B9 L30 C61 D9 M30 E61 F9 N30') },
    h2s: { nombre: 'H2S', id: 'O1S', cama: [340, 320], minY: 30, boli: [0, -28], z: 12, poner: [170, 150], medidas: 'faltan', bic: 187, ...H2(false, 170, 32) },
    h2d: { nombre: 'H2D', id: 'O1D', cama: [350, 320], x: [25, 325], minY: 44, boli: [0, -40], z: 17, poner: [175, 150], medidas: 'faltan', bic: 201, boquillas: '0 0', ...H2(true, 175, 42, 'H2D') },
    h2dpro: { nombre: 'H2D Pro', id: 'O1E', cama: [350, 320], x: [25, 325], minY: 44, boli: [0, -40], z: 17, poner: [175, 150], medidas: 'faltan', bic: 201, boquillas: '0 0', ...H2(true, 175, 42, 'H2D') },
    h2c: { nombre: 'H2C', id: 'O1C2', cama: [330, 320], x: [25, 325], minY: 44, boli: [0, -40], z: 17, poner: [175, 150], medidas: 'faltan', bic: 201, boquillas: '0 0', ...H2(true, 175, 42, 'H2C') },
    h3c: { nombre: 'H3C', id: 'N10', cama: [330, 320], minY: 44, boli: [0, -40], z: 17, poner: [165, 150], medidas: 'faltan', bic: 172, ...TRES(165, 160) }
  };
  for (const [k, M] of Object.entries(AS.BAMBU)) Object.assign(M, { clave: k, perfil: `js/bambu/${k}.json`, bloque: `js/bambu/${k}-ajustes.json` });
  /* la misma impresora con las medidas de otro soporte */
  AS.bambuMedidas = (M, dx, dy, z) => {
    if (![dx, dy, z].every(Number.isFinite)) throw new Error('Faltan las medidas del boli.');
    if (Math.abs(dx) > 80 || Math.abs(dy) > 90) throw new Error('El boli no puede estar tan lejos de la boquilla. Revisa las medidas.');
    if (z < 8 || z > 40) throw new Error('La altura tiene que estar entre 8 y 40 mm.');
    return { ...M, boli: [dx, dy], z };
  };
  /* por dónde puede ir la boquilla sin salirse ni sacar el boli de la cama */
  const zona = (M) => {
    const [W, D] = M.cama, [bx, by] = M.boli, [a, b] = M.x || [0, W];
    return { x0: Math.max(a, -bx), x1: Math.min(b, W - bx), y0: Math.max(M.minY, -by), y1: Math.min(D, D - by) };
  };
  const TARJETA = 0.76; // grosor de una tarjeta de crédito o DNI (ISO 7810)
  const HOJAS = { a4: { w: 210, h: 297, k: 1 }, a5: { w: 148, h: 210, k: 148 / 210 } };
  const LEVANTAR = 3, VIAJE = 25, V_VIAJE = 9000, V_Z = 900, V_LENTO = 300, AVISO = 8, Z_MAX = 120, VERSION = '02.09.02.65';

  const n3 = (v) => { const s = (Math.round(v * 1000) / 1000).toString(); return s === '-0' ? '0' : s; };
  const largo = (p) => { let l = 0; for (let i = 1; i < p.length; i++) l += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return l; };

  /* dónde va la hoja: borde de atrás en el límite que alcanza el boli, centrada a lo ancho */
  const sitio = (M, H) => {
    const Z = zona(M), [bx, by] = M.boli, a = Z.x0 + bx, b = Z.x1 + bx, S = { izq: Math.round(a + (b - a - H.w) / 2 + (H.k < 1 ? 0 : 1.5)), atras: Z.y1 + by - 0.5, min: Z.y0 + by + 1 };
    if (S.izq < a - 1 || S.izq + H.w > b + 1 || S.atras - S.min < H.h / 2 + 5) throw new Error(`En la ${M.nombre} no cabe una hoja ${H.k < 1 ? 'A5' : 'A4. Elige A5'} con el boli en ese sitio.`);
    return S;
  };

  /* cuántos mm sobresale la hoja por delante de la cama */
  AS.bambuSobresale = (M, hoja) => Math.max(0, HOJAS[hoja].h - sitio(M, HOJAS[hoja]).atras);

  /* corta un trazo por la altura y = c */
  const partir = (p, c) => {
    const arr = [], aba = [];
    let cur = [p[0]], lado = p[0][1] <= c;
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], b = p[i], l = b[1] <= c;
      if (l !== lado) { const t = (c - a[1]) / (b[1] - a[1]), q = [a[0] + (b[0] - a[0]) * t, c]; cur.push(q); (lado ? arr : aba).push(cur); cur = [q]; lado = l; }
      cur.push(b);
    }
    (lado ? arr : aba).push(cur);
    return [arr.filter((q) => q.length > 1), aba.filter((q) => q.length > 1)];
  };

  /* trazos de la página (mm, y hacia abajo) → pasadas [{ girar, trazos:[{pts,color}] }] en coordenadas del boli */
  const repartir = (trazos, M, H) => {
    const S = sitio(M, H), alcance = S.atras - S.min, aCama = ([x, y]) => [S.izq + x, S.atras - y];
    const fin = trazos.reduce((m, t) => t.pts.reduce((q, p) => Math.max(q, p[1]), m), 0);
    const limpio = (t) => ({ ...t, pts: t.pts.map(([x, y]) => [Math.max(1, Math.min(H.w - 1, x)), Math.max(1, Math.min(H.h - 1, y))]) });
    const T = trazos.map(limpio);
    if (Math.min(fin, H.h - 1) <= alcance) return [{ girar: false, trazos: T.map((t) => ({ color: t.color, pts: t.pts.map(aCama) })) }];
    // no llega de una vez: se parte por el hueco entre renglones más limpio cerca de la mitad
    let corte = H.h / 2, mejor = Infinity;
    const alto = T.map((t) => t.pts.reduce(([a, b], p) => [Math.min(a, p[1]), Math.max(b, p[1])], [Infinity, -Infinity]));
    for (let c = H.h - alcance + 1; c < alcance - 1; c += 0.5) {
      const cruza = alto.reduce((s, [a, b]) => s + (a < c && b > c ? 1 : 0), 0);
      const v = cruza + Math.abs(c - H.h / 2) / 60;
      if (v < mejor) { mejor = v; corte = c; }
    }
    const A = [], B = [];
    for (const t of T) { const [a, b] = partir(t.pts, corte); a.forEach((pts) => A.push({ color: t.color, pts: pts.map(aCama) })); b.forEach((pts) => B.push({ color: t.color, pts: pts.map(([x, y]) => aCama([H.w - x, H.h - y])) })); }
    return [{ girar: false, trazos: A }, { girar: true, trazos: B }].filter((p) => p.trazos.length);
  };

  /* orden de escritura con menos paseos: entre los próximos trazos coge el que empieza más cerca,
     y si se toca con el anterior sigue sin levantar el boli */
  const encadenar = (trazos) => {
    const cola = trazos.slice(), out = [];
    let u = null;
    while (cola.length) {
      let bi = 0, bd = Infinity, inv = false;
      for (let i = 0; i < Math.min(7, cola.length); i++) {
        const p = cola[i].pts, f = p[p.length - 1], c = i * 0.8;
        if (!u) break;
        const a = Math.hypot(p[0][0] - u[0], p[0][1] - u[1]) + c, b = Math.hypot(f[0] - u[0], f[1] - u[1]) + c + 0.4;
        if (a < bd) { bd = a; bi = i; inv = false; }
        if (b < bd) { bd = b; bi = i; inv = true; }
      }
      const t = cola.splice(bi, 1)[0], pts = inv ? t.pts.slice().reverse() : t.pts, ant = out[out.length - 1];
      if (ant && ant.color === t.color && Math.hypot(pts[0][0] - u[0], pts[0][1] - u[1]) < 0.3) ant.pts = ant.pts.concat(pts);
      else out.push({ color: t.color, pts });
      u = pts[pts.length - 1];
    }
    return out;
  };

  /* menos puntos: quita los que están a menos de 0,12 mm del anterior */
  const aligerar = (p) => { const o = [p[0]]; for (let i = 1; i < p.length; i++) { const u = o[o.length - 1]; if (i === p.length - 1 || Math.hypot(p[i][0] - u[0], p[i][1] - u[1]) > 0.12) o.push(p[i]); } return o; };

  /* todo lo que pasa antes de poner el boli, en orden. El control final exige que sea exactamente esto */
  const arranque = (M) => ({
    antes: [...M.motores, '; estado conocido: sin detecciones, sin ventiladores y a velocidad normal', ...M.limpio, '; separa la cama antes de buscar el origen', ...M.separa, '; origen, con el soporte y el boli QUITADOS', ...M.origen, 'M400', ...M.frio, ...M.limpio, 'M1002 gcode_claim_action : 0', '; MACHINE_START_GCODE_END', 'M204 S2000']
  });

  /* pasadas → { gcode, segundos, trazos }. op: { presion, vel (mm/s), espera (s), porColor, aire }. aire = ensayo: 10 mm más alto y con las mismas paradas, pero cortas */
  AS.bambuGcode = (pasadas, M, op, titulo) => {
    const aire = op.aire ? 10 : 0, espera = op.aire ? 10 : op.espera, zEscribe = M.z - (op.aire ? 0 : op.presion) + aire, zSube = M.z + LEVANTAR + aire, zPoner = M.z + TARJETA + aire, vD = op.vel * 60;
    const FRIO = M.frio, PITIDO = M.tono;
    const boq = ([x, y]) => [x - M.boli[0], y - M.boli[1]];
    const pasos = [];
    pasadas.forEach((p) => {
      const col = op.porColor ? [...new Set(p.trazos.map((t) => t.color))] : [null];
      // en la segunda mitad se empieza por el boli que ya está puesto
      const ult = pasos.length && pasos[pasos.length - 1].color;
      col.sort((a, b) => (b === ult) - (a === ult));
      col.forEach((c, i) => pasos.push({ girar: p.girar && i === 0, color: c, trazos: encadenar(p.trazos.filter((t) => c === null || t.color === c).map((t) => (c === null ? { ...t, color: null } : t))) }));
    });
    let mm = 0, viaje = 0, sub = 0, pos = M.poner;
    for (const s of pasos) for (const t of s.trazos) { t.pts = aligerar(t.pts); mm += largo(t.pts); const a = boq(t.pts[0]); viaje += Math.hypot(a[0] - pos[0], a[1] - pos[1]); pos = boq(t.pts[t.pts.length - 1]); sub++; }
    const esperas = pasos.filter((s, i) => !i || s.girar || s.color !== pasos[i - 1].color).length * (espera + AVISO + 16);
    const seg = Math.round(70 + mm / op.vel * 1.15 + viaje / (V_VIAJE / 60) * 1.3 + sub * (2 * (LEVANTAR + op.presion) / (V_Z / 60) + 0.12) + esperas);
    const out = [
      '; HEADER_BLOCK_START', '; BambuStudio ' + VERSION, `; model printing time: ${Math.floor(seg / 60)}m ${seg % 60}s; total estimated time: ${Math.floor(seg / 60)}m ${seg % 60}s`,
      `; total layer number: ${pasos.length}`, '; total filament length [mm] : 0.00', '; total filament volume [cm^3] : 0.00', '; total filament weight [g] : 0.00', '; filament_density: 1.26', '; filament_diameter: 1.75', `; max_z_height: ${(VIAJE + aire).toFixed(2)}`, '; HEADER_BLOCK_END', '',
      `; Caligrabot para Bambu Lab ${M.nombre}: ${titulo}`, op.aire ? '; ENSAYO SIN BOLI' : '; EL BOLI SE PONE EN LA PRIMERA ESPERA, NO ANTES', '; EXECUTABLE_BLOCK_START',
      ...FRIO, `M73 P0 R${Math.ceil(seg / 60)}`, ...arranque(M).antes, `G1 Z${n3(zPoner + 20)} F${V_Z}`
    ];
    const parar = (que, i) => {
      out.push(`; layer num/total_layer_count: ${i + 1}/${pasos.length}`, `M73 L${i + 1}`);
      out.push(`; ${que}`, `G1 Z${n3(zPoner + (que.startsWith('gira') ? 60 : 20))} F${V_Z}`, `G1 X${M.poner[0]} Y${M.poner[1]} F${V_VIAJE}`);
      if (i === 0 || que.startsWith('cambia')) out.push('; altura justa: tarjeta debajo y boli tocandola', `G1 Z${n3(zPoner)} F${V_Z}`);
      out.push(...FRIO, 'M400', ...PITIDO);
      // nunca M400 U1: una pausa aparca el cabezal en el vertedero y puede calentar la boquilla junto al boli.
      // la espera va en trozos cortos, como la del ensayo que ya funcionó en una de verdad
      for (let q = espera; q > 0; q -= 10) out.push(`M400 S${Math.min(10, q)}`);
      // aviso de que sigue: pita y ALEJA el boli del papel (sin pitido se aleja más, para que se vea), espera y solo entonces baja despacio
      const z0 = zPoner + (que.startsWith('gira') ? 60 : i && !que.startsWith('cambia') ? 20 : 0), sube = Math.min(Z_MAX, z0 + (PITIDO.length ? 6 : 20));
      out.push('; aviso: se aleja y sigue en unos segundos', ...PITIDO, ...FRIO, `G1 Z${n3(sube)} F${V_Z}`, 'M400', ...PITIDO, `M400 S${AVISO}`, ...FRIO, `G1 Z${n3(zPoner + 6)} F${V_LENTO}`);
    };
    let hecho = 0, pct = 0;
    pasos.forEach((s, i) => {
      if (!i) parar('pon el soporte y el boli', i);
      else if (s.girar) parar('gira la hoja media vuelta', i);
      else if (s.color !== pasos[i - 1].color) parar('cambia el boli', i);
      for (const t of s.trazos) {
        const q = t.pts.map(boq);
        out.push(`G1 Z${n3(zSube)} F${V_Z}`, `G1 X${n3(q[0][0])} Y${n3(q[0][1])} F${V_VIAJE}`, `G1 Z${n3(zEscribe)} F${V_Z}`);
        for (let k = 1; k < q.length; k++) out.push(`G1 X${n3(q[k][0])} Y${n3(q[k][1])}` + (k === 1 ? ` F${vD}` : ''));
        hecho += largo(t.pts);
        const v = Math.min(99, Math.floor((100 * hecho) / (mm || 1)));
        if (v !== pct) { pct = v; out.push(`M73 P${v} R${Math.ceil((seg * (1 - hecho / mm)) / 60)}`); }
      }
      out.push(`G1 Z${n3(zSube)} F${V_Z}`);
    });
    out.push('; MACHINE_END_GCODE_START', ...FRIO, `G1 Z${n3(M.z + aire + 60)} F${V_Z}`, `G1 X${M.poner[0]} Y${M.poner[1]} F${V_VIAJE}`, 'M400', 'M73 P100 R0', ...PITIDO, 'M400', M.fin, '; EXECUTABLE_BLOCK_END', '');
    const g = { gcode: out.join('\n'), segundos: seg, trazos: sub, pasos: pasos.length, giro: pasos.some((s) => s.girar) };
    revisar(g.gcode, M, op);
    return g;
  };

  /* último control: si algo no es exactamente lo esperado, no se descarga nada */
  const revisar = (AS.bambuRevisar = (g, M, op) => {
    const no = (t) => { throw new Error('Control de seguridad: ' + t); }, alto = op.aire ? 10 : 0, vD = op.vel * 60, R = zona(M);
    const L = g.split('\n').map((l) => l.split(';')[0].trim()).filter(Boolean);
    if (L.some((c) => c.length > 48)) no('orden demasiado larga.');
    // principio: exactamente las órdenes de esta impresora y en su orden, con el origen incluido
    const ini = [...M.frio, 'M73', ...arranque(M).antes.filter((c) => c[0] !== ';')];
    ini.forEach((c, i) => { if (c === 'M73' ? !/^M73 P0 R\d+$/.test(L[i]) : L[i] !== c) no(`el arranque no es el de la ${M.nombre}: ${L[i]}`); });
    const FIJAS = new Set([...M.frio, ...M.tono, 'M400']), fin = L.pop();
    if (fin !== M.fin || !g.endsWith(`\n${M.fin}\n; EXECUTABLE_BLOCK_END\n`)) no('falta el final.');
    let x = null, y = null, z = null, f = 0, espera = 0, puesto = false, avisa = 0;
    for (const c of L.slice(ini.length)) {
      if (!FIJAS.has(c) && !/^(G1( X\d+(\.\d+)?)?( Y\d+(\.\d+)?)?( Z\d+(\.\d+)?)?( F\d+(\.\d+)?)?|M400 S\d{1,3}|M73 (P\d{1,3} R\d+|L\d+))$/.test(c)) no('orden no permitida: ' + c);
      if (/^M400 S/.test(c)) { const s = +c.slice(6); if (!s || s > 180) no('espera incorrecta.'); espera += s; if (espera >= (op.aire ? 10 : 60)) puesto = true; }
      if (!c.startsWith('G1')) continue;
      const larga = espera >= (op.aire ? 10 : 60), dicho = espera >= AVISO;
      espera = 0;
      const v = (k) => { const m = c.match(new RegExp(k + '([\\d.]+)')); return m ? +m[1] : null; }, X = v('X'), Y = v('Y'), Z = v('Z');
      if ((X === null) !== (Y === null) || (X === null && Z === null) || (X !== null && Z !== null)) no('movimiento mezclado: ' + c);
      f = v('F') ?? f; if (!f || f > V_VIAJE) no('velocidad incorrecta.');
      // tras cada parada: primero se aleja del papel, espera, y luego baja despacio
      if (larga) { if (X !== null || z === null || Z <= z) no('sigue sin alejarse antes del papel.'); avisa = 1; }
      else if (avisa === 1) { if (!dicho || X !== null || f !== V_LENTO) no('sigue sin avisar.'); avisa = 2; }
      if (Z !== null) { if (f !== V_Z && f !== V_LENTO) no('la altura va demasiado rápido.'); if (Z < M.z + alto - 1.01 || Z > Z_MAX) no('altura no segura: Z' + Z); if (Z < M.z + alto + TARJETA - 0.01 && !puesto) no('baja al papel antes de la espera.'); if (Z < M.z + alto + TARJETA - 0.01 && x === null) no('baja sin saber dónde está.'); z = Z; continue; }
      if (z === null) no('se mueve sin haber fijado la altura.');
      if (X < R.x0 || X > R.x1 || Y < R.y0 || Y > R.y1) no(`se sale de la zona: X${X} Y${Y}`);
      if (z < M.z + alto + 2 && f !== vD) no('viaje con el boli apoyado.');
      x = X; y = Y;
    }
    if (!puesto || avisa !== 2) no('falta la espera para poner el boli.');
    if (z === null || z < M.z + 50) no('al final no se separa del papel.');
  });

  /* Bambu Studio no abre un G-code sin el bloque de ajustes con el que se laminó (pide 80 o más).
     Va detrás de la cabecera, como en los suyos; aquí, con todas las temperaturas a 0. */
  const conAjustes = (g, lineas) => {
    const fin = '; HEADER_BLOCK_END\n\n', t = lineas.filter((l) => /^; \w+ = /.test(l));
    if (g.split(fin).length !== 2 || lineas[0] !== '; CONFIG_BLOCK_START' || lineas[lineas.length - 1] !== '; CONFIG_BLOCK_END' || t.length < 80 || lineas.some((l) => !l.startsWith('; ') || /[\r\n]/.test(l))) throw new Error('El bloque de ajustes de la impresora está mal.');
    if (t.some((l) => /^; (\w+_plate_temp|nozzle_temperature)(_initial_layer)? = /.test(l) && !/ = 0$/.test(l))) throw new Error('El bloque de ajustes pide calor.');
    return g.replace(fin, () => fin + lineas.join('\n') + '\n\n');
  };

  /* página de Caligrabot → pasadas */
  AS.bambuPagina = (page, M, hoja) => {
    const H = HOJAS[hoja], mm = (210 / AS.PAGE.W) * H.k;
    return repartir(AS.pagePolys(page).filter((p) => p.pts.length > 1).map((p) => ({ color: p.color, pts: p.pts.map(([x, y]) => [x * mm, y * mm]) })), M, H);
  };
  /* marcas para colocar la hoja: el boli dibuja sus esquinas de atrás y dos rayitas en los lados */
  AS.bambuMarcas = (M, hoja) => {
    const H = HOJAS[hoja], S = sitio(M, H), a = S.izq, b = S.izq + H.w, y = S.atras, l = 16, y2 = S.min + 45;
    return [{ girar: false, trazos: [[[a, y - l], [a, y], [a + l, y]], [[b - l, y], [b, y], [b, y - l]], [[a, y2], [a, y2 + l]], [[b, y2 + l], [b, y2]]].map((pts) => ({ color: '#000', pts })) }];
  };

  /* ---------- paquete .gcode.3mf ---------- */
  const enc = new TextEncoder();
  const CRC = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b) => { let c = ~0; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const zip = (files) => {
    const partes = [], cab = [], d = new Date();
    const hora = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), dia = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    let pos = 0;
    for (const [nombre, dato] of files) {
      const n = enc.encode(nombre), b = typeof dato === 'string' ? enc.encode(dato) : dato, c = crc(b);
      const h = new DataView(new ArrayBuffer(30)), q = new DataView(new ArrayBuffer(46));
      const campos = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x0800, true); v.setUint16(o + 4, 0, true); v.setUint16(o + 6, hora, true); v.setUint16(o + 8, dia, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, b.length, true); v.setUint32(o + 18, b.length, true); v.setUint16(o + 22, n.length, true); };
      h.setUint32(0, 0x04034b50, true); campos(h, 4);
      q.setUint32(0, 0x02014b50, true); q.setUint16(4, 20, true); campos(q, 6); q.setUint32(42, pos, true);
      partes.push(h.buffer, n, b); cab.push(q.buffer, n);
      pos += 30 + n.length + b.length;
    }
    const tam = cab.reduce((a, b) => a + b.byteLength, 0), f = new DataView(new ArrayBuffer(22));
    f.setUint32(0, 0x06054b50, true); f.setUint16(8, files.length, true); f.setUint16(10, files.length, true); f.setUint32(12, tam, true); f.setUint32(16, pos, true);
    return new Blob([...partes, ...cab, f.buffer], { type: 'application/vnd.ms-package.3dmanufacturing-3dmodel+xml' });
  };
  AS.md5 = (b) => {
    const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0), R = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
    const L = b.length, N = ((L + 8) >> 6) + 1, w = new Int32Array(N * 16);
    for (let i = 0; i < L; i++) w[i >> 2] |= b[i] << ((i & 3) * 8);
    w[L >> 2] |= 0x80 << ((L & 3) * 8); w[N * 16 - 2] = L << 3; w[N * 16 - 1] = Math.floor(L / 536870912);
    let a0 = 0x67452301, b0 = 0xefcdab89 | 0, c0 = 0x98badcfe | 0, d0 = 0x10325476;
    for (let o = 0; o < w.length; o += 16) {
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        const t = i >> 4, F = t === 0 ? (B & C) | (~B & D) : t === 1 ? (D & B) | (~D & C) : t === 2 ? B ^ C ^ D : C ^ (B | ~D), g = [i, 5 * i + 1, 3 * i + 5, 7 * i][t] & 15;
        const s = (A + F + K[i] + w[o + g]) | 0, r = R[t * 4 + (i & 3)];
        A = D; D = C; C = B; B = (B + ((s << r) | (s >>> (32 - r)))) | 0;
      }
      a0 = (a0 + A) | 0; b0 = (b0 + B) | 0; c0 = (c0 + C) | 0; d0 = (d0 + D) | 0;
    }
    return [a0, b0, c0, d0].map((v) => [0, 8, 16, 24].map((s) => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('').toUpperCase();
  };
  const mini = async (pasadas, M, px) => {
    const c = AS.canvas(px, px), x = c.getContext('2d'), k = px / Math.max(...M.cama), ox = (px - M.cama[0] * k) / 2, oy = (px + M.cama[1] * k) / 2;
    x.fillStyle = '#fff'; x.fillRect(0, 0, px, px); x.lineWidth = Math.max(1, px / 420); x.lineCap = 'round';
    pasadas.forEach((p, i) => p.trazos.forEach((t) => { x.strokeStyle = i ? '#c9861a' : '#1f3f9a'; x.beginPath(); t.pts.forEach(([a, b], j) => (j ? x.lineTo(ox + a * k, oy - b * k) : x.moveTo(ox + a * k, oy - b * k))); x.stroke(); }));
    return new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer());
  };
  const X = '<?xml version="1.0" encoding="UTF-8"?>\n', esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  AS.bambu3mf = async (g, pasadas, M, titulo) => {
    const [r, q] = await Promise.all([fetch(M.perfil), fetch(M.bloque)]);
    if (!r.ok || !q.ok) throw new Error('No encuentro el perfil de la impresora.');
    const perfil = await r.text(), gc = enc.encode(conAjustes(g.gcode, await q.json())), hoy = new Date().toISOString().slice(0, 10), G = await mini(pasadas, M, 512), P = await mini(pasadas, M, 128);
    const pts = pasadas.flatMap((p) => p.trazos.flatMap((t) => t.pts)), caja = [0, 1].map((i) => pts.reduce((m, p) => Math.min(m, p[i]), 999)).concat([0, 1].map((i) => pts.reduce((m, p) => Math.max(m, p[i]), 0)));
    const rel = 'http://schemas.openxmlformats.org/package/2006/relationships', md = (o) => Object.entries(o).map(([k, v]) => `    <metadata key="${k}" value="${v}"/>`).join('\n');
    return zip([
      ['[Content_Types].xml', X + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">\n <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>\n <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>\n <Default Extension="png" ContentType="image/png"/>\n <Default Extension="gcode" ContentType="text/x.gcode"/>\n</Types>\n'],
      ['_rels/.rels', X + `<Relationships xmlns="${rel}">\n <Relationship Target="/3D/3dmodel.model" Id="rel-1" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>\n <Relationship Target="/Metadata/plate_1.png" Id="rel-2" Type="${rel}/metadata/thumbnail"/>\n <Relationship Target="/Metadata/plate_1.png" Id="rel-4" Type="http://schemas.bambulab.com/package/2021/cover-thumbnail-middle"/>\n <Relationship Target="/Metadata/plate_1_small.png" Id="rel-5" Type="http://schemas.bambulab.com/package/2021/cover-thumbnail-small"/>\n</Relationships>\n`],
      ['3D/3dmodel.model', X + `<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06" requiredextensions="p">\n <metadata name="Application">BambuStudio-${VERSION}</metadata>\n <metadata name="BambuStudio:3mfVersion">1</metadata>\n <metadata name="CreationDate">${hoy}</metadata>\n <metadata name="ModificationDate">${hoy}</metadata>\n <metadata name="Title">${esc(titulo)}</metadata>\n <resources>\n </resources>\n <build/>\n</model>\n`],
      ['Metadata/plate_1.png', G], ['Metadata/plate_1_small.png', P], ['Metadata/plate_no_light_1.png', G], ['Metadata/top_1.png', G], ['Metadata/pick_1.png', G],
      ['Metadata/plate_1.json', JSON.stringify({ bbox_all: caja, bbox_objects: [], bed_type: 'textured_plate', filament_colors: ['#1F3F9A'], filament_ids: [0], first_extruder: 0, first_layer_time: 0, is_seq_print: false, nozzle_diameter: 0.4, version: 2 })],
      ['Metadata/project_settings.config', perfil], ['Metadata/plate_1.gcode', gc], ['Metadata/plate_1.gcode.md5', AS.md5(gc)],
      ['Metadata/_rels/model_settings.config.rels', X + `<Relationships xmlns="${rel}">\n <Relationship Target="/Metadata/plate_1.gcode" Id="rel-1" Type="http://schemas.bambulab.com/package/2021/gcode"/>\n</Relationships>`],
      ['Metadata/model_settings.config', X + '<config>\n  <plate>\n' + md({ plater_id: 1, plater_name: '', locked: 'false', filament_map_mode: 'Auto For Flush', filament_maps: 1, filament_volume_maps: 0, gcode_file: 'Metadata/plate_1.gcode', thumbnail_file: 'Metadata/plate_1.png', thumbnail_no_light_file: 'Metadata/plate_no_light_1.png', top_file: 'Metadata/top_1.png', pick_file: 'Metadata/pick_1.png' }) + '\n  </plate>\n</config>\n'],
      ['Metadata/cut_information.xml', '<?xml version="1.0" encoding="utf-8"?>\n<objects>\n</objects>\n'],
      ['Metadata/slice_info.config', X + `<config>\n  <header>\n    <header_item key="X-BBL-Client-Type" value="slicer"/>\n    <header_item key="X-BBL-Client-Version" value="${VERSION}"/>\n  </header>\n  <plate>\n` + md({ index: 1, extruder_type: M.boquillas || 0, nozzle_volume_type: M.boquillas ? '0 0' : 0, printer_model_id: M.id, nozzle_diameters: M.boquillas ? '0.4,0.4' : '0.4', timelapse_type: 0, prediction: g.segundos, weight: '0.00', pause_count: 0, first_layer_time: 0, outside: 'false', support_used: 'false', label_object_enabled: 'false', support_material_on_wipe_tower: 'false', enable_filament_dynamic_map: 'false', has_filament_switcher: 'false', multi_nozzle_diameter_mode: 0, filament_maps: 1, limit_filament_maps: 0 }) + `\n    <filament id="1" tray_info_idx="GFA00" type="PLA" color="#1F3F9A" used_m="0.00" used_g="0.00" group_id="0" nozzle_diameter="0.40" volume_type="Standard" used_for_object="true" used_for_support="false" directly_used="true" total_load_time="0.00" total_unload_time="0.00"/>\n    <nozzle id="0" extruder_id="1" nozzle_diameter="0.4" volume_type="Standard"/>\n    <layer_filament_lists>\n      <layer_filament_list filament_list="0" layer_ranges="0 ${g.pasos - 1}" />\n    </layer_filament_lists>\n  </plate>\n</config>\n`],
      ['Metadata/filament_sequence.json', '{"plate_1":{"nozzle_sequence":[0],"optimal_assignment":[0],"sequence":[1]}}']
    ]);
  };
})();
