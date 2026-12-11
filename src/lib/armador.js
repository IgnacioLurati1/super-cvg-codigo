// «Organizar comisiones» (Tu horario): from the subjects a student wants to take, the commissions that suit them best,
// one per subject, without two classes at the same time. Pure: it reads the faculty's schedules (facultad.js) and what
// the student chose, and keeps nothing.
//
// What the student says before organizing: the shifts they can go in (one, or two or three combined), the days they
// can't go, a commission they want for a subject no matter what (`fijas`) and the ones they threw out after seeing
// them (`descartadas`, each with why). Each option says how many days it takes and how much waiting there is between
// classes; the best ones first, by what the student cares about the most: everything close together, or fewer days.

import { DIAS_DE_CLASE, letraDe, TURNOS } from './facultad';
import { normalizar } from './datos';

/** Why a commission was thrown out, in the student's words. */
export const MOTIVOS_DESCARTE = [
  { id: 'hora', texto: 'No puedo a esa hora' },
  { id: 'docente', texto: 'No me gusta quien la da' },
  { id: 'otro', texto: 'Otro motivo' },
];
export const ORDENES = [
  { id: 'pegado', texto: 'Lo más pegado posible', detalle: 'Menos horas libres entre clases, y cada día a una hora parecida.' },
  { id: 'dias', texto: 'Menos días en la facu', detalle: 'Todo junto en la menor cantidad de días.' },
];
// Waiting this long or less between two classes is the break between them, not a gap.
export const RECREO = 20;
// Options shown at most, and how far the search goes before it says it stopped.
export const MAXIMO_OPCIONES = 6;
const TOPE_PASOS = 250_000;

const esElectivaCodigo = (codigo) => /^[1-6]E/.test(codigo);
const anioDe = (codigo) => Number(codigo[0]);

/**
 * Every subject the student's careers (`letras`; none: all) give, with its commissions: Map of the subject's name to
 * { materia, electiva, anio, opciones: [{ codigo, turno, clases: [{ c, dia, desde, hasta, docentes }] }] }.
 * An elective is a subject that only elective commissions («3EK01») give.
 */
export function ofertas(datos, letras = []) {
  const filtro = new Set(letras);
  const salida = new Map();
  for (const comision of datos?.comisiones ?? []) {
    if (filtro.size && !filtro.has(letraDe(comision.codigo))) continue;
    const porMateria = new Map();
    for (const [c, dia, desde, hasta, i, docentes] of comision.clases) {
      if (!porMateria.has(i)) porMateria.set(i, []);
      porMateria.get(i).push({ c: c || 0, dia, desde, hasta, docentes: docentes ?? '' });
    }
    for (const [i, clases] of porMateria) {
      const materia = datos.materias[i];
      if (!materia) continue;
      if (!salida.has(materia)) salida.set(materia, { materia, electiva: true, anio: anioDe(comision.codigo), opciones: [] });
      const m = salida.get(materia);
      m.electiva &&= esElectivaCodigo(comision.codigo);
      m.anio = Math.min(m.anio, anioDe(comision.codigo));
      m.opciones.push({ codigo: comision.codigo, turno: comision.turno, clases: clases.sort((a, b) => a.c - b.c || a.dia - b.dia || a.desde - b.desde) });
    }
  }
  return salida;
}

// ---------- Time ----------

// A class with no cuatrimestre (0) is in both.
const cuatrisDe = (k) => (k.c ? [k.c] : [1, 2]);
const choca = (a, b) => a.dia === b.dia && a.desde < b.hasta && b.desde < a.hasta && cuatrisDe(a).some((c) => cuatrisDe(b).includes(c));

/** Whether two lists of classes have any two at the same time, in the same cuatrimestre. */
export const chocan = (unas, otras) => unas.some((a) => otras.some((b) => choca(a, b)));

