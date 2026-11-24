/**
 * @dev brodcast the websocket server to every router
 */
import { WebSocketServer } from 'ws';

export function broadcast(wss: WebSocketServer, roomId: string, payload: unknown) {
  const msg = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    // need to validate room id with room id during join time
    // if (info.roomId !== roomId || client.readyState !== WebSocket.OPEN) return;
    if (client.readyState !== WebSocket.OPEN) return;
    client.send(msg);
  });
}   
