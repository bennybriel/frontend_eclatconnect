# Automatic profile check: backend work

Many applications reach the approval queue without what the team needs to approve them. The 8 December check of the live server found several:
- the shop is named after the owner ("Abolarinwa Grace" for a food shop);
- there is no logo or shop photo, no landmark and no category;
- the description is the filler the server adds at sign-up, "Welcome to my campus catalog on ECLAT CONNECT.".

The frontend now runs an automatic check (rules in `src/utils/profileQuality.ts`, listed below):
- **Admin, Provider approvals:**
  - each card shows "N to fix";
  - the details pop-up lists every problem;
  - **Ask them to fix** sends the vendor their own list;
  - **Ask all N to fix** does the same for every waiting application in one tap.
- **Vendor dashboard:** a "Before we can approve you" card lists the same problems, each with a Fix button that opens the field.

Today the admin still has to press the button. The backend work below makes it fully automatic. All paths are under `/api`.

## 1. Stop adding filler

- When a shop is created at sign-up, leave `description` empty. Do not add "Welcome to my campus catalog on ECLAT CONNECT.".
- For shops that already have exactly that text, set `description` to empty (one-off update).

The frontend already treats that sentence as "no description".

## 2. Run the check when a profile is submitted

Run it whenever a provider would move to `PENDING`: when a DRAFT becomes complete, and when a vendor in `MORE_INFO` saves their profile.

**Blocking problems.** Any one of these sends the profile back instead of to review:

| Key | Rule |
|---|---|
| `name` | Name empty, or shorter than 3 characters |
| `name_is_person` | Businesses only (not artisans): the shop name is the owner's own name. Compare lower-case, letters only, same words in any order, e.g. user "Grace Abolarinwa" and shop "Abolarinwa Grace" |
| `photo` | No `image_url` |
| `description` | Empty or filler: starts with "Welcome to my campus catalog", "lorem ipsum", "test", "asdf", "hello" |
| `description_short` | Says too little to judge the business: under 80 characters, or under 12 real words (words of 2+ letters; emoji and symbols do not count), or only repeats the shop name, or is a short all-capitals slogan such as "SHOP SMART. SHOP QUALITY" |
| `description_contacts` | Contains a phone number, `wa.me` or a web link (deals happen in the app) |
| `category` | No `category_id` and no `custom_category` |
| `location` | No `location_id` |
| `landmark` | Empty |
| `phone` | Not an 11-digit Nigerian number (or +234 form) |
| `email` | Email not confirmed |

**Tips (never block):**
- no prices in the description (no ₦, "price", "from" or a 3-digit number);
- no opening hours or availability (no "am/pm", "open", "daily", "available" and similar);
- no WhatsApp number;
- a category still waiting for review (`custom_category`);
- a CAC number with no certificate photo (`cac_document_url`).

Why a description matters: the team must know what a vendor really does before approving them, for credibility and trust. Two or three honest sentences are enough; the rule is not there to make sign-up hard.

## 3. What happens

**If any blocking problem is found:**
1. Set `status = MORE_INFO` (not PENDING), and do not add the profile to the admin queue.
2. Save the list as `review_issues` (JSON array of `{ key, level, title, how }`). Return it on `GET /me/providers` and `GET /admin/providers`.
3. Send one email and one in-app notification, event key `PROVIDER_PROFILE_NEEDS_FIX`, `link_type: PROVIDER`. The message lists each problem with what to do. Reuse the wording in `fixRequestMessage()` in the frontend file above, for example:

   ```
   Hello, thank you for applying to sell on ECLAT CONNECT as Abolarinwa Grace.
   Before our team can approve your shop, please fix these 3 things:
   1. Your shop is named after you, not your business. Change "Abolarinwa Grace" to your business or shop name.
   2. No logo or shop photo. Add your business logo or a photo of your shop front.
   3. No landmark. Add a place customers know, e.g. "Opposite LAUTECH second gate".
   Open your dashboard, tap Edit profile, make the changes and save.
   ```

4. At most one such message per profile per day, so a vendor saving several times is not spammed.

**If nothing blocks:** set `status = PENDING`, clear `review_issues`, notify the admins as today (`ADMIN_NEW_PROVIDER_APPLICATION`).

## 4. Status changes from the admin (fix today)

Checked on the live server on 8 December 2026: when an admin sets `MORE_INFO` with a `reason`, the vendor only gets the fixed notification "Additional information is required… Please sign in to review the requested changes.". There is **no email** for it (no `PROVIDER_MORE_INFO` email template), and the `reason` is not returned anywhere the vendor can read it. Please:

1. Store the reason on the provider as `status_reason` (text) whenever the status is set to `MORE_INFO` or `REJECTED`. Return it on `GET /me/providers` and `GET /admin/providers`. The vendor dashboard already shows it as "Message from our team".
2. Put the reason into the in-app notification: support a `{reason}` placeholder in notification templates and use it in `PROVIDER_MORE_INFO` and `PROVIDER_REJECTED`.
3. Add a `PROVIDER_MORE_INFO` email (same look as the other templates) that includes the reason with line breaks kept, and a button to `https://eclatconnect.com/workspace`.

The admin's **Ask them to fix** button puts the full list in `reason`, so once these three are done the vendor receives the list everywhere.

## 5. Test on staging

1. Sign up a test vendor with your own name as the shop name, no photo and no landmark. Fill everything else.
2. The profile must go to `MORE_INFO`, not the admin queue.
3. One email and one notification must list the 3 problems.
4. Fix them and save. The profile moves to `PENDING`, `review_issues` is empty, and admins are notified.
