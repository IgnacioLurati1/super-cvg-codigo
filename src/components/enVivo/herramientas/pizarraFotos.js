import { useEffect, useRef, useState } from 'react';
import { tipoDeBytes } from '../../../lib/enVivo/apunte';

// The pictures of the Pizarra: their bytes go apart from the board, through mesa.archivos (sesion.js), as an Apunte's.
// Each browser keeps them in memory only, as a blob URL; what comes from a peer is read by its first bytes and only a
// PNG, JPEG, GIF or WebP is drawn (an SVG never: it could carry a script).

const FOTOS = new Set(['image/png', 'image/jpeg', 'image/gif', 'image/webp']);
// A picture bigger than this is made smaller before it goes: the others bring it in parts through the relay.
const LADO_MAX = 2000;
const PESO_MAX = 2.5 * 1024 * 1024;

/** A picture chosen, pasted or dropped, ready to share: { blob, ancho, alto }. Throws an error with `conocido` if it
 * isn't one. A big one goes as a WebP of at most LADO_MAX on its longest side. */
export async function prepararFoto(archivo) {
  const tipo = archivo instanceof Blob ? await tipoDeBytes(archivo) : null;
  if (!FOTOS.has(tipo)) throw Object.assign(new Error('Solo se pueden poner fotos PNG, JPG, GIF o WebP.'), { conocido: true });
  let imagen;
  try {
    imagen = await createImageBitmap(archivo);
  } catch {
    throw Object.assign(new Error('No se pudo abrir esa foto.'), { conocido: true });
  }
  const { width: ancho, height: alto } = imagen;
  if (Math.max(ancho, alto) <= LADO_MAX && archivo.size <= PESO_MAX) {
    imagen.close?.();
    return { blob: new Blob([archivo], { type: tipo }), ancho, alto };
  }
  const k = Math.min(1, LADO_MAX / Math.max(ancho, alto));
  const lienzo = document.createElement('canvas');
  lienzo.width = Math.max(1, Math.round(ancho * k));
  lienzo.height = Math.max(1, Math.round(alto * k));
  lienzo.getContext('2d').drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
  imagen.close?.();
  const blob = await new Promise((r) => lienzo.toBlob(r, 'image/webp', 0.85));
  if (!blob) throw Object.assign(new Error('No se pudo preparar esa foto.'), { conocido: true });
  return { blob, ancho: lienzo.width, alto: lienzo.height };
}

/** The first picture among some files (dropped or pasted), or null. */
export const fotoDe = (archivos) => [...(archivos ?? [])].find((f) => /^image\/(png|jpeg|gif|webp)$/.test(f.type) || /\.(png|jpe?g|gif|webp)$/i.test(f.name ?? '')) ?? null;

/** The pictures of the board, as they arrive: Map of the file's id to { url } or { error }. Asked once each. */
export function useFotos(archivos, elementos) {
  const [fotos, setFotos] = useState(() => new Map());
  const pedidos = useRef(new Set());
  const urls = useRef([]);
  useEffect(() => {
    for (const el of elementos) {
      if (el.t !== 'imagen' || pedidos.current.has(el.archivo)) continue;
      pedidos.current.add(el.archivo);
      const poner = (v) => setFotos((m) => new Map(m).set(el.archivo, v));
      archivos.pedir(el.archivo, el.de)
        .then(async (blob) => {
          const tipo = await tipoDeBytes(blob);
          if (!FOTOS.has(tipo)) throw new Error('no es una foto');
          const url = URL.createObjectURL(new Blob([blob], { type: tipo }));
          urls.current.push(url);
          poner({ url });
        })
        .catch(() => poner({ error: true }));
    }
  }, [archivos, elementos]);
  useEffect(() => {
    const lista = urls.current;
    return () => lista.forEach((u) => URL.revokeObjectURL(u));
  }, []);
  return fotos;
}

/** The pictures loaded, to draw them in the image that is kept: Map of the file's id to an <img>. */
export async function imagenesDe(fotos) {
  const salida = new Map();
  await Promise.all([...fotos].map(([id, f]) => (f.url ? new Promise((listo) => {
    const img = new Image();
    img.onload = () => {
      salida.set(id, img);
      listo();
    };
    img.onerror = () => listo();
    img.src = f.url;
  }) : null)));
  return salida;
}
