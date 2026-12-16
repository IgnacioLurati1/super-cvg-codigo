// Copia el lector de fórmulas de El Santo Resumen (lutastudios.com/utn/_/expr.js, público) para el conector de la IA
// (supabase/functions/supercvg-mcp/exprSanto.js): usar_calculadora_oficial hace la cuenta de una calculadora de un
// resumen oficial con el mismo lector que la página. Es un lector, no ejecuta texto como código. Se corre si El Santo
// Resumen cambia sus fórmulas: `npm run expr-del-santo`.
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';

const ORIGEN = 'https://lutastudios.com/utn/_/expr.js';
const r = await fetch(ORIGEN);
if (!r.ok) throw new Error(`${ORIGEN} respondió ${r.status}`);
const codigo = await r.text();
if (!/module\.exports = API/.test(codigo) || /\beval\(|new Function|fetch\(|import\(/.test(codigo)) throw new Error('expr.js no tiene la forma esperada: revisalo antes de copiarlo.');
const huella = createHash('sha256').update(codigo).digest('hex').slice(0, 16);
writeFileSync(
  'supabase/functions/supercvg-mcp/exprSanto.js',
  `// Copia de ${ORIGEN} (huella ${huella}), hecha por scripts/expr-del-santo.mjs: no se edita a mano.\n` +
    `const modulo = { exports: {} };\n(function (module) {\n${codigo}\n}).call(globalThis, modulo);\n` +
    `/** compilar(fuente, permitidas) -> f(valores), evaluar(fuente, valores), revisar, ErrorExpr. */\nexport const EXPR = modulo.exports;\n`,
);
console.log(`exprSanto.js desde ${ORIGEN} (${huella})`);
