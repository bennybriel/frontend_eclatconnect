# ECLAT CONNECT: Backend work for the senior developer

Covers the work found on 7, 8 and 9 December 2026. Prepared by the frontend, 10 December 2026.

This note brings together everything the frontend needs from the server, from the 7 December manual test, the 8 December check of the live site, and the 9 December fixes. Part 1 is the to-do list, most urgent first. Parts 2 to 5 give the detail for each item. The appendices hold the full specifications already shared as separate notes.

All paths are under `/api`. No existing endpoint, table or sign-in flow has to change in a breaking way: every item is a fix or an addition. The app already copes with each problem in the meantime, and switches on by itself as each fix lands.

Thank you for your time on these.

## Part 1. The to-do list

| No. | Item | Priority | Detail |
|---|---|---|---|
| 1 | Emails land in Gmail Spam: add SPF, DKIM and DMARC | Urgent | 2.1 |
| 2 | Email confirmation link: same token as the code, not used up by scanners | Urgent | 2.2 |
| 3 | Customers can see pending shops on `/public/providers` | Urgent | 2.3 |
| 4 | Duplicate shop profiles: delete the copies, allow one per type | Urgent | 2.4 |
| 5 | Calling a business fails with a 500 error | Urgent | 2.5 |
| 5b | Role changes do not stick; new admins get error 403 | Urgent | 2.6 |
| 6 | Instant chat: WebSocket upgrade blocked at the proxy | High | 3.1 |
| 7 | Incomplete profiles reach review and get approved; run the automatic check | High | 3.2 |
| 8 | The admin's "more info" reason never reaches the vendor | High | 3.3 |
| 9 | `GET /admin/activity/summary` returns 500 | High | 3.4 |
| 10 | CAC and SMEDAN: accept SMEDAN numbers, store the certificate photo | High | 3.5 |
| 11 | Duplicate categories: merge the three "Electronics" | High | 3.6 |
| 12 | Duplicate areas and wrong saved addresses | High | 3.7 |
| 13 | Remove test accounts and test data | High | 3.8 |
| 14 | Make repeated actions safe to receive twice | Normal | 3.9 |
| 15 | Phone notifications: confirm events, ring for incoming calls, TURN server | Normal | 3.10 |
| 16 | Tell existing vendors about the CAC/SMEDAN step | Normal | 3.11 |
| 17 | Confirm the shapes of four endpoints the app now uses | Normal | Part 4 |
| 18 | Admin console additions | Next | Part 5 |
| 19 | Larger features already specified: active users, ambassadors, points, push | Next | Appendices |

## Part 2. Urgent

### 2.1 Emails land in Gmail Spam

**What people see.** The tester (7 December) found every ECLAT CONNECT email in Gmail Spam, including the activation code. People who miss it cannot sign in.

**Why.** Public DNS for `eclatconnect.com`, checked on 8 December, has no SPF record, no DMARC record and no DKIM key at the usual selectors. MX is `mail.eclatconnect.com` (DNS at Contabo). Gmail treats unsigned mail from an unverified domain as suspicious.

**Fix.**
1. Add SPF, for example `v=spf1 mx a include:<your mail provider> ~all`.
2. Turn on DKIM signing for the sending domain and publish its public key.
3. Add `_dmarc.eclatconnect.com` with `v=DMARC1; p=none; rua=mailto:<an inbox you read>`, and tighten it later.
4. Send from an address on `eclatconnect.com` that matches SPF and DKIM.

**Test.** Send a sign-up email to Gmail and Outlook; it should land in the Inbox. mail-tester.com gives a score.

### 2.2 Email confirmation link

**What people see.** Tapping **Confirm email** sometimes answers "Invalid or expired activation link / token".

**Note.** An earlier note said the link and the code hold different values. That was wrong: a real email shows the code as a long token (for example `f349e1633d34408489ae8bb7`), so they are most likely the same value. The app now calls it an activation code everywhere and accepts either the code or the whole link.

