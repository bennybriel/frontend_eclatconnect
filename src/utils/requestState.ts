/* When a request's need was met. The server marks it FULFILLED (or the owner closes it);
   a pre-owned item for sale can also be set to SOLD by its seller. */

const DONE = ['FULFILLED', 'FOUND', 'COMPLETED', 'CLOSED'];

/** The owner marked it found or closed, or the item sold */
export const isMet = (r: { status?: unknown; availability_status?: unknown }) =>
  DONE.includes(String(r.status || '').toUpperCase()) || String(r.availability_status || '').toUpperCase() === 'SOLD';

/** A pre-owned item whose sale was completed shows as Sold, never as still for sale */
export function soldIfMet<T extends { status?: unknown; availability_status?: unknown; request_type?: unknown }>(r: T): T {
  if (r && r.request_type === 'PREOWNED_SALE' && DONE.includes(String(r.status || '').toUpperCase())) {
    return { ...r, availability_status: 'SOLD' };
  }
  return r;
}
