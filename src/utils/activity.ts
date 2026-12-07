import { useEffect } from 'react';
import { request } from '../api/client';
import { isInstalledApp } from './notify';

/* Active users: tells the server "this signed-in person is using the app now", so the admin
   can count daily, weekly and monthly active users and flag people who stopped coming.
   - Sent when the app opens and when it comes back to the screen, at most once every 10 minutes.
   - Carries no personal data beyond the sign-in token, only whether it is the installed app.
   - If the server has no endpoint yet (404), it stops asking for this visit.
   The server should also update last_active_at on any signed-in request (docs/ACTIVITY-BACKEND.md). */

const KEY = 'eclat_ping_at';
const EVERY_MS = 10 * 60 * 1000;
let off = false;

const ping = () => {
  if (off || document.visibilityState !== 'visible' || !localStorage.getItem('token')) return;
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < EVERY_MS) return;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // private browsing: still send
  }
  request('/activity/ping', 'POST', { platform: isInstalledApp() ? 'INSTALLED_APP' : 'BROWSER' }).catch((err: any) => {
    if (err?.status === 404 || err?.status === 405 || err?.status === 501) off = true;
  });
};

/** Use once, at the top of the app, with the signed-in user's id (or nothing when signed out) */
export const useActivityPing = (userId?: string | number | null) => {
  useEffect(() => {
    if (!userId) return;
    ping();
    const onVisible = () => ping();
    const id = window.setInterval(ping, EVERY_MS);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [userId]);
};
