# ECLAT CONNECT: in-app calls, voice notes and live updates, backend work

The frontend for all of this is built and tested against a practice backend. Each feature switches on as soon as its endpoints answer; until then the app explains it plainly and nothing breaks.

| # | Work | Why |
| --- | --- | --- |
| 1 | Voice notes: accept audio in `/api/media/upload` | Record and send short voice messages in chat |
| 2 | In-app voice calls: 8 endpoints and a TURN server | Call inside the app, no phone numbers |
| 3 | Live updates: one WebSocket at `/api/ws` | Instant messages, "typing…", and calls that ring at once |
| 4 | Alerts that bring people back into the app | New message, missed call, by in-app, WhatsApp and email |

---

## 1. Voice notes

The frontend records audio in the browser and uploads it with the existing `POST /api/media/upload` (multipart, field `file`). It then sends the usual message:

```json
POST /api/conversations/{id}/messages
{ "files": [{ "url": "/api/public/media/7f3…", "type": "audio/webm", "duration": 14 }], "client_id": "c1x9k2" }
```

Needed:
- `/api/media/upload` accepts **audio** as well as images: `audio/webm`, `audio/mp4` (iPhone, `.m4a`), `audio/ogg`, `audio/mpeg`. Maximum 5 MB (2 minutes at the bitrate the app records).
- `/api/public/media/{id}` serves it back with the right `Content-Type`, and supports `Range` requests so it can be played and seeked on iPhone.
- On a message, keep each file's `type` and `duration` exactly as sent, and set the message `kind` to `AUDIO` when its files are audio. The inbox shows "Voice note" for it.

## 2. In-app voice calls

### How it works
The voice goes **browser to browser** (WebRTC). The backend does three things:
1. **Rings** the other person and keeps the call's status.
2. **Relays the connection setup**: small JSON "signals" (`offer`, `answer`, `ice`) that the two browsers swap through the backend.
3. **Provides a TURN relay** with short-lived credentials. On Nigerian mobile networks (carrier NAT) most calls cannot connect directly and need a TURN relay.

Calls happen only **between the two members of a chat**. They are never allowed when either person blocked the other, and phone numbers are never involved.

### Endpoints (all need sign-in)

| Method | Path | Body | Returns |
| --- | --- | --- | --- |
| POST | `/api/calls` | `{ "conversation_id": "…" }` | the Call, status `RINGING`. 403 if not a member or blocked; 409 `{ "code": "BUSY" }` if the other person is already on a call |
| GET | `/api/calls/active` | | my `RINGING` or `ACCEPTED` call, or `null` (200) |
| GET | `/api/calls/{id}` | | the Call (members only) |
| POST | `/api/calls/{id}/answer` | | the Call, status `ACCEPTED`, with `answered_at` (callee only) |
| POST | `/api/calls/{id}/decline` | | status `DECLINED` (callee only) |
| POST | `/api/calls/{id}/end` | `{ "reason": "HANGUP" \| "CANCEL" \| "FAILED" }` | the final status (either member) |
| POST | `/api/calls/{id}/signals` | `{ "type": "offer" \| "answer" \| "ice", "data": {…} }` | 200 (members only, while `RINGING` or `ACCEPTED`) |
| GET | `/api/calls/{id}/signals?after=SEQ` | | signals with `seq > after`, oldest first |

### The Call object
```json
{
  "id": "c-uuid",
  "conversation_id": "conv-uuid",
  "status": "RINGING",
  "caller": { "user_id": "u1", "name": "Tolu Adeyemi", "image_url": null },
  "callee": { "user_id": "u2", "name": "Tunde Electricals", "image_url": "/api/public/media/…" },
  "about_title": "Ceiling fan repair",
  "created_at": "2026-12-04T10:00:00Z",
  "answered_at": null,
  "ice_servers": [
    { "urls": ["stun:turn.eclatconnect.com:3478"] },
    { "urls": ["turn:turn.eclatconnect.com:3478?transport=udp", "turns:turn.eclatconnect.com:5349?transport=tcp"], "username": "1733306400:u1", "credential": "base64-hmac" }
  ]
}
```

A signal:
```json
{ "seq": 7, "from_user_id": "u1", "type": "ice", "data": { "candidate": "candidate:…", "sdpMid": "0", "sdpMLineIndex": 0 } }
```
`seq` increases within a call. Store signals for the life of the call only, and delete them when it ends.

