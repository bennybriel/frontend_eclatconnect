# ECLAT CONNECT: Backend work, part 7

Prepared by the frontend team, 14 and 15 December 2026. This follows part 6.

Thank you for your time on these.

## Section 1. The to-do list

In order of importance. The section number says where the details are.

| # | Item | Section | Priority |
|---|---|---|---|
| 1 | Tell every vendor in the category about each new request, in every area, on WhatsApp, phone push and in-app | 9 | Highest: the core of the platform. Today almost no vendor is told |
| 2 | Merge the duplicate categories (Fashion / Fashion & Beauty, 3 Electronics, 4 Others, and others) | 9 | High |
| 3 | One shop per account: refuse a second shop with 409, and let admins delete a shop | 8 | High |
| 4 | The admin users list fails (`GET /admin/users` gives 500) | 4 | High: the admin cannot manage any account |
| 5 | Quote chats both ways: return the quote id, let the vendor start the chat, or open it automatically | 10 | High: the owner's request, 15 December |
| 6 | Reminders three times a day to unfinished profiles (6 AM, 12 PM, 7 PM) | 6 | High: the owner's decision, 14 December |
| 7 | Make smaller copies of photos already uploaded | 2 | High: pages load slowly on phone data, and WhatsApp hides big preview photos |
| 8 | New quote: add email and phone push, and name the shop in the WhatsApp message | 9 | Normal |
| 9 | Let admins add a shop's photo (`PATCH /providers/{id}` for admins) | 7 | Normal |
| 10 | Broadcast audiences: "vendors only" must reach vendors only; a way to email vendors | 10 | Normal: needed for the vendor community email |
| 11 | Skip the "REJECTED" WhatsApp when only a spare copy of a shop is removed | 9 | Normal |
| 12 | A notification log for admins, and paging on the WhatsApp history | 9, 10 | Normal |
| 13 | The Active users totals fail (`GET /admin/activity/summary` gives 500) | 4 | Normal |
| 14 | Add `active_listings` to the admin overview | 3 | Normal |
| 15 | Small email tidy-ups (direct links, logo description) | 5 | Low |

## What is already done in the app (live on 15 December)

So you know what the app does today, and what it expects from the server:

