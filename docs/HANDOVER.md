# Handover: where the frontend stands (17 December 2026)

Everything the owner has asked for is built and live on https://frontend.eclatconnect.com.
This page lists what is left and how to pick it up. Start with the main `README.md`.

## 1. State of the backend

On the evening of 17 December, Mr. Gabriel (the senior backend developer) finished the Parts 8 and 9 note.
The API description of that version is `docs/api/api-docs.json` (219 operations). New that day:

| Endpoint | What the app does with it |
| --- | --- |
| `GET /me/providers/{id}/insights?days=7\|30\|90` | Vendor dashboard > **Insights** (`src/pages/vendor/VendorInsights.tsx`) |
| `POST /public/providers/{id}/tap { type: CHAT\|CALL }` | Sent by every Chat now and Call button (`src/utils/insights.ts`) |
| `GET /public/providers/{id}` counts a shop view | Asked once per visit when a shop is opened, also in the pop-up (`countView`) |
| `PATCH /admin/users/{id}/public { hidden }` | Admin > People > a person > **Hide from the public**; read back before trusting it |
| `GET / PUT / DELETE /admin/email-templates/{key}` | Admin > Emails > **Edit this email** and **Back to the original** |

The emails already use the new layout (`docs/email-design/eclat-email-layout.html`).
The admin **Backend checklist** tab tests every item against the live server; rerun it after each backend release.

## 2. Still open

| What | Where it stands |
| --- | --- |
| **Deal state on chats** (`deal` on each conversation) | Could not be checked from an admin account with no chats. The app switches it on by itself; try it on the practice server with `MOCK_PTS=1`. |
| **Listing views** | The app asks `GET /public/listings/{id}` once per visit when a product or service is opened. Confirm with the backend that this counts a listing view. |
| **"Ask again" sends every time** | Check by asking a test vendor twice, 2 hours apart. |
| **Customer enquiries inbox** (vendor tab `enquiries`) | Not requested. A placeholder exists; requests and chats cover it today. |

## 3. For the owner (no code)

- Send the Parts 8-9 note and the email layout file to the backend developer.
- The liquid soap shop is still named "General user": ask the owner for the real name, then change it
  with **Tidy shop** (Applications to review, the shop's card).
- F&A TREATS sells cakes but is registered as an artisan: switch to business vendor with Tidy shop if right.
- Sot Variety Store and Everythingbyoyinda have no description, so no category could be suggested.

## 4. Repository housekeeping (agree with the backend developer first)

- **Generated files are stored in git.** About 4,000 files under `node_modules/` and the `dist/` build
  are tracked. The deploy installs and builds everything itself, so they are not needed. A `.gitignore`
  now lists them, so no new ones are added. To stop tracking the old ones (one commit, nothing is
  deleted from anyone's computer):
  ```
  git rm -r --cached node_modules dist
  git commit -m "Stop tracking installed packages and build output"
  ```
- **Old branches.** Many `feature/...` branches are fully merged into `main` and can be deleted.

## 5. How changes were checked

Each change was tried on the practice server (`npm run practice`), built with `npm run build`, merged
into `main`, and checked on the live site after both GitHub Actions jobs passed. Live data was only
changed with the owner's agreement, through the admin screens (never directly on the server).
