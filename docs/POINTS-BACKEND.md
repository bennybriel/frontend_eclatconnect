# Connect Points (user rewards): backend work

The frontend is built:
- the Rewards page at `/rewards` (also `/points`);
- "Connect Points" in the account menu, with the balance;
- a Connect Points tile on the account page;
- a "We completed this deal" bar in chats, with photo proof from both people;
- a pop-up when points arrive;
- an admin Deal checks queue for suspicious deals;
- a "Sponsor a reward" section in the vendor workspace;
- an admin tab, Connect Points.

Each screen switches on by itself as soon as its endpoint answers. Until then it shows a calm "not on the server yet" message, or stays hidden. All paths are under `/api`.

**Every number lives on the server.** The frontend never works out points itself. Section 1 has the starting numbers that management gave us. Admins can change them later in the admin tab.

**Points are given by the server when the action really happens**, for example when a review is approved or both sides confirm a deal. The frontend never calls an "award" endpoint, so points cannot be faked from the browser.

## 1. Starting numbers (from management's design; for the pilot, not final)

**Value:** 100 CP = ₦10.
- Redeem as marketplace credit and rewards only.
- No cash withdrawal until the financial and CBN review is done.
- Points cannot be sold or sent to other users.

### Daily use

| Rule key | Action | CP |
|---|---|---|
| `DAILY_SIGN_IN` | Daily check-in (`POST /points/check-in`) | 5 |
| `DAILY_DISCOVERY` | Daily discovery task (e.g. open a category, view new listings, view a nearby vendor) | 10 |
| `DAILY_CHALLENGE` | Daily challenge | 10 |
| `STREAK_7` | 7-day streak | 50 |
| `STREAK_14` | 14-day streak | 100 |
| `STREAK_30` | 30-day streak | 250 |
| `STREAK_60`, `STREAK_100` | Milestones: badge and merch eligibility (points set by management) | – |

### Deals (confirmed by both sides; see section 3)

| Rule key | Action | CP |
|---|---|---|
| `FIRST_DEAL` | First confirmed deal | 200 |
| `DEAL` | Each later confirmed deal | Fixed amount, set by management (see the note below) |
| `DEAL_FEEDBACK` | Deal + approved review | 20 |
| `DEALS_5` | 5 confirmed deals | 100 bonus |
| `DEALS_10` | 10 confirmed deals | 250 bonus |

Note on `DEAL`: the design says 0.5% of the deal value. There is no payment in the app yet, so the value cannot be checked. Use a fixed amount until payments exist, and then switch to 0.5% with a per-deal ceiling.

### Referrals (the inviter earns)

| Rule key | Action | CP |
|---|---|---|
| `REF_REGISTER` | Friend registers with the code | 10 |
| `REF_VERIFIED` | Friend confirms their email and completes their profile | 20 |
| `REF_FIRST_DEAL` | Friend's first confirmed deal | 200 |
| `REF_DEALS_5` | Friend's 5th confirmed deal | 100 |
| `WELCOME` | **The new friend** gets a welcome bonus after their first real action (first chat or request). Two-sided referral. | Set by management |

### Marketplace

| Rule key | Action | CP |
|---|---|---|
| `PROFILE_DONE` | Complete profile (one time) | 50 |
| `PREOWNED_ITEM` | Pre-owned item approved | 30 |
| `PREOWNED_SOLD` | Pre-owned sale, confirmed by both sides | 100 |
| `REVIEW` | Approved review (product or service) | 20 |
| `REQUEST_DONE` | A request marked fulfilled and confirmed | 30 |

### Limits

These limits apply to everyday and game points. The anti-scam rules for deals and rewards are in section 3.

| Limit | CP |
|---|---|
| Everyday and game points per day | 50 |
| Everyday and game points per week | 250 |
| Everyday and game points per month | 1,000 |

Deal and referral points do not count toward these limits, but they have their own rules (section 3).

### Levels (by lifetime points earned; spending never lowers a level)

