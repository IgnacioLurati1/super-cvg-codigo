import { describe, expect, it } from 'vitest';
import HORARIOS from '../data/facultad/horarios.json';
import { chocan, diasEnTexto, electivasQueEntran, huecosEnTexto, medir, ofertas, organizar, segunSysacad } from './armador';

// A small faculty: two commissions in the morning, one in the afternoon, one at night, and an elective one.
const k = (c, dia, desde, hasta, i, docentes = '') => [c, dia, desde, hasta, i, docentes];
const DATOS = {
  materias: ['Física II', 'Sistemas Operativos', 'Inglés II', 'Entornos Gráficos'],
  comisiones: [
    { codigo: '2K01', turno: 'Mañana', clases: [k(1, 1, 480, 570, 0, 'Pérez'), k(1, 3, 480, 570, 1), k(1, 5, 480, 570, 2)] },
    { codigo: '2K02', turno: 'Mañana', clases: [k(1, 1, 480, 570, 1), k(1, 2, 480, 570, 0, 'Gómez'), k(1, 2, 585, 675, 2)] },
    { codigo: '2K03', turno: 'Tarde', clases: [k(1, 1, 840, 930, 0), k(1, 1, 945, 1035, 1), k(1, 1, 1050, 1140, 2)] },
    { codigo: '2K04', turno: 'Noche', clases: [k(1, 4, 1155, 1245, 0), k(1, 4, 1260, 1350, 1), k(1, 2, 1155, 1245, 2)] },
    { codigo: '2EK01', turno: 'Tarde', clases: [k(1, 3, 840, 930, 3)] },
    { codigo: '2EK02', turno: 'Noche', clases: [k(1, 1, 1155, 1245, 3)] },
  ],
};
const OFERTA = ofertas(DATOS, ['K']);
const TODAS = ['Física II', 'Sistemas Operativos', 'Inglés II'];
const codigos = (opcion) => Object.fromEntries(opcion.eleccion.map((e) => [e.materia, e.codigo]));

describe('ofertas', () => {
  it('gathers each subject with its commissions, electives apart', () => {
    expect(OFERTA.get('Física II').opciones.map((o) => o.codigo)).toEqual(['2K01', '2K02', '2K03', '2K04']);
    expect(OFERTA.get('Física II').electiva).toBe(false);
    expect(OFERTA.get('Entornos Gráficos').electiva).toBe(true);
    expect(OFERTA.get('Física II').opciones[0].clases[0]).toEqual({ c: 1, dia: 1, desde: 480, hasta: 570, docentes: 'Pérez' });
  });

  it('keeps only the careers of the student', () => {
    expect(ofertas(DATOS, ['O']).size).toBe(0);
    expect(ofertas(DATOS).size).toBe(4);
  });
});

