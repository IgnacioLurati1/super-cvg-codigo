// What an AI draws on a live session's Pizarra (ia/enVivo.js, `pizarra_dibujar`): it says what goes (a title, text, a
// formula, a list, a table, a scheme of boxes and arrows, free figures) and this lays it out, one block under the
// other: sizes from the letters, nothing on top of anything, the same margins everywhere. Only the elements of
// pizarra.js come out (text, rect, elipse, linea, flecha, and a plain line as a stroke with `r`), with coordinates of
// the board and colors as a number of its palette. Pure: who calls places it and writes it.
import { MAX_TEXTO, TAMANOS } from '../enVivo/pizarra.js';

// The sizes of the Pizarra: chica (18), mediana (28), grande (44).
const CHICA = 0;
const MEDIANA = 1;
const ALTO_LINEA = 1.25;
// Measured from the baseline: how much a line takes above (capitals) and below (descenders), in letter sizes.
const SUBE = 0.74;
const BAJA = 0.22;
export const ANCHO_TEXTO = 620;
const ENTRE_BLOQUES = 44;
export const MAX_BLOQUES = 12;
export const MAX_NODOS = 30;
export const MAX_FLECHAS = 60;
export const MAX_ELEMENTOS_DIBUJO = 600;
const MAX_FILAS = 30;
const MAX_COLUMNAS = 8;
const MAX_LADO_FIGURAS = 1600;
const MAX_PUNTOS = 400;

// eslint-disable-next-line no-control-regex
const limpio = (v, max = 2000) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').slice(0, max) : '');
const color = (v, otro) => (Number.isInteger(v) && v >= 0 && v < 6 ? v : otro);
const tamano = (v, otro) => ({ chica: 0, mediana: 1, grande: 2 }[v] ?? otro);
const r1 = (n) => Math.round(n * 10) / 10;

/** The width of a line in Barlow semibold, as the Pizarra writes it: measured in the browser, estimated elsewhere. */
export function medidorDeLetras() {
  let ctx = null;
  try {
    if (typeof OffscreenCanvas !== 'undefined') ctx = new OffscreenCanvas(1, 1).getContext('2d');
  } catch {
    ctx = null;
  }
  return (texto, tam) => {
    // The estimate is the board's own (pizarra.js `caja`): it never comes short.
    const estimado = texto.length * tam * 0.56;
    if (!ctx) return estimado;
    ctx.font = `600 ${tam}px Barlow, system-ui, sans-serif`;
    const w = ctx.measureText(texto).width;
    return w > 0 ? w : estimado;
  };
}

// ---------- Formulas: what an AI writes in LaTeX, as the letters the board has ----------

const SIMBOLOS = {
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ', phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  cdot: '·', times: '×', div: '÷', pm: '±', mp: '∓', leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠', approx: '≈', equiv: '≡', sim: '∼', propto: '∝',
  infty: '∞', partial: '∂', nabla: '∇', int: '∫', iint: '∬', oint: '∮', sum: 'Σ', prod: 'Π', sqrt: '√', degree: '°', circ: '∘',
  to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', iff: '⇔', implies: '⇒', mapsto: '↦', uparrow: '↑', downarrow: '↓',
  in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', supset: '⊃', cup: '∪', cap: '∩', emptyset: '∅', forall: '∀', exists: '∃', neg: '¬', land: '∧', wedge: '∧', lor: '∨', vee: '∨', oplus: '⊕',
  ldots: '…', cdots: '⋯', dots: '…', angle: '∠', perp: '⊥', parallel: '∥', hbar: 'ħ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ', mathbb: '',
  quad: '\u2003', qquad: '\u2003\u2003', ',': ' ', ';': ' ', '!': '', left: '', right: '', displaystyle: '', limits: '',
  sin: 'sin', cos: 'cos', tan: 'tan', log: 'log', ln: 'ln', exp: 'exp', lim: 'lim', max: 'máx', min: 'mín', det: 'det',
};
const ARRIBA = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', i: 'ⁱ', x: 'ˣ', y: 'ʸ', a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', k: 'ᵏ', m: 'ᵐ', t: 'ᵗ', T: 'ᵀ', '*': '*', '′': '′' };
const ABAJO = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', '=': '₌', '(': '₍', ')': '₎', a: 'ₐ', e: 'ₑ', o: 'ₒ', x: 'ₓ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', n: 'ₙ', m: 'ₘ', p: 'ₚ', s: 'ₛ', t: 'ₜ', r: 'ᵣ', u: 'ᵤ', v: 'ᵥ' };

