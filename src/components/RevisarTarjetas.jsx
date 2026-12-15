import { useEffect, useId, useRef, useState } from 'react';
import Campo from './Campo';
import { TextoDeTarjeta } from './FichaDeRepaso';
import { useUI } from './ui';
import { LENGUAJES } from '../lib/laboratorio/lenguajes';
import { MAX_DORSO, MAX_FRENTE, MAX_TARJETAS } from '../lib/repaso';
import { cabeOtra, crearTarjeta } from '../lib/repasoGuardado';
import './armarTarjetas.css';

// The cards Consultron proposed, to check before keeping them: each one with Guardar, Editar and Descartar, and all at
// once. The same in Repaso (ArmarTarjetas.jsx) and in Consultron's talk (TarjetasEnCharla.jsx). Nothing is kept until
// Guardar. Keyed by the making: a new one starts again.

const cuantas = (n) => (n === 1 ? '1 tarjeta' : `${n} tarjetas`);

/** One card proposed: its two faces, where it comes from, and keep it, change it or drop it. */
function Propuesta({ propuesta, referencia, alCambiar, alGuardar, alDescartar }) {
  const [editando, setEditando] = useState(false);
  const id = useId();
  const pregunta = useRef(null);
  const editar = useRef(null);
  useEffect(() => {
    if (editando) pregunta.current?.focus();
  }, [editando]);
  const { frente, dorso, codigo, fuente, nombre } = propuesta;
  const corto = frente.slice(0, 60);
  const listo = () => {
    setEditando(false);
    requestAnimationFrame(() => editar.current?.focus());
  };
  return (
    <li ref={referencia} className="armar-tarjetas__item" aria-labelledby={`${id}-frente`}>
      {editando ? (
        <div className="armar-tarjetas__caras">
          <Campo etiqueta="Pregunta">
            <textarea ref={pregunta} className="campo__control armar-tarjetas__campo" rows={3} maxLength={MAX_FRENTE} value={frente} onChange={(e) => alCambiar({ frente: e.target.value })} />
          </Campo>
          <Campo etiqueta="Respuesta">
            <textarea className="campo__control armar-tarjetas__campo" rows={3} maxLength={MAX_DORSO} value={dorso} onChange={(e) => alCambiar({ dorso: e.target.value })} />
          </Campo>
          <p id={`${id}-frente`} className="solo-lectores">{frente}</p>
        </div>
      ) : (
        <div className="armar-tarjetas__caras">
          <div className="armar-tarjetas__cara">
            <p className="armar-tarjetas__etiqueta">Pregunta</p>
            <div id={`${id}-frente`} className="armar-tarjetas__texto"><TextoDeTarjeta texto={frente} /></div>
          </div>
          <div className="armar-tarjetas__cara">
            <p className="armar-tarjetas__etiqueta">Respuesta</p>
            <div className="armar-tarjetas__texto">{dorso ? <TextoDeTarjeta texto={dorso} /> : 'Sin respuesta.'}</div>
          </div>
        </div>
      )}
      {codigo && (
        <pre className="armar-tarjetas__codigo" tabIndex={0} role="region" aria-label={`Código en ${LENGUAJES[codigo.lenguaje]?.nombre ?? codigo.lenguaje}, en la respuesta`}>
          <code>{codigo.texto}</code>
        </pre>
      )}
      <p className="armar-tarjetas__fuente">{fuente.sinPagina ? nombre : nombre ? `${nombre}, página ${fuente.pagina}` : `Página ${fuente.pagina}`}</p>
      <div className="armar-tarjetas__botones">
        {editando ? (
          <button type="button" className="boton boton--chico" onClick={listo}>Listo</button>
        ) : (
          <>
            <button type="button" className="boton boton--chico" disabled={!frente.trim()} onClick={alGuardar}>Guardar<span className="solo-lectores"> la tarjeta {corto}</span></button>
            <button ref={editar} type="button" className="boton boton--secundario boton--chico" onClick={() => setEditando(true)}>Editar<span className="solo-lectores"> la tarjeta {corto}</span></button>
          </>
        )}
        <button type="button" className="boton boton--secundario boton--chico" onClick={alDescartar}>Descartar<span className="solo-lectores"> la tarjeta {corto}</span></button>
      </div>
    </li>
  );
}

/**
 * `propuestas`: what armado.js made, each with an `id`. `materia`: where they go (a campus number or one's own, as
 * Repaso keeps them). `Nivel`: the heading's level. `alVaciar()`: all were dropped, none kept. `armarMas`: with it, the
 * end shows «Armar más» and calls it. `alGuardar(n)`: n more were kept.
 */
