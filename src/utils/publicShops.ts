import { request } from '../api/client';

/* The server sends at most 100 shops per call (newest first). With 107 approved shops on
   20 December 2026, the oldest ones fell off the Businesses and Artisans pages.
   Asking for businesses and artisans separately gets each list whole (until either passes 100:
   the server then needs paging, see docs/BACKEND-NOTE-PART10.md). */

const asList = (d: any): any[] => (Array.isArray(d) ? d : d?.content || d?.items || d?.data || []);

/** Approved shops of one type (BUSINESS or ARTISAN), with any extra filters (q, category_id) */
export async function publicShops(type: 'BUSINESS' | 'ARTISAN', params?: URLSearchParams): Promise<any[]> {
  const p = new URLSearchParams(params);
  p.set('type', type);
  return asList(await request<any>(`/public/providers?${p.toString()}`));
}

/** All approved shops: businesses and artisans together, each shop once */
export async function allPublicShops(params?: URLSearchParams): Promise<any[]> {
  const [biz, art] = await Promise.all([
    publicShops('BUSINESS', params).catch(() => []),
    publicShops('ARTISAN', params).catch(() => []),
  ]);
  const seen = new Set<string>();
  return [...biz, ...art].filter(s => s && s.id && !seen.has(s.id) && seen.add(s.id));
}
