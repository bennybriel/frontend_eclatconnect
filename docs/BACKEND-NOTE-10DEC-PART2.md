# ECLAT CONNECT: Backend work, part 2 (artisans, roles and referrals)

Prepared by the frontend, 10 December 2026. This follows the backend note of the same date and holds only new items.

The main items: artisans are saved as businesses, role changes need a fixed format, normal users cannot see who joined with their invite link, admins need to suspend and delete accounts, and calls cannot ring a phone when the app is closed. All paths are under `/api`. The app side of each item is done and live, or ready to go live.

Thank you for your time on these.

## Part 1. The to-do list

| No. | Item | Priority | Detail |
|---|---|---|---|
| 1 | Fix every artisan saved as a business | Urgent | 2.1 |
| 2 | Refuse unknown provider types instead of saving BUSINESS | Urgent | 2.2 |
| 3 | Accept `type` on `PUT /providers/{id}` | Urgent | 2.3 |
| 4 | Role changes: confirm the body, update both role stores, switch the provider type | Urgent | 3.1 |
| 5 | Normal users: show who joined with their invite link | High | 4.1 |
| 6 | Confirm how a normal user's invite code is counted | High | 4.2 |
| 7 | Artisan categories and listings | Normal | 5 |
| 8 | Suspend, reinstate and delete accounts (admin) | Urgent | 6 |
| 9 | Ring the phone for an incoming call when the app is closed | Urgent | 7.1 |
| 10 | A TURN relay so calls connect on mobile data | Urgent | 7.2 |
| 11 | Site security headers and caching | High | 8 |
| 12 | Phone alerts and emails for deals, Connect Points and deal checks | Urgent | 9 |
| 13 | Stop staged deals: device check, photo dates, chat reading for deal checks | Urgent | 10 |

## Part 2. Artisans are saved as businesses

### 2.1 Every artisan page on the live site is a BUSINESS

**What people see.** An artisan signs up, or an admin changes someone to Artisan, and they get the business dashboard: "Add product", "My shop". Customers find them under Businesses, not Artisans.

**Cause (mostly the app, now fixed).** The server's word for an artisan's page is `ARTISAN` ("Provider type filter: BUSINESS or ARTISAN" in the API description). The app sent `PROFESSIONAL`, which the server does not know, so every artisan page was saved as `BUSINESS`. On 10 December all 14 pages on `/public/providers` were `BUSINESS`.

**What the app does now.** It sends `ARTISAN` when creating a page, filters with `type=ARTISAN`, and opens the artisan dashboard for anyone whose role is ARTISAN, whatever their page's type. When an artisan saves their profile, the app sends `"type": "ARTISAN"` so their page corrects itself (see 2.3).

**Fix (one-off).** For every user whose role is `ARTISAN`, set their provider's `type` to `ARTISAN`. Then check `GET /public/providers?type=ARTISAN` returns them.

### 2.2 Refuse unknown provider types

`POST /providers` with an unknown `type` (for example `PROFESSIONAL`) was saved as `BUSINESS` with no error. Please return `400` with a message such as "type must be BUSINESS or ARTISAN". Optionally accept `PROFESSIONAL` as another word for `ARTISAN`.

Also: when the server creates a page at sign-up from `business_name`, use the sign-up `role` (`ARTISAN` gives `type: ARTISAN`).

### 2.3 Accept `type` on `PUT /providers/{id}`

The app now sends `"type": "ARTISAN"` or `"type": "BUSINESS"` when the page's type does not match the owner's role. Please accept it from the owner, only with these two values. If you prefer to keep type changes for admins only, tell me and the app will stop sending it.

## Part 3. Role changes

### 3.1 Role change format and side effects

This replaces the open questions in item 2.6 of the first note.

**What the app sends now.** The API description's own example: `PATCH /admin/users/{id}/roles` with `{ "roles": ["ARTISAN"] }`, role names in capitals. If that answers with an error, the app tries the role id. After every change it reads the person back from `GET /admin/users` and tells the admin whether the role really changed.

**Please check.**
1. `{ "roles": ["ARTISAN"] }` is the right body. If a body is not understood, return `400`, not `200`.
2. A change updates both the single `role` field and the `roles` list, so `GET /me`, `GET /admin/users` and the sign-in agree.
3. Moving someone between `VENDOR` and `ARTISAN` also switches their provider's `type` (`BUSINESS` and `ARTISAN`). Moving a customer to `VENDOR` or `ARTISAN` reuses their page if they have one, never a second copy.
4. Admin access starts without a 403 after the change (end their old sessions, or read the role from the database on each request).

**Test.** Change a test customer to Artisan, sign in as them: the artisan dashboard opens and their page appears under Artisans once approved.

## Part 4. Referrals and invites

The ambassador side is in the API description and the app uses it: `GET /ambassador/me`, `GET /ambassador/referrals?kind=USER|VENDOR`, the leaderboard and the admin screens. An ambassador sees every user and vendor who joined with their code, with a stage for each.

Normal users are the gap. The Rewards page shows their invite link (`invite_code` from `GET /points/me`), but they cannot see who joined with it.

### 4.1 Show a user who joined with their link

