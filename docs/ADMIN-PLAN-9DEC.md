# ECLAT CONNECT admin console: implementation draft (9 December)

What the admin console does today, what is missing, and what to build next, in priority order.
Each item says who does it:

- **App**: the website (frontend); we do it.
- **Server**: the backend; the senior developer does it.
- **Team**: a decision or a task for the ECLAT CONNECT team.

---

## 1. What the console has today

| Screen | What it does |
|---|---|
| Overview | Counts of shops, users and requests; applications waiting; recent activity. |
| Provider approvals (Businesses, Skilled professionals) | Waiting, onboarding, approved, inactive and rejected shops; full details of each; approve, ask for more information, reject, reactivate; the Verified badge; CAC/SMEDAN check; the profile check with "Approve anyway". |
| Users | Everyone with an account; role; email activation (activate by hand); change role. **New today:** click a person to see their full record and every shop they own, with a button to that shop's full details. |
| Roles and permissions | What each role may do. |
| Reports, Reported chats, Hide content | Flagged listings, shops and chats; take content off the marketplace (saved in the audit log). |
| Audit log | Sign-ins, changes and admin actions. |
| Categories and locations | The categories and areas people choose from. |
| Notification messages, Emails, Broadcasts, WhatsApp | The wording of messages; email previews; announcements; WhatsApp tools. |
| Ambassadors, Connect Points | Ambassador applications and payouts; points rules, rewards and redemptions. |
| Active users | Who uses the app and who comes back. |
| Backend checklist | Which backend items are finished, tested live. |

---

## 2. Fix first (things that are wrong now)

| # | Problem | Who | What to do |
|---|---|---|---|
| 2.1 | After approving someone, you could not click them elsewhere to see everything about them. | App | **Done today:** Users rows open a full record. From a person, a report or the overview, "Full details" opens straight away. |
| 2.2 | Copies of the same shop (6 of one account, 3 of Ruby Beauty Studio). | Server | Delete the copies listed in `BACKEND-NEXT-9DEC.md` §1b, and refuse a second shop of the same type per account. |
| 2.3 | Customers can see shops that are still pending. | Server | `/public/providers` returns approved shops only. |
| 2.4 | The "more information" message never reaches the vendor. | Server | Save the reason and return it (`PROFILE-CHECK-BACKEND.md` §4). |
| 2.5 | Active users screen: "The server could not count active users". | Server | `/admin/activity/summary` returns 500 (`ACTIVITY-BACKEND.md`). |
| 2.6 | The CAC/SMEDAN certificate photo never shows to admins. | Server | Save and return `cac_document_url`. |
| 2.7 | Test data mixed with real data (test accounts, the "Phone screen repair" request tagged Plumbing). | Team + Server | Team lists the test accounts; the server deletes them with their requests, listings and chats. The console can close requests today. |
| 2.8 | Repeated categories (three "Electronics") and areas (Adenike, Aroje, Under G and LAUTECH Campus each twice). | Team + Server | Merge each into one and move listings, shops and requests across. A merge action in Categories and locations needs a server endpoint. |

---

## 3. Build next (what a complete admin console needs)

### 3.1 People and shops

| Item | Who | Notes |
|---|---|---|
| A person's history: sign-ins, requests posted, chats started, reviews, reports against them | Server + App | The server needs one endpoint per person (for example `/admin/users/{id}/summary`); the app shows it in the new person record. |
| Shop history: who approved, rejected or edited it, and when | Server + App | From the audit log, filtered by shop. |
| Suspend or block a person (not only a shop) | Server + App | For scammers: a blocked person cannot sign in or post. |
| Private admin notes on a person or shop | Server + App | Notes the team can read later ("called on 9 Dec, promised CAC by Friday"). |
| Search across everything: person, shop, phone, email, listing | App | One search box that finds a person from a phone number. |
| Export to a spreadsheet (CSV) | App | Users, shops, requests, for reports to partners. |

### 3.2 Verification

| Item | Who | Notes |
|---|---|---|
| CAC or SMEDAN number needed for 100% and the Verified badge | App | **Done and live (9 Dec).** Existing profiles now show 90% until it is added. |
| Tell existing vendors about the new CAC/SMEDAN step | Team | Send a Broadcast today. A push or email to every vendor needs the server to send it. |
| Accept SMEDAN numbers in `cac_number` | Server | The app saves them as "SMEDAN 1234..."; check the server accepts letters, "/" and up to 30 characters. |
| A queue of numbers waiting to be checked | App | A filter "Number given, not checked" in Provider approvals. |

### 3.3 Calls (so they work like a normal phone app)

Today calls ring only while the other person has ECLAT CONNECT open. To ring like WhatsApp:

| Item | Who | Notes |
|---|---|---|
| Push notification for an incoming call | Server | Send a push (already used for messages) when a call starts, so the phone rings when the app is closed. |
| A TURN relay server | Server | Without it, many calls between two phones on mobile data cannot connect (`CALLS-BACKEND.md`). |
| Call log in admin: who called whom, answered or missed, how long | Server + App | Helps with disputes and shows whether calls work. |
| A real phone app (Play Store / App Store) | Team decision | Only an installed app can show a full-screen ringing call on a locked phone. On Android, "Add to Home screen" comes close; iPhone needs the App Store. |

The app side was improved today: calls now work in Safari and Firefox, not only Chrome.

### 3.4 Messages and safety

| Item | Who | Notes |
|---|---|---|
| Instant chat | Server | The WebSocket at `/api/ws` does not connect (proxy setting, `BACKEND-FOLLOWUP-8DEC.md` §7). Chat works, but a few seconds late. |
| Emails going to Spam | Server | Add SPF, DKIM and DMARC (`BACKEND-FOLLOWUP-8DEC.md` §8). |
| Keyword alerts for scams in chats ("send money first", account numbers) | Server + App | Flags a chat for the team to look at. |

### 3.5 Locations

| Item | Who | Notes |
|---|---|---|
| One clean list of Ogbomoso areas, one landmark each | Team + App | The team confirms the list; we prepare it. |
| "See on map" on every shop | App | Opens Google Maps at the shop's area and landmark; no server change. |
| Move wrongly placed shops to the right area | Team | From the shop's details. |
| Exact map pin per shop | Server + App | Needs latitude and longitude saved on each shop (a new field). Later. |

### 3.6 Reports for the team

| Item | Who | Notes |
|---|---|---|
| Weekly summary: new users, new shops, requests, quotes, deals, calls | Server + App | One screen and an optional weekly email. |
| Which categories and areas have demand but no shops | App | From requests with no quotes. Tells the team where to recruit vendors. |

---

## 4. Suggested order

1. **This week:** 2.2, 2.3, 2.4, 2.6 and 2.7 (server); the CAC broadcast (team); the clean area list and "See on map" (app, after the team confirms the areas).
2. **Next:** call push and the TURN server (3.3), instant chat and email (3.4), the person and shop history (3.1).
3. **Then:** suspend or block a person, admin notes, export, weekly summary.
4. **Later:** exact map pins and a store app.
