import { beforeEach, describe, expect, it, vi } from 'vitest';

const MATERIA = { id: 9, nombre: 'Física II' };
const PDF = { tipo: 'archivo', materiaId: 9, clave: '55', nombre: 'Unidad 1', mime: 'application/pdf', archivo: 'u1.pdf', seccion: 'Teoría', fechas: [] };
const paginas = { actual: null };

vi.mock('../campus.js', () => ({
  alumnoListo: async () => {},
  cargarMaterias: async () => ({ enCurso: [MATERIA], otras: [] }),
  cargarContenido: async () => [PDF, { tipo: 'enlace', nombre: 'Drive', seccion: 'Teoría', dominio: 'drive.google.com', fechas: [] }],
}));
vi.mock('../indicePdf.js', () => ({
  TOPE_PDF: 20 * 1024 * 1024,
  pdfsDe: (items) => items.filter((i) => i.mime === 'application/pdf'),
  textosDe: (pdfs) => (paginas.actual ? pdfs.map((item) => ({ item, paginas: paginas.actual })) : []),
  leerPdfs: async () => {},
  cuentaDe: () => ({ grandes: 0 }),
}));
vi.mock('../sysacad.js', async (original) => ({ ...(await original()), estadoSysacad: vi.fn(() => ({ estado: 'sin-extension', finales: null, examenes: null })) }));

const { fijarUsuario, mioActual } = await import('../mio');
const { estadoSysacad } = await import('../sysacad.js');
const { claveDeArchivo, deshacer, HERRAMIENTAS_DE_LA_PESTANA: h, LETRAS_POR_PARTE, SECCION_BORRADORES } = await import('./herramientas');

beforeEach(() => {
  localStorage.clear();
  fijarUsuario(null);
  fijarUsuario(5);
  paginas.actual = null;
});

describe('contenido y PDF', () => {
  it('el contenido da la clave de cada PDF para leerlo', async () => {
    const r = await h.contenido_de_materia({ materia_id: 9 });
    expect(r.texto).toContain('PDF, archivo 9-55');
    expect(r.texto).toContain('## Teoría');
    expect(r.texto).toContain('link a drive.google.com');
  });

  it('lee un PDF por partes y dice desde dónde sigue', async () => {
    paginas.actual = ['a'.repeat(LETRAS_POR_PARTE - 3), 'segunda', 'tercera'];
    const r = await h.leer_archivo({ materia_id: 9, archivo: '9-55' });
    expect(r.texto).toContain('páginas 1 a 1 de 3');
    expect(r.texto).toContain('desde_pagina 2');
    const resto = await h.leer_archivo({ materia_id: 9, archivo: '9-55', desde_pagina: 2 });
    expect(resto.texto).toContain('--- Página 3 ---\ntercera');
    expect(resto.texto).not.toContain('Sigue');
  });

  it('un archivo o una materia que no son del alumno no se leen', async () => {
    expect((await h.leer_archivo({ materia_id: 9, archivo: '9-99' })).ok).toBe(false);
    expect((await h.leer_archivo({ materia_id: 1, archivo: '9-55' })).ok).toBe(false);
  });

  it('si no lo pudo leer, lo dice', async () => {
    const r = await h.leer_archivo({ materia_id: 9, archivo: '9-55' });
    expect(r.ok).toBe(false);
    expect(r.texto).toContain('No pude leer');
  });
});

describe('Sysacad', () => {
  it('sin la extensión dice qué falta', async () => {
    expect((await h.mi_sysacad({})).texto).toContain('no tiene Sysacad Lindo');
  });

  it('con la extensión, notas y exámenes', async () => {
    estadoSysacad.mockReturnValueOnce({ estado: 'vinculada', fecha: null, finales: [{ nombre: 'Álgebra', nota: 8 }], examenes: { examenes: [{ materia: 'Física II', dia: '2026-12-17', teorico: '08:00', practico: null }] } });
    const r = await h.mi_sysacad({});
    expect(r.texto).toContain('Álgebra: 8');
    expect(r.texto).toContain('Física II, el jueves, 17 de diciembre, teórico a las 08:00');
  });
});

describe('tarjetas', () => {
  it('las crea marcadas, con su apunte, y quita solo las de la IA', async () => {
    const r = await h.crear_tarjetas({ materia_id: 9, tarjetas: [{ frente: '¿Qué dice Gauss?', dorso: 'El flujo...', archivo: '9-55', pagina: 3 }, { frente: '', dorso: 'sin frente' }] });
    expect(r.ok).toBe(true);
    expect(r.deshacer.tarjetas).toHaveLength(1);
    const [t] = mioActual().repaso;
    expect(t).toMatchObject({ frente: '¿Qué dice Gauss?', materia: 9, ia: true, fuente: { doc: '9-55', pagina: 3 } });
    expect(r.texto).toContain('1 no entraron');
    expect(r.datos).toEqual({ nuevas: true, tarjetas: [{ id: t.id, frente: '¿Qué dice Gauss?', dorso: 'El flujo...', ia: true }] });

    const { crearTarjeta } = await import('../repasoGuardado');
    const suya = crearTarjeta({ frente: 'Mía', dorso: '' });
    const lista = await h.mis_tarjetas({ materia_id: 9 });
    expect(lista.texto).toContain('(de una IA)');
    expect(lista.texto).not.toContain('Mía');

    const q = await h.quitar_tarjetas({ ids: [t.id, suya] });
    expect(q.texto).toContain('Quité 1');
    expect(mioActual().repaso.map((x) => x.id)).toEqual([suya]);
  });

  it('deshacer saca solo lo de esa vez', async () => {
    const a = await h.crear_tarjetas({ tarjetas: [{ frente: 'Uno', dorso: '' }] });
    await h.crear_tarjetas({ tarjetas: [{ frente: 'Dos', dorso: '' }] });
    deshacer(a.deshacer);
    expect(mioActual().repaso.map((t) => t.frente)).toEqual(['Dos']);
  });
});

