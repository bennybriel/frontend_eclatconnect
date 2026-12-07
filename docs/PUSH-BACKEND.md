# Phone notifications (Web Push): backend work

The app can now be installed from the browser: "Install app" on Android and desktop, and "Add to Home Screen" on iPhone. It opens full screen with its own icon.

## What works today, with no backend change

- While the app is open, or running in the background, a new chat message shows as a phone notification, just like WhatsApp. The app notices the unread count going up and passes the alert to its service worker.

## What needs the backend

Two kinds of alert need the server to send them through **Web Push**:

1. **Message alerts when the app is fully closed.**
2. **Offers and announcements**, the way OPay sends promotional alerts.

The frontend switches these on by itself as soon as the endpoints below answer.

### Endpoints

| Endpoint | Body | Notes |
|---|---|---|
| `GET /api/push/vapid-public-key` | none | Returns `{ "public_key": "<base64url VAPID public key>" }`. Public, no sign-in needed. |
| `POST /api/push/subscribe` | `{ subscription: { endpoint, keys: { p256dh, auth } }, platform: "app" \| "browser", user_agent }` | Signed in. Save it against the user. One user can have several devices. |
| `POST /api/push/unsubscribe` | `{ endpoint }` | Signed in. Delete that device. |
| `POST /api/push/resubscribe` | `{ old_endpoint, subscription }` | Not signed in. The browser calls it when it renews a subscription. Replace the row that has `old_endpoint`. |

### Sending

- Generate one VAPID key pair and keep the private key in the server's environment variables. Never put it in the frontend.
- Use a Web Push library to send, for example `nl.martijndwars:web-push` for Java.
- Payload is JSON:

```json
{ "title": "Tolu (Gadget Corner)", "body": "Is it still available?", "url": "/messages?chat=CONV_ID", "tag": "chat-CONV_ID", "kind": "message" }
```

- `kind` is one of `message`, `promo` or `update`.
- `tag` groups the alerts for one chat, so a chat shows one alert that keeps updating.
- `image` is optional. Use it for a photo on offer alerts.
- **When to send:**
  - a new chat message, when the receiver has no open WebSocket;
  - an admin broadcast, from the existing Broadcast tab: send one push per subscribed device;
  - request replies and vendor approval.
- **Cleanup:** when the push service answers **404 or 410**, delete that subscription.
- **Opt-out:** respect a "promotions off" setting per user. Message alerts stay on.

### iPhone

Web Push works on iPhone (iOS 16.4 and later) only after the person adds the app to their home screen. The app already shows those steps.