// What is between braces from `i` (on the «{»): [content, index after the «}»].
function entreLlaves(s, i) {
  if (s[i] === '\\') {
    const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i));
    return [m?.[0] ?? '\\', i + (m?.[0].length ?? 1)];
  }
  if (s[i] !== '{') return [s[i] ?? '', i + 1];
  let hondo = 0;
  for (let j = i; j < s.length; j += 1) {
    if (s[j] === '{') hondo += 1;
    else if (s[j] === '}' && (hondo -= 1) === 0) return [s.slice(i + 1, j), j + 1];
  }
  return [s.slice(i + 1), s.length];
}

const conTabla = (t, tabla, marca) => ([...t].every((c) => tabla[c] !== undefined) ? [...t].map((c) => tabla[c]).join('') : [...t].length === 1 ? `${marca}${t}` : `${marca}(${t})`);
// Signs that go with a space on each side, as LaTeX puts them.
const ENTRE = new Set(['cdot', 'times', 'div', 'pm', 'mp', 'leq', 'le', 'geq', 'ge', 'neq', 'ne', 'approx', 'equiv', 'sim', 'propto', 'to', 'rightarrow', 'leftarrow', 'Rightarrow', 'Leftarrow', 'Leftrightarrow', 'iff', 'implies', 'mapsto', 'in', 'notin', 'subset', 'subseteq', 'supset', 'cup', 'cap', 'land', 'wedge', 'lor', 'vee', 'oplus', 'circ']);
// Parentheses only around what has a sign or a space inside: «x²/2», «(a+b)/2».
const agrupar = (t) => (!/[\s+\-−·×/=<>≤≥±]/.test(t) || /^\(.*\)$/.test(t) ? t : `(${t})`);

/** A formula in LaTeX (or already in letters) as the board writes it: «\frac{a}{b}» is «a/b», «x^2» is «x²», «\alpha» is
 * «α». What it doesn't know stays as it was. */
export function formulaEnLetras(tex) {
  const s = limpio(tex, 600).replace(/^\s*\$+|\$+\s*$/g, '').replace(/\\\(|\\\)|\\\[|\\\]/g, '');
  let salida = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(s.slice(i));
      const nombre = m?.[1] ?? '';
      i += 1 + nombre.length;
      if (nombre === 'frac' || nombre === 'dfrac' || nombre === 'tfrac') {
        const [arriba, j] = entreLlaves(s, i);
        const [abajo, k] = entreLlaves(s, j);
        i = k;
        salida += `${agrupar(formulaEnLetras(arriba))}/${agrupar(formulaEnLetras(abajo))}`;
      } else if (nombre === 'sqrt') {
        const [dentro, j] = entreLlaves(s, i);
        i = j;
        salida += `√${agrupar(formulaEnLetras(dentro))}`;
      } else if (['text', 'mathrm', 'mathbf', 'mathit', 'operatorname', 'vec', 'overline', 'hat', 'bar', 'mathcal'].includes(nombre)) {
        const [dentro, j] = entreLlaves(s, i);
        i = j;
        const t = formulaEnLetras(dentro);
        salida += nombre === 'vec' ? `${t}⃗` : nombre === 'overline' || nombre === 'bar' ? `${t}̅` : nombre === 'hat' ? `${t}̂` : t;
      } else if (nombre === 'mathbb') {
        const [dentro, j] = entreLlaves(s, i);
        i = j;
        salida += { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ' }[dentro] ?? dentro;
      } else if (/^[A-Za-z]+$/.test(nombre)) {
        // A command's name ends at the space after it, which LaTeX doesn't write before a letter («\\Delta T» is «ΔT»).
        let j = i;
        while (s[j] === ' ') j += 1;
        if (/[\p{L}\p{N}]/u.test(s[j] ?? '')) i = j;
        const signo = SIMBOLOS[nombre] ?? nombre;
        salida += ENTRE.has(nombre) ? ` ${signo} ` : signo;
      } else {
        salida += nombre === '\\' ? ' ' : SIMBOLOS[nombre] ?? nombre;
      }
    } else if (c === '^' || c === '_') {
      const [dentro, j] = entreLlaves(s, i + 1);
      i = j;
      const t = formulaEnLetras(dentro);
      salida += conTabla(t, c === '^' ? ARRIBA : ABAJO, c);
    } else if (c === '{' || c === '}') {
      i += 1;
    } else {
      salida += c;
      i += 1;
    }
  }
  return salida.replace(/[ \t]+/g, ' ').trim();
}

