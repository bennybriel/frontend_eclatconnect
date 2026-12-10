# ECLAT CONNECT: Backend work, part 4 (Google search and link previews)

Prepared by the frontend, 10 December 2026. This follows backend notes parts 1 to 3 and holds only new items about search engines (SEO). Nothing here repeats them.

The frontend side is done and ready: every public page now has its own title, description, official address and structured data; listing cards are real links Google can follow; `robots.txt` and `sitemap.xml` exist; and the frontend's nginx serves a ready-made page with the right preview tags for every section, shop and listing. All paths are under `/api` unless they start with `/sitemap.xml` or `/listing`.

Thank you for your time on these.

## Part 1. The to-do list

| No. | Item | Priority | Detail |
|---|---|---|---|
| 1 | Make the other domains redirect permanently (301, not 302) | Urgent | 2 |
| 2 | Verify the site in Google Search Console and Bing (DNS record) | Urgent | 3 |
| 3 | `GET /public/listings/{id}`: one listing by id | High | 4 |
| 4 | Live link previews and a live sitemap for listings and shops added between releases | High | 5 |
| 5 | Real "not found" (404) for deleted listings and shops | Normal | 6 |
| 6 | `updated_at` on public listings and providers | Normal | 7 |
| 7 | Smaller photos for cards and previews | Normal | 8 |
| 8 | Decide the main domain | Team decision | 9 |

## Part 2. Permanent redirects for the other domains

**Found on 10 December.** `https://eclatconnect.com/` and `https://www.eclatconnect.com/` answer **302** (temporary) to `https://frontend.eclatconnect.com/`. Google treats a 302 as "the old address may come back", so it does not pass the other domains' ranking to the main one.

**Needed.** In Caddy, change both to **301** (permanent), keeping the path and query: `eclatconnect.com/shop/12?x=1` should go to `https://frontend.eclatconnect.com/shop/12?x=1`. `eclat.benpay.com.ng` did not answer on 10 December; if it is still used, it needs the same redirect.

## Part 3. Google Search Console and Bing Webmaster Tools

The site is not yet registered with Google or Bing, so we cannot see searches, submit the sitemap or ask Google to index new pages.

**Needed.**

1. Add the domain property `eclatconnect.com` in Google Search Console. Google gives a DNS TXT record (`google-site-verification=...`); add it in the domain's DNS.
2. Submit `https://frontend.eclatconnect.com/sitemap.xml` in Search Console.
3. In Bing Webmaster Tools, import the site from Google Search Console (one click after step 1).
4. Give the ECLAT CONNECT team access to both, so we can follow searches and fix pages Google reports.

## Part 4. One listing by id

The listing page (`/listing/{id}`) needs one listing. Today it calls `GET /public/listings` and picks one from the whole list, because there is no single-listing endpoint. This gets slower as the catalogue grows and is the slowest part of opening a shared listing link.

**Needed.** `GET /public/listings/{id}`, public, returning the same fields as one item of `GET /public/listings` (including `provider_name`, `provider_id`, `images`, `price`, `availability_status`, `location_area`), and 404 if it does not exist or is not public. The app will switch to it as soon as it exists.

## Part 5. Live previews and sitemap for new listings and shops

**How it works now.** When the frontend is built, it reads `GET /public/listings` and `GET /public/providers` and writes a ready-made page for each listing and shop, plus `sitemap.xml`. WhatsApp, Facebook and X read these pages for link previews (they do not run JavaScript). A listing or shop added after the last release shows the general ECLAT CONNECT preview until the next release, and is missing from the sitemap until then.

**Needed, one of these (the first is simplest):**

1. **A live page endpoint.** `GET /public/seo-page?path=/listing/{id}` (or `/shop/{id}`) that returns the page's title, description, image URL and canonical URL as JSON. The frontend's nginx will then ask it for any listing or shop without a ready-made page and fill the tags in. Response example:

   ```json
   { "title": "Naked Wolfe · ₦28,000 · Isale General", "description": "NAKED WOLFE luxury stock converse...", "image": "https://frontend.eclatconnect.com/api/public/media/2a37...", "canonical": "https://frontend.eclatconnect.com/listing/0e58...", "found": true }
   ```

2. **A live sitemap.** `GET /public/sitemap.xml` built from the database (public listings and approved shops, with `lastmod`), cached for 1 hour. The frontend will point `robots.txt` at it.

3. **Or a rebuild trigger.** Run the frontend's "Deploy Frontend" workflow once a day (for example 03:00) so the ready-made pages and sitemap refresh daily without a code change.

## Part 6. Real "not found" for deleted listings and shops

A deleted or hidden listing still answers 200 with the app, which then says "Listing not found". Google calls this a "soft 404" and keeps the dead address longer. The app already marks these pages "noindex"; with item 5.1 in place, nginx can also answer **404** when the endpoint says `"found": false`.

## Part 7. `updated_at` on public data

`sitemap.xml` tells Google when each page last changed (`lastmod`). Public listings and providers have `created_at` but no `updated_at`, so an edited price or description looks unchanged. **Needed:** `updated_at` on both lists (ISO date-time).

## Part 8. Smaller photos

`/public/media/{id}` returns the original upload (for example 110 KB JPEG for one card photo) with `Cache-Control: public, max-age=86400, immutable`. Cards show photos at about 300 pixels wide. Page speed is part of Google's ranking (Core Web Vitals), and most visitors are on mobile data.

**Needed.** An optional size, for example `/public/media/{id}?w=400`, returning a resized WebP or JPEG (about 20 to 40 KB), and `max-age=31536000` since each media id never changes. The app will use it on cards and in previews.

## Part 9. The main domain (team decision)

The site's official address is `https://frontend.eclatconnect.com` (used in every canonical tag, the sitemap and previews). A plain `https://eclatconnect.com` is shorter, easier to remember and better for the brand in search results. If the team chooses it:

1. Caddy serves the app on `eclatconnect.com` and 301-redirects `frontend.` and `www.` to it.
2. The frontend changes one constant in three files (`src/seo/seo.ts`, `scripts/seo-build.mjs`, `index.html`) and `public/robots.txt`.
3. Search Console gets a "change of address".

Until a decision is made, nothing changes.

## Part 10. Done on the frontend (for reference)

- Titles and descriptions written for local searches ("Artisans in Ogbomoso and LAUTECH...") on every public page; private pages (account, admin, messages, forms) marked "noindex".
- Structured data: Organization and WebSite (home), LocalBusiness with rating (shops), Product or Service with price in naira (listings), breadcrumbs.
- Listing cards are links (`/shop/{id}`, `/listing/{id}`), so Google can find every shop and listing.
- `robots.txt`, `sitemap.xml`, and a ready-made page per section, shop and listing, refreshed on every release.
- nginx: the security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) now reach every page; before, nginx dropped them wherever a cache rule was set. This covers part of backend note part 3, item 4.
