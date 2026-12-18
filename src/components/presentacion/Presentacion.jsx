import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import EntrarConGoogle from '../EntrarConGoogle';
import GuardarEnDrive from '../GuardarEnDrive';
import UsarConIA from '../UsarConIA';
import { ajustesActuales, useAjustesGuardados } from '../../lib/ajustes';
import { cargarDisenos, usarDiseno, useDisenoEnUso, volverAlTuyo } from '../../lib/disenos';
import { useMio } from '../../lib/mio';
import { sinMovimiento } from '../../lib/movimiento';
import enVivo from './clips/en-vivo.mp4';
import disenos from './clips/disenos.mp4';
import ia from './clips/ia.mp4';
import drive from './clips/drive.mp4';
import laboratorio from './clips/laboratorio.mp4';
import horario from './clips/horario.mp4';
import escaner from './clips/escaner.mp4';
import conectados from './clips/conectados.mp4';
import repaso from './clips/repaso.mp4';
import { useUI } from '../ui';
import './presentacion.css';

// What Super CVG can do, one feature per slide, with a clip of it working. Some slides turn their feature on right there
// (a design, the AI, Drive) without leaving. Once per student (presentacionVista.js); Configuración shows it again.

// The designs uploaded to Diseños, asked for the first time the student wants one: up to 5 pages of 60.
const PAGINAS_DE_DISENOS = 5;
let subidos = null;
async function disenosSubidos() {
  if (subidos) return subidos;
  const todos = [];
  let desde = 0;
  for (let i = 0; i < PAGINAS_DE_DISENOS; i++) {
    const pagina = await cargarDisenos({ orden: 'nuevos', desde });
    todos.push(...pagina.disenos);
    if (!pagina.mas) break;
    desde = pagina.siguiente;
  }
  if (todos.length) subidos = todos;
  return todos;
}

const DIAPOSITIVAS = [
  {
    id: 'en-vivo',
    titulo: 'Estudiá en vivo con tus compañeros',
    texto: 'Armá una sesión y pasales el código. Comparten pizarra, apunte, Laboratorio y cronómetro, cada uno desde su compu.',
    donde: 'En Más, Estudiar en vivo.',
    clip: enVivo,
  },
  {
    id: 'disenos',
    titulo: 'Cambiale la cara a Super CVG',
    texto: 'Fondos animados, temas y menús armados para estudiar. Probá uno al azar y, si no te gusta, volvés al tuyo.',
    clip: disenos,
    accion: 'diseno',
  },
  {
    id: 'ia',
    titulo: 'Usalo desde tu IA',
    texto: 'Claude, ChatGPT u otra IA lee tu cursada y te arma fechas, tarjetas y apuntes. Todo lo que hace lo podés deshacer.',
    clip: ia,
    accion: 'ia',
  },
  {
    id: 'drive',
    titulo: 'Entrá con Google y guardá todo en tu Drive',
    texto: 'Tus materias, apuntes, tarjetas y configuración quedan en tu Drive. Abrís Super CVG en otra compu o en el celu y está todo.',
    clip: drive,
    accion: 'drive',
  },
  {
    id: 'laboratorio',
    titulo: 'Programá y armá tu base de datos',
    texto: 'Python, C, JavaScript y SQL corren en tu navegador. Escribís las tablas y ves el diagrama de entidades al toque.',
    donde: 'En Más, Laboratorio.',
    clip: laboratorio,
  },
  {
    id: 'horario',
    titulo: 'Armá tu horario',
    texto: 'Elegí qué querés cursar, en qué turnos y qué días no querés ir. Ves las comisiones que mejor te quedan.',
    donde: 'En Tu horario, Organizar comisiones.',
    clip: horario,
  },
  {
    id: 'escaner',
    titulo: 'Sacale una foto al pizarrón',
    texto: 'Queda derecha, limpia y legible. Se guarda en el PDF de la materia y después la encontrás por lo que dice.',
    donde: 'En Más, Escáner.',
    clip: escaner,
  },
  {
    id: 'conectados',
    titulo: 'Con Sysacad Lindo y El Santo Resumen',
    texto: 'Con la extensión Sysacad Lindo ves acá tu carrera, tus notas y tus finales. El Santo Resumen trae los resúmenes de cada materia.',
    donde: 'En Más, Tu carrera y Resúmenes.',
    clip: conectados,
  },
  {
    id: 'repaso',
    titulo: 'Tarjetas para no olvidarte',
    texto: 'Armalas a mano o pedíselas a Consultron desde un PDF. Lo que te costó vuelve pronto y lo que sabés, más adelante.',
    donde: 'En Más, Repaso.',
    clip: repaso,
  },
];

