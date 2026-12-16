// What an AI does on the student's screen (supercvg-mcp/lista.js, the «pantalla» part): takes them to a screen, opens a
// PDF in the site's own viewer, highlights in their PDFs, arranges a course and changes how the site looks. The same
// functions the screens use. What changes is the student's and comes back with «Deshacer» (`deshacer.pantalla`):
// the highlights carry `ia`; marks and settings are lists and values, so «Deshacer» keeps what was there before.
import { alumnoListo, cargarContenido, cargarMaterias } from '../campus.js';
import { traerArchivo } from '../archivos.js';
import { itemDeFuente } from '../fuenteDeTarjeta.js';
import { hallarTrozo } from '../hallarTrozo.js';
import { COLORES, enTexto, esDoc, hallarEn, idNuevo, plegar, textoDePagina } from '../lectura.js';
import { ajustesActuales, cambiarAjustes, cambioDeEstilo, cuestaLeerSobre, OPCIONES, ORIGINALES } from '../ajustes.js';
import { cambiarMateria, conMarcas, estaOculto, materiaDe, mioActual, nombreDeSeccion, personalizar } from '../mio.js';
import { enOrdenGuardado } from '../ordenSecciones.js';
import { agregadaDe, esAgregada, ordenarCategorias, propiaDe, seccionesTuyas } from '../propias.js';
import { itemDeBloque } from '../propiasVista.js';
import { borrarResaltado, lecturaDe, resaltar } from '../resaltados.js';
import { juntarCajas } from '../../components/lector/geometria.js';
import { muestrasDeApariencia } from './aspecto.js';

const lista = (items) => items.map((x) => `- ${x}`).join('\n');
const corto = (t, n) => (t.length > n ? `${t.slice(0, n)}…` : t);

async function materiaDelCampus(id) {
  if (!Number.isSafeInteger(id) || id <= 0) return { error: { ok: false, texto: 'Falta el número de la materia (mis_materias).' } };
  await alumnoListo();
  const { enCurso, otras } = await cargarMaterias();
  const materia = [...enCurso, ...otras].find((m) => m.id === id);
  return materia ? { materia } : { error: { ok: false, texto: `El alumno no tiene una materia con el número ${id}. Usá mis_materias.` } };
}

// ---------- Screens ----------

// Each screen an AI can take the student to, by the name it uses, and its address. Only addresses of this site.
const PANTALLAS = {
  hoy: '/',
  materias: '/materias',
  calendario: '/calendario',
  horario: '/horario',
  organizar_comisiones: '/horario/organizar',
  buscar: '/buscar',
  resumenes: '/resumenes',
  sysacad: '/sysacad',
  carrera: '/carrera',
  mensajes: '/mensajes',
  foros: '/mensajes/foros',
  configuracion: '/configuracion',
  laboratorio: '/laboratorio',
  calculadoras: '/calculadoras',
  repaso: '/repaso',
  consultron: '/consultron',
  en_vivo: '/en-vivo',
  disenos: '/disenos',
  escaner: '/escaner',
  inscripcion: '/inscripcion',
  novedades: '/novedades',
  preguntas: '/preguntas',
};
export const NOMBRES_DE_PANTALLAS = [...Object.keys(PANTALLAS), 'materia', 'calculadora'];

async function irA({ pantalla, materia, calculadora }) {
  if (PANTALLAS[pantalla] !== undefined) return { texto: `Llevé al alumno a ${pantalla}. Si tenía algo sin guardar, Super CVG le pregunta antes de salir.`, ir: PANTALLAS[pantalla] };
  if (pantalla === 'materia') {
    if (typeof materia === 'string') {
      const propia = propiaDe(mioActual(), materia);
      if (!propia || (propia.de !== null && propia.de !== undefined)) return { ok: false, texto: `No hay una materia propia con el id ${corto(materia, 30)}. Usá mis_materias.` };
      return { texto: `Llevé al alumno a su materia «${propia.nombre}».`, ir: `/propias/${propia.id}` };
    }
    const { materia: m, error } = await materiaDelCampus(materia);
    if (error) return error;
    return { texto: `Llevé al alumno a ${m.nombre}.`, ir: `/materias/${m.id}` };
  }
  if (pantalla === 'calculadora') {
    const { CALCULADORAS, calculadoraDe } = await import('../calculadoras/lista.js');
    const c = typeof calculadora === 'string' ? calculadoraDe(calculadora) : null;
    if (!c) return { ok: false, texto: `No hay una calculadora «${corto(String(calculadora ?? ''), 40)}». Son: ${CALCULADORAS.map((x) => `${x.slug} (${x.nombre})`).join(', ')}.` };
    return { texto: `Llevé al alumno a la calculadora ${c.nombre}.`, ir: `/calculadoras/${c.slug}` };
  }
  return { ok: false, texto: `No conozco la pantalla «${corto(String(pantalla ?? ''), 40)}». Son: ${NOMBRES_DE_PANTALLAS.join(', ')}.` };
}