**Please check.**
- The `?activate=` link carries the same token as the code under it.
- Opening the link does not use up the token. Email apps and spam scanners open links before the person taps them; if the token is single-use on `GET`, the person's own tap then fails.
- If the account is already confirmed, return `200` with "Your email is already confirmed." instead of an error. People tap twice.
- Log why a token is refused (not found, expired, already used).

**What the app does.** For each link it tries `POST /auth/activate?token=X` with body `{ "token": X }`, then `GET /auth/activate?token=X`. If both fail, the person lands on **Activate with a code**, not a dead end.

**Test.** Sign up a test artisan, tap the button in the email, and land on the dashboard with "Your email is confirmed."

### 2.3 Customers can see pending shops

`GET /public/providers` returns shops that are not approved. On 8 December it returned 11 shops; 8 were pending copies. Customers saw the same shop several times on the home page.

**Fix.** Return only `APPROVED` and active shops from `/public/providers` and `/public/providers/{id}`.

### 2.4 Duplicate shop profiles

**What happened.** Some accounts own several shop profiles of the same type: one `APPROVED` and several `PENDING`. `GET /me/providers` returned a pending one first, so the vendor saw "Your profile is being reviewed" after approval.

**Cause.** Partly the app: the vendor dashboard created a shop whenever the shop list was empty, including before it had loaded. That is fixed and live; no new copies have appeared since 12:51 on 8 December. A role change by an admin may also create a new profile.

**Fix.**
1. Do not create a new profile when a role is assigned or changed, or when an existing vendor signs up again. Reuse the existing one.
2. `POST /providers` when the user already owns a profile of that type: return the existing one (`200`), or `409` with its id.
3. Enforce one profile per user per type with a unique constraint.
4. Return `/me/providers` with the `APPROVED` profile first.
5. Delete these copies (please delete, not reject, so no rejection email goes out). Move any listings, quotes or chats to the kept profile; there should be none.

| Shop | Keep (APPROVED) | Delete (all PENDING, created 8 Dec) |
|---|---|---|
| Inioluwa Oladejo | `376195aa-f4b5-48c6-aa78-500e16797521` | `059f3082-4187-4c0a-922d-2ee176e79e33`, `0c7f39a5-e6ca-4dc3-8cbd-31da29da4101`, `d9e362c1-d17d-45c8-9fef-a9d2f68b2bca`, `aff6c128-7939-4acd-8263-b793f7fa4fdd`, `ce9fb981-f012-4c1c-9541-e49b25c58034` |
| Ruby Beauty Studio | `cbca0609-dbce-4260-953c-29f1f12e9dbf` | `fe2b911d-db78-4700-a708-51750cc583b4`, `271734e3-01c6-48d7-a1c0-93ddd9dcff27` |

"Abolarinwa Grace" also owns two profiles. These ids were read on 8 December at 13:40; please check `GET /admin/providers` again before deleting.

### 2.5 Calling a business fails with a 500 error

**What people see.** The tester called ECLAT Consultancy from an HP laptop and an iPhone 13. Both showed "Unexpected server error" and no call started.

**Why.** Starting a call makes two requests: `POST /conversations`, then `POST /calls`. One of them returns `500`. Please check the server log for that shop at the time of the test (7 December).

**What the app does now.** It shows "Calling is not working right now. Send them a message or a voice note instead." in place of the raw error. Since 9 December calls also work in Safari and Firefox, so once the 500 is fixed they should work on all main browsers.

### 2.6 Role changes do not stick, and new admins get error 403

**What the team sees (10 December).** An admin gave a person the Admin role, but on that person's side the console showed "server error 403". Changing another person from Customer to Professional (Artisan) did not change their role.

**What the app sends.** `PATCH /admin/users/{id}/roles` with body `{ "roles": ["<role id>"], "role_id": "<role id>" }`, using the role ids from `GET /admin/roles`. The app now reads the person back from `GET /admin/users` after every change and reports when the role did not change.