/** Any text an AI writes: what goes between $ is a formula; without $, a text with ^, _ or a \command is one whole.
 * The rest stays as it is. */
export function conFormulas(texto) {
  const t = limpio(texto);
  if (t.includes('$')) return t.split(/(\$[^$\n]+\$)/).map((x) => (/^\$[^$]+\$$/.test(x) ? formulaEnLetras(x) : x)).join('');
  // An underscore inside a name (snake_case) is not an index: only before a digit, a brace or a lone letter.
  return /\\[A-Za-z]|[\w)}]\^[\w{(\\]|[\w)}]_(\d|\{|[A-Za-z](?![A-Za-z]))/.test(t) ? t.split('\n').map(formulaEnLetras).join('\n') : t;
}

// ---------- Text ----------

/** Lines of a text no wider than `ancho` at size `tam`, cut between words (a word wider than that, inside it). */
export function renglones(texto, ancho, tam, medir) {
  const salida = [];
  for (const parrafo of conFormulas(texto).split('\n')) {
    const palabras = parrafo.split(/ +/).filter(Boolean);
    if (!palabras.length) {
      salida.push('');
      continue;
    }
    let linea = '';
    for (let palabra of palabras) {
      while (medir(palabra, tam) > ancho && palabra.length > 1) {
        // A word that doesn't fit alone goes in pieces.
        let corte = palabra.length - 1;
        while (corte > 1 && medir(palabra.slice(0, corte), tam) > ancho) corte -= 1;
        if (linea) salida.push(linea);
        salida.push(palabra.slice(0, corte));
        linea = '';
        palabra = palabra.slice(corte);
      }
      const junto = linea ? `${linea} ${palabra}` : palabra;
      if (!linea || medir(junto, tam) <= ancho) linea = junto;
      else {
        salida.push(linea);
        linea = palabra;
      }
    }
    salida.push(linea);
  }
  while (salida.length && !salida.at(-1)) salida.pop();
  return salida;
}

// The height lines take, from the top of the first capital to the bottom of the last descender.
const altoDe = (n, tam) => (n ? (n - 1) * TAMANOS[tam] * ALTO_LINEA + (SUBE + BAJA) * TAMANOS[tam] : 0);

// Text elements for some lines whose first capital starts at `arriba`: as few as the board's top lets (MAX_TEXTO).
function textos(lineas, x, arriba, tam, c) {
  const els = [];
  const t = TAMANOS[tam];
  let grupo = [];
  let desde = 0;
  const cerrar = (hasta) => {
    const s = grupo.join('\n');
    if (s.trim()) els.push({ t: 'texto', x: r1(x), y: r1(arriba + SUBE * t + desde * t * ALTO_LINEA), s, tam, c });
    grupo = [];
    desde = hasta;
  };
  lineas.forEach((l, i) => {
    if (grupo.length && [...grupo, l].join('\n').length > MAX_TEXTO) cerrar(i);
    grupo.push(l || ' ');
  });
  if (grupo.length) cerrar(lineas.length);
  return els;
}

// One line centered on `cx`, its capitals from `arriba`.
const centrada = (l, cx, arriba, tam, c, medir) => ({ t: 'texto', x: r1(cx - medir(l, TAMANOS[tam]) / 2), y: r1(arriba + SUBE * TAMANOS[tam]), s: l, tam, c });

// ---------- Each kind of block, laid out from (0, 0): { els, ancho, alto } ----------

function bloqueTexto(b, medir, { tam = tamano(b.tamano, CHICA), c = color(b.color, 0), ancho = ANCHO_TEXTO } = {}) {
  const lineas = renglones(b.texto, ancho, TAMANOS[tam], medir);
  const anchoReal = Math.max(0, ...lineas.map((l) => medir(l, TAMANOS[tam])));
  return { els: textos(lineas, 0, 0, tam, c), ancho: anchoReal, alto: altoDe(lineas.length, tam) };
}

function bloqueFormula(b, medir) {
  const tam = tamano(b.tamano, MEDIANA);
  const letras = formulaEnLetras(b.texto);
  return bloqueTexto({ texto: letras }, medir, { tam, c: color(b.color, 0), ancho: ANCHO_TEXTO * 1.4 });
}

