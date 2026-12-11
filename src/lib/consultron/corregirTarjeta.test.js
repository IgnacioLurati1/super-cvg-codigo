import { describe, expect, it } from 'vitest';
import { ideasDeTarjeta, leerCorreccionDeTarjeta, pedidoDeTarjeta, porQueNoCorrigio, respuestaSugerida, resumenDeCorreccion, sePuedeCorregir } from './corregirTarjeta';

const tarjeta = (cambios = {}) => ({ id: 'rabc123', frente: '¿Qué garantiza TCP que UDP no?', dorso: '- Entrega en orden\n- Reenvía lo que se pierde\n- Control de flujo', ...cambios });

describe('las ideas de una tarjeta', () => {
  it('una por renglón, sin viñetas ni renglones vacíos', () => {
    expect(ideasDeTarjeta(tarjeta())).toEqual(['Entrega en orden', 'Reenvía lo que se pierde', 'Control de flujo']);
    expect(ideasDeTarjeta(tarjeta({ dorso: '1. Uno\n\n2) Dos\n   \n• Tres' }))).toEqual(['Uno', 'Dos', 'Tres']);
  });

  it('un solo renglón de varias oraciones es una idea por oración; con una fórmula queda entero', () => {
    expect(ideasDeTarjeta(tarjeta({ dorso: 'Es orientado a conexión. Garantiza el orden. ¿Y UDP? No.' }))).toEqual(['Es orientado a conexión.', 'Garantiza el orden.', '¿Y UDP?', 'No.']);
    expect(ideasDeTarjeta(tarjeta({ dorso: 'La energía es $E = m c^2$. Vale en reposo.' }))).toEqual(['La energía es $E = m c^2$. Vale en reposo.']);
  });

  it('muchos renglones se juntan de a varios, en orden, hasta 8 ideas', () => {
    const dorso = Array.from({ length: 20 }, (_, i) => `Idea ${i + 1}`).join('\n');
    const ideas = ideasDeTarjeta(tarjeta({ dorso }));
    expect(ideas.length).toBeLessThanOrEqual(8);
    expect(ideas[0]).toBe('Idea 1 Idea 2 Idea 3');
    expect(ideas.join(' ')).toBe(Array.from({ length: 20 }, (_, i) => `Idea ${i + 1}`).join(' '));
  });

  it('sin respuesta escrita no hay con qué comparar', () => {
    expect(sePuedeCorregir(tarjeta({ dorso: '' }))).toBe(false);
    expect(sePuedeCorregir(tarjeta({ dorso: ' - \n ' }))).toBe(false);
    expect(pedidoDeTarjeta(tarjeta({ dorso: '' }), 'algo')).toBeNull();
    expect(sePuedeCorregir(tarjeta())).toBe(true);
  });
});

describe('el pedido de corrección', () => {
  it('lleva la pregunta, la respuesta de la tarjeta, sus ideas y lo que escribió, con el formulario de una idea por campo', () => {
    const p = pedidoDeTarjeta(tarjeta(), '  Que llega todo y en orden  ');
    expect(p.practica).toEqual({ pregunta: '¿Qué garantiza TCP que UDP no?', ideas: ['Entrega en orden', 'Reenvía lo que se pierde', 'Control de flujo'], respuesta: 'Que llega todo y en orden' });
    expect(p.mensajes).toHaveLength(2);
    expect(p.mensajes[0].role).toBe('system');
    const u = p.mensajes[1].content;
    expect(u).toContain('Pregunta de la tarjeta: ¿Qué garantiza TCP que UDP no?');
    expect(u).toContain('idea2: Reenvía lo que se pierde');
    expect(u).toMatch(/Respuesta del alumno: Que llega todo y en orden$/);
    expect(u).not.toContain('apunte de donde sale');
    expect(Object.keys(p.esquema.properties)).toEqual(['idea1', 'idea2', 'idea3', 'error']);
  });

  it('el código de la tarjeta y la página ya leída del apunte van, recortados', () => {
    const t = tarjeta({ codigo: { texto: 'x'.repeat(5000), lenguaje: 'python', en: 'dorso' }, fuente: { doc: '12-34.5', pagina: 7 } });
    const u = pedidoDeTarjeta(t, 'algo', { pagina: `Texto de la página ${'y'.repeat(4000)}` }).mensajes[1].content;
    expect(u).toContain('Código de la respuesta (python):');
    expect(u).toContain('Texto del apunte de donde sale (página 7):');
    expect(u.length).toBeLessThan(4500);
  });
});

