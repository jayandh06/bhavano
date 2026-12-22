import { io, type Socket } from "socket.io-client";
import { apiUrl } from "./marketEndpoints";
import { onMarketChange } from "./marketState";
import { subscribeViewingAs } from "./viewingAsState";

let socket: Socket | null = null;
let socketToken: string | null = null;

function close(): void {
  socket?.disconnect();
  socket = null;
  socketToken = null;
}

// The connection is to one market's server.
onMarketChange(close);
// And belongs to one account: the server does not close it when a "View as user" session ends.
subscribeViewingAs(close);

export function getSocket(accessToken: string): Socket {
  // Recreate when the session token changes — a singleton opened with the first login kept
  // serving events under a stale `auth` and never re-joined rooms after reconnect.
  if (socket && socketToken !== accessToken) {
    socket.disconnect();
    socket = null;
  }
  if (!socket) {
    socketToken = accessToken;
    // Force the websocket transport — React Native's XHR polyfill doesn't support
    // socket.io's long-polling fallback transport reliably.
    socket = io(apiUrl(), { auth: { token: accessToken }, transports: ["websocket"] });
  }
  return socket;
}
