import { CONTORNO } from './contorno';
import './cargaUtn.css';

// The placeholder of the Universo UTNiano (Universo UTNiano Kit, universo/carga-utn): the UTN emblem still, and a light
// that goes around its edge with a trail, in the color of the design and through its filters (cargaUtn.css). Here, while
// a summary of El Santo Resumen comes. Only drawing: whoever shows it says what is loading.
export default function CargaUtn() {
  return (
    <div className="carga-utn" aria-hidden="true">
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
