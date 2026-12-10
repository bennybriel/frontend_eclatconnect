import { Location } from '../types';

/* One entry per Ogbomoso area, everywhere in the app.

   The server's area list has the same area more than once ("Under G" twice, "Adenike" twice,
   "LAUTECH Campus" and "LAUTECH Campus / College", "General Hospital Area" and "Isale
   General"), and shops are saved under either copy. So:
   - every picker shows each area once (the copy kept is the oldest, so it stays stable);
   - a shop saved under any copy belongs to that one area, for filters and for display;
   - a form opened on a shop saved under a copy shows the kept area, and saving moves the shop
     to it, so the copies empty out over time.
   When the server merges the copies, this keeps working with nothing left to merge. */

/** Names that mean the same place, all lower case: written form -> the name to show */
const SAME_PLACE: Record<string, string> = {
  'lautech campus / college': 'LAUTECH Campus',
  'lautech campus/college': 'LAUTECH Campus',
  'lautech college': 'LAUTECH Campus',
  'general hospital area': 'Isale General',
  'general hospital': 'Isale General',
  'under-g': 'Under G',
  'underg': 'Under G',
  'orita naira': 'Orita Nairabet',
};

const norm = (s?: string | null) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();

/** "LAUTECH Campus / College" -> "LAUTECH Campus"; unknown names are returned tidied */
export function areaName(raw?: string | null): string {
  const n = norm(raw);
  if (!n) return '';
  return SAME_PLACE[n] || String(raw).trim().replace(/\s+/g, ' ');
}

const areaKey = (raw?: string | null) => norm(areaName(raw));

// Filled by tidyLocations: every server id -> the kept id, and the kept id -> all its ids
let keptOf: Record<string, string> = {};
let idsOf: Record<string, string[]> = {};
let nameOf: Record<string, string> = {};

/** One entry per area, A to Z, using the oldest copy's id. Also records which ids are copies. */
export function tidyLocations(list: Location[] | null | undefined): Location[] {
  const rows = (Array.isArray(list) ? list : []).filter(l => l && l.id && l.area && l.active !== false);
  const groups = new Map<string, (Location & { created_at?: string })[]>();
  rows.forEach(l => {
    const k = areaKey(l.area);
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k)!.push(l);
  });
  const out: Location[] = [];
  const nextKept: Record<string, string> = {};
  const nextIds: Record<string, string[]> = {};
  const nextName: Record<string, string> = {};
  groups.forEach(copies => {
    const sorted = copies.slice().sort((a, b) => {
      // Prefer the copy whose own name is already the clean one, then the oldest
      const ca = norm(a.area) === areaKey(a.area) ? 0 : 1;
      const cb = norm(b.area) === areaKey(b.area) ? 0 : 1;
      if (ca !== cb) return ca - cb;
      return String((a as any).created_at || '').localeCompare(String((b as any).created_at || ''));
    });
    const kept = sorted[0];
    const name = areaName(kept.area);
    out.push({ ...kept, area: name });
    nextIds[kept.id] = sorted.map(c => c.id);
    nextName[kept.id] = name;
    sorted.forEach(c => {
      nextKept[c.id] = kept.id;
      nextName[c.id] = name;
    });
  });
  keptOf = nextKept;
  idsOf = nextIds;
  nameOf = nextName;
  return out.sort((a, b) => a.area.localeCompare(b.area));
}

/** The kept id for any copy (or the id itself when it is not a known copy) */
export const keptLocationId = (id?: string | null): string => (id ? keptOf[id] || id : '');

/** Every server id that means this area */
export const locationIdsFor = (id?: string | null): string[] => {
  if (!id) return [];
  const kept = keptLocationId(id);
  return idsOf[kept] || [kept];
};

/** The clean area name for an id, or '' */
export const locationName = (id?: string | null): string => (id ? nameOf[id] || '' : '');

/** Is this shop, listing or request in the chosen area (by any of the area's ids, or by name)? */
export function inArea(item: any, locationId: string): boolean {
  if (!locationId) return true;
  const ids = locationIdsFor(locationId);
  if (item?.location_id && ids.includes(item.location_id)) return true;
  const want = norm(locationName(locationId));
  const has = areaKey(item?.location_area || item?.area || '') || norm(placeOf(item).area);
  return Boolean(want && has && has === want);
}

/**
 * A Google Maps link for a place in Ogbomoso: the shop's own landmark first (it is the most
 * exact), then its area. Opens the Maps app on phones.
 */
export function mapLink(parts: { landmark?: string | null; address?: string | null; area?: string | null; name?: string | null }): string {
  const area = areaName(parts.area);
  const bits = [parts.landmark, parts.address, area]
    .map(s => String(s || '').trim())
    .filter(Boolean)
    .filter((s, i, arr) => arr.findIndex(x => x.toLowerCase() === s.toLowerCase()) === i)
    // "Opposite the mosque, Under G" already names the area: do not add it again
    .filter((s, i, arr) => !(s === area && arr.some((x, j) => j !== i && x.toLowerCase().includes(area.toLowerCase()))));
  if (!bits.length) return '';
  const q = [...bits, 'Ogbomoso', 'Oyo State', 'Nigeria'].join(', ');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

/** Every area name the app knows, lower case: the server's list plus the names above */
const knownArea = (s: string) => {
  const k = areaKey(s);
  return Boolean(k) && (Object.values(nameOf).some(n => norm(n) === k) || Object.values(SAME_PLACE).some(n => norm(n) === k));
};

/**
 * Where something is, for display: its area (from the area picker), and the address the owner
 * typed, but only when the address adds something. Old forms saved "Under G, Ogbomoso" or
 * "Under G / LAUTECH, Ogbomoso" as a default whatever area was chosen; that text is dropped
 * when it names a different area, so a shop in Takie Square no longer reads "Under G".
 */
export function placeOf(item: any): { area: string; address: string; line: string } {
  let area = areaName(item?.location_area) || locationName(item?.location_id);
  let raw = String(item?.location || '').trim();
  // Already a display line ("Isale General · behind Jesus house"): keep only the address part
  if (raw.includes(' · ')) {
    const parts = raw.split(' · ').map(x => x.trim());
    if (!area && knownArea(parts[0])) area = areaName(parts[0]);
    if (areaKey(parts[0]) === areaKey(area)) raw = parts.slice(1).join(' · ');
  }
  const cleaned = raw
    .replace(/\s*\/\s*LAUTECH\s*,?\s*Ogbomos?h?o\s*$/i, '')
    .replace(/\s*,?\s*Ogbomos?h?o\s*$/i, '')
    .trim();
  let address = cleaned;
  if (!cleaned || norm(cleaned) === 'ogbomoso') address = '';
  else if (area && areaKey(cleaned) === areaKey(area)) address = '';
  else if (area && knownArea(cleaned)) address = ''; // a default naming another area
  if (!area && cleaned && knownArea(cleaned)) {
    area = areaName(cleaned);
    address = '';
  }
  const line = [area, address].filter(Boolean).join(' · ') || 'Ogbomoso';
  return { area, address, line };
}

/**
 * The address text to save with a listing, shop or request: what the owner typed when it says
 * something real, else the chosen area ("Takie Square, Ogbomoso"). Never an old default that
 * names another area.
 */
export function addressToSave(locationId: string | null | undefined, typed?: string | null): string {
  const area = locationName(keptLocationId(locationId));
  const t = String(typed || '').trim();
  const p = placeOf({ location_area: area, location: t });
  if (p.address) return t;
  return area ? `${area}, Ogbomoso` : 'Ogbomoso';
}
