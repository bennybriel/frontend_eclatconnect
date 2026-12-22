/**
 * Routing: every page of the app has its own web address.
 *
 * ECLAT CONNECT is a single-page application (SPA): the browser loads index.html once and React
 * swaps the page content without reloading. "Single page" describes how the app is delivered, not
 * how many addresses it has. Each screen should still have its own URL, so that:
 *   - links can be shared (a WhatsApp link to /artisans?q=tailor opens Artisans, not the home page),
 *   - refresh and the browser's Back and Forward buttons work as people expect,
 *   - search engines can index the sections (/businesses, /services, ...).
 *
 * This module is the single source of truth for those addresses. The app still names pages with
 * the same strings it always used ('Businesses', 'Post What I Need', ...); routing turns a page
 * name into a path and a path back into a page name, using the browser's History API
 * (pushState / popstate). No page reload happens, which keeps the SPA speed.
 *
 * The server must answer every unknown path with index.html so a shared deep link loads the app.
 * nginx.conf already does this with `try_files $uri $uri/ /index.html;`, and Vite's dev server does
 * the same, so no server change is needed.
 */

import type { MouseEvent as ReactMouseEvent } from 'react';

export const NOT_FOUND = 'Not Found';

interface RouteDef {
  /** The page name the app uses internally */
  page: string;
  /** The canonical address */
  path: string;
  /** Older or alternative addresses that should open the same page */
  aliases?: string[];
  /** Browser tab title; the home page uses the full site title */
  title: string;
  /** Search engines: the title and description Google shows for public pages */
  seoTitle?: string;
  description?: string;
  /** Private or personal pages that search engines should not list */
  noindex?: boolean;
}

const ROUTES: RouteDef[] = [
  { page: 'Home', path: '/', title: '' },

  // Marketplace sections
  { page: 'Businesses', path: '/businesses', title: 'Businesses', seoTitle: 'Businesses and shops in Ogbomoso and LAUTECH', description: 'Find shops and businesses near LAUTECH and across Ogbomoso: phones, fashion, food, printing and more. See prices, chat in the app and call sellers.' },
  { page: 'Products', path: '/products', title: 'Products', seoTitle: 'Buy products in Ogbomoso and LAUTECH', description: 'Products from local shops around LAUTECH and Ogbomoso, with prices and areas. Chat with the seller in the app before you buy.' },
  { page: 'Artisans', path: '/artisans', aliases: ['/professionals'], title: 'Artisans', seoTitle: 'Artisans in Ogbomoso and LAUTECH: tailors, plumbers, repairers', description: 'Hire skilled artisans near LAUTECH and in Ogbomoso: tailors, hair stylists, plumbers, electricians, phone and laptop repairers. See past work and chat in the app.' },
  { page: 'Services', path: '/services', title: 'Services', seoTitle: 'Everyday services in Ogbomoso and LAUTECH', description: 'Laundry, repairs, printing, cleaning, beauty and more near LAUTECH and in Ogbomoso. Compare providers and chat in the app.' },
  { page: 'Pre-owned', path: '/pre-owned', aliases: ['/used-items', '/used'], title: 'Used items', seoTitle: 'Used items for sale in Ogbomoso and LAUTECH', description: 'Used phones, laptops, furniture and more from students and residents around LAUTECH and Ogbomoso. Chat with the seller in the app.' },
  { page: 'Remote Work', path: '/remote-work', aliases: ['/remote', '/online', '/freelancers', '/work-online'], title: 'Remote work', seoTitle: 'Hire freelancers online: web developers, designers, writers', description: 'Web developers, graphic designers, writers, video editors and tutors from LAUTECH and Ogbomoso who take jobs online. Agree the job and get the work in the ECLAT CONNECT chat.' },
  { page: 'Requests', path: '/requests', title: 'Requests', seoTitle: 'What people need in Ogbomoso and LAUTECH', description: 'Open requests from customers around LAUTECH and Ogbomoso. Businesses and artisans reply with quotes.' },

  // Posting and selling
  { page: 'Post What I Need', path: '/post', title: 'Post what I need', description: 'Tell local businesses and artisans in Ogbomoso what you need. They reply with quotes, and you choose.' },
  { page: 'Post Product Request', path: '/post/product', title: 'Request a product', noindex: true },
  { page: 'Post Service Request', path: '/post/service', title: 'Request a service', noindex: true },
  { page: 'Post Pre-owned Request', path: '/post/pre-owned', title: 'Request a used item', noindex: true },
  { page: 'Sell Pre-owned Item', path: '/sell', title: 'Sell a used item', noindex: true },

  // Account
  { page: 'Auth', path: '/sign-in', aliases: ['/login', '/signin', '/join', '/sign-up', '/signup'], title: 'Sign in', noindex: true },
  { page: 'Account', path: '/account', title: 'My account', noindex: true },
  { page: 'My Requests', path: '/account/requests', title: 'My requests', noindex: true },
  { page: 'Responses', path: '/account/offers', title: 'Offers on my requests', noindex: true },
  { page: 'My Reviews', path: '/account/reviews', title: 'My reviews', noindex: true },
  { page: 'Favourites', path: '/saved', aliases: ['/favourites', '/favorites'], title: 'Saved', noindex: true },
  { page: 'Notifications', path: '/notifications', title: 'Notifications', noindex: true },
  { page: 'Messages', path: '/messages', aliases: ['/inbox', '/chat'], title: 'Messages', noindex: true },

  // Providers
  { page: 'Provider Application', path: '/list-your-business', title: 'List your business free', seoTitle: 'List your business or skill free in Ogbomoso', description: 'Businesses and artisans around LAUTECH and Ogbomoso: get a free shop page, show your prices and past work, and get customer requests.' },
  { page: 'Vendor Workspace', path: '/workspace', aliases: ['/vendor'], title: 'My workspace', noindex: true },
  { page: 'New Listing', path: '/workspace/new-listing', title: 'New listing', noindex: true },

  { page: 'Rewards', path: '/rewards', aliases: ['/points', '/connect-points'], title: 'Connect Points', noindex: true },

  // Ambassador programme (not in the public menus: shared by link, and in the menu for ambassadors)
  { page: 'Ambassador', path: '/ambassador', aliases: ['/ambassadors'], title: 'Ambassador programme', noindex: true },

  // Admin
  { page: 'Admin', path: '/admin', title: 'Admin', noindex: true },

  // Legal
  { page: 'Privacy Policy', path: '/privacy-policy', aliases: ['/privacy'], title: 'Privacy policy', description: 'How ECLAT CONNECT collects, uses and protects your information.' },
  { page: 'Terms of Service', path: '/terms-of-service', aliases: ['/terms'], title: 'Terms of service', description: 'The terms for using ECLAT CONNECT, the LAUTECH and Ogbomoso marketplace.' },
];

