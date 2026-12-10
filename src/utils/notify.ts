import { request } from '../api/client';

/* The app on the phone: installing it and its notifications.
   - registerAppWorker(): registers /sw.js, which makes the site installable and shows notifications.
   - Notifications while the app is open in the background work now: the app passes new messages
     to the worker, and the phone shows them like a WhatsApp message.
   - Notifications when the app is fully closed (and offers, like OPay's) need the server to send
     Web Push. They switch on by themselves once the server answers GET /push/vapid-public-key;
     see docs/PUSH-BACKEND.md. */

const ASKED_KEY = 'eclat_notify_asked';
const OFF_KEY = 'eclat_alerts_off';

/** The person turned alerts off on this device with the switch (the browser may still allow them) */
export const alertsTurnedOff = (): boolean => {
  try {
    return localStorage.getItem(OFF_KEY) === '1';
  } catch {
    return false;
  }
};

const setTurnedOff = (off: boolean) => {
  try {
    if (off) localStorage.setItem(OFF_KEY, '1');
    else localStorage.removeItem(OFF_KEY);
  } catch {
    // private browsing
  }
};

/** The switch: off stops this device's alerts (server pushes and in-app ones); on brings them back */
export const turnAlertsOff = async () => {
  setTurnedOff(true);
  await unsubscribePush();
};

export const turnAlertsOn = async (): Promise<NotificationPermission | 'unsupported'> => {
  setTurnedOff(false);
  const perm = notificationPermission();
  if (perm === 'granted') {
    await subscribePush();
    return perm;
  }
  if (perm === 'default') return askNotificationPermission();
  return perm;
};

export type BrowserKind = 'iphone-app' | 'iphone-safari' | 'android-app' | 'android-chrome' | 'samsung' | 'firefox' | 'safari-mac' | 'edge' | 'chrome';

export const browserKind = (): BrowserKind => {
  const ua = navigator.userAgent;
  if (isIos()) return isInstalledApp() ? 'iphone-app' : 'iphone-safari';
  if (/android/i.test(ua)) {
    if (isInstalledApp()) return 'android-app';
    if (/SamsungBrowser/i.test(ua)) return 'samsung';
    if (/firefox/i.test(ua)) return 'firefox';
    return 'android-chrome';
  }
  if (/firefox/i.test(ua)) return 'firefox';
  if (/edg\//i.test(ua)) return 'edge';
  if (/safari/i.test(ua) && !/chrome|chromium/i.test(ua)) return 'safari-mac';
  return 'chrome';
};

/** Calls back when the person changes the browser's permission (e.g. un-blocks alerts) */
export const watchPermission = (cb: () => void): (() => void) => {
  let status: PermissionStatus | null = null;
  const onFocus = () => cb();
  window.addEventListener('focus', onFocus);
  document.addEventListener('visibilitychange', onFocus);
  try {
    navigator.permissions
      ?.query({ name: 'notifications' as PermissionName })
      .then(s => {
        status = s;
        s.onchange = cb;
      })
      .catch(() => undefined);
  } catch {
    // older browsers
  }
  return () => {
    window.removeEventListener('focus', onFocus);
    document.removeEventListener('visibilitychange', onFocus);
    if (status) status.onchange = null;
  };
};

export const notificationsSupported = (): boolean =>
  typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;

export const notificationPermission = (): NotificationPermission | 'unsupported' =>
  notificationsSupported() ? Notification.permission : 'unsupported';

/** Running as the installed app (home screen icon) rather than in a browser tab */
export const isInstalledApp = (): boolean =>
  window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone === true;

export const isIos = (): boolean => /iphone|ipad|ipod/i.test(navigator.userAgent) && !(window as any).MSStream;

let registration: Promise<ServiceWorkerRegistration | null> | null = null;

export const registerAppWorker = (): Promise<ServiceWorkerRegistration | null> => {
  if (registration) return registration;
  if (!('serviceWorker' in navigator) || !window.isSecureContext) return (registration = Promise.resolve(null));
  registration = navigator.serviceWorker
    .register('/sw.js', { scope: '/' })
    .then(() => navigator.serviceWorker.ready)
    .catch(() => null);
  return registration;
};

/** Ask once, from a button the person tapped (browsers block asking on page load) */
export const askNotificationPermission = async (): Promise<NotificationPermission | 'unsupported'> => {
  if (!notificationsSupported()) return 'unsupported';
  try {
    localStorage.setItem(ASKED_KEY, String(Date.now()));
  } catch {
    // private browsing
  }
  setTurnedOff(false);
  const result = await Notification.requestPermission();
  if (result === 'granted') await subscribePush();
  return result;
};

/** When the person last tapped "Not now" or answered, so the card does not nag */
export const askedRecently = (days = 7): boolean => {
  try {
    const t = Number(localStorage.getItem(ASKED_KEY) || 0);
    return Date.now() - t < days * 86400000;
  } catch {
    return false;
  }
};

export const rememberDismissed = () => {
  try {
    localStorage.setItem(ASKED_KEY, String(Date.now()));
  } catch {
    // private browsing
  }
};

const base64ToBytes = (b64: string): Uint8Array => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, c => c.charCodeAt(0));
};

/** Sends this phone's push address to the server, if the server supports Web Push yet */
export const subscribePush = async (): Promise<boolean> => {
  if (!notificationsSupported() || Notification.permission !== 'granted' || !localStorage.getItem('token') || alertsTurnedOff()) return false;
  const reg = await registerAppWorker();
  if (!reg || !('pushManager' in reg)) return false;
  let key: string | undefined;
  try {
    const r = await request<{ public_key?: string; key?: string } | string>('/push/vapid-public-key');
    key = typeof r === 'string' ? r : r?.public_key || r?.key;
  } catch {
    return false; // the server does not send pushes yet
  }
  if (!key) return false;
  try {
    const sub =
      (await reg.pushManager.getSubscription()) ||
      (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(key) as BufferSource }));
    await request('/push/subscribe', 'POST', { subscription: sub.toJSON(), platform: isInstalledApp() ? 'app' : 'browser', user_agent: navigator.userAgent });
    return true;
  } catch {
    return false;
  }
};

/** Signing out: stop pushes to this phone */
export const unsubscribePush = async () => {
  try {
    const reg = await registerAppWorker();
    const sub = await reg?.pushManager?.getSubscription();
    if (!sub) return;
    await request('/push/unsubscribe', 'POST', { endpoint: sub.endpoint }).catch(() => undefined);
    await sub.unsubscribe();
  } catch {
    // nothing to undo
  }
};

export interface LocalNotice {
  title: string;
  body?: string;
  url?: string;
  tag?: string;
  kind?: 'message' | 'promo' | 'update';
}

/** Shows a phone notification now, if allowed (used while the app is in the background) */
export const showLocalNotification = async (notice: LocalNotice): Promise<boolean> => {
  if (notificationPermission() !== 'granted' || alertsTurnedOff()) return false;
  const reg = await registerAppWorker();
  if (!reg) return false;
  try {
    await reg.showNotification(notice.title, {
      body: notice.body,
      icon: '/icon-192.png',
      badge: '/badge-96.png',
      tag: notice.tag,
      data: { url: notice.url || '/' },
      ...(notice.tag ? { renotify: true } : {}),
    } as NotificationOptions);
    return true;
  } catch {
    return false;
  }
};
