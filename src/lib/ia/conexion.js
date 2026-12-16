// «Usar Super CVG desde una IA»: the student's connector address and whether this browser answers it. Per student, in
// this browser (`cl.ia.<alumno>`): the secret of the address (supercvg-mcp/protocolo.js) and the switch. Off by default.
// Turning it off keeps the secret, so the same address works again when it's turned on; «Cambiar la dirección» makes a
// new one and the old stops working. Nothing of the campus is kept here.
import { useSyncExternalStore } from 'react';
import { nuevoSecreto, SECRETO } from '../../../supabase/functions/supercvg-mcp/protocolo.js';
import { escucharMio, usuarioActual } from '../mio';

export const FUNCION_IA = 'https://lomhlulbgfovtnljbqzp.supabase.co/functions/v1/supercvg-mcp';
const PREFIJO = 'cl.ia.';
const esAlumno = (a) => Number.isSafeInteger(a) && a > 0;

export const direccionDe = (secreto) => `${FUNCION_IA}/${secreto}`;

/** { secreto, prendido } of a student, or null. */
export function leerConexion(alumno) {
  if (!esAlumno(alumno)) return null;
  try {
    const v = JSON.parse(localStorage.getItem(PREFIJO + alumno) ?? 'null');
    return v && typeof v.secreto === 'string' && SECRETO.test(v.secreto) ? { secreto: v.secreto, prendido: v.prendido === true } : null;
  } catch {
    return null;
  }
}

const avisados = new Set();
const avisar = () => avisados.forEach((f) => f());

function guardar(alumno, valor) {
  if (!esAlumno(alumno)) return false;
  try {
    if (valor) localStorage.setItem(PREFIJO + alumno, JSON.stringify(valor));
    else localStorage.removeItem(PREFIJO + alumno);
  } catch {
    return false;
  }
  avisar();
  return true;
}

/** Turns it on, with the address it had or a new one. False if the browser can't keep it. */
export const prenderIA = (alumno) => guardar(alumno, { secreto: leerConexion(alumno)?.secreto ?? nuevoSecreto(), prendido: true });
export const apagarIA = (alumno) => {
  const c = leerConexion(alumno);
  return c ? guardar(alumno, { ...c, prendido: false }) : true;
};
/** A new address: the one pasted in the AI stops answering. */
export const cambiarDireccionIA = (alumno) => guardar(alumno, { secreto: nuevoSecreto(), prendido: true });
export const olvidarIA = (alumno) => guardar(alumno, null);
/** Salir: the address of every student of this browser goes, like the campus key (sesion.js). */
export function olvidarTodasIA() {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(PREFIJO)) localStorage.removeItem(k);
  } catch {
    return;
  }
  avisar();
}

if (typeof window !== 'undefined') {
  // Another tab turned it on or off: this one follows.
  window.addEventListener('storage', (e) => {
    if (e.key?.startsWith(PREFIJO)) avisar();
  });
}

function suscribir(f) {
  avisados.add(f);
  return () => avisados.delete(f);
}

/** The connection of a student, following every change. Same object while nothing changed. */
export function useConexionIA(alumno) {
  const texto = useSyncExternalStore(
    suscribir,
    () => {
      try {
        return esAlumno(alumno) ? (localStorage.getItem(PREFIJO + alumno) ?? '') : '';
      } catch {
        return '';
      }
    },
    () => '',
  );
  return texto ? leerConexion(alumno) : null;
}

/** Whether the open student has it on: the layout loads the rest only then. */
export function useIAPrendida() {
  const alumno = useSyncExternalStore(escucharMio, usuarioActual, () => null);
  return useConexionIA(alumno)?.prendido === true;
}
