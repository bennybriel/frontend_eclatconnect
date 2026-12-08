# Backend: what to do next (from the 8 December frontend check)

All paths are under `/api`. Ordered by urgency.

## 1. Email confirmation link does not work (urgent)

> **Corrected later on 8 December:** the code in the email is a long token, not 6 digits, so the link and the code are most likely the same value. See `BACKEND-FOLLOWUP-8DEC.md` §1 for what to check.

**What people see.** A new vendor or artisan taps **Confirm email** in the email. The app opens, sends the token, and the server answers `400 Invalid or expired activation link / token.`. They can only get in by copying the 6-digit code from the same email and pasting it in the app.

**Why.** The email has two different values:
- the button link: `https://eclatconnect.com/?activate=<LINK_TOKEN>` (the email preview shows `SAMPLE_TOKEN_123456`);
- the 6-digit code in the text (the preview shows `482913`).

The app sends the link value to `POST /auth/activate`. Only the 6-digit code is accepted, so the link token is either not stored or stored against a different field.

**Fix (pick one):**
- **A (simplest):** put the same value in both places: link `https://eclatconnect.com/?activate=<6-digit code>`.
- **B:** keep both, but make `POST /auth/activate` and `GET /auth/activate?token=` accept either value for the same user.

**Also:**
- Log the reason a token is refused (not found, expired, already used), so failures can be traced.
- If the account is **already active**, return `200` with `"Your email is already confirmed."` instead of an error. People tap the button twice.

**What the frontend now does (live after this push).** For each link, it tries:
1. `POST /auth/activate?token=X` with body `{ "token": X }`;
2. then `GET /auth/activate?token=X`.

If both fail, the person lands on **Activate with a code** with the message "Type the 6-digit code from the same email instead", not a dead end. It also accepts `/activate?token=` and `/verify-email?token=` links. Once A or B is done, the link works with no frontend change.

**Test:** sign up a test artisan, tap the button in the email, and you should land on the dashboard with "Your email is confirmed.".

## 1b. Duplicate provider profiles after a role change (urgent)

**What happened.** An admin changed an account's role (ADMIN to VENDOR) and approved it. The admin console shows the account as activated and approved, but the vendor dashboard said "Your profile is being reviewed".

**Why.** On 8 December, `GET /admin/providers` showed that account owns **three** BUSINESS profiles: one `APPROVED` and two `PENDING`, all with the owner's name. "Abolarinwa Grace" also owns two. `GET /me/providers` returned a PENDING one first, and the app showed the first.

**Fix:**
1. Do not create a new provider profile when a role is assigned, or when an existing vendor signs up or changes role again. Reuse the user's existing profile; create one only if they have none.
2. Enforce one provider profile per user, or one per type, with a unique constraint.
3. One-off clean-up: for each user with several profiles, keep the APPROVED one (else the newest) and delete or archive the empty duplicates.
4. Return `/me/providers` with the APPROVED profile first.

**Frontend (done).** The app now always shows the approved profile first: approved and visible, then approved, then more info, pending, draft, suspended and rejected, newest first within each.

**Update, later on 8 December: part of the cause was the frontend, now fixed.** The vendor dashboard created a shop automatically (`POST /providers`) whenever the user's shop list was empty, and that list is also empty for a moment before `/me/providers` answers, or when the call fails. So opening the dashboard early or on a slow connection made a new copy each time. By the evening that account owned **six** profiles (one APPROVED, five PENDING, all created on 8 December), and "Ruby Beauty Studio" owned three (one APPROVED, two PENDING). The dashboard now waits for `/me/providers` to answer and asks the server again just before creating anything, so the app no longer makes copies. The admin list now shows one row per shop with a "N copies on the server" note.

**Still needed from the backend, so it cannot happen again from any client:**
- `POST /providers` when the user already owns a profile of that type: do not create another. Return the existing one (200), or 409 with its id.
- Clean up today's copies: keep the APPROVED profile (else the newest) per owner, name and type, and delete or archive the other PENDING copies. They show to admins as "waiting" applications and inflate `pending_providers` on `/admin/overview`.

