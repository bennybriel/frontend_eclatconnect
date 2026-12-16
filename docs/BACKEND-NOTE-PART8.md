# ECLAT CONNECT: Backend work, part 8

Prepared by the frontend team, 16 December 2026. This follows part 7, which is still the main list. Part 8 adds what came up after it was sent, and what a full check of the app found the same day (section 4).

Thank you for your time on these.

## Section 1. The to-do list

In order of importance. The section number says where the details are.

| # | Item | Section | Priority |
|---|---|---|---|
| 1 | Check that the community invite reaches people on WhatsApp (free text or an approved template) | 3 | High: the owner sends it to every approved vendor this week |
| 2 | Keep a shop an admin hid hidden (signing in or posting must not show it again) | 2 | High: the owner's request, 16 December |
| 3 | One approval message on WhatsApp, not two | 3 | Normal |
| 4 | A way to hide a person, not only their shop | 2 | Normal |
| 5 | The community link in the approval email | 3 | Normal |
| 6 | The "verify your email" preview fails (500) | 4 | Normal |
| 7 | Vendor insights: views and taps per shop | 4 | Normal |
| 8 | The price on quote and offer messages in chats | 4 | Normal |
| 9 | The WhatsApp history is slow (about 4 seconds) | 4 | Low |

Part 7 is otherwise unchanged. Its top items (telling every vendor about new requests, merging duplicate categories, one shop per account) still come first. **Thank you for fixing the admin users list and the Active users totals** (part 7, section 4): both answered 200 on 16 December.

## What changed in the app (16 December)

- **Two WhatsApp communities.** Businesses are invited to the Business Vendors community and artisans to the Skilled Professionals community, each with the owner's own approval message and link. The invite goes out when an admin approves a shop, from the admin page **Vendor community** (for shops approved earlier), and as a Join card on the vendor's dashboard. It is sent with `POST /admin/whatsapp/send { phone, message }`.
- **Hide from the public.** Every approved shop in the admin's Businesses and Artisans lists now has **Hide from the public**, and a hidden one has **Make visible**. Any admin can use it on any shop, including an admin's own shop.
- **"Posted by" instead of "Sold by"** on items. "Sold by" read as if the item was already sold. This is text only; nothing is needed from the server.
- **Admins who run a shop can switch** between the admin console (**My shop**) and their vendor page (**Admin console**). Admins without a shop still go to the console. Shops owned by admin accounts carry an **Admin** label in the admin lists, and are left out of the community invites.
- **Tidy-ups from the full check:** the vendor menu no longer shows "Enquiries" and "Insights" as "Coming soon" (customers reach vendors through Messages and Customer requests). A price offer in a chat shows as "Quote" or "Offer" with its price, instead of "coming soon". A shop hidden by an admin tells its owner so, instead of "not visible yet".

## Section 2. Hide a shop or a person from the public (the owner's request, 16 December)

**What the owner wants.** An admin can hide any account from what the public sees. The first case: the owner's own admin account has an approved shop, and it shows on the public Businesses list as one of the 28 shops. There are other admins too, so it has to work for every admin, and for any other account.

**What the app does now.** Hide sends `PATCH /admin/providers/{id}/active` with `{ "active": false }`. Make visible sends the same with `{ "active": true }`; the app already used this for shops the server hid after 30 days without use (`inactive_reason: DORMANT`). If the server refuses, the admin sees "The server does not let admins hide a shop yet".

**Tried on the live server on 16 December: it works.** The owner's shop was hidden from the admin page. The server saved `active: false` with `inactive_reason: "ADMIN"`, the shop left `GET /public/providers`, and `GET /public/providers/{id}` answers 404. Thank you.

**Please check:**
1. **It stays hidden until an admin shows it again.** Signing in, posting, or editing the shop must not switch it back on (the automatic 30-day DORMANT hide comes back on activity; the ADMIN one should not). Only Make visible should clear it.
2. **Its products and services are hidden too** in `GET /public/listings` and search. The owner's shop had none, so we could not see this.
3. **It is in the audit log**, with the admin who did it.
4. **Hide a person, not only their shop (later).** For example `PATCH /admin/users/{id}/public { "hidden": true }`, which leaves out their shop, listings and pre-owned items, and shows their reviews without their name. It should not change their sign-in or their admin rights. The admin users list must load first (part 7, section 4: `GET /admin/users` still answers 500 on 15 December), so the admin can find the account.

## Section 3. The two vendor communities on WhatsApp (16 December)

The owner's links:
- Business Vendors community: `https://chat.whatsapp.com/HmowQSxAcG9LNfczqCZGpU`
- Skilled Professionals community: `https://chat.whatsapp.com/KTGy9yXn6Gh6c1WzNqassL`

**Please:**
1. **Check the message reaches people (high).** The app sends a long free-text message through `/admin/whatsapp/send`. With the WhatsApp Business (Cloud) API, Meta only delivers free text to someone who has written to us in the last 24 hours. Everyone else needs an approved template. If that applies to our number, please register the two approval messages as **utility** templates (one variable for the name, one for the link) and send them as templates when `/admin/whatsapp/send` is called, or tell us the template names and the app will use them. The admin page shows each send as sent or failed, so a quick test to one vendor will show it.
2. **One approval message, not two.** The server sends a WhatsApp when a shop's status changes (on 14 December we saw "Your vendor application status is now REJECTED"; approval most likely sends the same with APPROVED). The app now also sends the owner's approval message with the community link, so a new vendor may get two. Please either stop the server's WhatsApp for APPROVED, or send the owner's message from the server instead (business or artisan wording, by `type`). Then the app stops sending its own.
3. **The approval email.** Please add the right community link to the PROVIDER_APPROVED email: the Business Vendors link for `type` BUSINESS, the Skilled Professionals link for PROFESSIONAL (ARTISAN). Part 7, section 10 asks for a way to email vendors; this covers new vendors.

## Section 4. Found in the full check of the app (16 December)

We went through every public page, every signed-in page and every admin tab on the live site, on a phone-sized screen. The pages load, nothing runs off the screen, and no picture is broken. These need the server:

1. **The "verify your email" preview fails.** In Admin, Emails, `GET /admin/email-templates/AUTH_VERIFY_EMAIL/preview` answers 500. The other templates preview fine. Please check that template; if the real email has the same fault, new sign-ups may not get their code.
2. **Vendor insights.** Vendors used to see an "Insights, coming soon" item; we removed it until the data exists. Please add, for example, `GET /me/providers/{id}/insights?days=7|30|90` giving `{ profile_views, listing_views, chat_taps, call_taps, whatsapp_taps }`. `GET /admin/providers` already has a `views_count` field on every shop, but the sample we looked at was 0, so it may not be counted yet.
3. **The price on quote and offer messages.** Chat messages of kind `OFFER` now show "Quote" or "Offer" and a price. Please include `price` on each OFFER message (part 7, section 10 asks for the quote to open the chat as an OFFER message). Until then the app uses the price of what the chat is about.
4. **The WhatsApp history is slow.** `GET /admin/whatsapp-logs` takes about 4 seconds for 100 rows, so the Vendor community page says "Checking who has the invite" for a few seconds. Paging and a phone filter (part 7, section 10) would fix this too, for example `?phone=` or `?q=`.

Two things for the owner, not the server:
- There are three admin accounts. One of them, **Sam Adekunle**, has an approved shop that is public. The owner decides whether to hide it (Businesses, Approved, Hide from the public).
- The live admin sign-in expires after a while, which is expected. Nothing to change.

