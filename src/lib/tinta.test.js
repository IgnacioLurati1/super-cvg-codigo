import { describe, expect, it } from 'vitest';
import * as Y from 'yjs';
import { sanearLecturas } from './lectura';
import { armar, piezas } from './union';
import { borrarTintaEnMesa, leerTinta, ponerTintaEnMesa } from './enVivo/tintaMesa';
import { cabeTinta, cortarTrazo, ESCALA, MAX_PUNTOS_TRAZO, MAX_TINTA, sanearListaTinta, sanearTinta, simplificar, textoDeTinta, tintaEnTexto, tocaTinta, trazoDesdePixeles } from './tinta';

const linea = (id, extra = {}) => ({ id, pagina: 1, h: 'l', c: 2, g: 1, p: [0, 0, 5000, 5000], creado: 10, ...extra });

describe('tinta', () => {
  it('keeps a line and a text as they are, and drops what does not read', () => {
    expect(sanearTinta(linea(1))).toEqual(linea(1));
    expect(sanearTinta({ id: 2, pagina: 3, h: 't', c: 1, g: 2, x: 100, y: 200, s: ' hola\n  mundo ', creado: 5 })).toEqual({ id: 2, pagina: 3, h: 't', c: 1, g: 2, x: 100, y: 200, s: 'hola\n  mundo', creado: 5, cambiado: 5 });
    expect(sanearTinta(linea(1, { h: 'x' }))).toBeNull();
    expect(sanearTinta(linea(1, { p: [0, 0, 1] }))).toBeNull();
    expect(sanearTinta(linea(1, { p: [0, 0, ESCALA + 1, 0] }))).toBeNull();
    expect(sanearTinta(linea(1, { pagina: 0 }))).toBeNull();
    expect(sanearTinta({ id: 3, pagina: 1, h: 't', x: 0, y: 0, s: '   ' })).toBeNull();
  });

  it('reads colors and sizes only from its own lists', () => {
    const t = sanearTinta(linea(1, { c: 99, g: -1 }));
    expect(t.c).toBe(0);
    expect(t.g).toBe(0);
    expect(sanearTinta(linea(1, { c: '#ff0000' })).c).toBe(0);
  });

  it('takes control characters out of a text and cuts it', () => {
    expect(textoDeTinta('a\u0000b‮c\r\nd')).toBe('abc\nd');
    expect(textoDeTinta('x'.repeat(900))).toHaveLength(500);
  });

  it('cuts a line with too many points, and a list over its topes', () => {
    const p = Array.from({ length: (MAX_PUNTOS_TRAZO + 50) * 2 }, (_, i) => i % ESCALA);
    expect(sanearTinta(linea(1, { p })).p).toHaveLength(MAX_PUNTOS_TRAZO * 2);
    const muchas = Array.from({ length: MAX_TINTA + 20 }, (_, i) => linea(i + 1));
    expect(sanearListaTinta(muchas)).toHaveLength(MAX_TINTA);
    expect(cabeTinta(sanearListaTinta(muchas), linea(99999))).toBe(false);
    expect(cabeTinta(sanearListaTinta(muchas), linea(5))).toBe(true);
  });

  it('simplifies a line drawn by hand and keeps its ends', () => {
    const recta = Array.from({ length: 100 }, (_, i) => [i, i * 2]);
    expect(simplificar(recta, 0.5)).toEqual([[0, 0], [99, 198]]);
    const t = trazoDesdePixeles([[10, 10], [10.2, 10.1], [200, 300]], 400, 600, { pagina: 2, id: 7, creado: 1 });
    expect(t).toMatchObject({ id: 7, pagina: 2, h: 'l', p: [250, 167, 5000, 5000] });
    // One touch without moving: a dot.
    expect(trazoDesdePixeles([[40, 60]], 400, 600, { pagina: 1, id: 8, creado: 1 }).p).toEqual([1000, 1000, 1000, 1000]);
  });

  it('finds what the eraser touches, in pixels of the page', () => {
    const t = linea(1, { p: [0, 5000, 10000, 5000] });
    expect(tocaTinta(t, 200, 302, 5, 400, 600)).toBe(true);
    expect(tocaTinta(t, 200, 340, 5, 400, 600)).toBe(false);
    const texto = sanearTinta({ id: 2, pagina: 1, h: 't', c: 0, g: 1, x: 1000, y: 1000, s: 'hola', creado: 1 });
    expect(tocaTinta(texto, 45, 58, 2, 400, 600)).toBe(true);
    expect(tocaTinta(texto, 300, 300, 2, 400, 600)).toBe(false);
  });

  it('travels with the student’s readings, and a reading without it gets none', () => {
    const lecturas = sanearLecturas({ '7-101': { tinta: [linea(1), { mal: true }] } });
    expect(lecturas['7-101'].tinta).toEqual([linea(1)]);
    expect(sanearLecturas({ '7-101': { tinta: [] } })).toEqual({});
  });

  it('goes to Drive one by one and comes back the same', () => {
    const mio = { lecturas: sanearLecturas({ '7-101': { pagina: 3, tinta: [linea(1), linea(2, { h: 'm' })] } }) };
    const p = piezas(mio);
    expect(Object.keys(p).filter((k) => k.startsWith('r/7-101/d/'))).toEqual(['r/7-101/d/1', 'r/7-101/d/2']);
    expect(sanearLecturas(armar(p).lecturas)['7-101'].tinta).toEqual([linea(1), linea(2, { h: 'm' })]);
  });

  it('lists the texts for Consultron, by page and from the top', () => {
    const a = sanearTinta({ id: 1, pagina: 2, h: 't', x: 0, y: 900, s: 'abajo', creado: 1 });
    const b = sanearTinta({ id: 2, pagina: 2, h: 't', x: 0, y: 100, s: 'arriba', creado: 2 });
    expect(tintaEnTexto([a, b, linea(3)])).toBe('Página 2: arriba\nPágina 2: abajo');
  });
});

