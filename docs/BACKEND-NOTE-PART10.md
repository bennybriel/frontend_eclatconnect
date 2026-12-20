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

Thank you, Sir.
