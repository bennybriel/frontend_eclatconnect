/* Runs after `vite build`. Makes the site readable by search engines and link previews that do not
   run JavaScript (WhatsApp, Facebook, X, Bing's first pass):

   1. dist/_seo/<page>.html  A copy of index.html for every public page (sections, listings, shops)
      with that page's own title, description, canonical address, preview photo and structured data,
      plus a <noscript> summary with links. nginx.conf serves it for the matching address; the app
      then loads as usual, so visitors see no difference.
   2. dist/sitemap.xml       Every public page, listing and shop, for Google Search Console.

   Listings and shops come from the public API (GET /api/public/listings and /api/public/providers).
   If the API cannot be reached, the build still succeeds with the section pages only.
   The pages are a snapshot taken at build time: they refresh with every release. A live sitemap
   and live previews served by the server are in backend note part 4. */

import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const ORIGIN = 'https://frontend.eclatconnect.com';
const SITE = 'ECLAT CONNECT';
const DEFAULT_IMAGE = `${ORIGIN}/og-image.jpg`;
const TIMEOUT_MS = 15000;

const log = msg => console.log(`[seo] ${msg}`);

// ---------------------------------------------------------------- helpers
const esc = s =>
  String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
const clean = (s, max) => {
  const t = String(s || '').replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1).replace(/\s+\S*$/, '')}…` : t;
};
// Our own uploads get a 1200-wide copy: small enough for WhatsApp to show the preview photo
const sizedMedia = u => (/^\/api\/public\/media\/[A-Za-z0-9-]+$/.test(u) ? `${u}?w=1200` : u);
const abs = u => (!u ? DEFAULT_IMAGE : /^https?:\/\//i.test(u) ? u : `${ORIGIN}${sizedMedia(u.startsWith('/') ? u : '/' + u)}`);
const naira = n => `₦${Number(n).toLocaleString('en-NG')}`;
const safeId = id => /^[A-Za-z0-9_-]{1,80}$/.test(String(id ?? ''));
const listOf = d => (Array.isArray(d) ? d : Array.isArray(d?.content) ? d.content : Array.isArray(d?.data) ? d.data : []);
const photosOf = item => {
  const all = [item.image_url, ...String(item.images || '').split(',')].map(x => String(x || '').trim()).filter(Boolean);
  return [...new Set(all)];
};
const areaOf = x => String(x.location_area || x.location || x.provider_location || '').split(/[,/]/)[0].trim();
const jsonLd = data => JSON.stringify(data).replace(/</g, '\\u003c');
const crumbs = trail => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: trail.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: t.name, item: `${ORIGIN}${t.path}` })),
});

// ---------------------------------------------------------------- public pages, read from src/routing.ts
const routingSrc = readFileSync(join(ROOT, 'src/routing.ts'), 'utf8');
const routes = [...routingSrc.matchAll(/\{ page: '([^']+)', path: '([^']+)'[^\n]*\}/g)]
  .map(m => {
    const line = m[0];
    const pick = key => (line.match(new RegExp(`${key}: '((?:[^'\\\\]|\\\\.)*)'`)) || [])[1];
    return { page: m[1], path: m[2], title: pick('seoTitle') || pick('title'), description: pick('description'), noindex: /noindex: true/.test(line) };
  })
  .filter(r => !r.noindex);

// ---------------------------------------------------------------- page writer
const template = readFileSync(join(DIST, 'index.html'), 'utf8');

const setTag = (html, re, replacement) => (re.test(html) ? html.replace(re, replacement) : html.replace('</head>', `    ${replacement}\n  </head>`));

