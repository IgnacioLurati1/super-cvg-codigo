// What a student writes and draws over the pages of a file (the reader's «Escribir»): free-hand lines, a highlighter
// and texts. Pure: no storage, no network. The file itself is never touched: this lives beside it, in the student's
// things (lectura.js, `tinta` of a file) or on the table of a live session (enVivo/tintaMesa.js).
//
// Places are whole numbers: x from 0 to 10 000 across the page's width, y from 0 to 10 000 down its height (a sheet
// without pages, an HTML, measures y in the same steps of its width, so it can go further down). Colors and sizes are
// numbers of the reader's own lists, never a color or a font someone wrote: what comes from Drive or from a peer is
// read back against them.
//
//   trazo   { id, pagina, h: 'l' (pen) | 'm' (highlighter), c, g, p: [x0, y0, x1, y1, ...], creado }
//   texto   { id, pagina, h: 't', c, g, x, y, s, creado, cambiado }

export const ESCALA = 10_000;
// A sheet without pages (an HTML) is this many widths tall, at most.
export const MAX_ALTO = 400;
export const COLORES_TINTA = ['tinta', 'azul', 'rojo', 'verde', 'amarillo', 'rosa'];
// Line widths, as a fraction of the page's width; the highlighter is wider.
export const GROSORES_TINTA = [0.0022, 0.0045, 0.009];
export const ANCHO_MARCADOR = 4;
// Letter sizes, as a fraction of the page's width.
export const TAMANOS_TINTA = [0.018, 0.026, 0.04];
export const MAX_TEXTO_TINTA = 500;
// Points of one line (pairs), after simplifying it.
export const MAX_PUNTOS_TRAZO = 600;
// Of one file: things, and points of all its lines.
export const MAX_TINTA = 800;
export const MAX_PUNTOS_TINTA = 30_000;
const MAX_PAGINA = 100_000;
const HERRAMIENTAS = new Set(['l', 'm', 't']);

const esFecha = (n) => Number.isSafeInteger(n) && n > 0;
const indice = (n, lista) => (Number.isInteger(n) && n >= 0 && n < lista.length ? n : 0);
const enX = (n) => (Number.isInteger(n) && n >= 0 && n <= ESCALA ? n : null);
const enY = (n) => (Number.isInteger(n) && n >= 0 && n <= ESCALA * MAX_ALTO ? n : null);

/** A text as it is kept: its lines, without control characters, cut to the tope. */
export function textoDeTinta(s) {
  if (typeof s !== 'string') return '';
  return s
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028\u2029\p{Cf}]/gu, '')
    .split('\n')
    .map((l) => l.trimEnd())
    .join('\n')
    .trim()
    .slice(0, MAX_TEXTO_TINTA);
}

/** One thing written or drawn, checked; null if it doesn't read. `id`: a whole number of its own. */
export function sanearTinta(t) {
  if (!t || typeof t !== 'object' || !Number.isSafeInteger(t.id) || t.id <= 0 || !HERRAMIENTAS.has(t.h)) return null;
  if (!Number.isInteger(t.pagina) || t.pagina < 1 || t.pagina > MAX_PAGINA) return null;
  const creado = esFecha(t.creado) ? t.creado : 1;
  const base = { id: t.id, pagina: t.pagina, h: t.h, c: indice(t.c, COLORES_TINTA), g: indice(t.g, t.h === 't' ? TAMANOS_TINTA : GROSORES_TINTA) };
  if (t.h === 't') {
    const s = textoDeTinta(t.s);
    const x = enX(t.x);
    const y = enY(t.y);
    if (!s || x === null || y === null) return null;
    return { ...base, x, y, s, creado, cambiado: esFecha(t.cambiado) && t.cambiado >= creado ? t.cambiado : creado };
  }
  if (!Array.isArray(t.p) || t.p.length < 2 || t.p.length % 2) return null;
  const p = [];
  for (let i = 0; i + 1 < t.p.length && p.length < MAX_PUNTOS_TRAZO * 2; i += 2) {
    const x = enX(t.p[i]);
    const y = enY(t.p[i + 1]);
    if (x === null || y === null) return null;
    p.push(x, y);
  }
  return { ...base, p, creado };
}

/** How many points it weighs: a line, its points; a text, one. */
export const pesoDe = (t) => (t.h === 't' ? 1 : t.p.length / 2);

