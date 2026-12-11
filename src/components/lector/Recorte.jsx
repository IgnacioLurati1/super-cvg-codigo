import { useState } from 'react';
import { escalaDeRecorte, rectanguloDe } from '../../lib/consultron/tarjetas';
import { paginaEn } from './geometria';
import './recorte.css';

// «Recortar para una tarjeta»: the student drags a rectangle over a page (or touches two corners), and that piece of
// the page, drawn again sharp, goes to Repaso as the picture of a new card (VisorPdf.jsx takes it there).

export const ICONO_RECORTAR = 'M7 3v12a2 2 0 0 0 2 2h12M3 7h12a2 2 0 0 1 2 2v12';

function Icono() {
  return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={ICONO_RECORTAR} /></svg>;
}

/** The button that turns cropping on or off: in the bar, or with its name in «Más herramientas». */
export function BotonRecortar({ activo, onClick, conNombre = false, className = 'lector__boton' }) {
  return (
    <button type="button" className={className} aria-pressed={activo} title={conNombre ? undefined : 'Recortar para una tarjeta'} onClick={onClick}>
      <Icono />
      {conNombre ? <span>Recortar para una tarjeta</span> : <span className="solo-lectores">Recortar para una tarjeta</span>}
    </button>
  );
}

/** Under the main bar while cropping: what to do, the whole page for the keyboard, and the way out. */
export function BarraRecorte({ haciendo, onPaginaEntera, onCancelar }) {
  return (
    <div className="lector__recorte-barra">
      <p className="lector__recorte-texto" role="status">{haciendo ? 'Recortando…' : 'Arrastrá sobre la página lo que va en la tarjeta, o tocá dos esquinas.'}</p>
      <span className="lector__recorte-botones">
        <button type="button" className="boton boton--secundario boton--chico" disabled={haciendo} onClick={onPaginaEntera}>La página entera</button>
        <button type="button" className="boton boton--secundario boton--chico" onClick={onCancelar}>Cancelar</button>
      </span>
    </div>
  );
}

// Where a point of the layer is: the page under it (from 0) and its place there, in fractions of the page.
function puntoEn(e, capa, layout, i = null) {
  const caja = capa.getBoundingClientRect();
  const x = e.clientX - caja.left;
  const y = e.clientY - caja.top;
  const n = i ?? paginaEn(layout.tops, y);
  return { i: n, x: (x - layout.izquierdas[n]) / layout.anchos[n], y: (y - layout.tops[n]) / layout.altos[n] };
}

/** Over the pages while cropping: the rectangle being dragged, and the first corner touched. `onRecorte({ pagina,
 * rect })`, with the page from 1 and the rectangle in fractions of it (rectanguloDe). */
export function CapaRecorte({ layout, onRecorte }) {
  // { i, a, b }: the page and the two corners while dragging; `esquina`: { i, x, y } of a touch, waiting for the other.
  const [arrastre, setArrastre] = useState(null);
  const [esquina, setEsquina] = useState(null);
  const alBajar = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const p = puntoEn(e, e.currentTarget, layout);
    if (p.x < 0 || p.x > 1 || p.y < 0 || p.y > 1) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setArrastre({ i: p.i, a: p, b: p });
  };
  const alMover = (e) => {
    if (!arrastre) return;
    setArrastre({ ...arrastre, b: puntoEn(e, e.currentTarget, layout, arrastre.i) });
  };
  const alSoltar = (e) => {
    if (!arrastre) return;
    const b = puntoEn(e, e.currentTarget, layout, arrastre.i);
    const rect = rectanguloDe(arrastre.a, b);
    setArrastre(null);
    if (rect) {
      setEsquina(null);
      onRecorte({ pagina: arrastre.i + 1, rect });
      return;
    }
    // A touch: the first corner, or the second one of the same page.
    const otra = esquina?.i === arrastre.i ? rectanguloDe(esquina, arrastre.a) : null;
    if (otra) {
      setEsquina(null);
      onRecorte({ pagina: arrastre.i + 1, rect: otra });
    } else setEsquina({ i: arrastre.i, x: arrastre.a.x, y: arrastre.a.y });
  };
  const rect = arrastre && rectanguloDe(arrastre.a, arrastre.b, 0);
  const caja = (i, r) => ({ left: layout.izquierdas[i] + r.x * layout.anchos[i], top: layout.tops[i] + r.y * layout.altos[i], width: r.ancho * layout.anchos[i], height: r.alto * layout.altos[i] });
  return (
    <div
      className="lector__recorte-capa"
      aria-hidden="true"
      onPointerDown={alBajar}
      onPointerMove={alMover}
      onPointerUp={alSoltar}
      onPointerCancel={() => setArrastre(null)}
      onClick={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      {rect && <span className="lector__recorte-marco" style={caja(arrastre.i, rect)} />}
      {esquina && !arrastre && <span className="lector__recorte-esquina" style={{ left: layout.izquierdas[esquina.i] + esquina.x * layout.anchos[esquina.i], top: layout.tops[esquina.i] + esquina.y * layout.altos[esquina.i] }} />}
    </div>
  );
}

/** That piece of a page as a PNG: the page drawn again at a scale that makes it sharp, and cut. */
export async function recortarPagina(pdf, numero, rect) {
  const hoja = await pdf.getPage(numero);
  const base = hoja.getViewport({ scale: 1 });
  const vista = hoja.getViewport({ scale: escalaDeRecorte({ ancho: base.width, alto: base.height }, rect) });
  const pagina = document.createElement('canvas');
  pagina.width = Math.floor(vista.width);
  pagina.height = Math.floor(vista.height);
  try {
    await hoja.render({ canvas: pagina, viewport: vista }).promise;
    const x = Math.round(rect.x * pagina.width);
    const y = Math.round(rect.y * pagina.height);
    const recorte = document.createElement('canvas');
    recorte.width = Math.max(1, Math.round(rect.ancho * pagina.width));
    recorte.height = Math.max(1, Math.round(rect.alto * pagina.height));
    recorte.getContext('2d').drawImage(pagina, x, y, recorte.width, recorte.height, 0, 0, recorte.width, recorte.height);
    const blob = await new Promise((listo) => recorte.toBlob(listo, 'image/png'));
    recorte.width = 0;
    if (!blob) throw new Error('sin imagen');
    return blob;
  } finally {
    pagina.width = 0;
  }
}
