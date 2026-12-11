import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Cargando, ErrorConReintento } from '../components/Filas';
import Pasos from '../components/Pasos';
import SemanaDeClases, { deA } from '../components/SemanaDeClases';
import { useUI } from '../components/ui';
import { diasEnTexto, electivasQueEntran, huecosEnTexto, MOTIVOS_DESCARTE, ofertas, ORDENES, organizar, SIN_LUGAR, segunSysacad } from '../lib/armador';
import { alumnoListo, cargarMaterias } from '../lib/campus';
import { nombreDelAnio } from '../lib/carrera';
import { CARRERAS, DIAS_DE_CLASE, letrasDelAlumno, materiaDelCurso, TURNOS } from '../lib/facultad';
import { elegirComisionDe, elegirComisionDeExtra, guardarArmador, guardarClasesAMano, sumarMateriaDeLaFacultad, useMio } from '../lib/mio';
import { cargarHorarios } from '../lib/horarioDatos';
import { tituloDe, useSeo } from '../lib/seo';
import { useCarreraDeSysacad } from '../lib/useCarreraDeSysacad';
import { SYSACAD } from '../lib/sysacad';
import { useConsulta } from '../lib/useConsulta';
import './panel.css';
import './organizar.css';

// «Organizar comisiones»: the student says what they want to take and when they can go, and sees the commissions that
// suit them best (armador.js), with the week drawn. A commission they don't like is thrown out with why, and it all
// gets organized again without it. The option they like goes to Tu horario.

const SIN_GUARDAR = 'No se pudo guardar. Fijate si el navegador deja guardar datos.';
const SIN_CURSOS = [];

const POR_DEFECTO = { carrera: null, materias: [], turnos: TURNOS, diasLibres: [], orden: 'pegado', fijas: {}, descartadas: [] };
const turnoEnTexto = (t) => t.toLocaleLowerCase('es');
const comoLoDice = { aprobada: 'Ya la aprobaste.', regular: 'Ya la regularizaste.', cursando: 'La estás cursando.' };

/** «Lunes de 8:00 a 9:30 y jueves de 14:00 a 15:30», of one cuatrimestre or both when they are the same. */
function clasesEnTexto(clases) {
  const vistas = new Set();
  const partes = [];
  for (const k of [...clases].sort((a, b) => a.dia - b.dia || a.desde - b.desde)) {
    const clave = `${k.dia}.${k.desde}.${k.hasta}`;
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    partes.push(`${DIAS_DE_CLASE[k.dia - 1].toLocaleLowerCase('es')} de ${deA(k)}`);
  }
  const texto = partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0] ?? '';
  return texto.charAt(0).toLocaleUpperCase('es') + texto.slice(1);
}

const cuatrisDe = (clases) => {
  const c = new Set(clases.flatMap((k) => (k.c ? [k.c] : [1, 2])));
  return c.size === 2 ? 'Anual' : c.has(1) ? 'Primer cuatrimestre' : 'Segundo cuatrimestre';
};

/** «Lun, mié y jue» of the first cuatrimestre (the second when the first has none), so options with the same count tell apart. */
function diasCortos(o) {
  const de = (c) => [...new Set(o.eleccion.flatMap((e) => e.clases.filter((k) => !k.c || k.c === c).map((k) => k.dia)))].sort((a, b) => a - b);
  const dias = de(1).length ? de(1) : de(2);
  const cortos = dias.map((d, i) => (i ? DIAS_DE_CLASE[d - 1].slice(0, 3).toLocaleLowerCase('es') : DIAS_DE_CLASE[d - 1].slice(0, 3)));
  return cortos.length > 1 ? `${cortos.slice(0, -1).join(', ')} y ${cortos.at(-1)}` : cortos[0] ?? '';
}

/** The waiting of one week, never both cuatrimestres added: «sin huecos», «1 h de huecos», «hasta 1 h de huecos». */
function huecosDeLaSemana(o) {
  const [a, b] = [o.porCuatri[1].huecos, o.porCuatri[2].huecos];
  const mas = Math.max(a, b);
  if (!mas) return 'sin huecos';
  return `${a === b ? '' : 'hasta '}${huecosEnTexto(mas)} de huecos`;
}

