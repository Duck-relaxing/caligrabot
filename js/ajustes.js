/* Caligrabot · table of expert-mode settings.
   Each setting: [key, name, normal value, minimum, maximum, step, unit, help]
   special type in "minimum": 'lista' (options in the next one), 'color', 'texto' or 'si'.
   With all of them at their normal value the page comes out the same as without expert mode. */
'use strict';
(function () {
  const AS = window.AS;

  AS.TACHONES = [
    ['raya', _t('Una raya'), 25], ['doble', _t('Dos rayas'), 12.5], ['onda', _t('Ondas'), 12.5], ['garabato', _t('Garabato'), 25], ['muelle', _t('Muelle'), 12.5], ['aspa', _t('Aspa'), 12.5],
    ['triple', _t('Tres rayas'), 0], ['zigzag', _t('Zigzag'), 0], ['diagonales', _t('Rayitas en diagonal'), 0], ['bloque', _t('Tapado entero'), 0]
  ];
  AS.ERRORES = [
    ['adelanta', _t('Empieza la palabra siguiente'), 14], ['medias', _t('La deja a medias'), 36], ['orden', _t('Cambia dos letras de orden'), 16], ['come', _t('Se come una letra'), 14], ['confunde', _t('Pone otra letra parecida'), 20], ['repite', _t('Repite una letra'), 0]
  ];
  AS.DIBUJOS = [['estrella', _t('Estrella'), 10], ['espiral', _t('Espiral'), 10], ['cara', _t('Cara'), 10], ['corazon', _t('Corazón'), 10], ['flor', _t('Flor'), 10], ['cubo', _t('Cubo'), 10], ['flecha', _t('Flecha'), 10], ['zigzag', _t('Zigzag'), 10], ['raya3', _t('Tres en raya'), 10]];

  const AUTO = _t('Con 0 manda el deslizador normal');
  AS.EXPERTO = [
    [_t('Tachones'), 'tachones', [
      ['nTach', _t('Tachones por cada 100 palabras'), 0, 0, 60, 0.5, '', AUTO],
      ['ritmoAz', _t('Reparto irregular'), 50, 0, 100, 1, '%', _t('0: siempre cada tantas palabras. 100: a rachas')],
      ['tachMin', _t('Solo palabras de al menos'), 3, 1, 12, 1, _t('letras')],
      ['tachMax', _t('Solo palabras de como mucho'), 0, 0, 20, 1, _t('letras'), _t('0: sin límite')],
      ['tPasa', _t('Pasadas del boli'), 1, 1, 5, 1, _t('veces'), _t('Repasa el tachón varias veces')],
      ['tGros', _t('Grosor del tachón'), 100, 30, 300, 5, '%'],
      ['tAlto', _t('Subir o bajar el tachón'), 0, -40, 40, 1, '%', _t('Más: hacia arriba')],
      ['tSale', _t('Cuánto sobresale por los lados'), 100, 0, 500, 10, '%'],
      ['tOnda', _t('Temblor del tachón'), 100, 0, 500, 10, '%'],
      ['tAlfa', _t('Opacidad del tachón'), 92, 15, 100, 1, '%'],
      ['tColor', _t('Color del tachón'), '', 'color', null, null, '', _t('Sin elegir: el del texto')],
      ['siempre', _t('Tachar siempre estas palabras'), '', 'texto', 400, null, '', _t('Separadas por espacios')],
      ['nunca', _t('No equivocarse nunca en'), '', 'texto', 400, null, '', _t('Separadas por espacios')],
      ['pares', _t('Letras que confundes'), '', 'texto', 200, null, '', _t('Por ejemplo: b-v g-j. Vacío: las habituales')]
    ]],
    [_t('Letra a letra'), 'reglas', []],
    [_t('Típex, repasos y olvidos'), '', [
      ['nTipex', _t('Típex por cada 100 palabras'), 0, 0, 60, 0.5, '', AUTO],
      ['txMargen', _t('Tamaño de la mancha de típex'), 100, 50, 250, 5, '%'],
      ['txDeja', _t('Se nota lo de debajo'), 6, 0, 60, 1, '%'],
      ['txColor', _t('Color del típex'), '#fefefe', 'color'],
      ['nRepa', _t('Letras repasadas por cada 100 palabras'), 0, 0, 60, 0.5, '', AUTO],
      ['repaOtra', _t('Al repasar, debajo había otra letra'), 60, 0, 100, 1, '%'],
      ['repaMueve', _t('Desajuste al repasar'), 100, 0, 600, 10, '%'],
      ['nEnci', _t('Palabras metidas encima por cada 100'), 0, 0, 60, 0.5, '', AUTO],
      ['enciMax', _t('Palabras encima de hasta'), 8, 1, 20, 1, _t('letras')],
      ['enciTam', _t('Tamaño de la palabra encima'), 74, 40, 110, 1, '%'],
      ['enciAlt', _t('Altura de la palabra encima'), 92, 50, 150, 1, '%'],
      ['enciMarca', _t('Marca de la palabra encima'), 'pico', 'lista', [['pico', _t('Pico hacia arriba ∧')], ['uve', _t('Pico hacia abajo ∨')], ['raya', _t('Una rayita')], ['nada', _t('Sin marca')]]]
    ]],
    [_t('Posición y tamaño del texto'), '', [
      ['subir', _t('Subir o bajar todo el texto'), 0, -50, 50, 1, '%', _t('Respecto al renglón. Más: hacia arriba')],
      ['ancho', _t('Letra estrecha o ancha'), 100, 60, 170, 1, '%'],
      ['espLet', _t('Aire extra entre letras'), 0, -15, 60, 1, '%'],
      ['hueco', _t('Hueco ideal entre dos letras'), 13, 0, 50, 0.5, '%', _t('Para la separación pareja')],
      ['espPal', _t('Espacio entre palabras'), 40, 15, 150, 1, '%'],
      ['espMin', _t('Espacio mínimo entre palabras'), 62, 20, 100, 1, '%', _t('Del espacio normal')],
      ['apMin', _t('Cuánto puede apretar al llegar al borde'), 50, 0, 60, 1, '%', _t('0: no aprieta y puede llegar justo al borde')],
      ['idxTam', _t('Tamaño de exponentes y subíndices'), 62, 35, 100, 1, '%'],
      ['idxSube', _t('Altura de los exponentes'), 46, 0, 100, 1, '%'],
      ['idxBaja', _t('Bajada de los subíndices'), 17, 0, 80, 1, '%'],
      ['sangria', _t('Sangría de cada párrafo'), 0, 0, 60, 1, 'mm'],
      ['parr', _t('Renglones libres entre párrafos'), 0, 0, 4, 1, '']
    ]],
    [_t('Pulso: cuánto se mueve cada cosa'), '', [
      ['aGir', _t('Giro máximo de cada letra'), 4.5, 0, 45, 0.5, '°', _t('Estos valores se multiplican por «Imperfección» y por su deslizador')],
      ['aTam', _t('Diferencia de tamaño'), 9, 0, 70, 1, '%'],
      ['aAncho', _t('Diferencia de anchura'), 7, 0, 60, 1, '%'],
      ['aInc', _t('Diferencia de inclinación'), 5, 0, 60, 1, '%'],
      ['aBase', _t('Letras que suben y bajan'), 4.5, 0, 60, 0.5, '%'],
      ['aHueco', _t('Diferencia de huecos entre letras'), 3.5, 0, 40, 0.5, '%'],
      ['aPal', _t('Diferencia de espacios entre palabras'), 30, 0, 150, 1, '%'],
      ['aSlope', _t('Renglones cuesta arriba o abajo'), 1.2, 0, 12, 0.1, '%'],
      ['memR', _t('Los renglones vecinos se parecen'), 45, 0, 95, 1, '%'],
      ['aOnda', _t('Ondulación del renglón'), 5, 0, 60, 1, '%'],
      ['lOnda', _t('Largo de cada onda'), 20, 3, 100, 1, _t('letras')],
      ['aFlota', _t('El renglón entero sube o baja'), 100, 0, 800, 10, '%'],
      ['noRep', _t('No repetir las últimas versiones de una letra'), 1, 0, 8, 1, ''],
      ['nVers', _t('Versiones que se usan de cada letra'), 0, 0, 12, 1, '', _t('0: todas')]
    ]],
    [_t('Cansancio'), '', [
      ['canF', _t('Cuánto empeora la letra'), 130, 0, 500, 5, '%', _t('Hace falta subir «Cansancio»')],
      ['canIni', _t('Empieza a cansarse en'), 0, 0, 95, 1, '%', _t('De la hoja')],
      ['canHoja', _t('Cansancio que arrastra cada hoja'), 35, 0, 100, 1, '%'],
      ['canTam', _t('Cuánto crece la letra al cansarse'), 8, -40, 60, 1, '%']
    ]],
    [_t('Márgenes irregulares'), '', [
      ['mGiro', _t('Cuánto se tuerce el margen'), 24, 0, 90, 1, 'mm'],
      ['mDentro', _t('Se tuerce hacia dentro'), 75, 0, 100, 1, '%', _t('El resto de hojas, hacia fuera')],
      ['mIzq', _t('Baile del inicio de renglón'), 5.5, 0, 40, 0.5, 'mm'],
      ['mIzqP', _t('Renglones que empiezan muy metidos'), 15, 0, 100, 1, '%'],
      ['mIzqG', _t('Cuánto se meten esos renglones'), 9, 0, 60, 1, 'mm'],
      ['mDerP', _t('Renglones que se pasan del margen derecho'), 24, 0, 100, 1, '%'],
      ['mDerS', _t('Cuánto se pasan'), 11, 0, 40, 1, 'mm'],
      ['mDerC', _t('Cuánto se quedan cortos los demás'), 30, 0, 100, 1, 'mm'],
      ['mAlt', _t('Renglones que puede bajar el inicio'), 4, 0, 15, 1, '']
    ]],
    [_t('Títulos, listas y recuadros'), '', [
      ['h1Tam', _t('Tamaño del título'), 142, 80, 300, 1, '%'],
      ['h2Tam', _t('Tamaño del subtítulo'), 116, 80, 250, 1, '%'],
      ['hAl', _t('Posición de los títulos'), 'i', 'lista', [['i', _t('Izquierda')], ['c', _t('Centro')], ['d', _t('Derecha')]]],
      ['h1Sub', _t('Subrayado del título'), 'una', 'lista', [['una', _t('Una línea')], ['dos', _t('Dos líneas')], ['onda', _t('Ondulado')], ['nada', _t('Sin subrayar')]]],
      ['h2Sub', _t('Subrayado del subtítulo'), 'nada', 'lista', [['nada', _t('Sin subrayar')], ['una', _t('Una línea')], ['dos', _t('Dos líneas')], ['onda', _t('Ondulado')]]],
      ['hSep', _t('Distancia del subrayado'), 24, 5, 80, 1, '%'],
      ['hGros', _t('Grosor del subrayado'), 100, 30, 400, 5, '%'],
      ['hError', _t('Equivocaciones en los títulos'), 35, 0, 100, 1, '%', _t('Respecto al resto del texto')],
      ['vin', _t('Viñeta de las listas'), 'punto', 'lista', [['punto', _t('Punto')], ['guion', _t('Guion')], ['flecha', _t('Flecha')], ['cuadro', _t('Cuadrado')], ['aspa', _t('Aspa')]]],
      ['vinTam', _t('Tamaño de la viñeta'), 100, 40, 400, 5, '%'],
      ['lSang', _t('Sangría de las listas'), 105, 60, 400, 5, '%'],
      ['rGros', _t('Grosor de los recuadros'), 100, 30, 400, 5, '%'],
      ['rTiem', _t('Temblor de los recuadros'), 100, 0, 600, 10, '%'],
      ['rSale', _t('Las esquinas se cruzan'), 100, -100, 600, 10, '%'],
      ['rFondo', _t('Fondo de los recuadros'), 0, 0, 40, 1, '%'],
      ['acento', _t('Color de recuadros y texto en color'), '', 'color', null, null, '', _t('Sin elegir: el de los títulos')],
      ['hlColor', _t('Color del subrayador'), '#ffd84a', 'color'],
      ['hlAlfa', _t('Fuerza del subrayador'), 50, 10, 100, 1, '%'],
      ['hlAlto', _t('Altura del subrayador'), 100, 20, 180, 5, '%']
    ]],
    [_t('Boli y tinta'), '', [
      ['tintaA', _t('Intensidad de la tinta'), 100, 25, 100, 1, '%'],
      ['presA', _t('Subidas y bajadas de presión'), 20, 0, 80, 1, '%'],
      ['presL', _t('Cada cuánto cambia la presión'), 5, 1, 40, 1, _t('letras')],
      ['presR', _t('Diferencia entre letras'), 24, 0, 90, 1, '%'],
      ['presMin', _t('Lo más claro que puede salir'), 50, 10, 100, 1, '%'],
      ['textura', _t('Grano del trazo'), -1, -1, 6, 1, '', _t('-1: el propio de cada boli')],
      ['secoN', _t('Zonas donde falla el boli'), 26, 1, 120, 1, '', _t('Con «Boli que falla» al 100 %')],
      ['secoT', _t('Tamaño de esas zonas'), 100, 20, 400, 5, '%'],
      ['manN', _t('Manchas por hoja'), 14, 1, 80, 1, '', _t('Con «Manchas de tinta» al 100 %')],
      ['manT', _t('Tamaño máximo de las manchas'), 24, 4, 150, 1, '%'],
      ['borN', _t('Borrones por hoja'), 6, 1, 40, 1, '', _t('Con «Borrones de la mano» al 100 %')],
      ['borL', _t('Largo del borrón'), 60, 5, 400, 5, '%'],
      ['borA', _t('Fuerza del borrón'), 100, 20, 500, 10, '%']
    ]],
    [_t('Garabatos'), 'dibujos', [
      ['garN', _t('Garabatos por hoja'), 7, 1, 30, 1, '', _t('Con «Garabatos en los márgenes» al 100 %')],
      ['garT', _t('Tamaño'), 100, 30, 300, 5, '%'],
      ['garAb', _t('Abajo en vez de en el margen'), 45, 0, 100, 1, '%'],
      ['garColor', _t('Color'), '', 'color', null, null, '', _t('Sin elegir: el del texto')]
    ]],
    [_t('Papel'), '', [
      ['pColor', _t('Color del papel'), '', 'color', null, null, '', _t('No afecta al pergamino')],
      ['lColor', _t('Color de las líneas'), '', 'color'],
      ['lFuerza', _t('Fuerza de las líneas'), 100, 0, 260, 5, '%'],
      ['lGros', _t('Grosor de las líneas'), 100, 50, 500, 10, '%'],
      ['cuadro', _t('Tamaño de cuadros y puntos'), 50, 15, 200, 1, '%', _t('Del espacio entre renglones')],
      ['mLinea', _t('Línea roja del margen'), true, 'si'],
      ['mColor', _t('Color de la línea del margen'), '', 'color'],
      ['mPos', _t('Mover la línea del margen'), 0, -30, 30, 0.5, 'mm'],
      ['arrN', _t('Número de arrugas'), 34, 1, 150, 1, '', _t('Con «Papel arrugado» al 100 %')],
      ['arrF', _t('Fuerza de las arrugas'), 100, 10, 400, 10, '%'],
      ['dobF', _t('Fuerza de los dobleces'), 100, 10, 300, 10, '%'],
      ['dobH', _t('Doblez horizontal'), true, 'si'], ['dobV', _t('Doblez vertical'), true, 'si'],
      ['agN', _t('Agujeros de archivador'), 4, 1, 12, 1, ''],
      ['agT', _t('Tamaño de los agujeros'), 100, 40, 250, 5, '%'],
      ['cafX', _t('Marca de café, a lo ancho'), 0, 0, 100, 1, '%', _t('0: donde caiga')],
      ['cafY', _t('Marca de café, a lo alto'), 0, 0, 100, 1, '%', _t('0: donde caiga')],
      ['cafT', _t('Tamaño de la marca de café'), 100, 30, 300, 5, '%'],
      ['cafF', _t('Fuerza de la marca de café'), 100, 20, 400, 10, '%'],
      ['dorA', _t('Cuánto se transparenta el dorso'), 5, 1, 40, 1, '%']
    ]],
    [_t('Foto y escáner'), '', [
      ['fGiro', _t('Hoja torcida'), 100, 0, 800, 10, '%'],
      ['fZoom', _t('Tamaño de la hoja en la foto'), 94.5, 60, 100, 0.5, '%'],
      ['fSombra', _t('Sombra de la foto'), 40, 0, 90, 1, '%'],
      ['fRuido', _t('Ruido de la cámara'), 100, 0, 600, 10, '%'],
      ['fTono', _t('Luz de la foto'), '#fbf3e4', 'color'],
      ['mesa', _t('Color de la mesa'), '#6b4a31', 'color'],
      ['eSombra', _t('Sombra del borde al escanear'), 14, 0, 70, 1, '%']
    ]],
    [_t('Azar'), 'azar', [
      ['sem0', _t('Qué versión de cada letra'), 0, 0, 9999, 1, '', _t('Cambia un número y solo cambia eso; el resto de la hoja se queda igual')],
      ['sem1', _t('Dónde se equivoca y cómo tacha'), 0, 0, 9999, 1, ''],
      ['sem2', _t('Pulso y anchura'), 0, 0, 9999, 1, ''],
      ['sem3', _t('Garabatos, manchas y borrones'), 0, 0, 9999, 1, ''],
      ['sem4', _t('Márgenes'), 0, 0, 9999, 1, ''],
      ['sem6', _t('Arrugas, café y foto'), 0, 0, 9999, 1, '']
    ]]
  ];

  /* measurements of a letter-by-letter rule */
  AS.REGLA = [
    ['y', _t('Subir o bajar'), 0, -100, 100, 1, '%'], ['s', _t('Tamaño'), 100, 30, 250, 1, '%'], ['sx', _t('Anchura'), 100, 40, 250, 1, '%'], ['rot', _t('Giro'), 0, -60, 60, 1, '°'], ['k', _t('Inclinación'), 0, -60, 60, 1, '%'],
    ['izq', _t('Espacio antes'), 0, -40, 150, 1, '%'], ['der', _t('Espacio después'), 0, -40, 150, 1, '%'], ['g', _t('Grosor'), 0, -100, 150, 5, ''], ['a', _t('Opacidad'), 100, 15, 100, 1, '%'], ['az', _t('Cuánto baila'), 100, 0, 600, 10, '%'], ['p', _t('Se aplica al'), 100, 1, 100, 1, '%']
  ];

  const pesos = (l) => Object.fromEntries(l.map(([k, , p]) => [k, p]));
  const lista = AS.EXPERTO.flatMap((s) => s[2]);
  AS.XDEF = { ...Object.fromEntries(lista.map((a) => [a[0], a[2]])), pT: pesos(AS.TACHONES), pE: pesos(AS.ERRORES), pD: pesos(AS.DIBUJOS), reglas: [] };
  const porClave = new Map(lista.map((a) => [a[0], a]));

  const num = (v, a, b, d) => { v = typeof v === 'string' ? parseFloat(v.replace(',', '.')) : v; return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : d; };
  const color = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v : null);
  /* valid value for a setting, or undefined if it's no good */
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
  /* keeps only what has been changed and is valid: used for saved data and for imported files */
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
  /* normal settings: some accept more than 100% by typing the number */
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
  /* picks by weight: u between 0 and 1 → key, or null if they are all 0 */
  AS.sortear = (pesos, u) => {
    const l = Object.entries(pesos).filter(([, p]) => p > 0), t = l.reduce((a, [, p]) => a + p, 0);
    if (!t) return null;
    let s = u * t;
    for (const [k, p] of l) { if (s < p) return k; s -= p; }
    return l[l.length - 1][0];
  };
})();
