import ArmarTarjetas from '../ArmarTarjetas';
import { useMaterias } from '../ElegirMateria';
import RevisarTarjetas from '../RevisarTarjetas';
import { cargarMaterias } from '../../lib/campus';
import { apuntesDe } from '../../lib/consultron/apuntes';
import { armarDeDocs } from '../../lib/consultron/armado';
import { TODAS } from '../../lib/consultron/donde';
import { piezasPropias } from '../../lib/consultron/adjuntar';
import { buscarPiezas, delSanto } from '../../lib/consultron/fuentes';
import { alTerminar, entradaDe, ponerTarjetas } from '../../lib/consultron/motor';
import { materiaDelTema } from '../../lib/consultron/practica';
import { docDeAbierto, docsDePiezas } from '../../lib/consultron/tarjetasEnCharla';
import { leerPdfs, textosDe } from '../../lib/indicePdf';
import { useMio } from '../../lib/mio';
import { resumenDe } from '../../lib/santoResumen';

// Cards of Repaso asked in Consultron's talk («haceme tarjetas de normalización»), made and checked right there, without
// going to Repaso. With a file open beside it, from that file; with a theme, from the pieces of the notes that talk
// about it; with only a course or nothing, the chooser of Repaso inside the talk. The making is armado.js's, the list
// RevisarTarjetas.jsx's: the same as in Repaso. The cards made live in memory: the talk keeps what it said.

const cuantas = (n) => (n === 1 ? '1 tarjeta' : `${n} tarjetas`);
// What the talk keeps of an entry that offers the chooser; on screen the chooser says it.
const ELEGIR = 'Elegí qué leo y te armo las tarjetas.';

/** The course of the talk's selector («todas», «propia:id» or a campus number) as Repaso keeps it, or null. */
export function materiaDeRepaso(materia) {
  if (!materia || materia === TODAS) return null;
  if (materia.startsWith('propia:')) return materia.slice('propia:'.length);
  const n = Number(materia);
  return Number.isSafeInteger(n) ? n : null;
}

// The student's course a summary of El Santo Resumen is of, by its name: the one El Santo Resumen calls the same.
async function materiaDeResumen(nombre, propias) {
  const slug = resumenDe(nombre ?? '')?.slug;
  if (!slug) return null;
  const { enCurso = [], otras = [] } = await cargarMaterias().catch(() => ({}));
  const campus = [...enCurso, ...otras].find((m) => resumenDe(m.nombre)?.slug === slug);
  if (campus) return campus.id;
  return propias.find((p) => !p.de && resumenDe(p.nombre)?.slug === slug)?.id ?? null;
}

/**
 * Makes cards in the entry `id` (already started). `materia`: the talk's course; `tema`, `esto`: what the message asked
 * (tarjetasEnCharla.js, `pideTarjetas`); `abierto`: the file open beside it (Charla's). `propias`: the student's own.
 */
