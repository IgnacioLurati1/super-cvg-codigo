import { useRef, useState, useSyncExternalStore } from 'react';
import { apagarIA, cambiarDireccionIA, direccionDe, prenderIA, useConexionIA } from '../lib/ia/conexion';
import { escucharMio, usuarioActual } from '../lib/mio';
import Campo from './Campo';
import Interruptor from './Interruptor';
import { useUI } from './ui';
import '../pages/configuracion.css';

// «Usar Super CVG desde una IA» (lib/ia/), in Configuración and the presentation: the switch, the student's address to paste in their AI, and a new address
// when the old one should stop working.
export default function UsarConIA() {
  const alumno = useSyncExternalStore(escucharMio, usuarioActual, () => null);
  const conexion = useConexionIA(alumno);
  const { avisar, confirmar } = useUI();
  const [sinPortapapeles, setSinPortapapeles] = useState(false);
  const campo = useRef(null);
  const prendido = conexion?.prendido === true;
  const direccion = conexion ? direccionDe(conexion.secreto) : '';
  const cambiar = (si) => {
    if (!(si ? prenderIA(alumno) : apagarIA(alumno))) avisar('No se pudo guardar. Fijate si el navegador deja guardar datos.', 'error');
  };
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(direccion);
      setSinPortapapeles(false);
      avisar('Dirección copiada. Pegala en tu IA.');
    } catch {
      setSinPortapapeles(true);
      campo.current?.select();
    }
  };
  const otra = async () => {
    const seguro = await confirmar({ titulo: '¿Cambiar la dirección?', texto: 'La que pegaste en tu IA deja de andar. Vas a tener que pegar la nueva.', boton: 'Cambiar la dirección' });
    if (!seguro) return;
    if (cambiarDireccionIA(alumno)) avisar('Dirección nueva. Pegala en tu IA.');
    else avisar('No se pudo guardar. Fijate si el navegador deja guardar datos.', 'error');
  };
  return (
    <>
      <Interruptor
        id="usar-con-ia"
        nombre="Dejar que una IA use Super CVG"
        ayuda="Lee tus materias, entregas, clases y fechas. Suma fechas, tarjetas y apuntes a lo tuyo. Lo podés deshacer. No entrega, no manda mensajes ni publica en el campus."
        prendido={prendido}
        alCambiar={cambiar}
      />
      {prendido && (
        <>
          <Campo etiqueta="Tu dirección" ayuda={sinPortapapeles ? 'No pudimos copiarla sola. Copiala de acá.' : 'Es solo tuya. No la compartas.'}>
            <input ref={campo} className="campo__control" type="text" readOnly value={direccion} onFocus={(e) => e.target.select()} />
          </Campo>
          <div className="ajustes__botones">
            <button type="button" className="boton" onClick={copiar}>Copiar dirección</button>
            <button type="button" className="boton boton--secundario" onClick={otra}>Cambiar la dirección</button>
          </div>
          <ul className="ajustes__pasos">
            <li><strong>Claude:</strong> en Personalizar, Conectores, tocá «+» y elegí el conector personalizado. Pegá esta dirección, sin inicio de sesión.</li>
            <li><strong>ChatGPT:</strong> en Configuración, prendé el modo desarrollador y creá un conector con esta dirección. Según tu plan, quizás solo pueda leer.</li>
            <li><strong>Claude Code:</strong> <code>claude mcp add --transport http super-cvg</code> y la dirección.</li>
          </ul>
        </>
      )}
    </>
  );
}

