import { describe, expect, it } from 'vitest';
import { degrees, PDFDocument } from '@cantoo/pdf-lib';
import { sanearListaTinta } from './tinta';
import { matrizDePagina, motivoSinTinta, nombreConTinta, pdfConTinta, tamanoVisto } from './tintaEnPdf';

async function pdfDePrueba(giros, { caja } = {}) {
  const d = await PDFDocument.create();
  for (const giro of giros) {
    const p = d.addPage([600, 800]);
    if (caja) p.setCropBox(...caja);
    p.setRotation(degrees(giro));
  }
  return d.save();
}

async function leerConPdfjs(bytes) {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjs.getDocument({ data: new Uint8Array(bytes), isEvalSupported: false, verbosity: 0 }).promise;
}

// Where pdf.js, as the reader, shows each text of a page: in points from its top-left corner as seen.
async function textosVistos(documento, n) {
  const hoja = await documento.getPage(n);
  const vista = hoja.getViewport({ scale: 1 });
  const { items } = await hoja.getTextContent();
  return { vista, textos: items.filter((i) => i.str.trim()).map((i) => ({ s: i.str, punto: vista.convertToViewportPoint(i.transform[4], i.transform[5]) })) };
}

const texto = (id, pagina, s, x, y, extra = {}) => ({ id, pagina, h: 't', c: 0, g: 1, x, y, s, creado: id, ...extra });
const linea = (id, pagina, h = 'l') => ({ id, pagina, h, c: 1, g: 1, p: [1000, 1000, 5000, 3000, 9000, 1000], creado: id });

describe('pdfConTinta', () => {
  it('writes each text where the reader shows it, also on turned and cropped pages', async () => {
    const giros = [0, 90, 180, 270];
    const bytes = await pdfDePrueba(giros, { caja: [20, 30, 500, 700] });
    const lista = sanearListaTinta(giros.map((g, i) => texto(i + 1, i + 1, `Hoja ${g}`, 2000, 3000)));
    const salida = await pdfConTinta(bytes, lista);
    const documento = await leerConPdfjs(salida);
    for (let n = 1; n <= giros.length; n++) {
      const { vista, textos } = await textosVistos(documento, n);
      expect(textos).toHaveLength(1);
      expect(textos[0].s).toBe(`Hoja ${giros[n - 1]}`);
      // Proportions of the page as seen: x of the width, y of the height (tinta.js measures y in steps of the width
      // times the page's proportion, so 3000 of 10 000 is 30 % of its height).
      expect(textos[0].punto[0]).toBeCloseTo(vista.width * 0.2, 0);
      expect(textos[0].punto[1]).toBeCloseTo(vista.height * 0.3, 0);
    }
  });

  it('keeps every line of a text, one under the other, and writes a letter the font lacks as ?', async () => {
    const salida = await pdfConTinta(await pdfDePrueba([0]), sanearListaTinta([texto(1, 1, 'Ojo acá\n¿Por qué? 漢', 1000, 1000)]));
    const { textos } = await textosVistos(await leerConPdfjs(salida), 1);
    expect(textos.map((t) => t.s)).toEqual(['Ojo acá', '¿Por qué? ?']);
    expect(textos[1].punto[1]).toBeGreaterThan(textos[0].punto[1]);
  });

  it('draws pen and highlighter lines inside the page, and leaves out pages the file lacks', async () => {
    const lista = sanearListaTinta([linea(1, 1), linea(2, 1, 'm'), linea(3, 7)]);
    const salida = await pdfConTinta(await pdfDePrueba([0, 0]), lista);
    const documento = await PDFDocument.load(salida);
    expect(documento.getPageCount()).toBe(2);
    const contenido = async (n) => {
      const hoja = await (await leerConPdfjs(salida)).getPage(n);
      const ops = await hoja.getOperatorList();
      return ops.fnArray.length;
    };
    expect(await contenido(1)).toBeGreaterThan(await contenido(2));
  });

  it('returns the same pages untouched with nothing written', async () => {
    const salida = await pdfConTinta(await pdfDePrueba([0, 90]), []);
    const documento = await PDFDocument.load(salida);
    expect(documento.getPageCount()).toBe(2);
    expect(documento.getPage(1).getRotation().angle).toBe(90);
  });

  it('says why when it is not a PDF', async () => {
    await expect(pdfConTinta(new Uint8Array([1, 2, 3]), [])).rejects.toThrow('roto');
    expect(motivoSinTinta(new Error('roto'))).toMatch(/No se pudo/);
    expect(motivoSinTinta(new Error('clave'))).toMatch(/contraseña/);
  });
});

describe('page geometry', () => {
  const caja = { x: 10, y: 20, width: 300, height: 400 };
  // The top-left corner as seen (0, 0) and a point 1 right and 2 down (u = 1, v = −2).
  const aplicar = ([a, b, c, d, e, f], u, v) => [a * u + c * v + e, b * u + d * v + f];

  it('puts the corner seen at the top-left where each turn leaves it', () => {
    expect(aplicar(matrizDePagina(caja, 0), 0, 0)).toEqual([10, 420]);
    expect(aplicar(matrizDePagina(caja, 90), 0, 0)).toEqual([10, 20]);
    expect(aplicar(matrizDePagina(caja, 180), 0, 0)).toEqual([310, 20]);
    expect(aplicar(matrizDePagina(caja, 270), 0, 0)).toEqual([310, 420]);
    expect(aplicar(matrizDePagina(caja, -90), 0, 0)).toEqual([310, 420]);
    expect(aplicar(matrizDePagina(caja, 0), 1, -2)).toEqual([11, 418]);
  });

  it('swaps width and height on a page turned a quarter', () => {
    expect(tamanoVisto(caja, 0)).toEqual({ ancho: 300, alto: 400 });
    expect(tamanoVisto(caja, 90)).toEqual({ ancho: 400, alto: 300 });
    expect(tamanoVisto(caja, 270)).toEqual({ ancho: 400, alto: 300 });
  });

  it('names the copy after the file', () => {
    expect(nombreConTinta('Unidad 3.PDF')).toBe('Unidad 3 (con lo escrito).pdf');
    expect(nombreConTinta('')).toBe('documento (con lo escrito).pdf');
  });
});
