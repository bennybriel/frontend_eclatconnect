import { Provider } from '../types';

/* Some accounts have more than one provider profile on the server (for example after an admin
   changed the account's role, a second PENDING profile was created next to the APPROVED one).
   The app shows the first profile, so put the one that matters first: approved and visible,
   then approved, then the furthest along in review, newest first within each. */

const RANK: Record<string, number> = { APPROVED: 0, MORE_INFO: 2, PENDING: 3, DRAFT: 4, SUSPENDED: 5, REJECTED: 6 };

const rank = (p: Provider) => {
  const base = RANK[String(p.status)] ?? 7;
  return p.status === 'APPROVED' && p.active === false ? 1 : base;
};

export function sortMyProviders(list: Provider[] | null | undefined): Provider[] {
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => rank(a) - rank(b) || (Date.parse(String(b.created_at)) || 0) - (Date.parse(String(a.created_at)) || 0));
}

/**
 * Admin lists: one row per shop. The server holds copies of the same shop (same owner, same
 * name and type), made when the dashboard created a shop before it knew one existed. Each group
 * shows its most important copy (approved first, then newest) with the number of copies.
 */
export function collapseCopies(list: Provider[]): { provider: Provider; copies: Provider[] }[] {
  const groups = new Map<string, Provider[]>();
  for (const p of list) {
    const x = p as Provider & Record<string, any>;
    const owner = x.owner_id || x.user_id || x.owner_email;
    const key = owner ? `${owner}|${(p.name || '').trim().toLowerCase()}|${p.type || ''}` : `id|${p.id}`;
    const g = groups.get(key);
    if (g) g.push(p);
    else groups.set(key, [p]);
  }
  return [...groups.values()].map(g => {
    const sorted = sortMyProviders(g);
    return { provider: sorted[0], copies: sorted.slice(1) };
  });
}

/**
 * Public lists (home page, Businesses, Artisans): one card per shop. Until the server stops
 * returning copies, records with the same name, type and phone are one shop; the copy with
 * the most to show wins (verified, reviews, listings, photo, description, category, area).
 */
export function dedupePublicShops<T extends Record<string, any>>(list: T[] | null | undefined, listingCounts: Record<string, number> = {}): T[] {
  if (!Array.isArray(list)) return [];
  const score = (p: T) =>
    (p.verified ? 1000 : 0) +
    Number(p.review_count || 0) * 50 +
    Number(listingCounts[p.id] || 0) * 40 +
    (p.image_url ? 20 : 0) +
    Math.min(String(p.description || '').trim().length, 400) / 40 +
    (p.category_id || p.category || p.custom_category ? 5 : 0) +
    (p.location_area || p.location_id ? 5 : 0);
  const best = new Map<string, T>();
  const order: string[] = [];
  for (const p of list) {
    const phone = String(p.phone || '').replace(/\D/g, '').slice(-10);
    const key = `${String(p.name || '').trim().toLowerCase()}|${p.type || ''}|${phone}`;
    const cur = best.get(key);
    if (!cur) {
      best.set(key, p);
      order.push(key);
    } else if (score(p) > score(cur)) best.set(key, p);
  }
  return order.map(k => best.get(k)!);
}
