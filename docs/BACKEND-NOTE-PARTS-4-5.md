# ECLAT CONNECT: Backend work, parts 4 and 5 (Google search, link previews, the live server check, and calls)

Prepared by the frontend, 10 and 11 December 2026, and sent together in one document. This follows backend notes parts 1 to 3.

**Part 4 (10 December):**
- New items about search engines and link previews (sections 2 to 10).
- The result of checking the API (the docs downloaded on 10 December at 22:03) against parts 2 and 3 (section 11).
- The four endpoints the app started using that evening (section 12).
- A signed-in admin check of the live server (section 13).

**Part 5 (11 December):**
- Calls failing with "too many requests" when several people call at once (section 14).
- The 1-minute ringing limit (section 15).
- The exact format of call alerts for a closed app (section 16).
- For later, no action now: the store app and other ideas (section 17).

**The frontend side is done and live:**
- Every public page has its own title, description, official address and structured data.
- Listing cards are real links Google can follow.
- `robots.txt` and `sitemap.xml` exist.
- The frontend's nginx serves a ready-made page with the right preview tags for every section, shop and listing.
- On calls: the app asks the server much less often, passes each visitor's real address to the backend, and stops ringing after 1 minute.

All paths are under `/api` unless they start with `/sitemap.xml` or `/listing`.

Thank you for your time on these.

## Section 1. The to-do list

("Part 2" and "part 3" below mean the earlier backend notes; "section" means a section of this document.)

In order of importance. Items 1 to 3 protect people's privacy and accounts, so please start there. Item 7 stops calls from working when several people use the app at once. The Detail column points to the section that explains each one.

| No. | Item | Priority | Detail |
|---|---|---|---|
| 1 | Public requests show customers' phone numbers to anyone | Urgent | 12.1 |
| 2 | `activation_token` is sent in `GET /me` and `GET /admin/users` | Urgent | 13.1 |
| 3 | Changing a role updates the `roles` list but not `role`; `roles` comes as a raw database value; `GET /admin/users/{id}` fails | Urgent | 13.4 |
| 4 | Artisans are still saved as businesses (part 2, item 1) | Urgent | 11.2 |
| 5 | Let admins read the chat of a deal under review (part 3, item 6) | Urgent | 11.3 |
| 6 | No alerts or emails yet for deals, points, rewards, deal checks, calls or suspended accounts. Call alerts first: without them a closed app never hears of a call | Urgent | 13.2, 16 |
| 7 | Calls fail with "too many requests" when several people call at once | Urgent | 14 |
| 8 | Make the other domains redirect permanently (301, not 302) | Urgent | 2 |
| 9 | Verify the site in Google Search Console and Bing (DNS record) | Urgent | 3 |
| 10 | Ringing lasts 1 minute: server's missed-call time to 60 seconds | High | 15 |
| 11 | `GET /public/listings/{id}`: one listing by id | High | 4 |
| 12 | Live link previews and a live sitemap for listings and shops added between releases | High | 5 |
| 13 | Invite list for normal users (part 2, item 5) | High | 11.2 |
| 14 | Confirm the items the docs cannot show | High | 11.5 |
| 15 | Real "not found" (404) for deleted listings and shops | Normal | 6 |
| 16 | `updated_at` on public listings and providers | Normal | 7 |
| 17 | Smaller photos for cards and previews | Normal | 8 |
| 18 | Answer 404, not 500, for addresses that do not exist | Normal | 11.4 |
| 19 | Describe request and response bodies in the API docs | Normal | 11.4 |
| 20 | Four endpoints now used by the app: confirm the details | Normal | 12.2 |
| 21 | Decide the main domain | Team decision | 9 |

## Section 2. Permanent redirects for the other domains

**Found on 10 December.** `https://eclatconnect.com/` and `https://www.eclatconnect.com/` answer **302** (temporary) to `https://frontend.eclatconnect.com/`. Google treats a 302 as "the old address may come back", so it does not pass the other domains' ranking to the main one.

**Needed.** In Caddy, change both to **301** (permanent), keeping the path and query: `eclatconnect.com/shop/12?x=1` should go to `https://frontend.eclatconnect.com/shop/12?x=1`. `eclat.benpay.com.ng` did not answer on 10 December; if it is still used, it needs the same redirect.

