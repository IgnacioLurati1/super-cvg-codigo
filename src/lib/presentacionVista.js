// The presentation of what Super CVG can do (components/presentacion/): once per student, in mio.js, so it travels with
// their Drive and doesn't show again on another device. A new presentation raises the version and shows to everyone.
import { useState, useSyncExternalStore } from 'react';
import { cambiarMio, escucharMio, mioActual, usuarioActual } from './mio';
import { useDrive } from './sincro';

export const VERSION_PRESENTACION = 1;
// The browser flows (scripts/flujos.mjs) enter as new students: it would cover every screen they test.
const EN_FLUJOS = import.meta.env.MODE === 'flujos';

const vistaHasta = () => (usuarioActual() === null ? null : mioActual().presentacion);

/** Seen: it doesn't show again on any of the student's devices. */
export const marcarPresentacionVista = () => cambiarMio((d) => ({ ...d, presentacion: VERSION_PRESENTACION }));

/** From Configuración: it shows again now. */
export const volverAVerPresentacion = () => cambiarMio((d) => ({ ...d, presentacion: 0 }));

/** Whether it shows now, and how it closes. It waits for the student to be known and, with Drive on, for this device's
 * first save: on a second device, Drive brings that it was already seen. Once open it stays until closed, even if Drive
 * brings that it was seen meanwhile. */
export function usePresentacion() {
  const vista = useSyncExternalStore(escucharMio, vistaHasta, () => null);
  const drive = useDrive();
  const [abierta, setAbierta] = useState(false);
  const [cerrada, setCerrada] = useState(false);
  const [antes, setAntes] = useState(vista);
  // Seen again from Configuración: it can open once more in this visit.
  if (vista !== antes) {
    setAntes(vista);
    if (vista === 0) setCerrada(false);
  }
  const toca = !EN_FLUJOS && vista !== null && vista < VERSION_PRESENTACION && (!drive.prendido || drive.ultima > 0);
  if (toca && !abierta && !cerrada) setAbierta(true);
  const cerrar = () => {
    marcarPresentacionVista();
    setAbierta(false);
    setCerrada(true);
  };
  return { abierta, cerrar };
}
