import { beforeEach, describe, expect, it, vi } from 'vitest';

const MATERIA = { id: 9, nombre: 'Física II' };
const item = (clave, seccionId, seccion, nombre) => ({ tipo: 'archivo', materiaId: 9, clave, seccionId, seccion, nombre, mime: 'application/pdf', archivo: `${nombre}.pdf`, fechas: [] });
const ITEMS = [item('55', 0, 'General', 'Programa'), item('56', 1, 'Teoría', 'Unidad 1'), item('57', 1, 'Teoría', 'Unidad 2'), item('58', 2, 'Práctica', 'Guía 1')];
const PDF = { ...ITEMS[1] };

vi.mock('../campus.js', () => ({
  alumnoListo: async () => {},
  cargarMaterias: async () => ({ enCurso: [MATERIA], otras: [] }),
  cargarContenido: async () => ITEMS,
}));
vi.mock('../fuenteDeTarjeta.js', () => ({ itemDeFuente: vi.fn(async ({ doc, pagina }) => (doc === '9-56' ? { ...PDF, abrirEn: { pagina } } : null)) }));
vi.mock('../archivos.js', () => ({ traerArchivo: async () => ({ arrayBuffer: async () => new ArrayBuffer(4) }) }));
vi.mock('../opcionesPdf.js', () => ({ opcionesPdf: (_pdfjs, data) => ({ data }) }));

// A page of 612 × 792 points, like pdf.js gives it: two lines of text at 10 points.
const VISTA = { transform: [1, 0, 0, -1, 0, 792], scale: 1, width: 612, height: 792 };
const CONTENIDO = {
  items: [
    { str: 'La ley de Gauss dice que', transform: [10, 0, 0, 10, 72, 700], width: 120, height: 10, fontName: 'f1', hasEOL: true },
    { str: 'el flujo es proporcional a la carga.', transform: [10, 0, 0, 10, 72, 686], width: 180, height: 10, fontName: 'f1', hasEOL: false },
  ],
  styles: { f1: { ascent: 0.8 } },
};
const destruir = vi.fn(async () => {});
vi.mock('../leerTexto.js', () => ({
  cargarPdf: async () => ({
    getDocument: () => ({
      promise: Promise.resolve({ numPages: 3, getPage: async () => ({ getTextContent: async () => CONTENIDO, getViewport: () => VISTA }) }),
      destroy: destruir,
    }),
  }),
}));

const { fijarUsuario, mioActual, cambiarMateria, materiaDe } = await import('../mio');
const { ajustesActuales, cambiarAjustes } = await import('../ajustes');
const { lecturaDe, resaltar } = await import('../resaltados');
const { IR } = await import('./atender');
const { HERRAMIENTAS } = await import('../../../supabase/functions/supercvg-mcp/lista.js');
const { cajasDeTexto, deshacerPantalla, HERRAMIENTAS_DE_PANTALLA: h, lugarEnPagina, NOMBRES_DE_PANTALLAS, ponerAbridor } = await import('./pantalla');

beforeEach(() => {
  localStorage.clear();
  fijarUsuario(null);
  fijarUsuario(5);
  ponerAbridor(null);
});