function bloqueLista(b, medir) {
  const items = (Array.isArray(b.items) ? b.items : []).map((x) => limpio(x, 600).trim()).filter(Boolean).slice(0, 20);
  const tam = tamano(b.tamano, CHICA);
  const t = TAMANOS[tam];
  const c = color(b.color, 0);
  const marcas = items.map((_, i) => (b.numerada ? `${i + 1}.` : '•'));
  const sangria = Math.max(...marcas.map((m) => medir(m, t)), 0) + t * 0.6;
  const els = [];
  let y = 0;
  let ancho = 0;
  items.forEach((item, i) => {
    const lineas = renglones(item, ANCHO_TEXTO - sangria, t, medir);
    els.push({ t: 'texto', x: 0, y: r1(y + SUBE * t), s: marcas[i], tam, c: 1 });
    els.push(...textos(lineas, sangria, y, tam, c));
    ancho = Math.max(ancho, sangria + Math.max(...lineas.map((l) => medir(l, t))));
    y += altoDe(lineas.length, tam) + t * 0.65;
  });
  return { els, ancho, alto: Math.max(0, y - t * 0.65) };
}

function bloqueTabla(b, medir) {
  const columnas = (Array.isArray(b.columnas) ? b.columnas : []).slice(0, MAX_COLUMNAS).map((x) => limpio(x, 120).trim());
  const n = Math.max(columnas.length, ...(Array.isArray(b.filas) ? b.filas : []).slice(0, MAX_FILAS).map((f) => (Array.isArray(f) ? Math.min(f.length, MAX_COLUMNAS) : 0)), 0);
  if (!n) return { els: [], ancho: 0, alto: 0 };
  const filas = (Array.isArray(b.filas) ? b.filas : []).slice(0, MAX_FILAS).map((f) => Array.from({ length: n }, (_, i) => limpio(Array.isArray(f) ? f[i] ?? '' : '', 200).trim()));
  const cabeza = columnas.some(Boolean) ? [Array.from({ length: n }, (_, i) => columnas[i] ?? '')] : [];
  const todas = [...cabeza, ...filas];
  const t = TAMANOS[CHICA];
  const [px, py] = [14, 10];
  const maxCelda = Math.max(120, Math.min(260, 1100 / n));
  const partidas = todas.map((f) => f.map((celda) => renglones(celda, maxCelda, t, medir)));
  const anchos = Array.from({ length: n }, (_, i) => Math.max(40, ...partidas.map((f) => Math.max(0, ...f[i].map((l) => medir(l, t))))) + 2 * px);
  const altos = partidas.map((f) => Math.max(1, ...f.map((ls) => ls.length)) * t * ALTO_LINEA - t * (ALTO_LINEA - SUBE - BAJA) + 2 * py);
  const ancho = anchos.reduce((a, b2) => a + b2, 0);
  const alto = altos.reduce((a, b2) => a + b2, 0);
  const els = [{ t: 'rect', x1: 0, y1: 0, x2: r1(ancho), y2: r1(alto), c: 0, g: 0 }];
  let y = 0;
  altos.forEach((h, f) => {
    let x = 0;
    anchos.forEach((w, i) => {
      els.push(...textos(partidas[f][i], x + px, y + py, CHICA, cabeza.length && f === 0 ? color(b.color, 1) : 0));
      x += w;
    });
    y += h;
    // Under the header, a thicker line.
    if (f < altos.length - 1) els.push({ t: 'linea', x1: 0, y1: r1(y), x2: r1(ancho), y2: r1(y), c: 0, g: cabeza.length && f === 0 ? 1 : 0 });
  });
  let x = 0;
  anchos.slice(0, -1).forEach((w) => {
    x += w;
    els.push({ t: 'linea', x1: r1(x), y1: 0, x2: r1(x), y2: r1(alto), c: 0, g: 0 });
  });
  return { els, ancho, alto };
}

// Whether a segment crosses a box (inflated by `m`): Liang–Barsky.
function cruza([x1, y1, x2, y2], [bx, by, bw, bh], m = 6) {
  let [t0, t1] = [0, 1];
  const dx = x2 - x1;
  const dy = y2 - y1;
  for (const [p, q] of [[-dx, x1 - (bx - m)], [dx, bx + bw + m - x1], [-dy, y1 - (by - m)], [dy, by + bh + m - y1]]) {
    if (p === 0) {
      if (q < 0) return false;
    } else {
      const r = q / p;
      if (p < 0) t0 = Math.max(t0, r);
      else t1 = Math.min(t1, r);
      if (t0 > t1) return false;
    }
  }
  return true;
}