export default function RevisarTarjetas({ propuestas: iniciales, materia, Nivel = 'h3', alVaciar, armarMas = null, alGuardar = () => {} }) {
  const { confirmar } = useUI();
  const [propuestas, setPropuestas] = useState(iniciales);
  const [guardadas, setGuardadas] = useState(0);
  const [aviso, setAviso] = useState('');
  const titulo = useRef(null);
  const items = useRef(new Map());
  // The focus goes to the title once what it titles is on screen: when it is born and when the list ends. Not at its
  // birth while the student is writing somewhere else: in Consultron the cards can come while the next question is typed.
  const [foco, setFoco] = useState(1);
  const alTitulo = () => setFoco((n) => n + 1);
  useEffect(() => {
    if (foco === 1 && document.activeElement?.matches?.('input:not([type=button], [type=submit]), textarea, [contenteditable]:not([contenteditable=false])')) return;
    if (foco) titulo.current?.focus();
  }, [foco]);
  const vaciar = (quedan, guardadasAhora) => {
    if (quedan.length) return;
    if (guardadasAhora) alTitulo();
    else alVaciar?.();
  };

  // The focus goes on to the next card, or to the title once there are none.
  const sacar = (id, guardadasAhora = guardadas) => {
    const i = propuestas.findIndex((p) => p.id === id);
    const resto = propuestas.filter((p) => p.id !== id);
    setPropuestas(resto);
    const siguiente = resto[Math.min(i, resto.length - 1)];
    if (siguiente) requestAnimationFrame(() => items.current.get(siguiente.id)?.querySelector('button')?.focus());
    else vaciar(resto, guardadasAhora);
  };
  const guardarUna = (p) => {
    if (!cabeOtra()) {
      setAviso(`Llegaste a las ${MAX_TARJETAS.toLocaleString('es-AR')} tarjetas. Borrá alguna para sumar otra.`);
      return false;
    }
    const id = crearTarjeta({ frente: p.frente, dorso: p.dorso, materia, fuente: p.fuente, codigo: p.codigo ?? null });
    if (!id) {
      setAviso('No se pudo guardar. Probá de nuevo.');
      return false;
    }
    return true;
  };
  const guardar = (p) => {
    if (!guardarUna(p)) return;
    setGuardadas((n) => n + 1);
    alGuardar(1);
    setAviso('Guardada.');
    sacar(p.id, guardadas + 1);
  };
  const guardarTodas = () => {
    let n = 0;
    const quedan = [];
    for (const p of propuestas) {
      if (p.frente.trim() && guardarUna(p)) n += 1;
      else quedan.push(p);
    }
    setGuardadas((g) => g + n);
    if (n) alGuardar(n);
    setPropuestas(quedan);
    if (n) setAviso(n === 1 ? 'Guardaste 1 tarjeta.' : `Guardaste ${n} tarjetas.`);
    alTitulo();
  };
  const descartarTodas = async () => {
    if (!(await confirmar({ titulo: '¿Descartar todas?', texto: 'Las tarjetas que no guardaste se pierden.', boton: 'Descartar', peligro: true }))) return;
    setPropuestas([]);
    setAviso('');
    vaciar([], guardadas);
  };
  const cambiar = (id, cambio) => setPropuestas((ps) => ps.map((p) => (p.id === id ? { ...p, ...cambio } : p)));

  if (!propuestas.length) {
    if (!guardadas) return null;
    return (
      <div className="armar-tarjetas__resultado">
        <Nivel ref={titulo} tabIndex={-1} className="armar-tarjetas__subtitulo">Guardaste {cuantas(guardadas)}</Nivel>
        <p className="armar-tarjetas__intro">Están en Repaso. Te van a tocar en las próximas rondas.</p>
        {armarMas && <button type="button" className="boton boton--secundario" onClick={armarMas}>Armar más</button>}
      </div>
    );
  }
  return (
    <div className="armar-tarjetas__resultado">
      <Nivel ref={titulo} tabIndex={-1} className="armar-tarjetas__subtitulo">{propuestas.length === 1 ? '1 tarjeta para revisar' : `${propuestas.length} tarjetas para revisar`}</Nivel>
      <p className="armar-tarjetas__intro">Editá o descartá las que no te sirvan. Se guardan en Repaso solo cuando tocás Guardar.</p>
      <div className="armar-tarjetas__botones">
        <button type="button" className="boton" onClick={guardarTodas}>{propuestas.length === 1 ? 'Guardar la tarjeta' : `Guardar las ${propuestas.length}`}</button>
        <button type="button" className="boton boton--secundario" onClick={descartarTodas}>Descartar todas</button>
      </div>
      <ol className="armar-tarjetas__lista">
        {propuestas.map((p) => (
          <Propuesta
            key={p.id}
            propuesta={p}
            referencia={(el) => (el ? items.current.set(p.id, el) : items.current.delete(p.id))}
            alCambiar={(cambio) => cambiar(p.id, cambio)}
            alGuardar={() => guardar(p)}
            alDescartar={() => {
              setAviso('');
              sacar(p.id);
            }}
          />
        ))}
      </ol>
      <p className="armar-tarjetas__aviso" role="status">{aviso}</p>
    </div>
  );
}