## Section 3. Google Search Console and Bing Webmaster Tools

The site is not yet registered with Google or Bing, so we cannot see searches, submit the sitemap or ask Google to index new pages.

**Needed.**

1. Add the domain property `eclatconnect.com` in Google Search Console. Google gives a DNS TXT record (`google-site-verification=...`); add it in the domain's DNS.
2. Submit `https://frontend.eclatconnect.com/sitemap.xml` in Search Console.
3. In Bing Webmaster Tools, import the site from Google Search Console (one click after step 1).
4. Give the ECLAT CONNECT team access to both, so we can follow searches and fix pages Google reports.

## Section 4. One listing by id

The listing page (`/listing/{id}`) needs one listing. Today it calls `GET /public/listings` and picks one from the whole list, because there is no single-listing endpoint. This gets slower as the catalogue grows and is the slowest part of opening a shared listing link.

**Needed.** `GET /public/listings/{id}`, public, returning the same fields as one item of `GET /public/listings` (including `provider_name`, `provider_id`, `images`, `price`, `availability_status`, `location_area`), and 404 if it does not exist or is not public. The app will switch to it as soon as it exists.

## Section 5. Live previews and sitemap for new listings and shops

**How it works now.** When the frontend is built, it reads `GET /public/listings` and `GET /public/providers` and writes a ready-made page for each listing and shop, plus `sitemap.xml`. WhatsApp, Facebook and X read these pages for link previews (they do not run JavaScript). A listing or shop added after the last release shows the general ECLAT CONNECT preview until the next release, and is missing from the sitemap until then.

**Needed, one of these (the first is simplest):**

1. **A live page endpoint.** `GET /public/seo-page?path=/listing/{id}` (or `/shop/{id}`) that returns the page's title, description, image URL and canonical URL as JSON. The frontend's nginx will then ask it for any listing or shop without a ready-made page and fill the tags in. Response example:

   ```json
   { "title": "Naked Wolfe · ₦28,000 · Isale General", "description": "NAKED WOLFE luxury stock converse...", "image": "https://frontend.eclatconnect.com/api/public/media/2a37...", "canonical": "https://frontend.eclatconnect.com/listing/0e58...", "found": true }
   ```

2. **A live sitemap.** `GET /public/sitemap.xml` built from the database (public listings and approved shops, with `lastmod`), cached for 1 hour. The frontend will point `robots.txt` at it.

3. **Or a rebuild trigger.** Run the frontend's "Deploy Frontend" workflow once a day (for example 03:00) so the ready-made pages and sitemap refresh daily without a code change.

## Section 6. Real "not found" for deleted listings and shops

A deleted or hidden listing still answers 200 with the app, which then says "Listing not found". Google calls this a "soft 404" and keeps the dead address longer. The app already marks these pages "noindex"; with option 1 of section 5 in place, nginx can also answer **404** when the endpoint says `"found": false`.

## Section 7. `updated_at` on public data

`sitemap.xml` tells Google when each page last changed (`lastmod`). Public listings and providers have `created_at` but no `updated_at`, so an edited price or description looks unchanged. **Needed:** `updated_at` on both lists (ISO date-time).

## Section 8. Smaller photos

`/public/media/{id}` returns the original upload (for example 110 KB JPEG for one card photo) with `Cache-Control: public, max-age=86400, immutable`. Cards show photos at about 300 pixels wide. Page speed is part of Google's ranking (Core Web Vitals), and most visitors are on mobile data.

**Needed.** An optional size, for example `/public/media/{id}?w=400`, returning a resized WebP or JPEG (about 20 to 40 KB), and `max-age=31536000` since each media id never changes. The app will use it on cards and in previews.

## Section 9. The main domain (team decision)

The site's official address is `https://frontend.eclatconnect.com` (used in every canonical tag, the sitemap and previews). A plain `https://eclatconnect.com` is shorter, easier to remember and better for the brand in search results. If the team chooses it:

1. Caddy serves the app on `eclatconnect.com` and 301-redirects `frontend.` and `www.` to it.
2. The frontend changes one constant in three files (`src/seo/seo.ts`, `scripts/seo-build.mjs`, `index.html`) and `public/robots.txt`.
3. Search Console gets a "change of address".