**Please check.**
1. **The body the endpoint expects.** The API description only says "body object". Please confirm the field (`roles` with ids, `role_ids`, or role names) and tell me, so the app sends exactly that. If the request is accepted but the body is not understood, please return `400` instead of `200`.
2. **Both role stores.** Users have the single `role` field and the `roles` list. Please make a role change update both, so `GET /me`, `GET /admin/users` and the sign-in all agree. The app now shows "Two roles saved" for any account where they differ.
3. **Admin access after a role change (the 403).** If admin checks read the role from the sign-in token, a person given Admin keeps being refused until they sign in again. Either check the role from the database on each request, or end that user's sessions when their role changes, so the next request asks them to sign in. The app now shows a clear "Sign out and sign in again" screen on a 403.
4. **Permissions on the Admin role.** If access comes from RBAC permissions, check that the Admin role has its permissions assigned in `GET /admin/roles`. A role with no permissions gets 403 everywhere.
5. **Vendors and artisans.** When someone becomes Business (VENDOR) or Professional (ARTISAN), please make sure their dashboard works: reuse their existing provider profile, or create one if they have none (see 2.4: never a second copy).

**Test.** Change a test customer to Professional, then sign in as them: the dashboard opens. Change a test account to Admin, sign in as them: the admin console loads with no 403.

## Part 3. High and normal priority

### 3.1 Instant chat does not connect

`wss://frontend.eclatconnect.com/api/ws?token=<sign-in token>` fails on every page. A plain request to `/api/ws` answers `401`, so the route exists. The likely cause is the proxy in front of the API not passing the WebSocket upgrade.

**Fix (nginx).** In the `/api/ws` location:
- `proxy_http_version 1.1;`
- `proxy_set_header Upgrade $http_upgrade;`
- `proxy_set_header Connection "upgrade";`
- a long `proxy_read_timeout` (for example 3600s).

Please also check the socket accepts the normal sign-in token. Until it connects, the app checks for new messages every few seconds: chat works but is not instant, and incoming calls ring late.

### 3.2 Incomplete profiles reach review and get approved

- A profile goes to `PENDING` while `missing_fields` is still not empty. It should stay `DRAFT` until the list is empty.
- The server counts filler text as a description: "Welcome to my campus catalog on ECLAT CONNECT." and slogans like "SHOP SMART. SHOP QUALITY".
- Admins approved incomplete profiles: "Inioluwa Oladejo" is approved with no category, WhatsApp, landmark or photo; "ECLAT" is approved with the filler description. The admin console now warns before approving ("Approve anyway"), but a server check would stop it from any client.

**Fix.**
1. Stop adding the filler description at sign-up, and empty it on shops that have exactly that text.
2. Run the automatic profile check when a profile is submitted; send incomplete ones to `MORE_INFO` with a list of what to fix. The full rules are in Appendix A.

**`missing_fields` labels.** It comes back as labels ("Primary category", "Business or service description", "Nearest landmark or address", "Profile photo or business logo", "WhatsApp number"), not keys. The app now matches both. Please keep these exact labels, or send stable keys next to them: `category`, `description`, `landmark`, `photo`, `whatsapp`, `phone`, `location`, `name`, `email_confirmed`.

### 3.3 The admin's "more info" reason never reaches the vendor

When an admin sets `MORE_INFO` with a `reason`, the vendor only gets a fixed notification, with no email and no reason. Please:
1. Store the reason as `status_reason` when the status is set to `MORE_INFO` or `REJECTED`; return it on `GET /me/providers` and `GET /admin/providers`. The dashboard already shows it as "Message from our team".
2. Support a `{reason}` placeholder in the `PROVIDER_MORE_INFO` and `PROVIDER_REJECTED` notifications.
3. Add a `PROVIDER_MORE_INFO` email with the reason (line breaks kept) and a button to `https://eclatconnect.com/workspace`.

### 3.4 `GET /admin/activity/summary` returns 500

The admin Active users tab shows "The server could not count active users". `/admin/activity/daily` works. Please check the server log. Also: the SUSPICIOUS red flag uses "same IP address". On campus and hostel Wi-Fi many honest students share one IP, so please weigh device, phone and payout details first and treat a shared IP alone as a weak signal. Full specification: Appendix B.

### 3.5 CAC and SMEDAN registration

