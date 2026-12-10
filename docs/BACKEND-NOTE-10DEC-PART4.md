# ECLAT CONNECT: Backend work, part 4 (Google search, link previews, and the parts 2 and 3 check)

Prepared by the frontend, 10 December 2026. This follows backend notes parts 1 to 3. It holds the new items about search engines (SEO), and the result of checking the API (the docs downloaded on 10 December at 22:03) against parts 2 and 3 (Part 11), the four endpoints the app started using that evening (Part 12), and a signed-in admin check of the live server (Part 13).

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
| 9 | Artisans are still saved as businesses (part 2, item 1) | Urgent | 11.2 |
| 10 | Invite list for normal users (part 2, item 5) | High | 11.2 |
| 11 | Let admins read the chat of a deal under review (part 3, item 6) | Urgent | 11.3 |
| 12 | Answer 404, not 500, for addresses that do not exist | Normal | 11.4 |
| 13 | Show suspended and deleted state in `GET /admin/users` | Normal | 11.4 |
| 14 | Describe request and response bodies in the API docs | Normal | 11.4 |
| 15 | Confirm the items the docs cannot show | High | 11.5 |
| 16 | Public requests show customers' phone numbers to anyone | Urgent | 12.1 |
| 17 | Four endpoints now used by the app: confirm the details | Normal | 12.2 |
| 18 | `activation_token` is sent in `GET /me` and `GET /admin/users` | Urgent | 13.1 |
| 19 | No alerts or emails yet for deals, points, rewards, deal checks, calls or suspended accounts | Urgent | 13.2 |
| 20 | Changing a role updates the `roles` list but not `role`; `roles` comes as a raw database value; `GET /admin/users/{id}` fails | Urgent | 13.4 |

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

## Part 11. Parts 2 and 3: what the API shows now

Checked on 10 December at 22:03 against the API docs and the live public data. Thank you for the work on these.

### 11.1 Done and connected

- **Suspend, reinstate and delete** (part 3, item 1): `POST /admin/users/{id}/suspend`, `POST /admin/users/{id}/unsuspend` and `DELETE /admin/users/{id}` are in the docs. The app already sends `{ reason, note }` to exactly these, so the admin buttons now work with no app change.
- **Alerts for offers and news** (`GET` and `PATCH /push/preferences`) and **renewed alert subscriptions** (`POST /push/resubscribe`): the app already uses both.
- **Skill categories for artisans** (part 2, item 7): `/public/categories` has 7 with `target_type: ARTISAN`.
- **Site security headers** (part 3, item 4): now sent by the frontend's nginx on every page (live since 10 December, 14:45).

### 11.2 Still open from part 2

- **Item 1, artisans saved as businesses.** `GET /public/providers?type=ARTISAN` returns 0; all 9 public pages are `BUSINESS`. Please run the one-off fix in part 2, section 2.1.
- **Item 5, invite list for normal users.** No endpoint for it in the docs (`/ambassador/referrals` is for ambassadors only). Needed: `GET /points/referrals` (or `/me/referrals`) returning the same privacy-masked list (first name and initial, date joined, points earned) for any signed-in user.

### 11.3 Still open from part 3

- **Item 6, chat reading for deal checks.** `GET /admin/conversations/{id}/messages` answers only for **reported** chats (403 otherwise). A deal check is not a report, so the "Read the chat and check" button cannot show the chat. Please also allow it when the conversation has a deal check in `REVIEW` (keep the audit log entry).

### 11.4 New small items

