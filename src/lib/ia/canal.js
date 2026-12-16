// The room of «Usar Super CVG desde una IA» in Supabase Realtime, El Santo Resumen's project, as Estudiar en vivo
// (enVivo/canal.js): broadcast and presence only, nothing kept, and what goes through it already encrypted
// (supercvg-mcp/protocolo.js). This tab is present with its own id, so the function knows someone is here.
import { REALTIME } from '../enVivo/canal';

const PUBLICA = 'sb_publishable_fjUOOwzJTnFp8V5b0c0bUA_6mnkeiaF';

/** abrirCanal(sala, yo, { alEvento(evento, payload), alEstado(listo) }) -> { mandar(evento, payload), salir() } */
export async function canalRealtime() {
  const { RealtimeClient } = await import('@supabase/realtime-js');
  return (sala, yo, { alEvento, alEstado }) => {
    const cliente = new RealtimeClient(REALTIME, { params: { apikey: PUBLICA, eventsPerSecond: 10 } });
    const canal = cliente.channel(sala, { config: { broadcast: { self: false, ack: false }, presence: { key: yo } } });
    let listo = false;
    canal.on('broadcast', { event: '*' }, ({ event, payload }) => alEvento(event, payload));
    // Presence is only for the function: this tab doesn't need to know who else is here.
    canal.on('presence', { event: 'sync' }, () => {});
    canal.subscribe((estado) => {
      listo = estado === 'SUBSCRIBED';
      if (listo) canal.track({});
      alEstado(listo);
    });
    return {
      mandar(evento, payload) {
        if (listo) canal.send({ type: 'broadcast', event: evento, payload });
      },
      salir() {
        listo = false;
        cliente.removeChannel(canal).finally(() => cliente.disconnect());
      },
    };
  };
}
