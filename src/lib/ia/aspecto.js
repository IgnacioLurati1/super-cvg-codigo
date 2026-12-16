// How Super CVG looks right now in this tab, for the screens inside the AI (supercvg-mcp/vistas): they dress with the
// student's own colors, style and theme. Also a small sample of each theme and style, read from the loaded CSS
// (tokens.css), so the appearance screen shows them as they are.

// The tokens a screen uses, by the name it gets there.
const COLORES = {
  fondo: '--fondo',
  superficie: '--superficie',
  superficie2: '--superficie-2',
  papel: '--papel',
  texto: '--texto',
  textoSuave: '--texto-suave',
  borde: '--borde',
  bordeControl: '--borde-control',
  accion: '--accion',
  accionHover: '--accion-hover',
  accionTexto: '--accion-texto',
  foco: '--foco',
  error: '--error',
  ok: '--ok',
  aviso: '--aviso',
  fondoAviso: '--fondo-aviso',
  resaltador: '--resaltador',
  resaltadorTexto: '--resaltador-texto',
};
const MATERIAS = 10;
// A color as CSS gives it: hex, rgb() or color(srgb …). Anything else stays out.
const ES_COLOR = /^(#[0-9a-f]{3,8}|rgba?\([\d.,\s%/]+\)|color\(srgb [\d.\s/]+\))$/i;
const color = (v) => (typeof v === 'string' && ES_COLOR.test(v.trim()) ? v.trim() : null);

/** The colors of the page now, with its style and theme. Null without a page. */
export function aspectoActual(raiz = globalThis.document?.documentElement) {
  if (!raiz || typeof getComputedStyle !== 'function') return null;
  const cs = getComputedStyle(raiz);
  const leer = (n) => color(cs.getPropertyValue(n));
  const colores = {};
  for (const [nombre, variable] of Object.entries(COLORES)) {
    const v = leer(variable);
    if (v) colores[nombre] = v;
  }
  if (!colores.fondo || !colores.texto) return null;
  const materias = Array.from({ length: MATERIAS }, (_, i) => leer(`--materia-${i}`)).filter(Boolean);
  const atributo = (n) => (/^[a-z-]{1,20}$/.test(raiz.getAttribute(n) ?? '') ? raiz.getAttribute(n) : null);
  const diseno = {};
  for (const n of DISENO) {
    const v = atributo(`data-${n}`);
    if (v) diseno[n] = v;
  }
  const filtro = {};
  for (const [nombre, variable, valido] of FILTRO) {
    const v = raiz.style.getPropertyValue(variable).trim();
    if (v && valido(v)) filtro[nombre] = v;
  }
  return { estilo: atributo('data-estilo') ?? 'original', oscuro: atributo('data-tema') === 'oscuro', colores, materias, diseno, filtro };
}

// Lo que public/ajustes.js escribe en <html> y cambia cómo se ve todo: el estilo, el tema y su paleta, la versión potente
// con su movimiento y su calidad, el filtro del fondo. La pantalla los pone igual en la suya (supercvg-mcp/vistas/base.js).
const DISENO = ['estilo', 'tema', 'paleta', 'bordes', 'contraste', 'daltonismo', 'luz', 'movimiento', 'potente', 'fondo-mueve', 'fondo-calidad', 'fondo-filtro', 'fondo-desenfoque'];
// El filtro del fondo (Configuración, «Cómo se ve»): funciones de filtro con números, un color, un largo en px.
const FILTRO = [
  ['css', '--fondo-filtro', (v) => v.length < 300 && /^([a-z-]+\([\d.\s%a-z,#-]*\)\s*)+$/i.test(v) && !/url|var|expression/i.test(v)],
  ['color', '--fondo-filtro-color', (v) => ES_COLOR.test(v)],
  ['desenfoque', '--fondo-desenfoque-px', (v) => /^\d{1,3}(\.\d+)?px$/.test(v)],
];

const MUESTRA = { fondo: '--fondo', superficie: '--superficie', texto: '--texto', accion: '--accion', accionTexto: '--accion-texto', borde: '--borde' };

// Every rule of the loaded CSS that is `:root` with data attributes only, by its attributes (sorted, «paleta=bosque&tema=oscuro»).
function reglasDeLaRaiz(hojas) {
  const mapa = new Map();
  for (const hoja of hojas ?? []) {
    let reglas;
    try {
      reglas = hoja.cssRules;
    } catch {
      continue;
    }
    for (const r of reglas ?? []) {
      if (typeof r.selectorText !== 'string') continue;
      for (const sel of r.selectorText.split(',')) {
        const m = sel.trim().match(/^:root((?:\[data-[a-z]+=['"]?[a-z-]+['"]?\])*)$/);
        if (!m) continue;
        const clave = [...m[1].matchAll(/\[data-([a-z]+)=['"]?([a-z-]+)['"]?\]/g)].map((x) => `${x[1]}=${x[2]}`).sort().join('&');
        const valores = mapa.get(clave) ?? {};
        for (const [nombre, variable] of Object.entries(MUESTRA)) {
          const v = color(r.style?.getPropertyValue(variable));
          if (v) valores[nombre] = v;
        }
        mapa.set(clave, valores);
      }
    }
  }
  return mapa;
}

// Batman is always dark (public/ajustes.js, SIEMPRE_OSCUROS).
const SIEMPRE_OSCUROS = new Set(['batman']);
const OSCURAS = new Set(['oscuro', 'rosa', 'bosque', 'cafe', 'infierno', 'glaciar', 'cosmico']);

/** A sample of each theme and style ({ tema: { bosque: {fondo, superficie, texto, accion, …} }, estilo: {…} }), as the
 *  loaded CSS paints them with the original style. Empty when the CSS can't be read (tests). */
export function muestrasDeApariencia(temas, estilos, hojas = globalThis.document?.styleSheets) {
  const mapa = reglasDeLaRaiz(hojas);
  if (!mapa.size) return { tema: {}, estilo: {} };
  const juntar = (...claves) => {
    const m = Object.assign({}, ...claves.map((c) => mapa.get(c) ?? {}));
    return m.fondo && m.texto && m.accion ? m : null;
  };
  const tema = {};
  for (const t of temas) {
    if (t === 'sistema') continue;
    const oscuro = OSCURAS.has(t);
    const lado = oscuro ? 'tema=oscuro' : 'tema=claro';
    const m = t === 'claro' || t === 'oscuro' ? juntar('', lado) : juntar('', lado, `paleta=${t}`, `paleta=${t}&${lado}`);
    if (m) tema[t] = m;
  }
  const oscuroAhora = globalThis.document?.documentElement?.getAttribute('data-tema') === 'oscuro';
  const estilo = {};
  for (const e of estilos) {
    const oscuro = oscuroAhora || SIEMPRE_OSCUROS.has(e);
    const m = e === 'original'
      ? juntar('', oscuro ? 'tema=oscuro' : '')
      : juntar('', oscuro ? 'tema=oscuro' : '', `estilo=${e}`, oscuro ? `estilo=${e}&tema=oscuro` : '');
    if (m) estilo[e] = m;
  }
  return { tema, estilo };
}
