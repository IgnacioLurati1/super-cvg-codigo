import { describe, expect, it } from 'vitest';
import { sanearMio } from './mio';
import { armar, piezas } from './union';
import { VERSION_PRESENTACION } from './presentacionVista';

describe('presentación vista', () => {
  it('se guarda como un número de versión, y lo raro es «no la vio»', () => {
    expect(sanearMio({}).presentacion).toBe(0);
    expect(sanearMio({ presentacion: VERSION_PRESENTACION }).presentacion).toBe(VERSION_PRESENTACION);
    for (const raro of [-1, 0.5, '1', null, 1e9, true]) expect(sanearMio({ presentacion: raro }).presentacion).toBe(0);
  });

  it('viaja con Drive: ida y vuelta por las piezas', () => {
    const vista = sanearMio({ presentacion: VERSION_PRESENTACION });
    expect(piezas(vista).pr).toBe(VERSION_PRESENTACION);
    expect(armar(piezas(vista)).presentacion).toBe(VERSION_PRESENTACION);
    // Sin verla no hay pieza: volver a verla desde Configuración es un borrado que los otros dispositivos aprenden.
    expect(piezas(sanearMio({})).pr).toBeUndefined();
    expect(armar(piezas(sanearMio({}))).presentacion).toBe(0);
  });
});