Please add `GET /points/invites` (or `GET /me/invites`), returning the people who signed up with the user's code:

| Field | Notes |
|---|---|
| `id` | |
| `name` | First name and initial only, for example "Kemi O." Never email or phone. |
| `joined_at` | |
| `stage` | `JOINED`, `EMAIL_CONFIRMED`, `ACTIVE` (used the app), or `QUALIFIED` (counts for points) |
| `points` | Points this invite earned the user so far, if any |

The app will show it under "Invite friends" on the Rewards page: "3 friends joined, 2 earned you points".

### 4.2 How a normal user's invite code is counted

`POST /auth/register` takes `referral_code`, described as an "ambassador referral code". The app sends whatever code came with the link, for ambassadors and normal users alike (`/join?ref=CODE`). Please confirm:
1. A normal user's `invite_code` is accepted in `referral_code`, and links the new account to them.
2. The code is fixed at sign-up and never changes, so each person counts for one inviter only.
3. When the inviter earns points: at sign-up, at email confirmation, or after the new person's first real activity (the framework says to reward real conversions, not sign-ups).
4. A user cannot use their own code, and one device or phone number cannot be counted many times.

**Test.** Open `/join?ref=<a test user's invite_code>` on another phone, sign up, confirm the email. The inviter sees the new person in the list from 4.1, and gets points when the agreed stage is reached.

## Part 5. Artisan categories and listings

- `GET /categories?type=ARTISAN` should return skills (repairs, tailoring, hair, wiring, tutoring and similar), not product categories. Please check the list has them.
- Artisans add listings with `kind: SERVICE` (a skill) or `kind: PROJECT` (past work), never `PRODUCT`. Optionally refuse `PRODUCT` from an artisan's page.

## Part 6. Suspend, reinstate and delete accounts

The admin's Users and access screen now has **Suspend** (or **Reinstate**) and **Delete** on every person. Each asks for a reason; Delete also asks the admin to type the person's email. Until these endpoints exist, the app says "The server cannot do this yet" and changes nothing. Admins and the signed-in admin's own account cannot be suspended or deleted from the screen; please enforce that on the server too (return `409`).

| Endpoint | Body | Does |
|---|---|---|
| `POST /admin/users/{id}/suspend` | `{ reason, note? }` | The person cannot sign in (return `403` with "Your account is suspended. Contact support@eclatconnect.com."), their current sessions end, and their shop, listings and requests are hidden from everyone. Nothing is deleted. |
| `POST /admin/users/{id}/unsuspend` | `{ note? }` | Undoes the suspension and shows their things again. |
| `DELETE /admin/users/{id}` | `{ reason, note? }` | Closes the account for good: cannot sign in, shop, listings, requests and reviews taken down, push subscriptions removed. Please keep the row (soft delete) with the email freed or anonymised, so chat history and the audit log stay consistent. |

**Please also:**
1. Return `status: "SUSPENDED"` (or `suspended: true`) on each user in `GET /admin/users`, so the screen can show it and count it.
2. Write every suspend, reinstate and delete to the audit log with the admin, the reason and the note.
3. Email the person when they are suspended, reinstated or deleted, with the reason.
4. A deleted person's chats show "Deleted account" to the other side.

## Part 7. Calls

**What works:** the call endpoints and the live connection (`/api/ws`) exist on the live server. Two people with the app open can call each other. The app now stops a call that cannot connect after 25 seconds with a clear message, and shows "Reconnecting…" for 12 seconds when the connection drops during a call.

### 7.1 Ring the phone when the app is closed

Today an incoming call only rings if the person has ECLAT CONNECT open. If it is closed, nothing happens. The app is ready for this: the phone's notification code shows a call alert that stays on screen, vibrates like a call and opens the Answer screen.

When `POST /calls` creates a call, please send a Web Push to every subscription of the person being called, at once:

```json
{ "kind": "call", "title": "Ayo is calling", "body": "Incoming voice call. Tap to answer.", "url": "/messages?chat=CONVERSATION_ID", "tag": "call-CALL_ID" }
```

Send it with the Web Push headers `Urgency: high` and `TTL: 45` (the ring time), so a late alert is never shown for a call that already ended. When the call becomes `MISSED`, send a second push with the same `tag` and `"kind": "message"`, title "Missed call from Ayo", so it replaces the ringing alert.

Note: on iPhone, Web Push only reaches people who added ECLAT CONNECT to their home screen and turned on alerts (iOS 16.4 or later). The app already guides iPhone users through that.

### 7.2 A TURN relay

No TURN relay was found: `turn.eclatconnect.com` only resolves through the domain's wildcard and ports 3478 and 5349 do not answer. If calls already return a managed TURN service in `ice_servers`, please tell me and ignore this item. Without TURN, calls usually connect on Wi-Fi but often fail between two people on mobile data, because Nigerian mobile networks hide phones behind carrier NAT. Setup is in CALLS-BACKEND.md ("TURN server"): self-hosted coturn or a managed TURN service, with short-lived credentials per call.

## Part 8. Site security headers and caching

The site sends `Strict-Transport-Security` only. Please add to the web server that serves the frontend:

