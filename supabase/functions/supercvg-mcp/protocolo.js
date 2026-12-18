// Super CVG para una IA (Claude, ChatGPT o la que acepte conectores MCP): lo que comparten la función supercvg-mcp y la
// pestaña de Super CVG. Sin nada de Deno ni del navegador: se prueba con vitest.
//
// La dirección del conector lleva un secreto al azar que genera la pestaña (32 bytes en base64url). De él salen, con
// HKDF, la sala del canal de Realtime y la clave AES-GCM de lo que viaja por ella: la función no guarda nada y el
// Realtime de El Santo Resumen solo ve bytes cifrados en una sala que no se puede adivinar. Sin la pestaña abierta, con
// «Usar Super CVG desde una IA» prendido, nadie contesta.

export const SECRETO = /^[A-Za-z0-9_-]{43}$/;
// El canal de una sala: cvg-ia-<32 letras hexadecimales>.
export const PREFIJO_SALA = 'cvg-ia-';
// Eventos del canal: el pedido que manda la función y la respuesta de la pestaña.
export const PEDIDO = 'p';
export const RESPUESTA = 'r';
// Lo más largo que contesta una herramienta, en caracteres: todo eso lo paga la IA del alumno, en cada mensaje que
// sigue. Lo que es más largo viene en partes (LETRAS_POR_PARTE de src/lib/ia/herramientas.js).
export const TOPE_TEXTO = 30_000;
// Lo que deja pasar la función: el Realtime gratis corta los mensajes grandes. Es más que TOPE_TEXTO para que una
// pestaña sin actualizar, que todavía manda partes de 50.000, no pierda el final de cada una.
export const TOPE_RED = 60_000;
// Un pedido más viejo que esto no se atiende (reloj de la función contra el de la pestaña, con margen).
export const VIGENCIA_MS = 2 * 60_000;

const bytesA64 = (bytes) => {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
};
const deA64 = (texto) => Uint8Array.from(atob(texto), (c) => c.charCodeAt(0));

/** Un secreto nuevo: 32 bytes al azar en base64url (43 caracteres). */
export function nuevoSecreto() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return bytesA64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

const deSecreto = (secreto) => deA64(secreto.replace(/-/g, '+').replace(/_/g, '/') + '=');

/** { sala, clave } de un secreto válido; null si no lo es. */
export async function derivar(secreto) {
  if (typeof secreto !== 'string' || !SECRETO.test(secreto)) return null;
  const base = await crypto.subtle.importKey('raw', deSecreto(secreto), 'HKDF', false, ['deriveBits', 'deriveKey']);
  const hkdf = (info) => ({ name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(0), info: new TextEncoder().encode(info) });
  const bits = new Uint8Array(await crypto.subtle.deriveBits(hkdf('supercvg-ia-sala'), base, 128));
  const sala = PREFIJO_SALA + [...bits].map((b) => b.toString(16).padStart(2, '0')).join('');
  const clave = await crypto.subtle.deriveKey(hkdf('supercvg-ia-clave'), base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  return { sala, clave };
}

/** Un objeto cifrado como texto (base64 del vector y lo cifrado). `tipo` va adentro, firmado: un pedido no se hace pasar
 * por respuesta. */
export async function cifrar(clave, tipo, objeto) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const datos = new TextEncoder().encode(JSON.stringify(objeto));
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(tipo) }, clave, datos));
  const todo = new Uint8Array(iv.length + cifrado.length);
  todo.set(iv);
  todo.set(cifrado, iv.length);
  return bytesA64(todo);
}

/** El objeto de un texto de cifrar(), o null si no es de esta clave, de este tipo, o no es un objeto. */
export async function descifrar(clave, tipo, texto) {
  if (typeof texto !== 'string' || texto.length < 40 || texto.length > 400_000) return null;
  try {
    const todo = deA64(texto);
    const claro = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: todo.subarray(0, 12), additionalData: new TextEncoder().encode(tipo) }, clave, todo.subarray(12));
    const v = JSON.parse(new TextDecoder().decode(claro));
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

// Lo que una herramienta manda para su pantalla en la IA (vistas.js), como objeto JSON y de este tamaño como mucho.
export const TOPE_DATOS = 50_000;
/** Los datos para la pantalla, o null si no son un objeto o se pasan de TOPE_DATOS. */
export function datosValidos(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  try {
    return JSON.stringify(d).length <= TOPE_DATOS ? d : null;
  } catch {
    return null;
  }
}

/** Un texto recortado a `tope` (TOPE_TEXTO si no se dice), avisando que sigue. */
export function recortar(texto, tope = TOPE_TEXTO) {
  const t = String(texto ?? '');
  return t.length <= tope ? t : `${t.slice(0, tope)}\n\n[Recortado: había más. Pedí algo más puntual.]`;
}
