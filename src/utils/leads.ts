import { request } from '../api/client';
import { isPreownedSale } from './trust';
import { countTap } from './insights';

/* Lead counting: when someone taps Chat or Call on a shop or listing, tell the server
   (POST /whatsapp/track-click) so sellers can later see how many people contacted them.
   Fire and forget: it never blocks or breaks the button. Pre-owned items from customers are not counted. */
export function trackContact(item: any, action: 'CHAT' | 'CALL'): void {
  if (!item || isPreownedSale(item)) return;
  const isProvider = Boolean(item.type) && !item.provider_id;
  const providerId = item.provider_id || (isProvider ? item.id : null);
  if (!providerId) return;
  const body = {
    provider_id: providerId,
    listing_id: isProvider ? null : item.id,
    action,
    channel: action === 'CALL' ? 'IN_APP_CALL' : 'IN_APP_CHAT',
    source: typeof window !== 'undefined' ? window.location.pathname : '',
  };
  request('/whatsapp/track-click', 'POST', body).catch(() => undefined);
  // The shop's own Insights count (vendor dashboard)
  countTap(item, action);
}
