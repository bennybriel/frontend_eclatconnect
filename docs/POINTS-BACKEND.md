# Connect Points (user rewards): backend work

The frontend is built:
- the Rewards page at `/rewards` (also `/points`);
- "Connect Points" in the account menu, with the balance;
- a Connect Points tile on the account page;
- an admin tab, Connect Points.

Each screen switches on by itself as soon as its endpoint answers. Until then it shows a calm "not on the server yet" message. All paths are under `/api`.

**Every number lives on the server**, because management sets it:
- points per action and daily limits;
- levels and streak bonuses;
- reward prices;
- what a point is worth.

The frontend never works out points itself. It only shows what the server sends.

**Points are given by the server when the action really happens**, for example when a review is approved or a request is posted. The frontend does not call an "award" endpoint, so points cannot be faked from the browser.

## 1. For the signed-in user

| Endpoint | Returns or takes |
|---|---|
| `GET /points/me` | See below. 404 hides the balance in menus and shows "coming soon" on `/rewards`. |
| `GET /points/ways` | `[{ key, title, description?, points, limit_note?, done?, action? }]`. `action` picks the button: `POST_REQUEST`, `BROWSE`, `MESSAGES`, `REVIEW`, `PROFILE`, `INVITE`, `CHECK_IN`, `SELL`. `done` means the user already hit today's limit for it. |
| `POST /points/check-in` | `{}`. Returns `{ points, streak, balance }`. Return **409** if the user already checked in today. One check-in per Lagos calendar day. |
| `GET /points/history?page=0&size=20` | `[{ id, points, reason, status: CONFIRMED\|PENDING\|REVERSED, created_at }]`, newest first. Negative `points` for redemptions and take-backs. |
| `GET /points/rewards` | `[{ id, title, description?, cost, kind: CREDIT\|BOOST\|MERCH\|VOUCHER\|PERK, image_url?, stock?, min_level?, min_level_name?, available, unavailable_reason? }]`. Only rewards the admin has not hidden. |
| `POST /points/redemptions` | `{ reward_id }`. Take the points at once and create a PENDING redemption. Return **422** with a plain `message` if the user does not have enough points, is below the level, or the stock is gone. |
| `GET /points/redemptions` | The user's own `[{ id, reward_title, cost, status: PENDING\|FULFILLED\|REJECTED\|CANCELLED, code?, note?, created_at }]`. |
| `GET /points/league?period=week\|month&scope=campus\|all` | `[{ rank, name, campus?, level_name?, points, is_me }]`. Top 50. Add the user's own row at the end if they are outside the top 50. Only points **earned** in the period count; reversed points drop off. `name` is the first name and last initial only. |

`GET /points/me`:

```json
{
  "balance": 1240,
  "lifetime": 3100,
  "pending": 40,
  "level": { "key": "REGULAR", "name": "Regular", "level": 3, "next_name": "Insider", "progress": 62, "points_to_next": 760, "perks": ["Early access to deals"] },
  "streak": { "days": 4, "best": 11, "checked_in_today": false, "today_points": 5, "next_bonus_day": 7, "next_bonus_points": 50 },
  "today": { "earned": 35, "cap": 150 },
  "campus": "LAUTECH",
  "league_rank": 12,
  "invite_code": "TOLU24",
  "value_note": "100 CP = ₦10 in marketplace credit"
}
```

- `invite_code` is the user's own code for the invite link (`/join?ref=CODE`). The sign-up form already sends it as `referral_code` (see AMBASSADOR-BACKEND.md). Ambassadors and users can share one code system.
- Leave `value_note` out until management agrees what a point is worth.

### Levels

The draft design suggests six levels, in order: Newbie, Explorer, Regular, Insider, Elite, Legend. The frontend shows whatever names and perks the server sends.

## 2. Admin

| Endpoint | Notes |
|---|---|
| `GET /admin/points/summary` | `{ issued_month, redeemed_month, outstanding, active_earners_month, pending_redemptions }` |
| `GET /admin/points/rules` | `[{ key, title, points, daily_cap, active, note? }]` |
| `PUT /admin/points/rules/{key}` | `{ points, daily_cap (null = no limit), active }`. Applies to new points only. |
| `GET /admin/points/rewards` | Every reward, hidden ones included (`available: false`). |
| `POST /admin/points/rewards` | `{ title, description?, cost, kind, stock (null = no limit), min_level? }` |
| `PUT /admin/points/rewards/{id}` | Any of `{ cost, stock, active }`. `active: false` hides it from users. |
| `GET /admin/points/redemptions?status=PENDING` | Each row: the redemption plus `user_name, user_email, user_phone`. |
| `POST /admin/points/redemptions/{id}/fulfil` | `{ code?, note? }`. Status becomes FULFILLED. Notify the user, and show `code` to them. |
| `POST /admin/points/redemptions/{id}/reject` | `{ note }`. Status becomes REJECTED, the points go back, and the user is notified with the note. |
| `POST /admin/points/adjust` | `{ email, points, reason }`. `points` can be negative. 404 if there is no user with that email. Write it to the audit log with the admin's name. The user sees `reason` in their history. |

## 3. Fair play (from the framework)

- Daily limit per action and overall (`today.cap`).
- Points for a review or deal stay PENDING until it is checked, and are REVERSED if it is reported, fake or cancelled.
- Invite points only after the friend confirms their email and does something real, such as a first chat or request. Never for the sign-up alone.
- One account per person. The same phone or device on many accounts should be flagged for the admin.
- Points cannot be sold or transferred between users.

## 4. Still to decide (management)

- Points per action, the daily limits and the streak bonuses.
- Level thresholds and the perks for each level.
- The rewards and their prices.
- Whether points can ever become marketplace credit or cash. The draft says credit first, and cash only after a regulatory (CBN) review.

Payments and wallets are not part of this work. Redeeming only creates a request that the team fulfils.
