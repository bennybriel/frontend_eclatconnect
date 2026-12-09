/* Home page variety: one shop with ten photos of shoes must not fill a whole row.
   Items are dealt out like cards, one from each shop in turn, and the shop order changes on
   every visit, so people see different shops (and different kinds of things) each time. */

/** A small seeded random number source, so one visit keeps one order while it re-renders */
export function seededRandom(seed: number) {
  let s = Math.floor(seed * 2147483646) + 1;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function shuffle<T>(list: T[], rand: () => number): T[] {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Who an item belongs to: its shop, else its seller's name, else itself */
export const shopKeyOf = (item: any): string =>
  String(
    item.provider_id ||
      (item.kind === 'BUSINESS' || item.kind === 'ARTISAN' ? item.id : '') ||
      item.user_id ||
      item.customer_id ||
      (item.provider_name ? `n:${String(item.provider_name).trim().toLowerCase()}` : '') ||
      item.id
  );

/**
 * Deals items out one shop at a time (shops in random order, each shop's own items in random
 * order), so the first cards come from as many different shops as possible.
 */
export function mixByShop<T>(items: T[], rand: () => number, keyOf: (item: T) => string = shopKeyOf): T[] {
  const groups = new Map<string, T[]>();
  items.forEach(it => {
    const k = keyOf(it);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(it);
  });
  const queues = shuffle(Array.from(groups.values()), rand).map(g => shuffle(g, rand));
  const out: T[] = [];
  let left = items.length;
  while (left > 0) {
    for (const q of queues) {
      const next = q.shift();
      if (next !== undefined) {
        out.push(next);
        left -= 1;
      }
    }
  }
  return out;
}

/** How many different shops a list comes from */
export const shopCount = (items: any[]) => new Set(items.map(shopKeyOf)).size;

/**
 * A mixed row across sections: the first card from one category, the next from another, and so
 * on, never two from the same shop while another shop still has something to show.
 */
export function mixAcross<T>(sections: T[][], max: number, keyOf: (item: T) => string = shopKeyOf as any): T[] {
  const queues = sections.map(s => s.slice());
  const out: T[] = [];
  const usedShops = new Set<string>();
  // First pass: one per category, skipping shops already shown
  let progress = true;
  while (out.length < max && progress) {
    progress = false;
    for (const q of queues) {
      if (out.length >= max) break;
      const i = q.findIndex(it => !usedShops.has(keyOf(it)));
      if (i >= 0) {
        const [it] = q.splice(i, 1);
        usedShops.add(keyOf(it));
        out.push(it);
        progress = true;
      }
    }
  }
  // Too few shops to fill the row: allow repeats, still one category at a time
  progress = true;
  while (out.length < max && progress) {
    progress = false;
    for (const q of queues) {
      if (out.length >= max) break;
      const it = q.shift();
      if (it !== undefined) {
        out.push(it);
        progress = true;
      }
    }
  }
  return out;
}
