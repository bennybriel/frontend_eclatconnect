# ECLAT CONNECT: Backend work, part 7

Prepared by the frontend, from 14 December 2026. Open: items are added here until the owner sends it. This follows part 6.

Thank you for your time on these.

## Section 1. The to-do list

| # | Item | Section | Priority |
|---|---|---|---|
| 1 | The admin users list fails (`GET /admin/users` gives 500) | 4 | High: the admin cannot see or manage any account |
| 2 | Make smaller copies of photos already uploaded | 2 | High: pages load slowly on phone data |
| 3 | The Active users totals fail (`GET /admin/activity/summary` gives 500) | 4 | Normal |
| 4 | Add `active_listings` to the admin overview | 3 | Normal |
| 5 | Small email tidy-ups (direct links, logo description) | 5 | Low |

## Section 2. Photos are too big (checked 14 December)

**What we found.** The photos people uploaded are served at their original size: 1 to 5 MB each (for example a 3024 x 4032 phone photo of 4.7 MB), while a card shows them about 300 pixels wide. On phone data the home page loads slowly and pictures show as empty boxes for a while.

**The frontend side (built 14 December).** New photos are now shrunk in the phone before upload (longest side 1600 px, JPEG): a 4.7 MB photo becomes about 550 KB. Photos already uploaded stay large.

**Please:**
1. **Shrink the photos already stored** once (longest side 1600 px, JPEG quality about 82), keeping the same `/api/public/media/{id}` addresses.
2. **Best:** also keep a small copy (about 480 px wide) and serve it with a query such as `/api/public/media/{id}?w=480`. The app would use it on cards and the large one on the item page.
3. **Optional safety net:** shrink on upload too, for uploads from other clients.

## Section 3. Admin overview: active listings

`GET /admin/overview` returns `users`, `pending_providers`, `approved_providers`, `open_requests` and `open_reports`, but no listings count, so the admin card showed a dash. The app now counts the public listings itself. Please add `active_listings` to the overview so the number is exact.

## Section 4. Two admin requests fail on the server (checked 14 December)

Both answered 500 "An unexpected server error occurred" every time, a minute apart, while the other admin requests answered 200:

| Request | Where it shows | Result today |
|---|---|---|
| `GET /admin/users` | Admin, Users and access | Nobody is listed, so no role, activation or suspension can be done from there |
| `GET /admin/activity/summary` | Admin, Active users | The totals do not show |

The overview still counts 45 users, so the accounts are there; it looks like the list query itself fails (perhaps one account with a missing or unusual field). The server log for these two requests should show the cause.

**The frontend side (built 14 December).** The Users tab now says "The users list did not load" with a Try again button, instead of "No one here".

## Section 5. Small email tidy-ups (low priority)

Looked at the nine email templates through the admin preview on 14 December. The design is good: short, mostly text, one small logo, a clear button, a footer saying why the person got it. It is not the reason emails land in spam; the missing SPF, DKIM and DMARC records are (part 6, section 7).

Two small things that help a little:
1. **Links and the logo use `https://eclatconnect.com/...`,** which redirects to `https://frontend.eclatconnect.com/...`. Spam filters prefer links that do not redirect. Please use the address the site really lives on, or serve the site on `eclatconnect.com` directly.
2. **The logo image has an empty `alt`.** Please set `alt="ECLAT CONNECT"`, so people whose email hides pictures still see the name.
