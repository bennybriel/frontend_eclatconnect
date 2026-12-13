# ECLAT CONNECT: Backend work, part 6 (emails in spam, favourites, repeat deals, keeping deals in the app, CAC numbers)

Prepared by the frontend, 11 to 13 December 2026. This follows the combined note for parts 4 and 5.

**The owner's decisions (11 December):**
- The same two people can close **as many deals as they like**, in the same chat, on any day.
- **Nobody is blocked, suspended or punished** for sharing a phone number, WhatsApp or social media. The app only makes staying in the app the easier, rewarded choice.

**The frontend side (built 11 December):**
- A finished deal shows "Record another deal".
- A "Send bank details" card in the chat. It is sent as an ordinary text message in a fixed shape: `Bank details`, then `Bank: …`, `Account number: …` and `Account name: …`, one per line.
- Before a message with a phone number, WhatsApp, social media, a link or an email is sent, the app asks once. The person can still send it.
- The receiver sees those details hidden until they tap "Show anyway".
- On listings, shops, requests and Google descriptions they show as "(use Chat on ECLAT CONNECT)".

**Also in this note:** emails landing in spam (section 7), saving shops to favourites failing (section 8), and business registration numbers (section 9).

Thank you for your time on these.

## Section 1. The to-do list

In order of importance.

| # | Item | Section | Priority |
|---|---|---|---|
| 1 | Emails from the app land in spam: add SPF, DKIM and DMARC | 7 | Urgent: sign-up codes are not reaching people |
| 2 | Let deals repeat in the same chat | 2 | High: people are blocked from their second deal |
| 3 | Saving shops and pre-owned items to favourites fails (409) | 8 | High: people see an error |
| 4 | Hide contact details in message alerts and link previews | 3 | Normal |
| 5 | Never reject a message because of a number or a link | 4 | Normal |
| 6 | Let an admin correct a business's CAC or SMEDAN number, and refuse phone numbers there | 9 | Normal |
| 7 | Count confirmed deals per shop (ranking and a badge) | 5 | Team decision |
| 8 | A "Verified deal" label on reviews | 6 | Team decision |
| 9 | Check CAC numbers automatically | 9 | Team decision |

## Section 2. Let deals repeat in the same chat

**What testers saw.** After two people confirmed a deal, they could not record another one with each other, not even the next day.

**Why.** Two rules in docs/POINTS-BACKEND.md:
- 3.2: "Pair limit: the same two people at most once every 7 days", answered with 429.
- 3.3: "Each confirmed person gets one deal per chat."

**Please change:**
1. **When the conversation's deal is finished** (`CONFIRMED`, `UNDER_REVIEW` or `REJECTED`), a new `POST /conversations/{id}/deal/confirm` starts a **new deal** in the same chat. Keep the earlier deals as history.
2. **`deal` on the conversation** is the latest deal. Please add `deals_count`: how many deals the two have confirmed in this chat. The app shows "3 deals together in this chat".
3. **Remove the 7-day pair limit on deals.** Protect the **points** instead, so friends cannot farm points with fake repeat deals. A suggestion for the team:
   - The first deal of the same two people each day earns full points.
   - Further deals between them that day are still recorded, but go to the admin's Deal checks queue (or earn no points). The team decides which.
   - The existing daily limits stay: a seller's 11th deal of the day, or a buyer's 4th, goes to review.
4. Until this is live, the app shows a kind message if the server answers 409 or 429 to a repeat deal: "Another deal in this chat cannot be recorded yet. We are switching this on soon."

**How to check it is fixed.** Two people confirm a deal, then confirm a second one in the same chat the same day. Both deals show, and `deals_count` is 2.

## Section 3. Hide contact details in message alerts and link previews

The app hides phone numbers, WhatsApp, social media, links and emails in the other person's messages until they tap "Show anyway". The server builds two things the app cannot change:
1. **Phone and email alerts for a new message.** If the message holds contact details, please send "Sent you a message. Open the chat to read it." instead of the text.
2. **Link preview pages for listings and shops** (the `og:description` served for `/listing/…` and shop addresses). Please replace contact details with "(use Chat on ECLAT CONNECT)".

The patterns the app uses are in `src/chat/offPlatform.ts`:
- Nigerian numbers in any form, also written in words.
- WhatsApp in its common spellings, and wa.me.
- Instagram, TikTok, Telegram, Snapchat and Facebook.
- Links, emails and @names.

The ECLAT CONNECT address itself is never hidden.

## Section 4. Never reject a message because of a number or a link

By the owner's decision, nothing is blocked. Please make sure no server filter rejects or edits a message that has a phone number, an account number or a link. Please also keep the line breaks in messages: the bank details card depends on them.

## Section 5. Count confirmed deals per shop (team decision)

Shops and artisans who close deals in the app should rank higher, and earn a "Trusted on ECLAT CONNECT" badge.
- Please return `confirmed_deals` (deals confirmed by both people in the app) on public shop and artisan objects.
- Please use it in the search and directory order.
- The team decides the badge threshold (for example 5 confirmed deals and no rejected ones). The app shows the badge once the number is there.

## Section 6. A "Verified deal" label on reviews (team decision)

A review from someone who confirmed a deal with that shop should carry `verified_deal: true`. The app would show "Verified deal" on it. The team can later decide whether only these reviews count toward the star rating.

## Section 7. Emails from the app land in spam (checked 11 December, rechecked 13 December)