// ---------- Files ----------

// The preview of the site (Previa.jsx), handed over by ConexionIA while it's on: it opens a file over any screen.
let abridor = null;
/** ConexionIA gives the way to open the preview, and null when it goes. */
export function ponerAbridor(abrir) {
  abridor = abrir;
}

const esPdf = (item) => item?.mime === 'application/pdf' || /\.pdf$/i.test(item?.archivo ?? '');
const NO_ESTA = 'Ese archivo no está entre los del alumno. Usá contenido_de_materia para ver el «archivo» de cada PDF.';

// The item of a file of the student's (a campus one, one of their own or a summary), as the site finds the source of a
// card of Repaso, or the answer that says it isn't there.
async function archivoDelAlumno(archivo, pagina = 1) {
  if (!esDoc(archivo)) return { error: { ok: false, texto: NO_ESTA } };
  await alumnoListo();
  const item = await itemDeFuente({ doc: archivo, pagina });
  if (!item) return { error: { ok: false, texto: NO_ESTA } };
  return { item };
}

async function abrirPdf({ archivo, pagina, texto }) {
  const pag = Number.isSafeInteger(pagina) && pagina >= 1 ? pagina : 1;
  const { item, error } = await archivoDelAlumno(archivo, pag);
  if (error) return error;
  if (item.resumen) return { ok: false, texto: 'Ese resumen es una página, no un PDF. Se abre desde Resúmenes.' };
  if (!abridor) return { ok: false, texto: 'Super CVG no puede abrir archivos ahora. Pedile al alumno que recargue la página.' };
  const fragmento = typeof texto === 'string' && texto.trim() ? texto.trim().slice(0, 2000) : null;
  abridor({ ...item, abrirEn: esPdf(item) ? { pagina: pag, ...(fragmento ? { fragmento, porIA: true } : {}) } : undefined });
  return { texto: `Abrí «${item.nombre}»${esPdf(item) ? ` en la página ${pag}` : ''} en la pantalla del alumno.${fragmento ? ' Si el texto está en esa página, queda marcado.' : ''}` };
}

// ---------- Highlights ----------

const multiplicar = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
const entre01 = (n) => Math.min(1, Math.max(0, n));

// The text layer of the reader lays each piece out in the browser with the font pdf.js names for it, scaled to the
// piece's width: measured the same way here, a part of a piece lands where a selection of the student's would. Without a
// canvas (the tests), by its share of the letters and the ascent the PDF gives.
function medidorDelNavegador() {
  const ctx = typeof OffscreenCanvas === 'undefined' ? null : new OffscreenCanvas(1, 1).getContext('2d');
  if (!ctx) return null;
  const con = (familia) => {
    ctx.font = `30px ${familia}`;
  };
  return {
    subida(familia) {
      con(familia);
      const m = ctx.measureText('');
      return m.fontBoundingBoxAscent ? m.fontBoundingBoxAscent / (m.fontBoundingBoxAscent + Math.abs(m.fontBoundingBoxDescent)) : null;
    },
    parte(texto, letras, familia) {
      con(familia);
      const total = ctx.measureText(texto).width;
      return total ? ctx.measureText(texto.slice(0, letras)).width / total : null;
    },
  };
}

/** Boxes from 0 to 1 of a page for a place of its text ([desde, hasta) of textoDePagina), from what pdf.js gives without
 * drawing it: the pieces of `getTextContent()` and the page's viewport at scale 1. The same boxes the reader measures
 * on its text layer (pdf.js TextLayer: the piece's font height, from its ascent down). */
