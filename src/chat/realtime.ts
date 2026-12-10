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
    sendPresence();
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
    // An old socket closing late must not touch a newer one
    if (socket !== ws && socket !== null) return;
    const wasConnected = connected;
    connected = false;
    socket = null;
    if (wasConnected) emit({ type: 'realtime.disconnected' });
    if (!token) return;
    // Closed on purpose because the app is off screen: reconnect when it comes back
    if (typeof document !== 'undefined' && document.visibilityState !== 'visible' && !keepAlive) return;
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

/* Phone alerts depend on this. The server sends a phone alert (Web Push) only when it thinks the
   person is not in the app, which it judges by the open socket. A phone keeps the socket open for
   a while after the app goes to the background, so alerts were skipped while the phone sat in a
   pocket. Now the app tells the server when it is on screen or not ("presence"), and closes the
   socket 20 seconds after leaving the screen, so the server sends the alert. During a call the
   socket stays open (keepAlive). Coming back opens it again at once. */
const AWAY_CLOSE_MS = 20000;
let awayTimer: number | null = null;
let keepAlive = false;

/** A call in progress keeps the live connection open in the background */
export function setRealtimeKeepAlive(on: boolean) {
  keepAlive = on;
}

function sendPresence() {
  if (typeof document === 'undefined') return;
  sendRealtime({ type: 'presence', data: { visible: document.visibilityState === 'visible' } });
}

function closeForAway() {
  awayTimer = null;
  if (keepAlive || document.visibilityState === 'visible' || !socket) return;
  try {
    socket.close(1000, 'away');
  } catch {
    // already closed
  }
  socket = null;
  connected = false;
  if (retryTimer) window.clearTimeout(retryTimer);
  retryTimer = null;
}

if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    sendPresence();
    if (document.visibilityState === 'visible') {
      if (awayTimer) window.clearTimeout(awayTimer);
      awayTimer = null;
      // Coming back to the app after a pause: connect again
      if (token && !socket && Date.now() >= pausedUntil) open();
    } else if (!awayTimer) {
      awayTimer = window.setTimeout(closeForAway, AWAY_CLOSE_MS);
    }
  });
}
