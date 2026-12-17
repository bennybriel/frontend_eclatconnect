# ECLAT CONNECT: Test plan for the app tester

Prepared 17 December 2026. Site: https://frontend.eclatconnect.com

This plan covers the features released on 16 and 17 December. Each test gives the steps and what should happen. Mark each test Pass or Fail in the results table at the end, and fill in a bug report for each failure.

## 1. Before you start

### Accounts you need

Use **test accounts only**, never real vendors or customers. Create these before you start, or ask the owner for them.

| Name in this plan | What it is | Used in |
|---|---|---|
| **Admin** | An admin account | Tests A1 to A10 |
| **Vendor A** | A business vendor test account with an **approved** shop and at least one product | Tests V1 to V4, P1 to P4 |
| **Customer B** | A customer test account | Tests P1 to P4, C1 |
| **Vendor C** | A second vendor test account, left at "waiting for more information" | Test A4 |

Use two different browsers, or one normal window and one private window, so you can be signed in as two people at once.

### Safety rules (this is the live site)

- Never change, hide or message a real person's shop or account. Only use the test accounts above.
- **Emails (test A8):** a saved change goes to every real user straight away. Only make a small change, and put it back with **Back to the original** right after.
- Do not delete anything.
- If something looks wrong, stop and report it. Do not try to fix it in the admin.

### Phones and computers

Run every test on a **computer**, and the tests marked *Phone too* on a phone (Android Chrome or iPhone Safari) as well.

## 2. Vendor dashboard

### V1. Messages opens the real Messages page *(Phone too)*

1. Sign in as **Vendor A**. Open the vendor dashboard.
2. In the menu, find **Messages** under Customers. Tap it straight away, before the page finishes loading.

**Expected:** the Messages page opens. The menu never shows "Soon" next to Messages, and no "Messages are coming soon" screen appears.

### V2. Insights screen *(Phone too)*

1. As **Vendor A**, open the menu and tap **Insights** (under Customers).
2. Look at the six boxes: Shop page views, Views of your products, Chat taps, Call taps, Views all time, Reached out.
3. Tap **Last 7 days**, then **Last 30 days**, then **Last 90 days**.
4. Tap **Refresh**.

**Expected:** the page title is "Shop insights" ("Artisan insights" for an artisan). Numbers show (0 is fine for a new shop). Changing the period reloads the numbers. On a phone, the boxes show two per row and nothing runs off the screen. Under the boxes there are tips and two buttons, **View my public page** and **Add a product**.

### V3. Insights for a shop that is not approved

1. Sign in as **Vendor C** (not approved). Open **Insights**.

**Expected:** the tips heading says "Customers cannot see your shop right now". **View my public page** is greyed out.

### V4. Owners do not count their own views

1. As **Vendor A**, note the **Shop page views** number for the last 7 days.
2. Still as Vendor A, open your own shop from the Businesses page several times.
3. Go back to **Insights** and tap **Refresh**.

**Expected:** the number has **not** gone up.

## 3. Views and taps counting

These need **Customer B** in one window and **Vendor A** in another.

### P1. A shop view is counted once per visit

1. As **Vendor A**, open **Insights**, choose **Last 7 days**, and note **Shop page views**.
2. As **Customer B**, go to **Businesses** and open Vendor A's shop (the pop-up). Close it and open it again two more times.
3. As **Vendor A**, tap **Refresh** on Insights.

**Expected:** **Shop page views** went up by **1**, not 3. A new visit (close the browser, open it again) counts again.

### P2. A product view is counted (open item from the developer)

1. As **Vendor A**, note **Views of your products**.
2. As **Customer B**, go to **Products** and open one of Vendor A's products. Also open the product's own page (the link in the pop-up).
3. As **Vendor A**, tap **Refresh** on Insights.

**Expected:** **Views of your products** went up. **If it does not, report it**: the app asks the server for the product each time, and the developer needs to confirm that the server counts it.

### P3. Chat and Call taps are counted *(Phone too)*

1. As **Vendor A**, note **Chat taps** and **Call taps**.
2. As **Customer B**, tap **Chat now** on Vendor A's shop or one of its products. Go back, then tap the **phone (Call)** icon and end the call.
3. As **Vendor A**, tap **Refresh** on Insights.

**Expected:** **Chat taps** and **Call taps** each went up by 1. **Reached out** shows a percentage.

### P4. Pre-owned items and requests are not counted

1. As **Customer B**, open a pre-owned item and tap Chat now.

**Expected:** nothing changes on Vendor A's Insights. Pre-owned items belong to customers, not shops.

## 4. Admin

Sign in as **Admin** for every test in this section.

### A1. Shops in "Others" get a suggested category

1. Open **Applications to review**. Choose **All**.
2. Find the bar "N shops are in Others" and tap **Show them**.

**Expected:** only shops in Others are listed. Shops whose description points to a category show a hint such as "In Others, but what they sell points to Fashion & Beauty". Tapping **Show all shops** brings the full list back.

### A2. Tidy shop: category, type and name

1. Make a test shop for **Vendor C** with category Others (or use any test shop).
2. Tap **Tidy shop** on its card. Check the box shows the current category marked "(now)".
3. If a suggestion shows, tap **Use it**. Otherwise choose a category.
4. Switch between **A business vendor** and **An artisan**, and change the name.
5. Tap **Save changes**.

**Expected:** a message says what was updated. The card shows the new category, type and name straight away. The shop keeps its status (an approved shop stays approved and visible). Signed in as the owner, the dashboard shows the tools for the new type (products for a business, skills and services for an artisan).

### A3. Placeholder names are flagged

1. Find a shop named "General user" (or rename a test shop to "General user").

