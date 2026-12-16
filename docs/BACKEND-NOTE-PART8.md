# ECLAT CONNECT: Backend work, part 8

Prepared by the frontend team, 16 December 2026. This follows part 7, which is still the main list. Part 8 adds what came up after it was sent.

Thank you for your time on these.

## Section 1. The to-do list

In order of importance. The section number says where the details are.

| # | Item | Section | Priority |
|---|---|---|---|
| 1 | Check that the community invite reaches people on WhatsApp (free text or an approved template) | 3 | High: the owner sends it to every approved vendor this week |
| 2 | Hiding a shop from the public: confirm `active: false` works, and keep it hidden | 2 | High: the owner's request, 16 December |
| 3 | One approval message on WhatsApp, not two | 3 | Normal |
| 4 | A way to hide a person, not only their shop | 2 | Normal |
| 5 | The community link in the approval email | 3 | Normal |

Part 7 is unchanged. Its top items (telling every vendor about new requests, merging duplicate categories, one shop per account, and the admin users list that fails) still come first.

## What changed in the app (16 December)

- **Two WhatsApp communities.** Businesses are invited to the Business Vendors community and artisans to the Skilled Professionals community, each with the owner's own approval message and link. The invite goes out when an admin approves a shop, from the admin page **Vendor community** (for shops approved earlier), and as a Join card on the vendor's dashboard. It is sent with `POST /admin/whatsapp/send { phone, message }`.
- **Hide from the public.** Every approved shop in the admin's Businesses and Artisans lists now has **Hide from the public**, and a hidden one has **Make visible**. Any admin can use it on any shop, including an admin's own shop.
- **"Posted by" instead of "Sold by"** on items. "Sold by" read as if the item was already sold. This is text only; nothing is needed from the server.

## Section 2. Hide a shop or a person from the public (the owner's request, 16 December)

**What the owner wants.** An admin can hide any account from what the public sees. The first case: the owner's own admin account has an approved shop, and it shows on the public Businesses list as one of the 28 shops. There are other admins too, so it has to work for every admin, and for any other account.

**What the app does now.** Hide sends `PATCH /admin/providers/{id}/active` with `{ "active": false }`. Make visible sends the same with `{ "active": true }`; the app already used this for shops the server hid after 30 days without use (`inactive_reason: DORMANT`). If the server refuses, the admin sees "The server does not let admins hide a shop yet".

We could not try it on the live server yet (the admin was signed out), so **please check:**
1. **`PATCH /admin/providers/{id}/active` accepts `{ "active": false }`** from an admin, and records it in the audit log.
2. **A hidden shop is left out everywhere the public looks:** `GET /public/providers`, the shop's own page (`GET /public/providers/{id}`), search, and the shop's products and services in `GET /public/listings`.
3. **It stays hidden until an admin shows it again.** Please keep it apart from the automatic 30-day DORMANT hide: signing in, posting or editing the shop must not switch it back on. For example, save `inactive_reason: "ADMIN_HIDDEN"`, and only Make visible clears it.
4. **Hide a person, not only their shop (later).** For example `PATCH /admin/users/{id}/public { "hidden": true }`, which leaves out their shop, listings and pre-owned items, and shows their reviews without their name. It should not change their sign-in or their admin rights. The admin users list must load first (part 7, section 4: `GET /admin/users` still answers 500 on 15 December), so the admin can find the account.

## Section 3. The two vendor communities on WhatsApp (16 December)

The owner's links:
- Business Vendors community: `https://chat.whatsapp.com/HmowQSxAcG9LNfczqCZGpU`
- Skilled Professionals community: `https://chat.whatsapp.com/KTGy9yXn6Gh6c1WzNqassL`

**Please:**
1. **Check the message reaches people (high).** The app sends a long free-text message through `/admin/whatsapp/send`. With the WhatsApp Business (Cloud) API, Meta only delivers free text to someone who has written to us in the last 24 hours. Everyone else needs an approved template. If that applies to our number, please register the two approval messages as **utility** templates (one variable for the name, one for the link) and send them as templates when `/admin/whatsapp/send` is called, or tell us the template names and the app will use them. The admin page shows each send as sent or failed, so a quick test to one vendor will show it.
2. **One approval message, not two.** The server sends a WhatsApp when a shop's status changes (on 14 December we saw "Your vendor application status is now REJECTED"; approval most likely sends the same with APPROVED). The app now also sends the owner's approval message with the community link, so a new vendor may get two. Please either stop the server's WhatsApp for APPROVED, or send the owner's message from the server instead (business or artisan wording, by `type`). Then the app stops sending its own.
3. **The approval email.** Please add the right community link to the PROVIDER_APPROVED email: the Business Vendors link for `type` BUSINESS, the Skilled Professionals link for PROFESSIONAL (ARTISAN). Part 7, section 10 asks for a way to email vendors; this covers new vendors.