const render = ({ path, title, description, image, type = 'website', data, noscript }) => {
  const url = `${ORIGIN}${path}`;
  const t = esc(clean(title, 70));
  const d = esc(clean(description, 160));
  const img = esc(abs(image));
  let html = template;
  html = setTag(html, /<title>[\s\S]*?<\/title>/, `<title>${t}</title>`);
  html = setTag(html, /<meta name="description"[^>]*>/, `<meta name="description" content="${d}"/>`);
  html = setTag(html, /<link rel="canonical"[^>]*>/, `<link rel="canonical" href="${esc(url)}"/>`);
  html = setTag(html, /<meta property="og:title"[^>]*>/, `<meta property="og:title" content="${t}"/>`);
  html = setTag(html, /<meta property="og:description"[^>]*>/, `<meta property="og:description" content="${d}"/>`);
  html = setTag(html, /<meta property="og:url"[^>]*>/, `<meta property="og:url" content="${esc(url)}"/>`);
  html = setTag(html, /<meta property="og:type"[^>]*>/, `<meta property="og:type" content="${type}"/>`);
  html = setTag(html, /<meta property="og:image" [^>]*>/, `<meta property="og:image" content="${img}"/>`);
  html = setTag(html, /<meta name="twitter:title"[^>]*>/, `<meta name="twitter:title" content="${t}"/>`);
  html = setTag(html, /<meta name="twitter:description"[^>]*>/, `<meta name="twitter:description" content="${d}"/>`);
  html = setTag(html, /<meta name="twitter:image"[^>]*>/, `<meta name="twitter:image" content="${img}"/>`);
  if (image) {
    // A shop's or item's own photo has unknown size: drop the default image's size and alt text
    html = html.replace(/\s*<meta property="og:image:(width|height|alt)"[^>]*>/g, '');
  }
  html = html.replace(
    /<script type="application\/ld\+json" id="seo-page-data">[\s\S]*?<\/script>/,
    data ? `<script type="application/ld+json" id="seo-page-data">${jsonLd(data)}</script>` : '',
  );
  html = html.replace('<!--seo-noscript-->', noscript ? `<noscript>${noscript}</noscript>` : '');
  return html;
};

const written = new Set();
const write = (path, html) => {
  const file = join(DIST, '_seo', `${path.replace(/^\//, '')}.html`);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  written.add(path);
};

