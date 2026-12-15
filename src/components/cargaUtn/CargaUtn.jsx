import { useLayoutEffect, useRef } from 'react';
import { CONTORNO } from './contorno';
import './cargaUtn.css';

// One lap of the light, as in cargaUtn.css.
const VUELTA = 2400;

// The placeholder of the Universo UTNiano (Universo UTNiano Kit, universo/carga-utn): the UTN emblem still, and a light
// that goes around its edge with a trail, in the color of the design and through its filters (cargaUtn.css). Here, while
// a summary of El Santo Resumen comes. Only drawing: whoever shows it says what is loading.
//
// The wait of a summary is put together again on its way (the download, then its reader, then the summary drawing
// under it). The light starts where the page's clock says, not at the start of a lap, so the change doesn't show; set
// before it is painted.
export default function CargaUtn() {
  const caja = useRef(null);
  useLayoutEffect(() => {
    caja.current?.style.setProperty('--carga-desfase', `${-Math.round(performance.now() % VUELTA)}ms`);
  }, []);
  return (
    <div ref={caja} className="carga-utn" aria-hidden="true">
      <svg viewBox="-6 -6 96.3 112" focusable="false">
        <path className="carga-utn__base" d={CONTORNO} />
        <g className="carga-utn__luz">
          <path className="carga-utn__estela" d={CONTORNO} pathLength="100" />
          <path className="carga-utn__haz" d={CONTORNO} pathLength="100" />
        </g>
      </svg>
    </div>
  );
}
