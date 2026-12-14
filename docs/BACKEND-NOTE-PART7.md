# ECLAT CONNECT: Backend work, part 7

Prepared by the frontend, from 14 December 2026. Open: items are added here until the owner sends it. This follows part 6.

Thank you for your time on these.

## Section 1. The to-do list

| # | Item | Section | Priority |
|---|---|---|---|
| 1 | Make smaller copies of photos already uploaded | 2 | High: pages load slowly on phone data |
| 2 | Add `active_listings` to the admin overview | 3 | Normal |

## Section 2. Photos are too big (checked 14 December)

**What we found.** The photos people uploaded are served at their original size: 1 to 5 MB each (for example a 3024 x 4032 phone photo of 4.7 MB), while a card shows them about 300 pixels wide. On phone data the home page loads slowly and pictures show as empty boxes for a while.

**The frontend side (built 14 December).** New photos are now shrunk in the phone before upload (longest side 1600 px, JPEG): a 4.7 MB photo becomes about 550 KB. Photos already uploaded stay large.

**Please:**
1. **Shrink the photos already stored** once (longest side 1600 px, JPEG quality about 82), keeping the same `/api/public/media/{id}` addresses.
2. **Best:** also keep a small copy (about 480 px wide) and serve it with a query such as `/api/public/media/{id}?w=480`. The app would use it on cards and the large one on the item page.
3. **Optional safety net:** shrink on upload too, for uploads from other clients.

## Section 3. Admin overview: active listings

`GET /admin/overview` returns `users`, `pending_providers`, `approved_providers`, `open_requests` and `open_reports`, but no listings count, so the admin card showed a dash. The app now counts the public listings itself. Please add `active_listings` to the overview so the number is exact.
