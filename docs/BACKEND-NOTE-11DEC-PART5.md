# ECLAT CONNECT: note for the backend, part 5 (11 December 2026)

Part 4 was sent on 11 December. This part collects what has come up since. It is still open: more items may be added before it is sent.

## To-do list

| No. | Item | Importance | Section |
|---|---|---|---|
| 1 | Calls fail with "too many requests" when several people call at once | Urgent | 1 |
| 2 | Ringing lasts 1 minute: server's missed-call time to 60 seconds | High | 2 |

---

## 1. Calls fail with "too many requests" when several people call at once

**What testers saw.** Two separate calls at the same time, between people who don't know each other: one vendor calling a customer while another vendor calls a different customer. The second call doesn't go through, and the app shows the server's message "too many requests" (HTTP 429 from `POST /api/calls`).

**What the frontend found and fixed (live from the next release).**

1. **Every request reached the backend with the same address.** Caddy connects to the frontend container through Docker, so the frontend's nginx saw the Docker gateway as the sender of every request. It then set `X-Real-IP` to that gateway address. If the backend limits requests per address, every user in the city was sharing one limit.
   - The frontend's `nginx.conf` now restores each visitor's real address from Caddy's `X-Forwarded-For`, trusted only from private networks.
   - From the next release, `X-Real-IP` and `X-Forwarded-For` carry the visitor's own address.
2. **Calls now ask the server less often:**

   | During a call | Before | Now |
   |---|---|---|
   | Status check on a live call | every 1.5 s | every 6 s |
   | Ringing phone checks whether the caller is still there | every 1.5 s | every 3 s |
   | Connection setup | every 1.5 s | unchanged, every 1.5 s (needed to connect quickly) |
   | Idle check for incoming calls (`GET /calls/active`) | every 3 s | unchanged, every 3 s (while the app is open) |

3. **When the server answers 429, the app waits 5 seconds** before asking again. Starting a call tries again twice, quietly, before telling the person to wait.

**Please check on the server:**

1. **Which rate limit answers 429 on `/api/calls`, and what it counts by:** per address, per user, or overall?
   - Per address: once the nginx change is live it should stop affecting different users. People on the same campus Wi-Fi still share one public address, though, so the limit must allow for many people behind one address.
   - Overall: it needs raising, or calls need leaving out of it.
2. **Leave the call endpoints out of the general limit, or give them their own, higher one.** A single call in progress makes about one request a second per person while it connects, and about one every 3 seconds while ringing or live.
   - `/api/calls/active`
   - `/api/calls/{id}`
   - `/api/calls/{id}/signals`
   - `POST /api/calls`, `/answer`, `/decline` and `/end`
3. **Calls between different people must be independent.** Only the existing `BUSY` (409) rule should stop a call: the person called is already on another call.
4. **If the backend uses `X-Forwarded-For`, read the first address in it.** After the change it will look like "visitor, visitor".
5. **Longer term, send `call.*` events over the live connection** (`/api/ws`) for ringing, answered, ended and new signals. The app already listens for them. With them the app could stop most of this checking, and the server load would drop a lot.

**How to check it is fixed.** Two pairs of people, on different networks, call at the same time. Both calls should ring, connect and end normally, with no 429 in the server log.

---

## 2. Ringing lasts 1 minute: please set the server's missed-call time to 60 seconds

**The owner's decision (11 December):** an unanswered call rings for 1 minute, then cancels by itself.

**What the frontend does (from the next release):**
- **Caller's phone:** stops at 60 seconds, shows "No answer" and calls `POST /calls/{id}/end` with `reason: CANCEL`.
- **Receiving phone:** stops on its own about 3 seconds later, in case the caller's message doesn't reach it. It shows "Missed call".

**Please change on the server:**
1. **The clean-up job** turns `RINGING` calls into `MISSED` after 45 seconds (docs/CALLS-BACKEND.md). Please make it **60 seconds**. A server that marks a call missed sooner cuts the ringing short on both phones.
   - The job runs every minute, so it can act up to a minute late. That's fine: the phones stop at 60 seconds by themselves.
2. **Record a call ended this way as `MISSED`, not `CANCELLED`:** when the caller ends a call with `CANCEL` after it has rung for 55 seconds or more.
   - The receiver should see "Missed call" in the chat and get the missed-call alert.
   - A caller who gives up earlier is still `CANCELLED`.

**How to check it is fixed:** call and don't answer.
- Both phones stop after about 1 minute.
- The chat shows "Missed call".
- The receiver gets the missed-call alert.