**The exact copies to remove** (read from `GET /admin/providers` on 8 December, 13:40; please delete them, not reject them, so no rejection email goes out):

| Shop | Keep | Remove (all PENDING, created 8 Dec) |
|---|---|---|
| Inioluwa Oladejo | `376195aa-f4b5-48c6-aa78-500e16797521` (APPROVED) | `059f3082-4187-4c0a-922d-2ee176e79e33`, `0c7f39a5-e6ca-4dc3-8cbd-31da29da4101`, `d9e362c1-d17d-45c8-9fef-a9d2f68b2bca`, `aff6c128-7939-4acd-8263-b793f7fa4fdd`, `ce9fb981-f012-4c1c-9541-e49b25c58034` |
| Ruby Beauty Studio | `cbca0609-dbce-4260-953c-29f1f12e9dbf` (APPROVED) | `fe2b911d-db78-4700-a708-51750cc583b4`, `271734e3-01c6-48d7-a1c0-93ddd9dcff27` |

Delete any listings, quotes or chats attached to the removed copies too, or move them to the kept profile (there should be none: they were created empty).

## 2. The admin's "more info" message never reaches the vendor

The details are in `PROFILE-CHECK-BACKEND.md` §4. In short:
- store `reason` as `status_reason` and return it on `/me/providers` and `/admin/providers`;
- support a `{reason}` placeholder in the `PROVIDER_MORE_INFO` notification;
- add a `PROVIDER_MORE_INFO` email.

The vendor dashboard already shows `status_reason` as "Message from our team".

## 3. `GET /admin/activity/summary` returns 500

The admin Active users tab shows "The server could not count active users". `/admin/activity/daily` works. See `ACTIVITY-BACKEND.md`.

## 4. Stop the filler description, and run the automatic profile check

See `PROFILE-CHECK-BACKEND.md` §1 to §3:
- no "Welcome to my campus catalog…" text at sign-up;
- incomplete applications go to `MORE_INFO` with `review_issues`, not to the admin queue.

## 5. Endpoints the app now uses (please confirm their shapes)

| Endpoint | Where in the app | What the app assumes |
|---|---|---|
| `GET` / `PATCH /push/preferences` | Account, "Offers and promotions" switch | A boolean field named `promotions_enabled` (it also accepts any boolean key containing "promo" or "market"). PATCH sends `{ "promotions_enabled": false }` and the reply has the same shape. The switch is hidden until GET answers. |
| `GET /public/listings/match-request?title=&q=&description=&category_id=` | Post a request: "Already on ECLAT CONNECT" box under the details | Returns an array (or `{content: []}`) of listings or shops with `id`, `name` or `title`, `type`, `image_url`, `price`, `provider_name`. At most 4 are shown. |
| `POST /me/change-password` (falls back to `/auth/change-password`) | Account, "Change password" | Body `{ current_password, new_password }`. A wrong current password returns `400` or `401`. Please keep the session valid after the change. |
| `POST /auth/activate?token=` and `GET /auth/activate?token=` | Confirmation links | See §1. |

## 6. Endpoints intentionally not used (no action needed)

| Endpoint | Why the app does not use it |
|---|---|
| `/listings/{id}/request-notification`, `/providers/{id}/request-notification` | Customers contact sellers through in-app chat, which already notifies the seller. A second alert would duplicate it. Tell us if you want them used for "Notify me" style enquiries. |
| `/requests/{id}/fulfill` | The app closes requests with `/requests/{id}/close`, which works. |
| `/me/favorites/ids`, `/me/provider-profile`, `/reviews/provider/{id}` | Covered by `/me/favorites`, `/me/providers` and the public reviews route. |
| `/admin/logs`, `/admin/activities`, `/admin/roles/assign`, `/admin/notifications/broadcast`, `/whatsapp/logs` | Legacy aliases. The admin console uses the newer routes for the same screens. |
| `/chat/*` (old), `/whatsapp/webhook`, `/push/resubscribe` | Old encrypted chat, server-only, or used by the service worker. |