| Key | Name | Lifetime CP |
|---|---|---|
| `NEWBIE` | Newbie | 0 to 499 |
| `EXPLORER` | Explorer | 500 to 1,999 |
| `REGULAR` | Regular | 2,000 to 4,999 |
| `INSIDER` | Insider | 5,000 to 9,999 |
| `ELITE` | Elite | 10,000 to 24,999 |
| `LEGEND` | Legend | 25,000 and above |

### Streak protection

Users with a streak of 14 days or more get **one protection token a month**. A token saves the streak once, when the user misses a day. It is used automatically.

### Later phase (not built)

Connect Play (games and weekly challenges). The design suggests 5 to 15 CP each, counted inside the everyday limits.

## 2. For the signed-in user

| Endpoint | Returns or takes |
|---|---|
| `GET /points/me` | See below. 404 hides the balance in menus and shows "coming soon" on `/rewards`. |
| `GET /points/ways` | `[{ key, title, description?, points, limit_note?, done?, action? }]`. `action` picks the button: `POST_REQUEST`, `BROWSE`, `MESSAGES`, `REVIEW`, `PROFILE`, `INVITE`, `CHECK_IN`, `SELL`. `done` means the user already hit today's limit for it. |
| `POST /points/check-in` | `{}`. Returns `{ points, streak, balance }`. Return **409** if the user already checked in today. One check-in per Lagos calendar day. |
| `GET /points/history?page=0&size=20` | `[{ id, points, reason, status: CONFIRMED\|PENDING\|REVERSED, created_at }]`, newest first. Negative `points` for redemptions and take-backs. |
| `GET /points/rewards` | `[{ id, title, description?, cost, kind: CREDIT\|BOOST\|MERCH\|VOUCHER\|PERK, image_url?, stock?, min_level?, min_level_name?, available, unavailable_reason?, sponsor_name? }]`. Only rewards the admin has not hidden. `sponsor_name` is set for vendor-sponsored rewards. |
| `POST /points/redemptions` | `{ reward_id }`. Take the points at once and create a PENDING redemption. Return **422** with a plain `message` if the user does not have enough points, is below the level, or the stock is gone. |
| `GET /points/redemptions` | The user's own `[{ id, reward_title, cost, status: PENDING\|FULFILLED\|REJECTED\|CANCELLED, code?, note?, created_at }]`. |
| `GET /points/league?period=week\|month&scope=campus\|all` | `[{ rank, name, campus?, level_name?, points, is_me }]`. Top 50, plus the user's own row at the end if they are outside it. Only points **earned** in the period count; reversed points drop off. `name` is the first name and last initial only. |

`GET /points/me`:

```json
{
  "balance": 1240,
  "lifetime": 3100,
  "pending": 40,
  "level": { "key": "REGULAR", "name": "Regular", "level": 3, "next_name": "Insider", "progress": 37, "points_to_next": 1900, "perks": ["Early access to selected deals"] },
  "streak": { "days": 4, "best": 11, "checked_in_today": false, "today_points": 5, "next_bonus_day": 7, "next_bonus_points": 50, "protection_tokens": 1 },
  "today": { "earned": 35, "cap": 50 },
  "week": { "earned": 120, "cap": 250 },
  "month": { "earned": 410, "cap": 1000 },
  "campus": "LAUTECH",
  "league_rank": 12,
  "invite_code": "TOLU24",
  "value_note": "100 CP = ₦10 in marketplace credit"
}
```

- `today`, `week` and `month` count everyday and game points only, against the limits in section 1.
- `invite_code` is the user's own code for the invite link (`/join?ref=CODE`). The sign-up form already sends it as `referral_code` (see AMBASSADOR-BACKEND.md). Ambassadors and users can share one code system.

## 3. Deal confirmation and anti-scam rules (must have before points go live)

There is no payment in the app, so people could fake deals to farm points. A seller and a friend could "confirm" deals all day. **A deal only earns points when all of the following are true:** both people sent proof, the automatic checks pass (or an admin approves it), and the hold period is over. Until then the points are on hold and **cannot be spent**.

### 3.1 What the app sends

Add `deal` to every conversation (in `GET /conversations/{id}` and in the list). If the field is missing, the app hides the deal bar.

```json
"deal": { "status": "NONE", "points": 200, "points_status": null, "release_at": null, "note": null }
```

