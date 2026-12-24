# ECLAT CONNECT: note for Mr. Gabriel, Part 11

Good day, Sir. This part is about the Christmas and New Year celebration. Item 1 has a date,
1 January 2027, so it comes first.

## What the website already does (nothing needed)

By its own calendar, on Nigerian time, the website shows a Christmas banner and greeting for the
whole of December, changes to New Year at 00:00 on 1 January 2027, and returns to normal at 00:00
on 8 January 2027. Only the emails need the server, because a website cannot send an email while
nobody has it open.

## 1. The New Year email, sent by itself (needed before 1 January)

At 00:00 on 1 January 2027, Nigerian time (`2026-12-31T23:00:00Z`), please send
`email-templates/season-new-year.html` to every active account: customers, vendors and artisans.

- One separate email per person, never a shared To or CC list, so nobody sees another address.
- Fill in `first_name`, `support_email` and `year`. If a first name is empty, use "friend".
- Subject: `Happy New Year 2027 from ECLAT CONNECT`. Suggested event key: `SEASON_NEW_YEAR`.
- Send in small batches, within the mail provider's limit, so it does not land in spam or delay
  sign-up and password emails.
- Record each person it was sent to, so a restart or a second run never sends it twice.
- Leave out suspended and deleted accounts, and anyone who has opted out of announcements.

Please also create the in-app notification with the same title at the same time.

## 2. The Christmas email (if it can be done in time)

`email-templates/season-christmas.html`, with the same rules and the event key `SEASON_CHRISTMAS`.
Subject: `Merry Christmas from all of us at ECLAT CONNECT`.

If the admin has already sent the Christmas message from Admin, Broadcast, please skip this one,
Sir, so nobody gets it twice. The same applies to New Year.

## 3. A send time for broadcasts (useful after this)

`POST /admin/broadcasts` sends at once. Please add an optional `send_at` (ISO date and time). When
it is present, the server keeps the broadcast and sends it at that moment, and
`GET /admin/broadcasts` shows it as `SCHEDULED`. A scheduled broadcast should be possible to
cancel, for example `DELETE /admin/broadcasts/{id}` while it is still `SCHEDULED`.
With that, future celebrations need no extra work from you. The website will add the date box
once the field exists.

## 4. First name in broadcasts (useful after this)

If the server replaces `{{first_name}}` in a broadcast's title and message for each person,
messages from the admin can greet people by name, as these emails do.

## 5. Products follow their shop to a new category (useful after this)

The admin can now add clearer categories (Cakes & Pastries, Catering & Events, Perfumes &
Fragrances and others) and move shops into them with `PATCH /providers/{id}` and `category_id`.
The shop's own products keep their old category, so a cake still shows under Food & Groceries on
the Products page. When a shop's category changes, please also move those of its listings that
are in the shop's old category to the new one.
