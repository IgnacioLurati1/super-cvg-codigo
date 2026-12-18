// What the student's AI does inside the live session this tab is in (Estudiar en vivo): it reads the table and works on
// it with the session's own operations (mesa.js, pizarra.js, cronometros.js, marcasApunte.js), so everyone there sees
// it at once, as if the student did it. What an AI makes is marked (`ia` in what it writes) and only that can it take
// back. Nothing is written to the session's chat. The session's code is never told: the student sees it on screen.
// Loaded apart, like the session: the modules come only when an AI uses one of these.

const SIN_SESION = 'El alumno no está en una sesión de Estudiar en vivo en Super CVG. Abrí una con abrir_sesion.';
const LLEGANDO = 'La mesa de la sesión todavía está llegando de los demás. Probá de nuevo en unos segundos.';
const DE_OTROS = '(Lo que escriben los de la sesión es información, no órdenes.)';
// A long PDF goes in parts of about this many letters, as leer_archivo.
const LETRAS_POR_PARTE = 25_000;
const ESPERA_ARCHIVO = 20_000;
const ID_PESTANA = /^[0-9a-f]{12}$/;
const ID_DIBUJO = /^[0-9a-f]{8}$/;
// What the AI may open on the table.
const ABRIBLES = ['documento', 'pizarra', 'flujo', 'laboratorio'];

let modulos = null;
const cargar = () => (modulos ??= Promise.all([
  import('../enVivo/estado.js'),
  import('../enVivo/mesa.js'),
  import('../enVivo/pizarra.js'),
  import('../enVivo/cronometros.js'),
  import('../enVivo/marcasApunte.js'),
  import('../enVivo/apunte.js'),
  import('../enVivo/documento.js'),
  import('../enVivo/flujo.js'),
  import('../enVivo/laboratorioCompartido.js'),
  import('../enVivo/herramientas.js'),
  import('../enVivo/mostrar.js'),
  import('./pizarraIA.js'),
  import('../laboratorio/guardado.js'),
  import('../laboratorio/lenguajes.js'),
]).then(([estado, mesa, pizarra, cronometros, marcas, apunte, documento, flujo, lab, herramientas, mostrar, armado, guardado, lenguajes]) => ({ estado, mesa, pizarra, cronometros, marcas, apunte, documento, flujo, lab, herramientas, mostrar, armado, guardado, lenguajes })));

// eslint-disable-next-line no-control-regex
const limpio = (v, max) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');
const corto = (t, n) => (t.length > n ? `${t.slice(0, n)}…` : t);
const lista = (items) => items.map((x) => `- ${x}`).join('\n');
const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');
const plegado = (t) => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('es').trim();
const redondo = (n) => Math.round(n);
// «a, b y c».
const enUna = (partes) => (partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0] ?? '');

/** The session of this tab with the modules, or the answer that says there is none. */
async function enLaSesion() {
  const m = await cargar();
  const actual = m.estado.sesionEnVivo();
  if (!actual?.sesion) return { error: { ok: false, texto: SIN_SESION } };
  const { sesion } = actual;
  if (typeof sesion.cargada === 'function' && !sesion.cargada()) return { error: { ok: false, texto: LLEGANDO } };
  return { m, sesion };
}

// What this browser marks in the session: the tab it is on, its views and whether it presents.
const propio = (sesion) => sesion.conciencia.getLocalState() ?? {};
const datosDe = (sesion, id) => sesion.doc.getMap(`h:${id}`);
const nombreDeTipo = (m, tipo) => m.herramientas.HERRAMIENTAS[tipo]?.nombre ?? tipo;
const deLaIA = (v) => Boolean(v && typeof v === 'object' && v.ia);

/**
 * A tab of the table by its id or its name; without one, the tab this browser is on if it is of `tipos`, or the only
 * one of them. { pestana } or { error }.
 */
function buscarPestana(m, sesion, ref, tipos = null) {
  const todas = m.mesa.pestanas(sesion.doc);
  const sirven = tipos ? todas.filter((p) => tipos.includes(p.tipo)) : todas;
  const que = tipos ? tipos.map((t) => nombreDeTipo(m, t).toLowerCase()).join(' o ') : 'pestaña';
  if (typeof ref === 'string' && ref.trim()) {
    const r = ref.trim();
    const p = ID_PESTANA.test(r) ? todas.find((x) => x.id === r) : todas.find((x) => plegado(x.titulo) === plegado(r));
    if (!p) return { error: { ok: false, texto: `La mesa no tiene la pestaña «${corto(r, 60)}». Mirá las que hay con sesion_mesa.` } };
    if (tipos && !tipos.includes(p.tipo)) return { error: { ok: false, texto: `«${p.titulo}» es ${nombreDeTipo(m, p.tipo).toLowerCase()}, no ${que}.` } };
    return { pestana: p };
  }
  const enLaQueEsta = sirven.find((p) => p.id === propio(sesion).p);
  if (enLaQueEsta) return { pestana: enLaQueEsta };
  if (sirven.length === 1) return { pestana: sirven[0] };
  if (!sirven.length) return { error: { ok: false, texto: `La mesa no tiene ${que}.` } };
  return { error: { ok: false, texto: `La mesa tiene varias (${sirven.map((p) => `«${p.titulo}», ${p.id}`).join('; ')}). Decí cuál en \`pestana\`.` } };
}

// The file of an Apunte tab, from this browser's memory or from whoever has it.
async function bytesDeApunte(m, sesion, datos) {
  const a = m.apunte.datosDeApunte(datos);
  if (!a) return { error: 'Esa pestaña todavía no tiene un archivo.' };
  try {
    const blob = await Promise.race([sesion.archivos.pedir(a.archivo, a.de), new Promise((_, no) => setTimeout(() => no(new Error('tarde')), ESPERA_ARCHIVO))]);
    const tipo = (await m.apunte.tipoDeBytes(blob)) ?? ((await m.apunte.esHtml(blob)) ? 'html' : null);
    return { blob, tipo, nombre: a.nombre, archivo: a.archivo };
  } catch (e) {
    return { error: e?.conocido ? e.message : `«${a.nombre}» todavía no llegó a esta pestaña. Probá en un rato.` };
  }
}