| `status` | Meaning (for the signed-in user) |
|---|---|
| `NONE` | Nobody has confirmed yet |
| `I_CONFIRMED` | I sent my proof; waiting for the other person |
| `THEY_CONFIRMED` | The other person sent proof; waiting for me |
| `CONFIRMED` | Both sent proof and the checks passed. `points_status` is `HELD` (with `release_at`), then `RELEASED` |
| `UNDER_REVIEW` | Both sent proof, but the checks flagged it for an admin |
| `REJECTED` | No points. `note` says why, in plain words |

| Endpoint | Body | Notes |
|---|---|---|
| `POST /conversations/{id}/deal/confirm` | `{ amount, method: CASH\|TRANSFER\|POS, proof_urls: [1 to 3 photo URLs from /media/upload], note?, agreed: true }` | Returns `{ deal }`. Refuse with **422** and a plain `message` if a rule below fails, or **429** if a limit is hit. |
| `POST /conversations/{id}/deal/undo` | `{}` | Only before the other person confirms. |

### 3.2 Automatic checks (run when the second person confirms)

Give each deal a **risk score** from 0 to 100, and keep the reasons as plain sentences for the admin. Suggested rules:

| Check | If it fails |
|---|---|
| Both people sent at least one proof photo | Cannot confirm (422) |
| The two amounts are within 10% of each other | +40 risk ("Amounts differ by 35%") |
| Proof photos are new: no photo hash used before on any deal or listing; the photo is not a screenshot of a listing photo | +50 risk ("Proof photo used before") |
| The chat is real: at least 4 messages from **each** person, over at least 30 minutes, before the first confirmation | +30 risk |
| The two accounts are not linked: different phone, device and payment details; not the same IP on most visits; not referred by each other | +60 risk ("Same device as the seller") |
| Account age: both accounts at least 3 days old, with email **and** phone confirmed | Cannot confirm (422 "Confirm your phone first") |
| Pair limit: the same two people at most once every 7 days | Cannot confirm (429) |
| Speed limit: a seller can have at most 10 deals a day, and a buyer at most 3; above that, every deal goes to review | Review |
| Rings: the same small group confirming deals with each other | +40 risk |
| Pre-owned items: the item is marked sold after the deal and not relisted within 7 days | +30 risk if relisted |
| Strikes: either person has 1 or more rejected claims | +20 risk per strike |

- **Risk under 30:** points HELD for **3 days**, then RELEASED automatically if nothing is reported.
- **30 to 69:** status `UNDER_REVIEW`; it goes to the admin Deal checks queue.
- **70 or more:** `UNDER_REVIEW` with a red label. The admin must look at it.
- **Random audit:** also send 10% of low-risk deals to review.

### 3.3 After the deal

- Points stay `HELD` (shown as "on hold") and are **not** part of `balance` until released. Send them as `pending` in `/points/me`.
- If either person reports the chat, or a held deal is rejected later: REVERSE the points.
- **Strikes:** a rejected "fake deal" gives both people a strike. With 3 strikes, the account cannot earn or redeem points. An admin can lift this.
- Each confirmed person gets one deal per chat. A new deal with the same seller needs a new chat about another item.

### 3.4 Admin queue

| Endpoint | Notes |
|---|---|
| `GET /admin/points/deal-checks?status=REVIEW` | `[{ id, conversation_id, about_title, points, risk_score, reasons: [text], created_at, buyer: { name, email, phone, joined_at, amount, method, proof_urls, note, deals_30d, strikes }, seller: { same } }]` |
| `POST /admin/points/deal-checks/{id}/approve` | Release the points to both. Audit log. |
| `POST /admin/points/deal-checks/{id}/reject` | `{ note, strike: boolean }`. No points; both see `note`. `strike: true` adds a strike to both. Audit log. |

### 3.5 Protecting rewards (redeeming)

- Only **released** points can be spent.
- To redeem, the account must be at least **14 days** old, with phone and email confirmed, and have no open strike.
- At most **2 redemptions a week** per person, and **₦5,000 worth a month** (at 100 CP = ₦10), unless an admin raises it.
- If many accounts share one phone, device or payout detail, hold all of their redemptions for an admin.
- Every redemption is sent by a person on the team (or the sponsoring vendor). The app never sends money.