describe('organizar', () => {
  it('puts the whole subject list in one day when it can, close together first', () => {
    const { opciones, sinLugar } = organizar(OFERTA, TODAS);
    expect(sinLugar).toEqual([]);
    expect(codigos(opciones[0])).toEqual({ 'Física II': '2K03', 'Sistemas Operativos': '2K03', 'Inglés II': '2K03' });
    expect(opciones[0].dias).toBe(1);
    expect(opciones[0].huecos).toBe(0);
    for (const o of opciones) expect(chocan(o.eleccion[0].clases, o.eleccion[1].clases)).toBe(false);
  });

  it('never puts two classes at the same time', () => {
    const { opciones } = organizar(OFERTA, TODAS, { turnos: ['Mañana'] });
    expect(opciones.length).toBeGreaterThan(0);
    for (const o of opciones) {
      const clases = o.eleccion.flatMap((e) => e.clases);
      for (const [i, a] of clases.entries()) for (const b of clases.slice(i + 1)) expect(chocan([a], [b])).toBe(false);
    }
  });

  it('only in the shifts chosen, and says which subject has none there', () => {
    const { opciones } = organizar(OFERTA, TODAS, { turnos: ['Mañana', 'Noche'] });
    for (const o of opciones) for (const e of o.eleccion) expect(['Mañana', 'Noche']).toContain(e.turno);
    const electiva = organizar(OFERTA, ['Entornos Gráficos'], { turnos: ['Mañana'] });
    expect(electiva.sinLugar).toEqual([{ materia: 'Entornos Gráficos', motivo: 'turno' }]);
  });

  it('leaves out the days the student can not go', () => {
    const { opciones } = organizar(OFERTA, TODAS, { diasLibres: [1] });
    expect(opciones.length).toBeGreaterThan(0);
    for (const o of opciones) for (const e of o.eleccion) expect(e.clases.some((x) => x.dia === 1)).toBe(false);
  });

  it('organizes again without a commission thrown out, and says when all of one are', () => {
    const descartadas = [{ materia: 'Física II', codigo: '2K03' }];
    const { opciones } = organizar(OFERTA, TODAS, { descartadas });
    for (const o of opciones) expect(codigos(o)['Física II']).not.toBe('2K03');
    const todas = ['2K01', '2K02', '2K03', '2K04'].map((codigo) => ({ materia: 'Física II', codigo }));
    expect(organizar(OFERTA, TODAS, { descartadas: todas }).sinLugar).toEqual([{ materia: 'Física II', motivo: 'descartadas' }]);
  });

  it('keeps a commission fixed for a subject', () => {
    const { opciones } = organizar(OFERTA, TODAS, { fijas: { 'Inglés II': '2K04' } });
    for (const o of opciones) expect(codigos(o)['Inglés II']).toBe('2K04');
  });

  it('with «fewer days» first, it never shows one with more days before one with fewer', () => {
    const { opciones } = organizar(OFERTA, TODAS, { orden: 'dias', turnos: ['Mañana', 'Noche'] });
    const dias = opciones.map((o) => o.dias);
    expect(dias).toEqual([...dias].sort((a, b) => a - b));
  });

  it('when they can not all go, says which ones to leave out', () => {
    const choque = {
      materias: ['A', 'B', 'C'],
      comisiones: [{ codigo: '1K01', turno: 'Mañana', clases: [k(1, 1, 480, 570, 0), k(1, 1, 480, 570, 1), k(1, 2, 480, 570, 2)] }],
    };
    const r = organizar(ofertas(choque), ['A', 'B', 'C']);
    expect(r.opciones).toEqual([]);
    expect(r.chocan).toEqual(['A', 'B']);
  });

  it('commissions with the same days and hours go as one, the others named as «also in»', () => {
    const iguales = {
      materias: ['A'],
      comisiones: [
        { codigo: '1K01', turno: 'Mañana', clases: [k(1, 1, 480, 570, 0, 'Uno')] },
        { codigo: '1K02', turno: 'Mañana', clases: [k(1, 1, 480, 570, 0, 'Otro')] },
      ],
    };
    const { opciones } = organizar(ofertas(iguales), ['A']);
    expect(opciones).toHaveLength(1);
    expect(opciones[0].eleccion[0]).toMatchObject({ codigo: '1K01', iguales: ['1K02'] });
  });

  it('organizes a real second year of Sistemas quickly, without clashes', () => {
    const real = ofertas(HORARIOS, ['K']);
    const materias = ['Análisis de Sistemas de Información', 'Análisis Matemático II', 'Física II', 'Inglés II', 'Sistemas Operativos', 'Paradigmas de Programación', 'Sintaxis y Semántica de los Lenguajes'];
    const antes = performance.now();
    const r = organizar(real, materias, { diasLibres: [5] });
    expect(performance.now() - antes).toBeLessThan(3000);
    expect(r.opciones.length).toBeGreaterThan(0);
    for (const o of r.opciones) {
      const clases = o.eleccion.flatMap((e) => e.clases);
      for (const [i, a] of clases.entries()) for (const b of clases.slice(i + 1)) expect(chocan([a], [b])).toBe(false);
      expect(clases.some((x) => x.dia === 5)).toBe(false);
    }
  });
});

