/* Live updates for chat and calls over one WebSocket: wss://<site>/api/ws?token=<sign-in token>.
   The server sends small JSON events, e.g. { "type": "message.new", "data": { "conversation_id": "..." } }.
   Events only say "something changed"; the screens then fetch the details with the normal REST calls.

   Until the backend has the socket, connecting fails quietly and the app keeps polling, so
   nothing breaks. After a few failures it waits 10 minutes before trying again. */

export interface RealtimeEvent {
  type: string; // message.new, message.read, conversation.updated, typing, call.incoming, call.updated, call.signal
  data?: any;
}

type Listener = (ev: RealtimeEvent) => void;

const listeners = new Set<Listener>();
let socket: WebSocket | null = null;
let token: string | null = null;
let retry = 0;
let retryTimer: number | null = null;
let pausedUntil = 0;
let connected = false;

export const isRealtimeConnected = () => connected;

export function onRealtime(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const emit = (ev: RealtimeEvent) => listeners.forEach(fn => {
  try {
    fn(ev);
  } catch {
    // one bad listener must not stop the others
  }
});

/** Send a small event (e.g. "typing") if the socket is open; ignored otherwise */
export function sendRealtime(ev: RealtimeEvent) {
  if (socket && socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(ev));
}

function open() {
  if (!token || Date.now() < pausedUntil || typeof WebSocket === 'undefined') return;
  const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
  let ws: WebSocket;
  try {
    ws = new WebSocket(`${proto}://${window.location.host}/api/ws?token=${encodeURIComponent(token)}`);
  } catch {
    return;
  }
  socket = ws;
  const openedAt = Date.now();
  ws.onopen = () => {
    connected = true;
    retry = 0;
    emit({ type: 'realtime.connected' });
  };
  ws.onmessage = e => {
    try {
      const ev = JSON.parse(String(e.data));
      if (ev && typeof ev.type === 'string') emit(ev);
    } catch {
      // not JSON: ignore
    }
  };
  ws.onclose = () => {
    const wasConnected = connected;
    connected = false;
    socket = null;
    if (wasConnected) emit({ type: 'realtime.disconnected' });
    if (!token) return;
    // Quick failures (no socket on the server yet): back off, then pause for 10 minutes
    if (Date.now() - openedAt < 3000) retry++;
    if (retry >= 3) {
      pausedUntil = Date.now() + 10 * 60000;
      retry = 0;
      return;
    }
    const wait = Math.min(30000, 1000 * 2 ** retry);
    retryTimer = window.setTimeout(open, wait);
  };
  ws.onerror = () => {
    // onclose follows and decides what to do
  };
}

/** Called when someone signs in or out */
export function setRealtimeToken(next: string | null) {
  if (next === token) return;
  token = next;
  if (retryTimer) window.clearTimeout(retryTimer);
  retryTimer = null;
  retry = 0;
  pausedUntil = 0;
  if (socket) {
    try {
      socket.close();
    } catch {
      // already closed
    }
    socket = null;
  }
  if (token) open();
}

// Coming back to the tab after a pause: try again
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && token && !socket && Date.now() >= pausedUntil) open();
  });
}
