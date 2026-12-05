# ECLAT CONNECT: in-app messaging, backend work

The frontend for messaging (phase 1: inbox, chats, photos, read ticks, report, block, Message buttons) is built on the branch `feature/chat`. It **switches itself on**: until the backend answers `GET /conversations/unread-count`, no Message buttons or Messages links appear and the site works exactly as today. So the backend can ship piece by piece; the moment the first endpoints answer, the chat appears.

Plan and reasons: https://claude.ai/artifact/YAgoXPJarwfMgnKWuAsUuM

| # | Work | Size |
| --- | --- | --- |
| 1 | Tables and the 10 endpoints below (all behind sign-in) | 2 weeks |
| 2 | Notifications for unread messages (in-app now; WhatsApp/SMS/email later) | 3 to 5 days |
| 3 | Admin: reported chats in the console | 2 days |
| 4 | WebSocket for live updates (optional at first: the frontend polls) | 3 to 5 days |
| 5 | Phase 2 (later): offers, orders, reviews only from orders | 4 weeks |

---

## 0. Status (2 December 2026)

The backend now has "09b. In-App Messaging" with every endpoint in section 2, at the same addresses:
- the inbox (tabs, search, cursor), one chat, start or reopen, messages (`before` / `after`), send (plain `body`, up to 5 `files`, `client_id`), mark read;
- mute and archive, block and unblock, chat reports;
- the unread count.

Messages are sent as plain text; the backend handles encryption, so the frontend does not encrypt. The earlier "09. Secure Chat (E2EE)" endpoints under `/api/chat/...` are not used by the frontend.

The frontend reads the unread count as `count` or `unread_count`.

---

## 0b. Decision: every deal happens in the app (December 2026)

The owner's decision: buyers and sellers talk **only** inside ECLAT CONNECT. WhatsApp is never where a deal happens; its only job is to **bring people back into the app**.

What the frontend now does:
- There are no WhatsApp contact buttons. Every listing, provider, pre-owned item and quote has **Chat now** (in-app chat), with a small **Call** icon beside it.
- Chat and Call need an account. A visitor who taps either is sent to sign in, and the chat they asked for opens straight after.
- "Share on WhatsApp" stays, because it sends a link that brings people into the app.
- `/messages?chat=CONVERSATION_ID` opens that chat directly, even if the person has to sign in first.

Backend work this needs:
1. **WhatsApp and email alerts point into the app.** When someone gets a new message, quote or reply, the alert says, for example, *"Tolu sent you a message on ECLAT CONNECT: Is this still available?"*, with the link `https://eclatconnect.com/messages?chat=CONVERSATION_ID`. Never a seller's WhatsApp number or a `wa.me` link.
2. **Hide phone numbers from people who aren't signed in.** The public endpoints (`/api/public/listings`, `/api/public/providers`, `/api/public/requests` and the single-item ones) currently return `phone`, `whatsapp` and `customer_phone` to anyone. The buttons are hidden, but anyone can still read the numbers from the data. Please return them only when the request has a valid sign-in token, and leave them empty otherwise.
3. **Provider WhatsApp numbers** are now labelled "for chat alerts". They are used to send alerts, and are never shown to customers.
4. **Lead tracking.** `POST /api/whatsapp/track-click` is now only called with `action: CALL`. Chats are counted from conversations.

## 1. Tables

| Table | One row is | Key fields |
| --- | --- | --- |
| `conversations` | A chat between a customer and a provider (or two users about a pre-owned item) | `id`, `buyer_id`, `seller_user_id`, `provider_id` (nullable), `about_type` (LISTING, REQUEST, QUOTE, PROVIDER, ORDER), `about_id`, `created_at`, `last_message_at` |
| `conversation_members` | One person's view of a chat | `conversation_id`, `user_id`, `last_read_message_id`, `muted`, `archived` |
| `messages` | One message | `id`, `conversation_id`, `sender_id`, `kind` (TEXT, IMAGE, FILE, SYSTEM, OFFER), `body` (max 2000 chars), `client_id`, `created_at`, `deleted_at` |
| `message_files` | A photo on a message | `message_id`, `url`, `type`, `width`, `height` |
| `blocks` | Someone blocking someone | `blocker_id`, `blocked_id`, `created_at` |
| `chat_reports` | A reported chat | `id`, `conversation_id`, `message_id` (nullable), `reporter_id`, `reason`, `status` (OPEN, RESOLVED), `created_at` |