/** «Con 4K02 y 3K05»: the commissions of an option that aren't in the first one, so options with the same days tell apart. */
function loQueCambia(o, primera) {
  const otras = [...new Set(o.eleccion.filter((e) => primera.eleccion.find((x) => x.materia === e.materia)?.codigo !== e.codigo).map((e) => e.codigo))];
  if (!otras.length) return '';
  const vistas = otras.length > 3 ? [...otras.slice(0, 2), `${otras.length - 2} más`] : otras;
  return `Con ${vistas.length > 1 ? `${vistas.slice(0, -1).join(', ')} y ${vistas.at(-1)}` : vistas[0]}`;
}

const docentesDe = (clases) => [...new Set(clases.map((k) => k.docentes).filter(Boolean))].join(', ');

/** One toggle of a group (the option tabs, the cuatrimestre): pressed or not. */
function Tipo({ activo, onClick, children, ...resto }) {
  return <button type="button" className="tipos__opcion" aria-pressed={activo} onClick={onClick} {...resto}>{children}</button>;
}

const MARCA = 'M5 12.5l4.5 4.5L19 7.5';
const CRUZ = 'M7 7l10 10M17 7L7 17';

/** A choice as a card: a real checkbox or radio under it, and a mark that is filled when it's chosen. */
function Eleccion({ tipo = 'checkbox', nombre, elegida, onCambiar, titulo, detalle, deshabilitada = false, describe, cruz = false }) {
  return (
    <label className="organizar-eleccion" data-elegida={elegida ? '' : undefined} data-cruz={cruz ? '' : undefined}>
      <input type={tipo} name={nombre} checked={elegida} onChange={(e) => onCambiar(e.target.checked)} aria-disabled={deshabilitada ? 'true' : undefined} aria-describedby={describe} />
      <span className="organizar-eleccion__marca" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="14" height="14"><path d={cruz ? CRUZ : MARCA} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </span>
      <span className="organizar-eleccion__texto">
        <span className="organizar-eleccion__titulo">{titulo}</span>
        {detalle && <span id={describe} className="organizar-eleccion__detalle">{detalle}</span>}
      </span>
    </label>
  );
}

const FICHAS = 6;
const sinTildes = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase('es');

