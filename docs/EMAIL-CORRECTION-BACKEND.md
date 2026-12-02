# ECLAT CONNECT: fix a mistyped sign-up email, backend work

## Why
A vendor or artisan who types their email wrong at sign-up never gets the confirmation email, so they can never confirm the account. When they try again, their phone number is already taken by the dead account. They are stuck, and the dead account stays in the database.

## What the person sees (already built on the frontend)
- **"Typed the wrong email? Fix your email"** on the *Check your email* screen after sign-up, and on the sign-in page.
- When sign-in is refused because the account is not confirmed, a notice: *"Never got the confirmation email? ... Fix your email"*.
- The form asks for three things: the **phone number** they signed up with, the **password** they chose at sign-up, and the **correct email**.
- **On success,** the *Check your email* screen shows the new address.
- **On failure,** a plain message for each case below.
- **Until this endpoint exists,** the form says it isn't available yet and gives the support email.

Two preventions are also built in:
- **Typo hints:** at sign-up the email field catches common slips, for example *"Did you mean tunde@gmail.com?"* for `@gmial.com`.
- **Phone required:** the phone number is now **required** for vendors and artisans. It was "Recommended" before.

## The endpoint

`POST /api/auth/correct-email` (public, no sign-in)

```json
{ "phone": "08031234567", "password": "the sign-up password", "new_email": "tunde@gmail.com" }
```

The frontend sends `phone` as digits only, either `0XXXXXXXXXX` or `234XXXXXXXXXX`. **Normalise both to one form before looking it up**, the same way phones are stored at sign-up.

### Rules, in this order
1. **Rate limit.** At most 5 attempts per phone number and 20 per IP address per hour. Beyond that, return **429** with code `TOO_MANY_ATTEMPTS`.
2. **Find the user by phone.** If there's none, return **404** with code `PHONE_NOT_FOUND`. The frontend then offers "Create a new account".
3. **Check the password** with the same hash check as sign-in. If it's wrong, return **401** with code `WRONG_PASSWORD`. Count it toward the rate limit.
4. **The account must never have been confirmed** (`enabled` / `active` false, or whatever sign-in checks). If it's already confirmed, return **409** with code `ALREADY_ACTIVE`. A confirmed account's email is never changed here.
5. **Validate `new_email`.** Trim it, lowercase it and check the format. If another account already uses it, return **409** with code `EMAIL_TAKEN`.
6. **Update the email,** then:
   - **cancel the old activation token,** so a link sent to the wrong address stops working;
   - **create a new activation token** and send the normal confirmation email (`AUTH_VERIFY_EMAIL` / `verify-email.html`) to the new address.
7. **Return 200:**

```json
{ "message": "Email updated. We sent a new confirmation link.", "email": "tunde@gmail.com", "role": "VENDOR" }
```

### Errors
Use the normal error shape, plus a `code` field. The frontend picks its message by `code`:

```json
{ "error": "No account with that phone number", "code": "PHONE_NOT_FOUND", "status": 404 }
```

| Status | `code` | Frontend message |
| --- | --- | --- |
| 404 | `PHONE_NOT_FOUND` | No account with that phone number, with a "Create a new account" button |
| 401 | `WRONG_PASSWORD` | That phone number and password don't match |
| 409 | `ALREADY_ACTIVE` | This account is already confirmed; sign in or reset your password |
| 409 | `EMAIL_TAKEN` | That email already belongs to another account |
| 429 | `TOO_MANY_ATTEMPTS` | Too many tries; wait an hour |

Please always send `code` with a 404. A 404 **without** a code is read as "this endpoint doesn't exist yet".

### Audit log
Record every success (user id, old email, new email, IP address) in the activity log, so an admin can trace any change.

## Optional: clear out abandoned sign-ups
Delete vendor and artisan accounts that are **never confirmed within 7 days**, with no provider activity. This frees their phone number and email for a fresh sign-up and keeps the database clean. It can run in the existing daily job.

## Test on staging
1. Sign up as a vendor with `yourname@gmial.com`. The *Check your email* screen warns "Did you mean @gmail.com?" and shows "Fix your email".
2. Fix it with the right phone and password. A new confirmation email arrives at the correct address, and the old link no longer works.
3. Wrong password: "don't match". A phone number that doesn't exist: "No account with that phone number".
4. An email another account already uses: "already belongs to another account".
5. A confirmed account: refused with `ALREADY_ACTIVE`.
6. Six wrong tries in a row: 429.
