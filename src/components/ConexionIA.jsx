import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useNavigate } from 'react-router-dom';
// Loaded by the layout only while it's on (useIAPrendida).
import { atenderIA } from '../lib/ia/atender';
import { canalRealtime } from '../lib/ia/canal';
import { useConexionIA } from '../lib/ia/conexion';
import { deshacer as deshacerLoHecho, HERRAMIENTAS_DE_LA_PESTANA } from '../lib/ia/herramientas';
import { ponerAbridor } from '../lib/ia/pantalla';
import { escucharMio, usuarioActual } from '../lib/mio';
import { useAbrirPrevia } from './Previa';
import { useUI } from './ui';
import './conexionIA.css';

// «Usar Super CVG desde una IA», while the site is open and it's on: this tab answers the student's AI (lib/ia/) and
// says what it did. A read, a short notice now and then; a change, a notice with «Deshacer» that stays a while.
const QUE_HIZO = {
  mi_cursada: 'leyó tu cursada',
  mis_materias: 'leyó tus materias',
  contenido_de_materia: 'leyó el contenido de una materia',
  leer_archivo: 'leyó un PDF',
  abrir_sesion: 'preparó tu sesión de Estudiar en vivo',
  lab_archivos: 'miró tu proyecto del Laboratorio',
  lab_leer: 'leyó un archivo del Laboratorio',
  lab_proponer: 'te propuso un cambio en el Laboratorio',
  lab_correr: 'corrió tu programa del Laboratorio',
  mi_sysacad: 'leyó tus notas de Sysacad',
  mis_tarjetas: 'leyó tus tarjetas',
  quitar_del_calendario: 'quitó fechas que había agregado',
  quitar_tarjetas: 'quitó tarjetas que había hecho',
  // — en vivo —
  sesion_mesa: 'miró la mesa de tu sesión en vivo',
  sesion_leer_pestana: 'leyó una pestaña de tu sesión en vivo',
  pizarra_dibujar: 'dibujó en la pizarra de tu sesión en vivo',
  apunte_resaltar: 'resaltó un texto en el apunte de tu sesión en vivo',
  sesion_cronometro: 'usó los cronómetros de tu sesión en vivo',
  sesion_pestana: 'cambió las pestañas de tu sesión en vivo',
  sesion_mostrar: 'cambió lo que presentás en tu sesión en vivo',
  sesion_quitar: 'quitó lo que había hecho en tu sesión en vivo',
  sesion_lab_escribir: 'escribió en el Laboratorio de tu sesión en vivo',
  // — pantalla —
  ir_a: 'te llevó a otra pantalla',
  abrir_pdf: 'abrió un archivo',
  resaltar_en_pdf: 'resaltó texto en tu PDF',
  quitar_resaltados: 'quitó resaltados que había hecho',
  organizacion_de_materia: 'miró cómo ordenaste una materia',
  organizar_materia: 'ordenó tu materia',
  opciones_de_apariencia: 'miró cómo se ve Super CVG',
  cambiar_apariencia: 'cambió cómo se ve Super CVG',
  // — lectura —
  mis_notificaciones: 'leyó tus notificaciones',
  foros_de_materia: 'leyó los foros de una materia',
  leer_discusion: 'leyó una discusión de un foro',
  classroom_de_materia: 'leyó tu Classroom',
  buscar_resumenes: 'buscó en El Santo Resumen',
  leer_resumen: 'leyó un resumen de El Santo Resumen',
  mi_horario: 'leyó tu horario',
  mi_carrera: 'leyó tu carrera',
  cuestionarios_de_materia: 'leyó tus cuestionarios',
  revision_de_cuestionario: 'leyó la revisión de un cuestionario',
  calculadoras: 'miró las calculadoras',
  usar_calculadora: 'usó una calculadora',
};
const cuantas = (n, una, varias) => (n === 1 ? una : `${n} ${varias}`);
// What a change says, from what «Deshacer» would take back.
function textoDeHecho({ fechas = [], tarjetas = [], apuntes = [], materias = [] }, borrador, nombre) {
  if (!fechas.length && !tarjetas.length && !apuntes.length && !materias.length && !borrador) return `Tu IA ${QUE_HIZO[nombre] ?? 'cambió algo en Super CVG'}.`;
  if (fechas.length) return `Tu IA agregó ${cuantas(fechas.length, 'una fecha', 'fechas')} a tu calendario.`;
  if (tarjetas.length) return `Tu IA sumó ${cuantas(tarjetas.length, 'una tarjeta', 'tarjetas')} a Repaso.`;
  if (materias.length) return 'Tu IA creó una materia tuya.';
  if (borrador) return 'Tu IA dejó un borrador de resumen en tu materia. No está publicado.';
  return `Tu IA sumó ${cuantas(apuntes.length, 'un apunte', 'apuntes')} a tus materias.`;
}
const CADA_CUANTO_LECTURA = 20_000;

