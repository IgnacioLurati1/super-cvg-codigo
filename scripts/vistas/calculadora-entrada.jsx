// Las calculadoras de Super CVG en la pantalla del chat: las mismas piezas del sitio (Piezas.jsx), armadas aparte por
// scripts/calculadoras-de-vistas.mjs. Los datos que trae la IA entran como los de Consultron (dejarDatos), y un
// ejemplo, como sus «Probá con» (ejemplos.js).
import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Esqueleto, PROPIAS } from '../../src/components/calculadoras/Piezas';
import { dejarDatos, dejarEjemplo } from '../../src/lib/calculadoras/memoria';
import { CALCULOS } from '../../src/lib/consultron/calculos.js';
import { ejemploPara } from '../../src/lib/consultron/ejemplos.js';
import '../../src/styles/base.css';
import '../../src/components/calculadoras/calculadoras.css';

/** Abre la calculadora `slug` en `raiz`. Devuelve el nombre del ejemplo que abrió, si pidieron uno y lo encontró. */
export async function montar(raiz, slug, { clave, datos, ejemplo } = {}) {
  const Propia = PROPIAS[slug];
  if (!Propia) return { ok: false };
  let elegido = null;
  if (datos && clave) dejarDatos(clave, datos);
  else if (ejemplo) {
    const calculo = CALCULOS.find((c) => c.slug === slug) ?? { slug, nombre: slug, clave: `calc:${slug}` };
    const e = await ejemploPara(calculo, ejemplo).catch(() => null);
    if (e) {
      if (e.modo) dejarDatos(e.clave, { modelo: e.modo });
      dejarEjemplo(e.ejemplo);
      elegido = e.ejemplo;
    }
  }
  createRoot(raiz).render(
    <StrictMode>
      <Suspense fallback={<Esqueleto />}>
        <Propia />
      </Suspense>
    </StrictMode>,
  );
  return { ok: true, ejemplo: elegido };
}