/** The days and the waiting of a week: { dias (days with classes, both cuatrimestres added), huecos (minutes waiting
 * between two classes of the same day beyond the RECREO), rango (minutes between the earliest and the latest start of
 * a day: 0 when every day starts at the same time), porCuatri: { 1: { dias, huecos, rango }, 2: … } }. */
export function medir(clases) {
  const porCuatri = { 1: { dias: 0, huecos: 0, rango: 0 }, 2: { dias: 0, huecos: 0, rango: 0 } };
  for (const c of [1, 2]) {
    const porDia = new Map();
    for (const k of clases) {
      if (!cuatrisDe(k).includes(c)) continue;
      if (!porDia.has(k.dia)) porDia.set(k.dia, []);
      porDia.get(k.dia).push(k);
    }
    porCuatri[c].dias = porDia.size;
    const inicios = [];
    for (const lista of porDia.values()) {
      lista.sort((a, b) => a.desde - b.desde);
      inicios.push(lista[0].desde);
      let fin = lista[0].hasta;
      for (const k of lista.slice(1)) {
        if (k.desde - fin > RECREO) porCuatri[c].huecos += k.desde - fin;
        fin = Math.max(fin, k.hasta);
      }
    }
    if (inicios.length) porCuatri[c].rango = Math.max(...inicios) - Math.min(...inicios);
  }
  return { dias: porCuatri[1].dias + porCuatri[2].dias, huecos: porCuatri[1].huecos + porCuatri[2].huecos, rango: porCuatri[1].rango + porCuatri[2].rango, porCuatri };
}

// The lower the better. What the student puts first weighs the most; then every day starting at about the same time,
// fewer commissions to move between and fewer shifts, which also means the same classmates and fewer trips.
function puntaje({ dias, huecos, rango }, comisiones, turnos, orden) {
  const resto = rango / 3 + comisiones * 5 + turnos * 10;
  return orden === 'dias' ? dias * 1000 + huecos + resto : huecos + dias * 45 + resto;
}

// The classes of a commission as a key: two commissions with the same days and hours are the same to the week.
const firmaDe = (clases) => clases.map((k) => `${k.c}.${k.dia}.${k.desde}.${k.hasta}`).join(',');

// ---------- What can go ----------

const descartadaEn = (descartadas, materia, codigo) => descartadas.some((d) => d.materia === materia && d.codigo === codigo);

/**
 * The commissions of a subject that the student's conditions leave, and, when none, why: 'descartadas' (all thrown
 * out), 'turno' (none in the shifts chosen), 'dias' (all on a day they can't go).
 */
export function candidatas(oferta, { turnos = TURNOS, diasLibres = [], fija = null, descartadas = [] } = {}) {
  if (!oferta?.opciones.length) return { lista: [], motivo: 'no-esta' };
  if (fija) {
    const una = oferta.opciones.find((o) => o.codigo === fija);
    return una ? { lista: [una], motivo: null } : { lista: [], motivo: 'no-esta' };
  }
  const libres = new Set(diasLibres);
  const sinDescartes = oferta.opciones.filter((o) => !descartadaEn(descartadas, oferta.materia, o.codigo));
  if (!sinDescartes.length) return { lista: [], motivo: 'descartadas' };
  const enTurno = sinDescartes.filter((o) => turnos.includes(o.turno));
  if (!enTurno.length) return { lista: [], motivo: 'turno' };
  const enDias = enTurno.filter((o) => !o.clases.some((k) => libres.has(k.dia)));
  if (!enDias.length) return { lista: [], motivo: 'dias' };
  return { lista: enDias, motivo: null };
}

// ---------- Organizing ----------

/**
 * The best ways to take `materias` (names of subjects of `oferta`, a Map from ofertas()), the best first.
 * `condiciones`: { turnos, diasLibres, fijas: { materia: codigo }, descartadas: [{ materia, codigo }], orden }.
 * Returns {
 *   opciones: [{ eleccion: [{ materia, codigo, turno, clases, iguales: [codigos with the same days and hours] }],
 *     dias, huecos, porCuatri }],
 *   sinLugar: [{ materia, motivo }] (subjects nothing is left for),
 *   chocan: [materias] (when they can't all go together: the ones whose leaving lets the rest go),
 *   recortado: whether the search stopped before looking at everything (the options are good, maybe not the best).
 * }
 */
