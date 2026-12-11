// A card started on another screen (a selection of the reader, a board photo, Consultron) that Repaso opens filled in,
// for the student to check and save. Only in the memory of the tab, never in the address or the history: it may carry
// campus text. { frente, dorso, materia, fuente?, codigo?, imagen?: { blob, en } }.

let lista = null;
let tomada = null;
const avisados = new Set();

export function prepararTarjeta(tarjeta) {
  lista = { frente: '', dorso: '', materia: null, ...tarjeta };
  tomada = null;
  // Repaso already open under the reader (its «Ver en el apunte»): it takes it at once.
  for (const f of avisados) f();
}

/** Calls `f` each time another screen prepares a card. Returns how to stop. */
export function alPrepararTarjeta(f) {
  avisados.add(f);
  return () => avisados.delete(f);
}

/** The card prepared, once: the same for a moment after (React may ask twice while it mounts), then nothing. */
export function tomarTarjetaPreparada(ahora = Date.now()) {
  if (lista) {
    tomada = { tarjeta: lista, cuando: ahora };
    lista = null;
    return tomada.tarjeta;
  }
  if (tomada && ahora - tomada.cuando < 1000) return tomada.tarjeta;
  return null;
}

/** Salir: nothing stays. */
export function olvidarTarjetaPreparada() {
  lista = null;
  tomada = null;
}
