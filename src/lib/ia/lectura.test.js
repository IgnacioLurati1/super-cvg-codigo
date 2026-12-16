import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const A = { id: 9, nombre: 'Física II', corto: 'FII' };
const B = { id: 4, nombre: 'Sistemas Operativos', corto: 'SO' };
const AHORA = Math.floor(Date.now() / 1000);

const campus = vi.hoisted(() => ({
  notificaciones: [],
  foros: { foros: [] },
  discusiones: {},
  hilo: null,
  cuestionarios: [],
  estado: {},
  cuestionario: null,
  intento: null,
}));

vi.mock('../campus.js', () => ({
  alumnoListo: async () => {},
  cargarMaterias: async () => ({ enCurso: [A, B], otras: [] }),
  cargarNotificaciones: vi.fn(async () => campus.notificaciones),
  cargarForos: vi.fn(async () => campus.foros),
  cargarDiscusiones: vi.fn(async (f) => campus.discusiones[f.id] ?? []),
  cargarHilo: vi.fn(async () => campus.hilo),
  cargarCuestionarios: vi.fn(async () => campus.cuestionarios),
  cargarEstadoCuestionario: vi.fn(async (c) => campus.estado[c.id]),
  cargarCuestionario: vi.fn(async () => campus.cuestionario),
  cargarIntento: vi.fn(async () => campus.intento),
}));

const google = vi.hoisted(() => ({ permiso: null }));
vi.mock('../google.js', () => ({
  disponibleGoogle: () => true,
  permisoGoogle: () => google.permiso,
  guardadoSinRed: () => false,
}));
vi.mock('../classroom.js', async (original) => ({
  ...(await original()),
  cargarCursos: vi.fn(async () => [{ id: '77', nombre: 'Física II 2026', seccion: '', url: null }]),
  cargarDatosCurso: vi.fn(async () => ({
    temas: [],
    materiales: [],
    tareas: [{ id: '5', title: 'TP Gauss', state: 'PUBLISHED', creationTime: '2026-11-01T12:00:00Z', description: 'Resolver la guía 3.' }],
    avisos: [{ id: '6', text: 'El parcial es el 20.', state: 'PUBLISHED', creationTime: '2026-11-02T12:00:00Z' }],
  })),
  cargarEntregas: vi.fn(async () => new Set(['5'])),
}));

const santo = vi.hoisted(() => ({ banco: [] }));
vi.mock('../santoResumen.js', async (original) => ({
  ...(await original()),
  cargarBanco: vi.fn(async () => santo.banco),
  buscarEnBanco: vi.fn(async () => santo.banco.map((r) => ({ ...r, partes: [{ texto: 'semáforo binario', marca: true }] }))),
}));
vi.mock('../consultron/apuntes.js', () => ({
  esDeTexto: (i) => i?.formato === 'html',
  resumenesDe: vi.fn(async () => santo.banco.filter((r) => r.formato === 'html').map((r) => ({ id: `r-${r.id}`, tipo: 'resumen', formato: 'html', nombre: r.titulo, resumenId: r.id, slug: r.materia }))),
  textosDeResumenes: vi.fn(async (items) => items.map((item) => ({ item, paginas: ['Un semáforo cuenta permisos.'] }))),
}));
vi.mock('../consultron/deLaCarrera.js', () => ({ deLaCarrera: vi.fn(async () => ({ texto: 'Tu carrera, de lo que el alumno abrió de Sysacad.\n- Aprobadas: Álgebra (1.º año, nota 8)' })) }));
vi.mock('../horarioDatos.js', () => ({ cargarHorarios: async () => ({ materias: [], comisiones: [] }) }));
vi.mock('../facultad.js', async (original) => ({
  ...(await original()),
  armarSemana: vi.fn(() => ({
    clases: [{ cursoId: 9, dia: 1, desde: 18 * 60, hasta: 19 * 60 + 30, aula: '305', docentes: 'Ana Ejemplo' }],
    sinHorario: [{ curso: B, codigo: null }],
    materias: [
      { curso: A, nombre: 'Física II', codigo: '3K1', origen: 'elegida', noLaCursa: false, aMano: false },
      { curso: B, nombre: 'Sistemas Operativos', codigo: null, origen: null, noLaCursa: false, aMano: false },
    ],
  })),
}));

