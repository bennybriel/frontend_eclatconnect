# ECLAT CONNECT: Backend work, part 6 (repeat deals, and keeping deals in the app)

Prepared by the frontend, from 11 December 2026. Open: items are added here until the owner sends it. This follows the combined note for parts 4 and 5.

**The owner's decisions (11 December):**
- The same two people can close **as many deals as they like**, in the same chat, on any day.
- **Nobody is blocked, suspended or punished** for sharing a phone number, WhatsApp or social media. The app only makes staying in the app the easier, rewarded choice.

**The frontend side (built 11 December):**
- A finished deal shows "Record another deal".
- A "Send bank details" card in the chat. It is sent as an ordinary text message in a fixed shape: `Bank details`, then `Bank: …`, `Account number: …` and `Account name: …`, one per line.
- Before a message with a phone number, WhatsApp, social media, a link or an email is sent, the app asks once. The person can still send it.
- The receiver sees those details hidden until they tap "Show anyway".
- On listings, shops, requests and Google descriptions they show as "(use Chat on ECLAT CONNECT)".

Thank you for your time on these.

## Section 1. The to-do list

| # | Item | Section | Priority |
|---|---|---|---|
| 1 | Let deals repeat in the same chat | 2 | High: people are blocked from their second deal today |
| 2 | Hide contact details in message alerts and link previews | 3 | Normal |
| 3 | Never reject a message because of a number or a link | 4 | Normal |
| 4 | Count confirmed deals per shop (ranking and a badge) | 5 | Normal, team decision |
| 5 | A "Verified deal" label on reviews | 6 | Normal, team decision |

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