/** Page names that are other names for a page above */
const PAGE_ALIASES: Record<string, string> = {
  Professionals: 'Artisans',
  'Vendor Dashboard': 'Vendor Workspace',
};

const SITE_TITLE = 'ECLAT CONNECT — LAUTECH & Ogbomoso Local Marketplace';

/** Lower-case, no trailing slash (except the root), no ".html" */
const normalisePath = (pathname: string): string => {
  let p = (pathname || '/').toLowerCase().replace(/\.html$/, '');
  if (p.length > 1) p = p.replace(/\/+$/, '');
  return p || '/';
};

const routeForPage = (page: string): RouteDef | undefined => {
  const name = PAGE_ALIASES[page] || page;
  return ROUTES.find(r => r.page === name);
};

/** The address for a page name, e.g. 'Businesses' -> '/businesses' */
export const pathFor = (page: string): string => routeForPage(page)?.path ?? '/';

/* Pages with an id in their address: a shop (/shop/<id>) and a listing (/listing/<id>).
   Each has its own shareable link, like a page of the shop's own website. */
const DYNAMIC: { page: string; prefix: string; title: string }[] = [
  { page: 'Shop', prefix: '/shop/', title: 'Shop' },
  { page: 'Listing', prefix: '/listing/', title: 'Listing' },
];

/** True for pages whose address holds an id (they set their own tab title) */
export const isDynamicPage = (page: string): boolean => DYNAMIC.some(d => d.page === page);

/** /shop/<id> for a business or artisan */
export const shopPath = (id: string | number): string => `/shop/${encodeURIComponent(String(id))}`;

/** /listing/<id> for a product, service or project */
export const listingPath = (id: string | number): string => `/listing/${encodeURIComponent(String(id))}`;

/** The id in the current address, for /shop/<id> and /listing/<id> */
export const routeId = (pathname: string = window.location.pathname): string => {
  const d = DYNAMIC.find(x => pathname.toLowerCase().startsWith(x.prefix));
  if (!d) return '';
  try {
    return decodeURIComponent(pathname.slice(d.prefix.length).replace(/\/+$/, ''));
  } catch {
    return pathname.slice(d.prefix.length).replace(/\/+$/, '');
  }
};