/**
 * A scheme: boxes joined by arrows, in layers along `direccion` ('abajo' or 'derecha'). Each node goes one layer after
 * the furthest that points to it; within a layer, near the ones it is joined to. An arrow that would cross a box goes
 * around, and one that goes back (a loop) goes around by the side.
 */
function bloqueEsquema(b, medir) {
  const crudos = (Array.isArray(b.nodos) ? b.nodos : []).slice(0, MAX_NODOS);
  const nodos = [];
  const porId = new Map();
  for (const n of crudos) {
    const id = limpio(String(n?.id ?? ''), 40).trim();
    const texto = limpio(n?.texto, 160).trim();
    if (!id || !texto || porId.has(id)) continue;
    const nodo = { id, texto, forma: ['caja', 'ovalo', 'texto'].includes(n.forma) ? n.forma : 'caja', c: color(n.color, 1), i: nodos.length };
    nodos.push(nodo);
    porId.set(id, nodo);
  }
  if (!nodos.length) return { els: [], ancho: 0, alto: 0, faltan: [] };
  const flechas = [];
  const faltan = [];
  for (const f of (Array.isArray(b.flechas) ? b.flechas : []).slice(0, MAX_FLECHAS)) {
    const de = porId.get(limpio(String(f?.de ?? ''), 40).trim());
    const a = porId.get(limpio(String(f?.a ?? ''), 40).trim());
    if (!de || !a || de === a) {
      faltan.push(`${f?.de ?? '?'} → ${f?.a ?? '?'}`);
      continue;
    }
    flechas.push({ de, a, texto: limpio(f.texto, 40).trim() });
  }
  const abajo = b.direccion !== 'derecha';
  const t = TAMANOS[CHICA];

  // Sizes: the text in lines of at most ~22 letters, with room around.
  for (const n of nodos) {
    n.lineas = renglones(n.texto, 200, t, medir);
    const w = Math.max(...n.lineas.map((l) => medir(l, t)));
    const extra = n.forma === 'ovalo' ? 1.3 : 1;
    n.w = Math.max(96, (w + 32) * extra);
    n.h = Math.max(44, (altoDe(n.lineas.length, CHICA) + 24) * (n.forma === 'ovalo' ? 1.25 : 1));
  }

  // Layers: the longest way from a start, without the arrows that close a loop.
  const salen = new Map(nodos.map((n) => [n, []]));
  flechas.forEach((f) => salen.get(f.de).push(f));
  const estado = new Map();
  const vuelta = new Set();
  const recorrer = (n) => {
    estado.set(n, 1);
    for (const f of salen.get(n)) {
      if (estado.get(f.a) === 1) vuelta.add(f);
      else if (!estado.has(f.a)) recorrer(f.a);
    }
    estado.set(n, 2);
  };
  const llegan = new Set(flechas.map((f) => f.a));
  nodos.filter((n) => !llegan.has(n)).concat(nodos).forEach((n) => !estado.has(n) && recorrer(n));
  const adelante = flechas.filter((f) => !vuelta.has(f));
  nodos.forEach((n) => {
    n.capa = 0;
  });
  for (let k = 0; k < nodos.length; k += 1) {
    let cambio = false;
    for (const f of adelante) {
      if (f.a.capa < f.de.capa + 1) {
        f.a.capa = f.de.capa + 1;
        cambio = true;
      }
    }
    if (!cambio) break;
  }
  const capas = [];
  nodos.forEach((n) => (capas[n.capa] ??= []).push(n));
  // Order within each layer: by the mean place of the ones it is joined to, a few times down and up.
  const vecinos = (n, antes) => adelante.filter((f) => (antes ? f.a === n : f.de === n)).map((f) => (antes ? f.de : f.a));
  const ordenar = (capa, antes) => {
    capa.forEach((n, i) => {
      const v = vecinos(n, antes);
      n.peso = v.length ? v.reduce((s, x) => s + x.orden, 0) / v.length : i;
    });
    capa.sort((x, y) => x.peso - y.peso || x.i - y.i);
    capa.forEach((n, i) => {
      n.orden = i;
    });
  };
  capas.forEach((capa) => capa.forEach((n, i) => {
    n.orden = i;
  }));
  for (let pasada = 0; pasada < 4; pasada += 1) {
    capas.slice(1).forEach((c) => ordenar(c, true));
    capas.slice(0, -1).reverse().forEach((c) => ordenar(c, false));
  }

  // Places: across (`a`) and along (`l`) the direction. Layers apart enough for an arrow and its label.
  const largo = (n) => (abajo ? n.h : n.w);
  const ancho = (n) => (abajo ? n.w : n.h);
  const conEtiqueta = flechas.some((f) => f.texto);
  const entreCapas = abajo ? (conEtiqueta ? 84 : 64) : conEtiqueta ? 120 : 80;
  const entreNodos = abajo ? 40 : 28;
  const anchoCapa = capas.map((c) => c.reduce((s, n) => s + ancho(n), 0) + entreNodos * (c.length - 1));
  const masAncha = Math.max(...anchoCapa);
  // Across: each layer centered, then each node under (or beside) the ones that point to it, as near as the others
  // in its layer let it; the layer keeps its center there.
  capas.forEach((capa, k) => {
    let a = (masAncha - anchoCapa[k]) / 2;
    capa.forEach((n) => {
      n.a = a;
      a += ancho(n) + entreNodos;
    });
    if (!k) return;
    const quiere = capa.map((n) => {
      const padres = vecinos(n, true).filter((x) => x.capa < k);
      return padres.length ? padres.reduce((s2, x) => s2 + x.a + ancho(x) / 2, 0) / padres.length - ancho(n) / 2 : n.a;
    });
    let fin = -Infinity;
    capa.forEach((n, i) => {
      n.a = Math.max(quiere[i], fin + entreNodos);
      fin = n.a + ancho(n);
    });
    const corrido = capa.reduce((s2, n, i) => s2 + quiere[i] - n.a, 0) / capa.length;
    capa.forEach((n) => {
      n.a += corrido;
    });
  });
  const desde = Math.min(...nodos.map((n) => n.a));
  let l = 0;
  capas.forEach((capa) => {
    const fondo = Math.max(...capa.map(largo));
    capa.forEach((n) => {
      const [pa, pl] = [n.a - desde, l + (fondo - largo(n)) / 2];
      [n.x, n.y] = abajo ? [pa, pl] : [pl, pa];
    });
    l += fondo + entreCapas;
  });

  const els = [];
  for (const n of nodos) {
    if (n.forma !== 'texto') els.push({ t: n.forma === 'ovalo' ? 'elipse' : 'rect', x1: r1(n.x), y1: r1(n.y), x2: r1(n.x + n.w), y2: r1(n.y + n.h), c: n.c, g: 0 });
    const arriba = n.y + (n.h - altoDe(n.lineas.length, CHICA)) / 2;
    n.lineas.forEach((ln, i) => els.push(centrada(ln, n.x + n.w / 2, arriba + i * t * ALTO_LINEA, CHICA, 0, medir)));
  }

  // Arrows. Where each leaves and arrives, spread along the side by where the other end is.
  const cajas = nodos.map((n) => [n.x, n.y, n.w, n.h]);
  const derecha = Math.max(...nodos.map((n) => n.x + n.w));
  const fondoTodo = Math.max(...nodos.map((n) => n.y + n.h));
  const etiqueta = (s, x, y, alLado) => {
    if (!s) return;
    const w = medir(s, t);
    // Beside a line that goes down, above one that goes across.
    els.push(alLado ? { t: 'texto', x: r1(x + 8), y: r1(y + (SUBE * t) / 2), s, tam: CHICA, c: 0 } : { t: 'texto', x: r1(x - w / 2), y: r1(y - 8), s, tam: CHICA, c: 0 });
  };
  const punta = (x1, y1, x2, y2) => els.push({ t: 'flecha', x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2), c: 0, g: 0 });
  const tramo = (x1, y1, x2, y2) => els.push({ t: 'linea', x1: r1(x1), y1: r1(y1), x2: r1(x2), y2: r1(y2), c: 0, g: 0 });
  const directas = flechas.filter((f) => !vuelta.has(f) && f.a.capa !== f.de.capa);
  const puntoEn = (n, lista, f, sale) => {
    const mias = lista.filter((x) => (sale ? x.de === n : x.a === n)).sort((p, q) => {
      const otro = (x) => (sale ? x.a : x.de);
      return abajo ? otro(p).x - otro(q).x : otro(p).y - otro(q).y;
    });
    const k = mias.indexOf(f);
    const frac = (k + 1) / (mias.length + 1);
    return abajo ? [n.x + n.w * frac, sale ? n.y + n.h : n.y] : [sale ? n.x + n.w : n.x, n.y + n.h * frac];
  };
  let carril = 0;
  for (const f of flechas) {
    const otros = cajas.filter((c) => c !== cajas[f.de.i] && c !== cajas[f.a.i]);
    if (f.de.capa === f.a.capa && !vuelta.has(f)) {
      // In the same layer: side to side.
      const [p, q] = abajo ? (f.de.x < f.a.x ? [[f.de.x + f.de.w, f.de.y + f.de.h / 2], [f.a.x, f.a.y + f.a.h / 2]] : [[f.de.x, f.de.y + f.de.h / 2], [f.a.x + f.a.w, f.a.y + f.a.h / 2]])
        : f.de.y < f.a.y ? [[f.de.x + f.de.w / 2, f.de.y + f.de.h], [f.a.x + f.a.w / 2, f.a.y]] : [[f.de.x + f.de.w / 2, f.de.y], [f.a.x + f.a.w / 2, f.a.y + f.a.h]];
      punta(...p, ...q);
      etiqueta(f.texto, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, !abajo);
      continue;
    }
    if (!vuelta.has(f)) {
      const [x1, y1] = puntoEn(f.de, directas, f, true);
      const [x2, y2] = puntoEn(f.a, directas, f, false);
      if (!otros.some((c) => cruza([x1, y1, x2, y2], c))) {
        punta(x1, y1, x2, y2);
        etiqueta(f.texto, (x1 + x2) / 2, (y1 + y2) / 2, abajo);
        continue;
      }
    }
    // Around: out of the side, along a lane past everything, and in by the side.
    carril += 1;
    if (abajo) {
      const lx = derecha + 24 * carril;
      const [ya, yb] = [f.de.y + f.de.h / 2, f.a.y + f.a.h / 2];
      tramo(f.de.x + f.de.w, ya, lx, ya);
      tramo(lx, ya, lx, yb);
      punta(lx, yb, f.a.x + f.a.w, yb);
      etiqueta(f.texto, lx, (ya + yb) / 2, true);
    } else {
      const ly = fondoTodo + 24 * carril;
      const [xa, xb] = [f.de.x + f.de.w / 2, f.a.x + f.a.w / 2];
      tramo(xa, f.de.y + f.de.h, xa, ly);
      tramo(xa, ly, xb, ly);
      punta(xb, ly, xb, f.a.y + f.a.h);
      etiqueta(f.texto, (xa + xb) / 2, ly + 8 + SUBE * t, false);
    }
  }
  // Everything drawn, labels and lanes included, sets the block's size.
  const todo = medidas(els, medir);
  return { els, ancho: todo.x2, alto: todo.y2, faltan };
}