describe('tinta de la mesa', () => {
  it('puts, reads back checked and erases on the tab’s map', () => {
    const doc = new Y.Doc();
    const datos = doc.getMap('t');
    expect(ponerTintaEnMesa(doc, datos, linea(11))).toBe(true);
    expect(ponerTintaEnMesa(doc, datos, linea(12, { h: 'nada' }))).toBe(false);
    // What a peer put by hand is read against the same rules.
    datos.set('t:13', { pagina: 1, h: 'l', c: 50, g: 0, p: [1, 2, 3, 4], creado: 20 });
    datos.set('t:14', { pagina: 1, h: 'l', p: 'no' });
    datos.set('m:abc', { pagina: 1 });
    expect(leerTinta(datos).map((t) => [t.id, t.c])).toEqual([[11, 2], [13, 0]]);
    borrarTintaEnMesa(doc, datos, [11, 13]);
    expect(leerTinta(datos)).toEqual([]);
  });
});

describe('la goma corta solo donde pasa', () => {
  // A page 1000 × 1000 px: 10 units of ESCALA per px. A thin line across the middle, from x 100 to 900 px.
  const linea = { id: 1, pagina: 1, h: 'l', c: 0, g: 0, p: [1000, 5000, 5000, 5000, 9000, 5000], creado: 1 };
  it('por el medio deja dos pedazos, cortados en el borde de la goma', () => {
    const piezas = cortarTrazo(linea, 500, 500, 10, 1000, 1000);
    expect(piezas).toHaveLength(2);
    const r = 10 + (0.0022 * 1000) / 2;
    expect(piezas[0][0]).toBe(1000);
    expect(piezas[0].at(-2)).toBe(Math.round((500 - r) * 10));
    expect(piezas[1][0]).toBe(Math.round((500 + r) * 10));
    expect(piezas[1].at(-2)).toBe(9000);
    for (const q of piezas) expect(q.filter((_, i) => i % 2 === 1).every((y) => y === 5000)).toBe(true);
  });
  it('en una punta deja un pedazo; lejos no la toca; encima de un punto lo saca entero', () => {
    const piezas = cortarTrazo(linea, 100, 500, 10, 1000, 1000);
    expect(piezas).toHaveLength(1);
    expect(piezas[0][0]).toBeGreaterThan(1000);
    expect(piezas[0].at(-2)).toBe(9000);
    expect(cortarTrazo(linea, 500, 700, 10, 1000, 1000)).toBeNull();
    expect(cortarTrazo({ ...linea, p: [5000, 5000] }, 502, 500, 10, 1000, 1000)).toEqual([]);
    expect(cortarTrazo({ ...linea, p: [1000, 5000, 1100, 5000] }, 105, 500, 10, 1000, 1000)).toEqual([]);
  });
  it('un texto no se corta (la goma lo saca entero en el lector)', () => {
    expect(cortarTrazo({ id: 2, pagina: 1, h: 't', c: 0, g: 1, x: 5000, y: 5000, s: 'Hola', creado: 1, cambiado: 1 }, 500, 500, 10, 1000, 1000)).toBeNull();
  });
});
