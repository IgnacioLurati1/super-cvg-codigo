import { borrarDeBodega, guardarEnBodega } from './bodega';
import { cambiarMio, mioActual, usuarioActual } from './mio';
import { imagenesDe, MAX_TARJETAS, nuevoId, responder, sanearTarjeta } from './repaso';

// Changes to the cards of Repaso, through mio.js like everything of the student's (and so to their Drive).

/** Whether one more card fits. */
export const cabeOtra = () => mioActual().repaso.length < MAX_TARJETAS;

/** A new card: { frente, dorso, materia, fuente?, codigo?, imagen? } (repaso.js says each). Returns its id, or null if
 * it has no front or there is no room. */
export function crearTarjeta({ frente, dorso = '', materia = null, fuente, codigo, imagen, ia }, ahora = Date.now()) {
  const tarjeta = sanearTarjeta({ id: nuevoId(ahora), frente, dorso, materia, creada: ahora, fuente, codigo, imagen, ia });
  if (!tarjeta || !cabeOtra()) return null;
  cambiarMio((mio) => ({ ...mio, repaso: [...mio.repaso, tarjeta] }));
  return mioActual().repaso.some((t) => t.id === tarjeta.id) ? tarjeta.id : null;
}

/** Its texts, its course, its code or its picture changed (`codigo` or `imagen` null take them away); when it comes
 * back and where it came from stay. */
export function cambiarTarjeta(id, cambios) {
  const antes = imagenesDe(mioActual().repaso);
  cambiarMio((mio) => ({
    ...mio,
    repaso: mio.repaso.map((t) => {
      if (t.id !== id) return t;
      const { codigo, imagen, ...resto } = { ...t, ...cambios };
      return sanearTarjeta({ ...resto, ...(codigo ? { codigo } : {}), ...(imagen ? { imagen } : {}) }) ?? t;
    }),
  }));
  soltarImagenes(antes);
}

export function borrarTarjeta(id) {
  const antes = imagenesDe(mioActual().repaso);
  cambiarMio((mio) => ({ ...mio, repaso: mio.repaso.filter((t) => t.id !== id) }));
  soltarImagenes(antes);
}

// The pictures no card has anymore leave this browser (in Drive, sincro.js no longer names them).
function soltarImagenes(antes) {
  const quedan = new Set(imagenesDe(mioActual().repaso));
  const fuera = antes.filter((i) => !quedan.has(i));
  if (fuera.length) borrarDeBodega(usuarioActual(), fuera).catch(() => {});
}

const idDeImagen = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');

/** Keeps a picture for a card (a crop of a page, a board photo) and gives the `imagen` to put in it, or throws with
 * what to tell the student. */
export async function guardarImagen(blob, en = 'frente') {
  const id = idDeImagen();
  await guardarEnBodega(usuarioActual(), id, blob);
  return { id, en };
}

/** An answer in a round: the card moves to the day it comes back. Returns the card as it is now. */
export function guardarRespuesta(id, respuesta, dia) {
  let despues = null;
  cambiarMio((mio) => ({
    ...mio,
    repaso: mio.repaso.map((t) => {
      if (t.id !== id) return t;
      despues = responder(t, respuesta, dia);
      return despues;
    }),
  }));
  return despues;
}