One conversation per (buyer, seller, about_type, about_id): starting a chat about the same thing again reopens it.

## 2. Endpoints the frontend calls

All need the signed-in user. A user may only see and change conversations they are a member of (403 otherwise). Dates are ISO 8601. Lists may be a plain array or `{ "items": [...], "next_cursor": "..." }`; the frontend accepts both.

| Call | Does | Returns |
| --- | --- | --- |
| `GET /conversations/unread-count` | Total unread messages, not counting muted or archived chats. **This is the switch: when it answers, the chat appears on the site** | `{ "count": 3 }` |
| `GET /conversations?tab=&q=&cursor=&limit=30` | The inbox, newest activity first. `tab`: `all` (not archived), `unread`, `buying` (I am the buyer), `selling` (I am the seller), `archived`. `q` searches the other person's name and the about title | Conversation list |
| `POST /conversations` | Start a chat, or return the existing one about the same thing. Body: `{ about_type, about_id, provider_id?, recipient_id? }` (see 2.2) | Conversation |
| `GET /conversations/{id}` | One conversation | Conversation |
| `PATCH /conversations/{id}` | Body `{ muted?, archived? }` for the signed-in member only | Conversation |
| `GET /conversations/{id}/messages?before=&after=&limit=40` | Messages **newest first**. `before` = an id for older pages (scrolling up); `next_cursor` = the id to pass as `before` next, or null at the start | Message list |
| `POST /conversations/{id}/messages` | Body `{ body?, files?: [{ url, type }], client_id }`. At least body or one file; up to 5 files; files are URLs from the existing `POST /media/upload`. Reject with 403 if either person blocked the other. Echo `client_id` back | Message |
| `POST /conversations/{id}/read` | Body `{ up_to_message_id }`: marks the other person's messages up to that one as read for this member | `{}` |
| `POST /users/{id}/block` and `DELETE /users/{id}/block` | Block and unblock | `{}` |
| `POST /chat-reports` | Body `{ conversation_id, message_id?, reason }` | `{ id, status }` |

### 2.1 Conversation (what the frontend reads)

```json
{
  "id": "c_123",
  "about": { "type": "LISTING", "id": "li1", "title": "iPhone 12 charger", "price": 6500, "image_url": "https://...", "status": "AVAILABLE" },
  "other": { "user_id": "u9", "name": "Gadget Corner", "image_url": null, "role": "VENDOR", "provider_id": "pv3", "verified": true, "online": false, "last_seen_at": null },
  "my_role": "BUYER",
  "last_message": { "body": "Okay, 6,000 is fine.", "kind": "TEXT", "sender_id": "u9", "created_at": "2026-12-01T10:00:00Z" },
  "unread_count": 1,
  "muted": false,
  "archived": false,
  "blocked": false,
  "blocked_by_other": false,
  "created_at": "2026-11-29T09:00:00Z",
  "last_message_at": "2026-12-01T10:00:00Z"
}
```

- `other` is the **other** person, from the signed-in user's side. When the other person is a provider, use the shop or work name and photo, and set `provider_id` and `verified`.
- `about.title`, `price`, `image_url` and `status` come from the listing, request or quote (read them when building the response, so a changed price shows).
- `online` and `last_seen_at` are optional; leave them out until the WebSocket exists.

### 2.2 Starting a chat (`POST /conversations`)

