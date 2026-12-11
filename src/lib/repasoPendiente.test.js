import { describe, expect, it } from 'vitest';
import { alPrepararTarjeta, olvidarTarjetaPreparada, prepararTarjeta, tomarTarjetaPreparada } from './repasoPendiente';

describe('a card started on another screen', () => {
  it('is taken once, the same for a moment (React mounting twice), then nothing', () => {
    prepararTarjeta({ frente: 'La capa de [...] garantiza la entrega', dorso: 'transporte', fuente: { doc: '1-2', pagina: 3 } });
    const t = tomarTarjetaPreparada(1000);
    expect(t).toMatchObject({ frente: 'La capa de [...] garantiza la entrega', dorso: 'transporte', materia: null });
    expect(tomarTarjetaPreparada(1500)).toBe(t);
    expect(tomarTarjetaPreparada(2500)).toBeNull();
  });

  it('Salir forgets it', () => {
    prepararTarjeta({ frente: 'x' });
    olvidarTarjetaPreparada();
    expect(tomarTarjetaPreparada()).toBeNull();
  });

  it('Repaso, ya abierto, se entera de la nueva', () => {
    const vistas = [];
    const dejar = alPrepararTarjeta(() => vistas.push(tomarTarjetaPreparada(10_000)));
    prepararTarjeta({ frente: 'y' });
    dejar();
    prepararTarjeta({ frente: 'z' });
    expect(vistas.map((t) => t.frente)).toEqual(['y']);
    olvidarTarjetaPreparada();
  });
});
