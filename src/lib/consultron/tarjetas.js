// Cards of Repaso made by Consultron from the student's notes: a unit of a course or one PDF, read page by page. The
// pieces go to the model in one or two requests (each one of the 15 a day with Gemini), numbered, and the model answers
// with a form: a question, its answer, and the number of the piece it comes from. What comes back is checked here, like
// a practice question (practica.js): an answer that isn't in its piece goes, the page is the piece's, never the model's.
// And the cloze cards of the reader: a sentence of the page with the words the student marked hidden.
import { IDS_DE_LENGUAJE, esLenguaje } from '../laboratorio/lenguajes';
import { MAX_CODIGO, MAX_DORSO, MAX_FRENTE } from '../repaso';
import { palabras, trozar } from './fragmentos';
import { NOMBRA_FRAGMENTO, parecido } from './practica';

/** Cards one generation proposes at most, and in each request. */
export const MAX_ARMADAS = 20;
export const POR_PEDIDO = 10;
/** Letters of notes in each request: Gemini reads a lot; the model of the computer has a short memory. */
export const LETRAS = { nube: 9000, compu: 2400 };
/** Tokens the model of the computer may write for one request: ten short cards. */
export const LARGO_COMPU = 1500;
// A piece shorter than this says too little for a card.
const MINIMO = 160;

// An index or a table of contents: dots that lead to a page number, or almost no letters.
const esIndice = (t) => /\.{5,}|…{2,}/.test(t) || (t.match(/\p{L}/gu)?.length ?? 0) < t.length * 0.55;

/**
 * The pieces to make cards with, in one or two lots (one per request). `docs`: [{ doc, nombre, paginas: [texto] }], in
 * their order. When the notes are longer than the requests take, pieces spread over all of them: never only the first
 * pages. Each piece: { n, doc, nombre, pagina, texto }, `n` from 1, what the model names.
 */
export function lotesDeTarjetas(docs, { letras = LETRAS.nube, pedidos = 2 } = {}) {
  const todos = docs.flatMap((d) => trozar(d.doc, d.paginas ?? []).map((t) => ({ ...t, nombre: d.nombre ?? '' })));
  const sirven = todos.filter((t) => t.texto.length >= MINIMO && !esIndice(t.texto));
  const piezas = sirven.length ? sirven : todos.filter((t) => palabras(t.texto).length >= 8);
  if (!piezas.length) return [];
  const tope = letras * pedidos;
  const suma = piezas.reduce((n, t) => n + t.texto.length, 0);
  let elegidas = piezas;
  if (suma > tope) {
    const promedio = suma / piezas.length;
    const cuantas = Math.max(1, Math.floor(tope / promedio));
    const indices = new Set(Array.from({ length: cuantas }, (_, i) => Math.floor((i * piezas.length) / cuantas)));
    elegidas = piezas.filter((_, i) => indices.has(i));
  }
  // Within each lot's letters: a piece that doesn't fit goes to the next one, and past the last one, out.
  const lotes = [[]];
  let usadas = 0;
  for (const t of elegidas) {
    if (usadas + t.texto.length > letras && lotes.at(-1).length) {
      if (lotes.length === pedidos) break;
      lotes.push([]);
      usadas = 0;
    }
    lotes.at(-1).push(t);
    usadas += t.texto.length;
  }
  let n = 0;
  return lotes.map((l) => l.map((t) => ({ ...t, texto: t.texto.slice(0, letras), n: ++n })));
}

/** How many cards to ask a lot for: about one each 350 letters, from 3 to 10. */
export const cuantasPara = (lote) => Math.max(3, Math.min(POR_PEDIDO, Math.round(lote.reduce((n, t) => n + t.texto.length, 0) / 350)));

