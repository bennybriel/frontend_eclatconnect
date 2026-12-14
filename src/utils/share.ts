import { buildUrl, listingPath, pathFor, sectionPageFor, shopPath } from '../routing';
import { isRequestItem } from './trust';

/** The page address of an item: /shop/<id> for a business or artisan, /listing/<id> for a
   product, service or project, and the section with ?open=<id> for requests and pre-owned sales */
export const itemPath = (item: any): string => {
  if (item?.id == null) return pathFor(sectionPageFor(item));
  if (item.type === 'BUSINESS' || item.type === 'PROFESSIONAL') return shopPath(item.id);
  if (isRequestItem(item)) return buildUrl(pathFor(sectionPageFor(item)), { open: String(item.id) });
  return listingPath(item.id);
};

/** The full public address of an item, to share */
export const listingUrl = (item: any): string => `${window.location.origin}${itemPath(item)}`;

const listingName = (item: any): string => item?.name || item?.title || 'this listing';

const naira = (v: any): string => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? `₦${Math.round(n).toLocaleString('en-NG')}` : '';
};
const areaOf = (item: any): string => {
  const a = String(item?.location_area || item?.provider_location || item?.area || item?.location || '').trim();
  return a && a.toLowerCase() !== 'ogbomoso' ? a : 'Ogbomoso';
};

/**
 * What a shared link says, by what is shared (the link preview, built by og.js on the server,
 * says the same):
 *   request    "Someone in Aroje needs: White T shirt (budget ₦3,000). Can you help? ..."
 *   for sale   "For sale in Under G: Milo, ₦7,000. ..."
 *   shop       "Ruby Beauty Studio, a Fashion & Beauty shop in Stadium Road. ..."
 *   listing    "Baggy jeans, ₦20,000 from F&A wEARS. ..."
 */
export const shareMessage = (item: any): string => {
  const name = listingName(item);
  if (isRequestItem(item)) {
    if (item.request_type === 'PREOWNED_SALE') {
      const price = naira(item.budget ?? item.price);
      return `For sale in ${areaOf(item)}: ${name}${price ? `, ${price}` : ''}. See the photos and chat with the seller on ECLAT CONNECT`;
    }
    const budget = naira(item.budget);
    const verb = item.request_type === 'SERVICE' ? 'is looking for' : 'needs';
    return `Someone in ${areaOf(item)} ${verb}: ${name}${budget ? ` (budget ${budget})` : ''}. Can you help? Send them a quote on ECLAT CONNECT`;
  }
  if (item?.type === 'BUSINESS' || item?.type === 'PROFESSIONAL') {
    const cat = item.category_name || item.category || item.custom_category || '';
    const what = item.type === 'PROFESSIONAL' ? (cat ? `a ${cat} artisan` : 'an artisan') : cat ? `a ${cat} shop` : 'a local shop';
    return `${name}, ${what} in ${areaOf(item)}. See ${item.type === 'PROFESSIONAL' ? 'their work' : 'their products and prices'} and chat with them on ECLAT CONNECT`;
  }
  const price = naira(item?.price);
  const seller = item?.provider_name || item?.provider?.name || '';
  return `${name}${price ? `, ${price}` : ''}${seller ? ` from ${seller}` : ''}. See it on ECLAT CONNECT`;
};

/** A WhatsApp link that opens a chat picker with the item's description and address filled in */
export const whatsappShareUrl = (item: any): string => {
  const text = `${shareMessage(item)}: ${listingUrl(item)}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
};

/** Copies text, with a fallback for older phone browsers; resolves true when it worked */
export const copyText = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the older method
  }
  try {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(area);
    return ok;
  } catch {
    return false;
  }
};

/**
 * Shares a listing: the phone's own share sheet where available (WhatsApp, Instagram, SMS…),
 * otherwise copies the link. Resolves 'shared', 'copied' or 'failed'.
 */
export const shareListing = async (item: any): Promise<'shared' | 'copied' | 'failed'> => {
  const url = listingUrl(item);
  const nav = navigator as Navigator & { share?: (data: ShareData) => Promise<void> };
  if (typeof nav.share === 'function') {
    try {
      await nav.share({ title: listingName(item), text: shareMessage(item), url });
      return 'shared';
    } catch (err: any) {
      // The visitor closed the share sheet: nothing else to do
      if (err?.name === 'AbortError') return 'shared';
    }
  }
  return (await copyText(url)) ? 'copied' : 'failed';
};
