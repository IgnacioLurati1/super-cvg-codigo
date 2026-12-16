// The site's calculators for «Usar Super CVG desde una IA» (lectura.js): the ones whose math lives in a pure function of
// lib/calculadoras run here with what the AI sends, as text, the same way their screens read it. The rest are drawn
// on their screen only, and the list says so. Nothing is computed outside those functions.
import { leerLista } from '../calculadoras/cifras.js';
import { dec } from '../calculadoras/decimales.js';
import { leer as leerDependencias, motor, NIVEL, pasosCierre, pasosClaves, formas, pasosFormas, descomponer } from '../calculadoras/dependencias.js';
import { buscar, desordenado, leerArreglo, leerDato } from '../calculadoras/dicotomica.js';
import { medidas } from '../calculadoras/estadistica.js';
import { CALCULADORAS, calculadoraDe } from '../calculadoras/lista.js';
import { determinante, inversa, leerMatriz, MAX as MAX_MATRIZ, rango, escalonar, textoFr } from '../calculadoras/matrices.js';
import { puntoFijo, pvi, raices } from '../calculadoras/numerico.js';
import { ALGORITMOS as ALGORITMOS_CPU, leerProcesos, planificar, tiempo, usaPrioridad } from '../calculadoras/planificacion.js';
import { tablaVerdad, texto as formulaEnTexto } from '../calculadoras/proposiciones.js';
import { ALGORITMOS as ALGORITMOS_PAGINAS, leerCadena, MAX_MARCOS, reemplazar } from '../calculadoras/reemplazo.js';
import { subdividir } from '../calculadoras/subred.js';

const lista = (items) => items.map((x) => `- ${x}`).join('\n');
const n4 = (x) => (x === null || x === undefined ? '—' : dec(x, 6));
const pct = (x) => (x === null || x === undefined ? '—' : `${dec(x, 4)} %`);
const texto = (v) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');

const FIN_NUMERICO = {
  tolerancia: (f) => `Paró en la iteración ${f.i}: εa quedó por debajo de εs.`,
  raiz: (f) => `En la iteración ${f.i} f dio 0: es la raíz exacta.`,
  max: (f) => `Llegó al tope de ${f.i} iteraciones sin que εa baje de εs.`,
  nan: () => 'La cuenta dejó de dar un número real.',
  plana: () => 'La derivada (o la recta) dio 0 y no corta al eje.',
  lejos: () => 'Los valores se fueron lejos: no converge con esos datos.',
};
const finEnTexto = (fin) => (fin ? (FIN_NUMERICO[fin.tipo] ?? (() => ''))(fin) : '');
const METODOS = { biseccion: 'Bisección', falsa: 'Falsa posición', newton: 'Newton-Raphson', secante: 'Secante', euler: 'Euler', heun: 'Heun', medio: 'Punto medio', rk4: 'Runge-Kutta de cuarto orden' };
const error = (r) => ({ ok: false, texto: `No la pude correr: ${r.error.texto ?? r.error}` });

// ---------- Análisis Numérico ----------
const COLUMNAS_RAICES = {
  biseccion: [['xl', 'xₗ'], ['xu', 'xᵤ'], ['xr', 'xᵣ'], ['fr', 'f(xᵣ)']],
  falsa: [['xl', 'xₗ'], ['xu', 'xᵤ'], ['xr', 'xᵣ'], ['fr', 'f(xᵣ)']],
  newton: [['x', 'xᵢ'], ['fx', 'f(xᵢ)'], ['dx', "f'(xᵢ)"], ['x1', 'xᵢ₊₁']],
  secante: [['xa', 'xᵢ₋₁'], ['xb', 'xᵢ'], ['x1', 'xᵢ₊₁']],
};

function correrRaices(d) {
  const r = raices({ metodo: texto(d.metodo), f: texto(d.f), a: texto(d.a), b: texto(d.b), x0: texto(d.x0), max: texto(d.max) || '20', es: texto(d.es), verdadero: texto(d.verdadero) });
  if (r.error) return error(r);
  const columnas = COLUMNAS_RAICES[r.metodo];
  const filas = r.filas.map((f) => `${f.i}: ${columnas.map(([k, nombre]) => `${nombre} = ${n4(f[k])}`).join(', ')}, εa = ${pct(f.ea)}${f.et === null ? '' : `, εt = ${pct(f.et)}`}`);
  return { texto: `Método: ${METODOS[r.metodo]}.\n${lista(filas)}\n${finEnTexto(r.fin)}\nRaíz: ${n4(r.raiz)} (f = ${n4(r.fRaiz)}).` };
}

