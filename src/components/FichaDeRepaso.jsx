import { Fragment, useEffect, useId, useState } from 'react';
import Formula from './consultron/Formula';
import { leerDeBodega } from '../lib/bodega';
import { partesDeLinea } from '../lib/consultron/pedido';
import { LENGUAJES } from '../lib/laboratorio/lenguajes';
import { usuarioActual } from '../lib/mio';
import './fichaDeRepaso.css';

// The index card of Repaso and the end of a round, the same in the student's Repaso and in Repaso en grupo of a live
// session.

/** A card's text, line by line, with its formulas drawn (between dollars, as in Consultron's answers). */
export function TextoDeTarjeta({ texto }) {
  const lineas = texto.split('\n');
  return lineas.map((linea, n) => (
    <Fragment key={n}>
      {partesDeLinea(linea, 0).map((p, i) => (p.formula !== undefined ? <Formula key={i} latex={p.formula} bloque={p.bloque} /> : p.fuerte ? <strong key={i}>{p.texto}</strong> : p.codigo ? <code key={i}>{p.texto}</code> : <span key={i}>{p.texto}</span>))}
      {n < lineas.length - 1 && <br />}
    </Fragment>
  ));
}

/** The picture of a card, from this browser (bodega.js). Nothing while it comes, or if it's not here. */
export function useImagenDeTarjeta(id) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!id) return undefined;
    let vivo = true;
    let hecha = null;
    leerDeBodega(usuarioActual(), id, 'imagen.png')
      .then((blob) => {
        if (!vivo) return;
        hecha = URL.createObjectURL(blob);
        setUrl(hecha);
      })
      .catch(() => {});
    return () => {
      vivo = false;
      if (hecha) URL.revokeObjectURL(hecha);
      setUrl(null);
    };
  }, [id]);
  return url;
}

function Codigo({ codigo, alProbar }) {
  return (
    <div className="repaso-ficha__codigo">
      <pre tabIndex={0} role="region" aria-label={`Código en ${LENGUAJES[codigo.lenguaje]?.nombre ?? codigo.lenguaje}`}>
        <code>{codigo.texto}</code>
      </pre>
      {alProbar && <button type="button" className="boton boton--secundario boton--chico" onClick={() => alProbar(codigo)}>Probar en el Laboratorio</button>}
    </div>
  );
}

/**
 * One card on paper: the question in front, and once turned, the answer under it. A picture or code goes on its face;
 * the ones of the front show again on the back, under the question. `alProbar(codigo)`: opens it in the Laboratorio;
 * `alVerFuente(fuente)`: opens the file it came from at its page. Without them, no buttons.
 */
export function Ficha({ tarjeta, materia, color, vuelta, alProbar = null, alVerFuente = null }) {
  const imagen = useImagenDeTarjeta(tarjeta.imagen?.id);
  const { codigo, fuente } = tarjeta;
  const foto = (cara) => imagen && <img className={`repaso-ficha__imagen${cara === 'dorso' && tarjeta.imagen.en === 'frente' ? ' repaso-ficha__imagen--chica' : ''}`} src={imagen} alt={tarjeta.imagen.en === 'frente' ? 'Imagen de la pregunta' : 'Imagen de la respuesta'} />;
  return (
    <div className={`repaso-ficha${vuelta ? ' repaso-ficha--vuelta' : ''}`} style={{ '--m': color }}>
      <div className="repaso-ficha__cara repaso-ficha__frente" aria-hidden={vuelta} inert={vuelta}>
        <p className="repaso-ficha__materia">{materia}</p>
        <div className="repaso-ficha__texto"><TextoDeTarjeta texto={tarjeta.frente} /></div>
        {tarjeta.imagen?.en === 'frente' && foto('frente')}
        {codigo?.en === 'frente' && <Codigo codigo={codigo} />}
      </div>
      <div className="repaso-ficha__cara repaso-ficha__dorso" aria-hidden={!vuelta} inert={!vuelta}>
        <div className="repaso-ficha__pregunta"><TextoDeTarjeta texto={tarjeta.frente} /></div>
        {tarjeta.imagen?.en === 'frente' && foto('dorso')}
        {codigo?.en === 'frente' && <Codigo codigo={codigo} alProbar={alProbar} />}
        <div className={`repaso-ficha__texto${tarjeta.dorso ? '' : ' repaso-ficha__texto--vacio'}`}>{tarjeta.dorso ? <TextoDeTarjeta texto={tarjeta.dorso} /> : 'Esta tarjeta no tiene respuesta escrita.'}</div>
        {tarjeta.imagen?.en === 'dorso' && foto('dorso')}
        {codigo?.en === 'dorso' && <Codigo codigo={codigo} alProbar={alProbar} />}
        {fuente && alVerFuente && (
          <button type="button" className="boton boton--secundario boton--chico repaso-ficha__fuente" aria-haspopup="dialog" onClick={() => alVerFuente(fuente)}>
            {/* One piece: the button spaces its children apart. */}
            <span>Ver en el apunte{!fuente.sinPagina && <span className="repaso-ficha__pagina">, página {fuente.pagina}</span>}</span>
          </button>
        )}
      </div>
    </div>
  );
}

/** The end of a round: the pile with the stamp of how many went by, the title, and what the screen adds under it. */
export function FinDeRonda({ ref, hechas, titulo, Nivel = 'h2', children }) {
  const id = useId();
  return (
    <section className="repaso-fin" ref={ref} tabIndex={-1} aria-labelledby={id}>
      <div className="repaso-fin__pila" aria-hidden="true">
        {[0, 1, 2].map((i) => <span key={i} className="repaso-pila__capa" style={{ '--i': i }} />)}
        <span className="repaso-fin__sello">{hechas}</span>
      </div>
      <Nivel id={id} className="repaso-fin__titulo">{titulo}</Nivel>
      {children}
    </section>
  );
}
