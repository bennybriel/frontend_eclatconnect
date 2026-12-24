# ECLAT CONNECT email templates

Nine transactional emails for sign-up, the provider profile deadline, review and account recovery, and two
greetings for Christmas and New Year.
They follow the "Vendor onboarding spec" tab of the product report.

Open `preview.html` in a browser to see every email filled with sample values.

## Files

| File | Event key | Sent when |
| --- | --- | --- |
| `verify-email.html` | `AUTH_VERIFY_EMAIL` | Someone signs up, or asks to resend the confirmation email |
| `welcome-provider.html` | `PROVIDER_WELCOME` | A vendor or artisan finishes sign-up (lists missing items and the deadline) |
| `profile-reminder.html` | `PROVIDER_PROFILE_REMINDER` | Days 3, 7 and 10 while the profile is still incomplete |
| `profile-final-warning.html` | `PROVIDER_PROFILE_FINAL_WARNING` | Day 13, one day before suspension |
| `account-suspended.html` | `PROVIDER_SUSPENDED_INCOMPLETE` | Day 14 with the profile still incomplete |
| `profile-submitted.html` | `PROVIDER_PROFILE_SUBMITTED` | The last missing item is saved and the profile moves to review |
| `provider-approved.html` | `PROVIDER_APPROVED` | An admin approves the profile |
| `account-reactivated.html` | `PROVIDER_REACTIVATED` | Support reactivates a suspended account after payment |
| `password-reset.html` | `AUTH_PASSWORD_RESET` | `POST /auth/recover` (6-digit code, same as the current flow) |
| `season-christmas.html` | `SEASON_CHRISTMAS` | Once to every active account at Christmas |
| `season-new-year.html` | `SEASON_NEW_YEAR` | Once to every active account, automatically at 00:00 on 1 January 2027 (Nigerian time) |

## Placeholders

Written as `{{name}}`. Swap them for your template engine's syntax (for Thymeleaf, `[[${name}]]` or `th:text`).

| Placeholder | Example |
| --- | --- |
| `first_name` | Tunde |
| `business_name` | Tunde Electricals |
| `role_label` | Vendor / Artisan |
| `dashboard_label` | vendor dashboard / artisan dashboard |
| `listing_noun` | product / service |
| `verify_url` | `https://eclatconnect.com/?activate=TOKEN` (the link the frontend already handles) |
| `code` | 482913 |
| `expires_in_hours`, `expires_in_minutes` | 24, 30 |
| `dashboard_url`, `support_url`, `support_email` | links and support address |
| `days_left`, `deadline_date` | 7, 14 December 2026 |
| `missing_items_list` | HTML `<li>` items, one per missing field |
| `year` | 2026 |

`missing_items_list` is inserted as HTML, so escape each item's text before wrapping it in `<li>`.

## Notes

- Built for real mail clients: table layout, inline styles, 600px wide, readable on phones.
- The logo loads from `https://eclatconnect.com/logo.png`. Change it if the logo lives elsewhere.
- `build.py` regenerates all files from one shared layout (`python build.py`). Edit the wording there rather than in the HTML files.
