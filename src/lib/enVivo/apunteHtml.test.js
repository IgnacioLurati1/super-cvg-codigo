// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { documentoAislado } from '../verResumen';
import { documentoDeApunte, esHtml, sePuedeSubir } from './apunte';

const blob = (texto, type = '') => new Blob([texto], { type });
if (!Blob.prototype.arrayBuffer) {
  Blob.prototype.arrayBuffer = function arrayBuffer() {
    return new Promise((ok) => {
      const r = new FileReader();
      r.onload = () => ok(r.result);
      r.readAsArrayBuffer(this);
    });
  };
}

describe('apuntes en HTML', () => {
  it('reconoce un HTML por sus primeros bytes y nada más', async () => {
    expect(await esHtml(blob('\uFEFF  <!DOCTYPE html><html><body>Hola</body></html>'))).toBe(true);
    expect(await esHtml(blob('<html lang="es"><p>x</p></html>'))).toBe(true);
    expect(await esHtml(blob('<!-- guardado -->\n<html><body></body></html>'))).toBe(true);
    expect(await esHtml(blob('Hola, esto es texto'))).toBe(false);
    expect(await esHtml(blob('%PDF-1.7 <html>'))).toBe(false);
    expect(await esHtml(new Blob([new Uint8Array([60, 104, 116, 109, 108, 62, 0, 1])]))).toBe(false);
  });

  it('deja subir un HTML por su tipo o su nombre', () => {
    expect(sePuedeSubir(blob('x', 'text/html'), 'a')).toBe(true);
    expect(sePuedeSubir(blob('x'), 'Resumen.HTM')).toBe(true);
    expect(sePuedeSubir(blob('x', 'text/plain'), 'notas.txt')).toBe(false);
  });

  it('lo deja sin scripts, sin manejadores y sin nada que se pida afuera', () => {
    const html = `<!doctype html><html><head><script>parent.x=1</script><link rel="stylesheet" href="https://a.com/x.css">
      <meta http-equiv="refresh" content="0;url=https://a.com"></head><body onload="x()">
      <img src="https://rastreo.com/p.png" srcset="https://rastreo.com/p2.png 2x" alt="r"><img src="data:image/png;base64,AAAA" alt="ok">
      <video poster="https://a.com/p.jpg"></video><table background="https://a.com/f.png"><tr><td>t</td></tr></table>
      <iframe src="https://a.com"></iframe><a href="https://utn.edu.ar">link</a><p onclick="x()">Texto</p></body></html>`;
    const d = new DOMParser().parseFromString(documentoDeApunte(html, documentoAislado), 'text/html');
    expect(d.querySelectorAll('script, link, iframe, meta[http-equiv="refresh"]').length).toBe(0);
    expect(d.querySelectorAll('[onload], [onclick]').length).toBe(0);
    expect(d.querySelector('img[alt="r"]').hasAttribute('src')).toBe(false);
    expect(d.querySelector('img[alt="r"]').hasAttribute('srcset')).toBe(false);
    expect(d.querySelector('img[alt="ok"]').getAttribute('src')).toMatch(/^data:/);
    expect(d.querySelector('video').hasAttribute('poster')).toBe(false);
    expect(d.querySelector('table').hasAttribute('background')).toBe(false);
    expect(d.querySelector('a').getAttribute('target')).toBe('_blank');
    const politica = d.head.firstElementChild;
    expect(politica.getAttribute('http-equiv')).toBe('Content-Security-Policy');
    expect(politica.getAttribute('content')).toContain("default-src 'none'");
    expect(politica.getAttribute('content')).not.toMatch(/https?:/);
  });
});
