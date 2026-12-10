# ECLAT CONNECT: Backend work, part 3 (accounts, calls, alerts and real deals)

Prepared by the frontend, 10 December 2026. This follows backend notes part 1 and part 2 (both 10 December) and holds only new items. Nothing here repeats them.

The app side of every item is done and live since 10 December, 13:46. Where the server is not ready yet, the app says so in plain words and changes nothing. All paths are under `/api`.

Thank you for your time on these.

## Part 1. The to-do list

| No. | Item | Priority | Detail |
|---|---|---|---|
| 1 | Suspend, reinstate and delete accounts (admin) | Urgent | 2 |
| 2 | Ring the phone for an incoming call when the app is closed | Urgent | 3.1 |
| 3 | A TURN relay so calls connect on mobile data | Urgent | 3.2 |
| 4 | Site security headers and caching | High | 4 |
| 5 | Phone alerts and emails for deals, Connect Points and deal checks | Urgent | 5 |
| 6 | Stop staged deals: device check, photo dates, chat reading for deal checks | Urgent | 6 |

## Part 2. Suspend, reinstate and delete accounts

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

## Part 3. Calls

**What works:** the call endpoints and the live connection (`/api/ws`) exist on the live server. Two people with the app open can call each other. The app now stops a call that cannot connect after 25 seconds with a clear message, and shows "Reconnecting…" for 12 seconds when the connection drops during a call.

### 3.1 Ring the phone when the app is closed

Today an incoming call only rings if the person has ECLAT CONNECT open. If it is closed, nothing happens. The app is ready for this: the phone's notification code shows a call alert that stays on screen, vibrates like a call and opens the Answer screen.

When `POST /calls` creates a call, please send a Web Push to every subscription of the person being called, at once:

```json
{ "kind": "call", "title": "Ayo is calling", "body": "Incoming voice call. Tap to answer.", "url": "/messages?chat=CONVERSATION_ID", "tag": "call-CALL_ID" }
```

Send it with the Web Push headers `Urgency: high` and `TTL: 45` (the ring time), so a late alert is never shown for a call that already ended. When the call becomes `MISSED`, send a second push with the same `tag` and `"kind": "message"`, title "Missed call from Ayo", so it replaces the ringing alert.

Note: on iPhone, Web Push only reaches people who added ECLAT CONNECT to their home screen and turned on alerts (iOS 16.4 or later). The app already guides iPhone users through that.

### 3.2 A TURN relay

No TURN relay was found: `turn.eclatconnect.com` only resolves through the domain's wildcard and ports 3478 and 5349 do not answer. If calls already return a managed TURN service in `ice_servers`, please tell me and ignore this item. Without TURN, calls usually connect on Wi-Fi but often fail between two people on mobile data, because Nigerian mobile networks hide phones behind carrier NAT. Setup is in CALLS-BACKEND.md ("TURN server"): self-hosted coturn or a managed TURN service, with short-lived credentials per call.

## Part 4. Site security headers and caching

The site sends `Strict-Transport-Security` only. Please add to the web server that serves the frontend:

| Header | Value |
|---|---|
| `X-Content-Type-Options` | `nosniff` |
| `X-Frame-Options` | `DENY` (stops other sites framing ECLAT CONNECT) |
| `Referrer-Policy` | `strict-origin-when-cross-origin` |
| `Permissions-Policy` | `camera=(self), microphone=(self), geolocation=(self)` |

**Caching:** files under `/assets/` have a unique name per release, but are cached for only 10 minutes (`max-age=600`), so phones download the app again every 10 minutes. Please serve `/assets/*` with `Cache-Control: public, max-age=31536000, immutable`. Keep `index.html` and `sw.js` on `no-cache` as now. Brotli compression for JavaScript and CSS would also make the first load faster than gzip.

## Part 5. Phone alerts and emails for deals and Connect Points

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

## Part 6. Stopping staged deals

A staged deal is two friends (or one person with two accounts) "confirming" a deal that never happened, to farm points. Without payments inside the app no rule can make it impossible, so the aim is to make it detectable and not worth the effort. The rules in POINTS-BACKEND.md §3 stay; this adds what the app now sends and what the admin screen now shows.

### 6.1 New fields on `POST /conversations/{id}/deal/confirm`

| Field | Meaning | Please |
|---|---|---|
| `device_id` | A random id kept on the phone (not personal data) | Store it with each confirmation. If buyer and seller confirm from the same `device_id`, add +60 risk ("Same phone") and send the deal to review. Also flag accounts that share a `device_id` with many others. |
| `proof_meta: [{ taken_at, minutes_old }]` | When each proof photo was taken, from the photo file | A photo older than 3 days: +20 risk. Note: photos can lose their date, so a missing date is not a sign of fraud. |

### 6.2 What the admin Deal checks screen shows

Please add `evidence` to each row of `GET /admin/points/deal-checks`. The screen shows each field that is sent, in plain words:

```json
"evidence": { "same_device": false, "same_ip": false, "referred_each_other": false, "pair_deals_90d": 0,
              "listing_price": 15000, "listing_age_hours": 288, "oldest_photo_minutes": 25,
              "photo_reused": false, "phones_verified": true }
```

### 6.3 Let admins read the chat of a deal under review

The screen has "Read the chat and check": it counts each person's messages before the deal, the time from first message to deal, and whether they talked about price and meeting place. Staged deals usually have 1 or 2 messages over a few minutes. Today `GET /admin/conversations/{id}/messages` answers 403 unless the chat was reported. Please also allow it when the conversation has a deal in the Deal checks queue, and keep the audit log entry for every view.

### 6.4 Phone check for risky deals

For a deal with risk 40 or more, the Approve button is locked until the admin ticks "I phoned both people separately and their stories match". The app then sends `{ "checks": { "phoned_both": true } }` with `POST /admin/points/deal-checks/{id}/approve`. Please save it in the audit log.

### 6.5 Recommendations for management

1. **Phone confirmation before deal points.** Confirm each phone number with an SMS or WhatsApp code before someone can earn deal points. A real number per account is the strongest cheap barrier.
2. **Keep deal points modest** compared with everyday points, and keep the 3-day hold and monthly caps, so faking deals is not worth the work.
3. **Later, payment in the app** (for example Paystack) is the only way to prove money changed hands. Once it exists, give full deal points only to deals paid through the app.
