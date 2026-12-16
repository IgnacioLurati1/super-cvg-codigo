// What an AI asks this tab's table (ia/enVivo.js): go to a tab, and maybe show it to everyone with the table's own
// «Que me sigan todos». The table (Mesa.jsx) takes the request; the tab's tool goes to the view asked (a page of a PDF,
// a drawing of the Pizarra) as it goes to the view of someone followed (usePestana.js), until the student moves it.
// In memory only.

// A request is old after this long: a table that opens later doesn't act on it.
export const VIGENCIA = 15_000;

let pedido = null;
let serie = 0;
const oyentes = new Set();
const avisar = () => oyentes.forEach((f) => f());

let reloj = null;
// The last request a table took: a table opened later doesn't take it again.
let atendido = 0;
export const ultimoAtendido = () => atendido;
export function anotarAtendido(n) {
  atendido = Math.max(atendido, n);
}

/** { pestana?, vista?, presentar? }: `presentar` true or false starts or stops presenting; left out, it doesn't change. */
export function pedirMostrar({ pestana = null, vista = null, presentar } = {}) {
  serie += 1;
  const n = serie;
  pedido = { n, pestana, vista, presentar, cuando: Date.now(), soltada: false, vieja: false };
  avisar();
  clearTimeout(reloj);
  reloj = setTimeout(() => {
    if (pedido?.n !== n) return;
    pedido = { ...pedido, vieja: true };
    avisar();
  }, VIGENCIA);
}

export const pedidoDeMostrar = () => pedido;

export function escucharMostrar(f) {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

// Whether a table is open in this tab to take a request (the Mesa listens while it is mounted).
let mesas = 0;
export function mesaAbierta() {
  mesas += 1;
  return () => {
    mesas -= 1;
  };
}
export const hayMesa = () => mesas > 0;

/** The view asked for this tab of the table, while its tool wasn't moved by hand; null otherwise. */
export const vistaPedida = (pestana) => (pedido && pedido.pestana === pestana && pedido.vista && !pedido.soltada && Date.now() - pedido.cuando < 10 * 60_000 ? pedido.vista : null);

/** The student moved the tool by hand: the view asked is let go. */
export function soltarPedido(pestana) {
  if (!pedido || pedido.pestana !== pestana || pedido.soltada || !pedido.vista) return;
  pedido = { ...pedido, soltada: true };
  avisar();
}

/** For tests: forget the last request. */
export function olvidarPedido() {
  pedido = null;
  atendido = 0;
  avisar();
}
