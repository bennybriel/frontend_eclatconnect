/* What can be saved to favourites (checked on the live server, 11 December): the server ties a
   saved item to a listing (a product, service or past work). Shops and items posted as requests
   (pre-owned sales, wanted posts) are refused with a 409, so their hearts are hidden until the
   server supports them (backend note part 6). */
export function canSaveFavourite(item: any): boolean {
  if (!item) return false;
  if (item.request_type || item.budget !== undefined && item.price === undefined && !item.kind) return false; // a request
  if (item.type === 'BUSINESS' || item.type === 'PROFESSIONAL') return false; // a shop or artisan profile
  if (item.item_id && item.listing_id === null) return false;
  return true;
}