- **404, not 500.** Addresses that do not exist answer 500 "An unexpected server error occurred", for example `GET /public/zz-does-not-exist` and `GET /public/listings/{id}`. They should answer 404, so the app can say "not found" instead of "server error".
- **Suspended and deleted state in `GET /admin/users`.** The docs do not say which field shows it. The app reads `suspended`, `is_suspended`, `suspended_at` or `status: "SUSPENDED"`, and hides `deleted_at`, `is_deleted` or `status: "DELETED"`. Please tell us which one the server uses.
- **Bodies in the API docs.** Almost every request and response body is described as a plain `object`, so the docs cannot show what a call expects. Please add the fields for at least: `PATCH /admin/users/{id}/roles`, `POST` and `PUT /providers`, `POST /conversations/{id}/deal/confirm`, `POST /calls` and `GET /calls/{id}`, the suspend and delete calls, and `GET /points/me`. The docs now need a sign-in (a download without one saves only the 401 error), so please send the JSON file to the frontend after each change.

### 11.5 Please confirm (the docs cannot show these)

1. Part 2, items 2 to 4: unknown provider `type` now refused with 400; `type` accepted on `PUT /providers/{id}`; the role-change body `{ "roles": ["ARTISAN"] }` and the provider type switching with the role.
2. Part 3, item 2: a phone alert that rings for an incoming call when the app is closed.
3. Part 3, item 3: the calls section mentions "TURN credentials". The app reads `ice_servers` from the call (`POST /calls` and `GET /calls/{id}`). Please confirm they are returned there and include a `turn:` server with a username and credential.
4. Part 3, item 5: phone alerts and emails for deals, Connect Points and deal checks.
5. Part 3, item 6: `device_id` and the photo dates from the deal proof are saved and used in the risk score.

The testers will confirm items 2 to 5 on real phones (retests RT-22, RT-23, RT-27 and RT-28 in the 10 December report).

## Part 12. Found while connecting more endpoints (10 December, evening)

### 12.1 Customers' phone numbers are public (urgent)

`GET /public/requests` needs no sign-in, and each request includes `customer_phone`, `phone` and `whatsapp`. Anyone can collect the phone numbers of every customer who posts a request. The app never shows them, and it tells customers their contact details stay private until they choose a provider.

**Needed.** Remove `customer_phone`, `phone` and `whatsapp` from `/public/requests` and `/public/requests/{id}/responses` (keep them in signed-in endpoints for the customer and the provider they chose). Please also check the other `/public/` lists for personal fields.

### 12.2 Endpoints the app now uses: please confirm

The app now uses these four endpoints from the docs. Each is safe if something is different: the app falls back or ignores errors.

1. **`POST /requests/{id}/fulfill`**, for a new "Found it" button in My requests (next to "Close", which still uses `PATCH /requests/{id}/close`). The app shows "Found" when `status` is `FULFILLED`, `FOUND` or `COMPLETED`. Please tell us the value the server sets. If the server answers 404 or 405, the app uses close instead.
2. **`GET /public/requests/{id}/responses`**, to show "Replied so far" on an open request: the names of the shops that replied, each linking to the shop page. The app shows only `provider_id` and `provider_name`, never prices or messages. Please return only those for this public endpoint (see 12.1).
3. **`POST /whatsapp/track-click`**, sent when someone taps Chat or Call on a shop or listing. Body: `{ "provider_id", "listing_id" (or null for a shop), "action": "CHAT" | "CALL", "channel": "IN_APP_CHAT" | "IN_APP_CALL", "source": the page path }`. Please confirm the field names the server expects, and that it works for signed-out visitors too. Later the app can show sellers "12 people contacted you this week" if the server returns these counts (for example in `GET /me/provider-profile` or the vendor overview).
4. **`GET /me/favorites/ids`**, at sign-in instead of the full saved list, for the hearts on cards. The app reads a plain array of ids (or objects with `item_id`). The full list (`GET /me/favorites`) now loads only when the Saved page opens.

## Part 13. Signed-in check of the live server (10 December, night)

The owner signed in as an admin so the frontend could read the live server. Only reading was done: nobody was suspended, deleted or changed.

### 13.1 Activation tokens are sent to the browser (urgent)

`GET /me` and `GET /admin/users` include `activation_token`. In the admin list that is every user's token (22 accounts on 10 December). Anyone holding one can activate that account. The app never uses it.