/** Free figures in a frame of `ancho` × `alto`: their coordinates are the frame's, from its top left corner. */
function bloqueFiguras(b) {
  const ancho = Math.min(MAX_LADO_FIGURAS, Math.max(20, Number(b.ancho) || 600));
  const alto = Math.min(MAX_LADO_FIGURAS, Math.max(20, Number(b.alto) || 400));
  const x = (v) => r1(Math.min(ancho, Math.max(0, Number(v) || 0)));
  const y = (v) => r1(Math.min(alto, Math.max(0, Number(v) || 0)));
  const g = (v) => ({ fino: 0, medio: 1, grueso: 2 }[v] ?? 0);
  const els = [];
  for (const f of (Array.isArray(b.figuras) ? b.figuras : []).slice(0, 200)) {
    const c = color(f?.color, 0);
    if (['rect', 'elipse', 'linea', 'flecha'].includes(f?.forma)) {
      els.push({ t: f.forma, x1: x(f.x1), y1: y(f.y1), x2: x(f.x2), y2: y(f.y2), c, g: g(f.grosor) });
    } else if (f?.forma === 'curva' && Array.isArray(f.puntos)) {
      // A curve is cut where it leaves the frame: squashed against its edge it would say something else.
      let tramo = [];
      const cerrar = () => {
        if (tramo.length >= 4) els.push({ t: 'trazo', p: tramo, r: 1, c, g: g(f.grosor) });
        tramo = [];
      };
      for (const q of f.puntos.slice(0, MAX_PUNTOS)) {
        const [px, py] = Array.isArray(q) ? q.map(Number) : [];
        if (Number.isFinite(px) && Number.isFinite(py) && px >= 0 && px <= ancho && py >= 0 && py <= alto) tramo.push(r1(px), r1(py));
        else cerrar();
      }
      cerrar();
    } else if (f?.forma === 'texto') {
      const tam = tamano(f.tamano, CHICA);
      const s = conFormulas(limpio(f.texto, MAX_TEXTO)).trim();
      if (s) els.push({ t: 'texto', x: x(f.x), y: r1(y(f.y) + SUBE * TAMANOS[tam]), s, tam, c });
    }
  }
  return { els, ancho, alto };
}

