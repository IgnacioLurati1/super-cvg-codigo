import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { colorSeguro, leerMarca, leerVista, mismaVista } from '../../../../lib/enVivo/apunte';
import { borrarTintaEnMesa, firmaDeTinta, leerTinta, ponerTintaEnMesa } from '../../../../lib/enVivo/tintaMesa';
import { tintaEnTexto } from '../../../../lib/tinta';
import { BarraTinta, BotonEscribir, CapaTinta, TintaDePagina, useTinta } from '../../../lector/Tinta';
import { useDesplazamientoSuave } from '../comun';
import '../../../lector/espera.css';
import '../../../lector/lector.css';
import './hoja.css';

// An HTML on the table, as one sheet of paper everyone sees the same: an apunte someone brought from their computer, or
// a summary of El Santo Resumen without scripts. It is laid out at one fixed width (ANCHO) and scaled to the tab, so a
// line falls in the same place on every screen and what the table writes over it with «Escribir» (tintaMesa.js) lands
// on the same words. Its document lives in a frame without scripts (the caller gives it already isolated); the others'
// pointers and following work as on a PDF's page, by fractions of the sheet.

export const ANCHO_HOJA = 820;
const BORDE = 16;
const CADA_MARCA = 80;
const ZOOMS = [33, 50, 67, 80, 100, 125, 150, 200];
const SIN_COLOR = '#5b5bd6';
const TOPE_CONSULTRON = 12_000;
// As the reader (VisorPdf): narrower, the tools go in one row that scrolls sideways.
const ANGOSTO = 560;

