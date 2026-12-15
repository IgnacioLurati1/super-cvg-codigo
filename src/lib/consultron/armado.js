import { cuentaDe, leerPdfs, textosDe } from '../indicePdf';
import { docDe } from '../lectura';
import { esDeTexto, textosDeResumenes } from './apuntes';
import { datosParaTarjetas, faseDelModelo, quienArma, revisarYEsperar } from './motor';
import { porQueNoNube, quedanHoy, usaGemini } from './nube';
import { ESQUEMA_TARJETAS, LARGO_COMPU, LETRAS, MAX_ARMADAS, leerTarjetas, lotesDeTarjetas, pedidoDeTarjetas } from './tarjetas';

// Cards made by Consultron from some notes, the same in Repaso (ArmarTarjetas.jsx) and in the talk (TarjetasEnCharla.jsx):
// it reads the files (PDFs as indicePdf.js does, HTML summaries of El Santo Resumen from the service's text), asks the
// model in one or two lots and checks what comes back (tarjetas.js). Nothing is kept: the student saves what they want.

/** Why Consultron can't make cards now, by the model's phase. */
export function sinConsultron(fase, gemini) {
  if (gemini && quedanHoy() === 0) return 'Por hoy no te quedan preguntas con Gemini.';
  if (fase === 'no-puede') return 'En esta compu, Consultron arma tarjetas con Gemini. Prendé «Usar Gemini» en Consultron.';
  if (fase === 'falla') return 'Consultron no pudo arrancar en tu compu. Probá de nuevo en Consultron.';
  return 'Para armar tarjetas, prendé «Usar Gemini» o bajá Consultron a tu compu.';
}

/**
 * Makes cards from `items` (files of apuntesDe or resumenesDe). `alFase('leyendo' | 'armando')` and `alTanda({ n, de } |
 * null)` tell how it goes. Resolves { hechas: [{ frente, dorso, fuente, nombre, codigo? }] } or { problema: { texto,
 * aConsultron? } }. A card from an HTML summary has `fuente.sinPagina`: it has no pages.
 */
export async function armarTarjetas(items, { senal, alFase = () => {}, alTanda = () => {} }) {
  const frenado = { problema: { texto: 'Lo frenaste.' } };
  const unaSola = items.length === 1;
  const pdfs = items.filter((i) => !esDeTexto(i));
  alFase('leyendo');
  // The PDFs, two at a time and once each: what was read before comes from memory or this browser.
  if (pdfs.length) await leerPdfs(pdfs);
  if (senal.aborted) return frenado;
  const leidos = [...textosDe(pdfs), ...(await textosDeResumenes(items))];
  if (senal.aborted) return frenado;
  if (!leidos.length) {
    if (!pdfs.length) return { problema: { texto: unaSola ? 'No se pudo traer el resumen. Probá de nuevo.' : 'No se pudieron traer los resúmenes. Probá de nuevo.' } };
    const cuenta = cuentaDe(pdfs);
    return { problema: { texto: cuenta.grandes ? (unaSola ? 'Ese PDF es muy grande para leerlo acá.' : 'Esos PDF son muy grandes para leerlos acá.') : 'No se pudo bajar el apunte. Probá de nuevo.' } };
  }
  const docs = leidos.map(({ item, paginas }) => ({ doc: docDe(item), nombre: item.nombre, paginas, ...(esDeTexto(item) ? { sinPagina: true } : {}) }));
  return armarDeDocs(docs, { senal, alFase, alTanda, unaSola });
}

/**
 * The same with the text already in hand: `docs` [{ doc, nombre, paginas: [texto], sinPagina? }], a page's text at its
 * number less one (an empty one is skipped). `doc` is the key «Ver en el apunte» finds again (lectura.js); another one
 * leaves the card without it.
 */
export async function armarDeDocs(docs, { senal, alFase = () => {}, alTanda = () => {}, unaSola = docs.length === 1 }) {
  const frenado = { problema: { texto: 'Lo frenaste.' } };
  const enteros = new Set(docs.filter((d) => d.sinPagina).map((d) => d.doc));
  alFase('armando');
  let por = quienArma();
  if (!por) {
    const faseModelo = await revisarYEsperar();
    por = quienArma();
    if (!por) return { problema: { texto: sinConsultron(faseModelo, usaGemini()), aConsultron: true } };
  }
  const intentar = async (quien) => {
    const lotes = lotesDeTarjetas(docs, { letras: LETRAS[quien], pedidos: quien === 'nube' ? Math.min(2, quedanHoy() ?? 2) || 1 : 2 });
    const hechas = [];
    let fallo = false;
    for (let i = 0; i < lotes.length && !senal.aborted && hechas.length < MAX_ARMADAS; i += 1) {
      alTanda(lotes.length > 1 ? { n: i + 1, de: lotes.length } : null);
      const json = await datosParaTarjetas(pedidoDeTarjetas(lotes[i]), ESQUEMA_TARJETAS, { por: quien, senal, largo: LARGO_COMPU });
      if (!json) fallo = true;
      hechas.push(...leerTarjetas(json, lotes[i], { vistas: hechas.map((t) => t.frente), tope: MAX_ARMADAS - hechas.length }));
    }
    return { hechas, fallo, sinTexto: !lotes.length };
  };
  let r = await intentar(por);
  // Gemini didn't answer: the model of the computer, if it's in this browser.
  if (por === 'nube' && r.fallo && !r.hechas.length && !senal.aborted && ['listo', 'bajado', 'preparando'].includes(faseDelModelo())) {
    por = 'compu';
    r = await intentar('compu');
  }
  if (senal.aborted) return frenado;
  if (r.sinTexto) return { problema: { texto: unaSola ? 'Ese PDF no tiene texto para leer. Puede ser un escaneo.' : 'Esos PDF no tienen texto para leer. Pueden ser escaneos.' } };
  if (!r.hechas.length) {
    if (r.fallo) return { problema: { texto: por === 'nube' ? porQueNoNube() : 'Consultron se trabó. Probá de nuevo.' } };
    return { problema: { texto: 'Consultron no encontró nada para una tarjeta en esos apuntes. Probá con otra unidad.' } };
  }
  return { hechas: r.hechas.map((t) => (enteros.has(t.fuente.doc) ? { ...t, fuente: { ...t.fuente, sinPagina: true } } : t)) };
}