// The box of what a block drew: x1, y1 (top left, from 0) and x2, y2.
function medidas(els, medir) {
  let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const el of els) {
    let caja;
    if (el.t === 'texto') {
      const t = TAMANOS[el.tam];
      const lineas = el.s.split('\n');
      caja = [el.x, el.y - SUBE * t, el.x + Math.max(...lineas.map((l) => medir(l, t))), el.y + (lineas.length - 1) * t * ALTO_LINEA + BAJA * t];
    } else if (el.t === 'trazo') {
      const xs = el.p.filter((_, i) => i % 2 === 0);
      const ys = el.p.filter((_, i) => i % 2 === 1);
      caja = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    } else {
      caja = [Math.min(el.x1, el.x2), Math.min(el.y1, el.y2), Math.max(el.x1, el.x2), Math.max(el.y1, el.y2)];
    }
    [x1, y1, x2, y2] = [Math.min(x1, caja[0]), Math.min(y1, caja[1]), Math.max(x2, caja[2]), Math.max(y2, caja[3])];
  }
  return Number.isFinite(x1) ? { x1, y1, x2, y2 } : { x1: 0, y1: 0, x2: 0, y2: 0 };
}

const mover = (el, dx, dy) => {
  if (el.t === 'texto') return { ...el, x: r1(el.x + dx), y: r1(el.y + dy) };
  if (el.t === 'trazo') return { ...el, p: el.p.map((n, i) => r1(n + (i % 2 ? dy : dx))) };
  return { ...el, x1: r1(el.x1 + dx), y1: r1(el.y1 + dy), x2: r1(el.x2 + dx), y2: r1(el.y2 + dy) };
};

