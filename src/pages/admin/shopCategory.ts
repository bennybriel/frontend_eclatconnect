import { Provider } from '../../types';

/* Helping admins tidy the "Others" category: from what a shop says it sells, suggest the category
   it most likely belongs in. Only a suggestion: the admin always picks and saves it. */

const RULES: { category: string; words: RegExp }[] = [
  // First: "liquid soap for washing clothes" is cleaning, not fashion (a tie goes to the earlier rule)
  { category: 'Cleaning', words: /\b(liquid soap|soaps?|detergents?|cleaning|wash(ing)?|disinfectant|bleach|laundry)\b/i },
  // Before fashion: a hairdresser who also sells wigs is a hairdresser
  { category: 'Hairdressing', words: /\b(hair ?(dresser|dressing|stylist|styling|do)?|braid(s|ing|er)?|weav(e|es|ing)|didi|cornrows?|barb(er|ers|ing)|locs)\b/i },
  {
    category: 'Fashion & Beauty',
    words:
      /\b(wears?|cloth(es|ing)?|shirts?|t-?shirts?|round ?necks?|gowns?|dress(es)?|jeans|trousers?|perfumes?|fragrance|slides?|slippers?|sandals?|shoes?|sneakers?|bags?|purses?|wrist ?watch(es)?|watches|jewel(le)?ry|beads?|scarf|scarves|hijabs?|caps?|brooch(es)?|sleeves|thrift|fashion|closet|boutique|lip ?(gloss|care|stick)|cosmetics?|make-?up|skin ?care|beauty|aesthetics?|sunglass(es)?|wigs?|lashes|nails?)\b/i,
  },
  { category: 'Food & Groceries', words: /\b(cakes?|bak(e|es|ing|ery)|snacks?|small chops|food|meals?|rice|drinks?|beverages?|juice|groceries|provisions|pastr(y|ies)|chin ?chin|yoghurt|parfait)\b/i },
  { category: 'Home & Lifestyle', words: /\b(kitchen|utensils?|household|home ?(items|essentials)|decor|bedding|curtains?|plastics?)\b/i },
  { category: 'Electronics', words: /\b(phones?|gadgets?|laptops?|chargers?|earpods?|headphones?|power ?banks?|accessories)\b/i },
];

/** The category a shop's own words point to, if it is not already there */
export function suggestCategory(p: Provider): string | null {
  const text = `${p.name || ''} ${p.description || ''}`;
  const now = String(p.category_name || (p as any).category || '').trim().toLowerCase();
  // Count matches per category and take the strongest, so "perfume and drinks" goes to the larger one
  let best: { category: string; hits: number } | null = null;
  for (const r of RULES) {
    const hits = (text.match(new RegExp(r.words.source, 'gi')) || []).length;
    if (hits && (!best || hits > best.hits)) best = { category: r.category, hits };
  }
  if (!best || best.category.toLowerCase() === now) return null;
  return best.category;
}

/** Shops that sit in "Others" (or have no category), where a better home is worth a look */
export const inOthers = (p: Provider) => /^(others?|)$/i.test(String(p.category_name || (p as any).category || '').trim());

/** Business vendor or artisan, whatever the server calls it */
export const isArtisanType = (t?: string | null) => ['ARTISAN', 'PROFESSIONAL'].includes(String(t || '').toUpperCase());

/** A shop name left as the sign-up placeholder */
export const placeholderName = (name?: string | null) => /^(general user|user|new shop|my shop|test)$/i.test(String(name || '').trim());
