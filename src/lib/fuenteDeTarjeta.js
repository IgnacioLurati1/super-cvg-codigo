import { leerDeBodega } from './bodega';
import { cargarContenido, cargarMaterias } from './campus';
import { docDe } from './lectura';
import { mioActual, usuarioActual } from './mio';
import { itemDeBloque } from './propiasVista';
import { cargarBanco } from './santoResumen';
import { traerPdf } from './verResumen';

// «Ver en el apunte» of a card of Repaso: the file it came from, found again by its numbers only (lectura.js keys). A
// campus file comes from the course's contents (conCache: asked once in a while, never per card); one of the student's
// own, from their courses; a summary of El Santo Resumen, from its bank (asked once a visit). The item it gives opens in
// the preview at its page.

export const YA_NO_ESTA = 'Ese apunte ya no está. Puede que lo hayan sacado del campus.';

/** The item to open for a card's `fuente` ({ doc, pagina }), with the page to open at, or null if it's not there. An HTML
 * summary of El Santo Resumen comes as { resumen }, to open in its viewer. */
export async function itemDeFuente(fuente, { materias = cargarMaterias, contenido = cargarContenido, mio = mioActual(), banco = cargarBanco, bajar = traerPdf } = {}) {
  const abrirEn = { pagina: fuente.pagina };
  if (fuente.doc.startsWith('r')) {
    const r = (await banco()).find((x) => docDe({ resumenId: x.id }) === fuente.doc && ['pdf', 'html'].includes(x.formato));
    if (!r) return null;
    // An HTML one has no pages: it opens whole, in the viewer of El Santo Resumen.
    if (r.formato === 'html') return { resumen: r };
    return { id: `r-${r.id}`, tipo: 'archivo', nombre: r.titulo, archivo: `${r.titulo}.pdf`, mime: 'application/pdf', materia: r.materiaNombre, resumenId: r.id, traer: () => bajar(r.id), abrirEn };
  }
  if (fuente.doc.startsWith('a')) {
    const archivoId = fuente.doc.slice(1);
    const leer = (id, nombre) => leerDeBodega(usuarioActual(), id, nombre);
    for (const propia of mio.propias) {
      for (const categoria of propia.categorias) {
        const bloque = categoria.bloques.find((b) => b.tipo === 'archivo' && b.archivoId === archivoId);
        if (bloque) return { ...itemDeBloque(bloque, { propia, categoria, leer }), abrirEn };
      }
    }
    return null;
  }
  const curso = /^(\d+)-/.exec(fuente.doc)?.[1];
  if (!curso) return null;
  const { enCurso = [], otras = [] } = await materias();
  const materia = [...enCurso, ...otras].find((m) => String(m.id) === curso);
  if (!materia) return null;
  const item = (await contenido(materia)).find((i) => docDe(i) === fuente.doc);
  return item ? { ...item, abrirEn } : null;
}
