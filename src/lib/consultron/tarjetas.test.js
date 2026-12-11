import { describe, expect, it } from 'vitest';
import { ESQUEMA_TARJETAS, HUECO, LETRAS, MAX_HUECO, cuantasPara, escalaDeRecorte, leerTarjetas, lotesDeTarjetas, pedidoDeTarjetas, rectanguloDe, tarjetaDeHueco } from './tarjetas';

const SUBREDES = 'Una máscara de subred separa la parte de red de la parte de host de una dirección IP. Con una máscara /26 se forman cuatro subredes de 64 direcciones cada una, de las que 62 sirven para hosts. La primera dirección es la de la red y la última la de broadcast.';
const TCP = 'TCP es un protocolo orientado a la conexión: antes de mandar datos hace el saludo de tres vías. Garantiza la entrega en orden y sin pérdidas con números de secuencia y confirmaciones. UDP, en cambio, manda datagramas sueltos sin garantías.';
const CODIGO = 'Para recorrer una lista en Python se usa un for. El siguiente ejemplo suma los elementos: total = 0 for x in lista: total = total + x print(total) Al final total tiene la suma de todos los elementos de la lista.';

const lote = [
  { n: 1, doc: '12-34', nombre: 'Direccionamiento', pagina: 3, texto: SUBREDES },
  { n: 2, doc: '12-34', nombre: 'Direccionamiento', pagina: 4, texto: TCP },
  { n: 3, doc: 'a1b2c3d4e5', nombre: 'Python', pagina: 1, texto: CODIGO },
];

const respuesta = (tarjetas) => JSON.stringify({ tarjetas });

describe('lotes para armar tarjetas', () => {
  it('numera los trozos desde 1 con su documento, su nombre y su página', () => {
    const lotes = lotesDeTarjetas([{ doc: '12-34', nombre: 'Redes', paginas: [SUBREDES, TCP] }]);
    expect(lotes).toHaveLength(1);
    expect(lotes[0].map((t) => [t.n, t.doc, t.nombre, t.pagina])).toEqual([[1, '12-34', 'Redes', 1], [2, '12-34', 'Redes', 2]]);
  });

  it('deja afuera un índice y lo muy corto', () => {
    const indice = 'Introducción ........ 1 Capítulo 1 ......... 3 Capítulo 2 .......... 9 Capítulo 3 ............ 15 Anexo ......... 30 Bibliografía ............ 40 Índice ......... 41';
    const lotes = lotesDeTarjetas([{ doc: '1-1', nombre: 'X', paginas: [indice, 'Hoja 2', SUBREDES] }]);
    expect(lotes.flat().map((t) => t.pagina)).toEqual([3]);
  });

  it('con apuntes largos reparte en dos pedidos y toma de todas partes, no solo del principio', () => {
    const paginas = Array.from({ length: 80 }, (_, i) => `Página ${i + 1}. ${SUBREDES} ${TCP}`);
    const lotes = lotesDeTarjetas([{ doc: '1-1', nombre: 'Largo', paginas }], { letras: LETRAS.nube, pedidos: 2 });
    expect(lotes).toHaveLength(2);
    for (const l of lotes) expect(l.reduce((n, t) => n + t.texto.length, 0)).toBeLessThanOrEqual(LETRAS.nube);
    const paginasUsadas = lotes.flat().map((t) => t.pagina);
    expect(Math.max(...paginasUsadas)).toBeGreaterThan(60);
    expect(Math.min(...paginasUsadas)).toBe(1);
    expect(lotes.flat().map((t) => t.n)).toEqual(lotes.flat().map((_, i) => i + 1));
  });

  it('para la compu, lotes más chicos', () => {
    const paginas = Array.from({ length: 30 }, () => `${SUBREDES} ${TCP}`);
    const lotes = lotesDeTarjetas([{ doc: '1-1', nombre: 'X', paginas }], { letras: LETRAS.compu, pedidos: 2 });
    for (const l of lotes) expect(l.reduce((n, t) => n + t.texto.length, 0)).toBeLessThanOrEqual(LETRAS.compu);
  });

  it('sin texto, nada', () => {
    expect(lotesDeTarjetas([{ doc: '1-1', nombre: 'Escaneado', paginas: ['', '', ''] }])).toEqual([]);
  });

  it('pide de 3 a 10 tarjetas según cuánto texto hay', () => {
    expect(cuantasPara([{ texto: 'x'.repeat(300) }])).toBe(3);
    expect(cuantasPara([{ texto: 'x'.repeat(2100) }])).toBe(6);
    expect(cuantasPara([{ texto: 'x'.repeat(9000) }])).toBe(10);
  });

  it('el pedido lleva cada trozo con su número y cuántas tarjetas', () => {
    const [sistema, usuario] = pedidoDeTarjetas(lote, 5);
    expect(sistema.role).toBe('system');
    expect(sistema.content).toContain('hasta 5 tarjetas');
    expect(sistema.content).toContain('python');
    expect(usuario.content).toContain(`[1] ${SUBREDES}`);
    expect(usuario.content).toContain(`[3] ${CODIGO}`);
    expect(ESQUEMA_TARJETAS.properties.tarjetas.items.required).toEqual(['pregunta', 'respuesta', 'fragmento']);
  });
});

