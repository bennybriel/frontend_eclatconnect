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

/* Sharper categories proposed from what live "Others" and "Skilled Trades" shops sell
   (22 December). Each one is suggested only once an admin has added it under Categories;
   until then the shop is pointed at the closest category that exists today. */
const SPECIFIC: { category: string; fallback: string; words: RegExp }[] = [
  { category: 'Perfumes & Fragrances', fallback: 'Fashion & Beauty', words: /\b(perfumes?|fragrances?|fragnances?|body (spray|mist)|scents?|diffusers?|oud|perfume oils?)\b/i },
  { category: 'Cakes & Pastries', fallback: 'Food & Groceries', words: /\b(cakes?|cupcakes?|bak(e|er|es|ing|ery)|pastr(y|ies)|confection(ery|eries)?|chin ?chin|small chops|treats)\b/i },
  { category: 'Catering & Events', fallback: 'Food & Groceries', words: /\b(cater(er|ing)|event (planner|planning|decor)|decorat(or|ion)|party (cooking|souvenirs?)|souvenirs?)\b/i },
  { category: 'Gifts, Frames & Printing', fallback: 'Design and Print', words: /\b(frames?|gift (items?|boxes)|gifts?|customi[sz]ed|personali[sz]ed|throw pillows?|printing|branding)\b/i },
  { category: 'Jewellery & Accessories', fallback: 'Fashion & Beauty', words: /\b(jewel(le)?r(y|ies)|wrist ?watch(es)?|bracelets?|necklaces?|earrings?|shades|sunglass(es)?)\b/i },
  { category: 'Beading & Crafts', fallback: 'Skilled Trades', words: /\b(beader|beaded|beading|waist beads|crochet(s|ed|ing)?|crchets|handmade|craft(s|ed)?)\b/i },
  { category: 'Makeup & Nails', fallback: 'Fashion & Beauty', words: /\b(make-?up( artist)?|mua|nail (tech|technician)|nails|lashes|gele|brows?)\b/i },
  { category: 'Photography & Video', fallback: 'Photography', words: /\b(photograph(er|y)|photo ?shoots?|videograph(er|y)|videos?|visuals|lens|shoots?)\b/i },
  { category: 'Shoemaking', fallback: 'Skilled Trades', words: /\b(shoe ?maker|shoe ?making|cobbler|handmade foot ?wear|footwear maker)\b/i },
  { category: 'Web & Tech', fallback: 'Consulting', words: /\b(websites?|web (design|developer|development)|app (developer|development)|mobile apps?|software|coding|tech support)\b/i },
  { category: 'Academic Writing', fallback: 'Education', words: /\b(project writing|academic|siwes|it reports?|thesis|research projects?|assignments?|powerpoint)\b/i },
  { category: 'Aluminium & Welding', fallback: 'Skilled Trades', words: /\b(alumin(i)?um|welding|welder|fabricat(or|ion))\b/i },
  { category: 'Refrigeration & AC', fallback: 'Electrical', words: /\b(refrigerat(or|ion)|air ?condition(er|ing)?|a\/c|freezers?)\b/i },
  { category: 'Baby & Kids', fallback: 'Fashion & Beauty', words: /\b(baby|babies|babywears?|kids|children|pampers|diapers)\b/i },
];

// The category names the server has, learnt when the category list loads (App and Tidy shop)
let known: Set<string> | null = null;
export const rememberCategories = (names: (string | null | undefined)[]) => {
  known = new Set(names.filter(Boolean).map(n => String(n).toLowerCase()));
};
const exists = (name: string) => !known || known.has(name.toLowerCase());

/** The sharper categories, in the order Admin offers them */
export const CLEAR_CATEGORIES = SPECIFIC.map(r => r.category);

const hitsOf = (text: string, words: RegExp) => (text.match(new RegExp(words.source, 'gi')) || []).length;

// Count matches per category and take the strongest, so "perfume and drinks" goes to the larger one.
// A sharper category beats the broad one it was split from however many words match: a baker who
// also mentions snacks is Cakes & Pastries, not Food & Groceries.
function bestCategory(p: Provider, has: (name: string) => boolean): string | null {
  const text = `${p.name || ''} ${p.description || ''} ${(p as any).custom_category || ''}`;
  let best: { category: string; hits: number; within?: string } | null = null;
  for (const r of SPECIFIC) {
    const hits = hitsOf(text, r.words);
    if (!hits) continue;
    const sharp = has(r.category);
    const category = sharp ? r.category : r.fallback;
    if (!has(category)) continue;
    if (!best || hits + 0.5 > best.hits) best = { category, hits: hits + 0.5, within: sharp ? r.fallback : undefined };
  }
  for (const r of RULES) {
    const hits = hitsOf(text, r.words);
    if (hits && (!best || (hits > best.hits && best.within !== r.category))) best = { category: r.category, hits };
  }
  return best && best.category;
}

/** The category a shop's own words point to, if it is not already there */
export function suggestCategory(p: Provider): string | null {
  const now = String(p.category_name || (p as any).category || '').trim().toLowerCase();
  const best = bestCategory(p, exists);
  if (!best || best.toLowerCase() === now) return null;
  // A tailor describes fashion, but sews it: Tailoring is already the clearer place
  if (now === 'tailoring' && best === 'Fashion & Beauty') return null;
  return best;
}

/** The sharper category a shop fits, whether or not an admin has added it yet */
export function clearCategoryFor(p: Provider): string | null {
  const best = bestCategory(p, () => true);
  return best && CLEAR_CATEGORIES.includes(best) ? best : null;
}

/** Shops that sit in "Others" (or have no category), where a better home is worth a look */
export const inOthers = (p: Provider) => /^(others?|)$/i.test(String(p.category_name || (p as any).category || '').trim());

/** Business vendor or artisan, whatever the server calls it */
export const isArtisanType = (t?: string | null) => ['ARTISAN', 'PROFESSIONAL'].includes(String(t || '').toUpperCase());

/** A shop name left as the sign-up placeholder */
export const placeholderName = (name?: string | null) => /^(general user|user|new shop|my shop|test)$/i.test(String(name || '').trim());
