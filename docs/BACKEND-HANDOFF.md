# ECLAT CONNECT: backend work for the senior developer

Everything the frontend now needs from the backend, in one place, most urgent first.
Last updated: 1 December 2026.

Related documents:

- Vendor onboarding spec (full detail of section 1): https://claude.ai/artifact/53XDHohHMq586rn3p3wecD#3afe0ba3-d5ef
- Product audit (access rules and growth plan): https://claude.ai/artifact/53XDHohHMq586rn3p3wecD
- In-app messaging plan (section 6): https://claude.ai/artifact/YAgoXPJarwfMgnKWuAsUuM
- Email templates: `email-templates/` in this repository (open `preview.html`)

| # | Work | Why it matters | Size |
| --- | --- | --- | --- |
| 0 | **Approving a shop must switch it on (`active = true`)** | Every shop the admin approves stays hidden and its dashboard says "Paused" | Under a day |
| 1 | Vendor and artisan onboarding (Draft, 14-day deadline, suspension) | The new sign-up screens are built and call these endpoints | 3 to 5 days |
| 2 | Profiles saving and returning every field | Live profiles come back with category, WhatsApp, landmark, area and photo empty | Under a day to check |
| 3 | Email sending with the new templates | Confirmation, welcome, reminders, suspension | 1 to 2 days |
| 4 | Small decisions and settings | Support WhatsApp number (decisions on fee and email confirmation are made) | A conversation |
| 5 | Growth features | Provider role on an existing account, alerts, profile views | 3 to 5 weeks |
| 6 | In-app messaging | Keeps conversations and deals on the platform | 4 to 6 weeks |

---

## 0. Approving a shop must switch it on (urgent bug)

**What happens today.** The admin's Approve button sends `PATCH /admin/providers/{id}/status` with `{ "status": "APPROVED" }`. The backend changes `status` but leaves `active` as it was, and new shops are created with `active = false`. So an approved shop stays hidden: it is missing from the public lists and search, and its dashboard shows "Paused" (the dashboard has treated `APPROVED` + `active = false` as not live since the first commit). Confirmed on the live site with the vendor account "injulius", approved by the owner.

**Fix:**

1. When the status becomes `APPROVED` (in the status endpoint), also set `active = true`.
2. One-off: set `active = true` for every provider that is `APPROVED` today (`UPDATE providers SET active = true WHERE status = 'APPROVED';`).
3. Keep `active` for its real meaning below; do not create shops as inactive.

