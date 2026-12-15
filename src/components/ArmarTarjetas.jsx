import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Campo from './Campo';
import ElegirMateria from './ElegirMateria';
import RevisarTarjetas from './RevisarTarjetas';
import { apuntesDe, esDeTexto, resumenesDe } from '../lib/consultron/apuntes';
import { armarTarjetas } from '../lib/consultron/armado';
import { useConsultron } from '../lib/consultron/motor';
import { usePermisosNube } from '../lib/consultron/nube';
import { cancelarLectura, useIndicePdf } from '../lib/indicePdf';
import { docDe } from '../lib/lectura';
import './armarTarjetas.css';

// «Armar tarjetas con Consultron», in Repaso: the student picks a course and a unit or one PDF of it, Consultron reads
// it and proposes cards, each with the page it comes from. Nothing is kept until the student saves it. How they are made
// is in consultron/armado.js, the same as in Consultron's talk; checking them, in RevisarTarjetas.jsx.

/** PDFs of a unit read at most: a unit with thirty files would take long and spread the cards too thin. */
const PDF_POR_UNIDAD = 8;

/** «3 PDF», «2 resúmenes»: what «Todos» of El Santo Resumen reads. */
const cuantosResumenes = (lista) => (lista.some(esDeTexto) ? `${lista.length} ${lista.length === 1 ? 'resumen' : 'resúmenes'}` : `${lista.length} PDF`);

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

/** `materias`: useMaterias of ElegirMateria, as Repaso has it. `materiaInicial`: the course chosen when it opens. In
 * Consultron's talk (`enCharla`), without its title: the question is the title, `Nivel` the level under it. */
export default function ArmarTarjetas({ materias, materiaInicial = null, enCharla = false, Nivel = 'h3' }) {
  const { estado } = useConsultron();
  const permisos = usePermisosNube();
  const lectura = useIndicePdf();
  const [materia, setMateria] = useState(materiaInicial);
  // The units and PDFs of the course chosen: { materia, unidades } once they came, { materia, error } if they didn't.
  const [fuentes, setFuentes] = useState(null);
  const [elegido, setElegido] = useState('');
  // 'leyendo' (the PDFs), 'armando' (the model), or null.
  const [fase, setFase] = useState(null);
  const [tanda, setTanda] = useState(null);
  const [problema, setProblema] = useState(null);
  // The cards made, to check: { id, propuestas, materia }.
  const [armado, setArmado] = useState(null);
  const control = useRef(null);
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
    setProblema(null);
    let r;
    try {
      r = await armarTarjetas(pdfs, { senal: corte.signal, alFase: setFase, alTanda: setTanda });
    } catch {
      r = { problema: { texto: 'Algo falló. Probá de nuevo.' } };
    }
    if (control.current === corte) control.current = null;
    setFase(null);
    setTanda(null);
    if (r.problema) setProblema(r.problema);
    else setArmado({ id: Date.now(), materia, propuestas: r.hechas.map((t, i) => ({ ...t, id: `${Date.now()}-${i}` })) });
  };

  const frenar = () => {
    if (fase === 'leyendo') cancelarLectura();
    control.current?.abort();
  };
  const otraVez = () => {
    setArmado(null);
    requestAnimationFrame(() => elegir.current?.focus());
  };

  let progreso = '';
  if (fase === 'leyendo') progreso = lectura.leyendo && lectura.total > 1 ? `Leyendo los PDF, ${Math.min(lectura.actual, lectura.total)} de ${lectura.total}…` : 'Leyendo el apunte…';
  else if (fase === 'armando') {
    if (['bajando', 'preparando', 'revisando'].includes(estado.fase) && !permisos.todo) progreso = 'Preparando Consultron en tu compu…';
    else progreso = tanda ? `Armando las tarjetas, tanda ${tanda.n} de ${tanda.de}…` : 'Armando las tarjetas…';
  }

  return (
    <section className={`armar-tarjetas${enCharla ? ' armar-tarjetas--charla' : ''}`} aria-labelledby={enCharla ? undefined : 'armar-tarjetas-titulo'} aria-label={enCharla ? 'Armar tarjetas' : undefined}>
      {!enCharla && <h2 id="armar-tarjetas-titulo">Armar tarjetas con Consultron</h2>}
      {!armado && (
        <>
          <p className="armar-tarjetas__intro">{enCharla ? 'Elegí qué leo y te propongo tarjetas. Las revisás antes de guardarlas en Repaso.' : 'Consultron lee una unidad o un PDF y te propone tarjetas. Las revisás antes de guardarlas.'}</p>
          <form className="armar-tarjetas__elegir" onSubmit={armar} noValidate>
            <div className="armar-tarjetas__campos">
              <ElegirMateria valor={materia} materias={materias} alElegir={cambiarMateria} ninguna="Elegí una materia" />
              <Campo etiqueta="Qué leer" error={problema?.campo ? problema.texto : undefined}>
                <select ref={elegir} className="campo__control" value={elegido} disabled={materia === null || !listas || ocupado} onChange={(e) => setElegido(e.target.value)}>
                  <option value="">{materia === null ? 'Primero, la materia' : !listas ? 'Buscando los apuntes…' : listas.error ? 'No se pudieron traer' : unidades.length ? 'Elegí una unidad o un PDF' : 'No tiene PDF'}</option>
                  {unidades.map((u) => (
                    <optgroup key={u.valor} label={u.nombre}>
                      {u.pdfs.length > 1 && <option value={u.valor}>{u.santo ? `Todos, ${cuantosResumenes(u.pdfs.slice(0, PDF_POR_UNIDAD))}` : `Toda la unidad, ${Math.min(u.pdfs.length, PDF_POR_UNIDAD)} PDF`}</option>}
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
      {armado && <RevisarTarjetas key={armado.id} propuestas={armado.propuestas} materia={armado.materia} Nivel={enCharla ? Nivel : 'h3'} alVaciar={otraVez} armarMas={otraVez} />}
    </section>
  );
}