- **Shared links show what they are.** WhatsApp, Facebook, X and Telegram previews are built from live data by nginx (`og.js`, nginx's JavaScript module): "Someone in Aroje needs: White T shirt", "For sale in Under G: Milo, ₦7,000", a shop's name, area and photo, a product's price, and invite links. People still get the app as before. Nothing is needed from the server, but smaller photos (section 2) let WhatsApp show the item's own photo.
- **Requests go under the category the shops use.** When someone posts, the app picks the copy of the category that most shops are in (Fashion becomes Fashion & Beauty). This works around the duplicate categories until they are merged.
- **One shop per account (app side).** Every screen creates a shop through one guarded step, and a build check stops any new way of creating one. The server rule in section 8 is still needed.
- **Admin tools:** People to call, Add their photo, spare copies of a shop (see and reject), and Vendor community (invite every approved vendor to the WhatsApp community, and each new vendor automatically on approval). The invites start once the owner adds the community link.
- **Quotes:** customers have "Chat about this quote". Vendors now see "Message the customer" after sending a quote (section 10).
- **Connect Points:** checked on 15 December. Balance, level, streak, league, rewards, limits and the daily check-in all work.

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

Both answered 500 "An unexpected server error occurred" every time, while the other admin requests answered 200:

| Request | Where it shows | Result (checked 14 and 15 December) |
|---|---|---|
| `GET /admin/users` | Admin, People and accounts | Nobody is listed, so no role, activation or suspension can be done from there |
| `GET /admin/activity/summary` | Admin, Active users | The totals do not show |

Checked again on 15 December: both still answer 500. The overview counts 57 users, so the accounts are there; it looks like the list query itself fails (perhaps one account with a missing or unusual field). The server log for these two requests should show the cause.

**The frontend side (built 14 December).** The Users tab now says "The users list did not load" with a Try again button, instead of "No one here".

## Section 5. Small email tidy-ups (low priority)

Looked at the nine email templates through the admin preview on 14 December. The design is good: short, mostly text, one small logo, a clear button, a footer saying why the person got it. It is not the reason emails land in spam; the missing SPF, DKIM and DMARC records are (part 6, section 7).

Two small things that help a little:
1. **Links and the logo use `https://eclatconnect.com/...`,** which redirects to `https://frontend.eclatconnect.com/...`. Spam filters prefer links that do not redirect. Please use the address the site really lives on, or serve the site on `eclatconnect.com` directly.
2. **The logo image has an empty `alt`.** Please set `alt="ECLAT CONNECT"`, so people whose email hides pictures still see the name.

## Section 6. Reminders three times a day to unfinished profiles (the owner's decision, 14 December)

**What the owner wants.** Everyone who signed up as a business or artisan but has not finished their profile gets a reminder **every day at 6 AM, 12 PM and 7 PM** (Nigeria time), until it is finished. Each reminder lists exactly what is still missing. After 2 days (the admin can change this), they also go on the admin's **People to call** list, and someone calls them.

**The frontend side (built 14 December).**
- Admin, **People to call**: the call list (unfinished after N days), sorted by urgency, with phone numbers and what each person is missing (from `missing_fields`). One tap sends the list to the caller on WhatsApp. The admin records how each call went.
- The reminder times and the "call after" days can be changed on that page.
- Approving a profile that still has gaps is now called **"Approve now, finish later"**. They go live, and stay on the list until they finish.

**Please:**
1. **A scheduled job** at each time in the settings (default `06:00`, `12:00`, `19:00`, Africa/Lagos). It sends each provider whose `missing_fields` is not empty, and whose status is DRAFT, PENDING, MORE_INFO or APPROVED, one reminder by in-app notification, WhatsApp and email (the existing profile-reminder template). Each reminder lists what is missing and links to `https://frontend.eclatconnect.com/workspace`.
   - Do not send between 9 PM and 6 AM.
   - Stop as soon as the profile is complete.
   - Keep the existing day 3, 7, 10 and 13 steps and the 14-day pause as they are.
2. **Settings the admin page reads and saves:**
   - `GET /admin/reminders/settings` gives `{ "enabled": true, "times": ["06:00","12:00","19:00"], "call_after_days": 2 }`
   - `PUT /admin/reminders/settings` with the same body (admin only; please record it in the audit log).

   Until this exists, the page shows "The server does not send these three daily reminders yet" and keeps the times on that computer only.
3. **A suggestion, for the team.** Three WhatsApp messages a day to the same person can get our WhatsApp number reported as spam by Meta. Please use an approved "utility" template, and stop after about 5 days of no change (the call list takes over from there). The owner decides.
4. **Optional, later:** save the call notes on the server (`POST /admin/providers/{id}/call-notes { outcome, note }`), so every admin sees them. Today they are kept on the computer of the admin who wrote them.

## Section 7. Let an admin add a shop's photo (a vendor could not, 14 December)

A vendor on a low-memory Android phone could not add her logo: the phone closes the browser while the gallery is open, so the photo never reaches us. The app now explains this and offers "Send my logo on WhatsApp". Our team then needs to add the photo for them.

**Built on the admin side (14 December):** every shop card in Applications to review now has **Add their photo** (or **Change their photo**). The admin uploads the picture with the existing `POST /media/upload`, then the page sends **only** `PATCH /providers/{id}` with `{ "image_url": "..." }`. The API documentation says this works only for the shop's owner. If the server refuses it for an admin, the page says "The server does not let admins add a shop's photo yet".

**Please:** let ADMIN (and SUPER_ADMIN) use `PATCH /providers/{id}` on any provider, at least for `image_url`. Please record it in the audit log as "photo added by admin". Nothing else on the page needs to change: the button starts working as soon as the server allows it.

## Section 8. Delete a shop (duplicates, 14 December)

There is no way to delete a shop: no `DELETE /providers/{id}` and no admin delete. On 8 December some accounts ended up with several copies of the same shop (one owner had 6). On 14 December the admin rejected all 8 spare copies from the admin page, so today each owner has one live shop. The rejected copies are still stored.

**Please:** add `DELETE /admin/providers/{id}` (a soft delete: status `DELETED`, kept for the records, hidden everywhere, recorded in the audit log). The admin page already leaves out anything with status `DELETED`. **The real guarantee has to be on the server (please, high priority).** On `POST /providers`, if the account already has a provider that is not REJECTED or DELETED, do not create a second one: answer `409` with the existing provider's `id`. A database rule (one active provider per owner) is the safest way.

The app's side is done (14 December): every screen now creates a shop through one guarded step. It asks the server first, never sends twice for a double tap, and waits for another open tab. A build check stops any deploy that adds another way of creating a shop. No copies have been made since 8 December. Only the server can make this certain, though, for example for two phones signed in to the same account.

## Section 9. Vendors are not told about new requests (checked 14 December, high priority)

**What we checked.** Two posts on 14 December: "White T shirt" (a request, category Fashion, Aroje, budget ₦3,000, 11:53 UTC) and "Round neck" (an item for sale, 15:09 UTC; a sale is not sent to vendors, which is right).

**What we found.**
1. **Almost no vendor can be matched.** The only new-request alert is the in-app notice `PROVIDER_NEW_RELEVANT_REQUEST`, sent to approved providers with the **same category and the same location**.
   - The T-shirt request is under **Fashion** (`0cedc3f1…`), but all 11 fashion and beauty shops are under **Fashion & Beauty** (`928531de…`), a different category.
   - None of the 11 is in Aroje.
   - So most likely no vendor was told. 
2. **Duplicate categories.** The categories list has Fashion and Fashion & Beauty, Food and Food & Groceries, three Electronics, four Others, and Transport alongside Transport & Delivery. Requests and shops pick from different ones, so they never meet.
3. **New requests go out on no other channel.** There is no WhatsApp, no email and no phone push. The WhatsApp log has no new-request messages at all.
4. **Quotes to the person who posted: WhatsApp works.** "Provider *An approved local provider* responded to your request: White T shirt" was sent at 14:19 UTC, and again at 16:06 UTC for the second quote. Both were delivered.
   - It does not name the shop.
   - There is no email for a new quote: no email template exists for it.
   - We cannot see from the admin side whether a phone push was sent.

**Please:**
1. **Merge the duplicate categories,** keeping the ones shops use, for example Fashion & Beauty. Move requests, listings and shops to them.
2. **Owner's decision (14 December): every vendor in the category is told, in every area.** Please remove the location filter completely; area must not limit who is told. A T-shirt request goes to every approved fashion vendor in the app, wherever they are.
   - Include shops under "Others" whose own category text matches (for example "Clothing", "I sell t-shirts/round neck", "Scarves, Clothing & Accessories", "Perfume and clothing"). Four clothing sellers are filed there today.
   - The app now posts each request under the copy of its category that most shops use (Fashion becomes Fashion & Beauty, and so on), so the category part already lines up from our side.
3. **Send each new request to matching vendors by WhatsApp** (an approved utility template), plus phone push and in-app. Include the item, the budget, the area and the link `https://frontend.eclatconnect.com/requests?open=<id>`. A cap per vendor per day would help, for example 10.
4. **New quote:** add an email and a phone push, and name the shop in the WhatsApp message ("Ruby Beauty Studio sent you a quote for White T shirt: ₦3,000").
5. **A notification log for admins:** who was told about what, on which channel, and whether it was delivered or failed (`GET /admin/notification-log?request_id=`). Then the admin can check this without asking the developer.
6. **When a copy of a shop is rejected,** WhatsApp sends "Your vendor application status is now REJECTED". For a duplicate copy, please skip the message, or say "An extra copy of your shop was removed".

## Section 10. Chat from a quote, and the vendor community (15 December)

**Chat from a quote (owner's request: vendor and customer can chat from a quote, both ways).**
- The customer side works today: "Chat about this quote" starts `POST /conversations { about_type: "QUOTE", about_id, provider_id }`.
- The vendor side cannot start it today. The API documents a quote chat as started by the customer, and the vendor never learns who the customer is: requests do not include the poster's account.
- After a vendor sends a quote, the app now shows **Message the customer**, which calls `POST /conversations { about_type: "QUOTE", about_id: <response id>, provider_id }` as the vendor. Until the server allows it, the vendor sees "The customer can chat with you from your quote". If `POST /responses` does not return the new quote's `id`, the button does not appear at all.

**Please:**
1. **Return the new response's `id` from `POST /responses`.** The app needs it for the button.
2. **When the quoting vendor calls `POST /conversations` about their own QUOTE,** make the request owner the other member (buyer = request owner, seller = the vendor).
3. **Better still: create the quote conversation automatically when a quote is sent,** with the quote as its first message (kind `OFFER`: price and message). Both people then see it in Messages straight away and can reply. The alert to the customer should link to it: `/messages?chat=<id>`.
4. **Vendors need a list of the quotes they sent,** for example `GET /me/sent-responses`, with the request, the price, and whether the customer has replied.

**Vendor community on WhatsApp.**
- The admin page **Vendor community** sends the invite to every approved vendor through `/admin/whatsapp/send`, one by one. New vendors get it automatically when an admin approves them, and vendors see a Join card on their dashboard.

**Please:**
1. **Broadcast audiences look wrong.** `GET /admin/broadcasts/audience-estimates` returns 61 for CUSTOMER, VENDOR, ARTISAN and PROVIDER alike, so a "vendors only" broadcast seems to reach everyone. Please filter by role, so vendors-only really means vendors only.
2. **Email.** Admins have no way to email one person or only vendors. Please either add the community link to the PROVIDER_APPROVED email, or fix the broadcast audiences above, so that an EMAIL broadcast to VENDOR is safe.
3. **WhatsApp history.** `GET /admin/whatsapp-logs` ignores `page` and always returns the latest 100. Please support paging (and `?q=` search), so admins can check who was sent what.