export function cajasDeTexto({ items = [], styles = {} }, vista, desde, hasta, medir = medidorDelNavegador()) {
  const cajas = [];
  let lugar = 0;
  for (const item of items) {
    if (typeof item?.str !== 'string') continue;
    const inicio = lugar;
    const fin = inicio + item.str.length;
    lugar = fin + (item.hasEOL ? 1 : 0);
    if (fin <= desde || inicio >= hasta || !item.str.length || !Array.isArray(item.transform)) continue;
    const tx = multiplicar(vista.transform, item.transform);
    const alto = Math.hypot(tx[2], tx[3]);
    const estilo = styles[item.fontName];
    const largo = (estilo?.vertical ? item.height : item.width) * vista.scale;
    if (!alto || !largo) continue;
    const familia = estilo?.fontFamily || 'sans-serif';
    const subida = medir?.subida(familia) ?? (estilo?.ascent ? estilo.ascent : estilo?.descent ? 1 + estilo.descent : 0.8);
    const angulo = Math.atan2(tx[1], tx[0]) + (estilo?.vertical ? Math.PI / 2 : 0);
    const [cos, sen] = [Math.cos(angulo), Math.sin(angulo)];
    const parte = (letras) => (letras <= 0 ? 0 : letras >= item.str.length ? 1 : medir?.parte(item.str, letras, familia) ?? letras / item.str.length);
    const a = parte(Math.max(desde, inicio) - inicio) * largo;
    const b = parte(Math.min(hasta, fin) - inicio) * largo;
    // Along the line (cos, sen) and up from it (sen, -cos), from where the piece starts on its baseline.
    const esquinas = [a, b].flatMap((s) => [subida * alto, -(1 - subida) * alto].map((t) => [tx[4] + s * cos + t * sen, tx[5] + s * sen - t * cos]));
    const xs = esquinas.map(([x]) => x / vista.width);
    const ys = esquinas.map(([, y]) => y / vista.height);
    const [x0, x1, y0, y1] = [entre01(Math.min(...xs)), entre01(Math.max(...xs)), entre01(Math.min(...ys)), entre01(Math.max(...ys))];
    if (x1 > x0 && y1 > y0) cajas.push([x0, y0, x1 - x0, y1 - y0]);
  }
  return juntarCajas(cajas);
}

/** Where `buscado` is in the text of a page: as Consultron's pieces are found (hallarTrozo), and a few words that it
 * finds too short, folded. { desde, hasta } or null. */
export function lugarEnPagina(texto, buscado) {
  const trozo = hallarTrozo(texto, buscado);
  if (trozo) return trozo;
  const { plano, origen } = plegar(texto);
  const [primero] = hallarEn(plano, plegar(String(buscado ?? '')).plano.trim(), { tope: 1 });
  if (!primero) return null;
  const [desde, hasta] = enTexto(origen, primero);
  return { desde, hasta };
}

const MAX_RESALTADOS = 20;

