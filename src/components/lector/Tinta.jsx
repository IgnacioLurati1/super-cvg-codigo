import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { getStroke } from 'perfect-freehand';
import { ANCHO_MARCADOR, COLORES_TINTA, cortarTrazo, ESCALA, GROSORES_TINTA, TAMANOS_TINTA, textoDeTinta, tintaPorPagina, tocaTinta, trazoDesdePixeles } from '../../lib/tinta';
import { paginaEn } from './geometria';
import './tinta.css';

// «Escribir» of the reader: free hand, a highlighter, texts and an eraser over the pages (tinta.js), never in the file.
// Where it is kept comes from outside (`fuente`: { lista, poner(t), borrar(ids) }): the student's things, or the table
// of a live session. What is written is drawn inside each page (TintaDePagina), so the dark and sepia pages turn it
// with the paper; while it is being drawn it goes in a layer over the pages that turns the same way (lector__tinta-viva).

// Yellow only highlights or draws: as letters on paper it can't be read.
const AMARILLO = COLORES_TINTA.indexOf('amarillo');
const SIN_LUGAR = 'No entra nada más escrito en este archivo. Borrá algo para seguir.';
export const NOMBRES_COLORES = { tinta: 'Negro', azul: 'Azul', rojo: 'Rojo', verde: 'Verde', amarillo: 'Amarillo', rosa: 'Rosa' };
const HERRAMIENTAS = [
  { id: 'l', nombre: 'Lápiz', trazo: 'M4 20l1.2-4.6L15.6 5a2 2 0 0 1 2.9 0l.5.5a2 2 0 0 1 0 2.9L8.6 18.8zM13.8 6.8l3.4 3.4' },
  { id: 'm', nombre: 'Resaltador', trazo: 'M9 15l-3 3h-2v-2l3-3M9 15l6.8-6.8a1.6 1.6 0 0 0 0-2.3l-1.7-1.7a1.6 1.6 0 0 0-2.3 0L5 11M9 15l-4-4M3 21h18' },
  { id: 't', nombre: 'Texto', trazo: 'M5 6V4h14v2M12 4v16M9 20h6' },
  { id: 'b', nombre: 'Borrador', trazo: 'M8.5 20H20M4.7 14.3l8.6-8.6a2 2 0 0 1 2.8 0l2.2 2.2a2 2 0 0 1 0 2.8L10.8 18.2a2 2 0 0 1-1.4.6H7.2a2 2 0 0 1-1.4-.6l-1.1-1.1a2 2 0 0 1 0-2.8zM9 10l5 5' },
];
const ICONO_DESHACER = 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11';
export const ICONO_ESCRIBIR = HERRAMIENTAS[0].trazo;
const MAX_DESHACER = 60;
// The eraser takes what is this close to the pointer, in pixels of the screen.
const RADIO_BORRADOR = 10;

// Unique in this tab also when several are made in the same millisecond (the pieces of a cut line).
let ultimoId = 0;
const idDeTinta = () => {
  ultimoId = Math.max(Date.now() * 1000 + Math.floor(Math.random() * 1000), ultimoId + 1);
  return ultimoId;
};

// ---------- Drawing it ----------

// A line as an SVG path, in the units of a page ESCALA wide and `alto` / `ancho` of that tall. Made once per thing and
// shape of page.
const caminos = new WeakMap();
function caminoDe(t, proporcion) {
  const visto = caminos.get(t);
  if (visto?.proporcion === proporcion) return visto.d;
  const puntos = [];
  for (let i = 0; i + 1 < t.p.length; i += 2) puntos.push([t.p[i], t.p[i + 1] * proporcion]);
  const d = t.h === 'm' ? lineaDe(puntos) : contornoDe(puntos, GROSORES_TINTA[t.g] * ESCALA);
  caminos.set(t, { proporcion, d });
  return d;
}

const lineaDe = (puntos) => puntos.map(([x, y], i) => `${i ? 'L' : 'M'}${Math.round(x)},${Math.round(y)}`).join('');

