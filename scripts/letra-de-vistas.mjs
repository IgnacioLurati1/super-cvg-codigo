// Rearma supabase/functions/supercvg-mcp/vistas/letra.js: Barlow 400 y 700 y Kalam 700 (latin) en base64, para las pantallas de la IA.
import { readFileSync, writeFileSync } from "node:fs";

const f = (w) =>
  readFileSync(
    `node_modules/@fontsource/barlow/files/barlow-latin-${w}-normal.woff2`,
  ).toString("base64");
const css =
  [400, 700]
    .map(
      (w) =>
        `@font-face{font-family:Barlow;font-style:normal;font-display:block;font-weight:${w === 700 ? "600 800" : "400 500"};src:url(data:font/woff2;base64,${f(w)}) format("woff2")}`,
    )
    .join("") +
  // Kalam, la letra a mano de los títulos en Hoja y Pizarrón, como la carga el sitio (700).
  `@font-face{font-family:Kalam;font-style:normal;font-display:block;font-weight:300 800;src:url(data:font/woff2;base64,${readFileSync("node_modules/@fontsource/kalam/files/kalam-latin-700-normal.woff2").toString("base64")}) format("woff2")}`;
writeFileSync(
  "supabase/functions/supercvg-mcp/vistas/letra.js",
  `// Barlow, la letra de Super CVG (latin, 400 y 700), y Kalam, la de los títulos a mano (700), de @fontsource, licencia OFL, adentro de cada pantalla:\n// la IA no deja cargar nada de afuera. Se rearma con scripts/letra-de-vistas.mjs si cambia la letra del sitio.\nexport const LETRA = '${css}';\n`,
);