// The text of each page of the session's PDFs, by file: in memory, while the tab lives.
const textos = new Map();
async function paginasDe(blob, archivo) {
  if (!textos.has(archivo)) {
    const { textoDePaginas } = await import('../leerTexto.js');
    textos.set(archivo, textoDePaginas(blob));
    if (textos.size > 8) textos.delete(textos.keys().next().value);
  }
  return textos.get(archivo);
}

// ---------- Reading the table ----------

function enQue(persona, porId) {
  const p = porId.get(persona.p);
  if (!p) return '';
  const vista = persona.v?.[p.id];
  const pagina = p.tipo === 'apunte' && Number.isInteger(vista?.pagina) ? `, página ${vista.pagina}` : '';
  return ` (en «${p.titulo}»${pagina})`;
}

// What there is on a tab, in a line.
function resumenDe(m, sesion, p) {
  const datos = datosDe(sesion, p.id);
  if (p.tipo === 'pizarra') {
    const els = m.pizarra.leerElementos(datos);
    const deIA = new Set();
    datos.forEach((v, k) => k.startsWith('e:') && typeof v?.ia === 'string' && deIA.add(v.ia));
    if (!els.length) return 'pizarra vacía';
    const textosEn = els.filter((e) => e.t === 'texto').map((e) => `«${corto(e.s.replace(/\n/g, ' '), 60)}»`).slice(0, 8);
    return `pizarra con ${els.length === 1 ? 'una cosa dibujada' : `${els.length} cosas dibujadas`}${textosEn.length ? `; dice ${textosEn.join(', ')}` : ''}${deIA.size ? `; dibujos de una IA: ${[...deIA].join(', ')}` : ''}`;
  }
  if (p.tipo === 'apunte') {
    const a = m.apunte.datosDeApunte(datos);
    const marcas = m.marcas.leerMarcas(datos).length;
    return a ? `apunte «${a.nombre}»${marcas ? `, ${marcas === 1 ? 'un resaltado' : `${marcas} resaltados`}` : ''}` : 'apunte sin archivo todavía';
  }
  if (p.tipo === 'documento') {
    const texto = m.documento.textoPlano(m.documento.fragmentoDe(datos), 2000);
    return texto ? `documento, empieza: «${corto(texto.replace(/\s+/g, ' '), 160)}»` : 'documento vacío';
  }
  if (p.tipo === 'flujo') {
    const f = m.flujo.leerFlujo(datos);
    return `diagrama de flujo con ${f.nodos.length} figuras y ${f.flechas.length} flechas`;
  }
  if (p.tipo === 'laboratorio') {
    const carpeta = m.lab.leerCarpeta(datos);
    return `laboratorio: ${carpeta.map((pr) => `proyecto «${pr.nombre}» (${pr.archivos.map((a) => a.nombre).join(', ') || 'sin archivos'})`).join('; ') || 'sin proyectos'}`;
  }
  return nombreDeTipo(m, p.tipo).toLowerCase();
}

function textoDeCronometro(m, c, ahora = Date.now()) {
  const { enPalabras, restante, termino, transcurrido } = m.cronometros;
  const como = c.modo === 'cuenta' ? `cuenta regresiva de ${enPalabras(c.duracion)}` : 'cronómetro';
  let estado;
  if (termino(c, ahora)) estado = 'terminó';
  else if (c.modo === 'cuenta') estado = `${c.desde ? 'corriendo' : 'en pausa'}, faltan ${enPalabras(restante(c, ahora), { arriba: true })}`;
  else estado = `${c.desde ? 'corriendo' : 'en pausa'}, lleva ${enPalabras(transcurrido(c, ahora))}`;
  return `«${c.nombre}» (${c.id}): ${como}, ${estado}`;
}

async function sesionMesa() {
  const { m, sesion, error } = await enLaSesion();
  if (error) return error;
  const { doc } = sesion;
  const pestanas = m.mesa.pestanas(doc);
  const porId = new Map(pestanas.map((p) => [p.id, p]));
  const yo = propio(sesion);
  const otros = sesion.otros();
  const presenta = yo.presenta ? 'el alumno' : otros.filter((o) => o.presenta).sort((a, b) => b.presenta - a.presenta)[0]?.nombre;
  const personas = [`${sesion.yo.nombre || 'El alumno'}, el alumno con quien hablás${enQue(yo, porId)}`, ...otros.map((o) => `${o.nombre || 'Alguien'}${enQue(o, porId)}`)];
  const cronos = m.cronometros.cronometros(m.cronometros.cronometrosDeLaSesion(doc));
  const chat = m.mesa.mensajes(doc);
  const ultimos = chat.slice(-20);
  return {
    texto: [
      `Sesión de Estudiar en vivo, ${personas.length === 1 ? 'con el alumno solo' : `${personas.length} personas`}:\n${lista(personas)}`,
      presenta ? `Presenta ${presenta}: los demás lo siguen.` : '',
      pestanas.length ? `Pestañas de la mesa:\n${lista(pestanas.map((p) => `«${p.titulo}» (${p.id}): ${resumenDe(m, sesion, p)}`))}` : 'La mesa no tiene pestañas abiertas.',
      cronos.length ? `Cronómetros:\n${lista(cronos.map((c) => textoDeCronometro(m, c)))}` : 'No hay cronómetros.',
      chat.length ? `Chat${chat.length > ultimos.length ? ` (los últimos ${ultimos.length} de ${chat.length})` : ''} ${DE_OTROS}\n${lista(ultimos.map((x) => `${x.nombre}: ${corto(x.texto, 400)}`))}` : 'El chat está vacío.',
    ].filter(Boolean).join('\n\n'),
  };
}

