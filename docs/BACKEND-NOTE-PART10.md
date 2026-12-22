# ECLAT CONNECT: note for Mr. Gabriel, Part 10

Good day, Sir. This note gathers every server item since Parts 8 and 9 (17 December 2026),
in order of importance within each topic. Items marked "for your information" need nothing.

## 1. Met requests on the public board (nothing needed, for your information)

`GET /public/requests` leaves out FULFILLED product and service requests (it keeps fulfilled
pre-owned sales). The website now also calls `GET /public/requests?status=FULFILLED` and shows
those under "Done through ECLAT CONNECT", as proof for new visitors that deals happen.
No change is needed, unless you prefer the default list to include them.

## 2. Who posted a request, for admins (needed)

The new admin page "Requests taking too long" lists open requests that sellers replied to but
that are still open after some days, so an admin can ask the person what happened.
It needs to know who posted each request. Today `/public/requests` sends no poster details
(correct for the public).

Please add one of these, Sir, admins only:

- `GET /admin/requests?status=OPEN` returning each request with `customer_id`,
  `customer_name` and `customer_phone` (or `whatsapp`); or
- the same three fields on `GET /public/requests?status=ALL` when the caller is an admin.

The website already reads `customer_id`, `customer_name` and `customer_phone` when present.
With them, the page shows Ask on WhatsApp, Call and Chat in the app for each request.
The public must never see these fields.

## 3. Shop lists stop at 100 (needed soon)

`GET /public/providers` returns at most 100 shops, newest first, and ignores `page`, `size`,
`limit` and `offset`. On 20 December there were 107 approved shops (63 businesses, 44 artisans),
so the 7 oldest disappeared from the website. The website now asks for `?type=BUSINESS` and
`?type=ARTISAN` separately, which works until either type passes 100.

Please add paging, Sir: `page` and `size` (or `limit` and `offset`) on `/public/providers`,
`/public/listings` and `/public/requests`, with the total count (for example a `X-Total-Count`
header or `{ items, total }`). The website will then load every page.

## 4. The admin shop list stops at 200 (needed)

`GET /admin/providers` returns exactly 200 shops and ignores `page`, `size`, `limit`, `offset`,
`status` and `type`. On 22 December the overview counted 172 approved shops, but only 146 of them
were in the list, so 26 approved shops (and any older applications) were missing from Admin.
The website now fills in missing approved shops from the public list, but older drafts and
applications still cannot be seen. Please add the same paging as in item 3, Sir, or return all
rows for admins.

## 5. Approve after review (working, for your information)

The server's message "Profile is incomplete. Supply approve_anyway=true only after review" is now
used. The website sends `approve_anyway: true` (in the body, and `?approve_anyway=true` in the
address) only when an admin approves one shop from its own dialog after seeing what is missing,
never from the one-tap bulk approve. Please confirm which of the two you read, Sir.

## 6. "Good enough" checks, shared between admins (when convenient)

Admins can now accept a judgement call for one shop (a short but clear description, a shop name
that is the owner's name, no landmark, no category), so the shop stops being asked to fix it. This
is saved on the admin's own device only, and written into the approval reason
("Accepted by the admin as good enough: description"). If convenient, please store it on the shop,
for example `accepted_checks: ["description_short"]` returned on `/admin/providers` and set with
`PATCH /admin/providers/{id}`, so every admin sees the same thing.

## 7. Phone numbers in descriptions (needed)

Since 18 December the website refuses to save a shop, artisan or listing description that contains
a phone or WhatsApp number (customers must call through the Call button, so deals stay in the app).
The check is only on the website, so the app or a direct API call can still save one. Please refuse
it on the server too, on create and update of providers and listings, with the same message:
"Please remove the phone or WhatsApp number from your description. Customers reach you with the
Chat and Call buttons on your page, so deals stay safe on ECLAT CONNECT."
The rule the website uses (src/chat/offPlatform.ts): a Nigerian mobile number, starting with 0,
234 or +234, then 7, 8 or 9, then 0 or 1, then 8 more digits, with spaces, dots, dashes or brackets
allowed between digits; and wa.me or api.whatsapp.com links.

## 8. Others category for artisans (for your information)

The server has an Others category only for businesses. The website lets artisans pick it and type
their skill. The owner will add an artisan Others in Admin, so nothing is needed unless a category
must match the provider type on the server; if so, please allow it for now.

## 9. ECLAT AI lessons, shared between admins (when convenient)

ECLAT AI (our own checker for shop applications) runs in the admin's browser and learns from each
approve, reject and ask-for-more. The lessons are kept on each admin's own device. If convenient,
please add a small store so every admin shares them, for example:
`GET /admin/ai-lessons` and `POST /admin/ai-lessons` with
`{ provider_id, decision, features: {..}, created_at }`. Pictures are never sent anywhere.

## 10. Used items that are brand new (for your information)

22 of 25 pre-owned sales were brand new. The website now shows sales whose condition is
"Brand New" under Products, labelled New, and the section is called "Used items". No change is
needed; later, a separate `NEW_SALE` request type would be cleaner than reading the condition.

## 11. Remote work (coming next, please plan)

The owner wants freelancers (web developers, designers, writers, video editors, tutors) to offer
work done online, like Fiverr and Upwork, for artisans and services only. The website will start
with an "Online / Remote" area. Please add when you can:
- `works_remotely: boolean` on providers (set on create and `PATCH`, returned on public and admin
  lists), and a filter `GET /public/providers?remote=true`, so a freelancer can also keep their town
- Deals are agreed and confirmed in the chat as today. Paying through the app (holding the money
  until delivery) is for later, with a licensed payment partner.

## 12. Security

A separate security note is sent to you privately, Sir. It is not kept in this public repository.

Thank you, Sir.