Since 9 December a vendor chooses CAC or SMEDAN and enters the number. A profile reaches 100% only with one of them, and the Verified badge (separate from Approved) needs a checked number.

- **Accept SMEDAN numbers in `cac_number`.** The app saves them as `SMEDAN <number>`, for example `SMEDAN SUIN/123/4567`. Please accept letters, digits, spaces, "/" and "-", up to 30 characters. CAC numbers stay as `RC1234567` or `BN1234567`.
- **Certificate photo.** `PUT /providers/{id}` sends `cac_document_url`, but `/admin/providers` never returns it. Please store it and return it on `GET /me/providers` and `GET /admin/providers` only, never on `/public/...`: it is a private document.
- **Verification.** Admins need a way to set `cac_verified` after checking the number, for example `PATCH /admin/providers/{id}/cac { "verified": true }`. The shop page shows "CAC registered" or "SMEDAN registered" only when `cac_verified` is true.

### 3.6 Duplicate categories

The server has three categories named "Electronics" (`target_type` ALL, BUSINESS and PRODUCT). The app shows one per screen, but a listing saved under one id does not appear when a customer filters by another.

**Fix.** Merge them into one and move listings, shops and requests to the kept id. Do the same for any other repeated names. A "merge" action in the admin console (Categories and locations) would need an endpoint such as `POST /admin/categories/{id}/merge { "into": "<kept id>" }`.

### 3.7 Duplicate areas and wrong saved addresses

Customers reported that shop locations did not match where the shops are. The app side is fixed and live (9 December): each area shows once, the chosen area wins over old default text, and every shop and listing has "See on map". The server side:

1. **Merge the duplicate areas.** The area list has 16 entries for 11 places. Move every shop, listing and request from the removed id to the kept id, then delete the removed id. The team will confirm the final names and landmarks first (the area proposal is sent separately).

| Area | Keep | Remove |
|---|---|---|
| Under G | `4d17df59-fd0e-443b-8a85-54dcdd3e17b0` | `e973d6dc-9360-475d-8fa5-5c63e24252a2` |
| Adenike | `f8c8bb42-20e3-4d4c-a4e8-27b0a9b08874` (Opposite LAUTECH Secondary Gate), or as the team confirms | `09e4b83a-8942-42fd-8078-b44d0e65429f` (Around Bovas & First Gate) |
| Aroje | `2076a85c-a689-4554-8af4-0a6731bf06e6` | `13a8bf66-0f69-4af1-8f42-43f7c0021493` |
| LAUTECH Campus | `4b3ae3e0-47d0-4979-959f-7de2a691f9ce` (LAUTECH Campus) | `73aad2f3-cb08-4a72-ac87-915f1b49c55c` (LAUTECH Campus / College) |
| Isale General | `bc825245-32f1-4df2-92ee-5bf8bdd3acec` (Isale General) | `3e04fcc7-db09-4516-991b-b7cda5b3bbd4` (General Hospital Area) |

2. **Stop the default address.** Shops with no address are saved as "Under G / LAUTECH, Ogbomoso", whatever area was chosen. Save the chosen area instead ("Takie Square, Ogbomoso"), or leave it empty.
3. **Correct saved data.** Shops and listings whose `location` text names a different area from their `location_id`, for example the NIYOT STORE listings (area Isale General, address "Under G, Ogbomoso"). Setting the text to "<area>, Ogbomoso" where it names another area is enough.
4. **Return `location_id` on `/public/providers`.** Today only `location_area` comes back, and some shops have neither.
5. **Later:** latitude and longitude per shop, so "See on map" can drop an exact pin.

### 3.8 Remove test accounts and test data

Test accounts, the "Phone screen repair" request (category Plumbing, description "Test") and other test listings are mixed with real data. The team will list the test accounts; please delete them with their requests, listings, quotes and chats. A delete (not a rejection) avoids sending emails to them.

### 3.9 Make repeated actions safe to receive twice

The app now stops a double tap from sending the same action twice. Please also make these safe on the server, so a poor connection that retries cannot double up: deal proof (one per conversation and user), reward redemption, daily check-in (already returns 409, good), posting a request, adding a listing, a quote and a review.