**What `active = false` should mean from now on (owner's rule): not used for a month.**

| Field on `providers` | Meaning |
| --- | --- |
| `active` | Shown to customers. True for every approved shop, except a dormant one |
| `inactive_reason` | Why `active` is false: `DORMANT` (not used for 30 days) or `ADMIN` (an admin hid it) |
| `last_active_at` | The owner's last sign-in or authenticated request (update at most once a day) |

- A daily job sets `active = false`, `inactive_reason = DORMANT` for approved shops whose `last_active_at` is more than 30 days ago. Optional: a reminder email and in-app notice on day 25 ("Sign in to keep your shop visible").
- When a dormant shop's owner signs in again, set `active = true` and clear `inactive_reason` automatically.
- `GET /me/providers` and `GET /admin/providers` return `active`, `inactive_reason` and `last_active_at`.

**Admin endpoint the console now calls:** `PATCH /admin/providers/{id}/active` with `{ "active": true }` (or false to hide a shop, which sets `inactive_reason = ADMIN`). Write it to the audit log. The console's new **Inactive** tab lists approved shops with `active = false`, and its **Make visible** button calls this.

**What the frontend shows now:** an approved shop with `active = false` says "Approved, not visible yet" (or, with `inactive_reason = DORMANT`, "Your shop is hidden for now" and why), never "Paused". "Paused" is only for `SUSPENDED`.

---

## 1. Vendor and artisan onboarding (urgent)

**What changes for users:** vendors and artisans give their shop or work name and category at sign-up, confirm their email from the link we send, then sign in to their dashboard. Their profile goes to the review queue only when every required item is filled. If it is still incomplete 14 days after sign-up, the account is suspended until support reactivates it. **Reactivation is free for now.**

**Frontend status:** built and in the pull request that includes this file. Until the backend fields below exist, the dashboard works out the missing items itself from the profile, so nothing breaks; but the deadline, suspension and reminders only work once the backend does them.

### 1.1 The nine items required for review

| Item | Field | Counts as filled when |
| --- | --- | --- |
| Shop or work name | `name` | Not empty (asked at sign-up) |
| Category or main skill | `category_id` or `custom_category` | One is set (asked at sign-up) |
| Description | `description` | 30 characters or more |
| Phone | `phone` | A valid Nigerian number |
| WhatsApp | `whatsapp` | A valid Nigerian number |
| Area | `location_id` | Set |
| Landmark | `landmark` | Not empty |
| Photo | `image_url` | Set |
| Email confirmed | `users.activated` | True |

Listings, services and portfolio items are not required; they unlock after approval as today.

### 1.2 New fields on `providers`

| Field | Type | Meaning |
| --- | --- | --- |
| `deadline_at` | timestamp | Sign-up time + 14 days (Africa/Lagos). Reset to now + 7 days on reactivation |
| `submitted_at` | timestamp, nullable | When the profile became complete and moved to PENDING |
| `suspended_reason` | text, nullable | `INCOMPLETE_PROFILE` for this rule |
| `last_reminder_day` | int, nullable | Last reminder sent (3, 7, 10 or 13), so the job never sends one twice |
| `reactivation_note` | text, nullable | The admin's note when reactivating (reactivation is free for now; if a fee is added later, the payment reference goes here) |

Statuses already exist: `DRAFT` (signed up, incomplete), `PENDING` (complete, waiting for review), `MORE_INFO`, `APPROVED`, `REJECTED`, `SUSPENDED`.

### 1.3 Endpoints the new frontend calls

| Endpoint | Change | What the frontend sends or expects |
| --- | --- | --- |
| `POST /auth/register` | For role VENDOR or ARTISAN, also accept `business_name` (required) and `category_id` or `custom_category` (one required). Create the user, then a provider (type BUSINESS for vendors, PROFESSIONAL for artisans) with `status = DRAFT` and `deadline_at`. Send the confirmation and welcome emails. **Keep today's activation step** (decided): return `activation_required: true` and no token, as now | Sends `{ name, email, phone, password, role, business_name, category_id, custom_category }`. On `activation_required: true` it shows the "check your email" screen; after the person opens the link (`/?activate=TOKEN`) they sign in and land in their dashboard. (If a token is ever returned instead, it goes straight to the dashboard; both work.) |
| `GET /me` | Include `activated` (boolean) | Shows the "Confirm your email" item and the Resend button when `false` |
| `GET /me/providers` | Add `missing_fields` (array of keys from 1.1 still missing, plus `email_confirmed`), `deadline_at`, `days_left`, `suspended_reason` | Accepted keys: `name`, `category_id`, `description`, `phone`, `whatsapp`, `location_id`, `landmark`, `image_url`, `email_confirmed` |
| `PUT /providers/{id}` | After saving: if status is DRAFT and nothing is missing, set PENDING and `submitted_at`, send the "submitted" email and notification. Once PENDING or later, reject edits that would empty a required field | Same body as today |
| `POST /auth/resend-verification` | **New.** Resends the confirmation email to the signed-in user. Rate limit about 3 per hour | No body. Shows `message` from the response, if any |
| `POST /auth/activate` | Unchanged, but after success run the same "is it complete?" check as `PUT /providers/{id}` | |
| `GET /admin/providers` | Return DRAFT profiles too (with `deadline_at`, `days_left`, `missing_fields`, `suspended_reason`). Keep them out of `pending_providers` in `/admin/overview` | Admins see an "Onboarding" tab with days left and what is missing |
| `POST /admin/providers/{id}/reactivate` | **New.** Body `{ payment_reference }` (the frontend sends the admin's note in this field; reactivation is free for now, so treat it as a note). Allowed only when SUSPENDED with INCOMPLETE_PROFILE. Sets DRAFT, `deadline_at = now + 7 days`, stores the note, writes the audit log, sends the reactivated email | Called from the Reactivate button |

A DRAFT or SUSPENDED profile must never appear in public search or public provider lists.

**Existing providers:** give them `deadline_at = release date + 14 days` and send the welcome email once on release day, so nobody is suspended without warning.

### 1.4 Daily job (09:00 Lagos time, safe to run twice)

1. Find providers in DRAFT.
2. Work out whole days since sign-up (or since reactivation).
3. On day 3, 7, 10 or 13, if `last_reminder_day` is lower: send that reminder (13 is the final notice), create the in-app notification, save `last_reminder_day`. Include the confirmation link again if the email is not confirmed.
4. If now is past `deadline_at`: set SUSPENDED with `INCOMPLETE_PROFILE`, send the suspended email and notification, write the audit log.
5. Log how many reminders and suspensions were sent.

### 1.5 In-app notifications (event keys the frontend now recognises)

| Event key | `link_type` | Message |
| --- | --- | --- |
| `PROVIDER_WELCOME` | PROVIDER | Welcome, {first_name}. Finish your profile by {deadline_date} so our team can review it. |
| `PROVIDER_PROFILE_REMINDER` | PROVIDER | {days_left} days left: add {missing items} so your profile can be reviewed. |
| `PROVIDER_PROFILE_FINAL_WARNING` | PROVIDER | Final notice: finish your profile today or your account will be suspended tomorrow. |
| `PROVIDER_SUSPENDED_INCOMPLETE` | PROVIDER | Your account is suspended because your profile was not completed in 14 days. Contact support to reactivate. |
| `AUTH_EMAIL_NOT_CONFIRMED` | ACCOUNT | Please confirm your email. Your profile cannot be reviewed until you do. |
| `PROVIDER_PROFILE_SUBMITTED` | PROVIDER | Your profile is complete and with our review team. |
| `PROVIDER_REACTIVATED` | PROVIDER | Your account is active again. Finish your profile by {deadline_date}. |

`link_type: PROVIDER` now opens the person's own dashboard.

### 1.6 Test on staging before release

- [ ] Sign up as a vendor with a shop name and category: lands in the vendor dashboard, signed in, status DRAFT
- [ ] Sign up as an artisan with a work name and skill: lands in the artisan dashboard, status DRAFT
- [ ] Sign up as a customer: unchanged
- [ ] Confirmation and welcome emails arrive with the right deadline and missing items
- [ ] `GET /me/providers` returns `missing_fields`, `deadline_at`, `days_left`
- [ ] Filling the last item moves the profile to PENDING and into the admin approval queue
- [ ] A DRAFT profile never shows in the approval queue count or public search
- [ ] With the clock moved forward: reminders on days 3, 7, 10, final notice on 13, each once
- [ ] Day 14 incomplete: SUSPENDED with `INCOMPLETE_PROFILE`, suspended email arrives, the person sees only the suspended screen
- [ ] Admin reactivation with a payment reference: DRAFT, new 7-day deadline, audit log, email
- [ ] Existing providers got a deadline of release + 14 days and one welcome email

---

## 2. Profiles saving and returning every field (check first)

Many live profiles from `GET /api/public/providers` come back with `category_id`, `category`, `landmark`, `whatsapp`, `image_url` and `location_area` all empty. Either the save is dropping them or people never entered them. Please check that `POST /providers` and `PUT /providers/{id}` store, and the public and `/me/providers` responses return, all of: `category_id`, `custom_category`, `category_name`, `location_id`, `location_area`, `landmark`, `whatsapp`, `image_url`. The new checklist depends on these.

---


## 3. Emails

Nine HTML templates are ready in `email-templates/` (tables and inline styles, tested at phone and computer width). Swap the `{{placeholders}}` for your template engine's syntax; the full list is in `email-templates/README.md`.

| Event key | File | Subject |
| --- | --- | --- |
| `AUTH_VERIFY_EMAIL` | `verify-email.html` | Confirm your email for ECLAT CONNECT |
| `PROVIDER_WELCOME` | `welcome-provider.html` | Welcome to ECLAT CONNECT, {{business_name}} is set up |
| `PROVIDER_PROFILE_REMINDER` | `profile-reminder.html` | {{days_left}} days left to finish your ECLAT CONNECT profile |
| `PROVIDER_PROFILE_FINAL_WARNING` | `profile-final-warning.html` | Final notice: your account will be suspended in {{days_left}} day(s) |
| `PROVIDER_SUSPENDED_INCOMPLETE` | `account-suspended.html` | Your ECLAT CONNECT account has been suspended |
| `PROVIDER_PROFILE_SUBMITTED` | `profile-submitted.html` | Thanks, {{business_name}} is now with our review team |
| `PROVIDER_APPROVED` | `provider-approved.html` | {{business_name}} is approved and live on ECLAT CONNECT |
| `PROVIDER_REACTIVATED` | `account-reactivated.html` | Your ECLAT CONNECT account is active again |
| `AUTH_PASSWORD_RESET` | `password-reset.html` | Your ECLAT CONNECT password reset code |

The confirmation link should point to `https://eclatconnect.com/?activate=TOKEN` (the frontend already handles it and calls `POST /auth/activate`).

**Replace the email that goes out today.** The live activation email (heading "Welcome, {name}! Please Activate Your Vendor Account", purple header box, green "Activate Vendor Account" button, "Next Steps" box) is still the old design. It is built inside the backend, not from these files, and it cannot be changed from the admin console (the "Notification messages" tab only edits short in-app texts). To switch it:

1. Use `email-templates/verify-email.html` as the body and the subject "Confirm your email for ECLAT CONNECT".
2. Fill `{{verify_url}}` with the same link as today (`https://eclatconnect.com/?activate=TOKEN`) and `{{code}}` with the same activation code. The code box wraps, so today's 24-character code fits on phones; a 6-digit code also works.
3. Fill `{{first_name}}` with the first name, `{{expires_in_hours}}` with the link's lifetime, `{{support_email}}` and `{{year}}`.
4. Do the same for every other email the backend sends today (welcome, approved, password reset) with the matching file in the table above.

The new text also fits the new flow: it no longer says "Once activated, you will be able to log in", because vendors and artisans go straight to their dashboard and confirm their email from there.

---

## 4. Decisions and settings needed

| Item | Needed for | Suggested |
| --- | --- | --- |
| Reactivation fee | Suspended screen, emails, Terms | **Decided: free for now.** Screens, emails and Terms already say so. If a fee is added later, the Terms promise notice first |
| Email confirmation | Sign-up flow | **Decided: before sign-in** (as today). The frontend's check-your-email screen and activation link already handle it |
| Grace period for existing providers | Release | 14 days from release |
| Support WhatsApp number | The suspended screen's WhatsApp button | Put it in `SUPPORT_WHATSAPP` in `src/utils/providerProgress.ts` (international form, e.g. 2348012345678). Until then only email support shows |
| Terms of service | Legal | **Done on the frontend:** new section 4 covers email confirmation, the 14-day rule, suspension and free reactivation |

---

## 5. Growth features (after onboarding)

From the product audit, phase C. Each needs backend work:

- Add a provider role to an existing customer account (today a customer cannot become a vendor without a new email).
- Review reminders after a contact or job.
- Saved searches and job alerts for providers in their skill and area.
- Profile views and enquiry counts for the provider dashboard (the dashboard shows "Soon" for Enquiries, Messages and Insights).
- Review moderation for admins.

---

## 6. In-app messaging (planned)

Full plan: https://claude.ai/artifact/YAgoXPJarwfMgnKWuAsUuM. Endpoints it needs:

| Endpoint | Purpose |
| --- | --- |
| `GET /conversations`, `POST /conversations` | List and start conversations |
| `GET`, `POST /conversations/{id}/messages` | Read and send messages (files through `/media/upload` first) |
| `POST /conversations/{id}/read` | Mark as read |
| `POST /conversations/{id}/offers`; `POST /offers/{id}/accept`, `/decline`, `/counter` | Offers inside a chat |
| `PATCH /orders/{id}/status` | Order progress |
| `POST /users/{id}/block`, `POST /chat-reports` | Safety |
| `GET`, `PUT /me/notification-settings` | Notification preferences |
| WebSocket `/ws` (STOMP) | Live messages |

Open decisions there: WhatsApp-first or chat-first, when phone numbers are visible, how long messages are kept, who builds it, fees, and the payment provider.

---

## Nothing needed from the backend for

- The one-page "Post what I need" form (pull request #15): same `POST /requests` call and fields as before.
- The redesigned account pages, pop-ups, admin console and legal pages (already merged).
