// Repaso's «Corregir»: the student writes the answer of a card before turning it, and Consultron compares it with the
// back of the card, idea by idea, as it checks a practice question (practica.js: the same form and the same reading of
// what comes back). The ideas are the lines of the back («Una idea por renglón», as the form asks). With them go the
// code of the card and, if the PDF it came from was already read in this visit, the text of its page: never a request
// to the campus for this. One correction is one request to the model (motor.js, `datosAparte`).
import { esquemaDeCorreccion, leerCorreccion, sinRespuesta } from './practica';

export const MAX_RESPUESTA = 2000;
const MAX_IDEAS = 8;
const MAX_CODIGO = 1500;
const MAX_PAGINA = 1500;

const sinVinieta = (l) => l.replace(/^\s*(?:[-•*·]|\d+[.)])\s+/, '').trim();

// A long line of several sentences is several ideas; one with a formula stays whole (a dot may be inside it).
const oraciones = (linea) => (linea.includes('$') ? [linea] : linea.split(/(?<=[.!?])\s+(?=[¿¡]?\p{Lu})/u).map((o) => o.trim()).filter(Boolean));

/** The ideas of a card's back: one per line, without bullets; a single line, one per sentence. At most MAX_IDEAS: past
 * that, the lines go together in order. */
export function ideasDeTarjeta(tarjeta) {
  const lineas = String(tarjeta?.dorso ?? '').split('\n').map(sinVinieta).filter((l) => /[\p{L}\p{N}]/u.test(l));
  const ideas = lineas.length === 1 ? oraciones(lineas[0]) : lineas;
  if (ideas.length <= MAX_IDEAS) return ideas;
  const porGrupo = Math.ceil(ideas.length / MAX_IDEAS);
  const juntas = [];
  for (let i = 0; i < ideas.length; i += porGrupo) juntas.push(ideas.slice(i, i + porGrupo).join(' '));
  return juntas;
}

/** Whether a card can be corrected: it has a written answer to compare with. */
export const sePuedeCorregir = (tarjeta) => ideasDeTarjeta(tarjeta).length > 0;

const SISTEMA = [
  'Corregís la respuesta que escribió un alumno de la UTN para una tarjeta de estudio, comparándola con la respuesta de la tarjeta.',
  'Para cada idea de la respuesta de la tarjeta, poné si el alumno la dice: si, en-parte o no. Vale aunque la diga con otras palabras o con otra notación.',
  'Si viene el texto del apunte de donde sale, usalo solo para entender las ideas.',
  'En error, si el alumno afirma algo que la tarjeta o el apunte contradicen, escribilo en una oración corta, tratándolo de vos. Si no, dejalo vacío.',
  'No pongas notas ni puntajes.',
  'Respondé solo con el JSON pedido.',
].join(' ');

const recortar = (t, max) => (t.length > max ? `${t.slice(0, max)}…` : t);

/**
 * What goes to the model to correct `respuesta` for a card: { mensajes, esquema, practica }. `pagina`: the text of the
 * page it came from, if it was read ('' if not). `practica` ({ pregunta, ideas, respuesta }) is what leerCorreccion
 * reads the answer with. Null if the card has no back to compare with.
 */
export function pedidoDeTarjeta(tarjeta, respuesta, { pagina = '' } = {}) {
  const ideas = ideasDeTarjeta(tarjeta);
  if (!ideas.length) return null;
  const suya = String(respuesta ?? '').trim().slice(0, MAX_RESPUESTA);
  const practica = { pregunta: tarjeta.frente, ideas, respuesta: suya };
  const { codigo } = tarjeta;
  const deCodigo = (cara) => (codigo?.en === cara ? `\n\nCódigo de la ${cara === 'frente' ? 'pregunta' : 'respuesta'} (${codigo.lenguaje}):\n${recortar(codigo.texto, MAX_CODIGO)}` : '');
  const delApunte = pagina.trim() ? `\n\nTexto del apunte de donde sale (página ${tarjeta.fuente?.pagina}):\n${recortar(pagina.trim(), MAX_PAGINA)}` : '';
  const lista = ideas.map((i, k) => `idea${k + 1}: ${i}`).join('\n');
  const usuario = `Pregunta de la tarjeta: ${tarjeta.frente}${deCodigo('frente')}\n\nRespuesta de la tarjeta:\n${tarjeta.dorso}${deCodigo('dorso')}${delApunte}\n\nIdeas de la respuesta de la tarjeta:\n${lista}\n\nRespuesta del alumno: ${suya}`;
  return {
    mensajes: [
      { role: 'system', content: SISTEMA },
      { role: 'user', content: usuario },
    ],
    esquema: esquemaDeCorreccion(ideas.length),
    practica,
  };
}

/** Whether what was written says nothing to correct: empty, or «no sé». Then nothing goes to the model. */
export const nadaQueCorregir = (respuesta) => sinRespuesta(respuesta);

/** The correction of a card: { ideas: [{ idea, nivel: 'si' | 'en-parte' | 'no' }], error }. With nothing to correct,
 * every idea is missing. What the model left out or got wrong, the words in common decide (practica.js). */
export function leerCorreccionDeTarjeta(json, practica) {
  const leida = nadaQueCorregir(practica.respuesta) ? { ideas: practica.ideas.map(() => 'no'), error: '' } : leerCorreccion(json, practica);
  return { ideas: practica.ideas.map((idea, k) => ({ idea, nivel: leida.ideas[k] })), error: leida.error };
}

/**
 * The answer the correction points to, among the round's: everything said and nothing wrong, «Me acordé»; half or
 * more, «Me costó»; less, «No me acordé». Never «Me salió sola»: only the student knows how it came. In practice,
 * which has two, anything short of everything is «No me acordé».
 */
export function respuestaSugerida(correccion, { practica = false } = {}) {
  const n = correccion.ideas.length;
  if (!n) return null;
  const puntos = correccion.ideas.reduce((s, i) => s + (i.nivel === 'si' ? 1 : i.nivel === 'en-parte' ? 0.5 : 0), 0) / n;
  if (puntos === 1 && !correccion.error) return 'bien';
  if (practica) return 'otra';
  return puntos >= 0.5 ? 'dificil' : 'otra';
}

/** The short line of a correction, above its lists. */
export function resumenDeCorreccion(correccion) {
  const n = correccion.ideas.length;
  const bien = correccion.ideas.filter((i) => i.nivel === 'si').length;
  if (bien === n) return 'Dijiste todo lo de la tarjeta.';
  if (!correccion.ideas.some((i) => i.nivel !== 'no')) return 'Te faltó lo que dice la tarjeta.';
  return n === 1 ? 'Dijiste una parte.' : `Dijiste ${bien} de ${n} ideas.`;
}

/**
 * Why Consultron couldn't correct, in one line. `nube`: whether Gemini was asked, and `porQueNube` why it didn't answer
 * (nube.js); `fase` and `error`: of the model of this computer (motor.js), once it was asked.
 */
export function porQueNoCorrigio({ nube = false, porQueNube = '', fase = 'quieto', error = '' } = {}) {
  if (fase === 'listo') return 'Consultron no pudo corregirla. Fijate vos con la respuesta.';
  if (nube && porQueNube) return porQueNube;
  if (fase === 'no-puede') return 'Esta compu no puede correr Consultron. Con «Usar Gemini» te la corrige.';
  if (fase === 'sin-bajar') return 'Para que te la corrija, bajá Consultron o prendé «Usar Gemini».';
  if (fase === 'falla' && error) return error;
  return 'Consultron no pudo corregirla. Fijate vos con la respuesta.';
}