describe('pantallas', () => {
  it('lleva a cada pantalla con una dirección del sitio que atender deja pasar', async () => {
    const pantallas = HERRAMIENTAS.find((x) => x.name === 'ir_a').inputSchema.properties.pantalla.enum;
    expect([...pantallas].sort()).toEqual([...NOMBRES_DE_PANTALLAS].sort());
    for (const p of pantallas.filter((x) => !['materia', 'calculadora'].includes(x))) {
      const r = await h.ir_a({ pantalla: p });
      expect(r.ok).not.toBe(false);
      expect(r.ir).toMatch(IR);
    }
    expect((await h.ir_a({ pantalla: 'hoy' })).ir).toBe('/');
  });

  it('una materia del alumno por su número, una propia por su id y una calculadora por su nombre', async () => {
    expect((await h.ir_a({ pantalla: 'materia', materia: 9 })).ir).toBe('/materias/9');
    expect((await h.ir_a({ pantalla: 'materia', materia: 4 })).ok).toBe(false);
    expect((await h.ir_a({ pantalla: 'materia', materia: 'pnoexiste1' })).ok).toBe(false);
    const r = await h.ir_a({ pantalla: 'calculadora', calculadora: 'matriz' });
    expect(r.ir).toBe('/calculadoras/matriz');
    expect(r.ir).toMatch(IR);
    const mala = await h.ir_a({ pantalla: 'calculadora', calculadora: '../x' });
    expect(mala.ok).toBe(false);
    expect(mala.texto).toContain('matriz (Matrices)');
    expect((await h.ir_a({ pantalla: 'otra' })).ok).toBe(false);
  });

  it('atender no deja pasar otra cosa que una dirección del sitio', () => {
    for (const mala of ['https://x.com', '//x.com', '/materias/9?clave=1', '/materias/9#a', '/a/b/c/d', '/Materias', '/materias/<b>']) expect(mala).not.toMatch(IR);
  });
});

describe('abrir un PDF', () => {
  it('lo abre en la vista previa del sitio, en su página y con el tramo marcado', async () => {
    const abrir = vi.fn();
    ponerAbridor(abrir);
    const r = await h.abrir_pdf({ archivo: '9-56', pagina: 3, texto: 'el flujo' });
    expect(r.ok).not.toBe(false);
    expect(abrir).toHaveBeenCalledWith(expect.objectContaining({ clave: '56', abrirEn: { pagina: 3, fragmento: 'el flujo', porIA: true } }));
  });

  it('un archivo que no es del alumno, o sin la página abierta, no', async () => {
    ponerAbridor(vi.fn());
    expect((await h.abrir_pdf({ archivo: '9-99' })).ok).toBe(false);
    expect((await h.abrir_pdf({ archivo: '../x' })).ok).toBe(false);
    ponerAbridor(null);
    expect((await h.abrir_pdf({ archivo: '9-56' })).ok).toBe(false);
  });
});

describe('resaltar', () => {
  it('las cajas salen de dónde está el texto en la página, como las mide el lector', () => {
    // «Gauss» empieza en la letra 10 de 24 de la primera línea, de 120 puntos.
    const [caja] = cajasDeTexto(CONTENIDO, VISTA, 10, 15);
    expect(caja[0]).toBeCloseTo((72 + 50) / 612, 4);
    expect(caja[1]).toBeCloseTo((792 - 700 - 8) / 792, 4);
    expect(caja[2]).toBeCloseTo(25 / 612, 4);
    expect(caja[3]).toBeCloseTo(10 / 792, 4);
    // Un tramo de dos renglones da una caja por renglón.
    expect(cajasDeTexto(CONTENIDO, VISTA, 16, 33)).toHaveLength(2);
  });

  it('con el navegador, mide las letras y la subida con la letra que usa el lector', () => {
    const medir = { subida: () => 0.9, parte: (texto, letras) => (letras === 10 ? 0.5 : 0.75) };
    const [caja] = cajasDeTexto(CONTENIDO, VISTA, 10, 15, medir);
    expect(caja[0]).toBeCloseTo((72 + 60) / 612, 4);
    expect(caja[1]).toBeCloseTo((792 - 700 - 9) / 792, 4);
    expect(caja[2]).toBeCloseTo(30 / 612, 4);
  });

  it('encuentra el tramo aunque cambien los acentos, los espacios o sea corto', () => {
    const texto = 'La ley de Gauss dice que\nel flujo es proporcional a la carga.';
    expect(lugarEnPagina(texto, 'dice que el   flujo es')).toEqual({ desde: 16, hasta: 36 });
    expect(lugarEnPagina(texto, 'Gauss')).toEqual({ desde: 10, hasta: 15 });
    expect(lugarEnPagina(texto, 'Ampère')).toBeNull();
  });

  it('guarda el resaltado del alumno marcado como de la IA, y Deshacer lo saca', async () => {
    const r = await h.resaltar_en_pdf({ archivo: '9-56', resaltados: [{ pagina: 2, texto: 'proporcional a la carga', nota: 'Esto entra', color: 'verde' }, { pagina: 2, texto: 'Ampère' }, { pagina: 9, texto: 'algo' }] });
    expect(r.ok).toBe(true);
    expect(r.texto).toContain('No pude resaltar');
    const [guardado] = lecturaDe(mioActual(), '9-56').resaltados;
    expect(guardado).toMatchObject({ pagina: 2, color: 'verde', nota: 'Esto entra', ia: true, desde: 37, hasta: 60 });
    expect(guardado.cajas).toHaveLength(1);
    expect(r.deshacer.pantalla.resaltados).toEqual([{ doc: '9-56', id: guardado.id }]);
    expect(destruir).toHaveBeenCalled();
    deshacerPantalla(r.deshacer.pantalla);
    expect(lecturaDe(mioActual(), '9-56').resaltados).toHaveLength(0);
  });

  it('quitar_resaltados no toca los del alumno', async () => {
    resaltar('9-56', { id: 77, pagina: 1, cajas: [[0.1, 0.1, 0.2, 0.02]], creado: 1 });
    const r = await h.resaltar_en_pdf({ archivo: '9-56', resaltados: [{ pagina: 1, texto: 'La ley de Gauss' }] });
    const id = r.deshacer.pantalla.resaltados[0].id;
    const q = await h.quitar_resaltados({ archivo: '9-56', ids: [77, id] });
    expect(q.texto).toContain('Quité 1');
    expect(lecturaDe(mioActual(), '9-56').resaltados.map((x) => x.id)).toEqual([77]);
  });
});

