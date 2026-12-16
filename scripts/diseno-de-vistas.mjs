// Rearma supabase/functions/supercvg-mcp/vistas/diseno.js: el diseño entero de Super CVG para las pantallas de la IA,
// que no pueden cargar nada de afuera. Los colores de cada tema y estilo (tokens.css), los filtros del fondo
// (filtros.css), el cielo de la versión potente (potentes.css) y lo que lo dibuja y lo mueve (src/lib/fondo), en una
// sola pieza. Se corre si cambia alguno de esos archivos: una prueba avisa si quedó viejo.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { transform } from "lightningcss";
import { rolldown } from "rolldown";

// Los archivos de los que sale, para saber si quedó viejo (supercvg-mcp/diseno.test.js).
export const FUENTES = [
  ...["tokens", "filtros", "potentes"].map((n) => `src/styles/${n}.css`),
  ...readdirSync("src/lib/fondo")
    .filter((n) => n.endsWith(".js") && !n.endsWith(".test.js"))
    .sort()
    .map((n) => `src/lib/fondo/${n}`),
];
export const huella = () =>
  createHash("sha256")
    .update(
      FUENTES.map((f) => readFileSync(f, "utf8").replace(/\r\n/g, "\n")).join(
        "\0",
      ),
    )
    .digest("hex")
    .slice(0, 16);
if (process.argv[1]?.endsWith("diseno-de-vistas.mjs")) await armar();

async function armar() {
  const css = ["tokens", "filtros", "potentes"]
    .map((n) => readFileSync(`src/styles/${n}.css`, "utf8"))
    .join("\n");
  const { code: cssChico } = transform({
    filename: "diseno.css",
    code: Buffer.from(css),
    minify: true,
  });

  const armado = await rolldown({
    input: "scripts/vistas/fondo-entrada.js",
    logLevel: "silent",
  });
  const { output } = await armado.generate({
    format: "iife",
    name: "SuperFondo",
    minify: true,
    codeSplitting: false,
  });
  await armado.close();

  // Va dentro de un <script> y de un <style>: nada que los cierre antes de tiempo.
  const seguro = (t) => t.replace(/<\//g, "<\\/");
  writeFileSync(
    "supabase/functions/supercvg-mcp/vistas/diseno.js",
    `// Hecho por scripts/diseno-de-vistas.mjs desde src/styles (tokens, filtros, potentes) y src/lib/fondo: no se edita a mano.\n` +
      `export const CSS_DISENO = ${JSON.stringify(seguro(cssChico.toString()))};\n` +
      `export const FONDO = ${JSON.stringify(seguro(output[0].code))};\n` +
      `export const HUELLA = '${huella()}';\n`,
  );
  console.log(
    "diseno.js:",
    Math.round(cssChico.length / 1024),
    "KB de CSS,",
    Math.round(output[0].code.length / 1024),
    "KB del fondo",
  );
}