// The form: a list of cards. Code and its language only when the piece has code.
export const ESQUEMA_TARJETAS = {
  type: 'object',
  properties: {
    tarjetas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          pregunta: { type: 'string' },
          respuesta: { type: 'string' },
          fragmento: { type: 'integer' },
          codigo: { type: 'string' },
          lenguaje: { type: 'string', enum: ['', ...IDS_DE_LENGUAJE] },
        },
        required: ['pregunta', 'respuesta', 'fragmento'],
        additionalProperties: false,
      },
    },
  },
  required: ['tarjetas'],
  additionalProperties: false,
};

const sistema = (cuantas) => [
  'Armás tarjetas de repaso para un alumno de la UTN con fragmentos de sus apuntes. Cada fragmento empieza con su número entre corchetes.',
  `Escribí hasta ${cuantas} tarjetas sobre las ideas centrales: definiciones, propiedades, fórmulas, pasos de un método, diferencias entre conceptos. Nada de índices, bibliografía, fechas ni datos del curso.`,
  'Cada tarjeta tiene una pregunta corta y su respuesta, que sale solo de lo que dice el fragmento, con sus palabras, en una o dos oraciones. En fragmento va el número del fragmento de donde sale.',
  'Escribí en castellano, tratándolo de vos. El alumno no ve los fragmentos: no los nombres.',
  'Las fórmulas van en LaTeX entre signos $, por ejemplo $v = d / t$.',
  `Si la tarjeta es sobre código del fragmento, copiá en codigo las líneas que hacen falta y poné en lenguaje uno de estos: ${IDS_DE_LENGUAJE.join(', ')}. Si no, no los pongas.`,
  'No repitas preguntas. Si un fragmento no sirve para una tarjeta, salteálo.',
  'Respondé solo con el JSON pedido.',
].join(' ');

/** The messages that ask for the cards of a lot. */
export function pedidoDeTarjetas(lote, cuantas = cuantasPara(lote)) {
  const fragmentos = lote.map((t) => `[${t.n}] ${t.texto}`).join('\n\n');
  return [
    { role: 'system', content: sistema(cuantas) },
    { role: 'user', content: `Fragmentos:\n\n${fragmentos}` },
  ];
}

// The whole objects of a list, also when the answer was cut halfway (the model ran out of room): what is whole stays.
function objetosDe(texto) {
  const t = String(texto ?? '').replace(/<think>[\s\S]*?(<\/think>|$)/g, '');
  try {
    const desde = t.indexOf('{');
    const v = JSON.parse(t.slice(desde, t.lastIndexOf('}') + 1));
    if (Array.isArray(v?.tarjetas)) return v.tarjetas;
  } catch {
    // Cut: each object of the list, one by one.
  }
  const lista = t.indexOf('[', Math.max(0, t.indexOf('tarjetas')));
  if (lista < 0) return [];
  const objetos = [];
  let nivel = 0;
  let inicio = -1;
  let enTexto = false;
  for (let i = lista + 1; i < t.length; i += 1) {
    const c = t[i];
    if (enTexto) {
      if (c === '\\') i += 1;
      else if (c === '"') enTexto = false;
    } else if (c === '"') enTexto = true;
    else if (c === '{') {
      if (nivel === 0) inicio = i;
      nivel += 1;
    } else if (c === '}' && nivel > 0) {
      nivel -= 1;
      if (nivel === 0) {
        try {
          objetos.push(JSON.parse(t.slice(inicio, i + 1)));
        } catch {
          // A broken one goes.
        }
      }
    } else if (c === ']' && nivel === 0) break;
  }
  return objetos;
}

const limpio = (v, largo) => (typeof v === 'string' ? v.replace(/\p{Cc}/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, largo) : '');
const sinFormulas = (t) => t.replace(/\$\$?[^$]*\$\$?/g, ' ');

// Whether a card comes from a piece: most of the words of its answer are there; an answer that is only a formula, by
// its question.
function sale(pregunta, respuesta, trozo) {
  const dichas = sinFormulas(respuesta);
  if (palabras(dichas).length >= 2) return parecido(dichas, trozo.texto) >= 0.5;
  return parecido(sinFormulas(`${pregunta} ${respuesta}`), trozo.texto) >= 0.4;
}

