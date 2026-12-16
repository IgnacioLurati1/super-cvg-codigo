// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { aspectoActual, muestrasDeApariencia } from './aspecto.js';

// A stylesheet as the browser gives it: rules with their selector and their custom properties.
const regla = (selectorText, props) => ({ selectorText, style: { getPropertyValue: (n) => props[n] ?? '' } });
const hoja = (...cssRules) => ({ cssRules });

const BASE = { '--fondo': '#eef2f6', '--superficie': '#ffffff', '--texto': '#17324d', '--accion': '#17324d' };
const OSCURO = { '--fondo': '#0f1923', '--superficie': '#18242f', '--texto': '#e6edf3', '--accion': '#3578bd' };

afterEach(() => {
  document.documentElement.removeAttribute('style');
  document.documentElement.removeAttribute('data-tema');
  document.documentElement.removeAttribute('data-estilo');
});

describe('aspecto de la pestaña para las pantallas de la IA', () => {
  it('lee los colores de la página, su estilo y si es oscura; solo colores válidos', () => {
    const r = document.documentElement;
    r.style.setProperty('--fondo', '#0b1510');
    r.style.setProperty('--texto', '#e8f3ec');
    r.style.setProperty('--accion', 'url(javascript:alert(1))');
    r.setAttribute('data-tema', 'oscuro');
    r.setAttribute('data-estilo', 'hoja');
    const a = aspectoActual();
    expect(a).toMatchObject({ estilo: 'hoja', oscuro: true, colores: { fondo: '#0b1510', texto: '#e8f3ec' } });
    expect(a.colores.accion).toBeUndefined();
  });

  it('sin colores en la página, no manda nada', () => {
    expect(aspectoActual()).toBeNull();
  });

  it('arma la muestra de cada tema con sus reglas, sin importar el orden de los atributos', () => {
    const hojas = [hoja(
      regla(':root', BASE),
      regla(":root[data-tema='oscuro']", OSCURO),
      regla(":root[data-tema='oscuro'][data-paleta='bosque']", { '--fondo': '#0b1510', '--accion': '#17805a' }),
      regla(":root[data-paleta='lavanda'][data-tema='claro']", { '--accion': '#5b3fb0' }),
      regla(":root[data-estilo='batman']", { '--fondo': '#0c0d10', '--accion': '#f5c518' }),
      regla('.otra', { '--fondo': '#ff0000' }),
    )];
    const m = muestrasDeApariencia(['sistema', 'claro', 'bosque', 'lavanda'], ['original', 'batman'], hojas);
    expect(m.tema.sistema).toBeUndefined();
    expect(m.tema.claro).toMatchObject({ fondo: '#eef2f6', accion: '#17324d' });
    expect(m.tema.bosque).toMatchObject({ fondo: '#0b1510', superficie: '#18242f', texto: '#e6edf3', accion: '#17805a' });
    expect(m.tema.lavanda).toMatchObject({ fondo: '#eef2f6', accion: '#5b3fb0' });
    expect(m.estilo.batman).toMatchObject({ fondo: '#0c0d10', accion: '#f5c518', texto: '#e6edf3' });
  });

  it('sin CSS que leer, sin muestras', () => {
    expect(muestrasDeApariencia(['claro'], ['original'], [])).toEqual({ tema: {}, estilo: {} });
  });
});
