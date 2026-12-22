/* Caligrabot · tabla de ajustes del modo experto.
   Cada ajuste: [clave, nombre, valor normal, mínimo, máximo, paso, unidad, ayuda]
   tipo especial en «mínimo»: 'lista' (opciones en el siguiente), 'color', 'texto' o 'si'.
   Con todos en su valor normal la hoja sale igual que sin modo experto. */
'use strict';
(function () {
  const AS = window.AS;

  AS.TACHONES = [
    ['raya', 'Una raya', 25], ['doble', 'Dos rayas', 12.5], ['onda', 'Ondas', 12.5], ['garabato', 'Garabato', 25], ['muelle', 'Muelle', 12.5], ['aspa', 'Aspa', 12.5],
    ['triple', 'Tres rayas', 0], ['zigzag', 'Zigzag', 0], ['diagonales', 'Rayitas en diagonal', 0], ['bloque', 'Tapado entero', 0]
  ];
  AS.ERRORES = [
    ['adelanta', 'Empieza la palabra siguiente', 14], ['medias', 'La deja a medias', 36], ['orden', 'Cambia dos letras de orden', 16], ['come', 'Se come una letra', 14], ['confunde', 'Pone otra letra parecida', 20], ['repite', 'Repite una letra', 0]
  ];
  AS.DIBUJOS = [['estrella', 'Estrella', 10], ['espiral', 'Espiral', 10], ['cara', 'Cara', 10], ['corazon', 'Corazón', 10], ['flor', 'Flor', 10], ['cubo', 'Cubo', 10], ['flecha', 'Flecha', 10], ['zigzag', 'Zigzag', 10], ['raya3', 'Tres en raya', 10]];

  const AUTO = 'Con 0 manda el deslizador normal';
  AS.EXPERTO = [
    ['Tachones', 'tachones', [
      ['nTach', 'Tachones por cada 100 palabras', 0, 0, 60, 0.5, '', AUTO],
      ['ritmoAz', 'Reparto irregular', 50, 0, 100, 1, '%', '0: siempre cada tantas palabras. 100: a rachas'],
      ['tachMin', 'Solo palabras de al menos', 3, 1, 12, 1, 'letras'],
      ['tachMax', 'Solo palabras de como mucho', 0, 0, 20, 1, 'letras', '0: sin límite'],
      ['tPasa', 'Pasadas del boli', 1, 1, 5, 1, 'veces', 'Repasa el tachón varias veces'],
      ['tGros', 'Grosor del tachón', 100, 30, 300, 5, '%'],
      ['tAlto', 'Subir o bajar el tachón', 0, -40, 40, 1, '%', 'Más: hacia arriba'],
      ['tSale', 'Cuánto sobresale por los lados', 100, 0, 500, 10, '%'],
      ['tOnda', 'Temblor del tachón', 100, 0, 500, 10, '%'],
      ['tAlfa', 'Opacidad del tachón', 92, 15, 100, 1, '%'],
      ['tColor', 'Color del tachón', '', 'color', null, null, '', 'Sin elegir: el del texto'],
      ['siempre', 'Tachar siempre estas palabras', '', 'texto', 400, null, '', 'Separadas por espacios'],
      ['nunca', 'No equivocarse nunca en', '', 'texto', 400, null, '', 'Separadas por espacios'],
      ['pares', 'Letras que confundes', '', 'texto', 200, null, '', 'Por ejemplo: b-v g-j. Vacío: las habituales']
    ]],
    ['Letra a letra', 'reglas', []],
    ['Típex, repasos y olvidos', '', [
      ['nTipex', 'Típex por cada 100 palabras', 0, 0, 60, 0.5, '', AUTO],
      ['txMargen', 'Tamaño de la mancha de típex', 100, 50, 250, 5, '%'],
      ['txDeja', 'Se nota lo de debajo', 6, 0, 60, 1, '%'],
      ['txColor', 'Color del típex', '#fefefe', 'color'],
      ['nRepa', 'Letras repasadas por cada 100 palabras', 0, 0, 60, 0.5, '', AUTO],
      ['repaOtra', 'Al repasar, debajo había otra letra', 60, 0, 100, 1, '%'],
      ['repaMueve', 'Desajuste al repasar', 100, 0, 600, 10, '%'],
      ['nEnci', 'Palabras metidas encima por cada 100', 0, 0, 60, 0.5, '', AUTO],
      ['enciMax', 'Palabras encima de hasta', 8, 1, 20, 1, 'letras'],
      ['enciTam', 'Tamaño de la palabra encima', 74, 40, 110, 1, '%'],
      ['enciAlt', 'Altura de la palabra encima', 92, 50, 150, 1, '%'],
      ['enciMarca', 'Marca de la palabra encima', 'pico', 'lista', [['pico', 'Pico hacia arriba ∧'], ['uve', 'Pico hacia abajo ∨'], ['raya', 'Una rayita'], ['nada', 'Sin marca']]]
    ]],
    ['Posición y tamaño del texto', '', [
      ['subir', 'Subir o bajar todo el texto', 0, -50, 50, 1, '%', 'Respecto al renglón. Más: hacia arriba'],
      ['ancho', 'Letra estrecha o ancha', 100, 60, 170, 1, '%'],
      ['espLet', 'Aire extra entre letras', 0, -15, 60, 1, '%'],
      ['hueco', 'Hueco ideal entre dos letras', 13, 0, 50, 0.5, '%', 'Para la separación pareja'],
      ['espPal', 'Espacio entre palabras', 40, 15, 150, 1, '%'],
      ['espMin', 'Espacio mínimo entre palabras', 62, 20, 100, 1, '%', 'Del espacio normal'],
      ['apMin', 'Cuánto puede apretar al llegar al borde', 50, 0, 60, 1, '%', '0: no aprieta y puede llegar justo al borde'],
      ['idxTam', 'Tamaño de exponentes y subíndices', 62, 35, 100, 1, '%'],
      ['idxSube', 'Altura de los exponentes', 46, 0, 100, 1, '%'],
      ['idxBaja', 'Bajada de los subíndices', 17, 0, 80, 1, '%'],
      ['sangria', 'Sangría de cada párrafo', 0, 0, 60, 1, 'mm'],
      ['parr', 'Renglones libres entre párrafos', 0, 0, 4, 1, '']
    ]],
    ['Pulso: cuánto se mueve cada cosa', '', [
      ['aGir', 'Giro máximo de cada letra', 4.5, 0, 45, 0.5, '°', 'Estos valores se multiplican por «Imperfección» y por su deslizador'],
      ['aTam', 'Diferencia de tamaño', 9, 0, 70, 1, '%'],
      ['aAncho', 'Diferencia de anchura', 7, 0, 60, 1, '%'],
      ['aInc', 'Diferencia de inclinación', 5, 0, 60, 1, '%'],
      ['aBase', 'Letras que suben y bajan', 4.5, 0, 60, 0.5, '%'],
      ['aHueco', 'Diferencia de huecos entre letras', 3.5, 0, 40, 0.5, '%'],
      ['aPal', 'Diferencia de espacios entre palabras', 30, 0, 150, 1, '%'],
      ['aSlope', 'Renglones cuesta arriba o abajo', 1.2, 0, 12, 0.1, '%'],
      ['memR', 'Los renglones vecinos se parecen', 45, 0, 95, 1, '%'],
      ['aOnda', 'Ondulación del renglón', 5, 0, 60, 1, '%'],
      ['lOnda', 'Largo de cada onda', 20, 3, 100, 1, 'letras'],
      ['aFlota', 'El renglón entero sube o baja', 100, 0, 800, 10, '%'],
      ['noRep', 'No repetir las últimas versiones de una letra', 1, 0, 8, 1, ''],
      ['nVers', 'Versiones que se usan de cada letra', 0, 0, 12, 1, '', '0: todas']
    ]],
    ['Cansancio', '', [
      ['canF', 'Cuánto empeora la letra', 130, 0, 500, 5, '%', 'Hace falta subir «Cansancio»'],
      ['canIni', 'Empieza a cansarse en', 0, 0, 95, 1, '%', 'De la hoja'],
      ['canHoja', 'Cansancio que arrastra cada hoja', 35, 0, 100, 1, '%'],
      ['canTam', 'Cuánto crece la letra al cansarse', 8, -40, 60, 1, '%']
    ]],
    ['Márgenes irregulares', '', [
      ['mGiro', 'Cuánto se tuerce el margen', 24, 0, 90, 1, 'mm'],
      ['mDentro', 'Se tuerce hacia dentro', 75, 0, 100, 1, '%', 'El resto de hojas, hacia fuera'],
      ['mIzq', 'Baile del inicio de renglón', 5.5, 0, 40, 0.5, 'mm'],
      ['mIzqP', 'Renglones que empiezan muy metidos', 15, 0, 100, 1, '%'],
      ['mIzqG', 'Cuánto se meten esos renglones', 9, 0, 60, 1, 'mm'],
      ['mDerP', 'Renglones que se pasan del margen derecho', 24, 0, 100, 1, '%'],
      ['mDerS', 'Cuánto se pasan', 11, 0, 40, 1, 'mm'],
      ['mDerC', 'Cuánto se quedan cortos los demás', 30, 0, 100, 1, 'mm'],
      ['mAlt', 'Renglones que puede bajar el inicio', 4, 0, 15, 1, '']
    ]],
    ['Títulos, listas y recuadros', '', [
      ['h1Tam', 'Tamaño del título', 142, 80, 300, 1, '%'],
      ['h2Tam', 'Tamaño del subtítulo', 116, 80, 250, 1, '%'],
      ['hAl', 'Posición de los títulos', 'i', 'lista', [['i', 'Izquierda'], ['c', 'Centro'], ['d', 'Derecha']]],
      ['h1Sub', 'Subrayado del título', 'una', 'lista', [['una', 'Una línea'], ['dos', 'Dos líneas'], ['onda', 'Ondulado'], ['nada', 'Sin subrayar']]],
      ['h2Sub', 'Subrayado del subtítulo', 'nada', 'lista', [['nada', 'Sin subrayar'], ['una', 'Una línea'], ['dos', 'Dos líneas'], ['onda', 'Ondulado']]],
      ['hSep', 'Distancia del subrayado', 24, 5, 80, 1, '%'],
      ['hGros', 'Grosor del subrayado', 100, 30, 400, 5, '%'],
      ['hError', 'Equivocaciones en los títulos', 35, 0, 100, 1, '%', 'Respecto al resto del texto'],
      ['vin', 'Viñeta de las listas', 'punto', 'lista', [['punto', 'Punto'], ['guion', 'Guion'], ['flecha', 'Flecha'], ['cuadro', 'Cuadrado'], ['aspa', 'Aspa']]],
      ['vinTam', 'Tamaño de la viñeta', 100, 40, 400, 5, '%'],
      ['lSang', 'Sangría de las listas', 105, 60, 400, 5, '%'],
      ['rGros', 'Grosor de los recuadros', 100, 30, 400, 5, '%'],
      ['rTiem', 'Temblor de los recuadros', 100, 0, 600, 10, '%'],
      ['rSale', 'Las esquinas se cruzan', 100, -100, 600, 10, '%'],
      ['rFondo', 'Fondo de los recuadros', 0, 0, 40, 1, '%'],
      ['acento', 'Color de recuadros y texto en color', '', 'color', null, null, '', 'Sin elegir: el de los títulos'],
      ['hlColor', 'Color del subrayador', '#ffd84a', 'color'],
      ['hlAlfa', 'Fuerza del subrayador', 50, 10, 100, 1, '%'],
      ['hlAlto', 'Altura del subrayador', 100, 20, 180, 5, '%']
    ]],
    ['Boli y tinta', '', [
      ['tintaA', 'Intensidad de la tinta', 100, 25, 100, 1, '%'],
      ['presA', 'Subidas y bajadas de presión', 20, 0, 80, 1, '%'],
      ['presL', 'Cada cuánto cambia la presión', 5, 1, 40, 1, 'letras'],
      ['presR', 'Diferencia entre letras', 24, 0, 90, 1, '%'],
      ['presMin', 'Lo más claro que puede salir', 50, 10, 100, 1, '%'],
      ['textura', 'Grano del trazo', -1, -1, 6, 1, '', '-1: el propio de cada boli'],
      ['secoN', 'Zonas donde falla el boli', 26, 1, 120, 1, '', 'Con «Boli que falla» al 100 %'],
      ['secoT', 'Tamaño de esas zonas', 100, 20, 400, 5, '%'],
      ['manN', 'Manchas por hoja', 14, 1, 80, 1, '', 'Con «Manchas de tinta» al 100 %'],
      ['manT', 'Tamaño máximo de las manchas', 24, 4, 150, 1, '%'],
      ['borN', 'Borrones por hoja', 6, 1, 40, 1, '', 'Con «Borrones de la mano» al 100 %'],
      ['borL', 'Largo del borrón', 60, 5, 400, 5, '%'],
      ['borA', 'Fuerza del borrón', 100, 20, 500, 10, '%']
    ]],
    ['Garabatos', 'dibujos', [
      ['garN', 'Garabatos por hoja', 7, 1, 30, 1, '', 'Con «Garabatos en los márgenes» al 100 %'],
      ['garT', 'Tamaño', 100, 30, 300, 5, '%'],
      ['garAb', 'Abajo en vez de en el margen', 45, 0, 100, 1, '%'],
      ['garColor', 'Color', '', 'color', null, null, '', 'Sin elegir: el del texto']
    ]],
    ['Papel', '', [
      ['pColor', 'Color del papel', '', 'color', null, null, '', 'No afecta al pergamino'],
      ['lColor', 'Color de las líneas', '', 'color'],
      ['lFuerza', 'Fuerza de las líneas', 100, 0, 260, 5, '%'],
      ['lGros', 'Grosor de las líneas', 100, 50, 500, 10, '%'],
      ['cuadro', 'Tamaño de cuadros y puntos', 50, 15, 200, 1, '%', 'Del espacio entre renglones'],
      ['mLinea', 'Línea roja del margen', true, 'si'],
      ['mColor', 'Color de la línea del margen', '', 'color'],
      ['mPos', 'Mover la línea del margen', 0, -30, 30, 0.5, 'mm'],
      ['arrN', 'Número de arrugas', 34, 1, 150, 1, '', 'Con «Papel arrugado» al 100 %'],
      ['arrF', 'Fuerza de las arrugas', 100, 10, 400, 10, '%'],
      ['dobF', 'Fuerza de los dobleces', 100, 10, 300, 10, '%'],
      ['dobH', 'Doblez horizontal', true, 'si'], ['dobV', 'Doblez vertical', true, 'si'],
      ['agN', 'Agujeros de archivador', 4, 1, 12, 1, ''],
      ['agT', 'Tamaño de los agujeros', 100, 40, 250, 5, '%'],
      ['cafX', 'Marca de café, a lo ancho', 0, 0, 100, 1, '%', '0: donde caiga'],
      ['cafY', 'Marca de café, a lo alto', 0, 0, 100, 1, '%', '0: donde caiga'],
      ['cafT', 'Tamaño de la marca de café', 100, 30, 300, 5, '%'],
      ['cafF', 'Fuerza de la marca de café', 100, 20, 400, 10, '%'],
      ['dorA', 'Cuánto se transparenta el dorso', 5, 1, 40, 1, '%']
    ]],
    ['Foto y escáner', '', [
      ['fGiro', 'Hoja torcida', 100, 0, 800, 10, '%'],
      ['fZoom', 'Tamaño de la hoja en la foto', 94.5, 60, 100, 0.5, '%'],
      ['fSombra', 'Sombra de la foto', 40, 0, 90, 1, '%'],
      ['fRuido', 'Ruido de la cámara', 100, 0, 600, 10, '%'],
      ['fTono', 'Luz de la foto', '#fbf3e4', 'color'],
      ['mesa', 'Color de la mesa', '#6b4a31', 'color'],
      ['eSombra', 'Sombra del borde al escanear', 14, 0, 70, 1, '%']
    ]],
    ['Azar', 'azar', [
      ['sem0', 'Qué versión de cada letra', 0, 0, 9999, 1, '', 'Cambia un número y solo cambia eso; el resto de la hoja se queda igual'],
      ['sem1', 'Dónde se equivoca y cómo tacha', 0, 0, 9999, 1, ''],
      ['sem2', 'Pulso y anchura', 0, 0, 9999, 1, ''],
      ['sem3', 'Garabatos, manchas y borrones', 0, 0, 9999, 1, ''],
      ['sem4', 'Márgenes', 0, 0, 9999, 1, ''],
      ['sem6', 'Arrugas, café y foto', 0, 0, 9999, 1, '']
    ]]
  ];

  /* medidas de una regla «letra a letra» */
  AS.REGLA = [
    ['y', 'Subir o bajar', 0, -100, 100, 1, '%'], ['s', 'Tamaño', 100, 30, 250, 1, '%'], ['sx', 'Anchura', 100, 40, 250, 1, '%'], ['rot', 'Giro', 0, -60, 60, 1, '°'], ['k', 'Inclinación', 0, -60, 60, 1, '%'],
    ['izq', 'Espacio antes', 0, -40, 150, 1, '%'], ['der', 'Espacio después', 0, -40, 150, 1, '%'], ['g', 'Grosor', 0, -100, 150, 5, ''], ['a', 'Opacidad', 100, 15, 100, 1, '%'], ['az', 'Cuánto baila', 100, 0, 600, 10, '%'], ['p', 'Se aplica al', 100, 1, 100, 1, '%']
  ];

  const pesos = (l) => Object.fromEntries(l.map(([k, , p]) => [k, p]));
  const lista = AS.EXPERTO.flatMap((s) => s[2]);
  AS.XDEF = { ...Object.fromEntries(lista.map((a) => [a[0], a[2]])), pT: pesos(AS.TACHONES), pE: pesos(AS.ERRORES), pD: pesos(AS.DIBUJOS), reglas: [] };
  const porClave = new Map(lista.map((a) => [a[0], a]));

  const num = (v, a, b, d) => { v = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v; return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
  const color = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null);
  /* valor válido para un ajuste, o undefined si no sirve */
  AS.valorX = (k, v) => {
    const a = porClave.get(k);
    if (!a) return undefined;
    if (a[3] === 'lista') return a[4].some(([o]) => o === v) ? v : undefined;
    if (a[3] === 'si') return typeof v === 'boolean' ? v : undefined;
    if (a[3] === 'color') return v === '' ? '' : color(v) ?? undefined;
    if (a[3] === 'texto') return typeof v === 'string' ? v.slice(0, a[4]) : undefined;
    const n = num(v, a[3], a[4]);
    return n === undefined ? undefined : a[5] >= 1 ? Math.round(n) : Math.round(n * 100) / 100;
  };
  const limpiarRegla = (r) => {
    if (!r || typeof r !== 'object') return null;
    const o = { l: typeof r.l === 'string' ? r.l.slice(0, 200) : '', pos: ['', 'ini', 'med', 'fin'].includes(r.pos) ? r.pos : '', vers: typeof r.vers === 'string' ? r.vers.slice(0, 60) : '', color: color(r.color) || '', off: !!r.off };
    for (const [k, , d, a, b] of AS.REGLA) o[k] = num(r[k], a, b, d);
    return o;
  };
  AS.nuevaRegla = (r = {}) => limpiarRegla(r);
  /* deja solo lo que se ha cambiado y es válido: sirve para lo guardado y para los archivos importados */
  AS.limpiarX = (x) => {
    const o = {};
    if (!x || typeof x !== 'object') return o;
    for (const [k] of lista) { const v = k in x ? AS.valorX(k, x[k]) : undefined; if (v !== undefined && v !== AS.XDEF[k]) o[k] = v; }
    for (const p of ['pT', 'pE', 'pD']) {
      if (!x[p] || typeof x[p] !== 'object') continue;
      const q = {};
      for (const k in AS.XDEF[p]) q[k] = num(x[p][k], 0, 100, 0);
      if (Object.keys(q).some((k) => q[k] !== AS.XDEF[p][k])) o[p] = q;
    }
    if (Array.isArray(x.reglas)) { const r = x.reglas.slice(0, 40).map(limpiarRegla).filter(Boolean); if (r.length) o.reglas = r; }
    return o;
  };
  /* ajustes normales: algunos admiten más del 100 % escribiendo el número */
  AS.TOPE = { tamV: 200, girV: 200, baseV: 200, espV: 200, torcV: 200, margV: 200, mI: 100, mD: 100, mS: 150, mF: 150 };
  const LISTAS = { tipoTach: ['mezcla', ...AS.TACHONES.map((t) => t[0])], boli: ['boli', 'gel', 'pluma', 'lapiz', 'rotulador'], acabado: ['limpio', 'escaner', 'foto'] };
  AS.limpiarOp = (op) => {
    const o = { ...AS.OPC };
    if (!op || typeof op !== 'object') return o;
    for (const k in AS.OPC) {
      const d = AS.OPC[k], v = op[k];
      if (typeof d === 'number') o[k] = num(v, /^m[IDSF]$/.test(k) ? 3 : 0, AS.TOPE[k] || 100, d);
      else if (typeof d === 'boolean') o[k] = typeof v === 'boolean' ? v : d;
      else if (LISTAS[k]?.includes(v)) o[k] = v;
    }
    const x = AS.limpiarX(op.x);
    if (Object.keys(x).length) o.x = x;
    return o;
  };
  /* reparte según los pesos: u entre 0 y 1 → clave, o null si todos valen 0 */
  AS.sortear = (pesos, u) => {
    const l = Object.entries(pesos).filter(([, p]) => p > 0), t = l.reduce((a, [, p]) => a + p, 0);
    if (!t) return null;
    let s = u * t;
    for (const [k, p] of l) { if (s < p) return k; s -= p; }
    return l[l.length - 1][0];
  };
})();
