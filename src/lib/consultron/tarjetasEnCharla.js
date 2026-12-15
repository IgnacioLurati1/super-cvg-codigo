// Cards of Repaso asked for in Consultron's talk: «haceme tarjetas de Redes», «armame tarjetas de esto». What the message
// asks and, from what Consultron has at hand (the file open beside it, or the pieces of the notes it found for a theme),
// the documents armado.js makes them from. The talk itself is in TarjetasEnCharla.jsx.
import { docDeResumen, esDoc } from '../lectura';
import { plegar } from './fragmentos';

// «Haceme tarjetas de Redes», «armame unas tarjetas de repaso sobre normalización», «quiero flashcards de esto».
const VERBO = /^(?:che\s+)?(?:(?:me\s+)?(?:podes|podrias|queres|quiero|necesito|vamos\s+a)\s+)?(haceme|hacerme|hacer|hace|armame|armarme|armar|arma|creame|crear|crea|generame|generar|genera|dame|darme|pasame|pasar|pasa|sacame|sacar)?\s*/;
const QUE = /^(?:una|unas|algunas|un par de|\d+|mas|otras?|las)?\s*(?:tarjetas?|flashcards?|fichas?)\b(\s+de\s+repaso)?/;
// «Pasame esto a tarjetas».
const A_TARJETAS = /^(?:pasame|pasar|pasa|converti|convertime|hace)\s+(.+?)\s+(?:a|en)\s+(?:tarjetas?|flashcards?)(?:\s+de\s+repaso)?$/;
const NEXO = /^(?:con|de|del|sobre|en|para|acerca de)\b\s*(?:(?:mis|tus|los) apuntes\b\s*(?:de\b)?|la\b|el\b|los\b|las\b|lo de\b)?\s*/;
// What's open beside it: «esto», «este resumen», «lo que estoy leyendo».
const ESTO = /^(?:esto|eso|este|esta|ese|esa|aca|lo que (?:estoy leyendo|tengo abierto|estoy viendo))(?:\s+(?:resumen|apunte|pdf|archivo|documento|texto|pagina))?$/;

const partes = (texto) => String(texto ?? '').replace(/[¿?¡!.,;:]+/g, ' ').replace(/\b(?:por favor|porfa|plis)\b/gi, ' ').split(/\s+/).filter(Boolean);

/** Whether a message asks for cards: { tema, esto } (the theme in the student's words, maybe empty; `esto`: of what is
 * open), or null. «Tarjetas de red» alone is a question about network cards: without a verb it needs «de repaso». */
export function pideTarjetas(texto) {
  const originales = partes(texto);
  const t = plegar(originales.join(' '));
  const cuantasQuedan = (resto) => (resto ? resto.split(' ').length : 0);
  const delTema = (resto) => {
    const limpio = resto.replace(NEXO, '').trim();
    if (!limpio) return { tema: '', esto: false };
    if (ESTO.test(limpio)) return { tema: '', esto: true };
    return { tema: originales.slice(-cuantasQuedan(limpio)).join(' ').slice(0, 120), esto: false };
  };
  const pasar = A_TARJETAS.exec(t);
  if (pasar) {
    const resto = pasar[1].trim();
    if (ESTO.test(resto)) return { tema: '', esto: true };
    // The words between the verb and «a tarjetas», as written.
    const desde = cuantasQuedan(t.slice(0, pasar.index + pasar[0].indexOf(pasar[1])).trim());
    return { tema: originales.slice(desde, desde + cuantasQuedan(resto)).join(' ').slice(0, 120), esto: false };
  }
  const verbo = VERBO.exec(t);
  const tras = t.slice(verbo[0].length).trim();
  const que = QUE.exec(tras);
  // «Quiero tarjetas» asks as much as «haceme tarjetas».
  const pide = Boolean(verbo[1]) || /\b(?:quiero|necesito)\s*$/.test(verbo[0].trim());
  if (!que || (!pide && !que[1])) return null;
  return delTema(tras.slice(que[0].length).trim());
}

/** The key «Ver en el apunte» finds a piece's document by (lectura.js), or null: a summary of El Santo Resumen by its
 * id, a campus or own file by its own. */
export function claveDeTarjeta(doc) {
  const resumen = /^resumen:([0-9a-f-]{36})$/i.exec(String(doc ?? ''));
  if (resumen) return docDeResumen(resumen[1]);
  return esDoc(doc) ? doc : null;
}

// An HTML summary has no pages: its text comes cut in pieces of its own.
const sinPaginas = (fuente) => fuente?.tipo === 'resumen' && fuente.resumen?.formato !== 'pdf';

/** The open file (Charla's `abierto`: { doc, fuente, paginas }) as a document to make cards from. */
export function docDeAbierto(abierto) {
  if (!abierto?.paginas?.length) return null;
  const doc = claveDeTarjeta(abierto.doc) ?? abierto.doc;
  return { doc, nombre: abierto.fuente?.nombre ?? '', paginas: abierto.paginas, ...(sinPaginas(abierto.fuente) ? { sinPagina: true } : {}) };
}

/** The pieces found for a theme (fuentes.js, `buscarPiezas`: [{ trozo: { doc, pagina, texto, fuente } }]) as documents,
 * each piece's text at its page. */
export function docsDePiezas(elegidos) {
  const docs = new Map();
  for (const { trozo } of elegidos ?? []) {
    if (!trozo?.texto) continue;
    const doc = claveDeTarjeta(trozo.doc) ?? trozo.doc;
    if (!docs.has(doc)) docs.set(doc, { doc, nombre: trozo.fuente?.nombre ?? '', paginas: [], ...(sinPaginas(trozo.fuente) ? { sinPagina: true } : {}) });
    const d = docs.get(doc);
    const i = Math.max(1, Number.isSafeInteger(trozo.pagina) ? trozo.pagina : 1) - 1;
    while (d.paginas.length <= i) d.paginas.push('');
    d.paginas[i] = d.paginas[i] ? `${d.paginas[i]} ${trozo.texto}` : trozo.texto;
  }
  return [...docs.values()];
}
