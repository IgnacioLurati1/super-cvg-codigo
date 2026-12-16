// Cómo se le cuenta a la IA cada calculadora, igual con la pestaña (src/lib/ia/lectura.js) o sin ella
// (calculadoras.js): qué hace, con qué datos se abre en el chat (los de Consultron) y si corre con usar_calculadora.
// `calculo`: su entrada de CALCULOS (src/lib/consultron/calculos.js), si Consultron sabe sus datos.

const campo = ([clave, c]) => `${clave} (${c.titulo}${c.opciones ? `: una de ${Object.keys(c.opciones).join(', ')}` : c.numero ? ', número' : c.describe ? `. ${c.describe.replace(/\.$/, '')}` : ''})`;

export function lineaDeCalculadora(c, calculo, corre) {
  const campos = calculo && Object.keys(calculo.campos ?? {}).length ? Object.entries(calculo.campos).map(campo).join('; ') : '';
  const abrir = campos ? ` Se abre en el chat con mostrar_calculadora; datos, opcional: ${campos}.` : ' Se abre en el chat con mostrar_calculadora, con un ejemplo suyo si querés.';
  const correr = corre ? ` Corre con usar_calculadora. datos: ${corre.datos}.` : '';
  return `${c.slug}: ${c.nombre} (${c.materias[0]}). ${c.descripcion}${abrir}${correr}`;
}