### 3.10 Phone notifications and calls

- `/push/vapid-public-key` and `/push/subscribe` work. Please confirm the server sends a push for: a new chat message, a new quote, approval, and "more info needed", so alerts reach the lock screen when the app is closed.
- **Incoming calls.** Send a push when a call starts, so the phone rings when the app is closed. Today a call rings only while the other person has the app open.
- **TURN relay server.** Without one, many calls between two phones on mobile data cannot connect. Return it with credentials in the ICE server list the app already reads (`CALLS-BACKEND` specification). The app ignores TURN entries without credentials.

### 3.11 Tell existing vendors about the CAC/SMEDAN step

Existing profiles dropped to 90% when the registration number became required. The team can send an in-app Broadcast today. A push or email to every vendor needs the server to send it.

## Part 4. Endpoints the app now uses: please confirm their shapes

| Endpoint | Where in the app | What the app assumes |
|---|---|---|
| `GET` / `PATCH /push/preferences` | Account, "Offers and promotions" switch | A boolean `promotions_enabled` (also accepts a boolean key containing "promo" or "market"). PATCH sends `{ "promotions_enabled": false }`, and the reply has the same shape. |
| `GET /public/listings/match-request?title=&q=&description=&category_id=` | Post a request: "Already on ECLAT CONNECT" box | An array (or `{ content: [] }`) of listings or shops with `id`, `name` or `title`, `type`, `image_url`, `price`, `provider_name`. At most 4 shown. |
| `POST /me/change-password` (falls back to `/auth/change-password`) | Account, "Change password" | Body `{ current_password, new_password }`. A wrong current password returns `400` or `401`. Please keep the session valid after the change. |
| `POST` and `GET /auth/activate?token=` | Confirmation links | See 2.2. |

**Endpoints intentionally not used (no action needed):** `/listings/{id}/request-notification` and `/providers/{id}/request-notification` (chat already notifies the seller); `/requests/{id}/fulfill` (the app uses `/requests/{id}/close`); `/me/favorites/ids`, `/me/provider-profile`, `/reviews/provider/{id}` (covered by other routes); `/admin/logs`, `/admin/activities`, `/admin/roles/assign`, `/admin/notifications/broadcast`, `/whatsapp/logs` (legacy aliases); old `/chat/*`, `/whatsapp/webhook`, `/push/resubscribe`.

## Part 5. Admin console: server work for the next features

The admin console was improved on 9 December: clicking a person opens their full record and all their shops. These next features need the server:

| Feature | Server work |
|---|---|
| A person's history: sign-ins, requests, chats, reviews, reports against them | One endpoint per person, for example `GET /admin/users/{id}/summary` |
| Shop history: who approved, rejected or edited it, and when | The audit log, filterable by shop |
| Suspend or block a person, not only a shop | A blocked person cannot sign in or post |
| Private admin notes on a person or shop | Store and return notes with author and date |
| Call log: who called whom, answered or missed, how long | Return the calls already recorded, for admins |
| Keyword alerts for scams in chats ("send money first", account numbers) | Flag the chat for the team to review |
| Weekly summary: new users, shops, requests, quotes, deals, calls | One summary endpoint, optionally a weekly email |
| Merge categories and areas | See 3.6 and 3.7 |

## Part 6. How to check progress

The admin console has a **Backend checklist** that tests each item against the live server with read-only requests and shows "X of Y backend items ready". **Ready** means the endpoint answered; **Not yet** means 404, 405 or 501; **Error** means a 5xx. Items that create data are marked "Test by hand", with steps to try on staging.

## Appendices

The full specifications below were shared as separate notes on 7 and 8 December. They are included here so everything is in one file. Where they differ from Parts 2 to 5, Parts 2 to 5 are newer and win.

- Appendix A. Automatic profile check
- Appendix B. Active users
- Appendix C. Ambassador programme, CAC number and sign-up
- Appendix D. Phone notifications (Web Push)
- Appendix E. Connect Points (user rewards)
