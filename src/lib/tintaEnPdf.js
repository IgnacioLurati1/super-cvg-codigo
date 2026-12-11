// «Bajar con lo escrito»: a copy of a PDF with what the student wrote over it (tinta.js) drawn inside its pages, as
// lines and letters of the PDF itself, so any viewer shows it and prints it. The file kept here is never touched: the
// copy is made from its bytes, in the browser, and goes straight to the download.

import { ANCHO_MARCADOR, COLORES_TINTA, ESCALA, GROSORES_TINTA, TAMANOS_TINTA, tintaPorPagina } from './tinta';
import { caminoDeTrazo, HEX_TINTA, INTERLINEA_TINTA, OPACIDAD_MARCADOR } from './tintaDibujo';

const cargarLib = () => import('@cantoo/pdf-lib');

const colorDe = (rgb, c) => {
  const hex = HEX_TINTA[COLORES_TINTA[c]] ?? HEX_TINTA.tinta;
  return rgb(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255);
};

/**
 * From a point of the page as it is seen (u right, v up, in points from its top-left corner; the y of tinta.js goes
 * down, so v = −y) to the PDF's own space, for a page shown inside `caja` ({ x, y, width, height }) turned `giro`
 * degrees clockwise. As [a, b, c, d, e, f] of a PDF matrix.
 */
export function matrizDePagina(caja, giro) {
  const { x, y, width: w, height: h } = caja;
  switch (((giro % 360) + 360) % 360) {
    case 90:
      return [0, 1, -1, 0, x, y];
    case 180:
      return [-1, 0, 0, -1, x + w, y];
    case 270:
      return [0, -1, 1, 0, x + w, y + h];
    default:
      return [1, 0, 0, 1, x, y + h];
  }
}

/** The page's size as the reader shows it: turned a quarter, its width is the box's height. */
export function tamanoVisto(caja, giro) {
  const deCostado = (((giro % 360) + 360) % 360) % 180 === 90;
  return deCostado ? { ancho: caja.height, alto: caja.width } : { ancho: caja.width, alto: caja.height };
}

// Letters the standard font can't write go as a question mark, as a PDF viewer would show a missing one.
function escribible(texto, letras) {
  return [...texto].map((l) => (letras.has(l.codePointAt(0)) ? l : '?')).join('');
}

async function abrir(PDFDocument, bytes) {
  try {
    // A PDF locked only against copying or printing opens with no password, as in any viewer.
    return await PDFDocument.load(bytes, { password: '', updateMetadata: false });
  } catch (e) {
    throw new Error(/password|encrypt/i.test(e?.message ?? '') ? 'clave' : 'roto');
  }
}

/**
 * The PDF of `bytes` with `lista` (what is written over it, already checked by sanearListaTinta) drawn on its pages.
 * Returns the new bytes. Throws Error('clave') for a PDF with a password and Error('roto') for one that doesn't read.
 * What is written on a page the file doesn't have is left out.
 */
export async function pdfConTinta(bytes, lista, { cargar = cargarLib } = {}) {
  const lib = await cargar();
  const { PDFDocument, StandardFonts, BlendMode, LineCapStyle, rgb, pushGraphicsState, popGraphicsState, setLineJoin, LineJoinStyle } = lib;
  const documento = await abrir(PDFDocument, bytes);
  const paginas = documento.getPages();
  const porPagina = tintaPorPagina(lista);
  let fuente = null;
  let letras = null;
  for (const [n, items] of porPagina) {
    const pagina = paginas[n - 1];
    if (!pagina) continue;
    const caja = pagina.getCropBox();
    const giro = pagina.getRotation().angle;
    const { ancho, alto } = tamanoVisto(caja, giro);
    if (!ancho || !alto) continue;
    const matrix = matrizDePagina(caja, giro);
    const proporcion = alto / ancho;
    const escala = ancho / ESCALA;
    for (const t of items) {
      const color = colorDe(rgb, t.c);
      if (t.h === 't') {
        if (!fuente) {
          fuente = await documento.embedFont(StandardFonts.HelveticaBold);
          letras = new Set(fuente.getCharacterSet());
        }
        const tam = TAMANOS_TINTA[t.g] * ancho;
        t.s.split('\n').forEach((renglon, i) => {
          const texto = escribible(renglon, letras);
          if (!texto.trim()) return;
          pagina.drawText(texto, { x: t.x * escala, y: -(t.y * proporcion * escala + i * tam * INTERLINEA_TINTA), size: tam, font: fuente, color, matrix });
        });
        continue;
      }
      const d = caminoDeTrazo(t, proporcion);
      if (!d) continue;
      if (t.h === 'm') {
        // Round where it turns, as on screen: the join isn't one of drawSvgPath's options, so it goes around it.
        pagina.pushOperators(pushGraphicsState(), setLineJoin(LineJoinStyle.Round));
        pagina.drawSvgPath(d, {
          x: 0,
          y: 0,
          scale: escala,
          matrix,
          borderColor: color,
          borderWidth: GROSORES_TINTA[t.g] * ESCALA * ANCHO_MARCADOR,
          borderLineCap: LineCapStyle.Round,
          borderOpacity: OPACIDAD_MARCADOR,
          blendMode: BlendMode.Multiply,
        });
        pagina.pushOperators(popGraphicsState());
      } else {
        pagina.drawSvgPath(d, { x: 0, y: 0, scale: escala, matrix, color });
      }
    }
  }
  return documento.save();
}

/** The name of the copy: the file's, saying it carries what was written. */
export function nombreConTinta(nombre) {
  const base = String(nombre || 'documento').replace(/\.pdf$/i, '').trim() || 'documento';
  return `${base} (con lo escrito).pdf`;
}

/** Why it couldn't be made, for the student. */
export const motivoSinTinta = (e) =>
  e?.message === 'clave'
    ? 'Este PDF tiene contraseña y no se le puede escribir encima. Imprimilo con lo escrito.'
    : 'No se pudo armar el PDF con lo escrito. Probá de nuevo o imprimilo.';
