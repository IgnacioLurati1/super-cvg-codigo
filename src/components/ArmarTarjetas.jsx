import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Campo from './Campo';
import ElegirMateria from './ElegirMateria';
import { TextoDeTarjeta } from './FichaDeRepaso';
import { useUI } from './ui';
import { apuntesDe, resumenesDe } from '../lib/consultron/apuntes';
import { datosParaTarjetas, faseDelModelo, quienArma, revisarYEsperar, useConsultron } from '../lib/consultron/motor';
import { porQueNoNube, quedanHoy, usaGemini, usePermisosNube } from '../lib/consultron/nube';
import { ESQUEMA_TARJETAS, LARGO_COMPU, LETRAS, MAX_ARMADAS, leerTarjetas, lotesDeTarjetas, pedidoDeTarjetas } from '../lib/consultron/tarjetas';
import { cancelarLectura, cuentaDe, leerPdfs, textosDe, useIndicePdf } from '../lib/indicePdf';
import { docDe } from '../lib/lectura';
import { LENGUAJES } from '../lib/laboratorio/lenguajes';
import { MAX_DORSO, MAX_FRENTE, MAX_TARJETAS } from '../lib/repaso';
import { cabeOtra, crearTarjeta } from '../lib/repasoGuardado';
import './armarTarjetas.css';

// «Armar tarjetas con Consultron», in Repaso: the student picks a course and a unit or one PDF of it, Consultron reads
// it and proposes cards, each with the page it comes from. Nothing is kept until the student saves it. What is asked
// and how the answer is checked is in consultron/tarjetas.js; who answers (Gemini or the computer), in motor.js.

/** PDFs of a unit read at most: a unit with thirty files would take long and spread the cards too thin. */
const PDF_POR_UNIDAD = 8;

const cuantas = (n) => (n === 1 ? '1 tarjeta' : `${n} tarjetas`);

/** The PDFs of a course by unit (its campus section or its category), in their order; the summaries of El Santo
 * Resumen, together at the end. */
function porUnidad(pdfs) {
  const unidades = new Map();
  for (const p of pdfs) {
    const clave = p.resumenId ? 'santo' : `${p.propio ? 'p' : 'c'}:${p.seccionId ?? p.seccion ?? ''}`;
    if (!unidades.has(clave)) unidades.set(clave, { valor: `u${unidades.size}`, nombre: p.seccion || 'Sin unidad', santo: Boolean(p.resumenId), pdfs: [] });
    unidades.get(clave).pdfs.push(p);
  }
  return [...unidades.values()];
}

// The course for apuntesDe: a campus number, or one of the student's own by «propia:».
const comoBusca = (materia) => (typeof materia === 'string' ? `propia:${materia}` : String(materia));

/** Why Consultron can't make cards now, by the model's phase. */
function sinConsultron(fase, gemini) {
  if (gemini && quedanHoy() === 0) return 'Por hoy no te quedan preguntas con Gemini.';
  if (fase === 'no-puede') return 'En esta compu, Consultron arma tarjetas con Gemini. Prendé «Usar Gemini» en Consultron.';
  if (fase === 'falla') return 'Consultron no pudo arrancar en tu compu. Probá de nuevo en Consultron.';
  return 'Para armar tarjetas, prendé «Usar Gemini» o bajá Consultron a tu compu.';
}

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
      <p className="armar-tarjetas__fuente">{nombre ? `${nombre}, página ${fuente.pagina}` : `Página ${fuente.pagina}`}</p>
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