async function resaltarEnPdf({ archivo, resaltados }) {
  if (!Array.isArray(resaltados) || !resaltados.length) return { ok: false, texto: 'Mandá al menos uno en `resaltados`.' };
  const { item, error } = await archivoDelAlumno(archivo);
  if (error) return error;
  if (item.resumen || !esPdf(item)) return { ok: false, texto: `«${item.nombre}» no es un PDF. Solo resalto en PDF.` };
  if (item.peso > 20 * 1024 * 1024) return { ok: false, texto: `«${item.nombre}» es muy grande para resaltar desde acá.` };
  const { cargarPdf } = await import('../leerTexto.js');
  const { opcionesPdf } = await import('../opcionesPdf.js');
  const pdfjs = await cargarPdf();
  const tarea = pdfjs.getDocument(opcionesPdf(pdfjs, new Uint8Array(await (await traerArchivo(item)).arrayBuffer())));
  const hechos = [];
  const fallaron = [];
  try {
    const pdf = await tarea.promise;
    const paginas = new Map();
    const paginaDe = async (n) => {
      if (!paginas.has(n)) {
        const hoja = await pdf.getPage(n);
        const contenido = await hoja.getTextContent();
        paginas.set(n, { contenido, vista: hoja.getViewport({ scale: 1 }), texto: textoDePagina(contenido.items).texto });
      }
      return paginas.get(n);
    };
    for (const r of resaltados.slice(0, MAX_RESALTADOS)) {
      const buscado = typeof r?.texto === 'string' ? r.texto.trim() : '';
      const n = r?.pagina;
      const cual = corto(buscado, 50) || '(sin texto)';
      if (!Number.isSafeInteger(n) || n < 1 || n > pdf.numPages || !buscado) {
        fallaron.push(`«${cual}» (página ${Number.isSafeInteger(n) ? n : '?'}: el PDF tiene ${pdf.numPages})`);
        continue;
      }
      const pagina = await paginaDe(n);
      const lugar = lugarEnPagina(pagina.texto, buscado);
      const cajas = lugar ? cajasDeTexto(pagina.contenido, pagina.vista, lugar.desde, lugar.hasta) : [];
      if (!cajas.length) {
        fallaron.push(`«${cual}» (no está en la página ${n}${pagina.texto.trim() ? '' : ', que no tiene texto: puede ser una imagen'})`);
        continue;
      }
      const ahora = Date.now();
      const resaltado = { id: idNuevo(ahora), pagina: n, cajas, ...lugar, color: COLORES.includes(r.color) ? r.color : COLORES[0], nota: typeof r.nota === 'string' ? r.nota : '', creado: ahora, cambiado: ahora, ia: true };
      if (resaltar(archivo, resaltado)) hechos.push(resaltado);
      else fallaron.push(`«${cual}» (no entra: el alumno tiene demasiados resaltados o el navegador no deja guardar)`);
    }
  } finally {
    tarea.destroy()?.catch?.(() => {});
  }
  const partes = [];
  if (hechos.length) partes.push(`Resalté ${hechos.length} en «${item.nombre}»:\n${lista(hechos.map((h) => `número ${h.id}, página ${h.pagina}`))}\nEl alumno los ve al abrir el PDF (abrir_pdf).`);
  if (fallaron.length) partes.push(`No pude resaltar: ${fallaron.join('; ')}. Copiá el texto tal cual está en esa página (leer_archivo).`);
  return { ok: hechos.length > 0, texto: partes.join('\n\n'), ...(hechos.length ? { deshacer: { pantalla: { resaltados: hechos.map((h) => ({ doc: archivo, id: h.id })) } } } : {}) };
}

// Takes away the AI's highlights among these; how many.
function quitarDeIA(pares) {
  let cuantos = 0;
  for (const { doc, id } of pares) {
    const r = lecturaDe(mioActual(), doc).resaltados.find((x) => x.id === id);
    if (r?.ia && borrarResaltado(doc, id)) cuantos += 1;
  }
  return cuantos;
}

async function quitarResaltados({ archivo, ids }) {
  if (!esDoc(archivo) || !Array.isArray(ids) || !ids.length) return { ok: false, texto: 'Mandá el `archivo` y los números en `ids`.' };
  const pedidos = [...new Set(ids.filter(Number.isSafeInteger))];
  const quitados = quitarDeIA(pedidos.map((id) => ({ doc: archivo, id })));
  const otros = pedidos.length - quitados;
  return { ok: quitados > 0, texto: [quitados ? `Quité ${quitados} resaltados.` : 'No quité ninguno.', otros ? `${otros} no eran de una IA o ya no estaban: esos no se tocan.` : ''].filter(Boolean).join(' ') };
}

// ---------- Arranging a course ----------

// A section as the AI writes it: a campus number (0 is the first one) or «p» and the number of one of the student's own.
const seccionDe = (s) => (typeof s === 'string' && /^\d{1,12}$/.test(s) ? Number(s) : s);

// The course as its screen shows it (Materia.jsx): its items with the student's names and marks, and every section in
// the student's order, also the hidden ones. Classroom's stay out: they live in their own card.
async function armado(id) {
  const { materia, error } = await materiaDelCampus(id);
  if (error) return { error };
  const mio = mioActual();
  const tuyas = seccionesTuyas(agregadaDe(mio, id)).map((c) => ({ materiaId: id, id: `p${c.id}`, nombre: c.nombre }));
  const items = personalizar(await cargarContenido(materia), mio, tuyas);
  const m = materiaDe(mio, id);
  const nombres = new Map(tuyas.map((s) => [s.id, s.nombre]));
  for (const i of items) if (!nombres.has(i.seccionId)) nombres.set(i.seccionId, nombreDeSeccion(m, i.seccionId) ?? (i.seccion || 'General'));
  const deCampus = [...new Set(items.map((i) => i.seccionId))].filter((s) => !(typeof s === 'string' && s.startsWith('p')));
  const secciones = enOrdenGuardado([...deCampus, ...tuyas.map((s) => s.id)], m.ordenSecciones);
  return { materia, items, secciones, nombres, m, mio };
}