| From the site | Body sent | Buyer / seller |
| --- | --- | --- |
| Item pop-up on a product, service or past work | `{ about_type: "LISTING", about_id: <listing id>, provider_id }` | signed-in user / the provider's owner |
| Item pop-up on a business or artisan page | `{ about_type: "PROVIDER", about_id: <provider id>, provider_id }` | signed-in user / the provider's owner |
| Pre-owned item for sale (a request of type PREOWNED_SALE) | `{ about_type: "REQUEST", about_id: <request id>, recipient_id: <seller user id> }` | signed-in user / the seller |
| "Message" on a quote (Quotes received) | `{ about_type: "QUOTE", about_id: <response id>, provider_id }` | signed-in customer / the quoting provider |

Refuse (400) a chat with yourself, and (403) when either side has blocked the other.

### 2.3 Message

```json
{ "id": "m_88", "conversation_id": "c_123", "sender_id": "u1", "kind": "IMAGE", "body": "This one?", "files": [{ "url": "https://...", "type": "image/jpeg" }], "created_at": "2026-12-01T10:02:00Z", "status": "READ", "client_id": "c1x9k2" }
```

`status` is only needed on the signed-in user's own messages: `SENT` (saved), `DELIVERED` (the other person's app fetched it), `READ` (they opened the chat past it). If delivered is hard to track, send only SENT and READ.

## 3. Rules

- Members only: every read and write checks membership.
- Blocking: a blocked person cannot start a chat or send; existing chats stay readable, with `blocked` / `blocked_by_other` set so the frontend shows "You cannot reply".
- Message limits: 2000 characters, 5 photos, 10 MB per photo (the existing upload limit), about 30 messages a minute per user.
- Never delete messages because of their content. The frontend already shows a gentle notice when someone types a phone number, an account number or "pay me directly"; the backend may flag those chats for admin review, nothing more.
- Admins read a chat only when it is reported, and each view goes to the audit log.

## 4. Notifications

| When | What | Event key |
| --- | --- | --- |
| A new message arrives | In-app notification to the other member (skip if muted): "New message from {name} about {title}", `link_type: "MESSAGE"`, `link_id: <conversation id>` | `CHAT_NEW_MESSAGE` |
| Still unread after 5 minutes (later) | WhatsApp template or SMS with a link to `https://eclatconnect.com/messages` | `CHAT_UNREAD_REMINDER` |
| Still unread after 1 hour (later) | One email digest an hour at most | `CHAT_UNREAD_DIGEST` |

WhatsApp templates need Meta's approval before they can be sent; submit them early.

## 5. Admin console

- `GET /admin/chat-reports?status=OPEN` and `PATCH /admin/chat-reports/{id}` `{ status, resolution }`.
- `GET /admin/conversations/{id}/messages` for a reported chat only, writing an audit-log entry each time.

The frontend tab for this comes after the endpoints exist.

## 6. Live updates

Until a WebSocket exists the frontend polls: every 4 seconds in an open chat (latest page of messages), 12 seconds for the inbox, 30 seconds for the badge, and only while the tab is visible. That is fine for campus size. When ready, a STOMP endpoint `/ws` with `/user/queue/messages` (new messages and read ticks) lets the frontend stop polling; only the refresh calls change.

## 7. Before launch (owner)

- Update the Terms of service and the Privacy policy: chats are stored, who can read them (the two people, and admins only for reported chats), and for how long (proposed: 2 years after the last message).
- Decide whether the Message button becomes the main button and WhatsApp the second.

## 8. Test on staging

- [ ] `GET /conversations/unread-count` answers: the Messages icon appears in the header and the Message button in item pop-ups
- [ ] Message from an item pop-up opens a chat with the item card at the top; a second tap reopens the same chat
- [ ] Text and up to 5 photos send; the other person sees them within a few seconds
- [ ] Read ticks turn lime when the other person opens the chat
- [ ] Unread counts in the inbox and the header badge go down when a chat is opened
- [ ] Tabs: Unread, Buying, Selling, Archived each show the right chats; search finds by name and item
- [ ] Mute stops notifications; Archive moves the chat to Archived
- [ ] Block: the blocked person cannot send; Unblock restores it
- [ ] Report creates a chat report the admin can see
- [ ] Someone outside the chat gets 403 on every call
