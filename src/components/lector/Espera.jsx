import CargaUtn from '../cargaUtn/CargaUtn';
import './espera.css';

/** While a PDF comes or opens: the reader's bar and a sheet of the shape of what is coming, marked busy. Not a live
 * region: it is born with its text, and that is not announced. Light, so it can show before the reader loads.
 * `emblema`: a summary of El Santo Resumen, with the UTN emblem over a blank sheet. */
export default function EsperaLector({ emblema = false }) {
  return (
    <div className="lector lector--esperando" aria-busy="true">
      <span className="solo-lectores">{emblema ? 'Abriendo el resumen' : 'Abriendo el PDF'}</span>
      <div className="lector__barra lector__barra--esqueleto" aria-hidden="true"><i /><i /><i /></div>
      <div className="lector__marco" aria-hidden="true">
        {emblema ? (
          // The emblem over the sheet, not in it: the sheet takes the paper's filters, the light keeps the design's color.
          <>
            <div className="lector__hoja-esperando lector__hoja-esperando--sola" />
            <CargaUtn />
          </>
        ) : (
          <div className="lector__hoja-esperando lector__hoja-esperando--sola"><i /><i /><i /><i /><i /><i /></div>
        )}
      </div>
    </div>
  );
}
