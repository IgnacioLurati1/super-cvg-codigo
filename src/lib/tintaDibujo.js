// How a line of «Escribir» looks (tinta.js): the same shape on the page, on paper to print and inside a PDF to keep.
// Pure: SVG path data, no DOM.

import { getStroke } from 'perfect-freehand';
import { ESCALA, GROSORES_TINTA } from './tinta';

// The inks, as tinta.css paints them on screen (.tinta--*): change both together.
export const HEX_TINTA = { tinta: '#1f2328', azul: '#1d4ed8', rojo: '#c62828', verde: '#15803d', amarillo: '#f5c400', rosa: '#e83e8c' };
// The highlighter goes over the paper this see-through, multiplying (.tinta__marcador).
export const OPACIDAD_MARCADOR = 0.4;
// Lines of a text, apart by this many times its letter size (Una, in Tinta.jsx).
export const INTERLINEA_TINTA = 1.25;

export const lineaDe = (puntos) => puntos.map(([x, y], i) => `${i ? 'L' : 'M'}${Math.round(x)},${Math.round(y)}`).join('');

export function contornoDe(puntos, grosor) {
  const borde = getStroke(puntos, { size: grosor * 1.7, thinning: 0.45, smoothing: 0.55, streamline: 0.35, simulatePressure: true, last: true });
  if (!borde.length) return '';
  let d = `M${borde[0][0].toFixed(1)},${borde[0][1].toFixed(1)}Q`;
  for (let i = 0; i < borde.length; i++) {
    const [x0, y0] = borde[i];
    const [x1, y1] = borde[(i + 1) % borde.length];
    d += `${x0.toFixed(1)},${y0.toFixed(1)} ${((x0 + x1) / 2).toFixed(1)},${((y0 + y1) / 2).toFixed(1)} `;
  }
  return `${d}Z`;
}

/** A line as SVG path data, in the units of a page ESCALA wide and ESCALA × `proporcion` (its height over its width)
 * tall. The pen is a shape to fill; the highlighter, a line to stroke as wide as GROSORES_TINTA × ANCHO_MARCADOR. */
export function caminoDeTrazo(t, proporcion) {
  const puntos = [];
  for (let i = 0; i + 1 < t.p.length; i += 2) puntos.push([t.p[i], t.p[i + 1] * proporcion]);
  return t.h === 'm' ? lineaDe(puntos) : contornoDe(puntos, GROSORES_TINTA[t.g] * ESCALA);
}