const esPropiaId = (id) => typeof id === 'string' && /^p[0-9a-z]{6,20}$/.test(id);

// A course of the student's own as its page shows it: its sections and what the student put in each. Its Classroom
// topics and the campus things in it stay out: those are arranged on its page, or in their campus course.
function armadoPropio(id) {
  const mio = mioActual();
  const propia = propiaDe(mio, id);
  if (!propia || esAgregada(propia)) return { error: { ok: false, texto: `El alumno no tiene una materia propia con el id ${corto(id, 30)}. Usá mis_materias.` } };
  const m = materiaDe(mio, id);
  const items = propia.categorias.flatMap((c) =>
    c.bloques.filter((b) => b.tipo !== 'campus').map((b) => {
      const item = itemDeBloque(b, { propia, categoria: c, leer: () => null });
      return item ? conMarcas({ ...item, clave: `p${b.id}`, materiaId: id, seccionId: `p${c.id}` }, m) : null;
    }).filter(Boolean));
  const delCampus = propia.categorias.reduce((n, c) => n + c.bloques.filter((b) => b.tipo === 'campus').length, 0);
  const notas = [
    'Sus secciones son del alumno: se pliegan y se ordenan, no se ocultan.',
    delCampus ? `${delCampus} cosas del campus de esta materia se marcan en su materia del campus.` : '',
    propia.classroom ? 'Lo de Classroom se ordena en su pantalla.' : '',
  ].filter(Boolean);
  return { materia: { id, nombre: propia.nombre }, items, secciones: propia.categorias.map((c) => `p${c.id}`), nombres: new Map(propia.categorias.map((c) => [`p${c.id}`, c.nombre])), m, mio, propia, notas };
}

const armar = (id) => (esPropiaId(id) ? armadoPropio(id) : armado(id));

// The course for the screen inside the AI (supercvg-mcp/vistas): its sections in order, each thing with its marks.
function datosDeOrganizacion({ materia, items, secciones, nombres, m, propia }) {
  let quedan = 400;
  return {
    materia: { id: materia.id, nombre: String(materia.nombre).slice(0, 120) },
    propia: Boolean(propia),
    secciones: secciones.slice(0, 80).map((s) => {
      const suyos = items.filter((i) => i.seccionId === s).slice(0, Math.max(0, Math.min(150, quedan)));
      quedan -= suyos.length;
      return {
        id: String(s),
        nombre: corto(String(nombres.get(s) ?? ''), 120),
        oculta: m.secciones.includes(s),
        plegada: m.plegadas.includes(s),
        items: suyos.map((i) => ({ clave: i.clave, nombre: corto(String(i.nombre), 120), tipo: i.clase || i.tipo, parcial: Boolean(i.parcial), visto: Boolean(i.visto), oculto: m.ocultos.includes(i.clave) })),
      };
    }),
  };
}

async function organizacionDeMateria({ materia_id: id }) {
  const armadoDe = await armar(id);
  const { materia, items, secciones, nombres, m, mio, notas = [], error } = armadoDe;
  if (error) return error;
  const bloques = secciones.map((s) => {
    const marcas = [m.secciones.includes(s) ? 'oculta' : '', m.plegadas.includes(s) ? 'plegada' : ''].filter(Boolean);
    const suyos = items.filter((i) => i.seccionId === s);
    const lineas = suyos.slice(0, 200).map((i) => {
      const estado = [i.parcial ? 'para el parcial' : '', i.visto ? 'visto' : '', m.ocultos.includes(i.clave) ? 'oculto' : ''].filter(Boolean);
      return `${i.clave}: ${corto(i.nombre, 120)} (${i.clase || i.tipo})${estado.length ? ` [${estado.join(', ')}]` : ''}`;
    });
    return `## Sección ${s}: ${nombres.get(s)}${marcas.length ? ` [${marcas.join(', ')}]` : ''}\n${lineas.length ? lista(lineas) : '(vacía)'}`;
  });
  const ocultosAca = items.filter((i) => estaOculto(mio, i)).length;
  const cabeza = ['Secciones en su orden, con su número; cada cosa con su clave.', ocultosAca ? `${ocultosAca} cosas ocultas.` : '', ...notas].filter(Boolean).join(' ');
  return { texto: `# ${materia.nombre}, como la ordenó el alumno\n${cabeza}\n\n${bloques.join('\n\n')}`, datos: datosDeOrganizacion(armadoDe) };
}

