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

## 0. The live chat API (checked 1 December 2026): questions before the frontend switches over

The live Swagger ("09. Secure Chat (E2EE)") already has chat under `/api/chat/...`:
- the inbox, one chat and the unread count (`{ "unread_count": N }`);
- starting a chat (`provider_id`, optional `listing_id`, `title`);
- listing messages, sending a message (`encrypted_content`, `iv`, `message_type`, `attachment_url`) and marking a chat read.

The frontend still calls `/api/conversations/...` (section 2), so chat stays hidden on the live site. We will point the frontend at `/api/chat/...` as soon as these are answered:

1. **The encryption key (blocking).** Messages must be AES-256-GCM encrypted in the browser, but no endpoint gives the browser a key, and nothing says how the two people get the same key. Which of these is it?
   - **(a) Real end-to-end:** each user has a key pair, the server stores public keys, and both browsers derive the conversation key. Needs endpoints to publish and fetch public keys. Drawbacks:
     - a new phone or a cleared browser loses old messages unless keys are backed up;
     - admins cannot read a reported chat.
   - **(b) The server hands out the key** (for example `encryption_key` on the conversation). This is not end-to-end, because the server can read everything, so it adds work without adding privacy.
   - **(c) Our suggestion for launch: no browser encryption.** Plain `body` over HTTPS, encrypted at rest in the database. This is how most marketplaces work, and it keeps reports readable by admins. It also keeps the scam warnings and phone-number checks working, and keeps chats intact on any device.
2. **The field names in the responses.** Swagger shows untyped maps. Please send one real example of each:
   - `GET /api/chat/conversations`, `GET /api/chat/conversations/{id}`;
   - `GET .../messages`, `POST .../messages`.
   
   The frontend needs, per chat: the other person's name and photo, the item it is about, the last message and its time, and the unread count. Per message: id, sender, text or photo, time, and read state (see 2.1 and 2.3).
3. **Chats about requests, quotes and pre-owned items.** Starting a chat takes only `provider_id` and `listing_id`. The frontend also starts chats from a quote (`request_id`, `response_id`) and with pre-owned sellers, who are ordinary users, not providers (`seller_user_id`). Can the start endpoint take these?
4. **Paging.** `GET .../messages` has `limit` only. Please add `before` (older messages) and `after` (new ones since the last check), or say how to page.
5. **Photos.** Is one `attachment_url` per message right (with `message_type: IMAGE`)? The frontend allows up to 5 photos per message, and can send them as separate messages instead.
6. **Not on the backend yet** (the frontend hides or skips these until they exist):
   - mute and archive (`PATCH /api/chat/conversations/{id}`);
   - block and unblock (`POST` / `DELETE /api/users/{id}/block`);
   - the inbox tabs (unread, buying, selling, archived) and search.
7. **Reports.** The frontend will send chat reports to the existing `POST /api/reports`, with `target_type: "CONVERSATION"` (or `"MESSAGE"`) and `target_id`. Please confirm these target types are accepted.

---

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
