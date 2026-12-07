# Active users: backend work

The admin console has a new **Active users** page:
- total users;
- active today, this week and this month;
- the daily habit (today's users ÷ this month's);
- new sign-ups;
- how many people come back after 7 and 30 days;
- the split by customers, vendors and artisans;
- a 30-day chart;
- **Red flags**: people and shops to follow up.

It switches on by itself when the endpoints below answer. All paths are under `/api`.

**Definition:** a person is **active** on a day if they were signed in and used the app that day (Lagos time).

## 1. Recording activity

1. **On every signed-in request**, update `users.last_active_at`. Write it at most once every 10 minutes per user, so it stays cheap.
2. **`POST /activity/ping`** (new). The app sends it when it opens and when it comes back to the screen, at most once every 10 minutes. Body: `{ "platform": "BROWSER" | "INSTALLED_APP" }`.
   - Reply 204.
   - Insert one row per user per day into `user_activity_days (user_id, day, platform, first_seen_at, last_seen_at)`, with a unique key on `(user_id, day)`. On a repeat ping, only update `last_seen_at`.
   - Also update `last_active_at`.
3. Keep `user_activity_days` for at least 13 months. It is small (one row per active person per day).

The ping holds no personal data beyond the sign-in token. Signed-out visitors are not counted.

## 2. Admin endpoints

| Endpoint | Returns |
|---|---|
| `GET /admin/activity/summary` | See below |
| `GET /admin/activity/daily?days=30` | `[{ date: "2026-12-07", active, new }]`, oldest first, one row per day (0 when nobody came) |
| `GET /admin/activity/flags?type=…` | `[{ user_id, name, email, phone, role, joined_at, last_active_at, reason }]`, at most 200, most urgent first |

```json
{
  "total_users": 1240,
  "active_today": 96,
  "active_week": 410,
  "active_month": 780,
  "new_week": 64,
  "never_active": 38,
  "installed_app_users": 120,
  "retention_7d": 46,
  "retention_30d": 28,
  "by_role": [
    { "role": "CUSTOMER", "total": 1010, "active_month": 640 },
    { "role": "VENDOR", "total": 170, "active_month": 110 },
    { "role": "ARTISAN", "total": 60, "active_month": 30 }
  ],
  "flags": { "INACTIVE_30": 210, "NEVER_ACTIVE": 38, "VENDOR_NO_ITEMS": 22, "SUSPICIOUS": 3 }
}
```

- `retention_7d`: of the people who joined 7 to 14 days ago, the % who were active on any day from day 7 onward. `retention_30d` is the same with 30 to 60 days.
- `installed_app_users`: people with a ping from `INSTALLED_APP` in the last 30 days.

### Red flag lists (`type`)

| `type` | Who |
|---|---|
| `INACTIVE_30` | Active before, but not in the last 30 days |
| `NEVER_ACTIVE` | Joined more than 3 days ago and never active after the sign-up day (often an unconfirmed email) |
| `VENDOR_NO_ITEMS` | Approved vendors and artisans with no live items, services or past work |
| `SUSPICIOUS` | Several accounts on one phone or device; many sign-ups from one referral code in a short time; points earned far faster than normal; strikes from rejected deals. `reason` says which one. |

Only admins can call these. Viewing a list does not need an audit entry, but exporting one should be audited if export is added later.

## 3. Later (nice to have)

- A weekly email to the owner with these numbers.
- Automatic "we miss you" emails or notifications to people in `INACTIVE_30`, at most one a month each.
- Shops dormant for 30 days set `active = false` with `inactive_reason = DORMANT` (already described in BACKEND-HANDOFF.md §0).