**Needed.** Remove `activation_token` from every API response. It should only ever leave the server inside the activation email link.

### 13.2 Alerts and emails for deals, points and calls (part 3, item 5, not done yet)

`GET /admin/notification-templates` has 28 events and `GET /admin/email-templates` has 9, but none for deals, Connect Points, rewards, deal checks, incoming calls or a suspended or deleted account. Part 3, section 5 lists them. At least these events are needed:

- `DEAL_CONFIRM_REQUESTED` (the other person asks you to confirm a deal), `DEAL_CONFIRMED`, `DEAL_CHECK_STARTED`, `DEAL_CHECK_APPROVED`, `DEAL_CHECK_REJECTED`
- `POINTS_EARNED` (for deals and invites, not for every check-in), `LEVEL_UP`, `REWARD_REDEEMED`, `REWARD_FULFILLED`, `REWARD_REJECTED`
- `INCOMING_CALL` (a phone alert that rings when the app is closed, part 3, item 2), `MISSED_CALL`
- `ACCOUNT_SUSPENDED`, `ACCOUNT_REINSTATED`, `ACCOUNT_DELETED` (email, with the reason the admin chose)

### 13.3 What checked out

- `GET /admin/users` has `suspended`, `deleted`, `deleted_at`, `status` and `account_status`: the app reads them, so suspended and deleted people show correctly.
- Suspend and reinstate were tested with the owner's permission on the OEJ account: `suspended`, `enabled` and `status` change both ways and the shop stays approved. The server sends no email either way (13.2), so for now the admin screen tells the admin to let the person know.
- Delete was then tested on OEJ, also with the owner's permission: the user became `status: DELETED` with `deleted_at`, the shop became `SUSPENDED` and inactive, and it left the public shop and listing lists. The record stays on the server, which is right. `GET /admin/users` still returns deleted accounts, and the app now leaves them out of every count. No email was sent (13.2).
- `GET /me/favorites/ids` returns a plain array: matches the app.
- `GET /points/me`, `/points/rewards`, `/points/ways` and `/push/preferences` answer as the app expects.
- Rewards: the server marks a reward `available: false` both when points are short ("Need 795 more CP") and when a higher level is needed ("Requires Explorer level"). The app now tells these apart by the reason text. A separate field (for example `locked_by: "POINTS" | "LEVEL"`) would be safer.
- Artisans: there are no ARTISAN accounts at all yet (17 vendors, 2 customers, 3 admins), so the fix in part 2, item 1 has no live cases today, but new artisans still need to be saved as `ARTISAN`.

### 13.4 Changing a person's role saves only half (urgent)

On 10 December at 23:33 an admin changed Odewumi Edward from Customer to Artisan. `PATCH /admin/users/{id}/roles` with `{"roles": ["ARTISAN"]}` answered OK. Reading him back:

- The `roles` list says ARTISAN, but the `role` field still says CUSTOMER. Anything on the server that reads `role` (sign-in, permissions, which dashboard he gets) still treats him as a customer.
- In `GET /admin/users`, `roles` arrives as a raw database value, not a list: `{"null": false, "type": "json", "value": "[{\"id\": \"dbf7…\", \"name\": \"ARTISAN\"}]"}`. The same goes for every user in the list. `GET /me` sends a proper list (`["ADMIN"]`), so this only affects the admin list.
- `GET /admin/users/{id}` (one person) answers 500.

The app now reads the raw value too and shows the change, so the admin sees Artisan with a "the two disagree" warning.

**Needed.**

1. When roles change, update `role` to match (the main role: ADMIN, then ARTISAN, then VENDOR, then CUSTOMER).
2. Send `roles` as a real JSON list in `GET /admin/users`, the same as `GET /me`.
3. Fix `GET /admin/users/{id}`.
4. Put Edward right: set his `role` to ARTISAN.

