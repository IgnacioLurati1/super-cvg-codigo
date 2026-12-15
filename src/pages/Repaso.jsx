import { lazy, Suspense, useEffect, useId, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ArmarTarjetas from '../components/ArmarTarjetas';
import Campo from '../components/Campo';
import DetallesAnimados from '../components/DetallesAnimados';
import ElegirMateria, { nombreDeMateria, useMaterias } from '../components/ElegirMateria';
import { Ficha, FinDeRonda, TextoDeTarjeta, useImagenDeTarjeta } from '../components/FichaDeRepaso';
import { useAbrirPrevia } from '../components/Previa';
import { useUI } from '../components/ui';
import { fechaDeClave } from '../lib/datos';
import { useAjustes } from '../lib/ajustes';
import { useMio } from '../lib/mio';
import { useRepasoDeEjemplo } from '../lib/repasoDeEjemplo';
import { useColorDeMateria } from '../lib/colores';
import { cuantoFalta, deHoy, hoy, MAX_DORSO, MAX_FRENTE, MAX_TARJETAS, nuevasDelDia, paraPracticar, porMateria, proximoDia, repasoParaConsultron, RESPUESTAS, RESPUESTAS_DE_PRACTICA, rondaParaConsultron, semana } from '../lib/repaso';
import { usePantallaDeConsultron } from '../lib/consultron/pantalla';
import { datosAparte, useConsultron } from '../lib/consultron/motor';
import { porQueNoNube } from '../lib/consultron/nube';
import { MAX_RESPUESTA, leerCorreccionDeTarjeta, nadaQueCorregir, pedidoDeTarjeta, porQueNoCorrigio, respuestaSugerida, resumenDeCorreccion, sePuedeCorregir } from '../lib/consultron/corregirTarjeta';
import { paginaLeida } from '../lib/indicePdf';
import { borrarTarjeta, cabeOtra, cambiarTarjeta, crearTarjeta, guardarImagen, guardarRespuesta } from '../lib/repasoGuardado';
import { alPrepararTarjeta, tomarTarjetaPreparada } from '../lib/repasoPendiente';
import { itemDeFuente, YA_NO_ESTA } from '../lib/fuenteDeTarjeta';
import { borradorEscrito, llevarAlLaboratorio } from '../lib/laboratorio/pendiente';
import { IDS_DE_LENGUAJE, LENGUAJES } from '../lib/laboratorio/lenguajes';
import { MAX_CODIGO } from '../lib/repaso';
import { tituloDe, useSeo } from '../lib/seo';
import './panel.css';

// The viewer of El Santo Resumen, only for a card from an HTML summary: it loads when one opens.
const VisorResumen = lazy(() => import('../components/VisorResumen'));
import './repaso.css';

/** «hoy», «mañana», «el jueves 14» within a week, «el 2 de diciembre» after. */
function cuandoToca(dia, desde = hoy()) {
  if (dia <= desde) return 'hoy';
  const f = fechaDeClave(dia);
  const dias = Math.round((f - fechaDeClave(desde)) / 86_400_000);
  if (dias === 1) return 'mañana';
  if (dias < 7) return `el ${f.toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric' })}`;
  return `el ${f.toLocaleDateString('es-AR', { day: 'numeric', month: 'long' })}`;
}

const cuantas = (n) => (n === 1 ? '1 tarjeta' : `${n} tarjetas`);

/** A course's color as CSS: the one it has in every screen, gray without a course or for one of your own. */
function useColorCss() {
  const colorDe = useColorDeMateria();
  return (materia) => {
    const n = colorDe(materia);
    return n === undefined ? 'var(--borde-control)' : `var(--materia-${n})`;
  };
}

/** The week ahead: a column a day, as tall as the cards it brings. */
function Semana({ dias }) {
  const max = Math.max(1, ...dias.map((d) => d.cuantas));
  return (
    <div className="repaso-semana">
      <h3 className="repaso-semana__titulo">Esta semana</h3>
      <ol className="repaso-semana__dias">
        {dias.map((d, i) => (
          <li key={d.dia} className={`repaso-semana__dia${i === 0 ? ' repaso-semana__dia--hoy' : ''}${d.cuantas ? '' : ' repaso-semana__dia--nada'}`}>
            <span className="repaso-semana__cuantas" aria-hidden="true">{d.cuantas || ''}</span>
            <span className="repaso-semana__barra" aria-hidden="true" style={{ '--h': d.cuantas / max }} />
            <span className="repaso-semana__nombre">
              {i === 0 ? 'Hoy' : d.fecha.toLocaleDateString('es-AR', { weekday: 'short' }).replace('.', '')}
              <span className="solo-lectores">: {d.cuantas ? cuantas(d.cuantas) : 'ninguna'}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** What the buttons of a card do: its code goes to the Laboratorio (asking before replacing a draft there), and «Ver en
 * el apunte» opens the file it came from at its page (an HTML summary, whole, in `visor`). */
function useAccionesDeTarjeta() {
  const navigate = useNavigate();
  const abrir = useAbrirPrevia();
  const { confirmar } = useUI();
  const [avisoFuente, setAvisoFuente] = useState('');
  const [resumen, setResumen] = useState(null);
  const alProbar = async (codigo) => {
    if (borradorEscrito() && !(await confirmar({ titulo: '¿Reemplazar tu borrador?', texto: 'En el Laboratorio tenés código sin guardar. Se cambia por este.', boton: 'Reemplazar', peligro: true }))) return;
    llevarAlLaboratorio({ codigo: codigo.texto, lenguaje: codigo.lenguaje, apunte: 'Repaso' });
    navigate('/laboratorio');
  };
  const alVerFuente = async (fuente) => {
    setAvisoFuente('Buscando el apunte…');
    try {
      const item = await itemDeFuente(fuente);
      if (!item) {
        setAvisoFuente(YA_NO_ESTA);
        return;
      }
      setAvisoFuente('');
      if (item.resumen) setResumen(item.resumen);
      else abrir(item);
    } catch {
      setAvisoFuente('No se pudo abrir el apunte. Probá de nuevo.');
    }
  };
  const visor = resumen && (
    <Suspense fallback={null}>
      <VisorResumen resumen={resumen} onCerrar={() => setResumen(null)} />
    </Suspense>
  );
  return { alProbar, alVerFuente, avisoFuente, visor };
}

const fino = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

// What the student wrote for the card in front, and its correction. `vez`: the card and its turn in the round (one that
// comes back is written again). fase: 'escribiendo', 'corrigiendo', 'corregida' or 'no-pudo'.
const SIN_ESCRIBIR = { vez: null, texto: '', fase: 'escribiendo', correccion: null, aviso: '' };

/** While it corrects, what it's doing: the model of this computer may have to load first. */
function Corrigiendo() {
  const { estado } = useConsultron();
  return ['bajando', 'preparando'].includes(estado.fase) ? 'Consultron se está preparando en tu compu…' : 'Consultron está corrigiendo tu respuesta…';
}

/** Before turning the card: the student may write the answer, and «Corregir» compares it with the card. */
function EscribirRespuesta({ escrita, campo, alCambiar, alCorregir, alCancelar }) {
  const corrigiendo = escrita.fase === 'corrigiendo';
  const alTeclear = (e) => {
    if (e.key === 'Escape' && corrigiendo) {
      e.preventDefault();
      alCancelar();
      return;
    }
    if (e.key !== 'Enter' || e.shiftKey || e.nativeEvent.isComposing) return;
    if (e.ctrlKey || e.metaKey || fino()) {
      e.preventDefault();
      if (!corrigiendo) alCorregir();
    }
  };
  return (
    <form
      className="repaso-escrita"
      onSubmit={(e) => {
        e.preventDefault();
        if (corrigiendo) alCancelar();
        else alCorregir();
      }}
    >
      <Campo etiqueta="Escribí tu respuesta" ayuda="Consultron la compara con la tarjeta.">
        <textarea ref={campo} className="campo__control repaso-escrita__campo" rows={3} maxLength={MAX_RESPUESTA} readOnly={corrigiendo} value={escrita.texto} onChange={(e) => alCambiar(e.target.value)} onKeyDown={alTeclear} />
      </Campo>
      <div className="repaso-escrita__fila">
        <button type="submit" className="boton boton--secundario">{corrigiendo ? 'Cancelar' : 'Corregir'}</button>
        <p className="repaso-escrita__estado" role="status">
          {corrigiendo ? <Corrigiendo /> : escrita.fase === 'no-pudo' ? escrita.aviso : ''}
        </p>
      </div>
    </form>
  );
}

const NIVELES_DE_IDEA = [
  ['si', 'Bien', 'repaso-correccion__lista--bien'],
  ['en-parte', 'A medias', 'repaso-correccion__lista--medias'],
  ['no', 'Te faltó', 'repaso-correccion__lista--falta'],
];

/** Once turned: what the student wrote and, if Consultron corrected it, what was there and what was missing. */
function RespuestaCorregida({ escrita }) {
  const { correccion } = escrita;
  return (
    <section className="repaso-correccion" aria-labelledby="repaso-correccion-titulo">
      <h3 id="repaso-correccion-titulo" className="repaso-correccion__titulo">Tu respuesta</h3>
      <p className="repaso-correccion__tuya">{escrita.texto}</p>
      {correccion && (
        <>
          <p className="repaso-correccion__resumen">{resumenDeCorreccion(correccion)}</p>
          {NIVELES_DE_IDEA.map(([nivel, titulo, clase]) => {
            const ideas = correccion.ideas.filter((i) => i.nivel === nivel);
            if (!ideas.length) return null;
            return (
              <div key={nivel} className={`repaso-correccion__lista ${clase}`}>
                <h4>{titulo}</h4>
                <ul>{ideas.map((i) => <li key={i.idea}><TextoDeTarjeta texto={i.idea} /></li>)}</ul>
              </div>
            );
          })}
          {correccion.error && <p className="repaso-correccion__ojo"><strong>Ojo.</strong> {correccion.error}</p>}
        </>
      )}
    </section>
  );
}

/** A round: one card at a time, turned with «Ver la respuesta» (Espacio) and answered with 1 to 4. «No me acordé» sends
 * it to the end of the round. Before turning it, the student may write the answer for Consultron to correct. */
function Ronda({ inicial, practica = false, tarjetas, materias, onTerminar }) {
  const [cola, setCola] = useState(inicial);
  const [vuelta, setVuelta] = useState(false);
  const [hechas, setHechas] = useState(0);
  const dia = useMemo(() => hoy(), []);
  const porId = useMemo(() => new Map(tarjetas.map((t) => [t.id, t])), [tarjetas]);
  // A card deleted from another tab meanwhile just leaves the round.
  const actual = porId.get(cola.find((id) => porId.has(id)));
  const total = inicial.filter((id) => porId.has(id)).length;
  const ver = useRef(null);
  const respuestas = useRef(null);
  const fin = useRef(null);
  const colorCss = useColorCss();
  const opciones = practica ? RESPUESTAS_DE_PRACTICA : RESPUESTAS;
  const { alProbar, alVerFuente, avisoFuente, visor } = useAccionesDeTarjeta();
  const quedan = cola.filter((id) => porId.has(id)).length;
  // The card in front and its turn: one that comes back at the end is another time.
  const vez = actual ? `${actual.id}-${cola.length}` : null;
  const [guardada, setEscrita] = useState(SIN_ESCRIBIR);
  const escrita = guardada.vez === vez ? guardada : { ...SIN_ESCRIBIR, vez };
  const campo = useRef(null);
  const corte = useRef(null);
  const sugerida = vuelta && escrita.fase === 'corregida' ? respuestaSugerida(escrita.correccion, { practica }) : null;
  // Consultron, open over the round, reads the card in front: the answer only once it was turned.
  usePantallaDeConsultron(actual ? rondaParaConsultron({ tarjeta: actual, materia: nombreDeMateria(materias, actual.materia), vuelta, practica, quedan, total, escrita: escrita.texto.trim(), correccion: escrita.correccion }) : { titulo: practica ? 'Repaso, práctica terminada' : 'Repaso, ronda terminada', datos: [[practica ? 'Practicó' : 'Repasó', cuantas(hechas)]] });

  // A correction on its way stops when the card changes or the round ends.
  useEffect(() => () => corte.current?.abort(), [vez]);

  const cancelar = () => {
    corte.current?.abort();
    corte.current = null;
    setEscrita((e) => (e.vez === vez && e.fase === 'corrigiendo' ? { ...e, fase: 'escribiendo' } : e));
  };

  const darVuelta = () => {
    cancelar();
    setVuelta(true);
  };

  // One request to the model: the card, what was written and, if the PDF it came from was read in this visit, its page.
  const corregir = async () => {
    const texto = escrita.texto.trim();
    if (!texto) {
      campo.current?.focus();
      return;
    }
    const pagina = actual.fuente ? paginaLeida(actual.fuente.doc, actual.fuente.pagina) : '';
    const pedido = pedidoDeTarjeta(actual, texto, { pagina });
    if (!pedido) return;
    const listo = (correccion) => {
      setEscrita({ ...escrita, texto, fase: 'corregida', correccion, aviso: '' });
      setVuelta(true);
    };
    // «No sé» has nothing to correct: no request.
    if (nadaQueCorregir(texto)) {
      listo(leerCorreccionDeTarjeta(null, pedido.practica));
      return;
    }
    corte.current?.abort();
    const control = new AbortController();
    corte.current = control;
    setEscrita({ ...escrita, fase: 'corrigiendo', aviso: '' });
    const r = await datosAparte(pedido.mensajes, pedido.esquema, { senal: control.signal });
    if (control.signal.aborted) return;
    corte.current = null;
    if (!r.json) {
      setEscrita({ ...escrita, fase: 'no-pudo', aviso: porQueNoCorrigio({ nube: r.nube, porQueNube: r.nube ? porQueNoNube() : '', fase: r.fase, error: r.error }) });
      ver.current?.focus();
      return;
    }
    listo(leerCorreccionDeTarjeta(r.json, pedido.practica));
  };

  const responderla = (clave) => {
    if (!actual || !vuelta) return;
    // Practice changes nothing: only the order of this round.
    if (!practica) guardarRespuesta(actual.id, clave, dia);
    setCola((c) => {
      const resto = c.filter((id) => id !== actual.id);
      return clave === 'otra' ? [...resto, actual.id] : resto;
    });
    if (clave !== 'otra') setHechas((n) => n + 1);
    setVuelta(false);
    setEscrita(SIN_ESCRIBIR);
  };

  // The focus follows the round: on «Ver la respuesta», then on the answers, and on the end once there is no more.
  // After a correction, on the answer it points to: the student still chooses.
  useEffect(() => {
    if (!vez) fin.current?.focus();
    // On «Me acordé»: a second Espacio by habit gives the usual answer, never «No me acordé».
    else if (vuelta) respuestas.current?.querySelector(`.repaso-respuesta--${sugerida ?? 'bien'}`)?.focus();
    else ver.current?.focus();
  }, [vez, vuelta, sugerida]);

  // Espacio or Enter turns it; 1 to 4 answer. Not while writing anywhere.
  useEffect(() => {
    const alTeclear = (e) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.repeat) {
        if (e.key === 'Enter' || e.key === ' ') e.preventDefault();
        return;
      }
      if (!vuelta && (e.key === ' ' || e.key === 'Enter') && e.target === document.body) {
        e.preventDefault();
        darVuelta();
        return;
      }
      const i = ['1', '2', '3', '4'].indexOf(e.key);
      if (vuelta && i >= 0 && i < opciones.length) {
        e.preventDefault();
        responderla(opciones[i].clave);
      }
    };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  });

  if (!actual) {
    const proxima = proximoDia(tarjetas, dia);
    return (
      <FinDeRonda ref={fin} hechas={hechas} titulo={practica ? 'Práctica terminada' : 'Terminaste por hoy'}>
        <p>
          {practica
            ? `Practicaste ${cuantas(hechas)}. No cambió cuándo te toca cada una.`
            : `Repasaste ${cuantas(hechas)}.${proxima ? ` La próxima vuelta es ${cuandoToca(proxima, dia)}.` : ''}`}
        </p>
        <button type="button" className="boton" onClick={onTerminar}>Volver a Repaso</button>
      </FinDeRonda>
    );
  }

  return (
    <section className="repaso-ronda" aria-labelledby="repaso-ronda-titulo">
      <div className="repaso-ronda__cabeza">
        <h2 id="repaso-ronda-titulo" className="repaso-ronda__titulo">{practica ? 'Práctica' : 'Ronda de hoy'}</h2>
        <p className="repaso-ronda__cuenta">{quedan === 1 ? 'Queda 1' : `Quedan ${quedan}`} de {total}</p>
        <button type="button" className="boton boton--secundario boton--chico" onClick={onTerminar}>Terminar</button>
      </div>
      <div className="repaso-ronda__progreso" aria-hidden="true">
        <span style={{ transform: `scaleX(${hechas / Math.max(1, total)})` }} />
      </div>
      <Ficha key={`${actual.id}-${cola.length}`} tarjeta={actual} materia={nombreDeMateria(materias, actual.materia)} color={colorCss(actual.materia)} vuelta={vuelta} alProbar={alProbar} alVerFuente={alVerFuente} />
      {avisoFuente && <p className="repaso-ronda__aviso" role="status">{avisoFuente}</p>}
      {visor}
      {/* What the card says reaches a screen reader once, when it changes or turns. */}
      <p className="solo-lectores" aria-live="polite">{vuelta ? `Respuesta: ${actual.dorso || 'sin respuesta escrita'}` : `Pregunta: ${actual.frente}`}</p>
      {vuelta && escrita.texto.trim() && <RespuestaCorregida escrita={escrita} />}
      {vuelta ? (
        <div ref={respuestas} role="group" aria-labelledby="repaso-respuestas-pregunta">
          <p id="repaso-respuestas-pregunta" className="repaso-respuestas__pregunta">
            {practica ? '¿Te acordaste? La práctica no cambia cuándo te toca.' : '¿Te acordaste?'}
          </p>
          <div className={`repaso-respuestas${practica ? ' repaso-respuestas--dos' : ''}`}>
          {opciones.map((r, i) => (
            <button key={r.clave} type="button" className={`repaso-respuesta repaso-respuesta--${r.clave}${sugerida === r.clave ? ' repaso-respuesta--sugerida' : ''}`} aria-keyshortcuts={String(i + 1)} onClick={() => responderla(r.clave)}>
              <span className="repaso-respuesta__texto">{r.texto}</span>
              <span className="repaso-respuesta__cuando">{r.cuando ?? (r.clave === 'otra' ? 'Vuelve hoy' : `Vuelve en ${cuantoFalta(actual, r.clave, dia)}`)}</span>
              <kbd className="repaso-respuesta__tecla" aria-hidden="true">{i + 1}</kbd>
            </button>
          ))}
          </div>
        </div>
      ) : (
        <>
          <div className="repaso-ver">
            <button ref={ver} type="button" className="boton" aria-keyshortcuts="Space" onClick={darVuelta}>Ver la respuesta</button>
            <span className="repaso-ver__ayuda" aria-hidden="true">o Espacio</span>
          </div>
          {sePuedeCorregir(actual) && (
            <EscribirRespuesta
              escrita={escrita}
              campo={campo}
              alCambiar={(texto) => setEscrita({ ...escrita, texto, ...(escrita.fase === 'no-pudo' ? { fase: 'escribiendo', aviso: '' } : {}) })}
              alCorregir={corregir}
              alCancelar={cancelar}
            />
          )}
        </>
      )}
    </section>
  );
}

/** A picture picked for a card: the one already saved (`id`) or a new one (`blob`, saved on «Guardar»). */
function VistaDeImagen({ imagen }) {
  const guardada = useImagenDeTarjeta(imagen.blob ? null : imagen.id);
  const [nueva, setNueva] = useState(null);
  useEffect(() => {
    if (!imagen.blob) return undefined;
    let vivo = true;
    let u = null;
    // Made once mounted, and let go on leaving: also when React mounts it twice.
    Promise.resolve().then(() => {
      if (!vivo) return;
      u = URL.createObjectURL(imagen.blob);
      setNueva(u);
    });
    return () => {
      vivo = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [imagen.blob]);
  const url = imagen.blob ? nueva : guardada;
  return url ? <img className="repaso-form__imagen" src={url} alt="La imagen de la tarjeta" /> : null;
}

const CARA = [
  { valor: 'frente', texto: 'En la pregunta' },
  { valor: 'dorso', texto: 'En la respuesta' },
];

function ElegirCara({ nombre, valor, alElegir }) {
  return (
    <div className="repaso-form__cara-elegida" role="radiogroup" aria-label="Dónde va">
      {CARA.map((c) => (
        <label key={c.valor} className="repaso-form__opcion">
          <input type="radio" name={nombre} checked={valor === c.valor} onChange={() => alElegir(c.valor)} />
          {c.texto}
        </label>
      ))}
    </div>
  );
}

/** A card's form, to write a new one or change one. Besides the texts, code and a picture, each on the face chosen. */
function Formulario({ inicial, materias, boton, onGuardar, onCancelar, referencia }) {
  const [materia, setMateria] = useState(inicial.materia);
  const [frente, setFrente] = useState(inicial.frente);
  const [dorso, setDorso] = useState(inicial.dorso);
  const [codigo, setCodigo] = useState(inicial.codigo ?? null);
  const [imagen, setImagen] = useState(inicial.imagen ?? null);
  const [error, setError] = useState('');
  const [errorImagen, setErrorImagen] = useState('');
  const [guardando, setGuardando] = useState(false);
  const pregunta = useRef(null);
  const archivo = useRef(null);
  const codigoRef = useRef(null);
  const nombre = useId();
  const sumarCodigo = () => {
    setCodigo({ texto: '', lenguaje: 'python', en: 'dorso' });
    requestAnimationFrame(() => codigoRef.current?.focus());
  };
  const elegirImagen = (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(f.type)) {
      setErrorImagen('Tiene que ser una foto o una imagen (PNG, JPG, WebP o GIF).');
      return;
    }
    if (f.size > 8 * 1024 * 1024) {
      setErrorImagen('Esa imagen pesa más de 8 MB. Probá con una más chica.');
      return;
    }
    setErrorImagen('');
    setImagen((i) => ({ blob: f, en: i?.en ?? 'frente' }));
  };
  const guardar = async (e) => {
    e.preventDefault();
    if (guardando) return;
    if (!frente.trim()) {
      setError('Escribí la pregunta.');
      pregunta.current?.focus();
      return;
    }
    setGuardando(true);
    let foto = imagen;
    try {
      if (imagen?.blob) foto = await guardarImagen(imagen.blob, imagen.en);
    } catch (falla) {
      setGuardando(false);
      setErrorImagen(falla?.message || 'No se pudo guardar la imagen. Probá de nuevo.');
      return;
    }
    const ok = onGuardar({ materia, frente, dorso, fuente: inicial.fuente, codigo: codigo?.texto.trim() ? codigo : null, imagen: foto ? { id: foto.id, en: foto.en } : null });
    setGuardando(false);
    if (ok === false) return;
    setError('');
    if (!onCancelar) {
      setFrente('');
      setDorso('');
      setCodigo(null);
      setImagen(null);
      pregunta.current?.focus();
    }
  };
  return (
    <form ref={referencia} className="repaso-form" onSubmit={guardar} noValidate aria-labelledby={onCancelar ? undefined : 'repaso-nueva-titulo'}>
      <div className="repaso-form__materia">
        <ElegirMateria valor={materia} materias={materias} alElegir={setMateria} />
      </div>
      <div className="repaso-form__caras">
        <div className="repaso-form__cara">
          <Campo etiqueta="Pregunta" ayuda="Por ejemplo, ¿qué garantiza TCP que UDP no? Las fórmulas, entre signos $, como $x^2$." error={error}>
            <textarea ref={pregunta} className="campo__control repaso-renglones" rows={4} maxLength={MAX_FRENTE} value={frente} onChange={(e) => setFrente(e.target.value)} />
          </Campo>
        </div>
        <div className="repaso-form__cara">
          <Campo etiqueta="Respuesta" ayuda="Lo que tendrías que acordarte. Una idea por renglón.">
            <textarea className="campo__control repaso-renglones" rows={4} maxLength={MAX_DORSO} value={dorso} onChange={(e) => setDorso(e.target.value)} />
          </Campo>
        </div>
      </div>
      {codigo && (
        <fieldset className="repaso-form__extra">
          <legend>Código</legend>
          <div className="repaso-form__fila">
            <label className="repaso-form__lenguaje">
              <span className="campo__etiqueta">Lenguaje</span>
              <select className="campo__control" value={codigo.lenguaje} onChange={(e) => setCodigo({ ...codigo, lenguaje: e.target.value })}>
                {IDS_DE_LENGUAJE.map((l) => <option key={l} value={l}>{LENGUAJES[l].nombre}</option>)}
              </select>
            </label>
            <ElegirCara nombre={`${nombre}-codigo`} valor={codigo.en} alElegir={(en) => setCodigo({ ...codigo, en })} />
          </div>
          <textarea ref={codigoRef} className="campo__control repaso-form__codigo" rows={6} maxLength={MAX_CODIGO} spellCheck={false} aria-label="El código" value={codigo.texto} onChange={(e) => setCodigo({ ...codigo, texto: e.target.value })} />
          <button type="button" className="boton boton--secundario boton--chico" onClick={() => setCodigo(null)}>Sacar el código</button>
        </fieldset>
      )}
      {imagen && (
        <fieldset className="repaso-form__extra">
          <legend>Imagen</legend>
          <VistaDeImagen imagen={imagen} />
          <ElegirCara nombre={`${nombre}-imagen`} valor={imagen.en} alElegir={(en) => setImagen({ ...imagen, en })} />
          <div className="repaso-form__botones">
            <button type="button" className="boton boton--secundario boton--chico" onClick={() => archivo.current?.click()}>Cambiar la imagen</button>
            <button type="button" className="boton boton--secundario boton--chico" onClick={() => setImagen(null)}>Sacar la imagen</button>
          </div>
        </fieldset>
      )}
      <input ref={archivo} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={elegirImagen} />
      {errorImagen && <p className="campo__error" role="alert">{errorImagen}</p>}
      <div className="repaso-form__botones">
        <button type="submit" className="boton" disabled={guardando}>{boton}</button>
        {!codigo && <button type="button" className="boton boton--secundario" onClick={sumarCodigo}>Sumar código</button>}
        {!imagen && <button type="button" className="boton boton--secundario" onClick={() => archivo.current?.click()}>Sumar imagen</button>}
        {onCancelar && <button type="button" className="boton boton--secundario" onClick={onCancelar}>Cancelar</button>}
      </div>
    </form>
  );
}

function FilaTarjeta({ tarjeta, materias, dia }) {
  const { confirmar } = useUI();
  const [editando, setEditando] = useState(false);
  const editar = useRef(null);
  const form = useRef(null);
  useEffect(() => {
    if (editando) form.current?.querySelector('textarea')?.focus();
  }, [editando]);
  const cuando = tarjeta.vence === null ? 'Nueva' : `Te toca ${cuandoToca(tarjeta.vence, dia)}`;
  const borrar = async () => {
    const ok = await confirmar({ titulo: '¿Borrar la tarjeta?', texto: tarjeta.frente.slice(0, 140), boton: 'Borrar' });
    if (ok) borrarTarjeta(tarjeta.id);
  };
  if (editando) {
    return (
      <li className="repaso-fila repaso-fila--editando">
        <Formulario
          referencia={form}
          inicial={tarjeta}
          materias={materias}
          boton="Guardar cambios"
          onGuardar={(cambios) => {
            cambiarTarjeta(tarjeta.id, cambios);
            setEditando(false);
            requestAnimationFrame(() => editar.current?.focus());
          }}
          onCancelar={() => {
            setEditando(false);
            requestAnimationFrame(() => editar.current?.focus());
          }}
        />
      </li>
    );
  }
  return (
    <li className="repaso-fila">
      <div className="repaso-fila__texto">
        <p className="repaso-fila__frente">{tarjeta.frente}</p>
        <p className="repaso-fila__cuando">{cuando}</p>
      </div>
      <div className="repaso-fila__botones">
        <button ref={editar} type="button" className="boton boton--secundario boton--chico" onClick={() => setEditando(true)}>
          Editar<span className="solo-lectores"> la tarjeta {tarjeta.frente.slice(0, 60)}</span>
        </button>
        <button type="button" className="boton boton--secundario boton--chico" onClick={borrar}>
          Borrar<span className="solo-lectores"> la tarjeta {tarjeta.frente.slice(0, 60)}</span>
        </button>
      </div>
    </li>
  );
}

export default function Repaso() {
  useSeo({ titulo: tituloDe('Repaso'), noindex: true });
  const mio = useMio();
  const tarjetas = mio.repaso;
  const materias = useMaterias(mio.propias);
  const colorCss = useColorCss();
  // Consultron hidden from the menu (Configuración) doesn't offer to make cards either.
  const conConsultron = useAjustes().menu.lugares.consultron !== 'oculta';
  const [ronda, setRonda] = useState(null);
  const [aviso, setAviso] = useState('');
  const titulo = useRef(null);
  const nueva = useRef(null);
  const dia = hoy();
  // A card started on another screen (the reader, a board photo): the form comes filled in, to check and save.
  const [preparada, setPreparada] = useState(() => tomarTarjetaPreparada());
  const [vez, setVez] = useState(0);
  // One made in the reader opened over Repaso («Ver en el apunte», also from a round): the form starts again with it.
  useEffect(() => alPrepararTarjeta(() => {
    const t = tomarTarjetaPreparada();
    if (!t) return;
    setRonda(null);
    setPreparada(t);
    setVez((n) => n + 1);
  }), []);
  useEffect(() => {
    if (!preparada) return;
    nueva.current?.scrollIntoView({ block: 'center' });
    nueva.current?.querySelector('textarea')?.focus({ preventScroll: true });
  }, [preparada]);

  useRepasoDeEjemplo(tarjetas);
  const nuevasHechas = nuevasDelDia(tarjetas, dia);
  const paraHoy = deHoy(tarjetas, { dia, nuevasHechas });
  const conteo = porMateria(tarjetas, dia);
  // By course, the ones with something today first, then by name.
  const grupos = [...conteo.keys()]
    .map((m) => ({ materia: m, nombre: nombreDeMateria(materias, m), hoy: deHoy(tarjetas, { dia, materia: m, nuevasHechas }).length, lista: tarjetas.filter((t) => t.materia === m) }))
    .sort((a, b) => (b.hoy > 0) - (a.hoy > 0) || a.nombre.localeCompare(b.nombre, 'es'));

  const proxima = proximoDia(tarjetas, dia);
  const dias = semana(tarjetas, { dia, hoyCuantas: paraHoy.length });
  // Consultron, open over the page, reads the cards (under the round's, while one is going).
  usePantallaDeConsultron(repasoParaConsultron({ grupos, paraHoy: paraHoy.length, semanaDe: dias, proxima: proxima ? cuandoToca(proxima, dia) : '' }));

  const empezar = (materia) => {
    setRonda({ ids: deHoy(tarjetas, { dia, materia, nuevasHechas }).map((t) => t.id) });
    window.scrollTo({ top: 0 });
  };
  // Again, whenever: every card or those of a course, mixed, without touching when each one comes back.
  const practicar = (materia) => {
    setRonda({ ids: paraPracticar(tarjetas, materia), practica: true });
    window.scrollTo({ top: 0 });
  };
  const terminar = () => {
    setRonda(null);
    requestAnimationFrame(() => titulo.current?.focus());
  };
  const crear = (datos) => {
    if (!cabeOtra()) {
      setAviso(`Llegaste a las ${MAX_TARJETAS.toLocaleString('es-AR')} tarjetas. Borrá alguna para sumar otra.`);
      return false;
    }
    const id = crearTarjeta(datos);
    setAviso(id ? 'Guardada.' : 'No se pudo guardar. Probá de nuevo.');
    // The next one starts blank: never with the file and page of the one prepared.
    if (id && preparada) {
      setPreparada(null);
      setVez((n) => n + 1);
      requestAnimationFrame(() => nueva.current?.querySelector('textarea')?.focus());
    }
    return Boolean(id);
  };

  if (ronda) {
    return (
      <div className="contenedor pagina repaso-pagina">
        <h1 className="solo-lectores">Repaso</h1>
        <Ronda inicial={ronda.ids} practica={ronda.practica} tarjetas={tarjetas} materias={materias} onTerminar={terminar} />
      </div>
    );
  }

  const capas = Math.min(4, paraHoy.length);
  return (
    <div className="contenedor pagina repaso-pagina">
      <h1 ref={titulo} tabIndex={-1}>Repaso</h1>
      <p className="repaso-pagina__bajada">Tarjetas que vuelven justo antes de que las olvides. Después de cada una decís si te acordaste. Lo que te cuesta vuelve antes.</p>

      {tarjetas.length > 0 && (
        <section className="repaso-hoy" aria-labelledby="repaso-hoy-titulo">
          {paraHoy.length > 0 ? (
            <>
              <div className="repaso-pila" style={{ '--capas': capas }} aria-hidden="true">
                {Array.from({ length: capas }, (_, i) => <span key={i} className="repaso-pila__capa" style={{ '--i': i }} />)}
                <span className="repaso-pila__cifra" style={{ '--i': capas - 1 }}>{paraHoy.length}</span>
              </div>
              <div className="repaso-hoy__texto">
                <h2 id="repaso-hoy-titulo" className="repaso-hoy__titulo">{cuantas(paraHoy.length)} para hoy</h2>
                <div className="repaso-hoy__botones">
                  <button type="button" className="boton" onClick={() => empezar(undefined)}>Empezar la ronda</button>
                  <button type="button" className="boton boton--secundario" onClick={() => practicar(undefined)}>Practicar todas</button>
                </div>
              </div>
            </>
          ) : (
            <div className="repaso-hoy__texto">
              <h2 id="repaso-hoy-titulo" className="repaso-hoy__titulo">Hoy no te toca ninguna</h2>
              {proxima && <p className="repaso-hoy__proxima">La próxima vuelta es {cuandoToca(proxima, dia)}.</p>}
              <button type="button" className="boton boton--secundario" onClick={() => practicar(undefined)}>Practicar igual</button>
            </div>
          )}
          <Semana dias={dias} />
        </section>
      )}

      {conConsultron && <ArmarTarjetas materias={materias} />}

      <section className="repaso-nueva" aria-labelledby="repaso-nueva-titulo">
        <h2 id="repaso-nueva-titulo">{tarjetas.length ? 'Nueva tarjeta' : 'Escribí tu primera tarjeta'}</h2>
        {!tarjetas.length && <p className="repaso-nueva__intro">También podés guardar las preguntas de práctica de Consultron.</p>}
        <Formulario key={vez} referencia={nueva} inicial={preparada ?? { materia: null, frente: '', dorso: '' }} materias={materias} boton="Guardar tarjeta" onGuardar={crear} />
        <p className="repaso-nueva__aviso" role="status">{aviso}</p>
      </section>

      {grupos.length > 0 && (
        <section className="repaso-tuyas" aria-labelledby="repaso-tuyas-titulo">
          <h2 id="repaso-tuyas-titulo">Tus tarjetas</h2>
          {grupos.map((g) => (
            <div key={g.materia ?? 'sin'} className={`repaso-grupo${g.hoy ? ' repaso-grupo--hoy' : ''}`} style={{ '--m': colorCss(g.materia) }}>
              <DetallesAnimados className="repaso-grupo__detalles" claseTitulo="repaso-grupo__titulo" titulo={<>{g.nombre} <span className="repaso-grupo__cuenta">{g.hoy ? `${g.hoy} para hoy, de ${g.lista.length}` : cuantas(g.lista.length)}</span></>}>
                <ul className="repaso-filas">
                  {g.lista.map((t) => <FilaTarjeta key={t.id} tarjeta={t} materias={materias} dia={dia} />)}
                </ul>
              </DetallesAnimados>
              {g.hoy > 0 && grupos.length > 1 ? (
                <button type="button" className="boton boton--secundario boton--chico repaso-grupo__repasar" onClick={() => empezar(g.materia)}>
                  Repasar<span className="solo-lectores"> {g.nombre}</span>
                </button>
              ) : (
                <button type="button" className="boton boton--secundario boton--chico repaso-grupo__repasar" onClick={() => practicar(g.materia)}>
                  Practicar<span className="solo-lectores"> {g.nombre}</span>
                </button>
              )}
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