export async function tarjetasEnCharla({ id, materia = TODAS, tema = '', esto = false, abierto = null, propias = [] }) {
  const corte = new AbortController();
  // «Frenar» stops it: the entry stops being read, and so does this.
  alTerminar(id).then(() => corte.abort());
  const sigue = () => !corte.signal.aborted && entradaDe(id)?.estado === 'leyendo';
  const elegir = (enRepaso, texto = ELEGIR) => ponerTarjetas(id, { fase: 'elegir', materia: enRepaso }, { estado: 'listo', texto });
  const problema = (texto, extra = {}) => ponerTarjetas(id, { fase: 'problema', texto, ...extra }, { estado: 'listo', texto });
  ponerTarjetas(id, { fase: 'leyendo' });

  let docs = [];
  let nombre = '';
  let enRepaso = materiaDeRepaso(materia);
  try {
    const delAbierto = abierto && docDeAbierto(abierto);
    if (delAbierto && (esto || !tema)) {
      // The open file, whole.
      docs = [delAbierto];
      nombre = delAbierto.nombre;
      if (abierto.fuente?.tipo === 'resumen') enRepaso = (await materiaDeResumen(abierto.fuente.materia, propias)) ?? enRepaso;
    } else if (delAbierto) {
      // A theme beside a file: the pieces of that file that talk about it.
      docs = docsDePiezas(piezasPropias([abierto], tema, 6));
      nombre = tema;
    } else if (esto) {
      return elegir(enRepaso, 'No tengo nada abierto al lado. Elegí qué leo y te armo las tarjetas.');
    } else {
      // «Tarjetas de normalización de Bases de Datos»: the theme may name one of the student's courses.
      const todas = await cargarMaterias().then((m) => [...m.enCurso, ...m.otras]).catch(() => []);
      const suyas = propias.filter((p) => !p.de).map((p) => ({ id: `propia:${p.id}`, nombre: p.nombre }));
      const delTema = tema ? materiaDelTema(tema, [...todas.map((m) => ({ id: String(m.id), nombre: m.nombre })), ...suyas]) : { materia: null, tema: '' };
      const cual = delTema.materia ? delTema.materia.id : materia;
      const resto = delTema.materia ? delTema.tema : tema;
      enRepaso = materiaDeRepaso(cual);
      // Only a course, or nothing: the chooser, with that course.
      if (!resto) return elegir(enRepaso);
      const { elegidas, pdfs } = await apuntesDe(cual);
      const santo = await delSanto(elegidas).catch(() => []);
      if (!sigue()) return undefined;
      ponerTarjetas(id, { fase: 'buscando' });
      const elegidos = await buscarPiezas(resto, { santo, pdfs, leer: leerPdfs, leidos: textosDe, senal: corte.signal });
      docs = docsDePiezas(elegidos);
      nombre = resto;
      if (!docs.length && sigue()) return problema(`No encontré nada de «${resto}» en tus apuntes${delTema.materia ? ` de ${delTema.materia.nombre}` : ''}. Probá con otras palabras o elegí qué leo.`, { materia: enRepaso, elegir: true });
    }
  } catch {
    if (sigue()) problema('No pude traer tus apuntes. Probá de nuevo.');
    return undefined;
  }
  if (!sigue()) return undefined;
  if (!docs.length) return problema('No pude leer el texto de este archivo. Si es una foto escaneada, no tiene texto.');
  const r = await armarDeDocs(docs, { senal: corte.signal, alFase: (fase) => sigue() && ponerTarjetas(id, { fase }), alTanda: (tanda) => sigue() && ponerTarjetas(id, { tanda }) }).catch(() => ({ problema: { texto: 'Algo falló. Probá de nuevo.' } }));
  if (!sigue()) return undefined;
  if (r.problema) return problema(r.problema.texto);
  const propuestas = r.hechas.map((t, i) => ({ ...t, id: `${id}-${i}` }));
  ponerTarjetas(id, { fase: 'listas', materia: enRepaso, propuestas }, { estado: 'listo', texto: `Te armé ${cuantas(propuestas.length)}${nombre ? ` de ${nombre}` : ''}.` });
  return undefined;
}

const LEYENDO = { leyendo: 'Leyendo tus apuntes…', buscando: 'Buscando en tus apuntes…', armando: 'Armando las tarjetas…' };

/** The entry of the talk: what it's doing, the cards to check, or the chooser. `nivel`: the level of its question. */
export function EntradaTarjetas({ entrada, nivel }) {
  const { propias } = useMio();
  const materias = useMaterias(propias);
  const t = entrada.tarjetas;
  const Nivel = `h${Math.min(6, nivel + 1)}`;
  if (entrada.estado === 'frenado') return <p className="consultron__nota">Lo frenaste.</p>;
  if (t.fase === 'elegir' || (t.fase === 'problema' && t.elegir)) {
    return (
      <div className="consultron__tarjetas">
        {entrada.texto !== ELEGIR && <p>{entrada.texto}</p>}
        <ArmarTarjetas materias={materias} materiaInicial={t.materia ?? null} enCharla Nivel={Nivel} />
      </div>
    );
  }
  if (t.fase === 'problema') return <p className="consultron__nota" role="alert">{t.texto}</p>;
  if (t.fase === 'listas') {
    return (
      <div className="consultron__tarjetas">
        <p>{entrada.texto}</p>
        <RevisarTarjetas key={entrada.id} propuestas={t.propuestas} materia={t.materia ?? null} Nivel={Nivel} alVaciar={() => ponerTarjetas(entrada.id, { fase: 'problema', texto: 'Las descartaste. Pedime otras cuando quieras.' })} />
      </div>
    );
  }
  const texto = t.fase === 'armando' && t.tanda ? `Armando las tarjetas, tanda ${t.tanda.n} de ${t.tanda.de}…` : LEYENDO[t.fase] ?? LEYENDO.leyendo;
  return <p className="consultron__nota" role="status">{texto}</p>;
}