// Each mark of an item, by the name the AI uses, and its list in mio.js.
const DE_ITEM = { parcial: 'parcial', oculto: 'ocultos', visto: 'vistos' };
const DE_SECCION = { oculta: 'secciones', plegada: 'plegadas' };
const LISTAS = [...Object.values(DE_ITEM), ...Object.values(DE_SECCION)];

async function organizarMateria({ materia_id: id, items = [], secciones = [], orden_secciones: orden }) {
  const { materia, items: todos, secciones: ids, m, propia, error } = await armar(id);
  if (error) return error;
  const claves = new Set(todos.map((i) => i.clave));
  const deSecciones = new Set(ids);
  const poner = Object.fromEntries(LISTAS.map((l) => [l, new Set()]));
  const sacar = Object.fromEntries(LISTAS.map((l) => [l, new Set()]));
  const desconocidas = [];
  const marcar = (que, valor, si) => {
    if (si === true && !m[que].includes(valor)) poner[que].add(valor);
    if (si === false && m[que].includes(valor)) sacar[que].add(valor);
  };
  for (const c of (Array.isArray(items) ? items : []).slice(0, 300)) {
    const clave = typeof c?.clave === 'string' ? c.clave : String(c?.clave ?? '');
    if (!claves.has(clave)) {
      desconocidas.push(corto(clave, 30));
      continue;
    }
    for (const [campo, que] of Object.entries(DE_ITEM)) marcar(que, clave, c[campo]);
  }
  for (const s of (Array.isArray(secciones) ? secciones : []).slice(0, 200)) {
    const sid = seccionDe(s?.id);
    if (!deSecciones.has(sid)) {
      desconocidas.push(`sección ${corto(String(s?.id ?? ''), 30)}`);
      continue;
    }
    // The sections of a course of one's own are the student's: they fold, they don't hide (Propia.jsx).
    if (propia && typeof s.oculta === 'boolean') desconocidas.push(`ocultar la sección ${sid} (en una materia propia no se ocultan)`);
    for (const [campo, que] of Object.entries(DE_SECCION)) if (!(propia && que === 'secciones')) marcar(que, sid, s[campo]);
  }
  let nuevoOrden = null;
  if (Array.isArray(orden) && orden.length) {
    const pedido = [...new Set(orden.map(seccionDe))].filter((s) => deSecciones.has(s));
    // The ones the AI didn't name keep their order, after the ones it did.
    nuevoOrden = [...pedido, ...ids.filter((s) => !pedido.includes(s))];
    if (nuevoOrden.every((s, i) => s === ids[i])) nuevoOrden = null;
  }
  const cuantos = LISTAS.reduce((n, l) => n + poner[l].size + sacar[l].size, 0);
  if (!cuantos && !nuevoOrden) {
    return { ok: false, texto: ['Ya estaba así.', desconocidas.length ? `No conozco: ${desconocidas.join(', ')}. Usá organizacion_de_materia.` : ''].filter(Boolean).join(' ') };
  }
  const ordenAntes = propia ? ids : m.ordenSecciones;
  const enMarcas = cuantos || (nuevoOrden && !propia);
  const guardado = (!enMarcas || cambiarMateria(id, (x) => ({
    ...x,
    ...Object.fromEntries(LISTAS.map((l) => [l, [...x[l].filter((v) => !sacar[l].has(v)), ...poner[l]]])),
    ...(nuevoOrden && !propia ? { ordenSecciones: nuevoOrden } : {}),
  }))) && (!nuevoOrden || !propia || ordenarCategorias(id, nuevoOrden.map((s) => s.slice(1))));
  if (!guardado) return { ok: false, texto: 'El navegador no deja guardar.' };
  const hecho = [
    [poner.parcial, 'para el parcial'], [sacar.parcial, 'fuera del parcial'],
    [poner.ocultos, 'ocultas'], [sacar.ocultos, 'a la vista'],
    [poner.vistos, 'vistas'], [sacar.vistos, 'sin ver'],
    [poner.secciones, 'secciones ocultas'], [sacar.secciones, 'secciones a la vista'],
    [poner.plegadas, 'secciones plegadas'], [sacar.plegadas, 'secciones abiertas'],
  ].filter(([s]) => s.size).map(([s, que]) => `${s.size} ${que}`);
  if (nuevoOrden) hecho.push(`secciones en este orden: ${nuevoOrden.join(', ')}`);
  const despues = await armar(id);
  return {
    texto: [`En ${materia.nombre} quedaron ${hecho.join('; ')}.`, desconocidas.length ? `No conozco: ${desconocidas.join(', ')}.` : ''].filter(Boolean).join(' '),
    ...(despues.error ? {} : { datos: datosDeOrganizacion(despues) }),
    deshacer: {
      pantalla: {
        organizar: {
          materia: id,
          puso: Object.fromEntries(LISTAS.map((l) => [l, [...poner[l]]])),
          saco: Object.fromEntries(LISTAS.map((l) => [l, [...sacar[l]]])),
          ...(nuevoOrden ? { orden: { antes: ordenAntes, despues: nuevoOrden, ...(propia ? { propia: true } : {}) } } : {}),
        },
      },
    },
  };
}