/** A file's list as it is kept: each one checked, one per id, within the topes, in the order they were made. */
export function sanearListaTinta(lista) {
  const salida = [];
  const vistos = new Set();
  let peso = 0;
  for (const t of (Array.isArray(lista) ? lista : []).slice(0, MAX_TINTA * 2)) {
    const limpio = sanearTinta(t);
    if (!limpio || vistos.has(limpio.id)) continue;
    const p = pesoDe(limpio);
    if (salida.length >= MAX_TINTA || peso + p > MAX_PUNTOS_TINTA) break;
    vistos.add(limpio.id);
    peso += p;
    salida.push(limpio);
  }
  return salida.sort((a, b) => a.creado - b.creado || a.id - b.id);
}

/** Whether one more fits with the rest (one that replaces another of the same id counts once). */
export function cabeTinta(lista, t) {
  const otros = lista.filter((x) => x.id !== t.id);
  return otros.length < MAX_TINTA && otros.reduce((n, x) => n + pesoDe(x), 0) + pesoDe(t) <= MAX_PUNTOS_TINTA;
}

// ---------- Making a line ----------

function distanciaASegmento(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const largo = dx * dx + dy * dy;
  const t = largo ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / largo)) : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/** The points of a line drawn by hand ([[x, y], ...], in any unit), with the ones that add nothing taken out
 * (Ramer–Douglas–Peucker, `tolerancia` in that unit). The first and the last always stay. */
export function simplificar(puntos, tolerancia) {
  if (puntos.length <= 2) return puntos.slice();
  const quedan = new Uint8Array(puntos.length);
  quedan[0] = 1;
  quedan[puntos.length - 1] = 1;
  const pila = [[0, puntos.length - 1]];
  while (pila.length) {
    const [a, b] = pila.pop();
    let lejos = -1;
    let donde = -1;
    for (let i = a + 1; i < b; i++) {
      const d = distanciaASegmento(puntos[i][0], puntos[i][1], puntos[a][0], puntos[a][1], puntos[b][0], puntos[b][1]);
      if (d > lejos) {
        lejos = d;
        donde = i;
      }
    }
    if (lejos > tolerancia) {
      quedan[donde] = 1;
      pila.push([a, donde], [donde, b]);
    }
  }
  return puntos.filter((_, i) => quedan[i]);
}

/** A line drawn on a page `ancho` × `alto` pixels (its points in those pixels), as it is kept: simplified to under
 * half a pixel at that size and in whole steps. Null if it has no length to keep. */
export function trazoDesdePixeles(puntos, ancho, alto, { herramienta = 'l', color = 0, grosor = 1, pagina, id, creado }) {
  if (!ancho || !alto || !puntos.length) return null;
  const simples = simplificar(puntos, 0.6);
  // Too many even so (a long scribble): simplified harder until it fits.
  let tolerancia = 0.6;
  let lista = simples;
  while (lista.length > MAX_PUNTOS_TRAZO && tolerancia < 40) {
    tolerancia *= 2;
    lista = simplificar(puntos, tolerancia);
  }
  const p = [];
  for (const [x, y] of lista.slice(0, MAX_PUNTOS_TRAZO)) {
    p.push(Math.round(Math.min(1, Math.max(0, x / ancho)) * ESCALA), Math.round(Math.min(MAX_ALTO, Math.max(0, y / alto)) * ESCALA));
  }
  // A dot: one touch without moving is still a line, of two equal points.
  if (p.length === 2) p.push(p[0], p[1]);
  return sanearTinta({ id, pagina, h: herramienta, c: color, g: grosor, p, creado });
}

// ---------- Finding what is under the eraser ----------