describe('leer las tarjetas que armó el modelo', () => {
  it('cada tarjeta con la página de su trozo', () => {
    const t = leerTarjetas(respuesta([
      { pregunta: '¿Qué separa una máscara de subred?', respuesta: 'La parte de red de la parte de host de una dirección IP.', fragmento: 1 },
      { pregunta: 'qué garantiza TCP', respuesta: 'la entrega en orden y sin pérdidas, con números de secuencia y confirmaciones.', fragmento: 2 },
    ]), lote);
    expect(t).toEqual([
      { frente: '¿Qué separa una máscara de subred?', dorso: 'La parte de red de la parte de host de una dirección IP.', fuente: { doc: '12-34', pagina: 3 }, nombre: 'Direccionamiento' },
      { frente: 'Qué garantiza TCP', dorso: 'La entrega en orden y sin pérdidas, con números de secuencia y confirmaciones.', fuente: { doc: '12-34', pagina: 4 }, nombre: 'Direccionamiento' },
    ]);
  });

  it('una respuesta que no está en los apuntes se va', () => {
    const t = leerTarjetas(respuesta([{ pregunta: '¿Quién inventó TCP?', respuesta: 'Vint Cerf y Bob Kahn en 1974.', fragmento: 2 }]), lote);
    expect(t).toEqual([]);
  });

  it('si nombra mal el trozo, toma la página del que la dice', () => {
    const [t] = leerTarjetas(respuesta([{ pregunta: '¿Cuántas subredes forma una máscara /26?', respuesta: 'Cuatro subredes de 64 direcciones cada una.', fragmento: 2 }]), lote);
    expect(t.fuente).toEqual({ doc: '12-34', pagina: 3 });
  });

  it('no repite preguntas, tampoco las del otro pedido', () => {
    const t = leerTarjetas(respuesta([
      { pregunta: '¿Qué hace TCP antes de mandar datos?', respuesta: 'El saludo de tres vías.', fragmento: 2 },
      { pregunta: '¿Qué hace TCP antes de mandar datos?', respuesta: 'Hace el saludo de tres vías.', fragmento: 2 },
      { pregunta: '¿Cómo manda UDP?', respuesta: 'Datagramas sueltos sin garantías.', fragmento: 2 },
    ]), lote, { vistas: ['¿Cómo manda UDP?'] });
    expect(t.map((x) => x.frente)).toEqual(['¿Qué hace TCP antes de mandar datos?']);
  });

  it('la que nombra el fragmento se arregla, y si no se puede se va', () => {
    const t = leerTarjetas(respuesta([
      { pregunta: 'Según el fragmento, ¿qué hace TCP antes de mandar datos?', respuesta: 'El saludo de tres vías.', fragmento: 2 },
      { pregunta: '¿Qué dice el fragmento 1?', respuesta: 'Que una máscara separa la parte de red de la de host.', fragmento: 1 },
    ]), lote);
    expect(t.map((x) => x.frente)).toEqual(['¿Qué hace TCP antes de mandar datos?']);
  });

  it('una fórmula sola de respuesta vale si la pregunta sale del trozo', () => {
    const conFormula = [{ n: 1, doc: '1-1', nombre: 'Física', pagina: 2, texto: 'La velocidad media es la distancia recorrida dividida por el tiempo que tardó en recorrerla. Se mide en metros por segundo.' }];
    const t = leerTarjetas(respuesta([{ pregunta: '¿Cómo se calcula la velocidad media con la distancia y el tiempo?', respuesta: '$v = d / t$', fragmento: 1 }]), conFormula);
    expect(t).toHaveLength(1);
    expect(t[0].dorso).toBe('$v = d / t$');
  });

  it('el código va atrás con su lenguaje, solo si está en el trozo', () => {
    const t = leerTarjetas(respuesta([
      { pregunta: '¿Cómo se suman los elementos de una lista en Python?', respuesta: 'Con un for que suma cada elemento a total.', fragmento: 3, codigo: 'total = 0\nfor x in lista:\n    total = total + x\nprint(total)', lenguaje: 'python' },
      { pregunta: '¿Cómo se recorre una lista en Python?', respuesta: 'Se usa un for.', fragmento: 3, codigo: 'import numpy as np\nnp.sum(arreglo)', lenguaje: 'python' },
      { pregunta: '¿Para qué se usa un for en una lista?', respuesta: 'Para recorrer una lista.', fragmento: 3, codigo: 'total = 0\nfor x in lista:\n    total = total + x', lenguaje: 'cobol' },
    ]), lote);
    expect(t[0].codigo).toEqual({ texto: 'total = 0\nfor x in lista:\n    total = total + x\nprint(total)', lenguaje: 'python', en: 'dorso' });
    expect(t[1].codigo).toBeUndefined();
    expect(t[2].codigo).toBeUndefined();
  });

  it('una respuesta cortada a la mitad deja las tarjetas enteras', () => {
    const cortada = '{"tarjetas":[{"pregunta":"¿Qué separa una máscara de subred?","respuesta":"La parte de red de la parte de host de una dirección IP.","fragmento":1},{"pregunta":"¿Qué garantiza TCP?","respuesta":"La entrega en ord';
    expect(leerTarjetas(cortada, lote).map((t) => t.frente)).toEqual(['¿Qué separa una máscara de subred?']);
  });

  it('en un bloque de código o con llaves dentro de un texto, igual', () => {
    const conLlaves = '```json\n{"tarjetas":[{"pregunta":"¿Qué hace TCP antes de mandar datos? {}","respuesta":"El saludo de tres vías.","fragmento":2}]}\n```';
    expect(leerTarjetas(conLlaves, lote)).toHaveLength(1);
  });

  it('cualquier otra cosa, ninguna', () => {
    expect(leerTarjetas(null, lote)).toEqual([]);
    expect(leerTarjetas('No puedo.', lote)).toEqual([]);
    expect(leerTarjetas('{"tarjetas":"no"}', lote)).toEqual([]);
    expect(leerTarjetas(respuesta([{ pregunta: 3, respuesta: [], fragmento: 'x' }, null]), lote)).toEqual([]);
  });

  it('hasta el tope', () => {
    const muchas = Array.from({ length: 30 }, (_, i) => ({ pregunta: `¿Qué hace TCP antes de mandar datos, caso ${i} de ${i * 7}?`, respuesta: 'El saludo de tres vías.', fragmento: 2 }));
    expect(leerTarjetas(respuesta(muchas), lote, { tope: 4 })).toHaveLength(4);
  });
});