function correrPuntoFijo(d) {
  const r = puntoFijo({ g: texto(d.g), x0: texto(d.x0), max: texto(d.max) || '20', es: texto(d.es), verdadero: texto(d.verdadero) });
  if (r.error) return error(r);
  const filas = r.filas.map((f) => `${f.i}: x = ${n4(f.x)}, εa = ${pct(f.ea)}${f.et === null ? '' : `, εt = ${pct(f.et)}`}`);
  const converge = r.pendiente < 1 ? `|g'(x)| = ${n4(r.pendiente)} < 1 cerca del resultado: converge.` : `|g'(x)| = ${n4(r.pendiente)} ≥ 1 cerca del resultado: no se asegura que converja.`;
  return { texto: `${lista(filas)}\n${finEnTexto(r.fin)}\nResultado: x = ${n4(r.x)}. ${converge}` };
}

function correrPvi(d) {
  const r = pvi({ metodo: texto(d.metodo), f: texto(d.f), x0: texto(d.x0), y0: texto(d.y0), h: texto(d.h), xf: texto(d.xf), exacta: texto(d.exacta) });
  if (r.error) return error(r);
  const ks = (p) => ['k1', 'k2', 'k3', 'k4'].filter((k) => p[k] !== undefined).map((k) => `${k} = ${n4(p[k])}`).join(', ');
  const pasos = r.pasos.map((p) => `x = ${n4(p.x)} → ${n4(p.x1)}: ${ks(p)}, y = ${n4(p.y1)}${p.yv === undefined ? '' : `, y verdadero = ${n4(p.yv)}, εt = ${pct(p.et)}`}`);
  return { texto: `Método: ${METODOS[r.metodo]}, h = ${n4(r.h)}.\n${lista(pasos)}\n${r.fin ? 'La cuenta dejó de dar un número real.\n' : ''}y(${n4(r.x)}) ≈ ${n4(r.y)}.` };
}

// ---------- Álgebra ----------
const filasDeMatriz = (M) => M.map((f) => `[${f.map(textoFr).join('  ')}]`).join('\n');

function correrMatriz(d) {
  const filas = texto(d.matriz).split(/[;\n]+/).map((f) => f.trim()).filter(Boolean).map((f) => f.split(/[\s,]+/).filter(Boolean));
  if (!filas.length) return { ok: false, texto: 'Falta la matriz, por filas separadas con «;»: «1 2; 3 4».' };
  if (filas.length > MAX_MATRIZ || filas.some((f) => f.length > MAX_MATRIZ)) return { ok: false, texto: `Entran matrices de hasta ${MAX_MATRIZ} × ${MAX_MATRIZ}.` };
  if (filas.some((f) => f.length !== filas[0].length)) return { ok: false, texto: 'Todas las filas tienen que tener la misma cantidad de números.' };
  const leida = leerMatriz(filas);
  if (leida.error) return { ok: false, texto: `«${leida.error.texto}» (fila ${leida.error.fila + 1}, columna ${leida.error.columna + 1}) no es un número ni una fracción.` };
  const M = leida.matriz;
  const operacion = texto(d.operacion) || 'determinante';
  const cuadrada = M.length === M[0].length;
  if (operacion === 'determinante') {
    if (!cuadrada) return { ok: false, texto: 'El determinante es de matrices cuadradas.' };
    const r = determinante(M);
    return { texto: `Triangulada por filas (${r.cambios} cambios de fila):\n${filasDeMatriz(r.final)}\nDeterminante: ${textoFr(r.valor)}.` };
  }
  if (operacion === 'inversa') {
    if (!cuadrada) return { ok: false, texto: 'La inversa es de matrices cuadradas.' };
    const r = inversa(M);
    return r.existe ? { texto: `Inversa, por Gauss-Jordan sobre [A | I]:\n${filasDeMatriz(r.valor)}` } : { texto: `No tiene inversa: su rango es ${r.rango}, menor que ${M.length}.` };
  }
  if (operacion === 'rango') return { texto: `Rango: ${rango(M).valor}.` };
  if (operacion === 'escalonada' || operacion === 'reducida') {
    const r = escalonar(M, { reducida: operacion === 'reducida' });
    return { texto: `${operacion === 'reducida' ? 'Escalonada reducida' : 'Escalonada'}:\n${filasDeMatriz(r.matriz)}\nRango: ${r.rango}.` };
  }
  return { ok: false, texto: 'La operación es «determinante», «inversa», «rango», «escalonada» o «reducida».' };
}

