/* ECLAT CONNECT service worker
   - Makes the site installable as an app (home screen icon, opens full screen).
   - Shows notifications: pushed by the server (new message, offers), or passed in by the open app.
   - Tapping a notification opens the right page, reusing an open window when there is one.
   - Opens fast and keeps working on a weak or no connection (added 10 December):
       app code (/assets/*): kept on the phone. Each deploy gives the files new names, so a kept
         file never goes stale, and the next page load picks up the new names.
       pages: fetched fresh; if the network has not answered in 4 seconds (or there is none), the
         copy kept from last time opens instead, and the fresh one is saved for next time.
       public lists (/api/public/*, not media): the same, after 5 seconds. Only public data is kept;
         anything personal (/api/me, messages, admin) is never stored on the phone.
       photos (/api/public/media/*) and icons: kept, so shops and listings seen before still show.
       ringtones (/ringtones/*, added 11 December): kept in their own store, so each is downloaded
         once and an incoming call rings at once, even offline. Photos never push them out.
   With no copy at all, a page change shows a small "You are offline" screen. */

const VERSION = 'eclat-sw-4';
const SHELL = 'eclat-shell-1';
const CODE = 'eclat-code-1';
const DATA = 'eclat-public-data-1';
const MEDIA = 'eclat-media-1';
const TONES = 'eclat-ringtones-1';
const KEEP = [SHELL, CODE, DATA, MEDIA, TONES];
const LIMITS = { [SHELL]: 40, [CODE]: 120, [DATA]: 120, [MEDIA]: 250, [TONES]: 10 };

self.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then(c => c.addAll(['/', '/icon-192.png']))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(keys => Promise.all(keys.filter(k => !KEEP.includes(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const OFFLINE_HTML = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Offline · ECLAT CONNECT</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#4C016A;color:#fff;font-family:Montserrat,system-ui,sans-serif;text-align:center;padding:24px}h1{font-size:22px;margin:16px 0 8px}p{opacity:.85;margin:0 0 20px;line-height:1.5}button{border:0;border-radius:999px;background:#BAF80F;color:#1E1D1B;font:inherit;font-weight:800;padding:14px 24px;cursor:pointer}img{width:72px;height:72px;border-radius:20px}</style></head><body><main><img src="/icon-192.png" alt=""><h1>You are offline</h1><p>Check your data or Wi-Fi, then try again.<br>Your chats are safe.</p><button onclick="location.reload()">Try again</button></main></body></html>`;

/* Keep a cache from growing without end: drop the oldest entries past its limit */
async function trim(name) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  let extra = keys.length - (LIMITS[name] || 100);
  for (let i = 0; i < keys.length && extra > 0; i++) {
    // The home page copy is the fallback for every page, so it is never dropped
    if (name === SHELL && new URL(keys[i].url).pathname === '/') continue;
    await cache.delete(keys[i]);
    extra--;
  }
}

async function save(name, key, res) {
  if (!res || !res.ok || res.type === 'opaque') return;
  try {
    const cache = await caches.open(name);
    await cache.put(key, res);
    trim(name);
  } catch {
    // storage full or blocked: carry on without saving
  }
}

/* Network first, but stop waiting after `ms` when a kept copy exists; the network answer is
   still saved when it arrives */
function freshOrKept(event, name, key, ms, fallback) {
  const network = fetch(event.request).then(res => {
    if (res.ok) {
      const copy = res.clone();
      event.waitUntil(save(name, key, copy));
    }
    return res;
  });
  const kept = caches.open(name).then(c => c.match(key)).catch(() => undefined);
  return new Promise(resolve => {
    let done = false;
    const finish = r => {
      if (!done && r) {
        done = true;
        resolve(r);
      }
    };
    const timer = setTimeout(() => kept.then(finish), ms);
    network.then(
      res => {
        clearTimeout(timer);
        // A server error with a kept copy: show the copy rather than an error
        if (!res.ok && res.status >= 500) kept.then(k => finish(k || res));
        else finish(res);
      },
      () => {
        clearTimeout(timer);
        kept.then(k => (k ? finish(k) : fallback().then(finish)));
      }
    );
  });
}

/* Kept copy first; fetched and saved when there is none */
function keptFirst(event, name) {
  return caches
    .open(name)
    .then(c => c.match(event.request))
    .catch(() => undefined)
    .then(
      hit =>
        hit ||
        fetch(event.request).then(res => {
          if (res.ok) {
            const copy = res.clone();
            event.waitUntil(save(name, event.request, copy));
          }
          return res;
        })
    );
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;

  // Pages: the address without its query (?ref=, ?tab=) is the key, so one kept copy serves each page
  if (req.mode === 'navigate' && !path.startsWith('/api/') && !path.startsWith('/actuator')) {
    const key = url.origin + path;
    event.respondWith(
      freshOrKept(event, SHELL, key, 4000, () =>
        caches
          .open(SHELL)
          .then(c => c.match('/'))
          .then(home => home || new Response(OFFLINE_HTML, { headers: { 'Content-Type': 'text/html; charset=utf-8' } }))
      )
    );
    return;
  }

  if (path.startsWith('/assets/')) {
    event.respondWith(keptFirst(event, CODE));
    return;
  }

  if (path.startsWith('/ringtones/')) {
    event.respondWith(keptFirst(event, TONES));
    return;
  }

  if (path.startsWith('/api/public/media/')) {
    event.respondWith(keptFirst(event, MEDIA));
    return;
  }

  if (path.startsWith('/api/public/')) {
    event.respondWith(
      freshOrKept(event, DATA, req.url, 5000, () =>
        Promise.resolve(
          new Response(JSON.stringify({ message: 'You are offline. Check your data or Wi-Fi, then try again.' }), {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          })
        )
      )
    );
    return;
  }

  // Icons and pictures that ship with the app
  if (/\.(png|webp|jpg|jpeg|svg|ico|webmanifest)$/i.test(path)) {
    event.respondWith(keptFirst(event, MEDIA));
  }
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