describe('tarjeta con hueco del lector', () => {
  const pagina = 'Capítulo 2\nProtocolos. TCP es un protocolo orientado a la conexión: antes de mandar datos hace el saludo de\ntres vías. UDP manda datagramas sueltos.';
  const marcar = (palabras) => [pagina.indexOf(palabras), pagina.indexOf(palabras) + palabras.length];

  it('la oración con lo marcado escondido, y atrás lo marcado', () => {
    expect(tarjetaDeHueco(pagina, ...marcar('saludo de\ntres vías'))).toEqual({
      frente: `TCP es un protocolo orientado a la conexión: antes de mandar datos hace el ${HUECO}.`,
      dorso: 'saludo de tres vías',
    });
  });

  it('lo marcado puede cerrar la oración', () => {
    expect(tarjetaDeHueco(pagina, ...marcar('tres vías.'))).toEqual({ frente: `TCP es un protocolo orientado a la conexión: antes de mandar datos hace el saludo de ${HUECO}`, dorso: 'tres vías.' });
  });

  it('al principio de la oración, en mayúscula la que sigue', () => {
    expect(tarjetaDeHueco(pagina, ...marcar('UDP'))).toEqual({ frente: `${HUECO} manda datagramas sueltos.`, dorso: 'UDP' });
  });

  it('un título arriba no entra en la oración', () => {
    const conTitulo = 'Procesos\nUn proceso es un programa en ejecución. Tiene su propio espacio de memoria.';
    const desde = conTitulo.indexOf('programa');
    expect(tarjetaDeHueco(conTitulo, desde, desde + 'programa en ejecución'.length)).toEqual({ frente: `Un proceso es un ${HUECO}.`, dorso: 'programa en ejecución' });
    // Una línea que sigue en la próxima, sí.
    const seguida = 'El protocolo que se usa en la web\nHTTP manda pedidos y respuestas.';
    const d = seguida.indexOf('pedidos');
    expect(tarjetaDeHueco(seguida, d, d + 7).frente).toBe(`El protocolo que se usa en la web HTTP manda ${HUECO} y respuestas.`);
  });

  it('una oración sin punto en mucho texto se corta en palabras enteras', () => {
    const larga = `${'palabra '.repeat(80)}clave ${'otra '.repeat(80)}`;
    const desde = larga.indexOf('clave');
    const t = tarjetaDeHueco(larga, desde, desde + 5);
    expect(t.frente.startsWith('…')).toBe(true);
    expect(t.frente.endsWith('…')).toBe(true);
    expect(t.frente).toContain(`palabra ${HUECO} otra`);
    expect(t.dorso).toBe('clave');
  });

  it('sin marca, demasiado larga o la oración entera, nada', () => {
    expect(tarjetaDeHueco(pagina, null, null)).toBeNull();
    expect(tarjetaDeHueco(pagina, 5, 5)).toBeNull();
    expect(tarjetaDeHueco('x'.repeat(400), 0, MAX_HUECO + 1)).toBeNull();
    expect(tarjetaDeHueco('Una oración sola.', 0, 16)).toBeNull();
    expect(tarjetaDeHueco('Una oración sola. Y otra más.', 0, 17)).toBeNull();
    expect(tarjetaDeHueco('Procesos\nUn proceso es un programa. Sigue.', 9, 35)).toBeNull();
    expect(tarjetaDeHueco(pagina, 0, 9999)).toBeNull();
  });
});