### 3.6 Telling the user about points

Every time points are given, put on hold, released or reversed, also create an item in the user's **Notifications** list, for example: "+20 Connect Points: Approved review". The app also shows a pop-up when the balance goes up. The push alert for a closed app follows PUSH-BACKEND.md.

## 4. Vendor-sponsored rewards

A vendor can offer a reward, such as a ₦500 voucher, for the catalogue in exchange for being seen. ECLAT does not pay for these.

| Endpoint | Notes |
|---|---|
| `GET /provider/sponsored-rewards` | The vendor's own offers: `[{ id, title, description?, cost, stock?, status: PENDING\|LIVE\|DECLINED\|ENDED, admin_note?, redeemed_count?, created_at }]` |
| `POST /provider/sponsored-rewards` | `{ title, description, cost, stock }` (`cost` in CP, suggested by the vendor). Status starts at PENDING. |
| `POST /provider/sponsored-rewards/{id}/end` | The vendor stops the offer. |
| `GET /admin/points/sponsored?status=PENDING` | Each row: the offer plus `provider_id, provider_name`. |
| `POST /admin/points/sponsored/{id}/approve` | `{ cost }` (the admin may change the price). Adds it to the catalogue with `sponsor_name`. |
| `POST /admin/points/sponsored/{id}/decline` | `{ note }`. The vendor sees the note. |

When a user redeems a sponsored reward:
- let the vendor know;
- the redemption shows in the admin Redemptions list as usual, with the code the vendor honours.

## 5. Admin

| Endpoint | Notes |
|---|---|
| `GET /admin/points/summary` | `{ issued_month, redeemed_month, outstanding, active_earners_month, pending_redemptions }` |
| `GET /admin/points/settings` | `{ daily_cap, weekly_cap, monthly_cap, value_note, streak_protection_per_month }` |
| `PUT /admin/points/settings` | Same shape. |
| `GET /admin/points/rules` | `[{ key, title, points, daily_cap, active, note? }]`, using the keys in section 1. |
| `PUT /admin/points/rules/{key}` | `{ points, daily_cap (null = no limit), active }`. Applies to new points only. |
| `GET /admin/points/rewards` | Every reward, hidden ones included (`available: false`). |
| `POST /admin/points/rewards` | `{ title, description?, cost, kind, stock (null = no limit), min_level? }` |
| `PUT /admin/points/rewards/{id}` | Any of `{ cost, stock, active }`. `active: false` hides it from users. |
| `GET /admin/points/redemptions?status=PENDING` | Each row: the redemption plus `user_name, user_email, user_phone`. |
| `POST /admin/points/redemptions/{id}/fulfil` | `{ code?, note? }`. Status becomes FULFILLED. Notify the user, and show `code` to them. |
| `POST /admin/points/redemptions/{id}/reject` | `{ note }`. Status becomes REJECTED, the points go back, and the user is notified with the note. |
| `POST /admin/points/adjust` | `{ email, points, reason }`. `points` can be negative. 404 if there is no user with that email. Write it to the audit log with the admin's name. The user sees `reason` in their history. |

## 6. Fair play

- Limits per action and overall (section 1).
- Review and deal points stay PENDING until checked, and are REVERSED if the review is reported or fake, or the deal is cancelled.
- The big invite points come only after the friend really uses the app, never for the sign-up alone.
- One account per person. The same phone or device on many accounts should be flagged for the admin.
- Points cannot be sold or transferred between users.
- The leaderboard balances everyday activity against deals, so students with less money can still compete.

## 7. Pilot (management's plan)

Start with a small group of LAUTECH users. Turn on check-ins, streaks, deal confirmation, referrals and the rewards page first. Watch:
- daily and monthly active users;
- 7-day and 30-day retention;
- how many users make a first deal;
- how many referrals become active users;
- points issued against points redeemed;
- cost per retained user;
- suspicious point activity.

Payments and wallets are not part of this work. Redeeming only creates a request that the team (or the sponsoring vendor) fulfils.
