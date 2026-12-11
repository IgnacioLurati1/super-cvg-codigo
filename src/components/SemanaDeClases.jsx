import { Fragment } from 'react';
import { useColorDeMateria } from '../lib/colores';
import { DIAS_DE_CLASE, horaEnTexto } from '../lib/facultad';
import { carrilesDelDia } from '../pages/horarioCarriles';
import '../pages/horario.css';

// The week of classes of Tu horario, also in «Organizar comisiones» to see an option before using it.

/** «8:00 a 9:30». */
export const deA = (c) => `${horaEnTexto(c.desde)} a ${horaEnTexto(c.hasta)}`;
// Under this, in minutes, a class shows its hour and name in one line in the week of a computer.
const CORTA = 35;

/** A week as columns of days on a computer, and as one list of days on a phone. Classes that overlap go side by side.
 * `detalle`, the detail of the chosen class: given only where the week is a list, it goes right under that class. */
export default function SemanaDeClases({ clases, hoy = false, ahora = null, elegida = null, onElegir, detalle = null, Nivel = 'h2', idDe = 'horario-dia' }) {
  const colorDe = useColorDeMateria();
  const dias = [1, 2, 3, 4, 5, ...(clases.some((c) => c.dia === 6) ? [6] : [])];
  const inicio = Math.floor(Math.min(...clases.map((c) => c.desde)) / 60) * 60;
  const fin = Math.ceil(Math.max(...clases.map((c) => c.hasta)) / 60) * 60;
  const paso = (minutos) => Math.round((minutos - inicio) / 5) + 1;
  const horas = [];
  for (let h = inicio; h < fin; h += 60) horas.push(h);
  const minuto = ahora ? ahora.getHours() * 60 + ahora.getMinutes() : -1;
  const diaDeHoy = ahora?.getDay() ?? -1;
  return (
    <div className="horario__semana" style={{ '--filas': (fin - inicio) / 5, '--dias': dias.length }}>
      <ol className="horario__horas" aria-hidden="true">
        {horas.map((h) => <li key={h} style={{ '--desde': paso(h) }}>{horaEnTexto(h)}</li>)}
      </ol>
      {dias.map((dia) => {
        const delDia = clases.filter((c) => c.dia === dia);
        const lugares = carrilesDelDia(delDia, inicio, fin);
        const esHoy = hoy && dia === diaDeHoy;
        const idTitulo = `${idDe}-${dia}`;
        return (
          <section key={dia} className="horario__dia" data-hoy={esHoy ? '' : undefined} data-vacio={delDia.length ? undefined : ''} aria-labelledby={idTitulo}>
            <Nivel id={idTitulo} className="horario__nombre-dia">
              {DIAS_DE_CLASE[dia - 1]}
              {esHoy && <span className="horario__hoy">hoy</span>}
            </Nivel>
            {delDia.length ? (
              <ol className="horario__clases">
                {delDia.map((c) => {
                  const lugar = lugares.get(c.id);
                  const estilo = {
                    '--desde': paso(c.desde),
                    '--hasta': paso(c.hasta),
                    '--pasos': (c.hasta - c.desde) / 5,
                    '--carril': lugar.carril,
                    '--carriles': lugar.carriles,
                    '--antes': lugar.antes / 5,
                    '--despues': lugar.despues / 5,
                  };
                  return (
                    <Fragment key={c.id}>
                      <li className="horario__bloque" data-materia={c.color ?? colorDe(c.cursoId ?? c.extra)} data-amano={c.cambiada ? '' : undefined} data-corta={c.hasta - c.desde < CORTA ? '' : undefined} style={estilo}>
                        <button
                          type="button"
                          id={`clase-${c.id}`}
                          className="horario__clase"
                          aria-expanded={elegida === c.id}
                          aria-controls={elegida === c.id ? 'horario-detalle' : undefined}
                          onClick={() => onElegir(elegida === c.id ? null : c.id)}
                        >
                          <span className="horario__texto">
                            <span className="horario__hora">{deA(c)}</span>
                            <span className="horario__materia">{c.materia}</span>
                            {c.aula && <span className="horario__aula">{c.aula}</span>}
                            {c.cambiada && <span className="solo-lectores">, cambiada a mano</span>}
                          </span>
                        </button>
                      </li>
                      {detalle && elegida === c.id && <li className="horario__en-dia">{detalle}</li>}
                    </Fragment>
                  );
                })}
                {esHoy && minuto >= inicio && minuto < fin && <li className="horario__ahora" style={{ '--desde': paso(minuto) }} aria-hidden="true" />}
              </ol>
            ) : (
              <div className="horario__clases">
                <p className="horario__libre">Sin clases</p>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
