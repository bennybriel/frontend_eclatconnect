import { request } from './client';
import { sortMyProviders } from '../utils/primaryProvider';

/* The only way the app creates a shop. One account, one shop:
   1. Never two at once: a second call while one is running gets the same answer (double taps,
      a screen that starts twice).
   2. Never two tabs at once: another tab of the same browser that is creating a shop is waited for.
   3. Always asks the server first: if the account already has a shop, that shop is returned and
      nothing is created.
   Duplicates were made on 7 and 8 December by a dashboard that created a shop before it knew one
   existed; this keeps it from ever happening again on the app's side. */

const LOCK_KEY = 'eclat.creatingShop';
let running: Promise<CreateShopResult> | null = null;

export interface CreateShopResult {
  /** true when a new shop was made, false when the account already had one */
  created: boolean;
  /** the new or existing shop's id, when the server gives it */
  id?: string;
}

const listMine = async () => {
  const mine = await request<any>('/me/providers');
  const list = Array.isArray(mine) ? mine : mine?.providers || mine?.data || [];
  return sortMyProviders(list);
};

const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

export function createShopOnce(payload: Record<string, unknown>): Promise<CreateShopResult> {
  if (running) return running;
  running = (async () => {
    // Another tab started a shop in the last 20 seconds: give it time to finish, then look
    try {
      const at = Number(localStorage.getItem(LOCK_KEY) || 0);
      if (at && Date.now() - at < 20000) await wait(4000);
    } catch { /* private mode */ }

    const existing = await listMine();
    if (existing.length > 0) return { created: false, id: existing[0].id };

    try { localStorage.setItem(LOCK_KEY, String(Date.now())); } catch { /* ignore */ }
    try {
      const res = await request<any>('/providers', 'POST', payload);
      return { created: true, id: res?.id };
    } finally {
      try { localStorage.removeItem(LOCK_KEY); } catch { /* ignore */ }
    }
  })().finally(() => {
    running = null;
  });
  return running;
}
