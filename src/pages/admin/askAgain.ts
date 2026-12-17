import { Provider } from '../../types';

/* "Ask for more info" can be sent again while a vendor has not answered, at most once every
   2 hours per vendor (so nobody gets a pile of messages). The last ask comes from the server
   (last_profile_fix_notified_at) and from this device, whichever is later. */

export const ASK_GAP_MS = 2 * 60 * 60 * 1000;
const KEY = 'eclat.admin.askedAt';

const readLocal = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(KEY) || '{}') || {};
  } catch {
    return {};
  }
};

/** Remember that this vendor was just asked (old entries are dropped after a day) */
export function noteAsked(id: string, at = Date.now()) {
  try {
    const all = readLocal();
    all[id] = at;
    for (const k of Object.keys(all)) if (at - all[k] > 24 * 3600 * 1000) delete all[k];
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch {
    // private browsing: the server's time is still used
  }
}

/** When this vendor was last asked by an admin, or null */
export function lastAsked(p: Provider): number | null {
  const server = Date.parse(String((p as any).last_profile_fix_notified_at || ''));
  const local = readLocal()[p.id];
  const t = Math.max(Number.isNaN(server) ? 0 : server, local || 0);
  return t || null;
}

/** The time the next ask is allowed, or null when it is allowed now */
export function nextAskAt(p: Provider, now = Date.now()): number | null {
  const t = lastAsked(p);
  return t && now - t < ASK_GAP_MS ? t + ASK_GAP_MS : null;
}

export const clock = (t: number) => new Date(t).toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit', hour12: true });