const TIPOS_DE_BLOQUE = {
  titulo: (b, medir) => bloqueTexto(b, medir, { tam: tamano(b.tamano, MEDIANA), c: color(b.color, 1) }),
  texto: (b, medir) => bloqueTexto(b, medir),
  formula: bloqueFormula,
  lista: bloqueLista,
  tabla: bloqueTabla,
  esquema: bloqueEsquema,
  figuras: bloqueFiguras,
};
export const BLOQUES = Object.keys(TIPOS_DE_BLOQUE);

/**
 * The blocks one under the other from (x, y): { els, caja: [x1, y1, x2, y2], avisos }. `avisos`: what was left out,
 * said to the AI. A block that draws nothing is left out too.
 */
export function armarDibujo(bloques, { x = 0, y = 0, medir = medidorDeLetras() } = {}) {
  const els = [];
  const avisos = [];
  let arriba = y;
  let derecha = x;
  (Array.isArray(bloques) ? bloques : []).slice(0, MAX_BLOQUES).forEach((b, i) => {
    const hacer = TIPOS_DE_BLOQUE[b?.tipo];
    if (!hacer) {
      avisos.push(`El bloque ${i + 1} no es de un tipo que conozca (${BLOQUES.join(', ')}).`);
      return;
    }
    const hecho = hacer(b, medir);
    if (hecho.faltan?.length) avisos.push(`Del esquema del bloque ${i + 1} dejé afuera flechas entre nodos que no están: ${hecho.faltan.slice(0, 5).join(', ')}.`);
    if (!hecho.els.length) {
      avisos.push(`El bloque ${i + 1} (${b.tipo}) no tenía nada para dibujar.`);
      return;
    }
    // What a block drew starts where its box does: the next one goes under all of it.
    const m = medidas(hecho.els, medir);
    const dx = x - Math.min(0, m.x1);
    const dy = arriba - Math.min(0, m.y1);
    hecho.els.forEach((el) => els.push(mover(el, dx, dy)));
    const alto = Math.max(hecho.alto, m.y2) - Math.min(0, m.y1);
    derecha = Math.max(derecha, x + Math.max(hecho.ancho, m.x2) - Math.min(0, m.x1));
    arriba += alto + ENTRE_BLOQUES;
  });
  if (els.length > MAX_ELEMENTOS_DIBUJO) {
    avisos.push(`Era muy grande: dibujé las primeras ${MAX_ELEMENTOS_DIBUJO} piezas.`);
    els.length = MAX_ELEMENTOS_DIBUJO;
  }
  return { els, caja: [x, y, derecha, Math.max(y, arriba - ENTRE_BLOQUES)], avisos };
}
