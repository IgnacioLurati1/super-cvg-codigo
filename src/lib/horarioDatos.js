import { esDemo } from './modoDemo';
import { tokenActual } from './sesion';

// The faculty's schedules come apart from the rest of the site: only the screens that show a week ask for them, once.
// In the sample mode (/?demo=1), the faculty's own (they are public) and a made-up commission with the sample courses,
// so the week can be seen and «Organizar comisiones» has something real to organize.
let pedido = null;

/** The faculty's schedules with the sample ones added: their subjects after the real ones, their classes pointing there. */
export function conLosDeEjemplo(reales, demo) {
  const corrido = reales.materias.length;
  return {
    ...reales,
    carreras: reales.carreras,
    materias: [...reales.materias, ...demo.materias],
    comisiones: [...reales.comisiones.filter((c) => !demo.comisiones.some((d) => d.codigo === c.codigo)), ...demo.comisiones.map((c) => ({ ...c, clases: c.clases.map((k) => [k[0], k[1], k[2], k[3], k[4] + corrido, k[5]]) }))],
  };
}

export function cargarHorarios() {
  if (import.meta.env.DEV && esDemo(tokenActual())) {
    return Promise.all([import('../data/facultad/horarios.json'), import('./demoHorario')]).then(([r, d]) => conLosDeEjemplo(r.default, d.HORARIOS_DEMO));
  }
  pedido ??= import('../data/facultad/horarios.json').then((m) => m.default).catch((error) => {
    pedido = null;
    throw error;
  });
  return pedido;
}