describe('medir', () => {
  it('counts days and the waiting beyond the break, a class of no cuatrimestre in both', () => {
    const m = medir([{ c: 1, dia: 1, desde: 480, hasta: 570 }, { c: 1, dia: 1, desde: 585, hasta: 675 }, { c: 1, dia: 1, desde: 800, hasta: 900 }, { c: 0, dia: 2, desde: 480, hasta: 570 }]);
    expect(m.porCuatri[1]).toEqual({ dias: 2, huecos: 125, rango: 0 });
    expect(m.porCuatri[2]).toEqual({ dias: 1, huecos: 0, rango: 0 });
    expect(m).toMatchObject({ dias: 3, huecos: 125 });
  });

  it('the time before the first class of a day is not a gap; days starting at different times add to the range', () => {
    const m = medir([{ c: 1, dia: 1, desde: 1155, hasta: 1245 }, { c: 1, dia: 2, desde: 480, hasta: 570 }]);
    expect(m.porCuatri[1]).toEqual({ dias: 2, huecos: 0, rango: 675 });
  });

  it('a class of the first cuatrimestre does not clash with one of the second', () => {
    expect(chocan([{ c: 1, dia: 1, desde: 480, hasta: 570 }], [{ c: 2, dia: 1, desde: 480, hasta: 570 }])).toBe(false);
    expect(chocan([{ c: 0, dia: 1, desde: 480, hasta: 570 }], [{ c: 2, dia: 1, desde: 500, hasta: 600 }])).toBe(true);
  });
});

describe('electivasQueEntran', () => {
  it('lists the electives with the commissions that fit the week, the ones that fit first', () => {
    const semana = [{ c: 1, dia: 1, desde: 1155, hasta: 1245 }];
    const r = electivasQueEntran(OFERTA, semana);
    expect(r).toEqual([{ materia: 'Entornos Gráficos', anio: 2, entran: [expect.objectContaining({ codigo: '2EK01' })], motivo: null }]);
    const lleno = electivasQueEntran(OFERTA, [...semana, { c: 1, dia: 3, desde: 840, hasta: 930 }]);
    expect(lleno[0]).toMatchObject({ entran: [], motivo: 'choca' });
    expect(electivasQueEntran(OFERTA, [], { turnos: ['Mañana'] })[0].motivo).toBe('turno');
  });
});

describe('segunSysacad', () => {
  const carrera = {
    materias: [
      { nombre: 'Física II', estado: 'cursar', cursar: { puede: true, faltan: [] } },
      { nombre: 'Sistemas Operativos', estado: 'falta', cursar: { puede: false, faltan: [{ accion: 'Regularizar', texto: 'Arquitectura de Computadoras' }] } },
      { nombre: 'Inglés II', estado: 'aprobada', cursar: null },
      { nombre: 'Sistemas de Información Geográfica (Elec', estado: 'cursar', cursar: { puede: true, faltan: [] } },
      { nombre: 'Metodologías Ágiles en el Desarrollo de S', estado: 'falta', cursar: { puede: false, faltan: [] } },
      { nombre: 'Entornos Gráficos (Electiva)', estado: 'cursar', cursar: { puede: true, faltan: [] } },
    ],
  };

  it('says whether the student can start it, by the name, also cut at 40 letters', () => {
    expect(segunSysacad(carrera, 'Física II')).toEqual({ estado: 'cursar', puede: true, faltan: [] });
    expect(segunSysacad(carrera, 'Sistemas Operativos')).toEqual({ estado: 'falta', puede: false, faltan: ['Regularizar Arquitectura de Computadoras'] });
    expect(segunSysacad(carrera, 'Inglés II').puede).toBe(false);
    expect(segunSysacad(carrera, 'Sistemas de Información Geográfica').puede).toBe(true);
    expect(segunSysacad(carrera, 'Metodologías Ágiles en el Desarrollo de Software').puede).toBe(false);
    expect(segunSysacad(carrera, 'Entornos Gráficos').puede).toBe(true);
    expect(segunSysacad(carrera, 'Química')).toEqual({ estado: null, puede: null, faltan: [] });
    expect(segunSysacad(null, 'Física II').puede).toBe(null);
  });
});

describe('in words', () => {
  it('days and gaps', () => {
    expect(diasEnTexto([{ dia: 3 }, { dia: 1 }, { dia: 1 }, { dia: 4 }])).toBe('Lunes, miércoles y jueves');
    expect(diasEnTexto([{ dia: 2 }])).toBe('Martes');
    expect(huecosEnTexto(0)).toBe('sin huecos');
    expect(huecosEnTexto(150)).toBe('2 h 30 min');
    expect(huecosEnTexto(45)).toBe('45 min');
  });
});
