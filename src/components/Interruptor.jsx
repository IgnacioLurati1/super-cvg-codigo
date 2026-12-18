import '../pages/configuracion.css';

/** A setting that goes on and off: its name, what it does, and the switch. Configuración and the presentation. */
export default function Interruptor({ id, nombre, ayuda, prendido, alCambiar, marca }) {
  return (
    <div className="ajuste-si">
      <span className="ajuste-si__texto">
        <span className="ajuste-si__linea">
          <label htmlFor={id} className="ajuste-si__nombre">{nombre}</label>
          {marca && <span className="ajuste-si__marca">{marca}</span>}
        </span>
        <span id={`${id}-ayuda`} className="ajuste-si__ayuda">{ayuda}</span>
      </span>
      <input id={id} className="interruptor" type="checkbox" role="switch" checked={prendido} aria-describedby={`${id}-ayuda`} onChange={(e) => alCambiar(e.target.checked)} />
    </div>
  );
}
