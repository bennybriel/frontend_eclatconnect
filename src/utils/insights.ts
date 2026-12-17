import { request } from '../api/client';
import { isPreownedSale } from './trust';
import { isOwnItem } from '../chat/target';

/* Vendor insights: what the public pages report so each shop sees its numbers
   (vendor dashboard > Insights, GET /me/providers/{id}/insights).
   - A view: GET /public/providers/{id} counts a shop view (the server says so);
     GET /public/listings/{id} is asked for a product or service.
   - A tap: POST /public/providers/{id}/tap { type: CHAT | CALL | WHATSAPP }.
   Fire and forget: never blocks or breaks a page. Each item counts once per visit (tab),
   owners viewing their own shop are not counted, and customers' pre-owned items and requests are left out. */

const seen = new Set<string>();
const once = (key: string) => {
  if (seen.has(key)) return false;
  seen.add(key);
  try {
    const store = sessionStorage.getItem('eclat.viewed') || '';
    if (store.split(',').includes(key)) return false;
    sessionStorage.setItem('eclat.viewed', (store ? store + ',' : '') + key);
  } catch {
    // private browsing: the in-memory set is enough
  }
  return true;
};

const isShop = (item: any) => Boolean(item?.type) && !item?.provider_id;
const counts = (item: any) => item && item.id && !item.request_type && !isPreownedSale(item);

/** Someone opened a shop, product or service (pop-up or page) */
export function countView(item: any, userId?: string | null): void {
  if (!counts(item) || isOwnItem(item, userId)) return;
  if (isShop(item)) {
    if (once('p:' + item.id)) request(`/public/providers/${encodeURIComponent(item.id)}`).catch(() => undefined);
  } else if (item.provider_id) {
    if (once('l:' + item.id)) request(`/public/listings/${encodeURIComponent(item.id)}`).catch(() => undefined);
  }
}

/** Someone tapped Chat, Call or WhatsApp for a shop or one of its listings */
export function countTap(item: any, type: 'CHAT' | 'CALL' | 'WHATSAPP'): void {
  if (!counts(item)) return;
  const providerId = item.provider_id || (isShop(item) ? item.id : null);
  if (!providerId) return;
  request(`/public/providers/${encodeURIComponent(providerId)}/tap`, 'POST', { type }).catch(() => undefined);
}