describe('recorte de una página', () => {
  it('el rectángulo entre dos esquinas, dentro de la página', () => {
    expect(rectanguloDe({ x: 0.5, y: 0.6 }, { x: 0.1, y: 0.2 })).toEqual({ x: 0.1, y: 0.2, ancho: 0.4, alto: 0.39999999999999997 });
    expect(rectanguloDe({ x: -0.2, y: 0.5 }, { x: 0.3, y: 1.4 })).toEqual({ x: 0, y: 0.5, ancho: 0.3, alto: 0.5 });
    expect(rectanguloDe({ x: 0.3, y: 0.3 }, { x: 0.305, y: 0.6 })).toBeNull();
  });

  it('la escala del dibujo: nítida, sin pasarse de píxeles', () => {
    const a4 = { ancho: 595, alto: 842 };
    expect(escalaDeRecorte(a4, { ancho: 1 })).toBeCloseTo(1600 / 595);
    expect(escalaDeRecorte(a4, { ancho: 0.1 })).toBe(4);
    expect(escalaDeRecorte({ ancho: 2000, alto: 3000 }, { ancho: 0.1 })).toBeCloseTo(Math.sqrt(16_000_000 / (2000 * 3000)));
    expect(escalaDeRecorte({ ancho: 5000, alto: 5000 }, { ancho: 1 })).toBeCloseTo(0.8);
  });
});
