/* Caligrabot · problemas de física (y algo de química) con datos, fórmula, despeje, sustitución y resultado.
   Busca solo la cadena de fórmulas que lleva de los datos a lo que se pide y comprueba cada una. */
'use strict';
(function () {
  const AS = (globalThis.window ||= globalThis).AS ||= {};
  const llano = (n) => n.replace(/\s*\((.*?)\)/g, ', $1'); // ya va entre paréntesis
  const { leer, S, val, letras, despeja, V, mapa, veces } = AS.mat, nose = (t) => { throw new AS.NoSe(t); };

  /* ---------- unidades: cuánto vale cada una respecto a las de su grupo ---------- */
  const GRUPOS = [
    { m: 1, km: 1e3, hm: 100, dm: 0.1, cm: 0.01, mm: 1e-3, 'µm': 1e-6, nm: 1e-9 }, { s: 1, min: 60, h: 3600, ms: 1e-3, 'µs': 1e-6, 'días': 86400, 'años': 31557600 },
    { kg: 1, g: 1e-3, mg: 1e-6, t: 1e3 }, { 'm/s': 1, 'km/h': 1 / 3.6, 'km/s': 1e3, 'cm/s': 0.01 }, { 'm/s²': 1, 'cm/s²': 0.01 }, { N: 1, kN: 1e3, mN: 1e-3 },
    { J: 1, kJ: 1e3, cal: 4.184, kcal: 4184, kWh: 3.6e6, eV: 1.602e-19 }, { W: 1, kW: 1e3, MW: 1e6, CV: 735.5 }, { Pa: 1, kPa: 1e3, hPa: 100, bar: 1e5, atm: 101325, mmHg: 101325 / 760 },
    { 'm³': 1, 'dm³': 1e-3, L: 1e-3, 'cm³': 1e-6, mL: 1e-6 }, { 'm²': 1, 'dm²': 0.01, 'cm²': 1e-4, 'mm²': 1e-6 }, { C: 1, mC: 1e-3, 'µC': 1e-6, nC: 1e-9 }, { A: 1, mA: 1e-3 },
    { V: 1, kV: 1e3, mV: 1e-3 }, { 'Ω': 1, 'kΩ': 1e3 }, { 'kg/m³': 1, 'g/cm³': 1e3, 'g/mL': 1e3, 'kg/L': 1e3, 'g/L': 1 }, { Hz: 1, kHz: 1e3, MHz: 1e6, GHz: 1e9 }, { rad: 1, '°': Math.PI / 180 }, { 'rad/s': 1, rpm: Math.PI / 30 },
    { 'N/m': 1, 'N/cm': 100 }, { 'J/(kg·K)': 1, 'cal/(g·°C)': 4184, 'J/(g·K)': 1e3 }, { T: 1, mT: 1e-3 }, { 'g/mol': 1, 'kg/mol': 1e3 }, { 'mol/L': 1 }, { 'J/kg': 1, 'kJ/kg': 1e3, 'cal/g': 4184 }, { 'N/C': 1 }, { 'W/m²': 1 }, { 'rad/m': 1 }, { 'kg·m/s': 1 }, { mol: 1 }, { dB: 1 }, { '1/s': 1 }, { 'Ω·m': 1 }, { D: 1 }
  ];
  const limpiaU = (u) => u.trim().replace(/\^/g, '').replace(/([a-z])2\b/gi, '$1²').replace(/([a-z])3\b/gi, '$1³').replace(/μ|\bu(?=[CmFs]\b)/g, 'µ').replace(/º/g, '°').replace(/^l$/, 'L').replace(/^ml$/i, 'mL').replace(/^ohm(ios?)?$/i, 'Ω').replace(/^kohm$/i, 'kΩ').replace(/^(seg|segundos?)$/i, 's').replace(/^(minutos?)$/i, 'min').replace(/^(horas?|hr)$/i, 'h').replace(/^metros?$/i, 'm').replace(/^grados?$/i, '°').replace(/^(d[ií]as?|d)$/i, 'días').replace(/^años?$/i, 'años').replace(/^Kg/, 'kg').replace(/^Km/, 'km').replace(/^kmh$|^km\/hora$/i, 'km/h').replace(/\*/g, '·');
  const numero = (t) => { const e = leer(t.replace(/(\d)\s*[eE]\s*([-+]?\d+)/, '$1·10^($2)').replace(/(\d)\s*[x]\s*10/i, '$1·10')); return letras(e).size ? NaN : val(e, {}); };
  /* número con 4 cifras buenas; muy grande o muy pequeño, en notación científica */
  const nf = (v) => {
    if (!Number.isFinite(v)) return '?';
    if (!v || Math.abs(v) < 1e-300) return '0';
    const a = Math.abs(v);
    if (a >= 1e5 || a < 1e-3) { let [m, e] = v.toExponential(3).split('e'); m = String(+m).replace('.', ','); return `${m === '1' ? '' : m === '-1' ? '-' : m + '·'}10^(${+e})`; }
    return String(+v.toPrecision(a >= 100 ? 5 : 4)).replace('.', ',');
  };
  /* «72 km/h» → { v: 20 (en la unidad base), txt, conv } */
  const leerDato = (texto, d) => {
    const t = String(texto).trim(), m = /^(10\s*\^\s*\(?\s*[-+−]?\d+\)?|[-+]?\s*(?:\d[\d.,]*)(?:\s*(?:[·x*⋅]\s*10\s*(?:\^\s*\(?\s*[-+−]?\d+\)?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻]+)|[eE][-+]?\d+(?![a-z])|\/\d+(?:[.,]\d+)?))?|√\d+|raiz\(\d+\))\s*(.*)$/.exec(t);
    if (!m) nose(`No entiendo el dato «${t}». Escríbelo como 72 km/h`);
    const x = numero(m[1].replace(/\s/g, '')), u0 = limpiaU(m[2]), base = d.u;
    if (!Number.isFinite(x)) nose(`No entiendo el número «${m[1]}».`);
    if (!u0 || u0 === base) return { v: d.ang ? (x * Math.PI) / 180 : x, u: base, n: x };
    if (d.temp) { const K = { K: (q) => q, '°C': (q) => q + 273.15, C: (q) => q + 273.15, 'ºC': (q) => q + 273.15 }[u0]; if (!K) nose(`«${m[2]}» no es una unidad de ${d.n}.`); const k = K(x), v = base === 'K' ? k : k - 273.15; return { v, u: u0 === 'C' ? '°C' : u0, n: x, conv: v }; }
    if (d.dt && /^(K|°C|C)$/.test(u0)) return { v: x, u: base, n: x };
    const G = GRUPOS.find((g) => base in g);
    if (!G || !(u0 in G)) nose(`«${m[2]}» no es una unidad de ${d.n}. Vale: ${G ? Object.keys(G).join(', ') : base || 'sin unidad'}.`);
    const v = (x * G[u0]) / G[base];
    return { v: d.ang ? (v * Math.PI) / 180 : v, u: u0, n: x, conv: v };
  };
  const uni = (u) => (u ? ` "${u}"` : ''), conU = (v, d) => (d.ang ? nf((v * 180) / Math.PI) + '°' : nf(v) + uni(d.u));

  /* ---------- temas ---------- */
  const m = 'm', s = 's', kg = 'kg', ms = 'm/s', a2 = 'm/s²', G0 = { n: 'gravedad', u: a2, def: '9,8' }, ang = (n, x = {}) => ({ n, u: '°', ang: 1, ...x }), P = (n, u, x = {}) => ({ n, u, pos: 1, ...x }), D = (n, u, x = {}) => ({ n, u, ...x });
  const T = AS.temasFisica = [
    { id: 'mru', g: 'Movimiento', n: 'Movimiento rectilíneo uniforme (MRU)', v: { x: D('posición final', m), x_0: D('posición inicial', m, { def: '0' }), v: D('velocidad', ms), t: P('tiempo', s) }, f: ['x = x_0 + v·t'], t: ['La velocidad es siempre la misma y va en línea recta, así que la aceleración es 0.', 'La gráfica posición-tiempo es una recta: cuanto más inclinada, más rápido va.', 'Para pasar de km/h a m/s se divide entre 3,6.'] },
    { id: 'mrua', g: 'Movimiento', n: 'Movimiento acelerado (MRUA)', v: { v_0: D('velocidad inicial', ms), v: D('velocidad final', ms), a: D('aceleración', a2), t: P('tiempo', s), Δx: D('distancia recorrida', m) }, f: ['v = v_0 + a·t', 'Δx = v_0·t + 1/2·a·t^2', 'v^2 = v_0^2 + 2·a·Δx', 'Δx = (v_0 + v)/2·t'], t: ['La velocidad cambia lo mismo cada segundo: eso es la aceleración.', 'Si frena, la aceleración es negativa. Si parte del reposo, la velocidad inicial es 0.', 'La gráfica velocidad-tiempo es una recta y el área de debajo es la distancia.'] },
    { id: 'caida', g: 'Movimiento', n: 'Caída libre', v: { h: P('altura desde la que cae', m), t: P('tiempo de caída', s), v: P('velocidad al llegar', ms), g: G0 }, f: ['h = 1/2·g·t^2', 'v = g·t', 'v^2 = 2·g·h'], t: ['Se deja caer sin empujar, así que la velocidad inicial es 0.', 'Sin aire, todos los cuerpos caen igual, pesen lo que pesen.'] },
    { id: 'vertical', g: 'Movimiento', n: 'Lanzamiento vertical', v: { v_0: D('velocidad inicial (hacia arriba +)', ms), h_0: D('altura inicial', m, { def: '0' }), t: P('tiempo', s), h: D('altura en ese momento', m), v: D('velocidad en ese momento', ms, { pm: 'El signo + es subiendo y el − bajando' }), 'h_max': P('altura máxima', m), t_s: P('tiempo hasta arriba', s), g: G0 }, f: ['v = v_0 - g·t', 'h = h_0 + v_0·t - 1/2·g·t^2', 'v^2 = v_0^2 - 2·g·(h - h_0)', 'h_max = h_0 + v_0^2/(2·g)', 't_s = v_0/g'], t: ['Arriba es positivo, por eso la gravedad va con signo menos.', 'En el punto más alto la velocidad es 0.', 'Tarda lo mismo en subir que en volver a la altura de salida.'] },
    { id: 'parabolico', g: 'Movimiento', n: 'Tiro parabólico', v: { v_0: P('velocidad inicial', ms), α: ang('ángulo de salida'), y_0: D('altura inicial', m, { def: '0' }), v_0x: D('velocidad inicial en x', ms), v_0y: D('velocidad inicial en y', ms), t: P('tiempo', s), x: D('distancia horizontal', m), y: D('altura en ese momento', m), v_y: D('velocidad vertical', ms), v: P('velocidad total', ms), t_v: P('tiempo de vuelo', s), R: P('alcance', m), h_max: P('altura máxima', m), g: G0 }, f: ['v_{0x} = v_0·cos(α)', 'v_{0y} = v_0·sen(α)', 'x = v_{0x}·t', 'y = y_0 + v_{0y}·t - 1/2·g·t^2', 'v_y = v_{0y} - g·t', 'v = raiz(v_{0x}^2 + v_y^2)', 'h_max = y_0 + v_{0y}^2/(2·g)', 't_v = (v_{0y} + raiz(v_{0y}^2 + 2·g·y_0))/g', 'R = v_{0x}·t_v'], t: ['Son dos movimientos a la vez: uniforme en horizontal y acelerado en vertical.', 'Primero se separa la velocidad en sus dos partes, con el coseno y el seno.', 'Desde el suelo, el alcance es máximo con 45°.'] },
    { id: 'mcu', g: 'Movimiento', n: 'Movimiento circular uniforme (MCU)', v: { r: P('radio', m), v: P('velocidad lineal', ms), ω: P('velocidad angular', 'rad/s'), f: P('frecuencia', 'Hz'), T: P('periodo', s), a_c: P('aceleración centrípeta', a2), θ: P('ángulo girado', 'rad'), t: P('tiempo', s), N: P('número de vueltas', '') }, f: ['v = ω·r', 'ω = 2·π·f', 'T = 1/f', 'ω = 2·π/T', 'a_c = v^2/r', 'a_c = ω^2·r', 'θ = ω·t', 'θ = 2·π·N'], t: ['Da vueltas siempre al mismo ritmo.', 'Aunque la rapidez no cambia, hay aceleración porque cambia la dirección: apunta al centro.', 'Una vuelta son 2π radianes.'] },
    { id: 'newton', g: 'Fuerzas', n: 'Segunda ley de Newton y peso', v: { F: D('fuerza total', 'N'), m: P('masa', kg), a: D('aceleración', a2), P: P('peso', 'N'), g: G0 }, f: ['F = m·a', 'P = m·g'], t: ['Primera ley: si la fuerza total es 0, sigue quieto o a la misma velocidad.', 'Segunda ley: la fuerza total es la masa por la aceleración.', 'Tercera ley: si A empuja a B, B empuja a A con la misma fuerza al revés.', 'La masa se mide en kg y no cambia; el peso es una fuerza y depende de la gravedad.'] },
    { id: 'rozamiento', g: 'Fuerzas', n: 'Rozamiento en horizontal', v: { F: D('fuerza que empuja', 'N'), F_r: P('fuerza de rozamiento', 'N'), μ: P('coeficiente de rozamiento', ''), N: P('fuerza normal', 'N'), m: P('masa', kg), a: D('aceleración', a2), g: G0 }, f: ['N = m·g', 'F_r = μ·N', 'F - F_r = m·a'], av: (q) => (q.a < 0 && q.F >= 0 ? 'Sale negativa: el rozamiento gana. Si estaba parado, no se mueve.' : null), t: ['El rozamiento va siempre en contra del movimiento.', 'En un suelo horizontal la normal vale igual que el peso.'] },
    { id: 'inclinado', g: 'Fuerzas', n: 'Plano inclinado', v: { m: P('masa', kg), α: ang('ángulo del plano'), P_x: D('peso a lo largo del plano', 'N'), P_y: P('peso contra el plano', 'N'), N: P('fuerza normal', 'N'), μ: P('coeficiente de rozamiento', '', { def: '0' }), F_r: P('fuerza de rozamiento', 'N'), a: D('aceleración al bajar', a2), g: G0 }, f: ['P_x = m·g·sen(α)', 'P_y = m·g·cos(α)', 'N = P_y', 'F_r = μ·N', 'P_x - F_r = m·a'], av: (q) => (q.a < 0 ? 'Sale negativa: el rozamiento aguanta y el cuerpo no se desliza.' : null), t: ['El peso se separa en dos: una parte tira hacia abajo del plano y la otra aprieta contra él.', 'Si no hay rozamiento, la aceleración no depende de la masa.'] },
    { id: 'hooke', g: 'Fuerzas', n: 'Muelles (ley de Hooke)', v: { F: D('fuerza', 'N'), k: P('constante del muelle', 'N/m'), x: D('lo que se estira', m), E_p: P('energía elástica', 'J'), m: P('masa que cuelga u oscila', kg), T: P('periodo de oscilación', s) }, f: ['F = k·x', 'E_p = 1/2·k·x^2', 'T = 2·π·raiz(m/k)'], t: ['Un muelle se estira en proporción a la fuerza: el doble de fuerza, el doble de largo.', 'Cuanto mayor es k, más duro es el muelle.'] },
    { id: 'energia', g: 'Energía', n: 'Energía cinética y potencial', v: { m: P('masa', kg), v: P('velocidad', ms), h: D('altura', m), E_c: P('energía cinética', 'J'), E_p: D('energía potencial', 'J'), E_m: D('energía mecánica', 'J'), g: G0 }, f: ['E_c = 1/2·m·v^2', 'E_p = m·g·h', 'E_m = E_c + E_p'], t: ['La cinética depende de la velocidad y la potencial, de la altura.', 'La energía ni se crea ni se destruye: solo se transforma.'] },
    { id: 'conservacion', g: 'Energía', n: 'Conservación de la energía', v: { h_1: D('altura al principio', m), v_1: P('velocidad al principio', ms, { def: '0' }), h_2: D('altura al final', m, { def: '0' }), v_2: P('velocidad al final', ms), g: G0 }, f: ['1/2·v_1^2 + g·h_1 = 1/2·v_2^2 + g·h_2'], t: ['Sin rozamiento, la energía mecánica del principio es igual a la del final.', 'La masa se va de los dos lados, así que no hace falta saberla.'] },
    { id: 'trabajo', g: 'Energía', n: 'Trabajo y potencia', v: { W: D('trabajo', 'J'), F: D('fuerza', 'N'), d: P('distancia', m), α: ang('ángulo entre fuerza y movimiento', { def: '0' }), P: D('potencia', 'W'), t: P('tiempo', s) }, f: ['W = F·d·cos(α)', 'P = W/t'], t: ['Hay trabajo si la fuerza mueve el cuerpo. Si es perpendicular, el trabajo es 0.', 'La potencia dice lo rápido que se hace el trabajo.'] },
    { id: 'momento', g: 'Energía', n: 'Cantidad de movimiento e impulso', v: { p: D('cantidad de movimiento', 'kg·m/s'), m: P('masa', kg), v: D('velocidad', ms), v_0: D('velocidad inicial', ms), F: D('fuerza', 'N'), t: P('tiempo que actúa', s) }, f: ['p = m·v', 'F·t = m·v - m·v_0'], t: ['El impulso (fuerza por tiempo) es lo que cambia la cantidad de movimiento.'] },
    { id: 'choque', g: 'Energía', n: 'Choque en el que quedan unidos', v: { m_1: P('masa 1', kg), v_1: D('velocidad 1', ms), m_2: P('masa 2', kg), v_2: D('velocidad 2', ms), v_f: D('velocidad final', ms) }, f: ['m_1·v_1 + m_2·v_2 = (m_1 + m_2)·v_f'], t: ['En un choque se conserva la cantidad de movimiento total.', 'Si van en sentidos contrarios, una de las velocidades es negativa.'] },
    { id: 'gravitacion', g: 'Gravitación', n: 'Gravitación universal y satélites', v: { F: P('fuerza', 'N'), M: P('masa grande (planeta)', kg), m: P('masa pequeña', kg), r: P('distancia entre centros', m), g: P('gravedad a esa distancia', a2), v: P('velocidad de órbita', ms), T: P('periodo de la órbita', s), v_e: P('velocidad de escape', ms), G: D('constante de gravitación', '', { def: '6,67·10^-11' }) }, f: ['F = G·M·m/r^2', 'g = G·M/r^2', 'v = raiz(G·M/r)', 'T = 2·π·r/v', 'T^2 = 4·π^2·r^3/(G·M)', 'v_e = raiz(2·G·M/r)'], t: ['Dos masas siempre se atraen. Si la distancia se dobla, la fuerza baja a la cuarta parte.', 'La distancia se mide desde los centros: hay que sumar el radio del planeta.', 'Tercera ley de Kepler: T²/r³ es igual para todos los que giran alrededor del mismo astro.'] },
    { id: 'densidad', g: 'Fluidos', n: 'Densidad y presión', v: { ρ: P('densidad', 'kg/m³'), m: P('masa', kg), V: P('volumen', 'm³'), p: P('presión', 'Pa'), F: P('fuerza', 'N'), S: P('superficie', 'm²'), h: P('profundidad', m), g: G0 }, f: ['ρ = m/V', 'p = F/S', 'p = ρ·g·h'], t: ['La presión es la fuerza repartida en una superficie.', 'Dentro de un líquido la presión solo depende de la profundidad y de la densidad.', 'La densidad del agua es 1000 kg/m³.'] },
    { id: 'arquimedes', g: 'Fluidos', n: 'Principio de Arquímedes', v: { E: P('empuje', 'N'), ρ_l: P('densidad del líquido', 'kg/m³', { def: '1000' }), V: P('volumen sumergido', 'm³'), m: P('masa del cuerpo', kg), P: P('peso real', 'N'), P_a: D('peso aparente', 'N'), g: G0 }, f: ['E = ρ_l·g·V', 'P = m·g', 'P_a = P - E'], av: (q) => (q.P_a < 0 ? 'Sale negativo: el empuje gana, así que el cuerpo sube y flota.' : null), t: ['Un cuerpo metido en un líquido recibe un empuje hacia arriba igual al peso del líquido que aparta.', 'Si el empuje es mayor que el peso, flota.'] },
    { id: 'prensa', g: 'Fluidos', n: 'Prensa hidráulica', v: { F_1: P('fuerza en el émbolo 1', 'N'), S_1: P('superficie 1', 'm²'), F_2: P('fuerza en el émbolo 2', 'N'), S_2: P('superficie 2', 'm²') }, f: ['F_1/S_1 = F_2/S_2'], t: ['Principio de Pascal: la presión se transmite igual a todo el líquido.', 'Con un émbolo grande se consigue mucha más fuerza.'] },
    { id: 'calor', g: 'Calor y gases', n: 'Calor y temperatura', v: { Q: D('calor', 'J'), m: P('masa', kg), c: P('calor específico (el del agua)', 'J/(kg·K)', { def: '4180' }), T_0: D('temperatura inicial', '°C', { temp: 1 }), T_f: D('temperatura final', '°C', { temp: 1 }), ΔT: D('cambio de temperatura', '°C', { dt: 1 }) }, f: ['ΔT = T_f - T_0', 'Q = m·c·ΔT'], t: ['El calor pasa solo de lo caliente a lo frío.', 'Mientras algo se funde o hierve, la temperatura no cambia.'] },
    { id: 'mezcla', g: 'Calor y gases', n: 'Mezclas y equilibrio térmico', v: { m_1: P('masa 1', kg), c_1: P('calor específico 1', 'J/(kg·K)', { def: '4180' }), T_1: D('temperatura 1', '°C', { temp: 1 }), m_2: P('masa 2', kg), c_2: P('calor específico 2', 'J/(kg·K)', { def: '4180' }), T_2: D('temperatura 2', '°C', { temp: 1 }), T_e: D('temperatura de equilibrio', '°C', { temp: 1 }) }, f: ['m_1·c_1·(T_e - T_1) + m_2·c_2·(T_e - T_2) = 0'], t: ['El calor que pierde uno es el que gana el otro, y al final quedan a la misma temperatura.'] },
    { id: 'gasideal', g: 'Calor y gases', n: 'Gas ideal', v: { p: P('presión', 'atm'), V: P('volumen', 'L'), n: P('moles', 'mol'), T: P('temperatura', 'K', { temp: 1 }), m: P('masa', 'g'), M: P('masa molar', 'g/mol'), R: D('constante de los gases', '', { def: '0,082' }) }, f: ['p·V = n·R·T', 'n = m/M'], t: ['La temperatura siempre en kelvin: K = °C + 273.', 'Condiciones normales: 1 atm y 0 °C. Ahí un mol ocupa 22,4 L.'] },
    { id: 'gases2', g: 'Calor y gases', n: 'Un gas que cambia (p, V y T)', v: { p_1: P('presión inicial', 'atm'), V_1: P('volumen inicial', 'L'), T_1: P('temperatura inicial', 'K', { temp: 1 }), p_2: P('presión final', 'atm'), V_2: P('volumen final', 'L'), T_2: P('temperatura final', 'K', { temp: 1 }) }, f: ['p_1·V_1/T_1 = p_2·V_2/T_2'], alt: [['T_1', 'T_2', 'p_1·V_1 = p_2·V_2', 'La temperatura no cambia (ley de Boyle)'], ['p_1', 'p_2', 'V_1/T_1 = V_2/T_2', 'La presión no cambia (ley de Charles)'], ['V_1', 'V_2', 'p_1/T_1 = p_2/T_2', 'El volumen no cambia (ley de Gay-Lussac)']], t: ['Boyle: a temperatura fija, si aprietas el gas ocupa menos.', 'Charles: a presión fija, si se calienta ocupa más.', 'Gay-Lussac: a volumen fijo, si se calienta sube la presión.'] },
    { id: 'ohm', g: 'Electricidad', n: 'Ley de Ohm, potencia y energía', v: { V: P('voltaje', 'V'), I: P('intensidad', 'A'), R: P('resistencia', 'Ω'), P: P('potencia', 'W'), E: P('energía', 'J'), t: P('tiempo', s), q: P('carga', 'C') }, f: ['V = I·R', 'P = V·I', 'P = I^2·R', 'P = V^2/R', 'E = P·t', 'q = I·t'], t: ['A más voltaje, más corriente; a más resistencia, menos.', 'Un kWh son 3 600 000 J.'] },
    { id: 'resistencias', g: 'Electricidad', n: 'Dos resistencias en serie o en paralelo', v: { R_1: P('resistencia 1', 'Ω'), R_2: P('resistencia 2', 'Ω'), R_s: P('total en serie', 'Ω'), R_p: P('total en paralelo', 'Ω') }, f: ['R_s = R_1 + R_2', '1/R_p = 1/R_1 + 1/R_2'], t: ['En serie pasa la misma corriente por las dos y el voltaje se reparte.', 'En paralelo tienen el mismo voltaje y la corriente se reparte.', 'En paralelo la total siempre es menor que la más pequeña.'] },
    { id: 'hilo', g: 'Electricidad', n: 'Resistencia de un cable', v: { R: P('resistencia', 'Ω'), ρ: P('resistividad', 'Ω·m'), L: P('longitud', m), S: P('sección', 'm²') }, f: ['R = ρ·L/S'], t: ['Un cable largo y fino tiene más resistencia que uno corto y gordo.'] },
    { id: 'coulomb', g: 'Electricidad', n: 'Ley de Coulomb', v: { F: P('fuerza', 'N'), q_1: D('carga 1', 'C', { abs: 1 }), q_2: D('carga 2', 'C', { abs: 1 }), r: P('distancia', m), k: D('constante eléctrica', '', { def: '9·10^9' }) }, f: ['F = k·q_1·q_2/r^2'], av: (q, o) => (o.q_1 && o.q_2 ? (o.q_1 * o.q_2 > 0 ? 'Las cargas tienen el mismo signo: se repelen.' : 'Las cargas tienen signo contrario: se atraen.') : null), t: ['Cargas del mismo signo se repelen y de distinto signo se atraen.', 'En la fórmula se ponen sin signo; el signo solo dice hacia dónde va la fuerza.'] },
    { id: 'campo', g: 'Electricidad', n: 'Campo y potencial eléctrico', v: { E: D('campo eléctrico', 'N/C'), Q: D('carga que crea el campo', 'C'), r: P('distancia', m), V: D('potencial', 'V'), q: D('carga que se pone', 'C'), F: D('fuerza sobre q', 'N'), k: D('constante eléctrica', '', { def: '9·10^9' }) }, f: ['E = k·Q/r^2', 'V = k·Q/r', 'F = q·E'], t: ['El campo sale de las cargas positivas y entra en las negativas.'] },
    { id: 'magnetismo', g: 'Electricidad', n: 'Carga en un campo magnético', v: { F: P('fuerza', 'N'), q: P('carga', 'C'), v: P('velocidad', ms), B: P('campo magnético', 'T'), α: ang('ángulo entre v y B', { def: '90' }), m: P('masa', kg), R: P('radio del giro', m) }, f: ['F = q·v·B·sen(α)', 'R = m·v/(q·B)'], t: ['La fuerza es perpendicular a la velocidad, por eso la carga gira.', 'Si la carga va en la misma dirección que el campo, no hay fuerza.'] },
    { id: 'corriente', g: 'Electricidad', n: 'Cable con corriente en un campo magnético', v: { F: P('fuerza', 'N'), I: P('intensidad', 'A'), L: P('longitud', m), B: P('campo magnético', 'T'), α: ang('ángulo entre el cable y B', { def: '90' }) }, f: ['F = I·L·B·sen(α)'], t: ['Es lo que hace girar los motores eléctricos.'] },
    { id: 'ondas', g: 'Ondas y luz', n: 'Ondas', v: { v: P('velocidad de la onda', ms), λ: P('longitud de onda', m), f: P('frecuencia', 'Hz'), T: P('periodo', s), ω: P('pulsación', 'rad/s'), k: P('número de onda', 'rad/m') }, f: ['v = λ·f', 'T = 1/f', 'ω = 2·π·f', 'k = 2·π/λ'], t: ['Una onda lleva energía, pero no materia.', 'El sonido va a unos 340 m/s en el aire y la luz a 300 000 km/s en el vacío.'] },
    { id: 'mas', g: 'Ondas y luz', n: 'Movimiento armónico simple', v: { A: P('amplitud', m), ω: P('pulsación', 'rad/s'), T: P('periodo', s), f: P('frecuencia', 'Hz'), t: P('tiempo', s), x: D('posición (empieza en A)', m), v_m: P('velocidad máxima', ms), a_m: P('aceleración máxima', a2) }, f: ['ω = 2·π/T', 'f = 1/T', 'x = A·cos(ω·t)', 'v_m = A·ω', 'a_m = A·ω^2'], t: ['La velocidad es máxima en el centro y 0 en los extremos.', 'Con la aceleración pasa al revés.'] },
    { id: 'sonido', g: 'Ondas y luz', n: 'Intensidad del sonido', v: { P: P('potencia del foco', 'W'), r: P('distancia', m), I: P('intensidad', 'W/m²'), I_0: D('intensidad mínima que se oye', 'W/m²', { def: '10^-12' }), β: D('nivel de sonido', 'dB') }, f: ['I = P/(4·π·r^2)', 'β = 10·log(I/I_0)'], t: ['Cada 10 dB más son 10 veces más intensidad.'] },
    { id: 'refraccion', g: 'Ondas y luz', n: 'Refracción de la luz', v: { n_1: P('índice del medio 1', ''), θ_1: ang('ángulo de entrada'), n_2: P('índice del medio 2', ''), θ_2: ang('ángulo de salida'), θ_L: ang('ángulo límite') }, f: ['n_1·sen(θ_1) = n_2·sen(θ_2)', 'sen(θ_L) = n_2/n_1'], t: ['Los ángulos se miden desde la perpendicular a la superficie.', 'Al pasar a un medio con más índice, el rayo se acerca a la perpendicular.', 'Aire: n = 1. Agua: n = 1,33. Vidrio: n = 1,5.'] },
    { id: 'indice', g: 'Ondas y luz', n: 'Índice de refracción', v: { n: P('índice de refracción', ''), v: P('velocidad en el medio', ms), c: D('velocidad de la luz', ms, { def: '3·10^8' }) }, f: ['n = c/v'], t: ['El índice nunca es menor que 1, porque nada va más rápido que la luz en el vacío.'] },
    { id: 'lentes', g: 'Ondas y luz', n: 'Lentes delgadas', v: { s_o: D('distancia del objeto (negativa)', m), s_i: D('distancia de la imagen', m), f: D('distancia focal', m), P: D('potencia', 'D'), A: D('aumento', '') }, f: ['1/s_i - 1/s_o = 1/f', 'P = 1/f', 'A = s_i/s_o'], t: ['El objeto está a la izquierda, por eso su distancia es negativa.', 'Si el aumento es negativo, la imagen sale al revés.', 'La focal es positiva en las convergentes y negativa en las divergentes.'] },
    { id: 'foton', g: 'Física moderna', n: 'Fotones y efecto fotoeléctrico', v: { E: P('energía del fotón', 'J'), f: P('frecuencia', 'Hz'), λ: P('longitud de onda', m), W_0: P('trabajo de extracción', 'J'), E_c: D('energía cinética del electrón', 'J'), h: D('constante de Planck', '', { def: '6,626·10^-34' }), c: D('velocidad de la luz', ms, { def: '3·10^8' }) }, f: ['E = h·f', 'c = λ·f', 'E = W_0 + E_c'], av: (q) => (q.E_c < 0 ? 'Sale negativa: el fotón no tiene energía suficiente y no salta ningún electrón.' : null), t: ['La luz viaja en paquetes de energía llamados fotones.', 'Si la frecuencia es menor que la umbral, no sale ningún electrón por mucha luz que haya.'] },
    { id: 'masaenergia', g: 'Física moderna', n: 'Masa y energía', v: { E: P('energía', 'J'), m: P('masa', kg), c: D('velocidad de la luz', ms, { def: '3·10^8' }) }, f: ['E = m·c^2'], t: ['Una pizca de masa equivale a muchísima energía: así funcionan el Sol y las centrales nucleares.'] },
    { id: 'radiactividad', g: 'Física moderna', n: 'Desintegración radiactiva', v: { N_0: P('núcleos al principio', ''), N: P('núcleos que quedan', ''), λ: P('constante de desintegración', '1/s'), t: P('tiempo', s), T_m: P('periodo de semidesintegración', s) }, f: ['λ = ln(2)/T_m', 'N = N_0·e^(-λ·t)'], t: ['En cada periodo de semidesintegración se queda en la mitad.'] },
    { id: 'moles', g: 'Química', n: 'Moles y disoluciones', v: { n: P('moles', 'mol'), m: P('masa', 'g'), M: P('masa molar', 'g/mol'), C: P('concentración', 'mol/L'), V: P('volumen de disolución', 'L'), N: P('número de partículas', ''), N_A: D('número de Avogadro', '', { def: '6,022·10^23' }) }, f: ['n = m/M', 'C = n/V', 'N = n·N_A'], t: ['Un mol son 6,022·10²³ partículas.', 'La masa molar en g/mol es el mismo número que la masa atómica o molecular.'] },
    { id: 'dilucion', g: 'Química', n: 'Diluciones', v: { C_1: P('concentración inicial', 'mol/L'), V_1: P('volumen inicial', 'L'), C_2: P('concentración final', 'mol/L'), V_2: P('volumen final', 'L') }, f: ['C_1·V_1 = C_2·V_2'], t: ['Al añadir agua, los moles de soluto son los mismos.'] }
  ];
  const lista = (t) => (t.F ||= t.f.map((f) => { const [a, b] = f.split(' = ').map(leer); return { f, a, b, L: [...new Set([...letras(a), ...letras(b)])] }; }));

  /* ---------- resolver ---------- */
  /* pone los números en su sitio */
  const poner = (e, X, d, enPot = false) => {
    if (e.t === 'v' && d[e.n]) { const v = X[e.n], n = d[e.n].ang ? nf((v * 180) / Math.PI) + '°' : nf(v), z = { t: 'z', n }; return n[0] === '-' || (enPot && /·|\^/.test(n)) ? { t: 'p', a: z } : z; }
    if (e.t === '^') return { ...e, a: poner(e.a, X, d, true), b: poner(e.b, X, d) };
    return mapa(e, (q) => poner(q, X, d));
  };
  const cuadra = (q, X) => { const a = val(q.a, X), b = val(q.b, X); return Math.abs(a - b) <= 1e-7 * Math.max(Math.abs(a), Math.abs(b), 1e-290) || Math.abs(a - b) < 1e-12 * Math.max(...q.L.map((l) => Math.abs(X[l]) || 0)); };
  /* saca x de una fórmula. Devuelve { v, pasos, otras } o null si no se puede */
  const sacar = (q, x, X, d, crear) => {
    const n = veces(q.a, x) + veces(q.b, x), pasos = [], val1 = (v) => ({ ...X, [x]: v });
    const listo = (v, mas = {}) => { if (!Number.isFinite(v)) return null; if (d[x].pos && v < 0 && Math.abs(v) > 1e-12) return { malo: `Con esos datos ${d[x].n} sale negativo, y eso no puede ser.` }; return cuadra(q, val1(v)) ? { v, pasos, ...mas } : null; };
    if (n === 1) {
      let P; try { P = despeja(q.a, q.b, x); } catch { return null; }
      const r = P.length ? P[P.length - 1][1] : q.b, v = val(r, X);
      if (Number.isNaN(v)) return { malo: 'Con esos datos sale una raíz negativa o un ángulo imposible: revisa los números.' };
      if (!crear) return listo(v);
      const cam = P.filter((p) => p[2] !== 'Le doy la vuelta'); if (cam.length) pasos.push({ n: `Despejo ${S(V(x))}`, f: cam.map((p) => `${S(p[0])} = ${S(p[1])}`) });
      const su = S(poner(r, X, d)); if (r.t !== 'v') pasos.push({ n: 'Sustituyo', f: [`${S(V(x))} = ${su}`] });
      const raiz = r.t === 'r' && r.k === 2 && d[x].pm;
      return listo(v, raiz ? { pm: d[x].pm } : {});
    }
    // sale dos veces: se ponen los números y queda una ecuación de primer o segundo grado
    const F = (t) => val(q.a, val1(t)) - val(q.b, val1(t)), c0 = F(0), f1 = F(1), f2 = F(-1), A = (f1 + f2) / 2 - c0, B = (f1 - f2) / 2; if (![c0, f1, f2].every(Number.isFinite)) return null;
    const esc = Math.max(Math.abs(A), Math.abs(B), Math.abs(c0)) || 1, t3 = F(3); if (Math.abs(t3 - (9 * A + 3 * B + c0)) > 1e-7 * Math.max(esc, Math.abs(t3))) return null;
    const X2 = { ...X }, d2 = { ...d }; delete d2[x]; const xx = S(V(x));
    pasos.push({ n: 'Sustituyo', f: [`${S(poner(q.a, X2, d2))} = ${S(poner(q.b, X2, d2))}`] });
    const pw = (k, t) => (k < 0 ? ' - ' : ' + ') + (t && Math.abs(Math.abs(k) - 1) < 1e-12 ? '' : nf(Math.abs(k))) + t, par = (k) => (k < 0 || /\^/.test(nf(k)) ? `(${nf(k)})` : nf(k));
    if (Math.abs(A) < 1e-12 * esc) { if (Math.abs(B) < 1e-12 * esc) return null; const v = -c0 / B; pasos.push({ n: `Junto lo que lleva ${xx}`, f: [`${nf(Math.abs(B))}·${xx} = ${nf(B < 0 ? c0 : -c0)}`, `${xx} = (${nf(B < 0 ? c0 : -c0)})/(${nf(Math.abs(B))})`] }); return listo(v); }
    const g = A < 0 ? -1 : 1, a = A * g, b = B * g, c = c0 * g, D = b * b - 4 * a * c, D0 = Math.abs(D) < 1e-9 * Math.max(b * b, Math.abs(4 * a * c)) ? 0 : D;
    pasos.push({ n: 'Queda una ecuación de segundo grado', f: [`${pw(a, xx + '^2').replace(/^ \+ /, '')}${Math.abs(b) > 1e-12 * esc ? pw(b, xx) : ''}${Math.abs(c) > 1e-12 * esc ? pw(c, '') : ''} = 0`] });
    if (D0 < 0) return { malo: `La ecuación no tiene solución: con esos datos no llega a pasar nunca.` };
    pasos.push({ f: [`${xx} = (${b ? nf(-b) + ' ' : ''}± raiz(${par(b)}^2 - 4·${par(a)}·${par(c)}))/(2·${par(a)})`] });
    const sol = [(-b + Math.sqrt(D0)) / 2 / a, (-b - Math.sqrt(D0)) / 2 / a].map((v) => (Math.abs(v) < 1e-9 ? 0 : v)); pasos.push({ f: [`${xx}_1 = ${nf(sol[0])} ; ${xx}_2 = ${nf(sol[1])}`.replace(/(_\w+|_\{[^}]*\})_([12])/g, '$1 ')] });
    if (!d[x].pos) return listo(sol[0], sol[0] !== sol[1] ? { otras: sol } : {});
    const ok = sol.filter((v) => v > 0);
    if (!ok.length) return sol.includes(0) ? listo(0) : { malo: 'Las dos soluciones salen negativas, y eso no puede ser: revisa los datos.' };
    if (ok.length === 1) { pasos.push({ n: `Me quedo con la positiva` }); return listo(ok[0]); }
    ok.sort((p, z) => p - z); return listo(ok[0], ok[0] !== ok[1] ? { otras: sol } : {});
  };
  AS.resolverFisica = (id, datos, pide, { notas = true, enunciado = '' } = {}) => {
    const t = T.find((q) => q.id === id) || nose('Elige un tema.'), d = t.v, X = {}, info = {}, orig = {};
    if (!d[pide]) nose('Elige qué quieres calcular.');
    for (const k in d) { const txt = String(datos[k] ?? '').trim(); if (k === pide) continue; const u = txt || d[k].def; if (!u) continue; const q = leerDato(u, d[k]); orig[k] = q.v; if (d[k].abs) q.v = Math.abs(q.v); if (d[k].pos && q.v < 0) nose(`${d[k].n[0].toUpperCase() + d[k].n.slice(1)}: no puede ser negativo.`); X[k] = q.v; info[k] = { ...q, def: !txt }; }
    if (!Object.values(info).some((q) => !q.def)) nose('Rellena los datos que te da el problema.');
    // fórmulas del tema (y las que valen cuando algo no cambia)
    let F = lista(t), extra = null;
    for (const [p, q, f, n] of t.alt || []) if (!(p in X) && !(q in X) && pide !== p && pide !== q) { const [a, b] = f.split(' = ').map(leer); F = [{ f, a, b, L: [...new Set([...letras(a), ...letras(b)])] }]; extra = n; break; }
    // por niveles: qué se puede calcular con lo que ya se sabe
    const de = {}; let malo = null; const sab = { ...X };
    for (let k = 0; k < 8 && !(pide in sab); k++) {
      const nu = {};
      for (const q of F) { const falta = q.L.filter((l) => !(l in sab)); if (falta.length !== 1 || falta[0] in nu) continue; const r = sacar(q, falta[0], sab, d, false); if (!r) continue; if (r.malo) { if (falta[0] === pide || !malo) malo = r.malo; continue; } nu[falta[0]] = r.v; de[falta[0]] = { q, X: { ...sab } }; }
      if (!Object.keys(nu).length) break; Object.assign(sab, nu);
    }
    if (!(pide in sab)) {
      if (malo) nose(malo);
      const c = F.filter((q) => q.L.includes(pide)).map((q) => q.L.filter((l) => l !== pide && !(l in sab))).filter((l) => l.length).sort((p, q) => p.length - q.length)[0];
      nose(c ? `Faltan datos. Por ejemplo, me vale con saber: ${c.map((l) => `${d[l].n} (${l.replace('_', '')})`).join(' y ')}.` : 'Con esos datos no lo puedo calcular.');
    }
    const orden = [], mira = (k) => { if (!de[k] || orden.includes(k)) return; de[k].q.L.filter((l) => l !== k).forEach(mira); orden.push(k); }; mira(pide);
    const usa = new Set(orden.flatMap((k) => de[k].q.L)), nom = (k) => S(V(k)), o = [];
    if (enunciado.trim()) o.push(enunciado.trim(), '');
    o.push('**Datos**');
    for (const k in info) { if (info[k].def && !usa.has(k)) continue; if (info[k].def && /^0$/.test(d[k].def) && !usa.has(k)) continue; const q = info[k]; o.push(`$${nom(k)} = ${d[k].ang && q.u === '°' ? nf(q.n) + '°' : nf(q.n) + uni(q.u)}${q.conv !== undefined ? ` = ${d[k].ang ? nf(q.conv) + '°' : nf(q.conv) + uni(d[k].u)}` : ''}$${notas ? ` (${llano(d[k].n)})` : ''}`); }
    o.push(`$${nom(pide)} = "?"$${notas ? ` (${llano(d[pide].n)})` : ''}`);
    if (extra) o.push(extra + '.');
    // si los datos venían en otra unidad del mismo tipo (km, años…), el resultado también se da en ella
    const otra = (k, v) => { const G = GRUPOS.find((g) => d[k].u && d[k].u in g), z = G && !d[k].ang && Object.values(info).find((q) => !q.def && q.u !== d[k].u && q.u in G); return z && k === pide ? ` = ${nf((v * G[d[k].u]) / G[z.u])}${uni(z.u)}` : ''; };
    const fin = [];
    orden.forEach((k, i) => {
      const { q } = de[k], Y = {}; for (const l of q.L) if (l !== k) Y[l] = sab[l];
      const r = sacar(q, k, Y, d, true); if (!r || r.malo) nose('El resultado no pasa la comprobación, así que no lo escribo.');
      sab[k] = r.v;
      if (orden.length > 1) o.push(`**${i + 1})** ${i === orden.length - 1 ? 'Ya puedo sacar' : 'Primero saco'} $${nom(k)}$${notas ? `, ${d[k].n}` : ''}:`.replace('Primero saco', i ? 'Ahora saco' : 'Primero saco')); else o.push('**Fórmula**');
      o.push(`$${S(q.a)} = ${S(q.b)}$`);
      for (const p of r.pasos) { if (p.n && notas) o.push(p.n + (p.f ? ':' : '.')); (p.f || []).forEach((f) => o.push(`$${f}$`)); }
      const pm = r.pm && r.v ? '±' : '', txt = r.otras ? r.otras.map((v, j) => `${nom(k)}${/_/.test(nom(k)) ? '' : '_' + (j + 1)} = ${conU(v, d[k])}`).join(' ; ') : `${nom(k)} = ${pm}${conU(r.v, d[k])}${otra(k, r.v)}`;
      if (k === pide) { fin.push(txt); if (r.pm && r.v) fin.nota = r.pm; if (r.otras) fin.nota = d[k].pos ? 'Las dos valen: pasa por ahí dos veces' : 'Salen dos soluciones'; } else { o.push(`$${txt}$`); if (r.otras && notas) o.push('Uso la primera.'); }
    });
    for (const q of orden.map((k) => de[k].q)) if (!cuadra(q, sab)) nose('El resultado no pasa la comprobación, así que no lo escribo.');
    o.push(...fin.map((f) => `> $${f}$`));
    const av = t.av && t.av(sab, orig); if (fin.nota) o.push(fin.nota + '.'); if (av) o.push(av);
    return { lineas: o, valor: sab[pide], valores: sab };
  };

  /* ---------- apuntes ---------- */
  AS.apuntesFisica = (id) => { const t = T.find((q) => q.id === id); return [`# ${t.n}`, ...t.t.map((l) => '- ' + l), '**Fórmulas**', ...lista(t).map((q) => `> $${S(q.a)} = ${S(q.b)}$`), ...(t.alt || []).map(([, , f, n]) => { const [a, b] = f.split(' = ').map(leer); return `${n}: $${S(a)} = ${S(b)}$`; }), '**Qué es cada letra**', ...Object.entries(t.v).map(([k, q]) => `$${S(V(k))}$: ${q.n}${q.u ? ` (${q.u})` : ''}${q.def && !/^(0|90)$/.test(q.def) ? ` = $${q.def.replace(/\^(-?\d+)/, '^($1)')}$` : ''}`)]; };
  AS.apuntesMates = [
    { n: 'Orden de las operaciones', l: ['Se hace siempre en este orden:', '- Primero, los paréntesis (de dentro afuera).', '- Después, las potencias y las raíces.', '- Luego, multiplicaciones y divisiones, de izquierda a derecha.', '- Al final, sumas y restas.', '**Ejemplo**', '$3 + 4·(5 - 2)^2$', '$= 3 + 4·3^2$', '$= 3 + 4·9$', '$= 3 + 36 = 39$', '**Signos al multiplicar o dividir**', 'Iguales dan + y distintos dan −.'] },
    { n: 'Fracciones', l: ['**Sumar y restar**: con el mismo denominador.', '$(1)/(2) + (1)/(3) = (3)/(6) + (2)/(6) = (5)/(6)$', '**Multiplicar**: en línea.', '$(a)/(b)·(c)/(d) = (a·c)/(b·d)$', '**Dividir**: en cruz.', '$(a)/(b):(c)/(d) = (a·d)/(b·c)$', '**Simplificar**: dividir arriba y abajo entre lo mismo.', '$(12)/(18) = (2)/(3)$'] },
    { n: 'Potencias', l: ['$a^m·a^n = a^(m+n)$', '$(a^m)/(a^n) = a^(m-n)$', '$(a^m)^n = a^(m·n)$', '$(a·b)^n = a^n·b^n$', '$a^0 = 1$', '$a^(-n) = (1)/(a^n)$', '$a^((m)/(n)) = raiz[n](a^m)$'] },
    { n: 'Raíces', l: ['$raiz(a·b) = raiz(a)·raiz(b)$', '$raiz((a)/(b)) = (raiz(a))/(raiz(b))$', '$(raiz(a))^2 = a$', 'Solo se suman raíces iguales:', '$2raiz(3) + 5raiz(3) = 7raiz(3)$', '**Racionalizar** es quitar la raíz de abajo:', '$(1)/(raiz(2)) = (raiz(2))/(2)$'] },
    { n: 'Identidades notables', l: ['> $(a + b)^2 = a^2 + 2ab + b^2$', '> $(a - b)^2 = a^2 - 2ab + b^2$', '> $(a + b)(a - b) = a^2 - b^2$', '**Ejemplo**', '$(x + 3)^2 = x^2 + 6x + 9$', '$x^2 - 16 = (x + 4)(x - 4)$'] },
    { n: 'Ecuaciones de segundo grado', l: ['$a·x^2 + b·x + c = 0$', '> $x = (-b ± raiz(b^2 - 4·a·c))/(2·a)$', 'Lo de dentro de la raíz dice cuántas soluciones hay:', '- Positivo: dos soluciones.', '- Cero: una solución doble.', '- Negativo: ninguna solución real.', 'Si falta b, se despeja el cuadrado. Si falta c, se saca x factor común.'] },
    { n: 'Sistemas de ecuaciones', l: ['**Sustitución**: despejo una letra y la meto en la otra ecuación.', '**Igualación**: despejo la misma letra en las dos y las igualo.', '**Reducción**: multiplico para que al sumar se vaya una letra.', '**Cuántas soluciones hay**', '- Una: las rectas se cortan.', '- Ninguna: son paralelas.', '- Infinitas: son la misma recta.'] },
    { n: 'Trigonometría', l: ['En un triángulo rectángulo:', '$sen(α) = ("cateto opuesto")/("hipotenusa")$', '$cos(α) = ("cateto contiguo")/("hipotenusa")$', '$tg(α) = (sen(α))/(cos(α))$', '> $sen^2(α) + cos^2(α) = 1$', '**Valores que hay que saberse**', '$sen(30°) = (1)/(2) ; cos(30°) = (raiz(3))/(2)$', '$sen(45°) = (raiz(2))/(2) ; cos(45°) = (raiz(2))/(2)$', '$sen(60°) = (raiz(3))/(2) ; cos(60°) = (1)/(2)$', '**Teorema de Pitágoras**', '$a^2 = b^2 + c^2$', '**Teorema del seno**', '$(a)/(sen(A)) = (b)/(sen(B)) = (c)/(sen(C))$', '**Teorema del coseno**', '$a^2 = b^2 + c^2 - 2·b·c·cos(A)$'] },
    { n: 'Logaritmos', l: ['> $log_a(x) = y ⇔ a^y = x$', '$log(a·b) = log(a) + log(b)$', '$log((a)/(b)) = log(a) - log(b)$', '$log(a^n) = n·log(a)$', '$log_a(x) = (log(x))/(log(a))$', '$log(1) = 0 ; log(10) = 1 ; ln(e) = 1$'] },
    { n: 'Tabla de derivadas', l: ["$f(x) = k ⇒ f'(x) = 0$", "$f(x) = x^n ⇒ f'(x) = n·x^(n-1)$", "$f(x) = raiz(x) ⇒ f'(x) = (1)/(2raiz(x))$", "$f(x) = e^x ⇒ f'(x) = e^x$", "$f(x) = a^x ⇒ f'(x) = a^x·ln(a)$", "$f(x) = ln(x) ⇒ f'(x) = (1)/(x)$", "$f(x) = sen(x) ⇒ f'(x) = cos(x)$", "$f(x) = cos(x) ⇒ f'(x) = -sen(x)$", "$f(x) = tg(x) ⇒ f'(x) = (1)/(cos^2(x))$", '**Reglas**', "> $(u·v)' = u'·v + u·v'$", "> $((u)/(v))' = (u'·v - u·v')/(v^2)$", "> $(f(u))' = f'(u)·u'$"] },
    { n: 'Tabla de integrales', l: ['$int(x^n; x) = (x^(n+1))/(n+1) + C$', '$int((1)/(x); x) = ln(|x|) + C$', '$int(e^x; x) = e^x + C$', '$int(sen(x); x) = -cos(x) + C$', '$int(cos(x); x) = sen(x) + C$', '$int((1)/(cos^2(x)); x) = tg(x) + C$', '$int((1)/(1 + x^2); x) = arctg(x) + C$', '**Por partes**', '> $int(u; v) = u·v - int(v; u)$', '**Regla de Barrow**', '> $int(f(x); x; a; b) = F(b) - F(a)$'] },
    { n: 'Límites', l: ['**Cuando x va a un número**: se cambia la x por él.', 'Si sale $(0)/(0)$, factorizo y simplifico, o uso L\'Hôpital.', 'Si sale un número entre 0, miro por los dos lados.', '**Cuando x va a infinito**: manda el mayor grado.', '- Gana el de arriba: infinito.', '- Gana el de abajo: 0.', '- Mismo grado: el cociente de los coeficientes.'] },
    { n: 'Áreas y volúmenes', l: ['Triángulo: $A = (b·h)/(2)$', 'Rectángulo: $A = b·h$', 'Trapecio: $A = ((B + b)·h)/(2)$', 'Círculo: $A = π·r^2$', 'Circunferencia: $L = 2·π·r$', 'Cilindro: $V = π·r^2·h$', 'Cono: $V = (π·r^2·h)/(3)$', 'Esfera: $V = (4)/(3)·π·r^3$'] }
  ].map((q) => ({ n: q.n, l: [`# ${q.n}`, ...q.l] }));
  AS.fis = { leerDato, nf, sacar, lista, GRUPOS };
})();
