import { cargarIndice, cargarMaterias } from '../campus';
import { cargarBanco, resumenDe } from '../santoResumen';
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

/** The summaries in PDF that students published in El Santo Resumen for a course, by its name, as files to read
 * (`traer` downloads it through santoResumen's service). None if the course isn't one of El Santo Resumen. */
export async function resumenesDe(nombre, { banco = cargarBanco, bajar = traerPdf } = {}) {
  const slug = resumenDe(nombre ?? '')?.slug;
  if (!slug) return [];
  const lista = await banco(slug);
  return lista
    .filter((r) => r.formato === 'pdf' && r.materia === slug)
    .map((r) => ({ id: `r-${r.id}`, tipo: 'archivo', nombre: r.titulo, archivo: `${r.titulo}.pdf`, mime: 'application/pdf', seccion: SECCION_SANTO, resumenId: r.id, traer: () => bajar(r.id) }));
}

/** Where the summaries of El Santo Resumen go among the units. */
export const SECCION_SANTO = 'Resúmenes de El Santo Resumen';