**What testers saw.** Emails from ECLAT CONNECT (sign-up codes, alerts) go to the spam folder.

**What the frontend found.** The website does not send emails: it only asks the server to (for example `POST /auth/resend-verification`). Whether an email reaches the inbox depends on the sending domain's public DNS records. A public check of `eclatconnect.com` on 11 December (DNS at Contabo, `ns1.contabo.net`) found:

| Record | Found | Needed |
|---|---|---|
| SPF (a TXT record on `eclatconnect.com` starting `v=spf1`) | **None** | One record listing what sends our mail |
| DKIM (a TXT record at `<selector>._domainkey.eclatconnect.com`) | **None** under the common names | The key from whatever sends the mail |
| DMARC (a TXT record at `_dmarc.eclatconnect.com`) | **None** | To start: `v=DMARC1; p=none; rua=mailto:<a mailbox we read>` |
| MX | `mail.eclatconnect.com`, the same server as the website (169.58.169.132) | |
| Reverse name of that address (PTR) | `vmi3646831.contaboserver.net` | Should match the name the server says hello with, if mail is sent from the server itself |

Since 2024 Gmail and Yahoo put mail without SPF or DKIM into spam, or refuse it. Mail sent straight from a shared hosting address (Contabo) is often marked as spam as well.

**Please:**
1. Tell the frontend which service sends the app's emails and from which address (for example `no-reply@eclatconnect.com` sent by the server's own mail program, Gmail SMTP, Resend or Brevo).
2. Best: send through an email service (Resend, Brevo, Amazon SES or Postmark). Verify `eclatconnect.com` there; it gives the exact SPF and DKIM records to add at Contabo.
3. Add the three records (SPF, DKIM, DMARC) at Contabo's DNS. The person who controls the domain does this.
4. Keep the "From" address on `eclatconnect.com`, not a Gmail address.

**The email itself (smaller, but it adds up).** Rechecked on 13 December: the three records are still missing, which is by far the main cause. Once they are added, please also check each email the app sends against this list:
- **A plain-text version alongside the HTML.** An HTML-only email looks like bulk mail.
- **Every link points to `frontend.eclatconnect.com`** (or `eclatconnect.com`), the same domain as the sender. No link shorteners, no bare IP addresses, no `localhost`.
- **Not one big image.** Mostly text, with the logo small; images have `alt` text.
- **The same "From" every time:** `ECLAT CONNECT <no-reply@eclatconnect.com>`, with a `Reply-To` to a mailbox someone reads (support@eclatconnect.com).
- **A short, plain subject** with no capitals or exclamation marks, for example "Your ECLAT CONNECT code: 482913".
- **Alerts (not codes) carry a `List-Unsubscribe` header** and a line saying how to turn the alerts off.

If it helps, the frontend can design new HTML and plain-text templates in the brand style (code, password reset, new message, missed call). Please send one current email (or the template file) so the new ones keep the same placeholders.

**How to check it is fixed:** send a sign-up email to a Gmail address, open it, choose "Show original". SPF, DKIM and DMARC should all say PASS, and the email should be in the inbox.

## Section 8. Saving shops and pre-owned items to favourites fails (checked 11 December)

Tested on the live server with the owner's account and permission; everything was removed again afterwards.

| Saved item | `POST /me/favorites/toggle` |
|---|---|
| A product listing (EGO HEELS) | 200, saved, then removed with 200 |
| A shop (Dodoz Collections, a provider id, `item_type: "BUSINESS"`) | **409** "A record with this information already exists or is linked to other data." Nothing saved |
| A pre-owned item for sale (a request id) | **409**, the same message |

The saved-items table seems to link every favourite to a listing (`listing_id`), so a shop's or a request's id fails that link.

**Until it is fixed,** the app shows hearts only on products, services and past work, and gives a kind message instead of the error.

**Please:** accept favourites for shops (`item_type` `BUSINESS` or `PROFESSIONAL`, `item_id` = provider id) and for requests (`item_id` = request id). For example, make `listing_id` optional and only fill it when the id is a listing. Then the app will add a heart to shop pages and pre-owned items.

## Section 9. Business registration numbers (CAC and SMEDAN)

**What happened.** A business typed their phone number where the SMEDAN number goes, and the app accepted it.

**The frontend, built 11 December:**
- The app no longer accepts a phone number or an email as a CAC or SMEDAN number. It explains why and shows an example: RC1234567 or BN1234567 for CAC.
- Small slips are fixed by itself ("rc 1234567" becomes RC1234567).
- Wrong numbers already saved show on the business's own to-do list, and as a red warning for the admin. The admin's "Ask to fix" message includes it.

**Please:**
1. **Let an admin correct the number.** For example, `PATCH /admin/providers/{id}/cac` could also accept `{ cac_number }`, recorded in the audit log. Today only the owner can change it.
2. **Check it on the server too.** Refuse a `cac_number` that is a Nigerian phone number (11 digits starting 070, 080, 081, 090 or 091, or +234…) with a 422 and a plain message.
3. **Team decision: automatic CAC checks.** The admin checks numbers by hand on search.cac.gov.ng today. A paid identity service with a CAC lookup (for example Prembly/IdentityPass, Dojah or VerifyMe) could confirm the number and the registered business name automatically. The server would call it, so the key stays secret. The app would show "CAC checked: name matches" to the admin.
