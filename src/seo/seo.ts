import { hideContacts } from '../chat/offPlatform';
/* What search engines and link previews read about each page.

   setSeo() keeps the <head> in step with the page on screen:
   - <title> and the description shown under the link in Google
   - the canonical address (one address per page, without search filters), so Google does not
     count /businesses?q=x and /businesses as two pages
   - Open Graph and X tags for link previews
   - robots: private pages (account, admin, messages...) ask search engines not to list them
   - structured data (JSON-LD): tells Google a page is a product, a local business, etc.

   Google runs the app's JavaScript, so it sees these. WhatsApp and Facebook previews do not run
   JavaScript: scripts/seo-build.mjs writes the same tags into ready-made pages at build time. */

export const SITE_ORIGIN = 'https://frontend.eclatconnect.com';
export const SITE_NAME = 'ECLAT CONNECT';
export const DEFAULT_IMAGE = `${SITE_ORIGIN}/og-image.jpg`;
export const DEFAULT_DESCRIPTION =
  'Find local businesses, artisans, services and pre-owned items around LAUTECH and Ogbomoso. Chat with sellers in the app, or post what you need and get quotes.';

export interface SeoInput {
  title: string;
  description?: string;
  /** Path of the page's one official address, e.g. /listing/12 */
  path: string;
  image?: string;
  type?: 'website' | 'product' | 'profile' | 'article';
  noindex?: boolean;
  /** Structured data for this page (one object or a list) */
  jsonLd?: object | object[] | null;
}

const clean = (s: string, max: number): string => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : t;
};

const absolute = (url?: string | null): string => {
  if (!url) return DEFAULT_IMAGE;
  if (/^https?:\/\//i.test(url)) return url;
  return `${SITE_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
};

const upsertMeta = (attr: 'name' | 'property', key: string, content: string) => {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const upsertLink = (rel: string, href: string) => {
  let el = document.head.querySelector<HTMLLinkElement>(`link[rel="${rel}"]`);
  if (!el) {
    el = document.createElement('link');
    el.rel = rel;
    document.head.appendChild(el);
  }
  el.href = href;
};

const JSONLD_ID = 'seo-page-data';

export const setSeo = (input: SeoInput) => {
  const title = clean(input.title, 70);
  // Phone numbers, WhatsApp and social media never go to Google: deals happen in the app's chat
  const description = clean(hideContacts(input.description) || DEFAULT_DESCRIPTION, 160);
  const url = `${SITE_ORIGIN}${input.path === '/' ? '/' : input.path.replace(/\/+$/, '')}`;
  const image = absolute(input.image);

  document.title = title;
  upsertMeta('name', 'description', description);
  upsertMeta('name', 'robots', input.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large');
  upsertLink('canonical', url);

  upsertMeta('property', 'og:title', title);
  upsertMeta('property', 'og:description', description);
  upsertMeta('property', 'og:url', url);
  upsertMeta('property', 'og:type', input.type || 'website');
  upsertMeta('property', 'og:image', image);
  upsertMeta('name', 'twitter:title', title);
  upsertMeta('name', 'twitter:description', description);
  upsertMeta('name', 'twitter:image', image);

  document.getElementById(JSONLD_ID)?.remove();
  if (input.jsonLd && !input.noindex) {
    const s = document.createElement('script');
    s.type = 'application/ld+json';
    s.id = JSONLD_ID;
    s.textContent = JSON.stringify(input.jsonLd).replace(/</g, '\\u003c');
    document.head.appendChild(s);
  }
};

/** "Home > Artisans > Ade's Tailoring" for Google's breadcrumb line */
export const breadcrumbs = (trail: { name: string; path: string }[]) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: trail.map((t, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name: t.name,
    item: `${SITE_ORIGIN}${t.path}`,
  })),
});

/** Plain words from a place string such as "Under G / LAUTECH, Ogbomoso" */
export const postalAddress = (place?: string) => ({
  '@type': 'PostalAddress',
  ...(place ? { streetAddress: clean(place, 120) } : {}),
  addressLocality: 'Ogbomoso',
  addressRegion: 'Oyo',
  addressCountry: 'NG',
});

export { absolute as absoluteUrl, clean as cleanText };
