# Backend handoff: start here

Everything the frontend is waiting for from the backend, most urgent first. Each screen switches on by itself
when its endpoint answers (a 404 or 405 shows a calm "coming soon" state), so pieces can ship in any order.
All paths are under `/api`. No existing endpoint, schema or sign-in flow needs to change: only additions.

Shareable version (with a status table to fill in): https://claude.ai/artifact/1KXBNKZJLwANTNNodiwtBG

| Priority | Area | Detail |
| --- | --- | --- |
| Urgent | Approving a shop switches it on; onboarding fields; resend email; shop created at sign-up; referral code; CAC number | BACKEND-HANDOFF.md §0–§1, AMBASSADOR-BACKEND.md §1–§2 |
| High | Messages (hide phones from signed-out visitors, alerts into the app, chat reports), voice notes, calls, WebSocket, Web Push | CHAT-BACKEND.md, CALLS-BACKEND.md, PUSH-BACKEND.md |
| High | Active users: `last_active_at`, `POST /activity/ping`, admin summary, daily chart, red flags | ACTIVITY-BACKEND.md |
| Normal | Connect Points, deal proof and anti-scam rules (must be live before deals earn points), sponsored rewards | POINTS-BACKEND.md |
| Normal | Ambassador programme | AMBASSADOR-BACKEND.md §3–§4 |

## Follow-ups from the 8 December check

The live server answered every endpoint above. Still to do:

1. `GET /admin/activity/summary` returns a 500 error; the daily chart and red flags work. Please check the server log.
2. `cac_document_url` on providers (AMBASSADOR-BACKEND.md §2): save it from `PUT /providers/{id}`, return it to the owner and admins only.
3. The SUSPICIOUS red flag uses "same IP address". On campus and hostel Wi-Fi many honest students share one IP, so please weigh device, phone and payout details first and treat a shared IP alone as a weak signal.

4. Automatic profile check (PROFILE-CHECK-BACKEND.md): stop adding the filler description at sign-up; run the check when a profile is submitted; send incomplete ones back to MORE_INFO with an email and notification listing what to fix.

## Tracking

Admin console → **Backend checklist** tests every item against the live server (read-only requests) and shows
"X of Y backend items ready":

- **Ready**: answered 2xx (or 401/403/400/422, which means the endpoint exists).
- **Not yet**: 404, 405 or 501.
- **Error**: 5xx.
- **Test by hand**: items that create data or need two accounts; try the "How to test" steps on staging, then tap
  **It works**.

The list lives in `src/pages/admin/backendChecklist.ts`. Keep it in step with this file when items are added.

## Start here on 9 December

`BACKEND-NEXT-9DEC.md`: the email confirmation link fix (urgent), the more-info message, the summary 500, and the shapes of the endpoints the app newly uses.
