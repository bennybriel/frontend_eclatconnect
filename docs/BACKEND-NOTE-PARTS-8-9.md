# ECLAT CONNECT: Backend work, parts 8 and 9

Prepared by the frontend team, 16 and 17 December 2026. This follows part 7. Parts 8 and 9 are sent together as one note. Sections 2 to 5 come from 16 December (hiding a shop, the two vendor communities, a full check of the app, and a check of the part 7 work). Sections 6 to 10 come from the owner's check of the app on 17 December.

Thank you for your time on these.

## Section 1. The to-do list

Parts 8 and 9 in one list, in order of importance. The section number says where the details are.

| # | Item | Section | Priority |
|---|---|---|---|
| 1 | Hiding a request fails with 409: accept a hide on every kind of post | 6 | High: the owner could not hide a post on 17 December |
| 2 | Admins correcting a shop works now, thank you: please check two follow-ups | 7 | Normal |
| 3 | "Ask again": send the more-information message again when an admin asks | 8 | High: the owner's request |
| 4 | Check that the community invite reaches people on WhatsApp (free text or an approved template) | 3 | High: the owner sends it to every approved vendor this week |
| 5 | Keep a shop an admin hid hidden (signing in or posting must not show it again) | 2 | High: the owner's request, 16 December |
| 6 | Keep finished requests, and record when they were met | 9 | Normal: builds trust |
| 7 | Shops named "General user" | 7 | Normal |
| 8 | The new email layout (and editing templates from the admin page) | 10 | Normal |
| 9 | One approval message on WhatsApp, not two | 3 | Normal |
| 10 | A server-side way to hide a person, not only their shop | 2 | Normal |
| 11 | The community link in the approval email | 3 | Normal |
| 12 | Vendor insights: views and taps per shop | 4 | Normal |
| 13 | The price on quote and offer messages in chats | 4 | Normal |
| 14 | Three small checks left from part 7 | 5 | Normal |

Done since part 7, thank you: the users list, the Active users totals, the "verify your email" preview, and the WhatsApp history speed. Part 7 is checked item by item in section 5.

## What changed in the app

### 16 December

- **Two WhatsApp communities.** Businesses are invited to the Business Vendors community and artisans to the Skilled Professionals community, each with the owner's own approval message and link. The invite goes out when an admin approves a shop, from the admin page **Vendor community** (for shops approved earlier), and as a Join card on the vendor's dashboard. It is sent with `POST /admin/whatsapp/send { phone, message }`.
- **Hide from the public.** Every approved shop in the admin's Businesses and Artisans lists now has **Hide from the public**, and a hidden one has **Make visible**. Any admin can use it on any shop, including an admin's own shop.
- **"Posted by" instead of "Sold by"** on items. "Sold by" read as if the item was already sold. This is text only; nothing is needed from the server.
- **Admins who run a shop can switch** between the admin console (**My shop**) and their vendor page (**Admin console**). Admins without a shop still go to the console. Shops owned by admin accounts carry an **Admin** label in the admin lists, and are left out of the community invites.
- **Using the part 7 work (section 5):** public pages load smaller photos (`?w=`), and link previews use a 1200-wide copy. Vendors see **Quotes you sent** under Customer requests, with **Open chat** and whether the customer replied (`GET /me/sent-responses`); a request they already quoted says **Quote sent, open chat**. Announcements can go to **Business vendors only** (`VENDORS`) or **Artisans only** (`ARTISANS`), and by **Email**. Spare copies of a shop are deleted (`DELETE /admin/providers/{id}`) instead of rejected, so the owner gets no "rejected" message.
- **Tidy-ups from the full check:** the vendor menu no longer shows "Enquiries" and "Insights" as "Coming soon" (customers reach vendors through Messages and Customer requests). A price offer in a chat shows as "Quote" or "Offer" with its price, instead of "coming soon". A shop hidden by an admin tells its owner so, instead of "not visible yet".

### 17 December

