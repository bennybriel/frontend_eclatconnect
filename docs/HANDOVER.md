# Handover: where the frontend stands (17 December 2026)

Everything the owner has asked for is built and live on https://frontend.eclatconnect.com.
This page lists what is left and how to pick it up. Start with the main `README.md`.

## 1. State of the backend

The frontend uses 35 backend features. On 17 December, 33 were live on the server (checked with
the admin **Backend checklist** tab, which anyone can rerun). The API description downloaded that
day is `docs/api/api-docs.json`.

The open requests to the backend developer are in **`BACKEND-NOTE-PARTS-8-9.md`** (Word copy:
`ECLAT-CONNECT-Backend-Note-Parts-8-and-9.docx`), sections 1 to 10. Earlier parts (4 to 7) are done.

## 2. Waiting on the backend, then a frontend step

| What | Backend part | Frontend part once the backend is ready |
| --- | --- | --- |
| **Vendor insights**: views and taps per shop | Not built (`/me/insights` answers 404). Note Parts 8-9, section 4 | Build the Insights screen in the vendor dashboard. A "coming soon" placeholder is in `VendorWorkspacePage.tsx` (tab `insights`); add it to the menu. About half a day. |
| **Deal state on chats** (confirms a deal so it can earn Connect Points) | Chats do not return `deal` yet | Nothing: the deal bar switches on by itself when `deal` appears. Check it on the practice server with `MOCK_PTS=1`. |
| **Price on quote and offer messages** | Section 4 | Nothing: shown as soon as `price` is sent. |
| **Ask again** sends the message every time | Section 8 | Nothing: the button already returns every 2 hours. |
| **Keep finished requests** (`fulfilled_at`) | Section 9 | Nothing: they show under "Done through ECLAT CONNECT" on the Requests page, and sold pre-owned items show as Sold. |
| **New email layout** | Section 10, design in `docs/email-design/eclat-email-layout.html` | Nothing. |
| **Customer enquiries inbox** (tab `enquiries`) | Not requested yet | A placeholder exists; only worth building if the owner wants it. Requests and chats cover it today. |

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
