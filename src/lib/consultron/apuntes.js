import { cargarIndice, cargarMaterias } from '../campus';
import { cargarBanco, cargarTextos, resumenDe } from '../santoResumen';
import { traerPdf } from '../verResumen';
import { pdfsDe } from '../indicePdf';
import { estaOculto, mioActual, personalizar } from '../mio';
import { dePropias, dondeBusca } from './donde';

// The notes of a course, for Consultron's practice (Practica.jsx) and the cards it makes (ArmarTarjetas.jsx).

/** The courses and the PDFs to practice with: a course of the student (of the campus or of their own, donde.js), or all
 * the ones in progress. The PDFs the student added on their own go with the campus ones. */
export async function apuntesDe(materia) {
  const materias = await cargarMaterias();
  const mio = mioActual();
  const donde = dondeBusca(String(materia), materias, mio);
  const contenido = donde.materias.length ? await cargarIndice(donde.materias) : [];
  const nombres = Object.fromEntries([...materias.enCurso, ...materias.otras].map((m) => [m.id, m.nombre]));
  const suyos = dePropias(donde.propias, { nombres }).archivos;
  // One of their own goes by its name: for El Santo Resumen and for the title of the question.
  const elegidas = donde.suya ? [{ nombre: donde.suya.nombre }] : donde.materias;
  return { elegidas, pdfs: pdfsDe([...personalizar(contenido ?? [], mio).filter((i) => !estaOculto(mio, i)), ...suyos]) };
}

/** The summaries students published in El Santo Resumen for a course, by its name, as files to read. A PDF one is
 * downloaded through santoResumen's service (`traer`); an HTML one has no pages and is read from the text the service
 * gives Consultron (`textosDeResumenes`). None if the course isn't one of El Santo Resumen. */
export async function resumenesDe(nombre, { banco = cargarBanco, bajar = traerPdf } = {}) {
  const slug = resumenDe(nombre ?? '')?.slug;
  if (!slug) return [];
  const lista = await banco(slug);
  return lista
    .filter((r) => LEIBLES.has(r.formato) && r.materia === slug)
    .map((r) =>
      r.formato === 'pdf'
        ? { id: `r-${r.id}`, tipo: 'archivo', nombre: r.titulo, archivo: `${r.titulo}.pdf`, mime: 'application/pdf', seccion: SECCION_SANTO, resumenId: r.id, traer: () => bajar(r.id) }
        : { id: `r-${r.id}`, tipo: 'resumen', formato: 'html', nombre: r.titulo, seccion: SECCION_SANTO, resumenId: r.id, slug },
    );
}

/** The formats of El Santo Resumen whose text Consultron can read for cards. */
const LEIBLES = new Set(['pdf', 'html']);

/** Whether an item of `resumenesDe` is read from the service's text instead of as a PDF. */
export const esDeTexto = (item) => item?.formato === 'html';

/** The text of HTML summaries of `resumenesDe`, as `textosDe` gives a PDF's: [{ item, paginas }], one page each. One
 * request per course, kept for the visit by santoResumen.js. What doesn't come is left out. */
export async function textosDeResumenes(items, { textos = cargarTextos } = {}) {
  const porSlug = new Map();
  for (const i of items) if (esDeTexto(i)) porSlug.set(i.slug, [...(porSlug.get(i.slug) ?? []), i]);
  const salida = [];
  for (const [slug, suyos] of porSlug) {
    const lista = await textos(slug).catch(() => []);
    for (const item of suyos) {
      const texto = lista.find((t) => t.id === item.resumenId)?.texto;
      if (texto) salida.push({ item, paginas: [texto] });
    }
  }
  return salida;
}

/** Where the summaries of El Santo Resumen go among the units. */
export const SECCION_SANTO = 'Resúmenes de El Santo Resumen';