export default function ConexionIA() {
  // The student is known once the campus answers (mio.js), after the tab opened.
  const alumno = useSyncExternalStore(escucharMio, usuarioActual, () => null);
  const conexion = useConexionIA(alumno);
  const secreto = conexion?.prendido ? conexion.secreto : null;
  const { avisar } = useUI();
  const navegar = useNavigate();
  // A file the AI opens goes in the site's own preview, over the screen the student is on.
  const abrirPrevia = useAbrirPrevia();
  useEffect(() => {
    ponerAbridor(abrirPrevia);
    return () => ponerAbridor(null);
  }, [abrirPrevia]);
  const [hecho, setHecho] = useState(null);
  const ultimaLectura = useRef(0);
  const reloj = useRef(null);

  useEffect(() => {
    if (!secreto) return undefined;
    let salir = null;
    let fuera = false;
    canalRealtime().then((abrirCanal) => {
      if (fuera) return;
      salir = atenderIA(secreto, {
        abrirCanal,
        herramientas: HERRAMIENTAS_DE_LA_PESTANA,
        alActividad: ({ nombre, ok, deshacer, ir }) => {
          if (!ok) return;
          if (ir) navegar(ir);
          // A proposal waits in the editor: said every time, the student has to look at it.
          if (nombre === 'lab_proponer' || ir) {
            avisar(`Tu IA ${QUE_HIZO[nombre]}.`);
            return;
          }
          if (deshacer) {
            clearTimeout(reloj.current);
            setHecho({ deshacer, texto: textoDeHecho(deshacer, nombre === 'borrador_resumen', nombre) });
            reloj.current = setTimeout(() => setHecho(null), 20_000);
            return;
          }
          if (Date.now() - ultimaLectura.current < CADA_CUANTO_LECTURA) return;
          ultimaLectura.current = Date.now();
          avisar(`Tu IA ${QUE_HIZO[nombre] ?? 'usó Super CVG'}.`);
        },
      });
    }, () => {});
    return () => {
      fuera = true;
      salir?.();
    };
  }, [secreto, avisar, navegar]);

  useEffect(() => () => clearTimeout(reloj.current), []);

  if (!hecho) return <div className="ia-hecho-lugar" role="status" aria-live="polite" />;
  const deshacer = () => {
    deshacerLoHecho(hecho.deshacer);
    setHecho(null);
    avisar('Deshecho.');
  };
  return (
    <div className="ia-hecho-lugar" role="status" aria-live="polite">
      <div className="ia-hecho">
        <p className="ia-hecho__texto">{hecho.texto}</p>
        <button type="button" className="boton boton--secundario ia-hecho__boton" onClick={deshacer}>Deshacer</button>
        <button type="button" className="ia-hecho__cerrar" aria-label="Cerrar aviso" onClick={() => setHecho(null)}>
          <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
    </div>
  );
}
