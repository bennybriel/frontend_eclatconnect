# ECLAT CONNECT: Backend work, part 2 (artisans, roles and referrals)

Prepared by the frontend, 10 December 2026. This follows the backend note of the same date and holds only new items.

Three things: artisans are saved as businesses, role changes need a fixed format, and normal users cannot see who joined with their invite link. All paths are under `/api`. The app side of each item is done and live, or ready to go live.

Thank you for your time on these.

## Part 1. The to-do list

| No. | Item | Priority | Detail |
|---|---|---|---|
| 1 | Fix every artisan saved as a business | Urgent | 2.1 |
| 2 | Refuse unknown provider types instead of saving BUSINESS | Urgent | 2.2 |
| 3 | Accept `type` on `PUT /providers/{id}` | Urgent | 2.3 |
| 4 | Role changes: confirm the body, update both role stores, switch the provider type | Urgent | 3.1 |
| 5 | Normal users: show who joined with their invite link | High | 4.1 |
| 6 | Confirm how a normal user's invite code is counted | High | 4.2 |
| 7 | Artisan categories and listings | Normal | 5 |

## Part 2. Artisans are saved as businesses

### 2.1 Every artisan page on the live site is a BUSINESS

**What people see.** An artisan signs up, or an admin changes someone to Artisan, and they get the business dashboard: "Add product", "My shop". Customers find them under Businesses, not Artisans.

**Cause (mostly the app, now fixed).** The server's word for an artisan's page is `ARTISAN` ("Provider type filter: BUSINESS or ARTISAN" in the API description). The app sent `PROFESSIONAL`, which the server does not know, so every artisan page was saved as `BUSINESS`. On 10 December all 14 pages on `/public/providers` were `BUSINESS`.

**What the app does now.** It sends `ARTISAN` when creating a page, filters with `type=ARTISAN`, and opens the artisan dashboard for anyone whose role is ARTISAN, whatever their page's type. When an artisan saves their profile, the app sends `"type": "ARTISAN"` so their page corrects itself (see 2.3).

**Fix (one-off).** For every user whose role is `ARTISAN`, set their provider's `type` to `ARTISAN`. Then check `GET /public/providers?type=ARTISAN` returns them.

### 2.2 Refuse unknown provider types

`POST /providers` with an unknown `type` (for example `PROFESSIONAL`) was saved as `BUSINESS` with no error. Please return `400` with a message such as "type must be BUSINESS or ARTISAN". Optionally accept `PROFESSIONAL` as another word for `ARTISAN`.

Also: when the server creates a page at sign-up from `business_name`, use the sign-up `role` (`ARTISAN` gives `type: ARTISAN`).

### 2.3 Accept `type` on `PUT /providers/{id}`

The app now sends `"type": "ARTISAN"` or `"type": "BUSINESS"` when the page's type does not match the owner's role. Please accept it from the owner, only with these two values. If you prefer to keep type changes for admins only, tell me and the app will stop sending it.

## Part 3. Role changes

### 3.1 Role change format and side effects

This replaces the open questions in item 2.6 of the first note.

**What the app sends now.** The API description's own example: `PATCH /admin/users/{id}/roles` with `{ "roles": ["ARTISAN"] }`, role names in capitals. If that answers with an error, the app tries the role id. After every change it reads the person back from `GET /admin/users` and tells the admin whether the role really changed.

**Please check.**
1. `{ "roles": ["ARTISAN"] }` is the right body. If a body is not understood, return `400`, not `200`.
2. A change updates both the single `role` field and the `roles` list, so `GET /me`, `GET /admin/users` and the sign-in agree.
3. Moving someone between `VENDOR` and `ARTISAN` also switches their provider's `type` (`BUSINESS` and `ARTISAN`). Moving a customer to `VENDOR` or `ARTISAN` reuses their page if they have one, never a second copy.
4. Admin access starts without a 403 after the change (end their old sessions, or read the role from the database on each request).

**Test.** Change a test customer to Artisan, sign in as them: the artisan dashboard opens and their page appears under Artisans once approved.

## Part 4. Referrals and invites

The ambassador side is in the API description and the app uses it: `GET /ambassador/me`, `GET /ambassador/referrals?kind=USER|VENDOR`, the leaderboard and the admin screens. An ambassador sees every user and vendor who joined with their code, with a stage for each.

Normal users are the gap. The Rewards page shows their invite link (`invite_code` from `GET /points/me`), but they cannot see who joined with it.

### 4.1 Show a user who joined with their link

Please add `GET /points/invites` (or `GET /me/invites`), returning the people who signed up with the user's code:

| Field | Notes |
|---|---|
| `id` | |
| `name` | First name and initial only, for example "Kemi O." Never email or phone. |
| `joined_at` | |
| `stage` | `JOINED`, `EMAIL_CONFIRMED`, `ACTIVE` (used the app), or `QUALIFIED` (counts for points) |
| `points` | Points this invite earned the user so far, if any |

The app will show it under "Invite friends" on the Rewards page: "3 friends joined, 2 earned you points".

### 4.2 How a normal user's invite code is counted

`POST /auth/register` takes `referral_code`, described as an "ambassador referral code". The app sends whatever code came with the link, for ambassadors and normal users alike (`/join?ref=CODE`). Please confirm:
1. A normal user's `invite_code` is accepted in `referral_code`, and links the new account to them.
2. The code is fixed at sign-up and never changes, so each person counts for one inviter only.
3. When the inviter earns points: at sign-up, at email confirmation, or after the new person's first real activity (the framework says to reward real conversions, not sign-ups).
4. A user cannot use their own code, and one device or phone number cannot be counted many times.

**Test.** Open `/join?ref=<a test user's invite_code>` on another phone, sign up, confirm the email. The inviter sees the new person in the list from 4.1, and gets points when the agreed stage is reached.

## Part 5. Artisan categories and listings

- `GET /categories?type=ARTISAN` should return skills (repairs, tailoring, hair, wiring, tutoring and similar), not product categories. Please check the list has them.
- Artisans add listings with `kind: SERVICE` (a skill) or `kind: PROJECT` (past work), never `PRODUCT`. Optionally refuse `PRODUCT` from an artisan's page.
