import { describe, expect, it } from 'vitest';
import { claveDeTarjeta, docDeAbierto, docsDePiezas, pideTarjetas } from './tarjetasEnCharla';

describe('pedir tarjetas en la charla', () => {
  it('reconoce el pedido con su tema, tal como lo escribió', () => {
    expect(pideTarjetas('Haceme tarjetas de Bases de Datos')).toEqual({ tema: 'Bases de Datos', esto: false });
    expect(pideTarjetas('¿Me podés armar unas tarjetas de repaso sobre normalización?')).toEqual({ tema: 'normalización', esto: false });
    expect(pideTarjetas('quiero flashcards de Física II')).toEqual({ tema: 'Física II', esto: false });
    expect(pideTarjetas('armame 10 tarjetas de la unidad 2 de Redes')).toEqual({ tema: 'unidad 2 de Redes', esto: false });
    expect(pideTarjetas('Haceme tarjetas')).toEqual({ tema: '', esto: false });
    expect(pideTarjetas('tarjetas de repaso de Álgebra')).toEqual({ tema: 'Álgebra', esto: false });
  });

  it('«de esto» es lo que está abierto al lado', () => {
    expect(pideTarjetas('haceme tarjetas de esto')).toEqual({ tema: '', esto: true });
    expect(pideTarjetas('Armame tarjetas de este resumen por favor')).toEqual({ tema: '', esto: true });
    expect(pideTarjetas('pasame esto a tarjetas')).toEqual({ tema: '', esto: true });
    expect(pideTarjetas('pasá la unidad 3 a tarjetas')).toEqual({ tema: 'la unidad 3', esto: false });
  });

  it('una pregunta sobre tarjetas no es un pedido', () => {
    expect(pideTarjetas('¿Qué es una tarjeta de red?')).toBeNull();
    expect(pideTarjetas('tarjetas de red')).toBeNull();
    expect(pideTarjetas('¿Cómo funcionan las tarjetas de Repaso?')).toBeNull();
    expect(pideTarjetas('Tomame preguntas de Redes')).toBeNull();
  });
});

describe('de dónde salen las tarjetas de la charla', () => {
  const id = '0b6f2a8e-1c11-4d0a-9a51-2f6a8b1c0d03';

  it('la clave de un resumen o un archivo, para «Ver en el apunte»; otra, ninguna', () => {
    expect(claveDeTarjeta(`resumen:${id}`)).toBe('r0b6f2a8e1c114d0a9a512f6a8b1c0d03');
    expect(claveDeTarjeta('123-45.1')).toBe('123-45.1');
    expect(claveDeTarjeta('oficial:redes/u1#tcp')).toBeNull();
  });

  it('el archivo abierto, entero; un resumen en HTML, sin páginas', () => {
    const html = { doc: `resumen:${id}`, fuente: { tipo: 'resumen', nombre: 'Resumen', resumen: { formato: 'html' } }, paginas: ['uno', 'dos'] };
    expect(docDeAbierto(html)).toEqual({ doc: 'r0b6f2a8e1c114d0a9a512f6a8b1c0d03', nombre: 'Resumen', paginas: ['uno', 'dos'], sinPagina: true });
    const pdf = { doc: '123-45.1', fuente: { tipo: 'pdf', nombre: 'Apunte' }, paginas: ['uno'] };
    expect(docDeAbierto(pdf)).toEqual({ doc: '123-45.1', nombre: 'Apunte', paginas: ['uno'] });
    expect(docDeAbierto(null)).toBeNull();
  });

  it('los pedazos de un tema, cada uno en su página', () => {
    const docs = docsDePiezas([
      { trozo: { doc: '123-45.1', pagina: 3, texto: 'La tercera.', fuente: { tipo: 'pdf', nombre: 'Apunte' } } },
      { trozo: { doc: '123-45.1', pagina: 1, texto: 'La primera.', fuente: { tipo: 'pdf', nombre: 'Apunte' } } },
      { trozo: { doc: `resumen:${id}`, pagina: 1, texto: 'Del resumen.', fuente: { tipo: 'resumen', nombre: 'Resumen', resumen: { formato: 'html' } } } },
    ]);
    expect(docs).toEqual([
      { doc: '123-45.1', nombre: 'Apunte', paginas: ['La primera.', '', 'La tercera.'] },
      { doc: 'r0b6f2a8e1c114d0a9a512f6a8b1c0d03', nombre: 'Resumen', paginas: ['Del resumen.'], sinPagina: true },
    ]);
  });
});