function contornoDe(puntos, grosor) {
  const borde = getStroke(puntos, { size: grosor * 1.7, thinning: 0.45, smoothing: 0.55, streamline: 0.35, simulatePressure: true, last: true });
  if (!borde.length) return '';
  let d = `M${borde[0][0].toFixed(1)},${borde[0][1].toFixed(1)}Q`;
  for (let i = 0; i < borde.length; i++) {
    const [x0, y0] = borde[i];
    const [x1, y1] = borde[(i + 1) % borde.length];
    d += `${x0.toFixed(1)},${y0.toFixed(1)} ${((x0 + x1) / 2).toFixed(1)},${((y0 + y1) / 2).toFixed(1)} `;
  }
  return `${d}Z`;
}

function Una({ t, proporcion }) {
  const color = `tinta--${COLORES_TINTA[t.c]}`;
  if (t.h === 't') {
    const tam = TAMANOS_TINTA[t.g] * ESCALA;
    return (
      <text className={`tinta__texto ${color}`} x={t.x} y={t.y * proporcion} fontSize={tam}>
        {t.s.split('\n').map((l, i) => <tspan key={i} x={t.x} dy={i ? tam * 1.25 : 0}>{l || ' '}</tspan>)}
      </text>
    );
  }
  if (t.h === 'm') return <path className={`tinta__marcador ${color}`} d={caminoDe(t, proporcion)} strokeWidth={GROSORES_TINTA[t.g] * ESCALA * ANCHO_MARCADOR} />;
  return <path className={`tinta__lapiz ${color}`} d={caminoDe(t, proporcion)} />;
}

/** What is written on one page, inside it: `ancho` × `alto` are its size on screen (only their proportion counts).
 * For a sheet without pages (`alto` null) the y runs in steps of the width. */
