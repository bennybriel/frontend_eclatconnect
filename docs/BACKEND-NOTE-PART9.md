# ECLAT CONNECT: Backend work, part 9

Prepared by the frontend team, 17 December 2026. This follows part 8 (sent this morning). It comes from the owner's check of the app today.

Thank you for your time on these.

## Section 1. The to-do list

In order of importance. The section number says where the details are.

| # | Item | Section | Priority |
|---|---|---|---|
| 1 | Hiding a request fails with 409: accept a hide on every kind of post | 2 | High: the owner could not hide a post this morning |
| 2 | Let admins correct a shop: category, business or artisan, name | 3 | High: many shops sit in "Others" |
| 3 | "Ask again": send the more-information message again when an admin asks | 4 | High: the owner's request |
| 4 | Keep finished requests, and record when they were met | 5 | Normal: builds trust |
| 5 | Shops named "General user" | 3 | Normal |
| 6 | The new email layout (and editing templates from the admin page) | 6 | Normal |

## What changed in the app (17 December)

- **Tidy shop** (admin, Businesses and Artisans): change a shop's category, switch it between business vendor and artisan, or replace a placeholder name. Shops in "Others" get a hint such as "what they sell points to Fashion & Beauty", and a **Show them** filter lists all shops in Others. Saves with `PATCH /providers/{id}` (only the changed fields). Switching the type also sends `PATCH /admin/users/{owner}/roles { roles: ["VENDOR"] }` or `["ARTISAN"]`, unless the owner is an admin.
- **Ask again.** Vendors in "More info needed" who have not answered can be asked again, at most every 2 hours per vendor. The bulk **Ask all to fix** button now includes them. Sends `PATCH /admin/providers/{id}/status { status: "MORE_INFO", reason }` again.
- **Hiding posts.** Requests are now hidden with `{ status: "REMOVED" }`, listings with `HIDDEN`. Reviews try `HIDDEN`, then `REMOVED`, then `REJECTED`.
- **Hide a person from the public** (admin, People, a person's details): hides their approved shops (`PATCH /admin/providers/{id}/active { active: false }`) and takes down their open requests (`REMOVED`). Their account still works; Suspend is separate.
- **Done through ECLAT CONNECT** (public Requests page): requests marked found (`FULFILLED`) and pre-owned items sold leave the open list and appear in a record of needs that were met.

## Section 2. Hiding a request fails with 409 (17 December, 06:37)

The owner tried five times from their phone to hide the request "Phone screen repair" (`62c77af1-6feb-4c2b-9a45-9505b8455977`). Each time:

`PATCH /admin/moderate/requests/{id} { "status": "HIDDEN", "reason": "..." }` answered **409**, "A record with this information already exists or is linked to other data."

Requests only allow `OPEN`, `FULFILLED`, `EXPIRED`, `REMOVED`, so `HIDDEN` breaks a database rule, and the error reads like a duplicate. The app now sends `REMOVED` for requests. **Please:**
1. **Accept `HIDDEN` on every table** the endpoint supports (listings, requests, reviews, media), or tell us the right word for each. For reviews we do not know it.
2. **Answer 400 with a clear message** for a status the table does not allow, instead of the 409.
3. **Keep the admin's hide apart from the owner's Remove**, if you can (for example `moderation_status` or `hidden_by_admin`), so an owner cannot undo it, and the admin page can list what admins hid.

## Section 3. Admins correcting a shop (the owner's request, 17 December)

Many shops chose "Others" at sign-up, though what they sell has a category: of the 15 shops in Others, Lydia luxe, Leah allure, Omaira Collections, Dodoz Collections and Mikun Essentials sell fashion and beauty. One artisan, "General user" (owner Oluwakemi Comfort Abiola), makes and sells liquid soap and is really a business vendor.

The app's **Tidy shop** sends `PATCH /providers/{id}` with only what changed, for example `{ "category_id": "..." }`, `{ "type": "ARTISAN" }` or `{ "name": "..." }`. On 15 December this answered **403** for an admin (part 7, item 9). **Please:**
1. **Let admins use `PATCH /providers/{id}`** on any shop, for `category_id`, `type`, `name` and `image_url`, recorded in the audit log with the admin.
2. **When the type changes, everything follows**: the public page, search filters (`type=BUSINESS|ARTISAN`), the shop's products and services, and reminders. The app also switches the owner's role; please confirm `PATCH /admin/users/{id}/roles { "roles": ["VENDOR"] }` replaces the role rather than adding to it.
3. **Shops named "General user".** Two shops have this name (the liquid soap seller, and Temmy Tope's sunglasses shop). The app never sends that name, so it seems to be a default on the server. Please do not default a shop name; ask for it, or use the owner's name until they set one.

## Section 4. "Ask again" for more information (the owner's request, 17 December)

Once a vendor is in "More info needed", the owner wants to keep asking until they answer: the button comes back 2 hours after each ask. The app sends the same `PATCH /admin/providers/{id}/status { "status": "MORE_INFO", "reason": "..." }` again. **Please:**
1. **Send the message every time**, even when the status is already `MORE_INFO` (in-app, email and WhatsApp, as the first time).
2. **Set `last_profile_fix_notified_at`** on each send. The app reads it to show "Ask again at 2:30 PM" on every admin's screen, not only the one who asked.
3. Optional: refuse a repeat within 2 hours (429), so two admins cannot both send one.

## Section 5. Finished requests as a record of trust (the owner's request, 17 December)

When a need is met (a customer got the t-shirt they asked for), the post should come off the open list and be kept as a record that ECLAT CONNECT works. The app now shows `FULFILLED` requests, and pre-owned items marked `SOLD`, under **Done through ECLAT CONNECT** on the Requests page. Today only one is there, "Wears". **Please:**
1. **Keep fulfilled requests in `GET /public/requests`** (or `?status=FULFILLED`), and never expire them. Open requests that expire today simply disappear.
2. **Add `fulfilled_at`** (and `sold_at` for pre-owned), so the record shows when.
3. Optional: **record which shop met the need** (for example `fulfilled_by_provider_id`, chosen when the customer taps Found it), so a shop's page can say "Met 5 requests".

## Section 6. The email layout (the owner's request, 17 December)

The owner finds the emails poorly laid out on a phone. In particular, the logo looks pasted on: the header squeezes `https://eclatconnect.com/logo.png` (674 x 578) into a 40 x 40 square on white.

We made a new layout for every email: **docs/email-design/eclat-email-layout.html** (sent with this note). It uses the light emblem `https://frontend.eclatconnect.com/logo-light.png` at its real shape (47 x 40) on a Royal band, with the name as text so it still reads when images are blocked. It is built from tables with inline styles, which Gmail, Outlook and iPhone Mail need. The sample is the 7-days-left reminder; every email keeps the same frame and changes only the badge, title, body, button and note. **Please:**
1. **Use this frame for all 25 templates.**
2. Optional: **`PUT /admin/email-templates/{key}`** (subject and HTML), so the owner can adjust wording from the admin Emails page without a deploy.