// ---------- Lógica ----------
function correrTablaVerdad(d) {
  let r;
  try {
    r = tablaVerdad(texto(d.formula));
  } catch (e) {
    return { ok: false, texto: `No la pude leer: ${e.message}` };
  }
  const notacion = texto(d.notacion) === 'ia' ? 'ia' : 'logica';
  const V = notacion === 'ia' ? 'T' : 'V';
  const encabezado = [...r.variables, ...r.columnas.map((c) => formulaEnTexto(c.nodo, notacion))].join(' | ');
  const filas = r.asignaciones.map((a, i) => [...r.variables.map((v) => (a[v] ? V : 'F')), ...r.columnas.map((c) => (c.vals[i] ? V : 'F'))].join(' | '));
  const clase = { tautologia: 'Es una tautología.', contradiccion: 'Es una contradicción.', contingente: 'Es contingente.' }[r.clase];
  return { texto: `${encabezado}\n${filas.join('\n')}\n${clase} Da ${V} en ${r.verdaderas} de ${r.asignaciones.length} filas.` };
}

// ---------- Bases de Datos ----------
function dependenciasDe(d, conjunto = '') {
  const leido = leerDependencias(texto(d.relacion), texto(d.df), conjunto);
  if (leido.error) return { error: `${leido.error} (en ${leido.campo === 'df' ? 'las dependencias' : leido.campo === 'conjunto' ? 'el conjunto' : 'la relación'})` };
  const e = motor(leido.rel.attrs, leido.dfs);
  return { ...leido, e, claves: pasosClaves(e, leido.dfs) };
}

function correrClaves(d) {
  const r = dependenciasDe(d, texto(d.conjunto));
  if (r.error) return { ok: false, texto: r.error };
  const { e, claves: k } = r;
  const partes = [
    `Ningún atributo los determina (van en toda clave): ${k.nucleo ? e.conj(k.nucleo) : 'ninguno'}.`,
    `Solo a la derecha (no van en ninguna clave): ${k.soloDer ? e.conj(k.soloDer) : 'ninguno'}.`,
    k.directa ? '' : lista(k.pruebas.map((p) => `${e.conj(p.m)}⁺ = ${e.conj(p.c)}${p.clave ? ': es clave' : ''}`)),
    `Claves candidatas: ${k.ks.map(e.conj).join(', ')}. Atributos primos: ${e.conj(k.primos)}. No clave: ${k.noClave ? e.conj(k.noClave) : 'ninguno'}.`,
  ];
  if (r.X) {
    const c = pasosCierre(e, r.dfs, r.X);
    partes.push(`Cierre de ${e.conj(r.X)}:\n${lista(c.pasos.map((p) => `por ${e.df(p.d)} suma ${e.lista(p.suma)}: ${e.conj(p.queda)}`))}\n${e.conj(r.X)}⁺ = ${e.conj(c.c)}.${c.superclave ? (c.candidata ? ' Es clave candidata.' : ` Es superclave, pero le sobra ${c.sobra}.`) : ' No es superclave.'}`);
  }
  return { texto: partes.filter(Boolean).join('\n') };
}

function correrNormalizacion(d) {
  const r = dependenciasDe(d);
  if (r.error) return { ok: false, texto: r.error };
  const { e, dfs, rel, claves } = r;
  const cp = claves.ks.find((k) => e.lista(k) === texto(d.cp).split(/[\s,]+/).filter(Boolean).join(', ')) ?? claves.ks[0];
  const f = formas(e, dfs, claves.ks);
  const partes = [
    `Claves candidatas: ${claves.ks.map(e.conj).join(', ')}. CP: ${e.det(cp)}.`,
    lista(pasosFormas(e, f, cp).map((x) => `${x.forma}: ${x.cumple ? 'cumple' : 'no cumple'}. ${x.texto}`)),
    NIVEL[f.nivel],
  ];
  if (f.nivel < 3) {
    const desc = descomponer(e, dfs, rel, cp, f);
    partes.push(`Descomposición:\n${lista(desc.pasos.map((p) => p.texto))}`);
    partes.push(`Tablas:\n${lista(desc.tablas.map((T) => `${T.nombre}(${T.orden.join(', ')}), CP ${T.claves.join(', ')}${T.cfs.length ? `, CF ${T.cfs.map((cf) => `${e.lista(cf.attrs)} a ${cf.ref}`).join('; ')}` : ''}${T.noBC ? ' (no llega a FNBC)' : ''}`))}`);
  }
  return { texto: partes.join('\n') };
}

