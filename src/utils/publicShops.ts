import { request } from '../api/client';
import { noteRemoteField } from './remote';

/* The live server returns at most 100 rows per list call (newest first) and ignores page, size,
   limit, offset and provider_id. On 20 December 2026 there were 114 approved shops, so the
   oldest fell off the site. Until the server pages its lists (docs/BACKEND-NOTE-PART10.md):

   - shops are loaded per type (BUSINESS, ARTISAN), listings per kind (PRODUCT, SERVICE, PROJECT);
   - if a piece still comes back full (100), it is loaded again one category at a time and the
     pieces are joined, so nothing is lost while the marketplace grows. */

const CAP = 100;
const asList = (d: any): any[] => (Array.isArray(d) ? d : d?.content || d?.items || d?.data || []);

let categoryIds: Promise<string[]> | null = null;
const loadCategoryIds = (): Promise<string[]> => {
  if (!categoryIds) {
    categoryIds = request<any>('/public/categories')
      .then(d => asList(d).map((c: any) => c?.id).filter(Boolean))
      .catch(() => {
        categoryIds = null;
        return [];
      });
  }
  return categoryIds;
};

const uniqueById = (rows: any[]): any[] => {
  const seen = new Set<string>();
  return rows.filter(r => r && r.id && !seen.has(r.id) && seen.add(r.id));
};

/** One list call; when it is full and no category was asked for, every category is loaded too */
async function loadWhole(path: string, params: URLSearchParams): Promise<any[]> {
  const first = asList(await request<any>(`${path}?${params.toString()}`));
  if (first.length < CAP || params.get('category_id')) return first;
  const ids = await loadCategoryIds();
  const parts = await Promise.all(
    ids.map(id => {
      const p = new URLSearchParams(params);
      p.set('category_id', id);
      return request<any>(`${path}?${p.toString()}`).then(asList).catch(() => []);
    }),
  );
  return uniqueById([...first, ...parts.flat()]);
}

/** Approved shops of one type (BUSINESS or ARTISAN), with any extra filters (q, category_id) */
export async function publicShops(type: 'BUSINESS' | 'ARTISAN', params?: URLSearchParams): Promise<any[]> {
  const p = new URLSearchParams(params);
  p.set('type', type);
  const list = await loadWhole('/public/providers', p);
  noteRemoteField(list);
  return list;
}

/** All approved shops: businesses and artisans together, each shop once */
export async function allPublicShops(params?: URLSearchParams): Promise<any[]> {
  const [biz, art] = await Promise.all([
    publicShops('BUSINESS', params).catch(() => []),
    publicShops('ARTISAN', params).catch(() => []),
  ]);
  return uniqueById([...biz, ...art]);
}

/** Published listings of one kind (PRODUCT, SERVICE or PROJECT), with any extra filters */
export async function publicListings(kind: 'PRODUCT' | 'SERVICE' | 'PROJECT', params?: URLSearchParams): Promise<any[]> {
  const p = new URLSearchParams(params);
  p.set('kind', kind);
  return loadWhole('/public/listings', p);
}

/** Every published listing: products, services and past work, each once */
export async function allPublicListings(params?: URLSearchParams): Promise<any[]> {
  const parts = await Promise.all((['PRODUCT', 'SERVICE', 'PROJECT'] as const).map(k => publicListings(k, params).catch(() => [])));
  return uniqueById(parts.flat());
}
