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

Thank you, Sir.