describe('organizar', () => {
  it('lista secciones y claves con sus marcas', async () => {
    cambiarMateria(9, (m) => ({ ...m, parcial: ['56'], plegadas: [2] }));
    const r = await h.organizacion_de_materia({ materia_id: 9 });
    expect(r.texto).toContain('## Sección 1: Teoría');
    expect(r.texto).toContain('56: Unidad 1 (archivo) [para el parcial]');
    expect(r.texto).toContain('## Sección 2: Práctica [plegada]');
  });

  it('marca, oculta y ordena, y Deshacer vuelve solo lo que cambió', async () => {
    cambiarMateria(9, (m) => ({ ...m, parcial: ['55'] }));
    const r = await h.organizar_materia({ materia_id: 9, items: [{ clave: '56', parcial: true }, { clave: '55', parcial: false }, { clave: '58', oculto: true, visto: true }, { clave: 'zz', parcial: true }], secciones: [{ id: '2', plegada: true }, { id: 0, oculta: true }], orden_secciones: [2, 1] });
    expect(r.ok).not.toBe(false);
    expect(r.texto).toContain('No conozco: zz');
    let m = materiaDe(mioActual(), 9);
    expect(m.parcial).toEqual(['56']);
    expect(m.ocultos).toEqual(['58']);
    expect(m.vistos).toEqual(['58']);
    expect(m.plegadas).toEqual([2]);
    expect(m.secciones).toEqual([0]);
    expect(m.ordenSecciones).toEqual([2, 1, 0]);
    // Lo que el alumno hizo después queda.
    cambiarMateria(9, (x) => ({ ...x, parcial: [...x.parcial, '57'] }));
    deshacerPantalla(r.deshacer.pantalla);
    m = materiaDe(mioActual(), 9);
    expect(m.parcial.sort()).toEqual(['55', '57']);
    expect(m.ocultos).toEqual([]);
    expect(m.vistos).toEqual([]);
    expect(m.plegadas).toEqual([]);
    expect(m.secciones).toEqual([]);
    expect(m.ordenSecciones).toEqual([]);
  });

  it('una materia propia: marca, pliega y ordena sus secciones, no las oculta, y Deshacer las vuelve', async () => {
    const { crearPropia, propiaDe } = await import('../propias');
    const id = crearPropia({ nombre: 'Física aparte', categorias: [
      { nombre: 'Teoría', bloques: [{ tipo: 'texto', texto: 'Leyes de Newton' }, { tipo: 'campus', materiaId: 9, clave: '56', clase: 'archivo' }] },
      { nombre: 'Práctica', bloques: [{ tipo: 'enlace', url: 'https://example.com/guia', titulo: 'Guía 1' }] },
    ] });
    const propia = propiaDe(mioActual(), id);
    const [teoria, practica] = propia.categorias.map((c) => `p${c.id}`);
    const texto = `p${propia.categorias[0].bloques[0].id}`;
    const lista = await h.organizacion_de_materia({ materia_id: id });
    expect(lista.texto).toContain(`## Sección ${teoria}: Teoría`);
    expect(lista.texto).toContain(`${texto}: Leyes de Newton`);
    expect(lista.texto).toContain('1 cosas del campus');

    const r = await h.organizar_materia({ materia_id: id, items: [{ clave: texto, parcial: true }], secciones: [{ id: teoria, plegada: true }, { id: practica, oculta: true }], orden_secciones: [practica, teoria] });
    expect(r.ok).not.toBe(false);
    expect(r.texto).toContain('no se ocultan');
    const m = materiaDe(mioActual(), id);
    expect(m.parcial).toEqual([texto]);
    expect(m.plegadas).toEqual([teoria]);
    expect(m.secciones).toEqual([]);
    expect(propiaDe(mioActual(), id).categorias.map((c) => c.nombre)).toEqual(['Práctica', 'Teoría']);
    expect((await h.organizacion_de_materia({ materia_id: id })).texto).toContain(`${texto}: Leyes de Newton (texto) [para el parcial]`);

    deshacerPantalla(r.deshacer.pantalla);
    expect(materiaDe(mioActual(), id).parcial).toEqual([]);
    expect(propiaDe(mioActual(), id).categorias.map((c) => c.nombre)).toEqual(['Teoría', 'Práctica']);
    expect((await h.organizacion_de_materia({ materia_id: 'pnoexiste123' })).ok).toBe(false);
  });

  it('solo el orden de las secciones también se guarda', async () => {
    const r = await h.organizar_materia({ materia_id: 9, orden_secciones: ['2', 1] });
    expect(r.ok).not.toBe(false);
    expect(materiaDe(mioActual(), 9).ordenSecciones.slice(0, 2)).toEqual([2, 1]);
    expect(r.datos.secciones.map((x) => x.id).slice(0, 2)).toEqual(['2', '1']);
  });

  it('sin nada que cambiar lo dice', async () => {
    const r = await h.organizar_materia({ materia_id: 9, items: [{ clave: '56', parcial: false }] });
    expect(r.ok).toBe(false);
    expect((await h.organizar_materia({ materia_id: 3 })).ok).toBe(false);
  });
});