const { fijarUsuario } = await import('../mio.js');
const { claveFuera } = await import('../campana.js');
const { cargarCursos } = await import('../classroom.js');
const { cargarEstadoCuestionario } = await import('../campus.js');
const { enPartes, HERRAMIENTAS_DE_LECTURA: h, LETRAS } = await import('./lectura.js');

beforeEach(() => {
  localStorage.clear();
  fijarUsuario(null);
  fijarUsuario(5);
  google.permiso = null;
  vi.clearAllMocks();
});

describe('sin escribir', () => {
  it('nada de esto escribe en el campus, marca como leído ni manda nada afuera', () => {
    const codigo = ['./lectura.js', './lecturaCalculadoras.js'].map((f) => readFileSync(new URL(f, import.meta.url), 'utf8')).join('\n');
    expect(codigo).not.toMatch(/ESCRITURA|entregarTarea|enviarParaCalificar|responderEn|escribirA|publicarEnForo|inscribirmeEn|marcarComoLeida|marcarLeida|\bfetch\(/);
    // Nor the bell's «seen», the forums' «seen», a Google connection or a quiz attempt.
    expect(codigo).not.toMatch(/abrirCampana|sacarNotificaciones|guardarVistas|conectarGoogle|usarGoogle|start_attempt|process_attempt|view_quiz|view_attempt|save_attempt/);
  });
});

describe('partes', () => {
  it('corta por trozos enteros y dice dónde sigue', () => {
    const { texto, hasta } = enPartes(['a'.repeat(LETRAS - 5), 'bbbbbbbbbb', 'c'], 0);
    expect(hasta).toBe(1);
    expect(texto).not.toContain('b');
    expect(enPartes(['x'.repeat(LETRAS * 2)], 0).hasta).toBe(1);
  });
});

describe('notificaciones', () => {
  beforeEach(() => {
    campus.notificaciones = [
      { id: 1, tipo: 'foro', titulo: 'Cambio de aula', cuerpo: 'Es en el 305.', autor: 'Ana Ejemplo', cuando: AHORA - 60, leida: false, materia: { id: 9, nombre: 'Física II' }, ruta: '/mensajes/foros/812' },
      { id: 2, tipo: 'contenido', titulo: 'Guía 3', cuerpo: 'Nuevo en la materia.', autor: '', cuando: AHORA - 3600, leida: true, materia: { id: 4, nombre: 'Sistemas Operativos' }, ruta: '/materias/4' },
      { id: 3, tipo: 'otro', titulo: 'Sacada', cuerpo: '', autor: '', cuando: AHORA - 7200, leida: false, materia: null, ruta: null },
    ];
  });

  it('las lista sin las que el alumno sacó, con la discusión para leerla', async () => {
    localStorage.setItem(claveFuera(5), '[3]');
    const r = await h.mis_notificaciones({});
    expect(r.texto).toContain('Foro: Cambio de aula, de Ana Ejemplo');
    expect(r.texto).toContain('discusión 812');
    expect(r.texto).toContain('(nueva)');
    expect(r.texto).not.toContain('Sacada');
    expect(localStorage.getItem('cl.notif.5')).toBe(null);
  });

  it('filtra por materia', async () => {
    const r = await h.mis_notificaciones({ materia_id: 4 });
    expect(r.texto).toContain('Guía 3');
    expect(r.texto).not.toContain('Cambio de aula');
  });
});

describe('foros', () => {
  beforeEach(() => {
    campus.foros = {
      foros: [
        { id: 70, cmid: 700, materiaId: 9, materia: 'Física II', nombre: 'Avisos', tipo: 'avisos', discusiones: 2 },
        { id: 71, cmid: 701, materiaId: 4, materia: 'Sistemas Operativos', nombre: 'Consultas', tipo: 'general', discusiones: 1 },
      ],
    };
    campus.discusiones = {
      70: [
        { id: 812, titulo: 'Cambio de aula', autor: 'Ana Ejemplo', creada: AHORA - 100, actividad: AHORA - 100, respuestas: 1, fijada: false, adjuntos: false, resumen: 'Es en el 305.' },
        { id: 800, titulo: 'Del 2019', autor: 'Otro', creada: 1_500_000_000, actividad: 1_500_000_000, respuestas: 0, resumen: '' },
      ],
    };
  });

  it('da los foros de la materia, avisos de los profesores, sin las discusiones viejas', async () => {
    const r = await h.foros_de_materia({ materia_id: 9 });
    expect(r.texto).toContain('## Avisos (avisos de los profesores)');
    expect(r.texto).toContain('discusión 812: «Cambio de aula», de Ana Ejemplo');
    expect(r.texto).toContain('una respuesta');
    expect(r.texto).not.toContain('Del 2019');
    expect(r.texto).not.toContain('Consultas');
    expect((await h.foros_de_materia({ materia_id: 9, viejas: true })).texto).toContain('Del 2019');
  });

  it('lee una discusión de sus materias, y no una ajena', async () => {
    campus.hilo = { materiaId: 9, foroId: 70, posts: [{ id: 1, autor: 'Ana Ejemplo', cuando: AHORA, texto: 'Es en el <b>305</b>.', asunto: '', adjuntos: [], responde: null }] };
    const r = await h.leer_discusion({ discusion_id: 812 });
    expect(r.texto).toContain('foro «Avisos»');
    expect(r.texto).toContain('Mensaje 1: Ana Ejemplo');
    campus.hilo = { materiaId: 1234, posts: [{ id: 1, autor: 'X', cuando: AHORA, texto: 'y', adjuntos: [] }] };
    expect((await h.leer_discusion({ discusion_id: 5 })).ok).toBe(false);
  });
});

describe('Classroom', () => {
  it('sin el permiso ya dado lo dice y no le pide nada a Google', async () => {
    const r = await h.classroom_de_materia({ materia_id: 9 });
    expect(r.ok).toBe(false);
    expect(r.texto).toContain('no podés conectarlo');
    expect(cargarCursos).not.toHaveBeenCalled();
  });

  it('con el permiso, lo publicado del curso unido, con lo entregado', async () => {
    google.permiso = 'token';
    expect((await h.classroom_de_materia({})).texto).toContain('Física II (número 9): «Física II 2026»');
    const r = await h.classroom_de_materia({ materia_id: 9 });
    expect(r.texto).toContain('Tarea (entregada)');
    expect(r.texto).toContain('El parcial es el 20.');
    expect((await h.classroom_de_materia({ materia_id: 4 })).texto).toContain('no tiene un curso de Classroom');
  });
});

describe('El Santo Resumen', () => {
  beforeEach(() => {
    santo.banco = [{ id: '0d3e5a7c-9b1f-4c2d-8e6a-000000000001', titulo: 'Semáforos', materia: 'sistemas-operativos', materiaNombre: 'Sistemas Operativos', instancia: '2° parcial', formato: 'html', meGusta: 3, autor: 'santi', url: 'https://x' }];
  });

  it('busca por materia y palabras, y pide al menos una', async () => {
    expect((await h.buscar_resumenes({})).ok).toBe(false);
    const r = await h.buscar_resumenes({ materia_id: 4, palabras: 'semáforo' });
    expect(r.texto).toContain('resumen 0d3e5a7c-9b1f-4c2d-8e6a-000000000001: «Semáforos», Sistemas Operativos, 2° parcial, HTML, 3 me gusta, de santi');
    expect(r.texto).toContain('Coincide: «semáforo binario»');
    expect((await h.buscar_resumenes({ materia: 'Cocina' })).ok).toBe(false);
  });

  it('lee el texto de uno', async () => {
    const r = await h.leer_resumen({ resumen_id: '0d3e5a7c-9b1f-4c2d-8e6a-000000000001' });
    expect(r.texto).toContain('--- Página 1 ---\nUn semáforo cuenta permisos.');
    expect(r.texto).toContain('puede tener errores');
    expect((await h.leer_resumen({ resumen_id: 'nada' })).ok).toBe(false);
  });
});

describe('horario y carrera', () => {
  it('cada materia con su comisión y sus clases', async () => {
    const r = await h.mi_horario({ cuatrimestre: 2 });
    expect(r.texto).toContain('2.º cuatrimestre');
    expect(r.texto).toContain('Física II (número 9): comisión 3K1. lunes de 18:00 a 19:30, aula 305, Ana Ejemplo.');
    expect(r.texto).toContain('Sistemas Operativos (número 4): no eligió comisión');
  });

  it('la carrera, como la lee Consultron', async () => {
    expect((await h.mi_carrera({})).texto).toContain('Aprobadas: Álgebra');
  });
});

describe('cuestionarios', () => {
  const C = { id: 30, cmid: 300, nombre: 'Parcialito', abre: null, cierra: AHORA - 10, nota: 10, puntos: 2, decimales: 2, decimalesPregunta: 2, metodo: 'mas-alta' };
  const INTENTO = { id: 900, numero: 1, estado: 'terminado', empezo: AHORA - 1000, termino: AHORA - 500, puntos: 1 };

  it('la lista con los intentos y su nota, de a uno', async () => {
    campus.cuestionarios = [C];
    campus.estado = { 30: { intentos: [INTENTO], mejor: { nota: 5, aprobar: 6 } } };
    const r = await h.cuestionarios_de_materia({ materia_id: 9 });
    expect(r.texto).toContain('cuestionario 300: «Parcialito»');
    expect(r.texto).toContain('intento 1 (número 900)');
    expect(r.texto).toContain('nota 5,00 de 10,00');
    expect(r.texto).toContain('aprueba con 6,00');
    expect(cargarEstadoCuestionario).toHaveBeenCalledTimes(1);
  });

  it('la revisión dice qué respondió mal y la respuesta correcta', async () => {
    campus.cuestionario = { materia: A, cuestionario: C, intentos: [INTENTO] };
    const texto = (t) => [{ tipo: 'parrafo', lineas: [[{ tipo: 'texto', texto: t }]] }];
    campus.intento = {
      revision: {
        nota: 5,
        devolucion: [],
        preguntas: [
          { slot: 1, numero: '1', informacion: false, tipo: 'multichoice', texto: texto('¿Qué es LIFO?'), conImagen: false, respuesta: { tipo: 'opciones', opciones: [{ texto: 'Cola', elegida: true, marca: 'mal', devolucion: [] }, { texto: 'Pila', elegida: false, marca: null, devolucion: [] }] }, enElCampus: false, resultado: 'mal', estado: '', puntos: 0, maximo: 1, correcta: 'Pila', devolucion: [], general: [], comentario: [] },
        ],
      },
    };
    const r = await h.revision_de_cuestionario({ materia_id: 9, cuestionario: 300 });
    expect(r.texto).toContain('--- Pregunta 1: Incorrecta (0,00 de 1,00) ---');
    expect(r.texto).toContain('[elegida] Cola (incorrecta)');
    expect(r.texto).toContain('Respuesta correcta: Pila');
    expect(r.texto).toContain('crear_tarjetas');
  });

  it('una revisión cerrada lo dice, y sin intentos terminados también', async () => {
    campus.cuestionario = { materia: A, cuestionario: C, intentos: [INTENTO] };
    campus.intento = { cerrada: 'docente', abre: null };
    expect((await h.revision_de_cuestionario({ materia_id: 9, cuestionario: 300 })).texto).toContain('está cerrada');
    campus.cuestionario = { materia: A, cuestionario: C, intentos: [{ ...INTENTO, estado: 'en-curso' }] };
    expect((await h.revision_de_cuestionario({ materia_id: 9, cuestionario: 300 })).texto).toContain('se sigue en el campus');
  });
});

describe('calculadoras', () => {
  it('lista las de una materia y dice cuáles corren acá', async () => {
    const r = await h.calculadoras({});
    expect(r.texto).toContain('raices: Raíces de una función');
    expect(r.texto).toContain('Corre con usar_calculadora');
    expect(r.texto).toContain('Se abre en el chat con mostrar_calculadora');
  });

  it('corre las de los apuntes con su función, y no inventa las otras', async () => {
    const r = await h.usar_calculadora({ calculadora: 'raices', datos: { metodo: 'biseccion', f: 'x^3 - x - 2', a: '1', b: '2', max: '6' } });
    expect(r.texto).toContain('Método: Bisección');
    expect(r.texto).toContain('Raíz: 1,515625');
    expect((await h.usar_calculadora({ calculadora: 'matriz', datos: { matriz: '1 2; 3 4' } })).texto).toContain('Determinante: −2.');
    expect((await h.usar_calculadora({ calculadora: 'graficadora', datos: {} })).ok).toBe(false);
    expect((await h.usar_calculadora({ calculadora: 'nada', datos: {} })).ok).toBe(false);
    expect((await h.usar_calculadora({ calculadora: 'raices', datos: { metodo: 'biseccion', f: 'x^2 + 1', a: '0', b: '1' } })).ok).toBe(false);
  });
});