/** The sheet. `documento`: the HTML for the frame, already isolated. `alTexto(texto)`: its text, once it is there. */
export default function HojaCompartida({ documento, titulo, mesa, que = 'Apunte', alTexto = null, conConsultron = true }) {
  const ultimo = useRef(mesa);
  useLayoutEffect(() => {
    ultimo.current = mesa;
  });
  const { doc, datos } = mesa;
  const marco = useRef(null);
  const frame = useRef(null);
  const [anchoVista, setAnchoVista] = useState(0);
  const [alto, setAlto] = useState(ANCHO_HOJA * 1.3);
  const [zoomPropio, setZoom] = useState('ancho');
  // Following someone, their zoom (the nearest of the list); if not, this one's.
  const guiaNueva = leerVista(mesa.vista);
  const claveGuia = guiaNueva ? `${guiaNueva.y}|${guiaNueva.zoom}` : '';
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const guia = useMemo(() => guiaNueva, [claveGuia]);
  const zoom = !guia ? zoomPropio : guia.zoom === 'ancho' ? 'ancho' : ZOOMS.reduce((a, b) => (Math.abs(b - guia.zoom) < Math.abs(a - guia.zoom) ? b : a));
  const k = zoom === 'ancho' ? Math.max(0.3, Math.min(1.25, (anchoVista - 2 * BORDE) / ANCHO_HOJA)) : zoom / 100;
  const ancho = ANCHO_HOJA * k;
  const izquierda = Math.max(BORDE, (anchoVista - ancho) / 2);
  const altoPapel = alto * k;
  const layout = useMemo(() => ({ tops: [BORDE], izquierdas: [izquierda], anchos: [ancho], altos: [altoPapel] }), [izquierda, ancho, altoPapel]);

  useEffect(() => {
    const el = marco.current;
    if (!el) return undefined;
    const medir = () => setAnchoVista(el.clientWidth);
    medir();
    const o = new ResizeObserver(medir);
    o.observe(el);
    return () => o.disconnect();
  }, []);

  // ---------- What is written over it ----------
  const tintaNueva = leerTinta(datos);
  const firma = firmaDeTinta(tintaNueva);
  const fuente = useMemo(
    () => ({ lista: tintaNueva, poner: (t) => ponerTintaEnMesa(doc, datos, t), borrar: (ids) => borrarTintaEnMesa(doc, datos, ids) }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [firma, doc, datos],
  );
  const tinta = useTinta(fuente);

  // ---------- Its text, for the session's Consultron ----------
  const texto = useRef('');
  const registrar = mesa.paraConsultron;
  useEffect(() => (!conConsultron ? undefined : registrar(() => {
    const escrito = tintaEnTexto(leerTinta(ultimo.current.datos));
    return [texto.current && `${que} «${titulo}».\n${texto.current}`, escrito && `Lo escrito sobre la hoja:\n${escrito}`].filter(Boolean).join('\n\n');
  })), [registrar, que, titulo, conConsultron]);

  // ---------- Where this one points, for the others ----------
  // At most one every CADA_MARCA ms, and the last one always: where the pointer stopped is what counts.
  const marcas = useRef({ ultima: 0, reloj: null });
  const marcarEn = useCallback((x, y) => {
    const m = marcas.current;
    clearTimeout(m.reloj);
    const r = (n) => Math.round(Math.min(1, Math.max(0, n)) * 1000) / 1000;
    const mandar = () => {
      m.ultima = performance.now();
      ultimo.current.marcar({ pagina: 1, x: r(x), y: r(y) });
    };
    const falta = CADA_MARCA - (performance.now() - m.ultima);
    if (falta <= 0) mandar();
    else m.reloj = setTimeout(mandar, falta);
  }, []);
  const sinMarca = useCallback(() => {
    clearTimeout(marcas.current.reloj);
    ultimo.current.marcar(null);
  }, []);
  useEffect(() => sinMarca, [sinMarca]);


  // ---------- Following, and being followed, by how far down the sheet ----------
  const suave = useDesplazamientoSuave(Boolean(guia), () => marco.current);
  useEffect(() => {
    if (guia && altoPapel) suave.ir({ top: guia.y * altoPapel });
  }, [guia, altoPapel, suave]);
  const enviada = useRef(null);
  const alScrollear = () => {
    const el = marco.current;
    if (!el || !altoPapel) return;
    const v = { pagina: 1, y: Math.round(Math.min(1, Math.max(0, el.scrollTop / altoPapel)) * 1000) / 1000, zoom };
    if (mismaVista(v, enviada.current)) return;
    enviada.current = v;
    ultimo.current.mover(v);
  };
  const propio = useCallback(() => {
    suave.parar();
    if (ultimo.current.vista) ultimo.current.soltar();
  }, [suave]);

  // The frame's own document: its size, its text and the pointer over it (a frame keeps its pointer events).
  const [cargas, setCargas] = useState(0);
  useEffect(() => {
    const d = frame.current?.contentDocument;
    if (!d?.documentElement) return undefined;
    // Its content's height (the frame's own height would never let a sheet shrink).
    const medir = () => setAlto(Math.max(200, Math.min(ANCHO_HOJA * 400, Math.ceil(d.documentElement.getBoundingClientRect().height))));
    medir();
    const o = new d.defaultView.ResizeObserver(medir);
    o.observe(d.documentElement);
    const t = (d.body?.innerText ?? '').replace(/\n{3,}/g, '\n\n').trim().slice(0, TOPE_CONSULTRON);
    texto.current = t;
    alTexto?.(t);
    const mover = (e) => e.pointerType !== 'touch' && marcarEn(e.clientX / ANCHO_HOJA, e.clientY / d.documentElement.scrollHeight);
    // Inside the sheet, a wheel, a finger or a key are this one's own too: following stops.
    const propioAdentro = () => propio();
    d.addEventListener('pointermove', mover);
    d.addEventListener('pointerleave', sinMarca);
    for (const ev of ['wheel', 'touchstart', 'keydown']) d.addEventListener(ev, propioAdentro, { passive: true });
    return () => {
      o.disconnect();
      d.removeEventListener('pointermove', mover);
      d.removeEventListener('pointerleave', sinMarca);
      for (const ev of ['wheel', 'touchstart', 'keydown']) d.removeEventListener(ev, propioAdentro);
    };
  }, [cargas, marcarEn, sinMarca, alTexto, propio]);
  const cambiarZoom = (z) => {
    propio();
    setZoom(z);
  };
  const actual = Math.round(k * 100);
  const paso = (d) => {
    const z = d > 0 ? ZOOMS.find((n) => n > actual + 1) : ZOOMS.findLast((n) => n < actual - 1);
    if (z) cambiarZoom(z);
  };

  // ---------- The others' pointers ----------
  const dedos = mesa.otros.flatMap((o) => {
    const m = leerMarca(o.h);
    if (!m || m.pagina !== 1) return [];
    return [{ id: o.id, nombre: String(o.nombre ?? '').slice(0, 40) || 'Alguien', color: colorSeguro(o.color), left: izquierda + m.x * ancho, top: BORDE + m.y * altoPapel }];
  });

  return (
    <div className="hoja-vivo" data-angosto={(anchoVista > 0 && anchoVista < ANGOSTO) || undefined}>
      <div className="lector__barra hoja-vivo__barra" role="group" aria-label={`Herramientas de ${titulo}`}>
        <span className="lector__grupo" role="group" aria-label="Tamaño">
          <button type="button" className="lector__boton" aria-label="Achicar" title="Achicar" onClick={() => paso(-1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M5 12h14" /></svg>
          </button>
          <button type="button" className="lector__zoom" aria-pressed={zoom === 'ancho'} title="Ajustar al ancho" onClick={() => cambiarZoom('ancho')}>
            <span className="solo-lectores">Ajustar al ancho, ahora al </span>{actual} %
          </button>
          <button type="button" className="lector__boton" aria-label="Agrandar" title="Agrandar" onClick={() => paso(1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 5v14M5 12h14" /></svg>
          </button>
        </span>
        <BotonEscribir tinta={tinta} />
      </div>
      <BarraTinta tinta={tinta} alCerrar={() => {
        tinta.elegir(null);
        marco.current?.focus({ preventScroll: true });
      }} />
      <div
        ref={marco}
        className="hoja-vivo__marco"
        tabIndex={0}
        role="region"
        aria-label={`Hoja de ${titulo}`}
        onScroll={alScrollear}
        onWheel={propio}
        onTouchStart={propio}
        onKeyDown={propio}
      >
        <div
          className="hoja-vivo__paginas"
          style={{ width: Math.max(anchoVista, ancho + 2 * BORDE), height: altoPapel + 2 * BORDE }}
          onPointerMove={(e) => {
            if (e.pointerType === 'touch') return;
            const caja = e.currentTarget.getBoundingClientRect();
            marcarEn((e.clientX - caja.left - izquierda) / ancho, (e.clientY - caja.top - BORDE) / altoPapel);
          }}
          onPointerLeave={sinMarca}
        >
          <div className="hoja-vivo__papel" style={{ left: izquierda, top: BORDE, width: ancho, height: altoPapel }}>
            {/* allow-same-origin lets this page measure the sheet and hear the pointer over it. It must NEVER go with
                allow-scripts: what comes was written by someone else (documentoAislado takes any script out too). */}
            <iframe
              ref={frame}
              className="hoja-vivo__frame"
              title={`${que}: ${titulo}`}
              sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
              referrerPolicy="no-referrer"
              srcDoc={documento}
              style={{ width: ANCHO_HOJA, height: alto, transform: `scale(${k})` }}
              onLoad={() => setCargas((n) => n + 1)}
            />
            <TintaDePagina items={tinta.porPagina.get(1)} ancho={ancho} alto={null} altoTotal={altoPapel} />
          </div>
          <CapaTinta tinta={tinta} layout={layout} marco={marco} hoja />
          {dedos.map((d) => (
            <span key={d.id} className="apunte-vivo__dedo" style={{ left: d.left, top: d.top, '--color': d.color ?? SIN_COLOR }} aria-hidden="true">
              <span className="apunte-vivo__quien">{d.nombre}</span>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