// ---------- Algoritmos ----------
function correrDicotomica(d) {
  const a = leerArreglo(texto(d.arreglo));
  if (a.error) return { ok: false, texto: a.error };
  const fuera = desordenado(a.v);
  if (fuera >= 0) return { ok: false, texto: `El arreglo no está ordenado: ${a.v[fuera]} va antes que ${a.v[fuera + 1]}. La búsqueda dicotómica pide un arreglo ordenado.` };
  const dato = leerDato(texto(d.dato), a.numeros);
  if (dato.error) return { ok: false, texto: dato.error };
  const base = texto(d.desde) === '1' ? 1 : 0;
  const r = buscar(a.v, dato.dato, base);
  const pasos = r.pasos.map((p) => (p.medio === null ? `comienzo = ${p.comienzo}, fin = ${p.fin}: comienzo > fin, no está` : `comienzo = ${p.comienzo}, fin = ${p.fin}, medio = ${p.medio}, V[medio] = ${p.valor}: ${{ encontrado: 'es el dato', menor: 'el dato es menor, fin = medio − 1', mayor: 'el dato es mayor, comienzo = medio + 1' }[p.sigue]}`));
  return { texto: `Posiciones desde ${base}.\n${lista(pasos)}\nDevuelve ${r.posicion}, con ${r.comparaciones} comparaciones.` };
}

// ---------- Probabilidad y Estadística ----------
function correrMedidas(d) {
  const r = leerLista(texto(d.datos), 2000);
  if (r.error) return { ok: false, texto: r.vacia ? 'Faltan los datos.' : r.error };
  if (r.numeros.length < 2) return { ok: false, texto: 'Hacen falta por lo menos 2 datos.' };
  const m = medidas(r.numeros);
  return {
    texto: [
      `n = ${m.n}. Ordenados: ${m.orden.map(n4).join(' ')}.`,
      `Media ${n4(m.media)}. Mediana ${n4(m.mediana)}. Moda ${m.modas.length ? m.modas.map(n4).join(', ') : 'no hay'}.`,
      `Varianza muestral (n − 1) ${n4(m.s2)}. Desvío ${n4(m.s)}. Rango ${n4(m.rango)} (de ${n4(m.min)} a ${n4(m.max)}). Coeficiente de variación ${Number.isFinite(m.cv) ? pct(m.cv * 100) : 'no se calcula con media 0'}.`,
    ].join('\n'),
  };
}

// ---------- Redes de Datos ----------
function correrSubred(d) {
  const pide = { subredes: 'c', hosts: 'h', bits: 'n' }[texto(d.pide)] ?? null;
  if (!pide) return { ok: false, texto: '«pide» es «subredes», «hosts» o «bits».' };
  const r = subdividir(texto(d.red), pide, texto(d.cantidad));
  if (r.error) return { ok: false, texto: r.error };
  const fila = (f) => `subred ${f.i}: red ${f.red}, hosts de ${f.primera} a ${f.ultima}, broadcast ${f.broadcast}`;
  return {
    texto: [
      `N = ${r.N} bits de subred, M = ${r.M} bits de host. Prefijo nuevo /${r.p2}. Salto ${r.salto} en el ${['primer', 'segundo', 'tercer', 'cuarto'][r.octeto]} octeto.`,
      `${r.cantidad} subredes de ${r.hosts} hosts cada una.`,
      lista([...r.filas.map(fila), ...(r.ultima ? ['…', fila(r.ultima)] : [])]),
    ].join('\n'),
  };
}

// ---------- Sistemas Operativos ----------
function correrPlanificacion(d) {
  const alg = Object.hasOwn(ALGORITMOS_CPU, texto(d.algoritmo)) ? texto(d.algoritmo) : null;
  if (!alg) return { ok: false, texto: `«algoritmo» es uno de: ${Object.keys(ALGORITMOS_CPU).join(', ')}.` };
  const filas = (Array.isArray(d.procesos) ? d.procesos : []).slice(0, 13).map((p) => ({ nombre: texto(p?.nombre), llegada: texto(p?.llegada), rafaga: texto(p?.rafaga), prioridad: texto(p?.prioridad) }));
  if (!filas.length) return { ok: false, texto: 'Faltan los procesos: [{ nombre, llegada, rafaga, prioridad }].' };
  const leido = leerProcesos(filas, { alg, quantum: texto(d.quantum) });
  if (leido.error) return { ok: false, texto: leido.error.texto };
  const { P, quantum } = leido;
  const r = planificar(P, alg, { quantum, chicoEsMas: d.chico_es_mas !== false });
  const gantt = r.tramos.map((t) => `${P[t.i].nombre} de ${tiempo(t.a)} a ${tiempo(t.b)}`).join(', ');
  return {
    texto: [
      `${ALGORITMOS_CPU[alg]}${alg === 'rr' ? `, quantum ${tiempo(quantum)}` : ''}${usaPrioridad(alg) ? `, ${d.chico_es_mas === false ? 'el número más grande' : 'el número más chico'} es la prioridad más alta` : ''}.`,
      `CPU: ${gantt}.`,
      lista(P.map((p, i) => `${p.nombre}: termina en ${tiempo(r.fin[i])}, retorno ${tiempo(r.retorno[i])}, espera ${tiempo(r.espera[i])}`)),
      `Espera promedio ${tiempo(r.esperaPromedio)}. Retorno promedio ${tiempo(r.retornoPromedio)}.`,
    ].join('\n'),
  };
}

