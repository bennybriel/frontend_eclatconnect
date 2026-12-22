# ECLAT CONNECT: note for Mr. Gabriel, Part 10

Good day, Sir. Two small server items from the owner's review on 20 December 2026.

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

## 7. Security

A separate security note was sent to you privately, Sir. It is not kept in this public repository.

Thank you, Sir.