Until a decision is made, nothing changes.

## Section 10. Done on the frontend (for reference)

- Titles and descriptions written for local searches ("Artisans in Ogbomoso and LAUTECH...") on every public page; private pages (account, admin, messages, forms) marked "noindex".
- Structured data: Organization and WebSite (home), LocalBusiness with rating (shops), Product or Service with price in naira (listings), breadcrumbs.
- Listing cards are links (`/shop/{id}`, `/listing/{id}`), so Google can find every shop and listing.
- `robots.txt`, `sitemap.xml`, and a ready-made page per section, shop and listing, refreshed on every release.
- nginx: the security headers (`X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`) now reach every page; before, nginx dropped them wherever a cache rule was set. This covers part of backend note part 3, item 4.

## Section 11. Parts 2 and 3: what the API shows now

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
- **Suspended and deleted state in `GET /admin/users`.** Done, thank you: the list now has `suspended`, `deleted`, `deleted_at` and `status`, and the app reads them (see 13.3).
- **Bodies in the API docs.** Almost every request and response body is described as a plain `object`, so the docs cannot show what a call expects. Please add the fields for at least: `PATCH /admin/users/{id}/roles`, `POST` and `PUT /providers`, `POST /conversations/{id}/deal/confirm`, `POST /calls` and `GET /calls/{id}`, the suspend and delete calls, and `GET /points/me`. The docs now need a sign-in (a download without one saves only the 401 error), so please send the JSON file to the frontend after each change.

### 11.5 Please confirm (the docs cannot show these)

1. Note part 2, items 2 to 4: unknown provider `type` now refused with 400; `type` accepted on `PUT /providers/{id}`; the role-change body `{ "roles": ["ARTISAN"] }` and the provider type switching with the role.
2. Note part 3, item 2: a phone alert for an incoming call when the app is closed (exact format in section 16).
3. Note part 3, item 3: the calls section mentions "TURN credentials". The app reads `ice_servers` from the call (`POST /calls` and `GET /calls/{id}`). Please confirm they are returned there and include a `turn:` server with a username and credential.
4. Note part 3, item 5: phone alerts and emails for deals, Connect Points and deal checks.
5. Note part 3, item 6: `device_id` and the photo dates from the deal proof are saved and used in the risk score.

The testers will confirm items 2 to 5 on real phones (retests RT-22, RT-23, RT-27 and RT-28 in the 10 December report).

## Section 12. Found while connecting more endpoints (10 December, evening)

### 12.1 Customers' phone numbers are public (urgent)

`GET /public/requests` needs no sign-in, and each request includes `customer_phone`, `phone` and `whatsapp`. Anyone can collect the phone numbers of every customer who posts a request. The app never shows them, and it tells customers their contact details stay private until they choose a provider.

**Needed.** Remove `customer_phone`, `phone` and `whatsapp` from `/public/requests` and `/public/requests/{id}/responses` (keep them in signed-in endpoints for the customer and the provider they chose). Please also check the other `/public/` lists for personal fields.

### 12.2 Endpoints the app now uses: please confirm

The app now uses these four endpoints from the docs. Each is safe if something is different: the app falls back or ignores errors.

1. **`POST /requests/{id}/fulfill`**, for a new "Found it" button in My requests (next to "Close", which still uses `PATCH /requests/{id}/close`). The app shows "Found" when `status` is `FULFILLED`, `FOUND` or `COMPLETED`. Please tell us the value the server sets. If the server answers 404 or 405, the app uses close instead.
2. **`GET /public/requests/{id}/responses`**, to show "Replied so far" on an open request: the names of the shops that replied, each linking to the shop page. The app shows only `provider_id` and `provider_name`, never prices or messages. Please return only those for this public endpoint (see 12.1).
3. **`POST /whatsapp/track-click`**, sent when someone taps Chat or Call on a shop or listing. Body: `{ "provider_id", "listing_id" (or null for a shop), "action": "CHAT" | "CALL", "channel": "IN_APP_CHAT" | "IN_APP_CALL", "source": the page path }`. Please confirm the field names the server expects, and that it works for signed-out visitors too. Later the app can show sellers "12 people contacted you this week" if the server returns these counts (for example in `GET /me/provider-profile` or the vendor overview).
4. **`GET /me/favorites/ids`**, at sign-in instead of the full saved list, for the hearts on cards. The app reads a plain array of ids (or objects with `item_id`). The full list (`GET /me/favorites`) now loads only when the Saved page opens.

