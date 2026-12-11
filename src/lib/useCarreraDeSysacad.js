import { useEffect, useMemo } from 'react';
import { cargarPerfil } from './campus';
import { armarCarrera } from './carrera';
import { esDemo } from './modoDemo';
import { tokenActual } from './sesion';
import { useSysacad } from './sysacad';
import { mismoAlumno } from './sysacadPestanas';
import { useConsulta } from './useConsulta';

/** Where the student stands in Sysacad, as Tu carrera reads it (carrera.js): only when the copies Sysacad Lindo brought
 * are theirs. Null otherwise. In the sample mode, its made-up answer comes through the same window and check. */
export function useCarreraDeSysacad() {
  const { copias, finales } = useSysacad();
  const perfil = useConsulta(() => cargarPerfil(), [], { alInstante: true });
  useEffect(() => {
    if (!import.meta.env.DEV || !esDemo(tokenActual())) return;
    import('./demoSysacad').then(({ mensajeDeEjemplo }) => window.postMessage(mensajeDeEjemplo(), window.location.origin));
  }, []);
  const nombre = perfil.datos?.completo ?? '';
  const suyas = Boolean(copias?.alumno && nombre.trim() && mismoAlumno(copias.alumno, nombre));
  return useMemo(() => (suyas ? armarCarrera(copias.pestanas, finales) : null), [suyas, copias, finales]);
}
