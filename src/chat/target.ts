import { isPreownedSale } from '../utils/trust';
import { StartChat } from './types';

/* Who a "Chat now" button talks to, for any item the marketplace shows:
   a listing, a provider (business or artisan) or a pre-owned sale. */

/** The chat to start or reopen about this item */
export function chatTargetFor(item: any): StartChat {
  if (isPreownedSale(item)) {
    return { about_type: 'REQUEST', about_id: item.id, recipient_id: item.customer_id || item.user_id || null };
  }
  const providerId = item.provider_id || (item.type ? item.id : null);
  return { about_type: item.type ? 'PROVIDER' : 'LISTING', about_id: item.id, provider_id: providerId };
}

/** True when the signed-in person posted this item themselves (no chatting with yourself) */
export function isOwnItem(item: any, userId?: string | null): boolean {
  if (!userId || !item) return false;
  return item.owner_id === userId || item.user_id === userId || item.customer_id === userId;
}

/** Who is on the other side, for the button label: "Chat with the seller" */
export function chatWho(item: any): string {
  if (item?.type === 'PROFESSIONAL' || item?.type === 'ARTISAN') return 'artisan';
  if (item?.type === 'BUSINESS') return 'business';
  if (isPreownedSale(item)) return 'seller';
  return 'seller';
}