export function organizar(oferta, materias, condiciones = {}) {
  const { turnos = TURNOS, diasLibres = [], fijas = {}, descartadas = [], orden = 'pegado', maximo = MAXIMO_OPCIONES, tope = TOPE_PASOS } = condiciones;
  const sinLugar = [];
  const grupos = [];
  for (const materia of new Set(materias)) {
    const { lista, motivo } = candidatas(oferta.get(materia), { turnos, diasLibres, fija: fijas[materia] ?? null, descartadas });
    if (!lista.length) {
      sinLugar.push({ materia, motivo });
      continue;
    }
    // Commissions with the same days and hours go as one: the week is the same. The others are shown as «also in».
    const porFirma = new Map();
    for (const o of lista) {
      const f = firmaDe(o.clases);
      if (!porFirma.has(f)) porFirma.set(f, []);
      porFirma.get(f).push(o);
    }
    grupos.push({ materia, variantes: [...porFirma.values()] });
  }
  if (!grupos.length) return { opciones: [], sinLugar, chocan: [], recortado: false };

  const { mejores, recortado } = buscar(grupos, { orden, maximo, tope });
  const opciones = mejores.map(({ elegidas, medida }) => ({
    eleccion: elegidas.map(({ materia, variante }) => ({
      materia,
      codigo: variante[0].codigo,
      turno: variante[0].turno,
      clases: variante[0].clases,
      iguales: variante.slice(1).map((o) => o.codigo),
    })),
    ...medida,
  }));
  return { opciones, sinLugar, chocan: opciones.length ? [] : queChoca(grupos), recortado };
}

// Depth first, the subject with fewest choices first, keeping the `maximo` best. Days only grow as subjects are added:
// a partial week already worse than the last kept one is left (when fewer days come first).
function buscar(grupos, { orden, maximo, tope }) {
  const orden_ = [...grupos].sort((a, b) => a.variantes.length - b.variantes.length);
  const mejores = [];
  const elegidas = [];
  let pasos = 0;
  let recortado = false;
  const peor = () => (mejores.length < maximo ? Infinity : mejores[mejores.length - 1].puntos);
  const paso = (i, ocupadas) => {
    if (recortado) return;
    if (++pasos > tope) {
      recortado = true;
      return;
    }
    if (i === orden_.length) {
      const medida = medir(ocupadas);
      const comisiones = new Set(elegidas.map((e) => e.variante[0].codigo)).size;
      const turnos = new Set(elegidas.map((e) => e.variante[0].turno)).size;
      const puntos = puntaje(medida, comisiones, turnos, orden);
      if (puntos >= peor()) return;
      mejores.push({ elegidas: elegidas.slice(), medida, puntos });
      mejores.sort((a, b) => a.puntos - b.puntos);
      if (mejores.length > maximo) mejores.pop();
      return;
    }
    if (orden === 'dias' && medir(ocupadas).dias * 1000 >= peor()) return;
    const { materia, variantes } = orden_[i];
    for (const variante of variantes) {
      const clases = variante[0].clases;
      if (chocan(clases, ocupadas)) continue;
      elegidas.push({ materia, variante });
      paso(i + 1, ocupadas.concat(clases));
      elegidas.pop();
    }
  };
  paso(0, []);
  // In the order the student listed them.
  const lugar = new Map(grupos.map((g, i) => [g.materia, i]));
  for (const m of mejores) m.elegidas.sort((a, b) => lugar.get(a.materia) - lugar.get(b.materia));
  return { mejores, recortado };
}

// Whether these subjects fit together at all (any one way is enough).
function entran(grupos) {
  return buscar(grupos, { orden: 'pegado', maximo: 1, tope: 50_000 }).mejores.length > 0;
}