- **Tidy shop** (admin, Businesses and Artisans): change a shop's category, switch it between business vendor and artisan, or replace a placeholder name. Shops in "Others" get a hint such as "what they sell points to Fashion & Beauty", and a **Show them** filter lists all shops in Others. Saves with `PATCH /providers/{id}` (only the changed fields). Switching the type also sends `PATCH /admin/users/{owner}/roles { roles: ["VENDOR"] }` or `["ARTISAN"]`, unless the owner is an admin.
- **Ask again.** Vendors in "More info needed" who have not answered can be asked again, at most every 2 hours per vendor. The bulk **Ask all to fix** button now includes them. Sends `PATCH /admin/providers/{id}/status { status: "MORE_INFO", reason }` again.
- **Hiding posts.** Requests are now hidden with `{ status: "REMOVED" }`, listings with `HIDDEN`. Reviews try `HIDDEN`, then `REMOVED`, then `REJECTED`.
- **Hide a person from the public** (admin, People, a person's details): hides their approved shops (`PATCH /admin/providers/{id}/active { active: false }`) and takes down their open requests (`REMOVED`). Their account still works; Suspend is separate.
- **Done through ECLAT CONNECT** (public Requests page): requests marked found (`FULFILLED`) and pre-owned items sold leave the open list and appear in a record of needs that were met.

## Section 2. Hide a shop or a person from the public (the owner's request, 16 December)

**What the owner wants.** An admin can hide any account from what the public sees. The first case: the owner's own admin account has an approved shop, and it shows on the public Businesses list as one of the 28 shops. There are other admins too, so it has to work for every admin, and for any other account.

**What the app does now.** Hide sends `PATCH /admin/providers/{id}/active` with `{ "active": false }`. Make visible sends the same with `{ "active": true }`; the app already used this for shops the server hid after 30 days without use (`inactive_reason: DORMANT`). If the server refuses, the admin sees "The server does not let admins hide a shop yet".

**Tried on the live server on 16 December: it works.** The owner's shop was hidden from the admin page. The server saved `active: false` with `inactive_reason: "ADMIN"`, the shop left `GET /public/providers`, and `GET /public/providers/{id}` answers 404. Thank you.

**Please check:**
1. **It stays hidden until an admin shows it again.** Signing in, posting, or editing the shop must not switch it back on (the automatic 30-day DORMANT hide comes back on activity; the ADMIN one should not). Only Make visible should clear it.
2. **Its products and services are hidden too** in `GET /public/listings` and search. The owner's shop had none, so we could not see this.
3. **It is in the audit log**, with the admin who did it.
4. **Hide a person, not only their shop (later).** For example `PATCH /admin/users/{id}/public { "hidden": true }`, which leaves out their shop, listings and pre-owned items, and shows their reviews without their name. It should not change their sign-in or their admin rights. The admin users list must load first (part 7, section 4: `GET /admin/users` still answers 500 on 15 December), so the admin can find the account.

Since 17 December the app can also hide a person from the admin page (their shops and their open requests; see What changed in the app, 17 December). A server-side flag for the person would still be better: it would also cover anything they post later.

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

## Section 6. Hiding a request fails with 409 (17 December, 06:37)

The owner tried five times from their phone to hide the request "Phone screen repair" (`62c77af1-6feb-4c2b-9a45-9505b8455977`). Each time:

`PATCH /admin/moderate/requests/{id} { "status": "HIDDEN", "reason": "..." }` answered **409**, "A record with this information already exists or is linked to other data."

Requests only allow `OPEN`, `FULFILLED`, `EXPIRED`, `REMOVED`, so `HIDDEN` breaks a database rule, and the error reads like a duplicate. The app now sends `REMOVED` for requests. **Please:**
1. **Accept `HIDDEN` on every table** the endpoint supports (listings, requests, reviews, media), or tell us the right word for each. For reviews we do not know it.
2. **Answer 400 with a clear message** for a status the table does not allow, instead of the 409.
3. **Keep the admin's hide apart from the owner's Remove**, if you can (for example `moderation_status` or `hidden_by_admin`), so an owner cannot undo it, and the admin page can list what admins hid.

## Section 7. Admins correcting a shop (the owner's request, 17 December)

Many shops chose "Others" at sign-up, though what they sell has a category: of the 15 shops in Others, Lydia luxe, Leah allure, Omaira Collections, Dodoz Collections and Mikun Essentials sell fashion and beauty. One artisan, "General user" (owner Oluwakemi Comfort Abiola), makes and sells liquid soap and is really a business vendor.

The app's **Tidy shop** sends `PATCH /providers/{id}` with only what changed, for example `{ "category_id": "..." }`, `{ "type": "BUSINESS" }` or `{ "name": "..." }`. On 15 December this answered 403 for an admin; **on 17 December it worked, thank you.** The owner moved 12 shops out of Others (each kept its approval and visibility), and switched the liquid soap seller to a business vendor in Cleaning: the shop's `type` became BUSINESS and the owner's role VENDOR. **Please check:**
1. **Admin edits in the audit log**: that each one records the admin who made it.
2. **When the type changes, everything follows**: the public page, search filters (`type=BUSINESS|ARTISAN`), the shop's products and services, and reminders. The app also switches the owner's role; please confirm `PATCH /admin/users/{id}/roles { "roles": ["VENDOR"] }` replaces the role rather than adding to it.
3. **Shops named "General user".** Two shops have this name (the liquid soap seller, and a hairdresser waiting for approval). The app never sends that name, so it seems to be a default on the server. Please do not default a shop name; ask for it, or use the owner's name until they set one.

## Section 8. "Ask again" for more information (the owner's request, 17 December)

Once a vendor is in "More info needed", the owner wants to keep asking until they answer: the button comes back 2 hours after each ask. The app sends the same `PATCH /admin/providers/{id}/status { "status": "MORE_INFO", "reason": "..." }` again. **Please:**
1. **Send the message every time**, even when the status is already `MORE_INFO` (in-app, email and WhatsApp, as the first time).
2. **Set `last_profile_fix_notified_at`** on each send. The app reads it to show "Ask again at 2:30 PM" on every admin's screen, not only the one who asked.
3. Optional: refuse a repeat within 2 hours (429), so two admins cannot both send one.

## Section 9. Finished requests as a record of trust (the owner's request, 17 December)

When a need is met (a customer got the t-shirt they asked for), the post should come off the open list and be kept as a record that ECLAT CONNECT works. The app now shows `FULFILLED` requests, and pre-owned items marked `SOLD`, under **Done through ECLAT CONNECT** on the Requests page. Today only one is there, "Wears". **Please:**
1. **Keep fulfilled requests in `GET /public/requests`** (or `?status=FULFILLED`), and never expire them. Open requests that expire today simply disappear.
2. **Add `fulfilled_at`** (and `sold_at` for pre-owned), so the record shows when.
3. Optional: **record which shop met the need** (for example `fulfilled_by_provider_id`, chosen when the customer taps Found it), so a shop's page can say "Met 5 requests".

## Section 10. The email layout (the owner's request, 17 December)

The owner finds the emails poorly laid out on a phone. In particular, the logo looks pasted on: the header squeezes `https://eclatconnect.com/logo.png` (674 x 578) into a 40 x 40 square on white.

We made a new layout for every email: **docs/email-design/eclat-email-layout.html** (sent with this note). It uses the light emblem `https://frontend.eclatconnect.com/logo-light.png` at its real shape (47 x 40) on a Royal band, with the name as text so it still reads when images are blocked. It is built from tables with inline styles, which Gmail, Outlook and iPhone Mail need. The sample is the 7-days-left reminder; every email keeps the same frame and changes only the badge, title, body, button and note. **Please:**
1. **Use this frame for all 25 templates.**
2. Optional: **`PUT /admin/email-templates/{key}`** (subject and HTML), so the owner can adjust wording from the admin Emails page without a deploy.