function arreglarPregunta(crudo) {
  let p = limpio(crudo, MAX_FRENTE).replace(NOMBRA_FRAGMENTO, ' ').replace(/\s+/g, ' ').trim();
  if (/fragmento/i.test(p)) return '';
  p = p.replace(/^(¿?)(\p{Ll})/u, (_, a, b) => a + b.toUpperCase());
  if (p.endsWith('?') && !p.startsWith('¿')) p = `¿${p}`;
  if (p.startsWith('¿') && !p.endsWith('?')) p = `${p.replace(/[.:]$/, '')}?`;
  return p.length >= 8 && /\p{L}{3}/u.test(p) ? p : '';
}

/**
 * The cards the model wrote for a lot, checked: [{ frente, dorso, fuente: { doc, pagina }, nombre, codigo? }]. One that
 * isn't in the notes goes; one that names the wrong piece takes the one it comes from. `vistas`: the questions already
 * proposed (the other lot), so none repeats. At most `tope`.
 */
export function leerTarjetas(respuesta, lote, { vistas = [], tope = MAX_ARMADAS } = {}) {
  const salida = [];
  const preguntas = [...vistas];
  for (const crudo of objetosDe(respuesta)) {
    if (salida.length >= tope) break;
    if (!crudo || typeof crudo !== 'object') continue;
    const frente = arreglarPregunta(crudo.pregunta);
    const dorso = limpio(crudo.respuesta, MAX_DORSO).replace(/^\p{Ll}/u, (l) => l.toUpperCase());
    if (!frente || !dorso || /fragmento/i.test(dorso)) continue;
    const dicho = lote.find((t) => t.n === Number(crudo.fragmento));
    const trozo = dicho && sale(frente, dorso, dicho) ? dicho : lote.find((t) => sale(frente, dorso, t));
    if (!trozo) continue;
    if (preguntas.some((p) => parecido(p, frente) > 0.8 && parecido(frente, p) > 0.8)) continue;
    preguntas.push(frente);
    const tarjeta = { frente, dorso, fuente: { doc: trozo.doc, pagina: trozo.pagina }, nombre: trozo.nombre };
    const codigo = typeof crudo.codigo === 'string' ? crudo.codigo.replace(/\r\n?/g, '\n').replace(/\s+$/, '').slice(0, MAX_CODIGO) : '';
    // Code that isn't in the piece was made up.
    if (codigo.trim().length >= 8 && esLenguaje(crudo.lenguaje) && palabras(codigo).length && parecido(codigo, trozo.texto) >= 0.6) {
      tarjeta.codigo = { texto: codigo, lenguaje: crudo.lenguaje, en: 'dorso' };
    }
    salida.push(tarjeta);
  }
  return salida;
}

// ---------- The reader's cloze cards ----------

/** Words marked for a card at most: more than this isn't a gap, it's the sentence. */
export const MAX_HUECO = 160;
export const HUECO = '[…]';
// How far the sentence around the marked words may go, to each side.
const ALCANCE = 260;

/**
 * A cloze card from a page: the sentence around what was marked ([desde, hasta) of the page's text) with the marked
 * words hidden, and those words behind. Null if nothing was marked, it's too long or it's the whole sentence.
 */