/** When they don't all fit: the subjects whose leaving lets the rest go. */
function queChoca(grupos) {
  return grupos.filter((_, i) => entran(grupos.filter((__, j) => j !== i))).map((g) => g.materia);
}

// ---------- Electives that fit ----------

/**
 * Which electives fit in a week (`ocupadas`: its classes, { c, dia, desde, hasta }), each with the commissions that
 * don't clash with it and the student's conditions: [{ materia, anio, entran: [{ codigo, turno, clases }], motivo }],
 * the ones that fit first. `motivo` when none fits: 'choca' or what candidatas() said.
 */
export function electivasQueEntran(oferta, ocupadas, { turnos = TURNOS, diasLibres = [], descartadas = [], sin = [] } = {}) {
  const fuera = new Set(sin);
  const salida = [];
  for (const o of oferta.values()) {
    if (!o.electiva || fuera.has(o.materia)) continue;
    const { lista, motivo } = candidatas(o, { turnos, diasLibres, descartadas });
    const entran = lista.filter((x) => !chocan(x.clases, ocupadas));
    salida.push({ materia: o.materia, anio: o.anio, entran, motivo: entran.length ? null : motivo ?? 'choca' });
  }
  return salida.sort((a, b) => (b.entran.length > 0) - (a.entran.length > 0) || a.anio - b.anio || a.materia.localeCompare(b.materia, 'es'));
}

// ---------- What Sysacad says ----------

// Sysacad cuts names at 40 characters: a cut one matches the subject that starts like it.
const CORTE = 39;
// and its electives end in «(Electiva)», whole or cut, which the schedules don't write.
const sinAclaracion = (texto) => normalizar(texto.replace(/\s*\([^)]*\)?\s*$/, ''));
function mismaMateria(deSysacad, materia) {
  const a = sinAclaracion(deSysacad);
  const b = sinAclaracion(materia);
  return a === b || (deSysacad.length >= CORTE - 1 && a.length > 10 && b.startsWith(a));
}

/**
 * What the student's career (carrera.js, armarCarrera) says of a subject of the schedules: { estado, puede, faltan }.
 * `estado`: as carrera.js ('aprobada', 'regular', 'cursando', 'cursar', 'falta', 'pendiente'), or null when Sysacad
 * doesn't list it or there is no career. `puede`: true / false to start it, null when not known.
 */
export function segunSysacad(carrera, materia) {
  const m = carrera?.materias.find((x) => mismaMateria(x.nombre, materia)) ?? null;
  if (!m) return { estado: null, puede: null, faltan: [] };
  const yaLaTiene = ['aprobada', 'regular', 'cursando'].includes(m.estado);
  const puede = yaLaTiene ? false : m.cursar ? m.cursar.puede : null;
  return { estado: m.estado, puede, faltan: m.cursar?.faltan.map((r) => `${r.accion} ${r.texto}`) ?? [] };
}

// ---------- In words ----------

/** «Lunes, martes y jueves». */
export function diasEnTexto(clases) {
  const dias = [...new Set(clases.map((k) => k.dia))].sort((a, b) => a - b).map((d, i) => (i ? DIAS_DE_CLASE[d - 1].toLocaleLowerCase('es') : DIAS_DE_CLASE[d - 1]));
  return dias.length > 1 ? `${dias.slice(0, -1).join(', ')} y ${dias.at(-1)}` : dias[0] ?? '';
}

/** «2 h 30 min», «45 min», «sin huecos». */
export function huecosEnTexto(minutos) {
  if (!minutos) return 'sin huecos';
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ');
}

/** Why nothing is left for a subject, in words. */
export const SIN_LUGAR = {
  'no-esta': 'No está en los horarios de la facultad.',
  descartadas: 'Descartaste todas sus comisiones.',
  turno: 'No tiene comisiones en los turnos que elegiste.',
  dias: 'Todas sus comisiones caen en un día que no querés ir.',
  choca: 'Choca con el resto.',
};
