import { request } from '../api/client';
import type { Category } from '../types';

/**
 * The server has several copies of some categories ("Fashion" and "Fashion & Beauty", three
 * "Electronics", four "Others"...). Vendors are told about a request only when it is in their
 * exact category, and shops mostly sit in one copy while the request form offered another, so a
 * T-shirt request under "Fashion" never reached the 11 shops under "Fashion & Beauty".
 *
 * shopCategoryFor() sends a request to the copy most shops actually use. It works it out from
 * live data (no fixed ids), so it keeps working when categories are merged on the server.
 */

// Words that make two category names the same family
const FAMILY: [RegExp, string][] = [
  [/fashion|beauty|cloth|wear|tailor/i, 'fashion'],
  [/food|grocer/i, 'food'],
  [/transport|delivery|logistic/i, 'transport'],
  [/electronic|gadget/i, 'electronics'],
  [/^others?$/i, 'others'],
];
const familyOf = (name: string): string => {
  const n = (name || '').trim();
  for (const [re, key] of FAMILY) if (re.test(n)) return key;
  return n.toLowerCase();
};

let shopCounts: Promise<Map<string, number>> | null = null;
const loadShopCounts = (): Promise<Map<string, number>> => {
  if (!shopCounts) {
    shopCounts = request<any>('/public/providers?size=500')
      .then(d => {
        const list: any[] = Array.isArray(d) ? d : d?.content || d?.items || [];
        const m = new Map<string, number>();
        for (const p of list) if (p?.category_id) m.set(p.category_id, (m.get(p.category_id) || 0) + 1);
        return m;
      })
      .catch(() => {
        shopCounts = null; // try again next time
        return new Map<string, number>();
      });
  }
  return shopCounts;
};

/** Start loading early (when the form opens), so posting is not slowed down */
export const preloadShopCategories = (): void => {
  void loadShopCounts();
};

/**
 * The category id to post a request under: the same family as the one picked, the copy with
 * the most shops. Tailoring stays Tailoring (a service family of its own) because only exact
 * name families are joined. If nothing is known, the picked id is kept.
 */
export const shopCategoryFor = async (pickedId: string, categories: Category[]): Promise<string> => {
  const picked = categories.find(c => c.id === pickedId);
  if (!picked) return pickedId;
  const fam = familyOf(picked.name);
  if (fam === 'fashion' && /tailor/i.test(picked.name)) return pickedId;
  const counts = await loadShopCounts();
  let best = pickedId;
  let bestCount = counts.get(pickedId) || 0;
  for (const c of categories) {
    if (c.id === pickedId || familyOf(c.name) !== fam || /tailor/i.test(c.name)) continue;
    const n = counts.get(c.id) || 0;
    if (n > bestCount) {
      best = c.id;
      bestCount = n;
    }
  }
  return best;
};