describe('leer la corrección', () => {
  const { practica } = pedidoDeTarjeta(tarjeta(), 'Llega en orden y reenvía lo perdido');

  it('cada idea con su nivel y el error, como en la práctica de Consultron', () => {
    const c = leerCorreccionDeTarjeta(JSON.stringify({ idea1: 'si', idea2: 'en-parte', idea3: 'no', error: 'UDP no reenvía nada.' }), practica);
    expect(c).toEqual({
      ideas: [{ idea: 'Entrega en orden', nivel: 'si' }, { idea: 'Reenvía lo que se pierde', nivel: 'en-parte' }, { idea: 'Control de flujo', nivel: 'no' }],
      error: 'UDP no reenvía nada.',
    });
  });

  it('«no sé» no se corrige: falta todo', () => {
    const nada = pedidoDeTarjeta(tarjeta(), 'no sé').practica;
    expect(leerCorreccionDeTarjeta(null, nada).ideas.map((i) => i.nivel)).toEqual(['no', 'no', 'no']);
  });

  it('lo que el modelo deja afuera lo deciden las palabras en común', () => {
    const c = leerCorreccionDeTarjeta('{"idea1": "tal vez"}', practica);
    expect(c.ideas[0].nivel).toBe('si');
    expect(c.ideas[2].nivel).toBe('no');
  });
});

describe('la respuesta que sugiere', () => {
  const con = (...niveles) => ({ ideas: niveles.map((nivel, i) => ({ idea: `Idea ${i}`, nivel })), error: '' });

  it('todo dicho, «Me acordé»; la mitad o más, «Me costó»; menos, «No me acordé»; nunca «Me salió sola»', () => {
    expect(respuestaSugerida(con('si', 'si'))).toBe('bien');
    expect(respuestaSugerida(con('si', 'en-parte'))).toBe('dificil');
    expect(respuestaSugerida(con('si', 'no'))).toBe('dificil');
    expect(respuestaSugerida(con('en-parte', 'no'))).toBe('otra');
    expect(respuestaSugerida(con('no'))).toBe('otra');
  });

  it('todo dicho pero con un error, «Me costó»', () => {
    expect(respuestaSugerida({ ...con('si'), error: 'Al revés.' })).toBe('dificil');
  });

  it('en la práctica, que tiene dos, lo que no está entero es «No me acordé»', () => {
    expect(respuestaSugerida(con('si', 'si'), { practica: true })).toBe('bien');
    expect(respuestaSugerida(con('si', 'en-parte'), { practica: true })).toBe('otra');
  });
});

describe('lo que dice', () => {
  const con = (...niveles) => ({ ideas: niveles.map((nivel, i) => ({ idea: `Idea ${i}`, nivel })), error: '' });

  it('un renglón corto arriba de las listas', () => {
    expect(resumenDeCorreccion(con('si', 'si'))).toBe('Dijiste todo lo de la tarjeta.');
    expect(resumenDeCorreccion(con('si', 'en-parte', 'no'))).toBe('Dijiste 1 de 3 ideas.');
    expect(resumenDeCorreccion(con('en-parte'))).toBe('Dijiste una parte.');
    expect(resumenDeCorreccion(con('no', 'no'))).toBe('Te faltó lo que dice la tarjeta.');
  });

  it('por qué no pudo corregir, en una línea', () => {
    expect(porQueNoCorrigio({ nube: true, porQueNube: 'Por hoy no te quedan preguntas con Gemini.', fase: 'no-puede' })).toBe('Por hoy no te quedan preguntas con Gemini.');
    expect(porQueNoCorrigio({ fase: 'no-puede' })).toMatch(/Usar Gemini/);
    expect(porQueNoCorrigio({ fase: 'sin-bajar' })).toMatch(/bajá Consultron/);
    expect(porQueNoCorrigio({ fase: 'falla', error: 'Consultron no pudo arrancar. Probá de nuevo.' })).toBe('Consultron no pudo arrancar. Probá de nuevo.');
    expect(porQueNoCorrigio({ nube: true, porQueNube: 'Gemini no responde.', fase: 'listo' })).toMatch(/no pudo corregirla/);
  });
});
