import { useEffect, useId, useState } from 'react';
import { MAX_DORSO, MAX_FRENTE } from '../../lib/repaso';

// A card of Repaso made without leaving the PDF. What the student marks goes to the field that is taking it (the
// question first, then the answer); both can be written by hand, swapped, and a crop of a page goes on the side that
// is taking. Saving keeps the student on the same page (VisorPdf.jsx keeps the draft).
//   borrador: { pregunta, respuesta, toma: 'pregunta' | 'respuesta', imagen: { blob, en: 'frente' | 'dorso' } | null, pagina }

const CAMPOS = [
  { id: 'pregunta', nombre: 'Pregunta', cara: 'frente', max: MAX_FRENTE },
  { id: 'respuesta', nombre: 'Respuesta', cara: 'dorso', max: MAX_DORSO },
];

function useUrlDe(blob) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!blob) return undefined;
    const u = URL.createObjectURL(blob);
    Promise.resolve().then(() => setUrl(u));
    return () => {
      URL.revokeObjectURL(u);
      setUrl(null);
    };
  }, [blob]);
  return url;
}

export default function TarjetaDelPdf({ borrador, onCambiar, onGuardar, onCerrar, guardando = false, falta = '', plegada: plegadaAfuera = false }) {
  const id = useId();
  // Folded, only its head: the pages under it can be read and marked. While cropping it folds by itself.
  const [plegadaPropia, setPlegadaPropia] = useState(false);
  const plegada = plegadaAfuera || plegadaPropia;
  const [grande, setGrande] = useState(false);
  const url = useUrlDe(borrador.imagen?.blob ?? null);
  const darVuelta = () =>
    onCambiar({
      pregunta: borrador.respuesta,
      respuesta: borrador.pregunta,
      toma: borrador.toma === 'pregunta' ? 'respuesta' : 'pregunta',
      imagen: borrador.imagen ? { ...borrador.imagen, en: borrador.imagen.en === 'frente' ? 'dorso' : 'frente' } : null,
    });

  return (
    <section className="lector-tarjeta" data-plegada={plegada ? '' : undefined} aria-labelledby={`${id}-titulo`}>
      <div className="lector-tarjeta__cabeza">
        <h2 id={`${id}-titulo`} className="lector-tarjeta__titulo">Tarjeta de Repaso</h2>
        <button type="button" className="lector__boton lector-tarjeta__plegar" aria-expanded={!plegada} aria-controls={`${id}-cuerpo`} aria-label={plegada ? 'Abrir la tarjeta' : 'Plegar la tarjeta'} disabled={plegadaAfuera} onClick={() => setPlegadaPropia((p) => !p)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button type="button" className="lector__boton" aria-label="Cerrar la tarjeta" onClick={onCerrar}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      </div>
      <div id={`${id}-cuerpo`} className="lector-tarjeta__cuerpo" hidden={plegada}>
      <p className="lector-tarjeta__ayuda" role="status">Lo que marques va a {borrador.toma === 'pregunta' ? 'la pregunta' : 'la respuesta'}.</p>
      {CAMPOS.map((c) => {
        const tomando = borrador.toma === c.id;
        return (
          <div key={c.id} className="lector-tarjeta__campo" data-toma={tomando ? '' : undefined}>
            <div className="lector-tarjeta__fila">
              <label htmlFor={`${id}-${c.id}`} className="lector-tarjeta__nombre">{c.nombre}</label>
              <button type="button" className="lector-tarjeta__toma" aria-pressed={tomando} onClick={() => onCambiar({ toma: c.id })}>
                Recibe lo marcado
              </button>
            </div>
            <textarea
              id={`${id}-${c.id}`}
              className="campo__control lector-tarjeta__texto"
              rows={c.id === 'pregunta' ? 2 : 3}
              maxLength={c.max}
              value={borrador[c.id]}
              aria-describedby={c.id === 'pregunta' && falta ? `${id}-falta` : undefined}
              aria-invalid={c.id === 'pregunta' && falta ? 'true' : undefined}
              onFocus={() => !tomando && onCambiar({ toma: c.id })}
              onChange={(e) => onCambiar({ [c.id]: e.target.value })}
            />
            {c.id === 'pregunta' && falta && <p id={`${id}-falta`} className="lector-tarjeta__falta">{falta}</p>}
            {url && borrador.imagen.en === c.cara && (
              <div className="lector-tarjeta__imagen">
                <button type="button" className="lector-tarjeta__ver" aria-pressed={grande} aria-label={grande ? 'Achicar el recorte' : 'Agrandar el recorte'} onClick={() => setGrande((g) => !g)}>
                  <img src={url} alt={`Recorte de la página ${borrador.pagina}`} data-grande={grande ? '' : undefined} />
                </button>
                <button type="button" className="boton boton--secundario boton--chico" onClick={() => onCambiar({ imagen: null })}>Sacar el recorte</button>
              </div>
            )}
          </div>
        );
      })}
      <div className="lector-tarjeta__botones">
        <button type="button" className="boton boton--secundario boton--chico" onClick={darVuelta}>Dar vuelta</button>
        <button type="button" className="boton boton--chico" onClick={onGuardar} aria-disabled={guardando ? 'true' : undefined}>{guardando ? 'Guardando' : 'Guardar en Repaso'}</button>
      </div>
      </div>
    </section>
  );
}