| Header | Value |
|---|---|
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` (stops other sites framing ECLAT CONNECT) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(self), microphone=(self), geolocation=(self)` |

**Caching:** files under `/assets/` have a unique name per release, but are cached for only 10 minutes (`max-age=600`), so phones download the app again every 10 minutes. Please serve `/assets/*` with `Cache-Control: public, max-age=31536000, immutable`. Keep `index.html` and `sw.js` on `no-cache` as now. Brotli compression for JavaScript and CSS would also make the first load faster than gzip.

## Part 9. Phone alerts and emails for deals and Connect Points

**What people see.** With the app closed, nothing arrives when the other person confirms a deal, when points are released, or when a deal check or reward needs an admin. Inside the app, the notifications show.

**Why.** The push plan (PUSH-BACKEND.md) only listed chat messages, broadcasts, request replies and shop approval. Deals, points and deal checks were never on it. A second cause: the server sends a push only when the person has no open live connection, and a phone keeps that connection open in the background for a while.

**What the app does now.** It closes its live connection 20 seconds after leaving the screen (except during a call), so the server sees the person as away. It also sends `{ "type": "presence", "data": { "visible": true|false } }` over the live connection whenever the app goes on or off screen. Please treat `visible: false` as away for pushes. The Notifications page now shows each person whether alerts are on for their phone, how to fix it, and a test button.

**Please send a Web Push (and add an in-app notification) for:**

| Event | Who | Example |
|---|---|---|
| The other person confirmed the deal | The person who has not confirmed yet | "Ayo confirmed your deal for iPhone 11. Confirm it too to get your points." |
| Both confirmed | Both | "Deal confirmed. 200 CP are on hold for 3 days." |
| Points released | The earner | "200 Connect Points are now yours to spend." |
| Deal approved or rejected by an admin | Both | Use the admin's message |
| Points from any rule (check-in streak, review approved, invite) | The earner | "You earned 20 CP for your review." |
| Reward redeemed, fulfilled or rejected | The person | "Your Airtime ₦500 is on its way." |
| A deal check, reward or shop reward waits for review | Every admin | "1 deal needs checking." (at most one alert per admin every 30 minutes) |

Push payload: `{ "kind": "deal" | "points" | "admin", "title", "body", "url", "tag" }`. Use `url` `/messages?chat=CONVERSATION_ID` for deals, `/rewards` for points and `/admin?tab=points` for admins.

**Emails.** Send an email too for: deal confirmed by both, points released, deal rejected, reward fulfilled, and (for admins) a daily summary of deal checks and rewards waiting. Respect the person's email settings.

## Part 10. Stopping staged deals

A staged deal is two friends (or one person with two accounts) "confirming" a deal that never happened, to farm points. Without payments inside the app no rule can make it impossible, so the aim is to make it detectable and not worth the effort. The rules in POINTS-BACKEND.md §3 stay; this adds what the app now sends and what the admin screen now shows.

### 10.1 New fields on `POST /conversations/{id}/deal/confirm`

| Field | Meaning | Please |
|---|---|---|
| `device_id` | A random id kept on the phone (not personal data) | Store it with each confirmation. If buyer and seller confirm from the same `device_id`, add +60 risk ("Same phone") and send the deal to review. Also flag accounts that share a `device_id` with many others. |
| `proof_meta: [{ taken_at, minutes_old }]` | When each proof photo was taken, from the photo file | A photo older than 3 days: +20 risk. Note: photos can lose their date, so a missing date is not a sign of fraud. |

### 10.2 What the admin Deal checks screen shows

Please add `evidence` to each row of `GET /admin/points/deal-checks`. The screen shows each field that is sent, in plain words:

```json
"evidence": { "same_device": false, "same_ip": false, "referred_each_other": false, "pair_deals_90d": 0,
              "listing_price": 15000, "listing_age_hours": 288, "oldest_photo_minutes": 25,
              "photo_reused": false, "phones_verified": true }
```

### 10.3 Let admins read the chat of a deal under review

The screen has "Read the chat and check": it counts each person's messages before the deal, the time from first message to deal, and whether they talked about price and meeting place. Staged deals usually have 1 or 2 messages over a few minutes. Today `GET /admin/conversations/{id}/messages` answers 403 unless the chat was reported. Please also allow it when the conversation has a deal in the Deal checks queue, and keep the audit log entry for every view.

### 10.4 Phone check for risky deals

For a deal with risk 40 or more, the Approve button is locked until the admin ticks "I phoned both people separately and their stories match". The app then sends `{ "checks": { "phoned_both": true } }` with `POST /admin/points/deal-checks/{id}/approve`. Please save it in the audit log.

### 10.5 Recommendations for management

1. **Phone confirmation before deal points.** Confirm each phone number with an SMS or WhatsApp code before someone can earn deal points. A real number per account is the strongest cheap barrier.
2. **Keep deal points modest** compared with everyday points, and keep the 3-day hold and monthly caps, so faking deals is not worth the work.
3. **Later, payment in the app** (for example Paystack) is the only way to prove money changed hands. Once it exists, give full deal points only to deals paid through the app.