export const TintaDePagina = memo(function TintaDePagina({ items, ancho, alto = null, altoTotal = null }) {
  if (!items?.length || !ancho) return null;
  const proporcion = alto ? alto / ancho : 1;
  const altoVista = alto ? ESCALA * proporcion : ESCALA * ((altoTotal ?? ancho) / ancho);
  return (
    <svg className="tinta" viewBox={`0 0 ${ESCALA} ${Math.round(altoVista)}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {items.map((t) => <Una key={t.id} t={t} proporcion={proporcion} />)}
    </svg>
  );
});

// ---------- The state of «Escribir» ----------

/** Everything the reader needs to write over its pages: the list by page, the tool chosen, and what changes it, with
 * its own undo. `fuente`: { lista, poner(t) -> bool, borrar(ids) }, or null when the file keeps nothing. */
export function useTinta(fuente) {
  const [herramienta, setHerramienta] = useState(null);
  const [ultimaHerramienta, setUltima] = useState('l');
  const [color, setColor] = useState(0);
  const [colorMarcador, setColorMarcador] = useState(4);
  const [grosor, setGrosor] = useState(1);
  const [tamano, setTamano] = useState(1);
  const [aviso, setAviso] = useState('');
  // What is being erased or written now: hidden from the pages until it is let go, and what the eraser leaves of it.
  const [ocultos, setOcultos] = useState(null);
  const [provisorios, setProvisorios] = useState(null);
  const pila = useRef([]);
  const [hayDeshacer, setHayDeshacer] = useState(false);
  const ultima = useRef(fuente);
  useLayoutEffect(() => {
    ultima.current = fuente;
  });

  const lista = fuente?.lista;
  const visibles = useMemo(() => {
    const base = ocultos?.size ? (lista ?? []).filter((t) => !ocultos.has(t.id)) : lista ?? [];
    return provisorios?.length ? [...base, ...provisorios] : base;
  }, [lista, ocultos, provisorios]);
  const porPagina = useMemo(() => tintaPorPagina(visibles), [visibles]);

  const recordar = (paso) => {
    pila.current = [...pila.current.slice(-(MAX_DESHACER - 1)), paso];
    setHayDeshacer(true);
  };
  const sinLugar = () => setAviso(SIN_LUGAR);

  const poner = useCallback((t, antes = null) => {
    const f = ultima.current;
    if (!f) return false;
    const ok = f.poner(t);
    if (!ok) sinLugar();
    else {
      setAviso('');
      recordar({ quitar: [t.id], volver: antes ? [antes] : [] });
    }
    return ok;
  }, []);

  const borrar = useCallback((items) => {
    const f = ultima.current;
    if (!f || !items.length) return;
    f.borrar(items.map((t) => t.id));
    recordar({ quitar: [], volver: items });
  }, []);

  // What the eraser cut: `antes` go, `despues` (their pieces) come, as one step to undo. If the pieces don't fit,
  // everything stays as it was.
  const reemplazar = useCallback((antes, despues) => {
    const f = ultima.current;
    if (!f || !antes.length) return;
    f.borrar(antes.map((t) => t.id));
    const puestos = [];
    for (const t of despues) {
      if (!f.poner(t)) {
        if (puestos.length) f.borrar(puestos.map((x) => x.id));
        for (const x of antes) f.poner(x);
        sinLugar();
        return;
      }
      puestos.push(t);
    }
    recordar({ quitar: puestos.map((t) => t.id), volver: antes });
  }, []);

  const deshacer = useCallback(() => {
    const f = ultima.current;
    const paso = pila.current.at(-1);
    if (!f || !paso) return;
    pila.current = pila.current.slice(0, -1);
    setHayDeshacer(pila.current.length > 0);
    if (paso.quitar.length) f.borrar(paso.quitar);
    if (!paso.volver.every((t) => f.poner(t))) setAviso(SIN_LUGAR);
  }, []);

  const elegir = useCallback((h) => {
    setHerramienta(h);
    if (h) setUltima(h);
    setAviso('');
  }, []);
  const alternar = useCallback(() => setHerramienta((h) => (h ? null : ultimaHerramienta)), [ultimaHerramienta]);

  return {
    disponible: Boolean(fuente),
    lista: lista ?? [],
    porPagina,
    herramienta: fuente ? herramienta : null,
    elegir,
    alternar,
    color: herramienta === 'm' ? colorMarcador : herramienta === 't' && color === AMARILLO ? 0 : color,
    setColor: (c) => (herramienta === 'm' ? setColorMarcador(c) : setColor(c)),
    grosor: herramienta === 't' ? tamano : grosor,
    setGrosor: (g) => (herramienta === 't' ? setTamano(g) : setGrosor(g)),
    poner,
    borrar,
    reemplazar,
    deshacer,
    hayDeshacer,
    ocultar: setOcultos,
    provisorios: setProvisorios,
    aviso,
    setAviso,
    nuevoId: idDeTinta,
  };
}

// ---------- The bar ----------

function Icono({ d }) {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={d} /></svg>;
}

/** The button of the main bar that opens «Escribir». */
export function BotonEscribir({ tinta, atajo }) {
  return (
    <button type="button" className="lector__boton" aria-pressed={Boolean(tinta.herramienta)} aria-keyshortcuts={atajo} title="Escribir y dibujar" onClick={tinta.alternar}>
      <Icono d={ICONO_ESCRIBIR} /><span className="solo-lectores">Escribir y dibujar</span>
    </button>
  );
}

/** The tools, under the main bar while «Escribir» is on. */
export function BarraTinta({ tinta, alCerrar }) {
  const h = tinta.herramienta;
  if (!h) return null;
  const tamanos = h === 't' ? ['Letra chica', 'Letra mediana', 'Letra grande'] : ['Fino', 'Mediano', 'Grueso'];
  return (
    <div className="lector__tinta-barra">
      <div className="lector__tinta-fila" role="toolbar" aria-label="Escribir y dibujar">
      <span className="lector__grupo" role="group" aria-label="Herramienta">
        {HERRAMIENTAS.map((x) => (
          <button key={x.id} type="button" aria-pressed={h === x.id} className="lector__boton tinta__herramienta" title={x.nombre} onClick={() => tinta.elegir(x.id)}>
            <Icono d={x.trazo} /><span className="solo-lectores">{x.nombre}</span>
          </button>
        ))}
      </span>
      {h !== 'b' && (
        <>
          <span className="lector__grupo tinta__colores" role="group" aria-label="Color">
            {COLORES_TINTA.map((c, i) => (h === 't' && i === AMARILLO ? null : (
              <button key={c} type="button" aria-pressed={tinta.color === i} className={`tinta__color tinta--${c}`} title={NOMBRES_COLORES[c]} onClick={() => tinta.setColor(i)}>
                <span className="solo-lectores">{NOMBRES_COLORES[c]}</span>
              </button>
            )))}
          </span>
          <span className="lector__grupo" role="group" aria-label={h === 't' ? 'Tamaño de la letra' : 'Grosor'}>
            {tamanos.map((n, i) => (
              <button key={n} type="button" aria-pressed={tinta.grosor === i} className="lector__boton tinta__grosor" title={n} onClick={() => tinta.setGrosor(i)}>
                {h === 't' ? <span className="tinta__letra" data-tam={i} aria-hidden="true">A</span> : <span className="tinta__punto" data-g={i} aria-hidden="true" />}
                <span className="solo-lectores">{n}</span>
              </button>
            ))}
          </span>
        </>
      )}
      <span className="lector__grupo lector__grupo--fin">
        <button type="button" className="lector__boton" title="Deshacer" aria-keyshortcuts="Control+Z" aria-disabled={!tinta.hayDeshacer || undefined} onClick={() => tinta.hayDeshacer && tinta.deshacer()}>
          <Icono d={ICONO_DESHACER} /><span className="solo-lectores">Deshacer</span>
        </button>
        <button type="button" className="boton boton--secundario boton--chico tinta__listo" onClick={alCerrar}>Listo</button>
      </span>
      </div>
      {tinta.aviso && <p className="tinta__aviso" role="alert">{tinta.aviso}</p>}
    </div>
  );
}

// ---------- Writing with the pointer ----------

/**
 * The layer over the pages while «Escribir» is on: it takes the pointer (and the pen) and writes on the page under
 * it. `layout`: where each page is in the box of the pages ({ tops, izquierdas, anchos, altos }; a sheet without pages
 * gives one with `alto` null, and its y runs in steps of the width). `marco`: the box that scrolls, moved by two
 * fingers.
 */
export function CapaTinta({ tinta, layout, marco, hoja = false }) {
  const [lugarVivo, setLugarVivo] = useState(null);
  const [escrito, setEscrito] = useState(null);
  // The handlers are made once and read what changes through `al()`, after each render.
  const [m] = useState(() => manejoDeTinta({ setLugarVivo, setEscrito }));
  useLayoutEffect(() => {
    m.al({ tinta, layout, hoja, escrito, marco });
  });
  const h = tinta.herramienta;

  // Esc leaves «Escribir»; Ctrl + Z undoes, also after «Listo» while the focus is in this reader. Not while writing a
  // text: there they are the field's.
  const hayDeshacer = tinta.hayDeshacer;
  useEffect(() => {
    if (!h && !hayDeshacer) return undefined;
    const alTeclear = (e) => {
      if (e.defaultPrevented || e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      // The reader may be inside a dialog itself (a file of a course): only another one over it takes these keys.
      const capa = m.ahora().marco?.current;
      const otro = (d) => d && capa && !d.contains(capa);
      if (otro(e.target.closest?.('[role="dialog"], dialog'))) return;
      if ([...document.querySelectorAll('dialog[open], [role="dialog"][aria-modal="true"]')].some(otro)) return;
      const activa = Boolean(m.ahora().tinta.herramienta);
      if (!activa) {
        const raiz = capa?.closest('.lector, .hoja-vivo');
        if (!raiz?.contains(e.target)) return;
      }
      if (e.key === 'Escape') {
        if (!activa) return;
        e.preventDefault();
        m.ahora().tinta.elegir(null);
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        m.ahora().tinta.deshacer();
      }
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [h, hayDeshacer, m]);

  // The line being drawn appears as soon as there is a page for it.
  useLayoutEffect(() => {
    if (lugarVivo) m.pintarVivo();
  }, [lugarVivo, m]);

  if (!h && !escrito) return null;
  const pe = escrito ? paginaDe(layout, escrito.i, hoja) : null;
  return (
    <>
      {h && (
        <div
          ref={(el) => m.ponerCapa(el)}
          className="lector__tinta-capa"
          data-herramienta={h}
          aria-hidden="true"
          onPointerDown={(e) => m.alBajar(e)}
          onPointerMove={(e) => m.alMover(e)}
          onPointerUp={(e) => m.alSoltar(e)}
          onPointerCancel={(e) => m.alCancelar(e)}
          onClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
        />
      )}
      {lugarVivo && (
        <svg
          className="lector__tinta-viva tinta"
          style={{ left: lugarVivo.left, top: lugarVivo.top, width: lugarVivo.ancho, height: lugarVivo.altoCaja }}
          viewBox={`0 0 ${lugarVivo.ancho} ${lugarVivo.altoCaja}`}
          aria-hidden="true"
          focusable="false"
        >
          <path
            ref={(el) => m.ponerCamino(el)}
            className={`${lugarVivo.h === 'm' ? 'tinta__marcador' : 'tinta__lapiz'} tinta--${COLORES_TINTA[lugarVivo.c]}`}
            strokeWidth={lugarVivo.h === 'm' ? GROSORES_TINTA[lugarVivo.g] * lugarVivo.ancho * ANCHO_MARCADOR : undefined}
          />
        </svg>
      )}
      {escrito && pe && <CampoTexto key={`${escrito.i}-${escrito.previo?.id ?? 'nuevo'}`} escrito={escrito} pagina={pe} onCerrar={(v) => m.cerrarTexto(v)} />}
    </>
  );
}

// Where page `i` is in the box of the pages, in pixels; `alto` is what its y is measured against (a sheet: its width).
function paginaDe(L, i, hoja) {
  const ancho = L.anchos[i];
  return { left: L.izquierdas[i], top: L.tops[i], ancho, alto: hoja ? ancho : L.altos[i], altoCaja: L.altos[i] };
}

// What the layer does with the pointer, outside React's render: lines, the eraser, texts and two fingers that move
// the pages.
function manejoDeTinta({ setLugarVivo, setEscrito }) {
  const capa = { current: null };
  const camino = { current: null };
  const ultimo = { current: null };
  let trazo = null;
  let borrando = null;
  let paneo = null;
  const dedos = new Map();

  const pagina = (i) => paginaDe(ultimo.current.layout, i, ultimo.current.hoja);
  // The page under a point of the screen, and the point in it, in its pixels.
  const enPagina = (e, i = null) => {
    const caja = capa.current.getBoundingClientRect();
    const x = e.clientX - caja.left;
    const y = e.clientY - caja.top;
    const n = i ?? paginaEn(ultimo.current.layout.tops, y);
    const p = pagina(n);
    return { i: n, p, x: x - p.left, y: y - p.top, dentro: x >= p.left && x <= p.left + p.ancho && y >= p.top && y <= p.top + p.altoCaja };
  };

  const pintarVivo = () => {
    if (!trazo || !camino.current) return;
    camino.current.setAttribute('d', trazo.h === 'm' ? lineaDe(trazo.puntos) : contornoDe(trazo.puntos, GROSORES_TINTA[trazo.g] * trazo.p.ancho));
  };

  // The eraser takes away only where it passes: a line is cut in pieces, a text goes whole. While the pointer is
  // down it works on its own copy of the page (`hay`); on letting go, what it touched becomes its pieces at once.
  const borrarEn = (e) => {
    const { x, y } = enPagina(e, borrando.i);
    const p = pagina(borrando.i);
    const ti = ultimo.current.tinta;
    borrando.hay ??= new Map((ti.porPagina.get(borrando.i + 1) ?? []).map((t) => [t.id, t]));
    let cambio = false;
    for (const t of [...borrando.hay.values()]) {
      const piezas = t.h === 't' ? (tocaTinta(t, x, y, RADIO_BORRADOR, p.ancho, p.alto) ? [] : null) : cortarTrazo(t, x, y, RADIO_BORRADOR, p.ancho, p.alto);
      if (!piezas) continue;
      cambio = true;
      borrando.hay.delete(t.id);
      if (borrando.nuevos.has(t.id)) borrando.nuevos.delete(t.id);
      else borrando.antes.set(t.id, t);
      for (const q of piezas) {
        const pieza = { ...t, id: ti.nuevoId(), p: q };
        borrando.hay.set(pieza.id, pieza);
        borrando.nuevos.set(pieza.id, pieza);
      }
    }
    if (!cambio) return;
    ti.ocultar(new Set(borrando.antes.keys()));
    ti.provisorios([...borrando.nuevos.values()]);
  };

  const soltarTodo = () => {
    trazo = null;
    setLugarVivo(null);
    if (borrando) {
      borrando = null;
      ultimo.current.tinta.ocultar(null);
      ultimo.current.tinta.provisorios(null);
    }
  };

  const terminarTrazo = () => {
    const t = trazo;
    trazo = null;
    setLugarVivo(null);
    const ti = ultimo.current.tinta;
    const nuevo = trazoDesdePixeles(t.puntos, t.p.ancho, t.p.alto, { herramienta: t.h, color: t.c, grosor: t.g, pagina: t.i + 1, id: ti.nuevoId(), creado: Date.now() });
    if (nuevo) ti.poner(nuevo);
  };

  const terminarBorrado = () => {
    const b = borrando;
    borrando = null;
    const ti = ultimo.current.tinta;
    if (b.antes.size) ti.reemplazar([...b.antes.values()], [...b.nuevos.values()]);
    ti.ocultar(null);
    ti.provisorios(null);
  };

  const abrirTexto = (punto) => {
    const ti = ultimo.current.tinta;
    const p = punto.p;
    const previo = (ti.porPagina.get(punto.i + 1) ?? []).findLast((t) => t.h === 't' && tocaTinta(t, punto.x, punto.y, 4, p.ancho, p.alto));
    if (previo) {
      ti.ocultar(new Set([previo.id]));
      setEscrito({ i: punto.i, previo, x: (previo.x / ESCALA) * p.ancho, y: (previo.y / ESCALA) * p.alto, c: previo.c, g: previo.g, s: previo.s });
      return;
    }
    // The point touched is where the first line sits, a bit under the pointer's tip.
    setEscrito({ i: punto.i, previo: null, x: punto.x, y: punto.y + TAMANOS_TINTA[ti.grosor] * p.ancho * 0.35, c: ti.color, g: ti.grosor, s: '' });
  };

  const cerrarTexto = (valor) => {
    const es = ultimo.current.escrito;
    setEscrito(null);
    if (!es) return;
    const ti = ultimo.current.tinta;
    const p = pagina(es.i);
    const s = textoDeTinta(valor);
    ti.ocultar(null);
    if (!s) {
      if (es.previo) ti.borrar([es.previo]);
      return;
    }
    if (es.previo && s === es.previo.s) return;
    const ahora = Date.now();
    ti.poner({
      id: es.previo?.id ?? ti.nuevoId(),
      pagina: es.i + 1,
      h: 't',
      c: es.c,
      g: es.g,
      x: Math.round(Math.min(1, Math.max(0, es.x / p.ancho)) * ESCALA),
      y: Math.round(Math.max(0, es.y / p.alto) * ESCALA),
      s,
      creado: es.previo?.creado ?? ahora,
      cambiado: ahora,
    }, es.previo);
  };

  const alBajar = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (e.pointerType === 'touch') {
      // A palm on the screen while the pen writes is not a finger.
      if (trazo?.lapiz || borrando?.lapiz) return;
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      // A second finger: no line, the pages move with both.
      if (dedos.size >= 2) {
        soltarTodo();
        paneo = medio(dedos);
        return;
      }
    }
    if (ultimo.current.escrito) return;
    const punto = enPagina(e);
    if (!punto.dentro) return;
    e.preventDefault();
    const ti = ultimo.current.tinta;
    // The pen's own eraser, or the eraser chosen.
    const herr = e.pointerType === 'pen' && e.buttons & 32 ? 'b' : ti.herramienta;
    if (herr === 't') {
      abrirTexto(punto);
      return;
    }
    capa.current.setPointerCapture?.(e.pointerId);
    if (herr === 'b') {
      borrando = { i: punto.i, hay: null, antes: new Map(), nuevos: new Map(), lapiz: e.pointerType === 'pen' };
      borrarEn(e);
      return;
    }
    trazo = { i: punto.i, p: punto.p, h: herr, c: ti.color, g: ti.grosor, puntos: [[punto.x, punto.y]], id: e.pointerId, lapiz: e.pointerType === 'pen' };
    setLugarVivo({ i: punto.i, ...punto.p, h: herr, c: ti.color, g: ti.grosor });
  };

  const alMover = (e) => {
    if (dedos.has(e.pointerId)) dedos.set(e.pointerId, [e.clientX, e.clientY]);
    if (paneo && dedos.size >= 2) {
      const ahora = medio(dedos);
      ultimo.current.marco?.current?.scrollBy(paneo[0] - ahora[0], paneo[1] - ahora[1]);
      paneo = ahora;
      return;
    }
    if (borrando) {
      borrarEn(e);
      return;
    }
    if (!trazo || trazo.id !== e.pointerId) return;
    const eventos = e.nativeEvent?.getCoalescedEvents?.() ?? [];
    const caja = capa.current.getBoundingClientRect();
    for (const ev of eventos.length ? eventos : [e]) {
      const x = Math.min(trazo.p.ancho, Math.max(0, ev.clientX - caja.left - trazo.p.left));
      const y = Math.min(trazo.p.altoCaja, Math.max(0, ev.clientY - caja.top - trazo.p.top));
      const [ux, uy] = trazo.puntos.at(-1);
      if (Math.abs(x - ux) + Math.abs(y - uy) >= 0.8) trazo.puntos.push([x, y]);
    }
    pintarVivo();
  };

  const alSoltar = (e) => {
    dedos.delete(e.pointerId);
    if (paneo) {
      if (dedos.size < 2) paneo = null;
      return;
    }
    if (borrando) terminarBorrado();
    else if (trazo?.id === e.pointerId) terminarTrazo();
  };

  const alCancelar = (e) => {
    dedos.delete(e.pointerId);
    if (dedos.size < 2) paneo = null;
    soltarTodo();
  };

  return {
    ponerCapa: (el) => {
      capa.current = el;
    },
    ponerCamino: (el) => {
      camino.current = el;
    },
    al: (x) => {
      ultimo.current = x;
    },
    ahora: () => ultimo.current,
    alBajar,
    alMover,
    alSoltar,
    alCancelar,
    cerrarTexto,
    pintarVivo,
  };
}

// A line longer than the room left on the page goes on in the next, by words (or inside a word with no room).
let regla = null;
export function partirRenglones(texto, ancho, fuente) {
  if (!texto) return texto;
  regla ??= typeof document !== 'undefined' ? document.createElement('canvas').getContext('2d') : null;
  if (!regla) return texto;
  regla.font = fuente;
  const cabe = (t) => regla.measureText(t).width <= ancho;
  const salida = [];
  for (const renglon of texto.split('\n')) {
    let actual = '';
    for (const palabra of renglon.split(/(?<=\s)/)) {
      if (cabe(actual + palabra)) {
        actual += palabra;
        continue;
      }
      if (actual) salida.push(actual.trimEnd());
      actual = '';
      for (const letra of palabra) {
        if (actual && !cabe(actual + letra)) {
          salida.push(actual);
          actual = '';
        }
        actual += letra;
      }
    }
    salida.push(actual.trimEnd());
  }
  return salida.join('\n');
}

const medio = (dedos) => {
  const v = [...dedos.values()];
  return [(v[0][0] + v[1][0]) / 2, (v[0][1] + v[1][1]) / 2];
};

// A text being written on a page: a field in the same place, size and color it will have. Enter or leaving it keeps it
// (empty, it goes), Shift + Enter starts another line and Esc leaves it as it was, as in the Pizarra.
function CampoTexto({ escrito, pagina, onCerrar }) {
  const campo = useRef(null);
  const [valor, setValor] = useState(escrito.s);
  const tam = TAMANOS_TINTA[escrito.g] * pagina.ancho;
  const letra = Math.max(16, tam);
  const k = tam / letra;
  const lugar = Math.max(60, pagina.ancho - escrito.x - 4);
  useEffect(() => {
    const c = campo.current;
    c?.focus({ preventScroll: true });
    if (c) c.selectionStart = c.selectionEnd = c.value.length;
  }, []);
  const lineas = valor.split('\n');
  const cerrado = useRef(false);
  const cerrar = (v = valor) => {
    if (cerrado.current) return;
    cerrado.current = true;
    onCerrar(partirRenglones(v, lugar, `700 ${tam}px Kalam, cursive`));
  };
  return (
    <div
      className="lector__tinta-viva lector__tinta-texto"
      style={{ left: pagina.left + escrito.x, top: pagina.top + escrito.y - tam, transform: k < 1 ? `scale(${k})` : undefined, transformOrigin: '0 0' }}
    >
      <textarea
        ref={campo}
        className={`tinta__campo tinta--${COLORES_TINTA[escrito.c]}`}
        aria-label="Texto sobre la página"
        rows={lineas.length}
        maxLength={500}
        enterKeyHint="done"
        value={valor}
        style={{ fontSize: letra, lineHeight: 1.25, width: Math.min(lugar, Math.max(4, ...lineas.map((l) => l.length + 1)) * tam * 0.62) / k }}
        onChange={(e) => setValor(e.target.value)}
        onBlur={() => cerrar()}
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            cerrar(escrito.s);
          } else if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            cerrar();
          }
        }}
      />
    </div>
  );
}