/** Whether a thing of a page `ancho` × `alto` pixels is within `radio` pixels of (x, y), in those pixels. */
export function tocaTinta(t, x, y, radio, ancho, alto) {
  const ex = ancho / ESCALA;
  const ey = alto / ESCALA;
  if (t.h === 't') {
    const tam = TAMANOS_TINTA[t.g] * ancho;
    const lineas = t.s.split('\n');
    const largo = Math.max(...lineas.map((l) => l.length)) * tam * 0.55;
    const x0 = t.x * ex;
    const y0 = t.y * ey - tam;
    return x >= x0 - radio && x <= x0 + largo + radio && y >= y0 - radio && y <= y0 + lineas.length * tam * 1.25 + radio;
  }
  const media = (GROSORES_TINTA[t.g] * ancho * (t.h === 'm' ? ANCHO_MARCADOR : 1)) / 2;
  const r = radio + media;
  for (let i = 0; i + 3 < t.p.length; i += 2) {
    if (distanciaASegmento(x, y, t.p[i] * ex, t.p[i + 1] * ey, t.p[i + 2] * ex, t.p[i + 3] * ey) <= r) return true;
  }
  return t.p.length === 2 && Math.hypot(x - t.p[0] * ex, y - t.p[1] * ey) <= r;
}

/**
 * What is left of a line where the eraser (a circle at x, y of `radio` px, over a page `ancho` × `alto` px) passes:
 * null if it doesn't touch it; if not, the pieces outside the circle, each as its points (in ESCALA units, as `p`).
 * Empty: nothing is left. A line is cut where it crosses the circle's edge, so a piece ends right there.
 */
export function cortarTrazo(t, x, y, radio, ancho, alto) {
  if (t.h === 't') return null;
  const ex = ancho / ESCALA;
  const ey = alto / ESCALA;
  const r = radio + (GROSORES_TINTA[t.g] * ancho * (t.h === 'm' ? ANCHO_MARCADOR : 1)) / 2;
  const n = t.p.length / 2;
  const P = Array.from({ length: n }, (_, i) => [t.p[2 * i] * ex, t.p[2 * i + 1] * ey]);
  const dentro = ([px, py]) => Math.hypot(px - x, py - y) < r;
  if (n === 1) return dentro(P[0]) ? [] : null;
  const piezas = [];
  let actual = dentro(P[0]) ? null : [P[0]];
  let toco = !actual;
  for (let i = 0; i + 1 < n; i++) {
    const [ax, ay] = P[i];
    const [bx, by] = P[i + 1];
    const dx = bx - ax;
    const dy = by - ay;
    const a = dx * dx + dy * dy;
    let t1 = 2;
    let t2 = 2;
    if (a > 0) {
      // Where the segment A + s (B − A) crosses the circle: s from t1 to t2 is inside.
      const b = 2 * ((ax - x) * dx + (ay - y) * dy);
      const c = (ax - x) ** 2 + (ay - y) ** 2 - r * r;
      const d = b * b - 4 * a * c;
      if (d > 0) {
        const raiz = Math.sqrt(d);
        t1 = (-b - raiz) / (2 * a);
        t2 = (-b + raiz) / (2 * a);
      }
    } else if (dentro(P[i])) {
      t1 = -1;
      t2 = 2;
    }
    const en = (s) => [ax + s * dx, ay + s * dy];
    if (t2 <= 0 || t1 >= 1) {
      // Not inside along this segment.
      if (actual) actual.push(P[i + 1]);
      else actual = [P[i + 1]];
      continue;
    }
    toco = true;
    if (actual && t1 > 0) actual.push(en(t1));
    if (actual) piezas.push(actual);
    actual = t2 < 1 ? [en(t2), P[i + 1]] : null;
  }
  if (!toco) return null;
  if (actual) piezas.push(actual);
  const largo = (q) => q.slice(1).reduce((suma, [px, py], i) => suma + Math.hypot(px - q[i][0], py - q[i][1]), 0);
  return piezas
    .filter((q) => q.length >= 2 && largo(q) >= 1)
    .map((q) => q.flatMap(([px, py]) => [Math.round(px / ex), Math.round(py / ey)]));
}

/** By page: Map of page number to its things, in the order they were made. */
export function tintaPorPagina(lista) {
  const salida = new Map();
  for (const t of lista ?? []) {
    if (!salida.has(t.pagina)) salida.set(t.pagina, []);
    salida.get(t.pagina).push(t);
  }
  return salida;
}

/** The texts written on the pages, for Consultron and for whoever reads with a screen reader. */
export function tintaEnTexto(lista) {
  return (lista ?? [])
    .filter((t) => t.h === 't')
    .sort((a, b) => a.pagina - b.pagina || a.y - b.y || a.x - b.x)
    .map((t) => `Página ${t.pagina}: ${t.s.replace(/\n/g, ' ')}`)
    .join('\n');
}