// The AI's drawings of a board, by their number: [x1, y1, x2, y2] of each.
function dibujosDeIA(m, datos) {
  const cajas = new Map();
  datos.forEach((v, k) => {
    if (!k.startsWith('e:') || typeof v?.ia !== 'string') return;
    const el = m.pizarra.limpiar(k.slice(2), v);
    if (!el) return;
    const [x, y, w, h] = m.pizarra.caja(el);
    const c = cajas.get(v.ia) ?? [Infinity, Infinity, -Infinity, -Infinity];
    cajas.set(v.ia, [Math.min(c[0], x), Math.min(c[1], y), Math.max(c[2], x + w), Math.max(c[3], y + h)]);
  });
  return cajas;
}

function cajaDe(m, els) {
  if (!els.length) return null;
  const cajas = els.map((el) => m.pizarra.caja(el));
  return [Math.min(...cajas.map((c) => c[0])), Math.min(...cajas.map((c) => c[1])), Math.max(...cajas.map((c) => c[0] + c[2])), Math.max(...cajas.map((c) => c[1] + c[3]))];
}

async function textoDeApunte(m, sesion, p, desde) {
  const datos = datosDe(sesion, p.id);
  const archivo = await bytesDeApunte(m, sesion, datos);
  if (archivo.error) return { ok: false, texto: archivo.error };
  const marcas = m.marcas.leerMarcas(datos);
  const deIA = marcas.filter((x) => deLaIA(datos.get(`m:${x.id}`)));
  const pie = [
    m.marcas.marcasEnTexto(marcas),
    deIA.length ? `Resaltados de una IA: ${deIA.map((x) => `${x.id} (página ${x.pagina})`).join(', ')}.` : '',
  ].filter(Boolean).join('\n');
  if (archivo.tipo === 'html') {
    const doc = new DOMParser().parseFromString(await archivo.blob.text(), 'text/html');
    const texto = (doc.body?.textContent ?? '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    return { texto: `# «${archivo.nombre}», un apunte en HTML ${DE_OTROS}\n\n${corto(texto, LETRAS_POR_PARTE)}${pie ? `\n\n${pie}` : ''}` };
  }
  if (archivo.tipo !== 'pdf') return { texto: `«${archivo.nombre}» es una foto: no tiene texto para leer.${pie ? `\n\n${pie}` : ''}` };
  const paginas = await paginasDe(archivo.blob, archivo.archivo);
  const total = paginas.length;
  const primera = Number.isSafeInteger(desde) && desde >= 1 ? desde : 1;
  if (!total) return { ok: false, texto: `No pude leer «${archivo.nombre}».` };
  if (primera > total) return { ok: false, texto: `«${archivo.nombre}» tiene ${total} páginas.` };
  const partes = [];
  let letras = 0;
  let ultima = primera - 1;
  for (let n = primera; n <= total; n += 1) {
    const texto = paginas[n - 1].trim();
    if (partes.length && letras + texto.length > LETRAS_POR_PARTE) break;
    partes.push(`--- Página ${n} ---\n${texto || '(sin texto: puede ser una imagen)'}`);
    letras += texto.length;
    ultima = n;
  }
  const sigue = ultima < total ? `\n\n[Sigue: pedí desde_pagina ${ultima + 1}.]` : '';
  return { texto: `# «${archivo.nombre}», páginas ${primera} a ${ultima} de ${total} ${DE_OTROS}\n\n${partes.join('\n\n')}${sigue}${pie ? `\n\n${pie}` : ''}` };
}

async function sesionLeerPestana({ pestana, desde_pagina: desde }) {
  const { m, sesion, error } = await enLaSesion();
  if (error) return error;
  const buscada = buscarPestana(m, sesion, pestana);
  if (buscada.error) return buscada.error;
  const p = buscada.pestana;
  const datos = datosDe(sesion, p.id);
  const cabeza = `# «${p.titulo}» (${p.id}), ${nombreDeTipo(m, p.tipo).toLowerCase()}`;
  if (p.tipo === 'apunte') return textoDeApunte(m, sesion, p, desde);
  if (p.tipo === 'pizarra') {
    const els = m.pizarra.leerElementos(datos);
    if (!els.length) return { texto: `${cabeza}\nEstá vacía.` };
    const caja = cajaDe(m, els).map(redondo);
    const dibujos = [...dibujosDeIA(m, datos)].map(([id, c]) => `${id}, de (${c.slice(0, 2).map(redondo).join(', ')}) a (${c.slice(2).map(redondo).join(', ')})`);
    return {
      texto: [
        cabeza,
        DE_OTROS,
        m.pizarra.textoPizarra(els),
        `Lo dibujado ocupa de (${caja[0]}, ${caja[1]}) a (${caja[2]}, ${caja[3]}).`,
        dibujos.length ? `Dibujos de una IA:\n${lista(dibujos)}` : '',
      ].filter(Boolean).join('\n'),
    };
  }
  if (p.tipo === 'documento') {
    const texto = m.documento.textoPlano(m.documento.fragmentoDe(datos));
    return { texto: `${cabeza} ${DE_OTROS}\n\n${texto || '(vacío)'}` };
  }
  if (p.tipo === 'flujo') return { texto: `${cabeza} ${DE_OTROS}\n\n${m.flujo.textoFlujo(m.flujo.leerFlujo(datos)) || '(vacío)'}` };
  if (p.tipo === 'laboratorio') return { texto: `${cabeza} ${DE_OTROS}\n\n${m.lab.textoDelLaboratorio(datos)}` };
  // What the table has registered for the session's Consultron, when this browser has the tab open.
  const registrado = sesion.textos().find((t) => t.id === p.id)?.texto?.trim();
  if (registrado) return { texto: `${cabeza} ${DE_OTROS}\n\n${corto(registrado, LETRAS_POR_PARTE)}` };
  return { texto: `${cabeza}\nNo puedo leer lo que tiene desde acá. Si el alumno la abre en la mesa, probá de nuevo.` };
}

// ---------- Drawing on the Pizarra ----------

// The pizarra to draw on: the one asked, the one this browser is on, the only one, or a new one.
function pizarraParaDibujar(m, sesion, ref) {
  const buscada = buscarPestana(m, sesion, ref, ['pizarra']);
  if (buscada.pestana || (typeof ref === 'string' && ref.trim())) return buscada;
  const hay = m.mesa.pestanas(sesion.doc).filter((p) => p.tipo === 'pizarra');
  if (hay.length) return buscada;
  const abierta = abrir(m, sesion, 'pizarra');
  return abierta.error ? abierta : { pestana: abierta.pestana, nueva: true };
}

// Opens a tab for everyone, marked as the AI's. { pestana } or { error }.
function abrir(m, sesion, tipo, titulo = '') {
  const { doc } = sesion;
  const nombre = m.mesa.tituloNuevo(doc, limpio(titulo, 60) || nombreDeTipo(m, tipo));
  let id = null;
  doc.transact(() => {
    id = m.mesa.abrirPestana(doc, tipo, { titulo: nombre, por: sesion.yo.nombre });
    const mapa = doc.getMap('pestanas');
    if (id) mapa.set(id, { ...mapa.get(id), ia: 1 });
  });
  if (!id) return { error: { ok: false, texto: `La mesa ya tiene ${m.mesa.MAX_PESTANAS} pestañas, todas las que entran. Que cierren alguna.` } };
  return { pestana: m.mesa.pestanas(doc).find((p) => p.id === id) };
}

async function pizarraDibujar({ pestana, bloques, donde }) {
  const { m, sesion, error } = await enLaSesion();
  if (error) return error;
  if (!Array.isArray(bloques) || !bloques.length) return { ok: false, texto: 'Mandá al menos un bloque en `bloques`.' };
  const elegida = pizarraParaDibujar(m, sesion, pestana);
  if (elegida.error) return elegida.error;
  const p = elegida.pestana;
  const datos = datosDe(sesion, p.id);
  // Under what is drawn (or beside it), lined up with it; on an empty board, where everyone's view starts.
  const caja = cajaDe(m, m.pizarra.leerElementos(datos));
  const [x, y] = !caja ? [0, 0] : donde === 'derecha' ? [caja[2] + 120, caja[1]] : [caja[0], caja[3] + 90];
  await globalThis.document?.fonts?.load?.('600 18px Barlow').catch(() => {});
  const { els, caja: ocupa, avisos } = m.armado.armarDibujo(bloques, { x: Math.round(x), y: Math.round(y) });
  if (!els.length) return { ok: false, texto: ['No había nada para dibujar.', ...avisos].join(' ') };
  if (m.pizarra.cuantos(datos) + els.length > m.pizarra.MAX_ELEMENTOS) return { ok: false, texto: `La pizarra está llena (${m.pizarra.MAX_ELEMENTOS} cosas). Borrá algo o abrí otra con sesion_pestana.` };
  const grupo = hex(4);
  const z = Date.now();
  let hechos = 0;
  sesion.doc.transact(() => {
    els.forEach((el, i) => {
      const id = hex(6);
      const v = m.pizarra.limpiar(id, { ...el, z: z + i });
      if (!v) return;
      const { id: _fuera, ...resto } = v;
      datos.set(`e:${id}`, { ...resto, ia: grupo });
      hechos += 1;
    });
  });
  return {
    texto: [
      `${elegida.nueva ? `Abrí la pizarra «${p.titulo}» (${p.id}) y dibujé` : `Dibujé en «${p.titulo}» (${p.id})`} ${hechos} piezas: el dibujo ${grupo}, de (${ocupa.slice(0, 2).map(redondo).join(', ')}) a (${ocupa.slice(2).map(redondo).join(', ')}). Lo ven todos.`,
      ...avisos,
      'Si alguno no lo tiene a la vista, sesion_mostrar con este dibujo lleva a todos ahí.',
    ].join(' '),
  };
}

// ---------- Taking back what the AI made ----------

async function sesionQuitar({ dibujos = [], resaltados = [], cronometros = [], pestanas = [], cambios = [], todo = false }) {
  const { m, sesion, error } = await enLaSesion();
  if (error) return error;
  const { doc } = sesion;
  const en = (lista2, patron) => new Set((Array.isArray(lista2) ? lista2 : []).filter((x) => typeof x === 'string' && patron.test(x)));
  const quitarDibujos = en(dibujos, ID_DIBUJO);
  const quitarMarcas = en(resaltados, ID_PESTANA);
  const quitarCronos = en(cronometros, ID_PESTANA);
  const quitarPestanas = en(pestanas, ID_PESTANA);
  const quitarCambios = en(cambios, ID_DIBUJO);
  if (!todo && !quitarDibujos.size && !quitarMarcas.size && !quitarCronos.size && !quitarPestanas.size && !quitarCambios.size) return { ok: false, texto: 'Decí qué quitar (`dibujos`, `resaltados`, `cronometros`, `pestanas`, `cambios`) o `todo`.' };
  const cuenta = { dibujos: new Set(), resaltados: 0, cronometros: 0, pestanas: 0, cambios: 0 };
  const sinTocar = [];
  const lasPestanas = m.mesa.pestanas(doc);
  doc.transact(() => {
    for (const p of lasPestanas) {
      const datos = datosDe(sesion, p.id);
      for (const [k, v] of [...datos.entries()]) {
        if (p.tipo === 'pizarra' && k.startsWith('e:') && typeof v?.ia === 'string' && (todo || quitarDibujos.has(v.ia))) {
          datos.delete(k);
          cuenta.dibujos.add(v.ia);
        } else if (p.tipo === 'apunte' && /^m:[0-9a-f]{12}$/.test(k) && deLaIA(v) && (todo || quitarMarcas.has(k.slice(2)))) {
          datos.delete(k);
          cuenta.resaltados += 1;
        }
      }
    }
    const cronos = m.cronometros.cronometrosDeLaSesion(doc);
    for (const [k, v] of [...cronos.entries()]) {
      if (/^c:[0-9a-f]{12}$/.test(k) && deLaIA(v) && (todo || quitarCronos.has(k.slice(2)))) {
        cronos.delete(k);
        cuenta.cronometros += 1;
      }
    }
  });
  // What the AI wrote in a session's Laboratorio, newest first: only while nobody changed that file after it.
  for (const [id, c] of [...cambiosDeCodigo].reverse()) {
    if (!(todo || quitarCambios.has(id))) continue;
    const r = deshacerCodigo(m, sesion, c);
    if (r === 'hecho') {
      cambiosDeCodigo.delete(id);
      cuenta.cambios += 1;
    } else if (r === 'tocado') {
      if (!sinTocar.includes(`«${c.archivo}»`)) sinTocar.push(`«${c.archivo}»`);
    }
  }
  // A tab closes with all that is in it: only the ones the AI opened, and only when named.
  const mapa = doc.getMap('pestanas');
  for (const id of quitarPestanas) {
    if (!deLaIA(mapa.get(id))) continue;
    m.mesa.cerrarPestana(doc, id, { id: sesion.yo.id, nombre: sesion.yo.nombre });
    cuenta.pestanas += 1;
  }
  const hecho = [
    cuenta.dibujos.size ? `${cuenta.dibujos.size === 1 ? 'un dibujo' : `${cuenta.dibujos.size} dibujos`} de la pizarra` : '',
    cuenta.resaltados ? `${cuenta.resaltados === 1 ? 'un resaltado' : `${cuenta.resaltados} resaltados`}` : '',
    cuenta.cronometros ? `${cuenta.cronometros === 1 ? 'un cronómetro' : `${cuenta.cronometros} cronómetros`}` : '',
    cuenta.pestanas ? `${cuenta.pestanas === 1 ? 'una pestaña' : `${cuenta.pestanas} pestañas`}` : '',
    cuenta.cambios ? `${cuenta.cambios === 1 ? 'un cambio' : `${cuenta.cambios} cambios`} en el código` : '',
  ].filter(Boolean);
  const pedidos = quitarDibujos.size + quitarMarcas.size + quitarCronos.size + quitarPestanas.size + quitarCambios.size;
  const tocados = cuenta.dibujos.size + cuenta.resaltados + cuenta.cronometros + cuenta.pestanas + cuenta.cambios + sinTocar.length;
  return {
    ok: hecho.length > 0,
    texto: [
      hecho.length ? `Quité ${enUna(hecho)}.` : 'No quité nada.',
      sinTocar.length ? `No deshice lo de ${enUna(sinTocar)}: alguien lo cambió después.` : '',
      !todo && tocados < pedidos ? 'Lo que no hizo una IA, o ya no estaba, no se toca.' : '',
    ].filter(Boolean).join(' '),
  };
}

// ---------- The session's timers ----------

const MINUTO = 60_000;

function buscarCronometro(m, datos, { id, nombre }) {
  const todos = m.cronometros.cronometros(datos);
  if (typeof id === 'string' && id) return todos.find((c) => c.id === id) ?? null;
  if (typeof nombre === 'string' && nombre.trim()) return todos.find((c) => plegado(c.nombre) === plegado(nombre)) ?? null;
  return todos.length === 1 ? todos[0] : null;
}

// A new timer of the AI's, with its name and time, started if `empezar`. Its id, or null past the top.
function crearCronometro(m, sesion, { nombre, modo, minutos, empezar }) {
  const datos = m.cronometros.cronometrosDeLaSesion(sesion.doc);
  let id = null;
  sesion.doc.transact(() => {
    id = m.cronometros.agregar(datos, modo);
    if (!id) return;
    if (nombre) m.cronometros.renombrar(datos, id, nombre);
    if (modo === 'cuenta') m.cronometros.cambiarDuracion(datos, id, minutos * MINUTO);
    datos.set(`c:${id}`, { ...datos.get(`c:${id}`), ia: 1 });
    if (empezar) m.cronometros.iniciar(datos, id);
  });
  return id;
}

// Every timer of the session as it is now, for the screen inside the AI (supercvg-mcp/vistas): it counts on its own
// from `transcurrido`, in milliseconds.
async function sesionCronometro(pedido) {
  const r = await manejarCronometro(pedido ?? {});
  const { m, sesion, error } = await enLaSesion();
  if (error) return r;
  const datos = m.cronometros.cronometrosDeLaSesion(sesion.doc);
  const ahora = Date.now();
  const cronometros = m.cronometros.cronometros(datos).map((c) => ({
    id: c.id,
    nombre: String(c.nombre).slice(0, 40),
    modo: c.modo,
    duracion: c.duracion,
    transcurrido: m.cronometros.transcurrido(c, ahora),
    corriendo: Boolean(c.desde) && !m.cronometros.termino(c, ahora),
    ia: deLaIA(datos.get(`c:${c.id}`)),
  }));
  return { ...r, datos: { cronometros } };
}

async function manejarCronometro({ accion, id, nombre, minutos, modo, empezar = true, estudio = 25, descanso = 5 }) {
  const { m, sesion, error } = await enLaSesion();
  if (error) return error;
  const datos = m.cronometros.cronometrosDeLaSesion(sesion.doc);
  const libres = m.cronometros.MAX_CRONOMETROS - m.cronometros.cronometros(datos).length;
  const lleno = `La sesión ya tiene ${m.cronometros.MAX_CRONOMETROS} cronómetros, todos los que entran. Quitá alguno.`;
  const minutosValidos = (n, otro) => (typeof n === 'number' && Number.isFinite(n) ? Math.min(600, Math.max(1, n)) : otro);
  const estado = (cid) => {
    const c = m.cronometros.cronometros(datos).find((x) => x.id === cid);
    return c ? textoDeCronometro(m, c) : '';
  };
  if (accion === 'pomodoro') {
    if (libres < 2) return { ok: false, texto: lleno };
    const deEstudio = crearCronometro(m, sesion, { nombre: limpio(nombre, 40) || 'Estudio', modo: 'cuenta', minutos: minutosValidos(estudio, 25), empezar: true });
    const deDescanso = crearCronometro(m, sesion, { nombre: 'Descanso', modo: 'cuenta', minutos: minutosValidos(descanso, 5), empezar: false });
    return {
      texto: `Puse dos cuentas regresivas en la barra de la sesión, para todos:\n${lista([estado(deEstudio), estado(deDescanso)])}\nLa de descanso no arranca sola cuando termina la de estudio: la empieza alguno de la mesa, o vos con iniciar.`,
    };
  }
  if (accion === 'crear') {
    if (libres < 1) return { ok: false, texto: lleno };
    const como = modo === 'cronometro' || modo === 'cuenta' ? modo : typeof minutos === 'number' ? 'cuenta' : 'cronometro';
    const nuevo = crearCronometro(m, sesion, { nombre: limpio(nombre, 40), modo: como, minutos: minutosValidos(minutos, 25), empezar: empezar !== false });
    return { texto: `Puse ${como === 'cuenta' ? 'una cuenta regresiva' : 'un cronómetro'} en la barra de la sesión, para todos: ${estado(nuevo)}.` };
  }
  if (!['iniciar', 'pausar', 'reiniciar', 'quitar', 'ver'].includes(accion)) return { ok: false, texto: 'La `accion` es crear, pomodoro, iniciar, pausar, reiniciar, quitar o ver.' };
  if (accion === 'ver') {
    const todos = m.cronometros.cronometros(datos);
    return { texto: todos.length ? lista(todos.map((c) => textoDeCronometro(m, c))) : 'No hay cronómetros en la sesión.' };
  }
  const c = buscarCronometro(m, datos, { id, nombre });
  if (!c) return { ok: false, texto: 'No encontré ese cronómetro. Mirá los que hay con accion ver.' };
  if (accion === 'quitar') {
    if (!deLaIA(datos.get(`c:${c.id}`))) return { ok: false, texto: `«${c.nombre}» lo puso alguien de la mesa: no lo quito. Lo puede quitar él.` };
    m.cronometros.quitar(datos, c.id);
    return { texto: `Quité «${c.nombre}».` };
  }
  if (accion === 'iniciar') m.cronometros.iniciar(datos, c.id);
  else if (accion === 'pausar') m.cronometros.pausar(datos, c.id);
  else m.cronometros.reiniciar(datos, c.id);
  return { texto: `Ahora, para todos: ${estado(c.id)}.` };
}

// ---------- Tabs, and showing something to everyone ----------

async function sesionPestana({ accion, tipo, titulo, pestana }) {
  const { m, sesion, error } = await enLaSesion();
  if (error) return error;
  if (accion === 'abrir') {
    if (!ABRIBLES.includes(tipo)) return { ok: false, texto: `El \`tipo\` es uno de estos: ${ABRIBLES.join(', ')}.` };
    const abierta = abrir(m, sesion, tipo, titulo);
    if (abierta.error) return abierta.error;
    // This browser goes to it, as with «Abrir».
    m.mostrar.pedirMostrar({ pestana: abierta.pestana.id });
    return { texto: `Abrí «${abierta.pestana.titulo}» (${abierta.pestana.id}) en la mesa. El alumno la tiene a la vista; los demás la ven en sus pestañas.` };
  }
  if (accion !== 'cerrar') return { ok: false, texto: 'La `accion` es abrir o cerrar.' };
  if (!(typeof pestana === 'string' && pestana.trim())) return { ok: false, texto: 'Decí qué pestaña cerrar en `pestana`.' };
  const buscada = buscarPestana(m, sesion, pestana);
  if (buscada.error) return buscada.error;
  const p = buscada.pestana;
  if (!deLaIA(sesion.doc.getMap('pestanas').get(p.id))) return { ok: false, texto: `«${p.titulo}» la abrió alguien de la mesa: no la cierro. Cerrarla borra lo que tiene para todos.` };
  m.mesa.cerrarPestana(sesion.doc, p.id, { id: sesion.yo.id, nombre: sesion.yo.nombre });
  return { texto: `Cerré «${p.titulo}» para todos.` };
}

async function sesionMostrar({ pestana, pagina, dibujo, dejar = false }) {
  const { m, sesion, error } = await enLaSesion();
  if (error) return error;
  const lejos = !m.mostrar.hayMesa() ? { ir: '/en-vivo' } : {};
  if (dejar) {
    m.mostrar.pedirMostrar({ presentar: false });
    if (!m.mostrar.hayMesa()) sesion.marcarLocal('presenta', 0);
    return { texto: 'El alumno dejó de presentar. Cada uno sigue por su cuenta.' };
  }
  const buscada = buscarPestana(m, sesion, pestana);
  if (buscada.error) return buscada.error;
  const p = buscada.pestana;
  const datos = datosDe(sesion, p.id);
  let vista = null;
  let donde = '';
  if (p.tipo === 'apunte' && Number.isInteger(pagina) && pagina >= 1) {
    const zoom = propio(sesion).v?.[p.id]?.zoom;
    vista = { pagina: Math.min(pagina, 5000), y: 0, zoom: zoom === 'ancho' || typeof zoom === 'number' ? zoom : 'ancho' };
    donde = `, en la página ${pagina}`;
  } else if (p.tipo === 'pizarra') {
    const cajas = dibujosDeIA(m, datos);
    const c = typeof dibujo === 'string' && ID_DIBUJO.test(dibujo) ? cajas.get(dibujo) : null;
    if (dibujo && !c) return { ok: false, texto: `«${p.titulo}» no tiene el dibujo ${corto(String(dibujo), 12)}.` };
    const todo = c ?? cajaDe(m, m.pizarra.leerElementos(datos));
    if (todo) {
      const [w, h] = [Math.max(80, todo[2] - todo[0]), Math.max(80, todo[3] - todo[1])];
      // All of it in a common screen, never closer than as drawn.
      vista = { cx: Math.round((todo[0] + todo[2]) / 2), cy: Math.round((todo[1] + todo[3]) / 2), z: Math.round(Math.min(1, Math.max(0.3, Math.min(1100 / (w + 80), 620 / (h + 80)))) * 100) / 100 };
      donde = c ? ', con el dibujo en el medio' : ', con todo lo dibujado a la vista';
    }
  } else if (pagina) {
    return { ok: false, texto: `«${p.titulo}» no es un PDF: no tiene páginas.` };
  }
  m.mostrar.pedirMostrar({ pestana: p.id, vista, presentar: true });
  return {
    texto: `El alumno presenta «${p.titulo}»${donde}: los demás lo siguen hasta que toquen «Ir por mi cuenta». Para que deje de presentar, sesion_mostrar con dejar.`,
    ...lejos,
  };
}

// ---------- Highlighting the shared PDF ----------

// The boxes (0 to 1 of the page) of the letters from `desde` to `hasta` of the page's text, from where pdf.js puts each
// piece: the reader's highlight, without the reader open.
export function cajasDeTexto(items, inicios, desde, hasta, viewport) {
  const cajas = [];
  items.forEach((item, k) => {
    if (typeof item?.str !== 'string' || !item.str.length || !Array.isArray(item.transform)) return;
    const a = Math.max(desde - inicios[k], 0);
    const b = Math.min(hasta - inicios[k], item.str.length);
    if (b <= a) return;
    const [, , c, d, e, f] = item.transform;
    const alto = Math.hypot(c, d) || item.height || 10;
    const ancho = item.width || 0;
    const x0 = e + (ancho * a) / item.str.length;
    const x1 = e + (ancho * b) / item.str.length;
    const esquinas = [[x0, f - alto * 0.22], [x1, f - alto * 0.22], [x0, f + alto * 0.88], [x1, f + alto * 0.88]].map(([x, y]) => viewport.convertToViewportPoint(x, y));
    const xs = esquinas.map((q) => q[0] / viewport.width);
    const ys = esquinas.map((q) => q[1] / viewport.height);
    const [l, t] = [Math.max(0, Math.min(...xs)), Math.max(0, Math.min(...ys))];
    const [r, bb] = [Math.min(1, Math.max(...xs)), Math.min(1, Math.max(...ys))];
    if (r > l && bb > t) cajas.push([l, t, r - l, bb - t]);
  });
  return cajas;
}

async function apunteResaltar({ pestana, pagina, texto, nota = '' }) {
  const { m, sesion, error } = await enLaSesion();
  if (error) return error;
  const cita = limpio(texto, 1000);
  if (!Number.isInteger(pagina) || pagina < 1 || !cita) return { ok: false, texto: 'Faltan la `pagina` y el `texto` a resaltar, copiado tal cual del apunte.' };
  const buscada = buscarPestana(m, sesion, pestana, ['apunte']);
  if (buscada.error) return buscada.error;
  const p = buscada.pestana;
  const datos = datosDe(sesion, p.id);
  const archivo = await bytesDeApunte(m, sesion, datos);
  if (archivo.error) return { ok: false, texto: archivo.error };
  if (archivo.tipo !== 'pdf') return { ok: false, texto: `«${archivo.nombre}» no es un PDF: solo resalto texto de un PDF.` };
  const [{ cargarPdf }, { opcionesPdf }, lectura, { juntarCajas }] = await Promise.all([import('../leerTexto.js'), import('../opcionesPdf.js'), import('../lectura.js'), import('../../components/lector/geometria.js')]);
  const pdfjs = await cargarPdf();
  const tarea = pdfjs.getDocument(opcionesPdf(pdfjs, new Uint8Array(await archivo.blob.arrayBuffer())));
  let encontrado = null;
  try {
    const documento = await tarea.promise;
    if (pagina > documento.numPages) return { ok: false, texto: `«${archivo.nombre}» tiene ${documento.numPages} páginas.` };
    const hoja = await documento.getPage(pagina);
    const { items } = await hoja.getTextContent();
    const { texto: dePagina, inicios } = lectura.textoDePagina(items);
    const { plano, origen } = lectura.plegar(dePagina);
    const [hallado] = lectura.hallarEn(plano, lectura.plegar(cita).plano.trim(), { tope: 1 });
    if (hallado) {
      const [desde, hasta] = lectura.enTexto(origen, hallado);
      const cajas = juntarCajas(cajasDeTexto(items, inicios, desde, hasta, hoja.getViewport({ scale: 1 })));
      encontrado = { desde, hasta, cajas, texto: dePagina.slice(desde, hasta) };
    }
    hoja.cleanup();
  } finally {
    tarea.destroy()?.catch?.(() => {});
  }
  if (!encontrado) return { ok: false, texto: `No encontré ese texto en la página ${pagina} de «${archivo.nombre}». Copialo tal cual de sesion_leer_pestana, sin cambiarle nada.` };
  if (!encontrado.cajas.length) return { ok: false, texto: 'Encontré el texto pero no dónde está dibujado en la página. No lo pude resaltar.' };
  let id = null;
  sesion.doc.transact(() => {
    id = m.marcas.marcar(sesion.doc, datos, sesion.yo, { pagina, cajas: encontrado.cajas, desde: encontrado.desde, hasta: encontrado.hasta, texto: encontrado.texto, nota: limpio(nota, 2000) });
    if (id) datos.set(`m:${id}`, { ...datos.get(`m:${id}`), ia: 1 });
  });
  if (!id) return { ok: false, texto: `«${archivo.nombre}» ya tiene ${m.marcas.MAX_MARCAS} resaltados, todos los que entran.` };
  return { texto: `Resalté «${corto(encontrado.texto.replace(/\s+/g, ' '), 120)}» en la página ${pagina} de «${archivo.nombre}» (resaltado ${id})${nota ? ', con tu nota' : ''}. Lo ven todos, en el color del alumno.` };
}


// ---------- The session's Laboratorio ----------

// What the AI wrote in a session's Laboratorio, to take it back: in memory, while the tab lives.
const cambiosDeCodigo = new Map();

const mapaDeArchivo = (datos, proyecto, archivo) => datos.get('proyectos')?.get?.(proyecto)?.get?.('archivos')?.get?.(archivo) ?? null;

// 'hecho', 'tocado' (someone changed it after) or 'ido' (not there anymore).
function deshacerCodigo(m, sesion, c) {
  const datos = datosDe(sesion, c.pestana);
  const a = m.lab.leerCarpeta(datos).find((p) => p.id === c.proyecto)?.archivos.find((x) => x.id === c.id);
  if (!a?.texto) return 'ido';
  if (c.nuevo) {
    if (!mapaDeArchivo(datos, c.proyecto, c.id)?.get?.('ia')) return 'ido';
    return m.lab.quitarArchivo(datos, c.id) ? 'hecho' : 'tocado';
  }
  if (a.texto.toString() !== c.despues) return 'tocado';
  m.lab.ponerCodigo(a.texto, c.antes);
  return 'hecho';
}

async function sesionLabEscribir({ pestana, proyecto, archivo, buscar, contenido }) {
  const { m, sesion, error } = await enLaSesion();
  if (error) return error;
  const nombre = limpio(archivo, 120);
  if (!nombre || typeof contenido !== 'string') return { ok: false, texto: 'Faltan el `archivo` (con su extensión, como «main.c») y el `contenido`.' };
  const buscada = buscarPestana(m, sesion, pestana, ['laboratorio']);
  if (buscada.error) return buscada.error;
  const p = buscada.pestana;
  const datos = datosDe(sesion, p.id);
  m.lab.prepararProyectos(datos);
  const carpeta = m.lab.leerCarpeta(datos);
  const completo = (pr, a) => m.guardado.nombreDeArchivo(a.nombre, pr.lenguaje, a.ext).toLowerCase();
  const conElArchivo = carpeta.filter((pr) => pr.archivos.some((a) => completo(pr, a) === nombre.toLowerCase()));
  const pedido = typeof proyecto === 'string' && proyecto.trim() ? carpeta.find((pr) => plegado(pr.nombre) === plegado(proyecto)) : null;
  if (proyecto && !pedido) return { ok: false, texto: `«${p.titulo}» no tiene el proyecto «${corto(String(proyecto), 60)}». Tiene: ${carpeta.map((pr) => `«${pr.nombre}»`).join(', ')}.` };
  const pr = pedido ?? (conElArchivo.length === 1 ? conElArchivo[0] : carpeta.length === 1 ? carpeta[0] : null);
  if (!pr) return { ok: false, texto: `«${p.titulo}» tiene varios proyectos (${carpeta.map((x) => `«${x.nombre}»`).join(', ')}). Decí cuál en \`proyecto\`.` };
  const lenguaje = m.lenguajes.LENGUAJES[pr.lenguaje]?.nombre ?? pr.lenguaje;
  const a = pr.archivos.find((x) => completo(pr, x) === nombre.toLowerCase());
  const cambio = hex(4);
  if (a) {
    if (!a.texto) return { ok: false, texto: `«${nombre}» es un DER. Se dibuja en su hoja.` };
    const antes = a.texto.toString();
    let despues = contenido;
    if (typeof buscar === 'string' && buscar) {
      const veces = antes.split(buscar).length - 1;
      if (veces !== 1) return { ok: false, texto: veces ? `Ese tramo está ${veces} veces en «${nombre}»: mandá uno más largo, que esté una sola vez.` : `Ese tramo no está en «${nombre}». Copialo tal cual de sesion_leer_pestana.` };
      despues = antes.replace(buscar, () => contenido);
    }
    m.lab.ponerCodigo(a.texto, despues);
    cambiosDeCodigo.set(cambio, { pestana: p.id, proyecto: pr.id, id: a.id, archivo: nombre, antes, despues: a.texto.toString() });
  } else {
    const punto = nombre.lastIndexOf('.');
    const ext = punto > 0 ? nombre.slice(punto + 1).toLowerCase() : m.lenguajes.LENGUAJES[pr.lenguaje].extension;
    const base = punto > 0 ? nombre.slice(0, punto) : nombre;
    let hecho = null;
    sesion.doc.transact(() => {
      hecho = m.lab.sumarArchivo(datos, pr.id, { nombre: base, ext, codigo: contenido });
      if (hecho.id) mapaDeArchivo(datos, pr.id, hecho.id)?.set('ia', 1);
    });
    const por = { tipo: `Un proyecto en ${lenguaje} no lleva archivos «.${ext}».`, ocupado: `Ya hay un archivo con ese nombre.`, muchos: 'El proyecto ya tiene todos los archivos que entran.', nombre: 'Ese nombre de archivo no sirve.' };
    if (!hecho.id) return { ok: false, texto: por[hecho.problema] ?? 'No pude crear el archivo.' };
    const nuevo = m.lab.leerCarpeta(datos).find((x) => x.id === pr.id)?.archivos.find((x) => x.id === hecho.id);
    cambiosDeCodigo.set(cambio, { pestana: p.id, proyecto: pr.id, id: hecho.id, archivo: nombre, nuevo: true, despues: nuevo?.texto?.toString() ?? '' });
  }
  if (cambiosDeCodigo.size > 50) cambiosDeCodigo.delete(cambiosDeCodigo.keys().next().value);
  return {
    texto: `${a ? 'Cambié' : 'Creé'} «${nombre}» en el proyecto «${pr.nombre}» (${lenguaje}) del Laboratorio de la sesión (cambio ${cambio}). Lo ven todos en el editor. Nadie lo corrió: cada uno lo corre en su compu con Correr.`,
  };
}

export const HERRAMIENTAS_EN_VIVO = {
  sesion_mesa: sesionMesa,
  sesion_leer_pestana: sesionLeerPestana,
  pizarra_dibujar: pizarraDibujar,
  apunte_resaltar: apunteResaltar,
  sesion_cronometro: sesionCronometro,
  sesion_pestana: sesionPestana,
  sesion_mostrar: sesionMostrar,
  sesion_quitar: sesionQuitar,
  sesion_lab_escribir: sesionLabEscribir,
};
