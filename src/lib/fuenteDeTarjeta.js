import { leerDeBodega } from './bodega';
import { cargarContenido, cargarMaterias } from './campus';
import { docDe } from './lectura';
import { mioActual, usuarioActual } from './mio';
import { itemDeBloque } from './propiasVista';

// «Ver en el apunte» of a card of Repaso: the file it came from, found again by its numbers only (lectura.js keys). A
// campus file comes from the course's contents (conCache: asked once in a while, never per card); one of the student's
// own, from their courses. The item it gives opens in the preview at its page.

export const YA_NO_ESTA = 'Ese apunte ya no está. Puede que lo hayan sacado del campus.';

/** The item to open for a card's `fuente` ({ doc, pagina }), with the page to open at, or null if it's not there. */
export async function itemDeFuente(fuente, { materias = cargarMaterias, contenido = cargarContenido, mio = mioActual() } = {}) {
  const abrirEn = { pagina: fuente.pagina };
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
