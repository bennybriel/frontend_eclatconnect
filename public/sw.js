/* ECLAT CONNECT service worker
   - Makes the site installable as an app (home screen icon, opens full screen).
   - Shows notifications: pushed by the server (new message, offers), or passed in by the open app.
   - Tapping a notification opens the right page, reusing an open window when there is one.
   It does not cache the app's code, so every deploy reaches people at once; when there is no
   connection, a page change shows a small "You are offline" screen instead of the browser's error. */

const VERSION = 'eclat-sw-2';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

const OFFLINE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · ECLAT CONNECT</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#4C016A;color:#fff;font-family:Montserrat,system-ui,sans-serif;text-align:center;padding:24px}h1{font-size:22px;margin:16px 0 8px}p{opacity:.85;margin:0 0 20px;line-height:1.5}button{border:0;border-radius:999px;background:#BAF80F;color:#1E1D1B;font:inherit;font-weight:800;padding:14px 24px;cursor:pointer}img{width:72px;height:72px;border-radius:20px}</style></head><body><main><img src="/icon-192.png" alt=""><h1>You are offline</h1><p>Check your data or Wi-Fi, then try again.<br>Your chats are safe.</p><button onclick="location.reload()">Try again</button></main></body></html>`;

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  event.respondWith(
    fetch(req).catch(() => new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
  );
});

/* A push from the server. Expected JSON:
   { "title": "...", "body": "...", "url": "/messages?chat=ID", "tag": "chat-ID", "image": "https://...", "kind": "message" | "call" | "promo" | "update" }
   "call" is an incoming voice call: it stays on screen until tapped, vibrates like a phone call,
   and opens the chat, where the app shows the Answer screen. */
self.addEventListener('push', event => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(show(data));
});

/* The open app can pass a notification here too (used when the tab is in the background) */
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'notify') event.waitUntil(show(event.data.payload || {}));
});

function show(data) {
  const title = data.title || 'ECLAT CONNECT';
  const isMessage = data.kind === 'message';
  const isCall = data.kind === 'call';
  return self.registration.showNotification(title, {
    body: data.body || (isCall ? 'Incoming voice call. Tap to answer.' : ''),
    icon: '/icon-192.png',
    badge: '/badge-96.png',
    image: data.image || undefined,
    tag: data.tag || undefined,
    renotify: Boolean(data.tag),
    requireInteraction: isCall || undefined,
    vibrate: isCall ? [600, 300, 600, 300, 600, 300, 600] : isMessage ? [120, 60, 120] : [80],
    timestamp: Date.now(),
    data: { url: data.url || '/' },
    actions: isCall ? [{ action: 'open', title: 'Answer' }] : isMessage ? [{ action: 'open', title: 'Reply' }] : data.url ? [{ action: 'open', title: 'View' }] : [],
  });
}

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const target = new URL((event.notification.data && event.notification.data.url) || '/', self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const client of list) {
        if (new URL(client.url).origin === self.location.origin && 'focus' in client) {
          client.postMessage({ type: 'navigate', url: target });
          return client.focus();
        }
      }
      return self.clients.openWindow(target);
    })
  );
});

/* The browser renewed the push subscription: tell the server the new one */
self.addEventListener('pushsubscriptionchange', event => {
  event.waitUntil(
    self.registration.pushManager
      .subscribe(event.oldSubscription ? event.oldSubscription.options : { userVisibleOnly: true })
      .then(sub =>
        fetch('/api/push/resubscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ old_endpoint: event.oldSubscription && event.oldSubscription.endpoint, subscription: sub.toJSON() }),
        })
      )
      .catch(() => undefined)
  );
});

self.VERSION = VERSION;