**Expected:** its card says the name is a placeholder, and in **Tidy shop** the name field says to ask the owner for the real name.

### A4. Ask for more information, and Ask again after 2 hours

1. Find **Vendor C**'s shop. Tap **Ask for more info** and send the message.
2. Look at the button again.
3. Come back after 2 hours.
4. Signed in as **Vendor C**, check the notifications and email.

**Expected:** after sending, the button shows "Ask again at" with a time 2 hours later, and is greyed out. A message says you can ask again in 2 hours. After 2 hours the button changes to **Ask again** by itself, and the bar at the top counts Vendor C under "asked before, no answer yet". **Vendor C receives the message both times** (this is an open item from the developer: report it if the second one does not arrive).

### A5. Hide a post (request)

1. As **Customer B**, post a test request, for example "TEST - please ignore".
2. As **Admin**, open **Hide a post or review**, then **Requests and pre-owned**. Find the test request and tap **Hide**, give a reason, confirm.
3. Signed out, open the **Requests** page.

**Expected:** the message "Request hidden from the marketplace" shows, and the request is gone from the public Requests page. No error about "already exists".

### A6. Hide a person from the public

1. Open **People and accounts**. Open **Customer B** or **Vendor C** (test accounts only).
2. Under **What the public sees**, tap **Hide from the public**, then **Yes, hide them from the public**.
3. Signed out, look for their shop, products and pre-owned items.
4. Back in admin, check the person's row in the People list.
5. Open them again and tap **Show them to the public again**.

**Expected:** a message says they are hidden, and that anything they post later stays hidden too. Their shop, listings and pre-owned items disappear from the public pages. Their row shows a **Hidden** tag. They can still sign in. After **Show them to the public again**, everything comes back (requests that were taken down stay down).

### A7. A person hidden stays hidden when they post again

1. Hide **Vendor C** as in A6.
2. As **Vendor C**, add a new product.
3. Signed out, look for it.

**Expected:** the new product does not appear. Then show Vendor C again.

### A8. Edit an email, then put it back

1. Open **Emails**. Choose an email, for example the password reset one.
2. Tap **Edit this email**. Change one word in the subject.
3. Check the preview updates as you type.
4. Tap **Save changes**, then **Yes, save for everyone**.
5. Tap **Send test** to your own email and check the inbox.
6. Tap **Edit this email** again, then **Back to the original**, then confirm.

**Expected:** saving asks you to confirm first. The test email arrives with your change. After **Back to the original**, the email is as before. Words in double curly brackets, such as the name, are filled in by the server in the real email.

### A9. Backend checklist

1. Open **For the developer**, then **Backend checklist**.

**Expected:** the group "Parts 8 and 9 (17 December)" shows. Note which items say **Not yet** and include them in your report.

### A10. Admin on a phone *(Phone too)*

1. On a phone, open the admin menu, **Applications to review**, and open **Tidy shop** on a test shop.

**Expected:** the dialog fits the screen, and every button can be tapped.

## 5. Customers and the public pages

### C1. Finished requests show as an achievement *(Phone too)*

1. As **Customer B**, post a test request. Then, under **My requests**, tap **Found it** on it.
2. Open the public **Requests** page.

**Expected:** the request is no longer in the open list. It appears under **Done through ECLAT CONNECT** with a "Found" tag, its category, area and date. It does not appear on the home page as wanted.

### C2. Sold pre-owned items show as Sold

1. As **Customer B**, post a test pre-owned item, then mark it as sold.
2. Open the public **Pre-owned** page.

**Expected:** the item shows a **Sold** badge, its photo is greyed, and it is listed after the items still for sale.

### C3. Deal confirmation in a chat (open item from the developer)

1. As **Customer B**, start a chat with **Vendor A** about a product, and agree a price in the chat.
2. Look for a bar or button in the chat to confirm the deal.

**Expected:** a deal bar appears in the chat, so both sides can confirm the deal and earn Connect Points. **If no deal bar appears, report it**: the app shows it as soon as the server sends the deal state for the chat, and the developer needs to check this.

## 6. Results

| Test | What | Computer | Phone | Notes |
|---|---|---|---|---|
| V1 | Messages opens Messages | | | |
| V2 | Insights screen | | | |
| V3 | Insights, shop not approved | | | |
| V4 | Own views not counted | | | |
| P1 | Shop view counted once | | | |
| P2 | Product view counted | | | |
| P3 | Chat and Call taps counted | | | |
| P4 | Pre-owned not counted | | | |
| A1 | Others suggestions | | | |
| A2 | Tidy shop | | | |
| A3 | Placeholder names | | | |
| A4 | Ask again after 2 hours | | | |
| A5 | Hide a request | | | |
| A6 | Hide a person | | | |
| A7 | Hidden person posts again | | | |
| A8 | Edit an email | | | |
| A9 | Backend checklist | | | |
| A10 | Admin on a phone | | | |
| C1 | Done through ECLAT CONNECT | | | |
| C2 | Sold pre-owned items | | | |
| C3 | Deal confirmation in a chat | | | |

Write **Pass**, **Fail**, or **Not tested** (with the reason) in each box.

## 7. Bug report (one for each failure)

- **Test:** the test number, for example P2
- **Account:** which test account you used
- **Device and browser:** for example Tecno Spark 10, Chrome
- **Steps:** exactly what you did
- **What happened:** what you saw, with a screenshot or screen recording
- **What should have happened:** from the Expected line of the test
- **Time:** the date and time, so the developer can find it in the logs

Send the results table and the bug reports to the owner. Items P2, A4 (second message) and C3 depend on the backend; the owner forwards those to the backend developer.
