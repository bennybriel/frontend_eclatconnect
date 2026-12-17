# The practice server

Runs the app on your computer with **made-up data**, so a change can be tried before it goes live.
Nothing here touches the live server's data.

## Start it

```
npm install          (once)
npm run practice
```

Open http://127.0.0.1:5199. To be signed in, open the browser console once and run:

```
localStorage.token = 'local-preview-demo'; location.reload();
```

By default you are an admin with a vendor shop (`MOCK=demo`, `MOCK_ADMIN=1`).

## Switches

Set them before `npm run practice`. In PowerShell: `$env:MOCK_STATUS='PENDING'; npm run practice`
(close the window, or `Remove-Item Env:MOCK_STATUS`, to clear one).

| Switch | What it does |
| --- | --- |
| `MOCK` | `demo`: the full sample marketplace (the default). `1`: a smaller set. Unset `MOCK` (set it to empty) to browse the live site read-only: the server refuses every change. |
| `MOCK_ADMIN=1` | Signed in as an admin (default) |
| `MOCK_ROLE` | `CUSTOMER` or `ARTISAN` instead of a vendor |
| `MOCK_PROFILE=1` | A vendor with a shop |
| `MOCK_STATUS` | The shop's status, e.g. `PENDING`, `MORE_INFO`, `APPROVED` |
| `MOCK_SPARSE=1`, `MOCK_WEAK=1` | A shop with missing details, to see the fix-your-profile checklist |
| `MOCK_DRAFT`, `MOCK_DRAFT=suspended`, `MOCK_DAYS` | A shop still in onboarding, suspended, or with N days left |
| `MOCK_INACTIVE=1`, `MOCK_EMPTY=1` | A hidden shop; an account with no data |
| `MOCK_REGISTER` | `customer`, `vendor` or `artisan`: what signing up returns |
| `MOCK_CHAT=1`, `MOCK_CALLS=1` | In-app messages and calls |
| `MOCK_PTS=1` | Connect Points and deals |
| `MOCK_AMB` | The ambassador programme |
| `MOCK_ADMIN_PHOTO=1` | Admins may edit other people's shops (the live server allows this since 17 Dec 2026) |
| `MOCK_QUOTE_CHAT=refuse` | Starting a chat from a quote fails, to see the message |
| `PORT` | Another port (default 5199) |

Browser cookies switch on extra admin cases: `document.cookie='adminshop=1; path=/'` (shops in Others,
vendors waiting on more information, a finished request) and `document.cookie='adminedit=1; path=/'`
(admin shop edits are allowed).

## Files

- `vite.config.mjs`: the server, the sample answers for each `/api` address, and the switches
- `demo-data.mjs`: the sample marketplace (shops, products, requests)
- `*_mock.mjs`: extra answers for chat, admin tools and the rest

When the live API gains an endpoint the app uses, add a sample answer here so the screen can be tried.
The live API description is in `docs/api/api-docs.json`.