/** `materias`: useMaterias of ElegirMateria, as Repaso has it. */
export default function ArmarTarjetas({ materias }) {
  const { confirmar } = useUI();
  const { estado } = useConsultron();
  const permisos = usePermisosNube();
  const lectura = useIndicePdf();
  const [materia, setMateria] = useState(null);
  // The units and PDFs of the course chosen: { materia, unidades } once they came, { materia, error } if they didn't.
  const [fuentes, setFuentes] = useState(null);
  const [elegido, setElegido] = useState('');
  // 'leyendo' (the PDFs), 'armando' (the model), or null.
  const [fase, setFase] = useState(null);
  const [tanda, setTanda] = useState(null);
  const [problema, setProblema] = useState(null);
  const [propuestas, setPropuestas] = useState([]);
  const [deMateria, setDeMateria] = useState(null);
  const [guardadas, setGuardadas] = useState(0);
  const [aviso, setAviso] = useState('');
  const control = useRef(null);
  const titulo = useRef(null);
  const items = useRef(new Map());
  const elegir = useRef(null);

  // The units and PDFs of a course: one read of its contents (conCache), when it is chosen. With them, the summaries
  // students published in El Santo Resumen for it: if it doesn't answer, the course's own go alone.
  useEffect(() => {
    if (materia === null) return undefined;
    let vivo = true;
    apuntesDe(comoBusca(materia))
      .then(async ({ pdfs, elegidas }) => {
        const santo = elegidas.length === 1 ? await resumenesDe(elegidas[0].nombre).catch(() => []) : [];
        if (vivo) setFuentes({ materia, unidades: porUnidad([...pdfs, ...santo]) });
      })
      .catch(() => vivo && setFuentes({ materia, error: true }));
    return () => {
      vivo = false;
    };
  }, [materia]);
  // The focus goes to the title once what it titles is on screen.
  const [foco, setFoco] = useState(0);
  const alTitulo = () => setFoco((n) => n + 1);
  useEffect(() => {
    if (foco) titulo.current?.focus();
  }, [foco]);
  // Leaving Repaso stops what is being made.
  useEffect(() => () => control.current?.abort(), []);

  const listas = fuentes?.materia === materia ? fuentes : null;
  const unidades = listas?.unidades ?? [];
  const pdfsDe = (valor) => {
    if (valor.startsWith('u')) return unidades.find((u) => u.valor === valor)?.pdfs.slice(0, PDF_POR_UNIDAD) ?? [];
    const pdf = unidades.flatMap((u) => u.pdfs).find((p) => `d${docDe(p)}` === valor);
    return pdf ? [pdf] : [];
  };
  const ocupado = fase !== null;

  const cambiarMateria = (m) => {
    setMateria(m);
    setElegido('');
    setProblema(null);
  };

  const armar = async (e) => {
    e.preventDefault();
    if (ocupado) return;
    const pdfs = elegido ? pdfsDe(elegido) : [];
    if (!pdfs.length) {
      setProblema({ texto: 'Elegí qué leer.', campo: true });
      elegir.current?.focus();
      return;
    }
    const corte = new AbortController();
    control.current = corte;
    const unaSola = pdfs.length === 1;
    setProblema(null);
    setAviso('');
    setFase('leyendo');
    const terminar = (problemaNuevo) => {
      if (control.current === corte) control.current = null;
      setFase(null);
      setTanda(null);
      if (problemaNuevo) setProblema(problemaNuevo);
    };
    try {
      // The PDFs, two at a time and once each: what was read before comes from memory or this browser.
      await leerPdfs(pdfs);
      if (corte.signal.aborted) return terminar({ texto: 'Lo frenaste.' });
      const leidos = textosDe(pdfs);
      if (!leidos.length) {
        const cuenta = cuentaDe(pdfs);
        return terminar({ texto: cuenta.grandes ? (unaSola ? 'Ese PDF es muy grande para leerlo acá.' : 'Esos PDF son muy grandes para leerlos acá.') : 'No se pudo bajar el apunte. Probá de nuevo.' });
      }
      const docs = leidos.map(({ item, paginas }) => ({ doc: docDe(item), nombre: item.nombre, paginas }));
      setFase('armando');
      let por = quienArma();
      if (!por) {
        const faseModelo = await revisarYEsperar();
        por = quienArma();
        if (!por) return terminar({ texto: sinConsultron(faseModelo, usaGemini()), aConsultron: true });
      }
      const intentar = async (quien) => {
        const lotes = lotesDeTarjetas(docs, { letras: LETRAS[quien], pedidos: quien === 'nube' ? Math.min(2, quedanHoy() ?? 2) || 1 : 2 });
        const hechas = [];
        let fallo = false;
        for (let i = 0; i < lotes.length && !corte.signal.aborted && hechas.length < MAX_ARMADAS; i += 1) {
          setTanda(lotes.length > 1 ? { n: i + 1, de: lotes.length } : null);
          const json = await datosParaTarjetas(pedidoDeTarjetas(lotes[i]), ESQUEMA_TARJETAS, { por: quien, senal: corte.signal, largo: LARGO_COMPU });
          if (!json) fallo = true;
          hechas.push(...leerTarjetas(json, lotes[i], { vistas: hechas.map((t) => t.frente), tope: MAX_ARMADAS - hechas.length }));
        }
        return { hechas, fallo, sinTexto: !lotes.length };
      };
      let r = await intentar(por);
      // Gemini didn't answer: the model of the computer, if it's in this browser.
      if (por === 'nube' && r.fallo && !r.hechas.length && !corte.signal.aborted && ['listo', 'bajado', 'preparando'].includes(faseDelModelo())) {
        por = 'compu';
        r = await intentar('compu');
      }
      if (corte.signal.aborted) return terminar({ texto: 'Lo frenaste.' });
      if (r.sinTexto) return terminar({ texto: unaSola ? 'Ese PDF no tiene texto para leer. Puede ser un escaneo.' : 'Esos PDF no tienen texto para leer. Pueden ser escaneos.' });
      if (!r.hechas.length) {
        if (r.fallo) return terminar({ texto: por === 'nube' ? porQueNoNube() : 'Consultron se trabó. Probá de nuevo.' });
        return terminar({ texto: 'Consultron no encontró nada para una tarjeta en esos apuntes. Probá con otra unidad.' });
      }
      setPropuestas(r.hechas.map((t, i) => ({ ...t, id: `${Date.now()}-${i}` })));
      setDeMateria(materia);
      setGuardadas(0);
      terminar(null);
      alTitulo();
    } catch {
      terminar({ texto: 'Algo falló. Probá de nuevo.' });
    }
    return undefined;
  };

  const frenar = () => {
    if (fase === 'leyendo') cancelarLectura();
    control.current?.abort();
  };

  // The focus goes on to the next card, or to the title once there are none.
  const sacar = (id) => {
    const i = propuestas.findIndex((p) => p.id === id);
    const resto = propuestas.filter((p) => p.id !== id);
    setPropuestas(resto);
    const siguiente = resto[Math.min(i, resto.length - 1)];
    if (siguiente) requestAnimationFrame(() => items.current.get(siguiente.id)?.querySelector('button')?.focus());
    else alTitulo();
  };
  const guardarUna = (p) => {
    if (!cabeOtra()) {
      setAviso(`Llegaste a las ${MAX_TARJETAS.toLocaleString('es-AR')} tarjetas. Borrá alguna para sumar otra.`);
      return false;
    }
    const id = crearTarjeta({ frente: p.frente, dorso: p.dorso, materia: deMateria, fuente: p.fuente, codigo: p.codigo ?? null });
    if (!id) {
      setAviso('No se pudo guardar. Probá de nuevo.');
      return false;
    }
    return true;
  };
  const guardar = (p) => {
    if (!guardarUna(p)) return;
    setGuardadas((n) => n + 1);
    setAviso('Guardada.');
    sacar(p.id);
  };
  const guardarTodas = () => {
    let n = 0;
    const quedan = [];
    for (const p of propuestas) {
      if (p.frente.trim() && guardarUna(p)) n += 1;
      else quedan.push(p);
    }
    setGuardadas((g) => g + n);
    setPropuestas(quedan);
    if (n) setAviso(n === 1 ? 'Guardaste 1 tarjeta.' : `Guardaste ${n} tarjetas.`);
    alTitulo();
  };
  const descartarTodas = async () => {
    if (!(await confirmar({ titulo: '¿Descartar todas?', texto: 'Las tarjetas que no guardaste se pierden.', boton: 'Descartar', peligro: true }))) return;
    setPropuestas([]);
    setAviso('');
    alTitulo();
  };
  const cambiar = (id, cambio) => setPropuestas((ps) => ps.map((p) => (p.id === id ? { ...p, ...cambio } : p)));

  let progreso = '';
  if (fase === 'leyendo') progreso = lectura.leyendo && lectura.total > 1 ? `Leyendo los PDF, ${Math.min(lectura.actual, lectura.total)} de ${lectura.total}…` : 'Leyendo el apunte…';
  else if (fase === 'armando') {
    if (['bajando', 'preparando', 'revisando'].includes(estado.fase) && !permisos.todo) progreso = 'Preparando Consultron en tu compu…';
    else progreso = tanda ? `Armando las tarjetas, tanda ${tanda.n} de ${tanda.de}…` : 'Armando las tarjetas…';
  }

  const hayPropuestas = propuestas.length > 0;
  const terminadas = !hayPropuestas && guardadas > 0;

  return (
    <section className="armar-tarjetas" aria-labelledby="armar-tarjetas-titulo">
      <h2 id="armar-tarjetas-titulo" ref={hayPropuestas || terminadas ? undefined : titulo} tabIndex={-1}>Armar tarjetas con Consultron</h2>
      {!hayPropuestas && !terminadas && (
        <>
          <p className="armar-tarjetas__intro">Consultron lee una unidad o un PDF y te propone tarjetas. Las revisás antes de guardarlas.</p>
          <form className="armar-tarjetas__elegir" onSubmit={armar} noValidate>
            <div className="armar-tarjetas__campos">
              <ElegirMateria valor={materia} materias={materias} alElegir={cambiarMateria} ninguna="Elegí una materia" />
              <Campo etiqueta="Qué leer" error={problema?.campo ? problema.texto : undefined}>
                <select ref={elegir} className="campo__control" value={elegido} disabled={materia === null || !listas || ocupado} onChange={(e) => setElegido(e.target.value)}>
                  <option value="">{materia === null ? 'Primero, la materia' : !listas ? 'Buscando los apuntes…' : listas.error ? 'No se pudieron traer' : unidades.length ? 'Elegí una unidad o un PDF' : 'No tiene PDF'}</option>
                  {unidades.map((u) => (
                    <optgroup key={u.valor} label={u.nombre}>
                      {u.pdfs.length > 1 && <option value={u.valor}>{u.santo ? 'Todos' : 'Toda la unidad'}, {Math.min(u.pdfs.length, PDF_POR_UNIDAD)} PDF</option>}
                      {u.pdfs.map((p) => <option key={docDe(p)} value={`d${docDe(p)}`}>{p.nombre}</option>)}
                    </optgroup>
                  ))}
                </select>
              </Campo>
            </div>
            {listas?.error && <p className="armar-tarjetas__nota">No pudimos traer los apuntes del campus. Probá de nuevo en un rato.</p>}
            <div className="armar-tarjetas__botones">
              {ocupado ? (
                <button type="button" className="boton boton--secundario" onClick={frenar}>Frenar</button>
              ) : (
                <button type="submit" className="boton">Armar tarjetas</button>
              )}
            </div>
            {permisos.todo && !ocupado && <p className="armar-tarjetas__nota">Usa hasta dos de tus preguntas del día con Gemini.</p>}
          </form>
        </>
      )}
      <p className="armar-tarjetas__progreso" role="status">{progreso}</p>
      {problema && !problema.campo && (
        <p className="armar-tarjetas__problema" role="alert">
          {problema.texto}
          {problema.aConsultron && <> <Link to="/consultron">Ir a Consultron</Link></>}
        </p>
      )}

      {hayPropuestas && (
        <div className="armar-tarjetas__resultado">
          <h3 ref={titulo} tabIndex={-1} className="armar-tarjetas__subtitulo">{propuestas.length === 1 ? '1 tarjeta para revisar' : `${propuestas.length} tarjetas para revisar`}</h3>
          <p className="armar-tarjetas__intro">Editá o descartá las que no te sirvan. Se guardan solo cuando tocás Guardar.</p>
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
        </div>
      )}
      {terminadas && (
        <div className="armar-tarjetas__resultado">
          <h3 ref={titulo} tabIndex={-1} className="armar-tarjetas__subtitulo">Guardaste {cuantas(guardadas)}</h3>
          <p className="armar-tarjetas__intro">Te van a tocar en las próximas rondas.</p>
          <button type="button" className="boton boton--secundario" onClick={() => {
            setGuardadas(0);
            setAviso('');
            requestAnimationFrame(() => elegir.current?.focus());
          }}>Armar más</button>
        </div>
      )}
      <p className="armar-tarjetas__aviso" role="status">{hayPropuestas ? aviso : ''}</p>
    </section>
  );
}
