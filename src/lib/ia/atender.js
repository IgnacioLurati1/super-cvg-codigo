// This tab's side of «Usar Super CVG desde una IA»: in the room of the student's secret, it waits for the function's
// requests (supercvg-mcp/puente.js), runs the tool with what Super CVG already has, and answers, all encrypted. Only
// the requests meant for this tab, fresh, once each, and not too many: the campus is looked after (conCache in every
// tool, and a cap per minute here).
import { cifrar, datosValidos, derivar, descifrar, PEDIDO, recortar, RESPUESTA, VIGENCIA_MS } from '../../../supabase/functions/supercvg-mcp/protocolo.js';
import { HERRAMIENTAS, NOMBRES } from '../../../supabase/functions/supercvg-mcp/lista.js';
import { aspectoActual } from './aspecto.js';

export const POR_MINUTO = 30;
const TIPOS = new Map(HERRAMIENTAS.map((h) => [h.name, h.tipo]));
const ID = /^[0-9a-f]{16}$/;
export const IR = /^\/(?:[a-z-]{1,30}(?:\/[a-z0-9-]{1,40}){0,2})?$/;

export const TEXTO_SEGUIDO = 'Muchos pedidos seguidos a Super CVG: esperá un minuto y seguí. Así se cuida el campus de la facultad.';
export const TEXTO_FALLO = 'Super CVG no pudo hacerlo ahora (puede estar sin señal o el campus no contesta). Probá de nuevo en un rato.';

const idAlAzar = () => [...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('');

/**
 * atenderIA(secreto, { abrirCanal, herramientas, alActividad, ahora }) -> salir()
 *   herramientas: { [nombre]: async (args) => ({ texto, ok?, deshacer?, ir? }) }
 *   alActividad({ nombre, tipo, ok, deshacer?, ir? }): for the notice that says what the AI did.
 */
function conAspecto(datos) {
  if (typeof datos !== 'object' || Array.isArray(datos)) return datos;
  let aspecto = null;
  try {
    aspecto = aspectoActual();
  } catch {
    aspecto = null;
  }
  return aspecto ? { ...datos, aspecto } : datos;
}

// A change of look on its way (public/ajustes.js holds the page in a view transition while the new sky is painted): the
// answer waits for it, up to a second and a half, so the screen gets the new look and not the one before.
async function despuesDelCambio(raiz = globalThis.document?.documentElement) {
  for (let i = 0; i < 30 && raiz && (raiz.hasAttribute('data-cambio-de-cielo') || raiz.hasAttribute('data-fundido')); i++) {
    await new Promise((listo) => setTimeout(listo, 50));
  }
}

export function atenderIA(secreto, { abrirCanal, herramientas, alActividad = () => {}, ahora = Date.now }) {
  const yo = idAlAzar();
  const vistos = new Set();
  const recientes = [];
  let canal = null;
  let fuera = false;

  const contestar = async (clave, id, r) => {
    if (fuera) return;
    // The screen inside the AI dresses as this tab looks now (aspecto.js).
    if (r.datos) await despuesDelCambio();
    const datos = datosValidos(r.datos && conAspecto(r.datos));
    canal?.mandar(RESPUESTA, { d: await cifrar(clave, RESPUESTA, { id, ok: r.ok !== false, texto: recortar(r.texto), ...(datos ? { datos } : {}) }) });
  };

  const atender = async (clave, payload) => {
    const p = await descifrar(clave, PEDIDO, payload?.d);
    if (!p || p.para !== yo || typeof p.id !== 'string' || !ID.test(p.id) || vistos.has(p.id)) return;
    if (typeof p.t !== 'number' || Math.abs(ahora() - p.t) > VIGENCIA_MS) return;
    vistos.add(p.id);
    if (vistos.size > 500) vistos.delete(vistos.values().next().value);
    if (!NOMBRES.has(p.nombre) || !herramientas[p.nombre]) return contestar(clave, p.id, { ok: false, texto: 'Esa herramienta no existe en esta versión de Super CVG. Pedile al alumno que recargue la página.' });
    const args = p.args && typeof p.args === 'object' && !Array.isArray(p.args) ? p.args : {};
    const t = ahora();
    while (recientes.length && t - recientes[0] > 60_000) recientes.shift();
    if (recientes.length >= POR_MINUTO) return contestar(clave, p.id, { ok: false, texto: TEXTO_SEGUIDO });
    recientes.push(t);
    let r;
    try {
      r = await herramientas[p.nombre](args);
    } catch {
      r = { ok: false, texto: TEXTO_FALLO };
    }
    if (!r || typeof r.texto !== 'string') r = { ok: false, texto: TEXTO_FALLO };
    await contestar(clave, p.id, r);
    // `ir`: a screen of the site to show, only a path of this site: its screens, and a course or calculator by its
    // number, id or name of address (never campus data).
    const ir = typeof r.ir === 'string' && IR.test(r.ir) ? r.ir : null;
    // Pedir el estilo para una pantalla no es algo que la IA hizo: no se avisa.
    if (p.nombre === 'estilo_para_pantalla') return;
    alActividad({ nombre: p.nombre, tipo: TIPOS.get(p.nombre), ok: r.ok !== false, ...(r.deshacer ? { deshacer: r.deshacer } : {}), ...(ir ? { ir } : {}) });
  };

  derivar(secreto).then((d) => {
    if (!d || fuera) return;
    canal = abrirCanal(d.sala, yo, {
      alEvento: (evento, payload) => {
        if (evento === PEDIDO) atender(d.clave, payload);
      },
      alEstado: () => {},
    });
  });

  return () => {
    fuera = true;
    canal?.salir();
  };
}