### Statuses and rules
- `RINGING` → `ACCEPTED` → `ENDED`. From `RINGING` a call can also become `DECLINED`, `CANCELLED` (the caller gave up), `MISSED` (no answer in **45 seconds**, set by the server) or `FAILED`.
- **One call at a time per person.** A new call to someone already `RINGING` or `ACCEPTED` gets 409 `BUSY`.
- **Clean-up job:** a call `ACCEPTED` with no signal or status change for 2 hours is ended. Every minute, `RINGING` calls older than 45 seconds become `MISSED`.
- **Record every call in the chat.** When a call finishes, add a message to the conversation with `kind: "CALL"`:
  ```json
  { "kind": "CALL", "sender_id": "<caller>", "body": "Voice call", "call": { "status": "COMPLETED", "duration_seconds": 125, "caller_id": "u1" } }
  ```
  `call.status` is `COMPLETED` (it was answered), `MISSED`, `DECLINED`, `CANCELLED` or `FAILED`. The chat shows "Voice call · 2:05", "Missed call", "Call declined" and so on.
- **Missed call alert:** when a call becomes `MISSED`, notify the callee (in-app now; WhatsApp and email per section 4) with a link to the chat.

### TURN server
Either self-host **coturn** on a small server (UDP 3478 and 49152–65535, TLS 5349) or use a managed TURN service. Credentials are created per call with the standard **TURN REST API** scheme:
- `username = "<expiry-unix-time>:<user_id>"`;
- `credential = base64(HMAC-SHA1(shared_secret, username))`;
- 1 hour expiry.

Keep the shared secret in the server's environment, never in the frontend. Until TURN exists, the app falls back to public STUN, which works on Wi-Fi but often not on mobile data.

## 3. Live updates: one WebSocket

`wss://<site>/api/ws?token=<JWT>` (the same sign-in token; reject when it's invalid). The server sends small JSON events; the app then fetches details with the normal REST calls. The frontend already connects. Until the socket exists, it polls instead (chat every 4 seconds, calls every 3 seconds).

Server to client:

| `type` | `data` | When |
| --- | --- | --- |
| `message.new` | `{ conversation_id, message_id }` | a message arrives in one of my chats |
| `message.read` | `{ conversation_id, up_to_message_id }` | the other person read my messages |
| `conversation.updated` | `{ conversation_id }` | muted, archived, blocked or the item changed |
| `typing` | `{ conversation_id, user_id }` | the other person is typing (forward it; don't store it) |
| `call.incoming` | `{ call_id, conversation_id }` | someone is calling me |
| `call.updated` | `{ call_id, status }` | answered, declined, ended, missed |
| `call.signal` | `{ call_id }` | a new signal for my call |

Client to server: `{ "type": "typing", "data": { "conversation_id": "…" } }`. Forward it to the other member only, at most one every 3 seconds.

Spring Boot: `spring-boot-starter-websocket` with a plain `TextWebSocketHandler` is enough (no STOMP needed). Keep a map of user id to sessions; a person can be connected on several devices.

## 4. Alerts that bring people back into the app

Every deal happens in ECLAT CONNECT; WhatsApp and email only **bring people back in**.

| Event | In-app notification | WhatsApp / email (if not online in the last 2 minutes) |
| --- | --- | --- |
| New message | `link_type: MESSAGE`, `link_id: conversation_id` | "Tolu sent you a message on ECLAT CONNECT: 'Is this still available?'" |
| Missed call | same | "You missed a call from Tolu on ECLAT CONNECT" |
| New quote | as today | as today |

- The link is always `https://eclatconnect.com/messages?chat=CONVERSATION_ID`. The app opens that chat directly, even if the person must sign in first. Never use a seller's WhatsApp number or a `wa.me` link.
- At most one WhatsApp or email per chat every 30 minutes. Respect **Mute** on a chat.

## Test on staging
1. Record a 10-second voice note on Android Chrome and on an iPhone, and play each one on the other phone.
2. Call from a phone on **mobile data** to one on Wi-Fi. It connects within about 3 seconds of answering, and both people hear each other.
3. Don't answer for 45 seconds: the caller sees "No answer", the callee gets "Missed call" (in-app and WhatsApp), and the chat shows "Missed call".
4. Call someone already on a call: "They are on another call."
5. Block someone, then call them: refused.
6. With the WebSocket on, a message appears on the other phone in under a second, and "typing…" shows while typing.