function Flecha({ hacia }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false">
      <path d={hacia === 'atras' ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// «Darme un diseño al azar»: uses one of the designs uploaded to Diseños for real (Diseños' usarDiseno), never the one already on.
function DisenoAlAzar() {
  const ajustes = useAjustesGuardados();
  const mio = useMio();
  const enUso = useDisenoEnUso();
  const [tocado, setTocado] = useState(null);
  const [problema, setProblema] = useState('');
  const [buscando, setBuscando] = useState(false);
  const otro = async () => {
    setBuscando(true);
    setProblema('');
    let lista = [];
    try {
      lista = await disenosSubidos();
    } catch {
      // Like an empty list: it says so below.
    }
    setBuscando(false);
    const actual = tocado?.nombre ?? enUso?.nombre;
    const opciones = lista.length > 1 ? lista.filter((d) => d.nombre !== actual) : lista;
    if (!opciones.length) {
      setProblema('No se pudieron traer los diseños. Probá de nuevo.');
      return;
    }
    const d = opciones[Math.floor(Math.random() * opciones.length)];
    // With «Según la hora», it goes into the design that is showing.
    const bien = usarDiseno(d, { ajustes: ajustes.segunLaHora ? ajustesActuales() : ajustes, mio });
    setProblema(bien ? '' : 'No se pudo guardar. Vale hasta que cierres esta pestaña.');
    setTocado(d);
  };
  const volver = () => {
    if (volverAlTuyo(ajustes)) setTocado(null);
    else setProblema('No se pudo volver a tu estilo.');
  };
  return (
    <div className="presenta__accion">
      <div className="presenta__botones">
        <button type="button" className="boton" onClick={otro} disabled={buscando} aria-busy={buscando}>
          {buscando ? 'Buscando…' : tocado ? 'Darme otro' : 'Darme un diseño al azar'}
        </button>
        {tocado && <button type="button" className="boton boton--secundario" onClick={volver}>Volver al mío</button>}
      </div>
      <p className="presenta__estado" role="status">
        {problema || (tocado ? `Te tocó «${tocado.nombre}». Ya lo estás usando.` : '')}
      </p>
    </div>
  );
}

// What's inside changes height (another slide, the address and steps of the AI, the state of Drive): the box follows it
// with an animation instead of jumping.
function AltoAnimado({ children }) {
  const caja = useRef(null);
  const dentro = useRef(null);
  useLayoutEffect(() => {
    const c = caja.current;
    let primera = true;
    const observador = new ResizeObserver(() => {
      const alto = `${dentro.current.offsetHeight}px`;
      if (primera || sinMovimiento()) {
        // The first height is set without animating.
        c.style.transition = 'none';
        c.style.height = alto;
        c.getBoundingClientRect();
        c.style.transition = '';
        primera = false;
        return;
      }
      c.style.height = alto;
    });
    observador.observe(dentro.current);
    return () => observador.disconnect();
  }, []);
  return (
    <div ref={caja} className="presenta__alto">
      <div ref={dentro}>{children}</div>
    </div>
  );
}

function Accion({ cual }) {
  if (cual === 'diseno') return <DisenoAlAzar />;
  if (cual === 'ia') return <div className="presenta__accion presenta__accion--ajustes"><UsarConIA /></div>;
  if (cual === 'drive') {
    return (
      <div className="presenta__accion presenta__accion--ajustes">
        <GuardarEnDrive />
        <EntrarConGoogle />
      </div>
    );
  }
  return null;
}

function Clip({ diapositiva, alAvanzar }) {
  const video = useRef(null);
  const quieto = sinMovimiento();
  const [pausado, setPausado] = useState(quieto);
  useEffect(() => {
    const v = video.current;
    if (!v) return undefined;
    let cuadro = 0;
    const seguir = () => {
      if (v.duration) alAvanzar(v.currentTime / v.duration);
      cuadro = requestAnimationFrame(seguir);
    };
    cuadro = requestAnimationFrame(seguir);
    return () => cancelAnimationFrame(cuadro);
  }, [alAvanzar]);
  const alternar = () => {
    const v = video.current;
    if (v.paused) v.play().catch(() => {});
    else v.pause();
  };
  if (!diapositiva.clip) {
    return (
      <div className="presenta__falta">
        <p>Falta el clip.</p>
      </div>
    );
  }
  return (
    <>
      <video
        ref={video}
        key={diapositiva.id}
        className={`presenta__video${diapositiva.vertical ? ' presenta__video--vertical' : ''}`}
        src={diapositiva.clip}
        muted
        loop
        playsInline
        autoPlay={!quieto}
        preload="auto"
        aria-hidden="true"
        onPlay={() => setPausado(false)}
        onPause={() => setPausado(true)}
      />
      <button type="button" className="presenta__pausa" onClick={alternar}>
        {pausado ? 'Ver cómo funciona' : 'Pausar'}
      </button>
    </>
  );
}

/** The presentation of what Super CVG can do. `alCerrar`: however it closes, it was seen. */
export default function Presentacion({ alCerrar }) {
  const { avisar } = useUI();
  const dialogo = useRef(null);
  const relleno = useRef(null);
  const adelante = useRef(null);
  const adelanteAbajo = useRef(null);
  const [i, setI] = useState(0);
  const [hacia, setHacia] = useState('adelante');
  const titulo = useId();
  const d = DIAPOSITIVAS[i];
  const ultima = i === DIAPOSITIVAS.length - 1;

  useEffect(() => {
    const el = dialogo.current;
    if (!el.open) el.showModal();
    // showModal puts the focus on the first bar: it goes to the arrow that moves on.
    // On a phone the arrows are at the bottom.
    (adelante.current?.offsetParent ? adelante : adelanteAbajo).current?.focus();
  }, []);

  const ir = (n) => {
    if (n < 0 || n >= DIAPOSITIVAS.length || n === i) return;
    setHacia(n > i ? 'adelante' : 'atras');
    relleno.current?.style.setProperty('--avance', '0');
    setI(n);
  };
  const cerrar = () => dialogo.current?.close();
  // The bar of the slide showing fills with its clip, like a story.
  const alAvanzar = useCallback((p) => relleno.current?.style.setProperty('--avance', String(p)), []);

  const teclas = (e) => {
    if (e.target.closest('input, textarea, select, [contenteditable="true"]')) return;
    if (e.key === 'ArrowRight') ir(i + 1);
    else if (e.key === 'ArrowLeft') ir(i - 1);
    else return;
    e.preventDefault();
  };

  return (
    <dialog
      ref={dialogo}
      className="presenta"
      aria-labelledby={titulo}
      onKeyDown={teclas}
      onCancel={(e) => {
        e.preventDefault();
        cerrar();
      }}
      onClose={() => {
        alCerrar();
        avisar('Las novedades están al final de Configuración.');
      }}
    >
      <div className="presenta__escena" data-vertical={d.vertical || undefined}>
        <nav className="presenta__barras" aria-label="Novedades">
          {DIAPOSITIVAS.map((x, n) => (
            <button
              key={x.id}
              type="button"
              className="presenta__barra"
              aria-label={x.titulo}
              aria-current={n === i ? 'step' : undefined}
              data-vista={n < i || undefined}
              onClick={() => ir(n)}
            >
              <span ref={n === i ? relleno : undefined} className="presenta__relleno" />
            </button>
          ))}
        </nav>
        <Clip key={d.id} diapositiva={d} alAvanzar={alAvanzar} />
        <button type="button" className="presenta__cerrar" aria-label="Cerrar" onClick={cerrar}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
            <path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" />
          </svg>
        </button>
        <button type="button" className="presenta__flecha presenta__flecha--atras" aria-label="Anterior" onClick={() => ir(i - 1)} disabled={i === 0}>
          <Flecha hacia="atras" />
        </button>
        <button ref={adelante} type="button" className="presenta__flecha presenta__flecha--adelante" aria-label={ultima ? 'Terminar' : 'Siguiente'} onClick={() => (ultima ? cerrar() : ir(i + 1))}>
          <Flecha hacia="adelante" />
        </button>
      </div>

      <AltoAnimado>
        <div key={d.id} className="presenta__cuerpo" data-hacia={hacia} data-con-ajustes={d.accion === 'ia' || d.accion === 'drive' || undefined}>
          <div className="presenta__texto">
            <p className="presenta__cuenta">
              <span className="solo-lectores">Novedad </span>
              {i + 1} de {DIAPOSITIVAS.length}
            </p>
            <h2 id={titulo} className="presenta__titulo">{d.titulo}</h2>
            <p>{d.texto}</p>
            {d.donde && <p className="presenta__donde">{d.donde}</p>}
          </div>
          {d.accion && <Accion cual={d.accion} />}
          {ultima && (
            <div className="presenta__accion">
              <button type="button" className="boton" onClick={cerrar}>Listo</button>
            </div>
          )}
        </div>
      </AltoAnimado>

      <div className="presenta__pie">
        <button type="button" className="presenta__paso" aria-label="Anterior" onClick={() => ir(i - 1)} disabled={i === 0}>
          <Flecha hacia="atras" />
        </button>
        <span className="presenta__paso-cuenta" aria-hidden="true">{i + 1} de {DIAPOSITIVAS.length}</span>
        <button ref={adelanteAbajo} type="button" className="presenta__paso" aria-label={ultima ? 'Terminar' : 'Siguiente'} onClick={() => (ultima ? cerrar() : ir(i + 1))}>
          <Flecha hacia="adelante" />
        </button>
      </div>
    </dialog>
  );
}