/** The subjects to pick: a search, what was picked on top, and each year folded unless it's short or has some picked. */
function ElegirMaterias({ grupos, elegidas, onCambiar, conSysacad, sabeCursar, todas, onTodas, ocultas }) {
  const id = useId();
  const [busqueda, setBusqueda] = useState('');
  // Each year stays as the student left it: taking out its last picked one doesn't fold it under their finger.
  const [abiertos, setAbiertos] = useState({});
  const [todasLasFichas, setTodasLasFichas] = useState(false);
  const fichas = [...elegidas];
  const vistas = todasLasFichas || fichas.length <= FICHAS + 1 ? fichas : fichas.slice(0, FICHAS);
  const buscada = sinTildes(busqueda.trim());
  const filtrados = grupos
    .map((g) => ({ ...g, materias: buscada ? g.materias.filter((m) => sinTildes(m.materia).includes(buscada)) : g.materias }))
    .filter((g) => g.materias.length);
  const total = grupos.reduce((n, g) => n + g.materias.length, 0);
  return (
    <>
      <div className="organizar-materias__barra">
        <label className="organizar-materias__buscar">
          <span className="solo-lectores">Buscar una materia</span>
          <input className="campo__control" type="search" placeholder="Buscar una materia" autoComplete="off" spellCheck="false" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} />
        </label>
        {conSysacad && (
          <label className="organizar-interruptor">
            <input type="checkbox" role="switch" className="interruptor" checked={todas} onChange={(e) => onTodas(e.target.checked)} />
            <span>{sabeCursar ? 'Mostrar las que según Sysacad no podés cursar' : 'Mostrar las que ya cursaste o estás cursando'}{ocultas ? ` (${ocultas})` : ''}</span>
          </label>
        )}
      </div>
      {elegidas.size > 0 && (
        <div className="organizar-materias__elegidas">
          <p className="organizar-materias__cuenta" aria-live="polite">{elegidas.size === 1 ? '1 elegida' : `${elegidas.size} elegidas`}</p>
          <ul className="organizar-materias__chips">
            {vistas.map((m) => (
              <li key={m}>
                <button type="button" className="organizar-chip" onClick={() => onCambiar(m, false)}>
                  {m}
                  <span className="solo-lectores">, sacar</span>
                  <svg aria-hidden="true" viewBox="0 0 24 24" width="14" height="14"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" /></svg>
                </button>
              </li>
            ))}
            {vistas.length < fichas.length && (
              <li>
                <button type="button" className="organizar-chip organizar-chip--mas" onClick={() => setTodasLasFichas(true)}>
                  {fichas.length - vistas.length} más
                </button>
              </li>
            )}
          </ul>
        </div>
      )}
      {!filtrados.length && <p className="organizar__ayuda">{buscada ? 'Ninguna materia se llama así.' : 'No hay materias para mostrar.'}</p>}
      {filtrados.map((g) => {
        const cuantas = g.materias.filter((m) => elegidas.has(m.materia)).length;
        const abierto = Boolean(buscada) || (abiertos[g.titulo] ?? (total <= 24 || cuantas > 0));
        return (
          <details
            key={g.titulo}
            className="organizar-anio"
            open={abierto}
            onToggle={(e) => {
              const ahora = e.currentTarget.open;
              if (!buscada && ahora !== abierto) setAbiertos((a) => ({ ...a, [g.titulo]: ahora }));
            }}
          >
            <summary className="organizar-anio__titulo">
              <span>{g.titulo}</span>
              <span className="organizar-anio__cuenta">{cuantas ? `${cuantas} de ${g.materias.length}` : g.materias.length}</span>
            </summary>
            <ul className="organizar-anio__materias">
              {g.materias.map(({ materia, sysacad }) => {
                const nota = sysacad.puede === false && (comoLoDice[sysacad.estado] ?? (sysacad.faltan.length ? `Te falta: ${sysacad.faltan.join(', ')}.` : 'Sysacad dice que todavía no.'));
                return (
                  <li key={materia}>
                    <Eleccion
                      elegida={elegidas.has(materia)}
                      onCambiar={(si) => {
                        setAbiertos((a) => ({ ...a, [g.titulo]: true }));
                        onCambiar(materia, si);
                      }} titulo={materia} detalle={nota || null} describe={nota ? `${id}-${materia}` : undefined} />
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </>
  );
}

/** One subject of an option: its commission and classes, and what to do with it. */
function FilaElegida({ e, fija, onFijar, onDescartar, resaltada }) {
  const [descartando, setDescartando] = useState(false);
  const [motivo, setMotivo] = useState('docente');
  const nombre = useId();
  const docentes = docentesDe(e.clases);
  const fila = useRef(null);
  useEffect(() => {
    if (resaltada) fila.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [resaltada]);
  return (
    <li ref={fila} className="organizar__elegida" data-resaltada={resaltada ? '' : undefined}>
      <div className="organizar__elegida-cabeza">
        <h4 className="organizar__elegida-materia">{e.materia}</h4>
        <p className="organizar__codigo">{e.codigo}, {turnoEnTexto(e.turno)}</p>
      </div>
      <p className="organizar__dato">{clasesEnTexto(e.clases)}. {cuatrisDe(e.clases)}.</p>
      {docentes && <p className="organizar__dato">Con {docentes}.</p>}
      {e.iguales.length > 0 && <p className="organizar__dato">Mismo horario en {e.iguales.join(', ')}.</p>}
      {!descartando ? (
        <div className="organizar__acciones">
          <button type="button" className="boton boton--secundario boton--chico" aria-pressed={fija} onClick={onFijar}>{fija ? 'Fijada' : 'Fijar esta'}</button>
          <button type="button" className="boton boton--secundario boton--chico" onClick={() => setDescartando(true)}>No me sirve</button>
        </div>
      ) : (
        <form
          className="organizar__descartar"
          onSubmit={(ev) => {
            ev.preventDefault();
            onDescartar(motivo);
          }}
        >
          <fieldset>
            <legend>¿Por qué la {e.codigo}?</legend>
            {MOTIVOS_DESCARTE.map((m, i) => (
              <label key={m.id} className="opcion">
                <input type="radio" name={nombre} value={m.id} checked={motivo === m.id} onChange={() => setMotivo(m.id)} autoFocus={i === 0} />
                <span>{m.texto}</span>
              </label>
            ))}
          </fieldset>
          <div className="organizar__acciones">
            <button type="submit" className="boton boton--chico">Sacarla y reorganizar</button>
            <button type="button" className="boton boton--secundario boton--chico" onClick={() => setDescartando(false)}>Cancelar</button>
          </div>
        </form>
      )}
    </li>
  );
}

export default function Organizar() {
  useSeo({ titulo: tituloDe('Organizar comisiones'), noindex: true });
  const mio = useMio();
  const navegar = useNavigate();
  const { confirmar, avisar } = useUI();
  const carreraSysacad = useCarreraDeSysacad();
  // Whether the copy of Sysacad says what can be started («Correlatividad para cursar»), not only what is passed.
  const sabeCursar = Boolean(carreraSysacad?.tiene?.cursar);
  const guardado = mio.horario?.armador ?? null;
  const armador = guardado ?? POR_DEFECTO;
  const [todas, setTodas] = useState(false);
  const [organizado, setOrganizado] = useState(false);
  const [elegida, setElegida] = useState(0);
  const [cuatri, setCuatri] = useState(1);
  const [resaltada, setResaltada] = useState(null);
  // The steps: career, subjects, when, options. It starts on the subjects when the career is already known.
  const [paso, setPaso] = useState(() => (guardado?.carrera ? 1 : 0));
  const [haciaAtras, setHaciaAtras] = useState(false);
  const [falta, setFalta] = useState('');
  const tituloPaso = useRef(null);
  const irA = (n) => {
    setHaciaAtras(n < paso);
    setFalta('');
    setPaso(n);
    requestAnimationFrame(() => {
      tituloPaso.current?.focus({ preventScroll: true });
      // Only when the bar went up under the fixed header: a short step doesn't move the page.
      const caja = document.querySelector('.organizar-pasos');
      const cabecera = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--alto-cabecera')) || 0;
      if (caja && caja.getBoundingClientRect().top < cabecera) caja.scrollIntoView({ block: 'start', behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    });
  };

  const horarios = useConsulta(() => cargarHorarios(), [], { alInstante: true });
  const campus = useConsulta(async () => {
    await alumnoListo();
    return (await cargarMaterias()).enCurso;
  }, [], { alInstante: true });
  const cursos = campus.datos ?? SIN_CURSOS;
  const datos = horarios.datos;

  const letras = useMemo(() => letrasDelAlumno(mio, cursos), [mio, cursos]);
  const carrera = armador.carrera ?? letras[0] ?? null;
  const oferta = useMemo(() => (datos && carrera ? ofertas(datos, [carrera]) : null), [datos, carrera]);

  const guardar = (cambios) => {
    setFalta('');
    if (!guardarArmador({ ...armador, ...cambios })) avisar(SIN_GUARDAR, 'error');
  };
  const elegidas = useMemo(() => new Set(armador.materias), [armador.materias]);
  const alternar = (lista, valor) => (lista.includes(valor) ? lista.filter((x) => x !== valor) : [...lista, valor]);

  // The subjects to pick, by year and electives apart. What Sysacad says the student can't take yet goes away unless
  // they ask for it; the ones they picked always stay.
  const { grupos, ocultas } = useMemo(() => {
    if (!oferta) return { grupos: [], ocultas: 0 };
    const porAnio = new Map();
    let fuera = 0;
    for (const o of [...oferta.values()].sort((a, b) => a.materia.localeCompare(b.materia, 'es'))) {
      const sysacad = segunSysacad(carreraSysacad, o.materia);
      if (sysacad.puede === false && !elegidas.has(o.materia)) fuera += 1;
      if (sysacad.puede === false && !todas && !elegidas.has(o.materia)) continue;
      const clave = o.electiva ? 'e' : o.anio;
      if (!porAnio.has(clave)) porAnio.set(clave, []);
      porAnio.get(clave).push({ materia: o.materia, sysacad });
    }
    return {
      ocultas: fuera,
      grupos: [...porAnio.entries()]
        .sort(([a], [b]) => (a === 'e') - (b === 'e') || a - b)
        .map(([clave, materias]) => ({ titulo: clave === 'e' ? 'Electivas' : nombreDelAnio(clave), materias })),
    };
  }, [oferta, carreraSysacad, todas, elegidas]);

  const condiciones = { turnos: armador.turnos, diasLibres: armador.diasLibres, fijas: armador.fijas, descartadas: armador.descartadas, orden: armador.orden };
  const resultado = useMemo(
    () => (organizado && oferta && armador.materias.length ? organizar(oferta, armador.materias.filter((m) => oferta.has(m)), condiciones) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [organizado, oferta, armador],
  );
  const opcion = resultado?.opciones[Math.min(elegida, (resultado?.opciones.length ?? 1) - 1)] ?? null;

  const semana = useMemo(
    () => (opcion ? opcion.eleccion.flatMap((e, i) => e.clases.filter((k) => !k.c || k.c === cuatri).map((k, j) => ({ id: `${i}-${j}`, color: i % 10, materia: e.materia, dia: k.dia, desde: k.desde, hasta: k.hasta, aula: e.codigo }))) : []),
    [opcion, cuatri],
  );

  // The electives that fit in the option chosen, without the ones Sysacad says can't be taken unless asked for.
  const electivas = useMemo(() => {
    if (!opcion || !oferta) return [];
    const ocupadas = opcion.eleccion.flatMap((e) => e.clases);
    return electivasQueEntran(oferta, ocupadas, { ...condiciones, sin: armador.materias })
      .filter((x) => x.entran.length)
      .map((x) => ({ ...x, sysacad: segunSysacad(carreraSysacad, x.materia) }))
      .filter((x) => todas || x.sysacad.puede !== false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opcion, oferta, carreraSysacad, todas]);

  const organizarAhora = () => {
    if (!armador.materias.length) return;
    setOrganizado(true);
    setElegida(0);
    irA(3);
  };

  const descartar = (e, motivo) => {
    guardar({ descartadas: [...armador.descartadas, { materia: e.materia, codigo: e.codigo, motivo }], fijas: Object.fromEntries(Object.entries(armador.fijas).filter(([m]) => m !== e.materia)) });
    avisar(`Sacaste la ${e.codigo} de ${e.materia}.`);
    setElegida(0);
    requestAnimationFrame(() => tituloPaso.current?.focus({ preventScroll: true }));
  };
  const fijar = (e) => {
    const fijas = { ...armador.fijas };
    if (fijas[e.materia] === e.codigo) delete fijas[e.materia];
    else fijas[e.materia] = e.codigo;
    guardar({ fijas });
  };
  const devolver = (d) => guardar({ descartadas: armador.descartadas.filter((x) => !(x.materia === d.materia && x.codigo === d.codigo)) });

  // To Tu horario: each subject with its commission. A campus course takes it as its own; the others are added from the
  // schedules. What was changed by hand goes back to the faculty's classes.
  const usar = async () => {
    const porMateria = new Map(cursos.map((c) => [materiaDelCurso(datos, c.nombre), c]).filter(([m]) => m));
    const extras = mio.horario?.extras ?? [];
    const aMano = opcion.eleccion.filter((e) => {
      const curso = porMateria.get(e.materia);
      const extra = extras.find((x) => x.materia === e.materia);
      return (curso && mio.horario?.aMano?.cursos?.[curso.id]) || (extra && mio.horario?.aMano?.extras?.[extra.id]);
    });
    const seguro = await confirmar({
      titulo: '¿Usar esta opción?',
      texto: aMano.length ? 'Cada materia pasa a Tu horario con su comisión. Las que cambiaste a mano vuelven a los horarios de la facultad.' : 'Cada materia pasa a Tu horario con su comisión.',
      boton: 'Usar esta',
    });
    if (!seguro) return;
    let bien = true;
    for (const e of opcion.eleccion) {
      const curso = porMateria.get(e.materia);
      const extra = extras.find((x) => x.materia === e.materia);
      if (curso) {
        if (mio.horario?.aMano?.cursos?.[curso.id]) bien = guardarClasesAMano('cursos', curso.id, null) && bien;
        bien = elegirComisionDe(curso.id, e.codigo) && bien;
      } else if (extra) {
        if (mio.horario?.aMano?.extras?.[extra.id]) bien = guardarClasesAMano('extras', extra.id, null) && bien;
        bien = elegirComisionDeExtra(extra.id, e.codigo) && bien;
      } else {
        bien = Boolean(sumarMateriaDeLaFacultad(e.materia, e.codigo)) && bien;
      }
    }
    if (!bien) {
      avisar('Algunas materias no entraron en Tu horario. Revisalas ahí.', 'error');
      return;
    }
    avisar('Quedó en Tu horario.');
    navegar('/horario');
  };

  const cargando = horarios.cargando && !datos;

  const lasQueSacaste = armador.descartadas.length > 0 && (
    <details className="organizar__descartadas">
      <summary>Las que sacaste ({armador.descartadas.length})</summary>
      <ul>
        {armador.descartadas.map((d) => (
          <li key={`${d.materia}-${d.codigo}`}>
            <span>{d.codigo} de {d.materia}. {MOTIVOS_DESCARTE.find((m) => m.id === d.motivo)?.texto}.</span>
            <button type="button" className="boton boton--secundario boton--chico" onClick={() => devolver(d)}>Volver a sumarla</button>
          </li>
        ))}
      </ul>
    </details>
  );
  const PASOS = ['Carrera', 'Materias', 'Horarios', 'Opciones'];
  const siguiente = () => {
    if (paso === 0 && !carrera) return setFalta('Elegí tu carrera.');
    if (paso === 1 && !armador.materias.length) return setFalta('Elegí al menos una materia.');
    if (paso === 2) return organizarAhora();
    return irA(paso + 1);
  };
  const resumenDelPie = [
    carrera && CARRERAS[carrera].corto,
    armador.materias.length ? (armador.materias.length === 1 ? '1 materia' : `${armador.materias.length} materias`) : null,
    paso >= 2 ? armador.turnos.map(turnoEnTexto).join(', ') : null,
  ].filter(Boolean).join(', ');

  return (
    <div className="contenedor pagina horario organizar">
      <p className="volver"><Link to="/horario">Tu horario</Link></p>
      <div className="titular">
        <h1>Organizar comisiones</h1>
      </div>
      <p className="organizar__intro">Elegí qué querés cursar y cuándo podés ir. Te armamos las comisiones que mejor te quedan.</p>

      {horarios.error && !datos && <ErrorConReintento texto={horarios.error} recargar={horarios.recargar} />}
      {cargando && <Cargando texto="Buscando los horarios" />}

      {datos && (
        <div className="organizar-pasos">
          <Pasos pasos={PASOS} actual={paso} alElegir={irA} />
          <section key={paso} className={`organizar-paso${haciaAtras ? ' organizar-paso--atras' : ''}`} aria-labelledby="organizar-paso-titulo">
            {paso === 0 && (
              <>
                <h2 id="organizar-paso-titulo" ref={tituloPaso} tabIndex={-1} className="organizar-paso__titulo">¿Qué carrera hacés?</h2>
                <div className="organizar-paso__grilla" role="radiogroup" aria-labelledby="organizar-paso-titulo">
                  {Object.entries(CARRERAS).map(([letra, c]) => (
                    <Eleccion
                      key={letra}
                      tipo="radio"
                      nombre="organizar-carrera"
                      elegida={carrera === letra}
                      onCambiar={() => guardar({ carrera: letra, materias: letra === carrera ? armador.materias : [], fijas: {}, descartadas: [] })}
                      titulo={c.corto}
                      detalle={c.nombre}
                    />
                  ))}
                </div>
              </>
            )}

            {paso === 1 && (
              <>
                <h2 id="organizar-paso-titulo" ref={tituloPaso} tabIndex={-1} className="organizar-paso__titulo">¿Qué querés cursar?</h2>
                {!carreraSysacad && <p className="organizar-paso__ayuda">Con Sysacad Lindo conectado, acá aparecen solo las que podés cursar.</p>}
                {sabeCursar && <p className="organizar-paso__ayuda">Según Sysacad, estas son las que podés cursar.</p>}
                {carreraSysacad && !sabeCursar && (
                  // Without «Correlatividad para cursar», Sysacad only says what is already passed or being taken.
                  <div className="organizar-paso__ayuda organizar-paso__sysacad">
                    <p>Sacamos las que ya cursaste o estás cursando. Para ver solo las que podés cursar, abrí Correlatividad para cursar en Sysacad.</p>
                    <a className="boton boton--chico" href={SYSACAD} target="_blank" rel="noopener noreferrer">Abrir Sysacad<span className="solo-lectores">, se abre en otra pestaña</span></a>
                  </div>
                )}
                <ElegirMaterias
                  grupos={grupos}
                  elegidas={elegidas}
                  conSysacad={Boolean(carreraSysacad)}
                  sabeCursar={sabeCursar}
                  todas={todas}
                  onTodas={setTodas}
                  ocultas={ocultas}
                  onCambiar={(materia, si) => guardar({ materias: si ? [...armador.materias.filter((m) => m !== materia), materia] : armador.materias.filter((m) => m !== materia) })}
                />
              </>
            )}

            {paso === 2 && (
              <>
                <h2 id="organizar-paso-titulo" ref={tituloPaso} tabIndex={-1} className="organizar-paso__titulo">¿Cuándo podés ir?</h2>
                <fieldset className="organizar-campo">
                  <legend className="organizar-campo__titulo">Turnos</legend>
                  <p id="organizar-turnos-ayuda" className="organizar-paso__ayuda">Con uno, todo en ese turno. Con dos o tres, se combinan.</p>
                  <div className="organizar-paso__grilla organizar-paso__grilla--tres">
                    {TURNOS.map((t) => {
                      const ultimo = armador.turnos.length === 1 && armador.turnos[0] === t;
                      return (
                        <Eleccion
                          key={t}
                          titulo={t}
                          elegida={armador.turnos.includes(t)}
                          deshabilitada={ultimo}
                          describe="organizar-turnos-ayuda"
                          onCambiar={() => (ultimo ? setFalta('Dejá al menos un turno.') : guardar({ turnos: alternar(armador.turnos, t) }))}
                        />
                      );
                    })}
                  </div>
                </fieldset>
                <fieldset className="organizar-campo">
                  <legend className="organizar-campo__titulo">Días que no querés ir</legend>
                  <div className="organizar-paso__dias">
                    {DIAS_DE_CLASE.map((d, i) => (
                      <Eleccion key={d} cruz titulo={d} elegida={armador.diasLibres.includes(i + 1)} onCambiar={() => guardar({ diasLibres: alternar(armador.diasLibres, i + 1) })} />
                    ))}
                  </div>
                </fieldset>
                <fieldset className="organizar-campo">
                  <legend className="organizar-campo__titulo">Qué te importa más</legend>
                  <div className="organizar-paso__grilla organizar-paso__grilla--dos">
                    {ORDENES.map((o) => (
                      <Eleccion key={o.id} tipo="radio" nombre="organizar-orden" titulo={o.texto} detalle={o.detalle} elegida={armador.orden === o.id} onCambiar={() => guardar({ orden: o.id })} />
                    ))}
                  </div>
                </fieldset>
                <p className="organizar-paso__nota">Si después una comisión no te gusta, la sacás y se reorganiza sin ella.</p>
              </>
            )}

            {paso === 3 && resultado && (
              <div className="organizar__resultado">
                <h2 id="organizar-paso-titulo" ref={tituloPaso} tabIndex={-1} className="organizar-paso__titulo">{resultado.opciones.length ? 'Tus opciones' : 'No entra todo'}</h2>
                <>
{resultado.sinLugar.length > 0 && (
                    <ul className="organizar__avisos">
                      {resultado.sinLugar.map((s) => <li key={s.materia}><strong>{s.materia}</strong>. {SIN_LUGAR[s.motivo]}</li>)}
                    </ul>
                  )}
                  {!resultado.opciones.length && resultado.chocan.length > 0 && (
                    <p className="organizar__aviso">No entran todas juntas. Sacando una de estas, el resto sí: {resultado.chocan.join(', ')}.</p>
                  )}
                  {!resultado.opciones.length && !resultado.chocan.length && resultado.sinLugar.length < armador.materias.length && (
                    <p className="organizar__aviso">No hay forma de cursarlas juntas con estos turnos y días. Probá sumar un turno o sacar un día.</p>
                  )}

                  {opcion && (
                    <>
                      <div className="tipos organizar__opciones" role="group" aria-label="Opciones">
                        {resultado.opciones.map((o, i) => (
                          <Tipo key={i} activo={opcion === o} onClick={() => setElegida(i)}>
                            <span className="organizar__opcion">
                              <span>Opción {i + 1}</span>
                              <span className="organizar__opcion-dato">{o.porCuatri[1].dias === o.porCuatri[2].dias ? `${o.porCuatri[1].dias} días` : `${o.porCuatri[1].dias} y ${o.porCuatri[2].dias} días`}, {huecosDeLaSemana(o)}</span>
                              <span className="organizar__opcion-dato">{diasCortos(o)}</span>
                              {i > 0 && <span className="organizar__opcion-dato">{loQueCambia(o, resultado.opciones[0])}</span>}
                            </span>
                          </Tipo>
                        ))}
                      </div>
                      {resultado.recortado && <p className="organizar__ayuda">Son muchas combinaciones. Estas son las mejores que encontramos.</p>}

                      <div className="horario__barra">
                        <div className="horario__cuatri">
                          <span id="organizar-cuatri" className="campo__etiqueta">Cuatrimestre</span>
                          <div className="tipos" role="group" aria-labelledby="organizar-cuatri">
                            {[1, 2].map((n) => <Tipo key={n} activo={cuatri === n} onClick={() => setCuatri(n)}>{n === 1 ? 'Primero' : 'Segundo'}</Tipo>)}
                          </div>
                        </div>
                        <p className="organizar__resumen">
                          {diasEnTexto(semana) || 'Sin clases'}{opcion.porCuatri[cuatri].huecos ? `, con ${huecosEnTexto(opcion.porCuatri[cuatri].huecos)} de huecos` : ', sin huecos'}.
                        </p>
                      </div>
                      {semana.length > 0 && (
                        <SemanaDeClases
                          clases={semana}
                          Nivel="h3"
                          idDe="organizar-dia"
                          elegida={null}
                          onElegir={(id) => setResaltada(opcion.eleccion[Number(String(id).split('-')[0])]?.materia ?? null)}
                        />
                      )}

                      <h3 className="organizar__subtitulo">Comisión por materia</h3>
                      <ul className="organizar__elegidas">
                        {opcion.eleccion.map((e) => (
                          <FilaElegida
                            key={`${e.materia}-${e.codigo}`}
                            e={e}
                            fija={armador.fijas[e.materia] === e.codigo}
                            resaltada={resaltada === e.materia}
                            onFijar={() => fijar(e)}
                            onDescartar={(motivo) => descartar(e, motivo)}
                          />
                        ))}
                      </ul>
                      

                      {lasQueSacaste}

                      {electivas.length > 0 && (
                        <details className="organizar__electivas">
                          <summary className="organizar__electivas-titulo">
                            <span>Electivas que te entran</span>
                            <span className="organizar-anio__cuenta">{electivas.length}</span>
                          </summary>
                          <ul className="organizar__lista-electivas">
                            {electivas.map((x) => (
                              <li key={x.materia}>
                                <span className="organizar__electiva">{x.materia}</span>
                                <span className="organizar__dato">En {x.entran.map((o) => `${o.codigo} (${turnoEnTexto(o.turno)})`).join(', ')}.{x.sysacad.puede === false ? ` ${comoLoDice[x.sysacad.estado] ?? 'Sysacad dice que todavía no.'}` : ''}</span>
                                <button type="button" className="boton boton--secundario boton--chico" onClick={() => guardar({ materias: [...armador.materias, x.materia] })}>Sumarla</button>
                              </li>
                            ))}
                          </ul>
                        </details>
                      )}
                    </>
                  )}

                  {!opcion && lasQueSacaste}

</>
              </div>
            )}
          </section>

          <div className="organizar-pie">
            <p className="organizar-pie__resumen">{falta ? <span className="organizar-pie__falta" role="alert">{falta}</span> : resumenDelPie}</p>
            <div className="organizar-pie__botones">
              {paso > 0 && <button type="button" className="boton boton--secundario" onClick={() => irA(paso - 1)}>Volver</button>}
              {paso < 3 && <button type="button" className="boton" onClick={siguiente}>{paso === 2 ? 'Ver opciones' : 'Siguiente'}</button>}
              {paso === 3 && opcion && <button type="button" className="boton" onClick={usar}>Usar esta opción</button>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