export function tarjetaDeHueco(texto, desde, hasta) {
  const pagina = String(texto ?? '');
  if (!Number.isSafeInteger(desde) || !Number.isSafeInteger(hasta) || desde < 0 || hasta > pagina.length || hasta <= desde) return null;
  const dorso = pagina.slice(desde, hasta).replace(/\s+/g, ' ').trim();
  if (!dorso || dorso.length > MAX_HUECO || !/[\p{L}\p{N}]/u.test(dorso)) return null;
  // The sentence starts after the last end of a sentence before the words, and ends with the first one after.
  const antes = pagina.slice(Math.max(0, desde - ALCANCE), desde);
  // A title is its own line too: a few words without a period, and what follows starts with a capital.
  const base = desde - antes.length;
  const titulos = [...antes.matchAll(/\n/g)].filter((m) => /^\s*\p{Lu}/u.test(pagina.slice(base + m.index + 1, base + m.index + 4))).filter((m) => {
    const ini = antes.lastIndexOf('\n', m.index - 1);
    // A line cut by the reach may be longer than it looks.
    if (ini < 0 && desde > antes.length) return false;
    const linea = antes.slice(ini + 1, m.index).trim();
    return linea.length < 45 && linea.split(/\s+/).length <= 5 && !/[.,;:]$/.test(linea);
  });
  const corte = Math.max(...[...antes.matchAll(/[.?!;](?=\s)|\n\s*\n/g), ...titulos].map((m) => m.index + m[0].length), -1);
  let inicio = corte >= 0 ? base + corte : Math.max(0, desde - ALCANCE);
  // Cut in the middle of the page: from a whole word.
  if (corte < 0 && inicio > 0) inicio = pagina.indexOf(' ', inicio) + 1 || inicio;
  // What was marked may end its sentence itself.
  const despues = /[.?!]$/.test(dorso) ? '' : pagina.slice(hasta, hasta + ALCANCE);
  const fin = despues ? /[.?!](?=\s|$)|\n\s*\n/.exec(despues) : { index: 0, 0: '' };
  let final = fin ? hasta + fin.index + (fin[0] && !fin[0].startsWith('\n') ? 1 : 0) : Math.min(pagina.length, hasta + ALCANCE);
  if (!fin && final < pagina.length) final = pagina.lastIndexOf(' ', final) > hasta ? pagina.lastIndexOf(' ', final) : final;
  const una = (t) => t.replace(/\s+/g, ' ');
  const izquierda = una(pagina.slice(inicio, desde)).trimStart();
  const derecha = una(pagina.slice(hasta, final)).trimEnd();
  if (!/[\p{L}\p{N}]/u.test(izquierda + derecha)) return null;
  const frente = `${inicio > 0 && corte < 0 ? '…' : ''}${izquierda}${HUECO}${derecha}${!fin && final < pagina.length ? '…' : ''}`.trim();
  return { frente: frente.replace(/^\p{Ll}/u, (l) => l.toUpperCase()).slice(0, MAX_FRENTE), dorso: dorso.slice(0, MAX_DORSO) };
}

// ---------- The reader's crops ----------

/** A rectangle dragged on a page, from two corners in fractions of the page (0 to 1): { x, y, ancho, alto }, inside
 * the page. Null if it's too small to see anything (a touch without dragging). */
export function rectanguloDe(a, b, minimo = 0.02) {
  const dentro = (v) => Math.min(1, Math.max(0, v));
  const x = dentro(Math.min(a.x, b.x));
  const y = dentro(Math.min(a.y, b.y));
  const ancho = dentro(Math.max(a.x, b.x)) - x;
  const alto = dentro(Math.max(a.y, b.y)) - y;
  return ancho >= minimo && alto >= minimo ? { x, y, ancho, alto } : null;
}

/** The scale to draw a page at for a crop: sharp (the crop about 1600 px wide, at least the page's own size) but never
 * more than `maxPixeles` for the whole page. `pagina`: its size at scale 1. */
export function escalaDeRecorte(pagina, rect, { ancho = 1600, maxPixeles = 16_000_000 } = {}) {
  const deseada = Math.max(1, ancho / Math.max(1, pagina.ancho * rect.ancho));
  const tope = Math.sqrt(maxPixeles / Math.max(1, pagina.ancho * pagina.alto));
  return Math.min(deseada, tope, 4);
}
