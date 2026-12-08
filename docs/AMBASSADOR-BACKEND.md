# Ambassador programme, CAC number and sign-up: backend work

The frontend for each item below is built. Each screen switches on by itself as soon as its endpoint answers. Until then it shows a calm "not available yet" message. All paths are under `/api`.

The programme follows the "Participation, Rewards & Ambassadorship Framework". Reward amounts, tier rules and point values are set by management. Keep them in server settings, not in the frontend.

## 1. Sign-up

`POST /auth/register` now also sends:

| Field | Notes |
|---|---|
| `referral_code` | Optional, e.g. `TOLU24`. Store it on the new user. If the code is unknown, ignore it; never return an error for it. It is fixed at sign-up and never changes, so each person or shop counts for one ambassador only. |
| `business_name`, `category_id`, `custom_category` | Already sent for vendors and artisans. **Please create the provider (shop) from them at sign-up.** Today the dashboard creates it on first open with `POST /providers`, and that works. The server doing it means nothing depends on the phone. `category_id` can now be empty: vendors pick it later. |

## 2. CAC number on a shop

- `PUT /providers/{id}` may now include `cac_number` (optional): an RC or BN number, e.g. `RC1234567` or `BN1234567`.
- Please:
  - add `cac_number` (text, nullable) and `cac_verified` (boolean, default false) to providers;
  - return both on the provider endpoints, including `/public/providers/{id}`;
  - add a way for an admin to set `cac_verified` after checking the number on https://search.cac.gov.ng, for example `PATCH /admin/providers/{id}/cac { verified: true }`. The admin approvals list already shows the number, with a link to the CAC search.
- The shop page shows "CAC registered" only when `cac_verified` is true.
- **CAC certificate photo (added 8 December 2026).** `PUT /providers/{id}` may now include `cac_document_url`: the URL of a photo the vendor uploaded through `/media/upload`. Please add `cac_document_url` (text, nullable) to providers, save it, and return it on `GET /me/providers` and `GET /admin/providers` **only**. Never return it on `/public/...` endpoints: it is a private document for the team. The admin approvals pop-up shows it beside the CAC number.

## 3. Ambassador: for the signed-in user

| Endpoint | Returns or takes |
|---|---|
| `GET /ambassador/me` | 404 if the user is not an ambassador. Otherwise see below. |
| `GET /ambassador/application` | The user's latest application `{ id, status: PENDING\|APPROVED\|REJECTED\|MORE_INFO, campus, admin_note, created_at }`, or 404. |
| `POST /ambassador/application` | `{ campus, level?, phone, socials: { instagram?, tiktok?, x? }, whatsapp_reach?, estimated_reach?, focus: USERS\|VENDORS\|BOTH, why, promotion_plan, agreed_guidelines: true }` |
| `GET /ambassador/referrals?kind=USER\|VENDOR` | `[{ id, kind, name, joined_at, stage, items_with_photos?, replied_to_customer?, activation_requested?, points? }]`. `name` is a first name and initial only; never show the email or phone to the ambassador. |
| `POST /ambassador/referrals/{id}/activation-request` | `{ note }`. Only for vendors that the ambassador referred, whose email is not confirmed yet. |
| `GET /ambassador/visits`, `POST /ambassador/visits` | `{ shop_name, area?, type: BUSINESS\|ARTISAN, phone?, note? }`. Shops visited but not signed up yet. |
| `GET /ambassador/leaderboard?period=week\|month` | `[{ rank, name, area?, points, conversions?, is_me }]` |

The `GET /ambassador/me` response:

```json
{
  "id": "…", "code": "TOLU24", "status": "ACTIVE", "area": "LAUTECH", "joined_at": "…", "rank": 3,
  "tier": { "key": "RISING", "name": "Rising", "level": 2, "next_name": "Lead", "progress": 60, "next_requirement": "4 more live vendors" },
  "month":    { "users_registered": 12, "users_active": 7, "vendors_registered": 4, "vendors_activated": 3, "vendors_live": 2, "vendors_subscribed": 0, "points": 640 },
  "all_time": { "users_registered": 40, "users_active": 22, "vendors_registered": 9, "vendors_activated": 7, "vendors_live": 6, "vendors_subscribed": 1, "points": 2100, "earned": 4500, "paid": 3000, "owed": 1500 },
  "perks": [{ "name": "Branded T-shirt", "eligible": true, "received": false }, { "name": "Cap", "eligible": false, "note": "Unlocks at Lead" }]
}
```

### Referral stages

| Stage | Meaning |
|---|---|
| `REGISTERED` | Email not confirmed |
| `EMAIL_CONFIRMED` | Email confirmed |
| `NEEDS_ACTIVATION` | Ambassador asked the team to activate |
| `PENDING_APPROVAL` | Shop waiting for review |
| `LIVE` | Shop approved |
| `ACTIVE` | User is active |
| `FIRST_DEAL` | User completed a first deal |
| `QUALIFIED` | Counts for a reward |
| `SUBSCRIBED` | Vendor paid a subscription (later) |
| `INACTIVE` | Inactive |

The framework asks to separate sign-ups from real conversions. Please work out "active", "activated", "live" and "qualified" on the server from real data.

## 4. Ambassador: admin

| Endpoint | Notes |
|---|---|
| `GET /admin/ambassador-applications?status=PENDING` | Each row: the application fields plus `name, email, phone, user_id` |
| `POST /admin/ambassador-applications/{id}/approve` | `{ code, tier, area? }`. Return 409 if the code is taken. Gives the user the Ambassador role and creates the ambassador row. |
| `POST /admin/ambassador-applications/{id}/reject` | `{ note }`. Email the applicant. |
| `GET /admin/ambassadors` | `[{ id, name, phone, code, area, tier, active, users_registered, users_active, vendors_registered, vendors_live, points, owed, paid, last_active_at }]` |
| `PATCH /admin/ambassadors/{id}` | `{ tier?, active? }` |
| `GET /admin/ambassadors/{id}/payouts`, `POST /admin/ambassadors/{id}/payouts` | `{ amount, reference }`. This only records a payment the team already made. The app never sends money. |
| `GET /admin/activation-requests?status=OPEN` | `[{ id, seller_name, seller_phone, seller_email, ambassador_name, ambassador_code, note, created_at }]` |
| `POST /admin/activation-requests/{id}/resolve` | `{ action: ACTIVATE\|REJECT, note }`. ACTIVATE uses the existing activation. Write both outcomes to the audit log. |
| `GET /admin/ambassadors/leaderboard?period=week\|month` | `[{ rank, name, code, area, points, conversions }]` |

Ambassadors never get admin powers. They cannot approve, activate or see other users' details.

## 5. Still to decide (management)

- Reward per qualifying user and per qualifying vendor (cash and/or points).
- Tier names and rules. The app suggests Starter, Rising, Lead and Elite, and shows whatever the server sends.
- The six-month subscription rule for vendor rewards.
- User Connect Points (CP), streaks and levels. That is the next phase: the frontend can follow once these endpoints exist.