// ---------------------------------------------------------------- data from the public API
const get = async path => {
  try {
    const res = await fetch(`${ORIGIN}/api${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS), headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return listOf(await res.json());
  } catch (err) {
    log(`could not load ${path} (${err.message}); continuing without it`);
    return [];
  }
};

const [listingsRaw, providersRaw] = await Promise.all([get('/public/listings'), get('/public/providers')]);
const listings = listingsRaw.filter(l => safeId(l.id) && l.name);
const seenShop = new Set();
const shops = providersRaw.filter(p => safeId(p.id) && p.name && !seenShop.has(String(p.id)) && seenShop.add(String(p.id)));

const SECTION_OF = {
  Businesses: p => p.type === 'BUSINESS',
  Artisans: p => p.type === 'PROFESSIONAL' || p.type === 'ARTISAN',
  // Same rule as src/utils/remote.ts (the description line or the server's setting)
  'Remote Work': p => p.works_remotely === true || /^[ \t]*works online:/im.test(p.description || ''),
};
const LISTING_SECTION = { Products: 'PRODUCT', Services: 'SERVICE' };

const linkList = items => (items.length ? `<ul>${items.map(i => `<li><a href="${esc(i.href)}">${esc(i.name)}</a></li>`).join('')}</ul>` : '');
const nav = `<p>${routes
  .filter(r => r.path !== '/')
  .map(r => `<a href="${esc(r.path)}">${esc(r.title)}</a>`)
  .join(' · ')}</p>`;

// ---------------------------------------------------------------- 1. section and info pages
for (const r of routes) {
  if (r.path === '/') continue;
  const title = `${r.title} · ${SITE}`;
  const description = r.description || `${r.title} on ${SITE}, the LAUTECH and Ogbomoso marketplace.`;
  const shopFilter = SECTION_OF[r.page];
  const listKind = LISTING_SECTION[r.page];
  const items = shopFilter
    ? shops.filter(shopFilter).map(p => ({ name: p.name, href: `/shop/${p.id}` }))
    : listKind
      ? listings.filter(l => l.kind === listKind).map(l => ({ name: l.name, href: `/listing/${l.id}` }))
      : [];
  const isSection = Boolean(shopFilter || listKind || r.page === 'Pre-owned' || r.page === 'Requests');
  write(
    r.path,
    render({
      path: r.path,
      title,
      description,
      data: isSection
        ? [{ '@context': 'https://schema.org', '@type': 'CollectionPage', name: title, description, url: `${ORIGIN}${r.path}` }, crumbs([{ name: 'Home', path: '/' }, { name: r.title, path: r.path }])]
        : null,
      noscript: `<h1>${esc(r.title)}</h1><p>${esc(description)}</p>${linkList(items.slice(0, 200))}${nav}`,
    }),
  );
}

// ---------------------------------------------------------------- 2. shop pages
const shopName = new Map(shops.map(p => [String(p.id), p.name]));
for (const p of shops) {
  const path = `/shop/${p.id}`;
  const isArtisan = p.type === 'PROFESSIONAL' || p.type === 'ARTISAN';
  const area = areaOf(p);
  const what = p.category || p.category_name || p.custom_category || (isArtisan ? 'Artisan' : 'Business');
  const description =
    clean(p.description, 130) || `${p.name}: ${String(what).toLowerCase()}${area ? ` in ${area}` : ''}, Ogbomoso. See prices${isArtisan ? ' and past work' : ''}, chat in the app and call.`;
  const rating = Number(p.avg_rating || 0);
  const count = Number(p.review_count || 0);
  const own = listings.filter(l => String(l.provider_id) === String(p.id));
  write(
    path,
    render({
      path,
      title: `${p.name}${area ? ` · ${area}` : ''}, Ogbomoso · ${SITE}`,
      description,
      image: p.image_url || undefined,
      type: 'profile',
      data: [
        {
          '@context': 'https://schema.org',
          '@type': 'LocalBusiness',
          name: p.name,
          description,
          url: `${ORIGIN}${path}`,
          ...(p.image_url ? { image: abs(p.image_url) } : {}),
          address: { '@type': 'PostalAddress', ...(p.location ? { streetAddress: clean(p.location, 120) } : {}), addressLocality: 'Ogbomoso', addressRegion: 'Oyo', addressCountry: 'NG' },
          areaServed: 'Ogbomoso',
          ...(rating > 0 && count > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: rating.toFixed(1), reviewCount: count, bestRating: 5, worstRating: 1 } } : {}),
        },
        crumbs([
          { name: 'Home', path: '/' },
          { name: isArtisan ? 'Artisans' : 'Businesses', path: isArtisan ? '/artisans' : '/businesses' },
          { name: p.name, path },
        ]),
      ],
      noscript: `<h1>${esc(p.name)}</h1><p>${esc(description)}</p>${linkList(own.map(l => ({ name: l.name, href: `/listing/${l.id}` })))}${nav}`,
    }),
  );
}

// ---------------------------------------------------------------- 3. listing pages
const KIND = { PRODUCT: 'Product', SERVICE: 'Service', PROJECT: 'Past work' };
for (const l of listings) {
  const path = `/listing/${l.id}`;
  const price = Number(l.price);
  const area = areaOf(l);
  const seller = l.provider_name || shopName.get(String(l.provider_id)) || '';
  const description = clean(l.description, 120) || `${KIND[l.kind] || 'Listing'} from ${seller || 'a local seller'}${area ? ` in ${area}` : ''}, Ogbomoso.`;
  const images = photosOf(l).map(abs);
  const url = `${ORIGIN}${path}`;
  const sellerLd = seller ? { '@type': 'LocalBusiness', name: seller, ...(safeId(l.provider_id) ? { url: `${ORIGIN}/shop/${l.provider_id}` } : {}) } : undefined;
  const offer =
    price > 0
      ? {
          '@type': 'Offer',
          price: price.toFixed(2),
          priceCurrency: 'NGN',
          url,
          availability: /out|sold|unavail/i.test(String(l.availability_status || '')) ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
          areaServed: 'Ogbomoso',
          ...(sellerLd ? { seller: sellerLd } : {}),
        }
      : undefined;
  const base = { '@context': 'https://schema.org', name: l.name, description, url, ...(images.length ? { image: images } : {}) };
  const main =
    l.kind === 'PRODUCT'
      ? offer
        ? { ...base, '@type': 'Product', ...(l.category_name ? { category: l.category_name } : {}), offers: offer }
        : { ...base, '@type': 'WebPage' }
      : l.kind === 'SERVICE'
        ? { ...base, '@type': 'Service', areaServed: 'Ogbomoso', ...(sellerLd ? { provider: sellerLd } : {}), ...(offer ? { offers: offer } : {}) }
        : { ...base, '@type': 'CreativeWork', ...(sellerLd ? { creator: sellerLd } : {}) };
  write(
    path,
    render({
      path,
      title: `${l.name}${price > 0 ? ` · ${naira(price)}` : ''}${area ? ` · ${area}` : ''} · ${SITE}`,
      description: `${price > 0 ? `${naira(price)}. ` : ''}${description}`,
      image: images[0],
      type: l.kind === 'PRODUCT' ? 'product' : 'website',
      data: [
        main,
        crumbs([
          { name: 'Home', path: '/' },
          ...(seller && safeId(l.provider_id) ? [{ name: seller, path: `/shop/${l.provider_id}` }] : []),
          { name: l.name, path },
        ]),
      ],
      noscript: `<h1>${esc(l.name)}</h1><p>${esc(`${price > 0 ? `${naira(price)}. ` : ''}${description}`)}</p>${
        seller && safeId(l.provider_id) ? `<p>Posted by <a href="/shop/${esc(l.provider_id)}">${esc(seller)}</a></p>` : ''
      }${nav}`,
    }),
  );
}

// ---------------------------------------------------------------- home page: the summary for no-JavaScript readers
{
  const home = routes.find(r => r.path === '/');
  if (home) {
    const html = template.replace(
      '<!--seo-noscript-->',
      `<noscript><h1>ECLAT CONNECT: LAUTECH and Ogbomoso local marketplace</h1><p>Find local businesses, artisans, services and used items around LAUTECH and Ogbomoso. Chat with sellers in the app, or post what you need and get quotes.</p>${nav}</noscript>`,
    );
    writeFileSync(join(DIST, 'index.html'), html);
  }
}

// ---------------------------------------------------------------- 4. sitemap.xml
const today = new Date().toISOString().slice(0, 10);
const day = v => {
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? today : d.toISOString().slice(0, 10);
};
const entries = [
  ...routes.map(r => ({ loc: `${ORIGIN}${r.path}`, lastmod: today, priority: r.path === '/' ? '1.0' : SECTION_OF[r.page] || LISTING_SECTION[r.page] ? '0.8' : '0.5' })),
  ...shops.map(p => ({ loc: `${ORIGIN}/shop/${p.id}`, lastmod: day(p.updated_at || p.created_at), priority: '0.7' })),
  ...listings.map(l => ({ loc: `${ORIGIN}/listing/${l.id}`, lastmod: day(l.updated_at || l.created_at), priority: '0.6' })),
];
writeFileSync(
  join(DIST, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries
    .map(e => `  <url><loc>${esc(e.loc)}</loc><lastmod>${e.lastmod}</lastmod><priority>${e.priority}</priority></url>`)
    .join('\n')}\n</urlset>\n`,
);

if (!existsSync(join(DIST, 'robots.txt'))) log('warning: public/robots.txt is missing');
log(`ready-made pages: ${written.size} (${routes.length - 1} sections, ${shops.length} shops, ${listings.length} listings); sitemap: ${entries.length} addresses`);
