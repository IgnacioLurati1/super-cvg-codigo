// Rearma lo de las calculadoras para el conector de la IA (supabase/functions/supercvg-mcp):
// · vistas/calculadoras.js: las calculadoras del sitio para la pantalla del chat, en una pieza (React, sus piezas y su
//   estilo), porque la pantalla no puede cargar nada de afuera.
// · calculos.js: lo que la función usa sin la pestaña (la lista, los datos de cada una, usar_calculadora).
// Se corre si cambia una calculadora: una prueba avisa si quedó viejo (calculadoras.test.js).
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import { rolldown } from 'rolldown';

const SALIDA = 'supabase/functions/supercvg-mcp';
const FUENTES_GUARDADAS = `${SALIDA}/calculadorasFuentes.json`;

/** La huella de los archivos de los que sale: si cambia uno, hay que rearmar. */
export const huella = (fuentes) =>
  createHash('sha256')
    .update(fuentes.map((f) => `${f}\0${readFileSync(f, 'utf8').replace(/\r\n/g, '\n')}`).join('\0'))
    .digest('hex')
    .slice(0, 16);
export const fuentesGuardadas = () => JSON.parse(readFileSync(FUENTES_GUARDADAS, 'utf8'));

const delSitio = (ids) =>
  ids
    .filter((id) => !id.startsWith('\0') && !id.includes('node_modules') && !id.includes('?'))
    .map((id) => relative(process.cwd(), id).replace(/\\/g, '/'))
    .filter((f) => !f.startsWith('..'));

async function armar() {
  const { build } = await import('vite');
  const { default: react } = await import('@vitejs/plugin-react');
  const raiz = process.cwd();
  const [salida] = await build({
    configFile: false,
    root: raiz,
    publicDir: false,
    logLevel: 'warn',
    plugins: [react()],
    // La sesión del sitio no existe en la pantalla: la memoria de cada calculadora es de esa pantalla.
    resolve: { alias: [{ find: /^.*\/sesion(\.js)?$/, replacement: resolve(raiz, 'scripts/vistas/sesion-de-la-pantalla.js') }] },
    define: { 'process.env.NODE_ENV': '"production"' },
    build: {
      write: false,
      lib: { entry: resolve(raiz, 'scripts/vistas/calculadora-entrada.jsx'), formats: ['iife'], name: 'SuperCalculadora', fileName: () => 'calc.js', cssFileName: 'calc' },
      minify: true,
      cssMinify: 'lightningcss',
    },
  });
  const piezas = salida.output;
  const js = piezas.find((p) => p.type === 'chunk');
  const css = piezas.filter((p) => p.type === 'asset' && p.fileName.endsWith('.css')).map((p) => String(p.source)).join('\n');
  const deLaVista = delSitio(js.moduleIds);

  const servidor = await rolldown({ input: 'scripts/vistas/calculos-entrada.js', logLevel: 'silent' });
  const { output } = await servidor.generate({ format: 'esm', minify: false, codeSplitting: false });
  await servidor.close();
  const delServidor = delSitio(output[0].moduleIds);

  const fuentes = [...new Set([...deLaVista, ...delServidor, 'scripts/vistas/calculadora-entrada.jsx', 'scripts/vistas/calculos-entrada.js'])].sort();
  writeFileSync(FUENTES_GUARDADAS, `${JSON.stringify(fuentes, null, 2)}\n`);
  const marca = huella(fuentes);

  // Va dentro de un <script> y de un <style>: nada que los cierre antes de tiempo.
  const seguro = (t) => t.replace(/<\//g, '<\\/');
  writeFileSync(
    `${SALIDA}/vistas/calculadoras.js`,
    `// Hecho por scripts/calculadoras-de-vistas.mjs desde las calculadoras del sitio: no se edita a mano.\n` +
      `export const CALC_JS = ${JSON.stringify(seguro(js.code))};\n` +
      `export const CALC_CSS = ${JSON.stringify(seguro(css))};\n` +
      `export const HUELLA_CALC = '${marca}';\n`,
  );
  writeFileSync(
    `${SALIDA}/calculos.js`,
    `// Hecho por scripts/calculadoras-de-vistas.mjs desde las calculadoras del sitio: no se edita a mano.\n` +
      output[0].code +
      `\nexport const HUELLA_CALCULOS = '${marca}';\n`,
  );
  console.log(`calculadoras: pantalla ${Math.round(js.code.length / 1024)} KB de código y ${Math.round(css.length / 1024)} KB de estilo; servidor ${Math.round(output[0].code.length / 1024)} KB; ${fuentes.length} archivos`);
}

if (process.argv[1]?.endsWith('calculadoras-de-vistas.mjs')) await armar();