// ---------- How the site looks ----------

const NOMBRES_DE_OPCIONES = {
  estilo: { original: 'Original', hoja: 'Hoja', profesional: 'Profesional', batman: 'Batman', plano: 'Plano', pizarron: 'Pizarrón' },
  tema: { sistema: 'Seguir a tu dispositivo', claro: 'Claro', oscuro: 'Oscuro', rosa: 'Rosa oscuro', bosque: 'Verde bosque', cafe: 'Café', lavanda: 'Lavanda', infierno: 'Infierno', glaciar: 'Glaciar', cosmico: 'Violeta cósmico' },
  contraste: { normal: 'Normal', alto: 'Alto' },
  letra: { normal: 'Normal', grande: 'Grande', 'mas-grande': 'Más grande', enorme: 'Enorme' },
  pdf: { claro: 'Claras', sepia: 'Sepia', oscuro: 'Oscuras', tema: 'Como el tema' },
};
const QUE_ES = { estilo: 'Estilo', tema: 'Tema', contraste: 'Contraste', letra: 'Tamaño de letra', pdf: 'Color de las páginas del lector de PDF' };

// The options for the screen inside the AI: what is chosen and what can be, by name; each theme with its color.
function datosDeApariencia() {
  const a = ajustesActuales();
  const muestras = muestrasDeApariencia(OPCIONES.tema, OPCIONES.estilo);
  const muestra = (clave, v) => (muestras[clave]?.[v] ? { muestra: muestras[clave][v] } : {});
  return {
    actual: { ...Object.fromEntries(Object.keys(NOMBRES_DE_OPCIONES).map((k) => [k, a[k]])), potente: Boolean(a.potente), color: a.accion ?? null },
    grupos: Object.entries(NOMBRES_DE_OPCIONES).map(([clave, nombres]) => ({
      clave,
      nombre: QUE_ES[clave],
      opciones: OPCIONES[clave].map((v) => ({ valor: v, nombre: nombres[v] ?? v, ...(clave === 'tema' && ORIGINALES[v] ? { color: ORIGINALES[v].accion } : {}), ...muestra(clave, v) })),
    })),
  };
}

async function opcionesDeApariencia() {
  const a = ajustesActuales();
  const lineas = Object.entries(NOMBRES_DE_OPCIONES).map(([clave, nombres]) => `${QUE_ES[clave]} (\`${clave}\`), ahora ${a[clave]}: ${OPCIONES[clave].map((v) => `${v} (${nombres[v]})`).join(', ')}`);
  lineas.push(`Versión potente (\`potente\`, un fondo animado para cada tema), ahora ${a.potente ? 'prendida' : 'apagada'}.`);
  lineas.push(`Color principal (\`color\`, el de los botones), ahora ${a.accion ?? 'el del tema'}: cualquier #rrggbb en el que se lea el texto, o «tema» para volver al del tema.`);
  return { texto: `Cómo se ve Super CVG en este dispositivo:\n${lista(lineas)}`, datos: datosDeApariencia() };
}

