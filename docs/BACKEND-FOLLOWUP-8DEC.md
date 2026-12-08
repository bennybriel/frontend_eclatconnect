# Follow-up for the backend (8 December, evening)

This continues the note I sent earlier today (`BACKEND-NEXT-9DEC.md`). It only has what is new since then. Everything else in that note still stands. All paths are under `/api`.

---

## 1. Correction to the email confirmation item (§1 of the earlier note)

My earlier note said the email holds two different values: a link token and a 6-digit code. **That was wrong, sorry.** A real confirmation email shows the code as a long token, for example `f349e1633d34408489ae8bb7`, not 6 digits. So the button link and the code are most likely the same value.

The app now calls it an **activation code** everywhere, and people can paste either the code or the whole link.

Please check:
- The `?activate=` link in the button carries the same token as the code under it.
- Opening the link does not use up the token. Some email apps and spam scanners open links before the person taps them. If the token is single-use on `GET`, the person's own tap then fails.
- If the account is already confirmed, return `200` with "Your email is already confirmed." instead of an error.
- Log why a token is refused (not found, expired, already used), so failures can be traced.

## 2. Customers can see pending shops (urgent)

`GET /public/providers` returns shops that are not approved. On 8 December it returned 11 shops; 8 of them were the pending copies listed in the earlier note (6 of "Inioluwa Oladejo", 2 of "Ruby Beauty Studio"). Customers saw the same shop several times on the home page.

Please:
- Return only `APPROVED` and active shops from `/public/providers` and `/public/providers/{id}`.
- Delete the copies listed in the earlier note.

The app now shows one card per shop (same name, type and phone). The public list has no status field, so for Ruby Beauty Studio it may show a pending copy instead of the approved one. That settles once the copies are deleted.

## 3. `missing_fields` comes back as labels, not keys

`missing_fields` on `/me/providers` and `/admin/providers` holds labels, for example:

- "Primary category"
- "Business or service description"
- "Nearest landmark or address"
- "Profile photo or business logo"
- "WhatsApp number"

The app expected keys like `category_id` and `image_url`, so it showed missing items as done. The app now matches both by keyword. Please either:
- keep these exact labels, so the matching keeps working; or
- send stable keys (`category`, `description`, `landmark`, `photo`, `whatsapp`, `phone`, `location`, `name`, `email_confirmed`) next to the labels.

## 4. Incomplete profiles reach review and get approved

- A profile goes to `PENDING` while `missing_fields` is still not empty. It should stay `DRAFT` until the list is empty.
- The server counts filler text as a description: "Welcome to my campus catalog…" and slogans like "SHOP SMART. SHOP QUALITY". The app's own check needs at least 80 characters and 12 real words, with no filler or slogan. Please use the same rule (details in `PROFILE-CHECK-BACKEND.md`).
- Admins approved incomplete profiles. "Inioluwa Oladejo" is `APPROVED` with no category, WhatsApp, landmark or photo, and "ECLAT" is `APPROVED` with the filler description. The admin console now warns before approving a profile with problems ("Approve anyway"). A check on the server too would stop it from any client.

## 5. Two small checks

- **CAC certificate photo:** `PUT /providers/{id}` sends `cac_document_url`, but `/admin/providers` never returns it. Please store it and return it, so admins can see the certificate.
- **Phone notifications:** `/push/vapid-public-key` and `/push/subscribe` work. Please confirm the server sends a push for a new chat message, a new quote, approval, and "more info needed". We want alerts to arrive on the lock screen when the app is closed.

## 6. For your information (no action needed)

- The duplicate shops were partly caused by the app: the vendor dashboard created a shop whenever the shop list was empty, including before it had loaded. That is fixed and live. No new copies have appeared since 12:51 on 8 December.
- `GET /ambassador/me` returns 404. That is expected until the ambassador endpoints in `AMBASSADOR-BACKEND.md` are built.

## 7. Two more from a full check of the live site

- **Instant chat does not connect.** In the browser, `wss://frontend.eclatconnect.com/api/ws?token=<sign-in token>` fails on every page. A plain request to `/api/ws` answers `401`, so the route exists. The likely cause is the proxy in front of the API not passing the WebSocket upgrade. For nginx, the `/api/ws` location needs `proxy_http_version 1.1;`, `proxy_set_header Upgrade $http_upgrade;`, `proxy_set_header Connection "upgrade";` and a long `proxy_read_timeout`. Please also check that the socket accepts the normal sign-in token. Until it connects, the app checks for new messages every few seconds, so chat works but is not instant, and incoming calls ring late.
- **Repeated actions.** The app now stops a double tap from sending the same action twice. Please also make these actions safe to receive twice on the server, so a poor connection that retries cannot double up: deal proof (one per conversation and user), reward redemption, daily check-in (already returns 409, good), posting a request, adding a listing, a quote, a review.

## 8. From the tester's report (7 December)

A manual tester (laptop with Firefox and Edge, and an iPhone 13) found three server-side problems:

- **Emails go to Gmail Spam (urgent: people miss their activation code).** Public DNS for `eclatconnect.com` on 8 December has **no SPF record, no DMARC record**, and no DKIM key at the usual selectors. MX is `mail.eclatconnect.com` (DNS at Contabo). Please:
  1. add SPF, for example `v=spf1 mx a include:<your mail provider> ~all`;
  2. turn on DKIM signing for the sending domain and publish its key;
  3. add `_dmarc.eclatconnect.com` with `v=DMARC1; p=none; rua=mailto:<an inbox you read>`, and tighten it later;
  4. send from an address on `eclatconnect.com` that matches SPF and DKIM.

  Then test delivery to Gmail and Outlook (mail-tester.com gives a score).
- **Calling a business fails with "Unexpected server error"** (ECLAT Consultancy, on both devices). The app first calls `POST /conversations`, then `POST /calls`; one of them returns `500`. Please check the server logs for that shop. The app now shows "Calling is not working right now. Send them a message or a voice note instead." in place of the raw error.
- **Three categories named "Electronics"** (`target_type` ALL, BUSINESS and PRODUCT). The app shows one per screen, but a listing saved under one id does not appear when a customer filters by another. Please merge them into one and move listings and requests over. The same applies to any other repeated names.

The tester's other two notes are fixed in the app or are data, not code:
- A request page stayed blank until a reload. This came from the update problem fixed on 8 December: pages now reload themselves after a new version.
- The "Phone screen repair" request is saved with category Plumbing and description "Test". It was posted that way, so it is test data; it can be closed from the admin console.

Thank you.