/** The page name for an address, e.g. '/businesses' -> 'Businesses'; unknown addresses -> NOT_FOUND */
export const pageFor = (pathname: string): string => {
  const p = normalisePath(pathname);
  const match = ROUTES.find(r => r.path === p || r.aliases?.includes(p));
  if (match) return match.page;
  const dynamic = DYNAMIC.find(d => p.startsWith(d.prefix) && p.length > d.prefix.length);
  return dynamic ? dynamic.page : NOT_FOUND;
};

/** The browser tab title for a page */
export const titleFor = (page: string): string => {
  if (page === NOT_FOUND) return `Page not found · ECLAT CONNECT`;
  const dynamic = DYNAMIC.find(d => d.page === page);
  if (dynamic) return `${dynamic.title} · ECLAT CONNECT`;
  const route = routeForPage(page);
  return route && route.title ? `${route.title} · ECLAT CONNECT` : SITE_TITLE;
};

/** What search engines should know about a page (title, description, whether to list it) */
export const seoFor = (page: string): { title: string; description?: string; noindex: boolean; path: string } => {
  if (page === NOT_FOUND) return { title: titleFor(page), noindex: true, path: window.location.pathname };
  const route = routeForPage(page);
  if (!route) return { title: SITE_TITLE, noindex: false, path: '/' };
  const title = route.seoTitle ? `${route.seoTitle} · ECLAT CONNECT` : titleFor(page);
  return { title, description: route.description, noindex: Boolean(route.noindex), path: route.path };
};

/** Public pages for the sitemap and the ready-made pages (scripts/seo-build.mjs reads the same list) */
export const publicRoutes = (): { path: string; title: string; description?: string }[] =>
  ROUTES.filter(r => !r.noindex).map(r => ({ path: r.path, title: r.seoTitle || r.title || SITE_TITLE, description: r.description }));

/** Pages whose search filters live in the address, e.g. /artisans?q=tailor&area=...&category=... */
/** A sale in Used items whose seller marked it brand new: it is shown with Products instead,
    so Used items only holds second-hand things (owner's decision, 21 December) */
export const isNewSale = (item: any) => item?.request_type === 'PREOWNED_SALE' && /brand\s*new|sealed|^new\b/i.test(String(item.condition || ''));

export const FILTER_PAGES = ['Businesses', 'Products', 'Artisans', 'Professionals', 'Services', 'Pre-owned', 'Requests'];

export interface UrlFilters {
  q: string;
  area: string;
  category: string;
}

/** Search filters from an address's query string */
export const filtersFrom = (search: string): UrlFilters => {
  const params = new URLSearchParams(search);
  return { q: params.get('q') || '', area: params.get('area') || '', category: params.get('category') || '' };
};

/** Builds an address with query parameters, leaving out empty ones */
export const buildUrl = (path: string, params: Record<string, string | undefined>): string => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) query.set(key, value);
  });
  const qs = query.toString();
  return qs ? `${path}?${qs}` : path;
};

/**
 * The section a listing belongs to, so a shared listing link opens on the right page:
 * /businesses?open=<id>, /pre-owned?open=<id>, ...
 */
export const sectionPageFor = (item: any): string => {
  if (!item) return 'Products';
  if (item.request_type === 'PREOWNED_SALE') return 'Pre-owned';
  if (item.request_type) return 'Requests';
  if (item.type === 'PROFESSIONAL') return 'Artisans';
  if (item.type === 'BUSINESS') return 'Businesses';
  if (item.kind === 'SERVICE') return 'Services';
  return 'Products';
};

/**
 * The address a card links to, so search engines can follow it: a shop or artisan has its own page
 * (/shop/<id>), a product, service or past work too (/listing/<id>); requests and pre-owned posts
 * open in their section (/requests?open=<id>). A normal click still opens the card in place.
 */
export const itemHref = (item: any): string => {
  if (!item?.id) return pathFor(sectionPageFor(item));
  if (item.request_type) return buildUrl(pathFor(sectionPageFor(item)), { open: String(item.id) });
  const isProfile = item.kind === 'BUSINESS' || item.kind === 'ARTISAN' || ((item.type === 'BUSINESS' || item.type === 'PROFESSIONAL') && !item.provider_id);
  return isProfile ? shopPath(item.id) : listingPath(item.id);
};

/**
 * For <a href> links handled inside the app: a normal click navigates without a reload, while
 * Ctrl/Cmd/Shift-click and middle-click keep their usual browser behaviour (open in a new tab).
 */
export const handleLinkClick = (event: ReactMouseEvent, navigate: () => void): void => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  navigate();
};