describe('materias y apuntes', () => {
  it('crea una materia propia y le suma apuntes en una sección nueva y en la misma', async () => {
    const m = await h.crear_materia({ nombre: 'Inglés técnico', secciones: ['Vocabulario'] });
    const id = m.deshacer.materias[0];
    expect(mioActual().propias.find((p) => p.id === id)).toMatchObject({ nombre: 'Inglés técnico', ia: true });

    const a = await h.sumar_apunte({ materia: id, seccion: 'vocabulario', apuntes: [{ texto: '- **bridge**: puente' }, { enlace: 'https://example.com/glosario', titulo: 'Glosario' }, { enlace: 'javascript:alert(1)' }] });
    expect(a.texto).toContain('Sumé 2');
    expect(a.texto).not.toContain('sección nueva');
    const categoria = mioActual().propias.find((p) => p.id === id).categorias[0];
    expect(categoria.bloques.map((b) => [b.tipo, b.ia])).toEqual([['texto', true], ['enlace', true]]);

    const listado = await h.mis_materias({});
    expect(listado.texto).toContain(`Inglés técnico (id ${id}; secciones suyas: Vocabulario)`);
  });

  it('en una materia del campus va a una sección tuya, nunca al campus', async () => {
    const a = await h.sumar_apunte({ materia: 9, seccion: 'Resumen de Gauss', apuntes: [{ texto: 'El flujo eléctrico…' }] });
    expect(a.texto).toContain('sección nueva');
    const agregada = mioActual().propias.find((p) => p.de === 9);
    expect(agregada.categorias.map((c) => c.nombre)).toEqual(['Resumen de Gauss']);
    expect((await h.sumar_apunte({ materia: 1, seccion: 'x', apuntes: [{ texto: 'y' }] })).ok).toBe(false);
  });

  it('quita y deshace solo lo de la IA', async () => {
    const m = await h.crear_materia({ nombre: 'Química' });
    const id = m.deshacer.materias[0];
    const a = await h.sumar_apunte({ materia: id, seccion: 'General', apuntes: [{ texto: 'uno' }, { texto: 'dos' }] });
    const { agregarBloques } = await import('../propias');
    const cat = mioActual().propias.find((p) => p.id === id).categorias[0].id;
    agregarBloques(id, cat, [{ tipo: 'texto', texto: 'mío' }]);
    const mio = mioActual().propias.find((p) => p.id === id).categorias[0].bloques.find((b) => b.texto === 'mío').id;

    const q = await h.quitar_apuntes({ apuntes: [a.deshacer.apuntes[0], mio] });
    expect(q.texto).toContain('Quité 1 apuntes');
    deshacer({ apuntes: [a.deshacer.apuntes[1]] });
    expect(mioActual().propias.find((p) => p.id === id).categorias[0].bloques.map((b) => b.texto)).toEqual(['mío']);
    deshacer(m.deshacer);
    expect(mioActual().propias.some((p) => p.id === id)).toBe(false);
  });
});

describe('borrador de resumen', () => {
  it('queda en su sección de borradores, sin publicarse, y se deshace', async () => {
    const r = await h.borrador_resumen({ materia: 9, titulo: 'Ley de Gauss', texto: 'El flujo…' });
    expect(r.texto).toContain('No está publicado');
    const agregada = mioActual().propias.find((p) => p.de === 9);
    const seccion = agregada.categorias.find((c) => c.nombre === SECCION_BORRADORES);
    expect(seccion.bloques[0]).toMatchObject({ tipo: 'texto', texto: '# Ley de Gauss\n\nEl flujo…', ia: true });
    deshacer(r.deshacer);
    expect(mioActual().propias.find((p) => p.de === 9)?.categorias.find((c) => c.nombre === SECCION_BORRADORES)?.bloques ?? []).toEqual([]);
    expect((await h.borrador_resumen({ materia: 9, titulo: ' ', texto: 'x' })).ok).toBe(false);
  });
});

describe('laboratorio', () => {
  it('sin el Laboratorio abierto lo dice', async () => {
    const r = await h.lab_archivos({});
    expect(r).toMatchObject({ ok: false });
    expect(r.texto).toContain('Laboratorio');
  });
});

describe('la clave de un archivo', () => {
  it('sale de la línea entera que copia el modelo', () => {
    expect(claveDeArchivo('Apunte de ejemplo 1 — PDF, archivo 1-11')).toBe('1-11');
    expect(claveDeArchivo('archivo 1234-5678')).toBe('1234-5678');
    expect(claveDeArchivo('9-55')).toBe('9-55');
    expect(claveDeArchivo(null)).toBe('');
  });
});
