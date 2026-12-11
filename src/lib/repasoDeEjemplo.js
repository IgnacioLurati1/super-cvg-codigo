import { useEffect, useRef } from 'react';
import { cambiarMio, hayUsuario } from './mio';
import { esDemo } from './modoDemo';
import { tokenActual } from './sesion';

/** The demo starts with (or brings up to date) a few made-up cards wherever Repaso is opened (its page, or a session's Repaso en grupo), so a
 * round shows the first time. Only in development, with the demo account, once the student is known. */
export function useRepasoDeEjemplo(tarjetas) {
  const sembrado = useRef(false);
  useEffect(() => {
    if (sembrado.current || !import.meta.env.DEV || !esDemo(tokenActual()) || !hayUsuario()) return;
    sembrado.current = true;
    // Empty, all of them. With the sample cards of an older demo, what those lack now (the source, the code) and the
    // ones added since: the student's own and their answers stay.
    import('./demoRepaso').then(({ tarjetasDeEjemplo }) =>
      cambiarMio((m) => {
        const ejemplo = tarjetasDeEjemplo();
        if (!m.repaso.length) return { ...m, repaso: ejemplo };
        if (!m.repaso.some((t) => t.id.startsWith('rdemo'))) return m;
        const porId = new Map(ejemplo.map((t) => [t.id, t]));
        const puestas = m.repaso.map((t) => (porId.has(t.id) ? { ...t, fuente: t.fuente ?? porId.get(t.id).fuente, codigo: t.codigo ?? porId.get(t.id).codigo } : t));
        const faltan = ejemplo.filter((t) => !m.repaso.some((x) => x.id === t.id));
        const cambio = faltan.length || puestas.some((t, i) => t.fuente !== m.repaso[i].fuente || t.codigo !== m.repaso[i].codigo);
        return cambio ? { ...m, repaso: [...puestas, ...faltan] } : m;
      }),
    );
  }, [tarjetas]);
}