function correrReemplazo(d) {
  const alg = Object.hasOwn(ALGORITMOS_PAGINAS, texto(d.algoritmo)) ? texto(d.algoritmo) : null;
  if (!alg) return { ok: false, texto: `«algoritmo» es uno de: ${Object.keys(ALGORITMOS_PAGINAS).join(', ')}.` };
  const c = leerCadena(texto(d.referencias));
  if (c.error) return { ok: false, texto: c.error };
  const m = Number(texto(d.marcos));
  if (!Number.isInteger(m) || m < 1 || m > MAX_MARCOS) return { ok: false, texto: `«marcos» va de 1 a ${MAX_MARCOS}.` };
  const r = reemplazar(c.refs, m, alg);
  const pasos = r.pasos.map((p) => `${p.pagina}: [${p.marcos.map((x) => x ?? '·').join(' ')}]${p.fallo ? ` fallo${p.sale === null || p.sale === undefined ? '' : `, sale ${p.sale}`}` : ''}`);
  return { texto: `${ALGORITMOS_PAGINAS[alg]} con ${m} marcos.\n${lista(pasos)}\n${r.fallos} fallos de página en ${c.refs.length} referencias.` };
}

/** What each calculator that runs here takes in `datos`, for the AI, and how it runs. Every value goes as text. */
export const CORREN = {
  raices: { datos: 'metodo (biseccion, falsa, newton o secante), f (de x, como «x^3 - x - 2»), a y b (intervalo, o x₋₁ y x₀ en secante), x0 (en newton), max (iteraciones, hasta 50), es (εs en %, opcional), verdadero (opcional)', correr: correrRaices },
  'punto-fijo': { datos: 'g (de x), x0, max, es (εs en %, opcional), verdadero (opcional)', correr: correrPuntoFijo },
  pvi: { datos: 'metodo (euler, heun, medio o rk4), f (de x e y), x0, y0, h, xf, exacta (y de x, opcional)', correr: correrPvi },
  matriz: { datos: `matriz (filas con «;», hasta ${MAX_MATRIZ} × ${MAX_MATRIZ}, admite fracciones: «1 2; 3 4»), operacion (determinante, inversa, rango, escalonada o reducida)`, correr: correrMatriz },
  'tabla-verdad': { datos: 'formula (con ~, ^, v, ->, <->, como «(p -> q) ^ ~q»), notacion (logica o ia, opcional)', correr: correrTablaVerdad },
  claves: { datos: 'relacion («R(a, b, c, d)»), df (una por renglón o separadas con «;»: «a -> b; b -> c»), conjunto (opcional, para su cierre)', correr: correrClaves },
  normalizacion: { datos: 'relacion, df (como en claves), cp (opcional, la clave primaria elegida: «a, b»)', correr: correrNormalizacion },
  dicotomica: { datos: 'arreglo (ordenado, separado con espacios, comas o «;»), dato, desde (0 o 1, la primera posición)', correr: correrDicotomica },
  medidas: { datos: 'datos (números separados con espacios o «;»; se puede escribir 3,5)', correr: correrMedidas },
  subred: { datos: 'red («192.168.1.0/24» o con su máscara), pide (subredes, hosts o bits), cantidad', correr: correrSubred },
  planificacion: { datos: 'algoritmo (fcfs, sjf, srtn, rr, prio o prioa), procesos (lista de { nombre, llegada, rafaga, prioridad }), quantum (en rr), chico_es_mas (true si el número más chico es la prioridad más alta)', correr: correrPlanificacion },
  'reemplazo-paginas': { datos: 'referencias («7 0 1 2 0 3»), marcos, algoritmo (fifo, lru, opt, seg o reloj)', correr: correrReemplazo },
};

export { CALCULADORAS, calculadoraDe };