async function cambiarApariencia(pedido) {
  const antes = ajustesActuales();
  let cambio = {};
  const malas = [];
  for (const clave of Object.keys(NOMBRES_DE_OPCIONES)) {
    const valor = pedido?.[clave];
    if (valor === undefined) continue;
    if (!OPCIONES[clave].includes(valor)) malas.push(`${clave} «${corto(String(valor), 30)}»`);
    else if (clave === 'estilo') cambio = { ...cambio, ...cambioDeEstilo(antes, valor) };
    else cambio[clave] = valor;
  }
  if (typeof pedido?.potente === 'boolean') cambio = { ...cambio, ...(pedido.potente ? { potente: true, fondoCalidad: 'media', fondoMueve: true } : { potente: false }) };
  if (pedido?.color !== undefined) {
    const color = typeof pedido.color === 'string' ? pedido.color.trim().toLowerCase() : '';
    if (color === 'tema') cambio.accion = null;
    else if (!/^#[0-9a-f]{6}$/.test(color)) malas.push(`color «${corto(String(pedido.color), 30)}»`);
    else if (cuestaLeerSobre(color)) malas.push(`color ${color} (no se lee el texto de los botones, probá uno más claro o más oscuro)`);
    else cambio.accion = color;
  }
  const claves = Object.keys(cambio).filter((k) => cambio[k] !== antes[k]);
  if (!claves.length) return { ok: false, texto: malas.length ? `No conozco: ${malas.join(', ')}. Usá opciones_de_apariencia.` : 'Ya estaba así.' };
  const guardado = cambiarAjustes(cambio);
  const quedo = ajustesActuales();
  const dichas = claves.filter((k) => k in QUE_ES || k === 'potente' || k === 'accion');
  return {
    texto: [
      `Cambié ${dichas.map((k) => (k === 'accion' ? `color: ${quedo.accion ?? 'el del tema'}` : `${k}: ${quedo[k]}`)).join(', ')}. El alumno lo ve al instante.`,
      guardado ? '' : 'El navegador no deja guardar. Vale hasta que cierre la pestaña.',
      malas.length ? `No conozco: ${malas.join(', ')}.` : '',
    ].filter(Boolean).join(' '),
    datos: datosDeApariencia(),
    deshacer: { pantalla: { apariencia: { antes: Object.fromEntries(claves.map((k) => [k, antes[k]])), despues: Object.fromEntries(claves.map((k) => [k, quedo[k]])) } } },
  };
}

// ---------- Deshacer ----------

/** Takes back what one go of these tools made, only if it is still as the AI left it: { resaltados, organizar,
 * apariencia }. */
export function deshacerPantalla({ resaltados = [], organizar = null, apariencia = null }) {
  if (resaltados.length) quitarDeIA(resaltados);
  if (organizar) {
    const { materia, puso, saco, orden } = organizar;
    cambiarMateria(materia, (x) => ({
      ...x,
      ...Object.fromEntries(LISTAS.map((l) => [l, [...x[l].filter((v) => !(puso[l] ?? []).includes(v)), ...(saco[l] ?? []).filter((v) => !x[l].includes(v))]])),
      ...(orden && !orden.propia && JSON.stringify(x.ordenSecciones) === JSON.stringify(orden.despues) ? { ordenSecciones: orden.antes } : {}),
    }));
    // A course of one's own: its sections go back only if nobody moved them since.
    const propia = orden?.propia ? propiaDe(mioActual(), materia) : null;
    if (propia && JSON.stringify(propia.categorias.map((c) => `p${c.id}`)) === JSON.stringify(orden.despues)) ordenarCategorias(materia, orden.antes.map((s) => s.slice(1)));
  }
  if (apariencia) {
    const ahora = ajustesActuales();
    const siguen = Object.keys(apariencia.antes).filter((k) => ahora[k] === apariencia.despues[k]);
    if (siguen.length) cambiarAjustes(Object.fromEntries(siguen.map((k) => [k, apariencia.antes[k]])));
  }
}

export const HERRAMIENTAS_DE_PANTALLA = {
  ir_a: irA,
  abrir_pdf: abrirPdf,
  resaltar_en_pdf: resaltarEnPdf,
  quitar_resaltados: quitarResaltados,
  organizacion_de_materia: organizacionDeMateria,
  organizar_materia: organizarMateria,
  opciones_de_apariencia: opcionesDeApariencia,
  cambiar_apariencia: cambiarApariencia,
};