describe('apariencia', () => {
  it('cambia el tema y el estilo con los de Configuración, y Deshacer los vuelve', async () => {
    cambiarAjustes({ tema: 'claro', estilo: 'original' });
    const r = await h.cambiar_apariencia({ tema: 'bosque', estilo: 'hoja', color: '#0b5a9e' });
    expect(r.ok).not.toBe(false);
    expect(ajustesActuales()).toMatchObject({ tema: 'bosque', estilo: 'hoja', bordes: true, accion: '#0b5a9e' });
    expect((await h.opciones_de_apariencia({})).texto).toContain('ahora bosque');
    deshacerPantalla(r.deshacer.pantalla);
    expect(ajustesActuales()).toMatchObject({ tema: 'claro', estilo: 'original', bordes: false, accion: null });
  });

  it('un color que no se lee o una opción que no existe, no', async () => {
    const r = await h.cambiar_apariencia({ color: '#7a7a7a', tema: 'neon' });
    expect(r.ok).toBe(false);
    expect(r.texto).toContain('no se lee');
    expect(r.texto).toContain('tema «neon»');
  });

  it('Deshacer no pisa lo que el alumno cambió después', async () => {
    cambiarAjustes({ tema: 'claro' });
    const r = await h.cambiar_apariencia({ tema: 'oscuro' });
    cambiarAjustes({ tema: 'cafe' });
    deshacerPantalla(r.deshacer.pantalla);
    expect(ajustesActuales().tema).toBe('cafe');
  });
});
