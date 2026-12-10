import { cabeTinta, MAX_PUNTOS_TINTA, MAX_TINTA, pesoDe, sanearTinta } from '../tinta';

// What the table writes and draws over a shared file (a PDF of an Apunte, a summary of El Santo Resumen, an HTML):
// the same lines and texts of the reader's «Escribir» (tinta.js), one plain object each straight in the tab's map,
// under `t:<id>`, replaced whole when it changes. Anyone erases any, as with the marks. What comes back is checked and
// cut against the same topes, so a peer can't freeze the page; colors are numbers of the reader's list.

const CLAVE = /^t:(\d{1,16})$/;
const limpios = new WeakMap();

function leerUna(clave, v) {
  const r = CLAVE.exec(clave);
  if (!r || !v || typeof v !== 'object') return null;
  if (limpios.has(v)) return limpios.get(v);
  const limpio = sanearTinta({ ...v, id: Number(r[1]) });
  limpios.set(v, limpio);
  return limpio;
}

/** Everything written or drawn on the tab, in the order it was made, within the topes. */
export function leerTinta(datos) {
  const lista = [];
  datos?.forEach?.((v, clave) => {
    const t = leerUna(clave, v);
    if (t) lista.push(t);
  });
  lista.sort((a, b) => a.creado - b.creado || a.id - b.id);
  const salida = [];
  let peso = 0;
  for (const t of lista) {
    if (salida.length >= MAX_TINTA || peso + pesoDe(t) > MAX_PUNTOS_TINTA) break;
    peso += pesoDe(t);
    salida.push(t);
  }
  return salida;
}

/** A new one, or one changed by its id, for everyone. False if it doesn't read or the tab has all it takes. */
export function ponerTintaEnMesa(doc, datos, t) {
  const limpio = sanearTinta(t);
  if (!limpio || !cabeTinta(leerTinta(datos), limpio)) return false;
  const { id, ...resto } = limpio;
  doc.transact(() => datos.set(`t:${id}`, resto));
  return true;
}

/** Erases some at once (one change for the others). */
export function borrarTintaEnMesa(doc, datos, ids) {
  doc.transact(() => {
    for (const id of ids) if (Number.isSafeInteger(id)) datos.delete(`t:${id}`);
  });
}

// Each thing read gets a number of its own while it lives, so a list says cheaply whether it is the same as before.
const numeros = new WeakMap();
let serie = 0;
/** A short key of a list: the same while nothing in it changed. */
export function firmaDeTinta(lista) {
  return lista.map((t) => {
    if (!numeros.has(t)) numeros.set(t, ++serie);
    return numeros.get(t);
  }).join(',');
}
