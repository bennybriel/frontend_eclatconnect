# ECLAT CONNECT: Backend work, part 8

Prepared by the frontend team, 16 December 2026. This follows part 7, which is still the main list. Part 8 adds what came up after it was sent, what a full check of the app found the same day (section 4), and a check of the part 7 work (section 5).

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
| 6 | Vendor insights: views and taps per shop | 4 | Normal |
| 7 | The price on quote and offer messages in chats | 4 | Normal |
| 8 | Three small checks left from part 7 | 5 | Normal |

Done since this note was first written, thank you: the "verify your email" preview, and the WhatsApp history speed (section 4). Part 7 is checked in section 5.

## What changed in the app (16 December)

- **Two WhatsApp communities.** Businesses are invited to the Business Vendors community and artisans to the Skilled Professionals community, each with the owner's own approval message and link. The invite goes out when an admin approves a shop, from the admin page **Vendor community** (for shops approved earlier), and as a Join card on the vendor's dashboard. It is sent with `POST /admin/whatsapp/send { phone, message }`.
- **Hide from the public.** Every approved shop in the admin's Businesses and Artisans lists now has **Hide from the public**, and a hidden one has **Make visible**. Any admin can use it on any shop, including an admin's own shop.
- **"Posted by" instead of "Sold by"** on items. "Sold by" read as if the item was already sold. This is text only; nothing is needed from the server.
- **Admins who run a shop can switch** between the admin console (**My shop**) and their vendor page (**Admin console**). Admins without a shop still go to the console. Shops owned by admin accounts carry an **Admin** label in the admin lists, and are left out of the community invites.
- **Using the part 7 work (section 5):** public pages load smaller photos (`?w=`), and link previews use a 1200-wide copy. Vendors see **Quotes you sent** under Customer requests, with **Open chat** and whether the customer replied (`GET /me/sent-responses`); a request they already quoted says **Quote sent, open chat**. Announcements can go to **Business vendors only** (`VENDORS`) or **Artisans only** (`ARTISANS`), and by **Email**. Spare copies of a shop are deleted (`DELETE /admin/providers/{id}`) instead of rejected, so the owner gets no "rejected" message.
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

1. **Done.** The "verify your email" preview answered 500; it works again (checked later on 16 December).
2. **Vendor insights.** Vendors used to see an "Insights, coming soon" item; we removed it until the data exists. Please add, for example, `GET /me/providers/{id}/insights?days=7|30|90` giving `{ profile_views, listing_views, chat_taps, call_taps, whatsapp_taps }`. `GET /admin/providers` already has a `views_count` field on every shop, but the sample we looked at was 0, so it may not be counted yet.
3. **The price on quote and offer messages.** Chat messages of kind `OFFER` now show "Quote" or "Offer" and a price. Please include `price` on each OFFER message (part 7, section 10 asks for the quote to open the chat as an OFFER message). Until then the app uses the price of what the chat is about.
4. **Done.** The WhatsApp history took about 4 seconds; it now takes about half a second, with `q`, `page` and `limit`.

Two things for the owner, not the server:
- There are three admin accounts. The owner hid the two admin shops (theirs and **Sam Adekunle**'s) on 16 December.
- The live admin sign-in expires after a while, which is expected. Nothing to change.

## Section 5. Part 7, checked on the live server (16 December)

Thank you for part 7. We checked each item from the admin account, reading only (nothing was changed or sent to anyone):

| Part 7 item | What we saw |
|---|---|
| 2. Duplicate categories | Done: 18 categories, no repeated names |
| 3. One shop per account, admins delete a shop | Delete is there (`DELETE /admin/providers/{id}`), and the app now uses it. The 409 for a second shop could not be tried without making one |
| 4 and 13. Users list, Active users totals | Done |
| 5. Quote chats both ways | `GET /me/sent-responses` gives the chat and the customer's reply; the app now uses it |
| 6. Reminders at 6 AM, 12 PM, 7 PM | Done: the settings show these times |
| 7. Smaller photos | Done: `?w=480` gives a 23 KB copy of a 101 KB photo; the app now uses it |
| 10. Broadcast audiences | Done: VENDORS reaches 40 accounts, ARTISANS 8, CUSTOMERS 4. EMAIL is listed as a channel; the app now offers it |
| 12. Notification log, WhatsApp paging | Done: both are there |
| 14. Active listings on the overview | Done |
| 15. Email tidy-ups | The logo has its description now |

**Three small checks left:**
1. **New requests reach every vendor in the category (item 1, the most important).** No customer has posted a request since 14 December, so we could not see it working. `GET /admin/notification-log` is empty so far. We will look again after the next request; if you can, please confirm that it fills in for each request.
2. **The new-quote message (item 8).** The last ones we can see (14 December) still say "Provider *An approved local provider* responded". Please confirm new ones name the shop.
3. **Admins adding a shop's photo (item 9).** The API description of `PATCH /providers/{id}` still says "owned by the authenticated user". Please confirm an admin can use it for another person's shop.

One note on audiences: an unknown audience name is counted as everyone with an account (55), not refused. The app sends only the names in the list, so nothing is needed unless you prefer a 400.