## Section 13. Signed-in check of the live server (10 December, night)

The owner signed in as an admin so the frontend could read the live server. Only reading was done, except on the OEJ test account (suspend, reinstate and delete, each with the owner's permission, see 13.3). Nobody else was changed.

### 13.1 Activation tokens are sent to the browser (urgent)

`GET /me` and `GET /admin/users` include `activation_token`. In the admin list that is every user's token (22 accounts on 10 December). Anyone holding one can activate that account. The app never uses it.

**Needed.** Remove `activation_token` from every API response. It should only ever leave the server inside the activation email link.

### 13.2 Alerts and emails for deals, points and calls (part 3, item 5, not done yet)

`GET /admin/notification-templates` has 28 events and `GET /admin/email-templates` has 9, but none for deals, Connect Points, rewards, deal checks, incoming calls or a suspended or deleted account. Note part 3, section 5 lists them. At least these events are needed:

- `DEAL_CONFIRM_REQUESTED` (the other person asks you to confirm a deal), `DEAL_CONFIRMED`, `DEAL_CHECK_STARTED`, `DEAL_CHECK_APPROVED`, `DEAL_CHECK_REJECTED`
- `POINTS_EARNED` (for deals and invites, not for every check-in), `LEVEL_UP`, `REWARD_REDEEMED`, `REWARD_FULFILLED`, `REWARD_REJECTED`
- `INCOMING_CALL` (part 3, item 2), `MISSED_CALL`. Exact format in section 16. Correction to part 3: a web app alert cannot ring with the app's own sound. It shows "Incoming voice call", vibrates and plays the phone's notification sound once. The phone's own ringing needs the store app (section 17).
- `ACCOUNT_SUSPENDED`, `ACCOUNT_REINSTATED`, `ACCOUNT_DELETED` (email, with the reason the admin chose)

### 13.3 What checked out

- `GET /admin/users` has `suspended`, `deleted`, `deleted_at`, `status` and `account_status`: the app reads them, so suspended and deleted people show correctly.
- Suspend and reinstate were tested with the owner's permission on the OEJ account: `suspended`, `enabled` and `status` change both ways and the shop stays approved. The server sends no email either way (13.2), so for now the admin screen tells the admin to let the person know.
- Delete was then tested on OEJ, also with the owner's permission: the user became `status: DELETED` with `deleted_at`, the shop became `SUSPENDED` and inactive, and it left the public shop and listing lists. The record stays on the server, which is right. `GET /admin/users` still returns deleted accounts, and the app now leaves them out of every count. No email was sent (13.2).
- `GET /me/favorites/ids` returns a plain array: matches the app.
- `GET /points/me`, `/points/rewards`, `/points/ways` and `/push/preferences` answer as the app expects.
- Rewards: the server marks a reward `available: false` both when points are short ("Need 795 more CP") and when a higher level is needed ("Requires Explorer level"). The app now tells these apart by the reason text. A separate field (for example `locked_by: "POINTS" | "LEVEL"`) would be safer.
- Artisans: at the time of this check there were no ARTISAN accounts (17 vendors, 2 customers, 3 admins). Later that night Odewumi Edward was changed to Artisan (13.4). New artisans still need to be saved as `ARTISAN` (part 2, item 1).

### 13.4 Changing a person's role saves only half (urgent)

On 10 December at 23:33 an admin changed Odewumi Edward from Customer to Artisan. `PATCH /admin/users/{id}/roles` with `{"roles": ["ARTISAN"]}` answered OK. Reading him back:

- The `roles` list says ARTISAN, but the `role` field still says CUSTOMER. Anything on the server that reads `role` (sign-in, permissions, which dashboard he gets) still treats him as a customer.
- In `GET /admin/users`, `roles` arrives as a raw database value, not a list: `{"null": false, "type": "json", "value": "[{\"id\": \"dbf7…\", \"name\": \"ARTISAN\"}]"}`. The same goes for every user in the list. `GET /me` sends a proper list (`["ADMIN"]`), so this only affects the admin list.
- `GET /admin/users/{id}` (one person) answers 500.

The app now reads the raw value too and shows the change, so the admin sees Artisan with a "Two roles saved" warning.

**Needed.**

1. When roles change, update `role` to match (the main role: ADMIN, then ARTISAN, then VENDOR, then CUSTOMER).
2. Send `roles` as a real JSON list in `GET /admin/users`, the same as `GET /me`.
3. Fix `GET /admin/users/{id}`.
4. Put Edward right: set his `role` to ARTISAN.

## Section 14. Calls fail with "too many requests" when several people call at once (11 December)

**What testers saw.** Two separate calls at the same time, between people who don't know each other: one vendor calling a customer while another vendor calls a different customer. The second call doesn't go through, and the app shows the server's message "too many requests" (HTTP 429 from `POST /api/calls`).

**What the frontend found and fixed (live since 11 December).**

1. **Every request reached the backend with the same address.** Caddy connects to the frontend container through Docker, so the frontend's nginx saw the Docker gateway as the sender of every request. It then set `X-Real-IP` to that gateway address. If the backend limits requests per address, every user in the city was sharing one limit.
   - The frontend's `nginx.conf` now restores each visitor's real address from Caddy's `X-Forwarded-For`, trusted only from private networks.
   - Since 11 December, `X-Real-IP` and `X-Forwarded-For` carry the visitor's own address.
2. **Calls now ask the server less often:**

   | During a call | Before | Now |
   |---|---|---|
   | Status check on a live call | every 1.5 s | every 6 s |
   | Ringing phone checks whether the caller is still there | every 1.5 s | every 3 s |
   | Connection setup | every 1.5 s | unchanged, every 1.5 s (needed to connect quickly) |
   | Idle check for incoming calls (`GET /calls/active`) | every 3 s | unchanged, every 3 s (while the app is open) |

3. **When the server answers 429, the app waits 5 seconds** before asking again. Starting a call tries again twice, quietly, before telling the person to wait.

**Please check on the server:**

1. **Which rate limit answers 429 on `/api/calls`, and what it counts by:** per address, per user, or overall?
   - Per address: now that the nginx change is live it should stop affecting different users. People on the same campus Wi-Fi still share one public address, though, so the limit must allow for many people behind one address.
   - Overall: it needs raising, or calls need leaving out of it.
2. **Leave the call endpoints out of the general limit, or give them their own, higher one.** What the app sends now:
   - **The caller, while it rings and connects:** about 1.3 requests a second (the call's status and the connection signals, every 1.5 seconds).
   - **The person called, while it rings:** one every 3 seconds.
   - **Both, once the call is live:** one every 6 seconds each.
   - **Everyone with the app open, even with no call:** one check for incoming calls every 3 seconds (20 a minute per person).

   The endpoints:
   - `/api/calls/active`
   - `/api/calls/{id}`
   - `/api/calls/{id}/signals`
   - `POST /api/calls`, `/answer`, `/decline` and `/end`
3. **Calls between different people must be independent.** Only the existing `BUSY` (409) rule should stop a call: the person called is already on another call.
4. **If the backend uses `X-Forwarded-For`, read the first address in it.** After the change it will look like "visitor, visitor".
5. **The relay server for calls on mobile data (TURN).** Many phones on mobile data cannot connect directly to each other. Their voice then goes through the TURN relay, about 50 kbps each way per person.
   - Please confirm a TURN server is returned in `ice_servers`, with a username and credential (also asked in 11.5, item 3).
   - Please confirm how many calls at once it can carry. With 50 calls at once it relays about 5 Mbps.
6. **Test with 10 or more people before launch:** at least 5 calls at the same time, on different networks (Wi-Fi and MTN, Airtel, Glo or 9mobile data). The frontend can help run it.
7. **Longer term, send `call.*` events over the live connection** (`/api/ws`) for ringing, answered, ended and new signals. The app already listens for them. With them the app could stop most of this checking, and the server load would drop a lot.

**How to check it is fixed.** Two pairs of people, on different networks, call at the same time. Both calls should ring, connect and end normally, with no 429 in the server log.

## Section 15. Ringing lasts 1 minute: please set the server's missed-call time to 60 seconds (11 December)

**The owner's decision (11 December):** an unanswered call rings for 1 minute, then cancels by itself.

**What the frontend does (live since 11 December):**
- **Caller's phone:** stops at 60 seconds, shows "No answer" and calls `POST /calls/{id}/end` with `reason: CANCEL`.
- **Receiving phone:** stops on its own about 3 seconds later, in case the caller's message doesn't reach it. It shows "Missed call".

**Please change on the server:**
1. **The clean-up job** turns `RINGING` calls into `MISSED` after 45 seconds (docs/CALLS-BACKEND.md). Please make it **60 seconds**. A server that marks a call missed sooner cuts the ringing short on both phones.
   - The job runs every minute, so it can act up to a minute late. That's fine: the phones stop at 60 seconds by themselves.
2. **Record a call ended this way as `MISSED`, not `CANCELLED`:** when the caller ends a call with `CANCEL` after it has rung for 55 seconds or more.
   - The receiver should see "Missed call" in the chat and get the missed-call alert.
   - A caller who gives up earlier is still `CANCELLED`.

**How to check it is fixed:** call and don't answer.
- Both phones stop after about 1 minute.
- The chat shows "Missed call".
- The receiver gets the missed-call alert.

---

## Section 16. Call alerts for a closed app: the exact format (11 December)

**The phone side is built and live.** The app's service worker (`public/sw.js`) already shows call alerts. It only needs the server to send them (the web push setup in docs/PUSH-BACKEND.md). Until then, someone whose app is closed or whose phone is locked gets nothing when called.

**1. When a call starts** (`POST /calls` succeeds), send a web push to every device of the person called:

```
{ "title": "Tolu Adeyemi is calling", "body": "Incoming voice call about: Ceiling fan repair. Tap to answer.",
  "url": "/messages?chat=CONV_ID", "tag": "call-CALL_ID", "kind": "call" }
```

- **`kind: "call"`:** the phone keeps the alert on screen until it is tapped, vibrates in a long call pattern on Android, and shows an Answer button.
- **Tapping it** opens the chat. The app then finds the ringing call (`GET /calls/active`) and shows the Answer screen.
- **Send it at once,** with the Web Push headers `Urgency: high` and `TTL: 60`. An alert that arrives after the call has stopped ringing is no use.

**2. When the call stops ringing without an answer** (missed, cancelled, or the 1 minute is up), send a second push with the **same tag**. The phone then replaces the ringing alert:

```
{ "title": "Missed call from Tolu Adeyemi", "body": "Tap to call back or send a message.",
  "url": "/messages?chat=CONV_ID", "tag": "call-CALL_ID", "kind": "message" }
```

**3. When the call is answered on another device,** send nothing more. The alert clears when it is tapped.

**4. Please respect the person's alert settings** (`/push/preferences`), but treat calls like messages: on unless the person has turned alerts off.

**What the phone will do, so expectations are right:**
- **Android:** the alert appears with the phone's normal notification sound, once, and vibrates. The app's own ringtone and caller tune play only while the app is open.
- **iPhone:** the alert arrives only if the app was added to the home screen.

## Section 17. For later: no action needed now

These are recorded so nothing is lost. Please do not start them until the team decides.

1. **Ringing like a real phone call with the app closed.** This needs ECLAT CONNECT in the Play Store and App Store, built on top of the same web app. The team is not ready for the stores yet. When it is, the server will need to send:
   - **Android:** a high-priority Firebase Cloud Messaging (FCM) data message for each incoming call, so the app can show its full-screen call screen and play the ringtone.
   - **iPhone:** an Apple VoIP push (PushKit) for each incoming call. Apple requires every one of these to show a call screen at once (CallKit), or it stops delivering them. Only send it for real calls that are still ringing.
2. **A caller tune chosen by the person being called,** the way Nigerian phone networks work. Today each person picks the tune they hear when they call others, saved on their own phone. If the team wants the receiver's choice instead, the server would store each person's caller tune (one of six names) and return it with the call (`GET /calls/{id}`) for the caller's phone to play.
