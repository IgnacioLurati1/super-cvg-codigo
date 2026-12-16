// The supercvg-mcp function on this computer, to try «Usar Super CVG desde una IA» before publishing it: the same
// server (mcp.js) and bridge (puente.js) as the function, with the real Realtime of utn-apuntes. Point an AI at
//   http://localhost:<port>/supercvg-mcp/<secret of Configuración>
// with the dev site open (npm run dev) and the switch on. `node scripts/mcp-local.mjs [port]`, 5331 by default.
import { createServer } from 'node:http';
import { RealtimeClient } from '@supabase/realtime-js';
import { responder } from '../supabase/functions/supercvg-mcp/mcp.js';
import { pedirALaPestana } from '../supabase/functions/supercvg-mcp/puente.js';
import { SECRETO } from '../supabase/functions/supercvg-mcp/protocolo.js';

const REALTIME = 'wss://lomhlulbgfovtnljbqzp.supabase.co/realtime/v1';
const PUBLICA = 'sb_publishable_fjUOOwzJTnFp8V5b0c0bUA_6mnkeiaF';
const PUERTO = Number(process.argv[2] ?? 5331);

function abrirCanal(sala, { alEvento, alPresentes, alEstado }) {
  const cliente = new RealtimeClient(REALTIME, { params: { apikey: PUBLICA, eventsPerSecond: 10 } });
  const canal = cliente.channel(sala, { config: { broadcast: { self: false, ack: false }, presence: { key: 'funcion' } } });
  canal.on('broadcast', { event: '*' }, ({ event, payload }) => alEvento(event, payload));
  canal.on('presence', { event: 'sync' }, () => alPresentes(new Set(Object.keys(canal.presenceState()))));
  canal.subscribe((estado) => alEstado(estado === 'SUBSCRIBED'));
  return {
    mandar: (evento, payload) => canal.send({ type: 'broadcast', event: evento, payload }),
    salir: () => cliente.removeChannel(canal).finally(() => cliente.disconnect()),
  };
}

createServer(async (req, res) => {
  const secreto = new URL(req.url, 'http://x').pathname.split('/').filter(Boolean).pop() ?? '';
  const enviar = (status, cuerpo) => {
    res.writeHead(status, { 'Content-Type': 'application/json' });
    res.end(cuerpo === undefined ? undefined : JSON.stringify(cuerpo));
  };
  if (!SECRETO.test(secreto)) return enviar(404, { jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Dirección incompleta' } });
  if (req.method !== 'POST') return enviar(405);
  let texto = '';
  for await (const parte of req) texto += parte;
  let mensaje;
  try {
    mensaje = JSON.parse(texto);
  } catch {
    return enviar(400, { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'JSON inválido' } });
  }
  const inicio = Date.now();
  const r = await responder(mensaje, { llamar: (nombre, args) => pedirALaPestana(secreto, nombre, args, { abrirCanal }) });
  console.log(`${mensaje?.method ?? '?'}${mensaje?.params?.name ? ` ${mensaje.params.name}` : ''} ${Date.now() - inicio} ms${r?.result?.isError ? ' (error)' : ''}`);
  if (r) enviar(200, r);
  else enviar(202);
}).listen(PUERTO, () => console.log(`supercvg-mcp local en http://localhost:${PUERTO}/supercvg-mcp/<secreto>`));
