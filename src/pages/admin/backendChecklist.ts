/* Everything the frontend waits for from the backend, so the owner can see what the senior
   developer has finished. The admin "Backend checklist" tab runs these:
   - `probe`: a safe GET. 2xx means it is built. 404/405/501 means not yet.
   - `field`: a GET whose answer must contain a field (e.g. `deal` on a chat).
   - no probe: a change that cannot be tested safely from here (it creates data or needs a
     second account). The admin ticks it by hand after trying the `how` steps.
   Each item names the document with the full details. Keep in step with docs/HANDOFF.md. */

export interface CheckItem {
  id: string;
  title: string;
  doc: string;
  probe?: string;
  /** The GET answer (or its first item) must have this field */
  field?: string;
  /** How to test by hand, when there is no probe */
  how?: string;
}

export interface CheckGroup {
  title: string;
  priority: 'Urgent' | 'High' | 'Normal' | 'Later';
  items: CheckItem[];
}

export const CHECKLIST: CheckGroup[] = [
  {
    title: 'Shops and sign-up',
    priority: 'Urgent',
    items: [
      { id: 'approve-active', title: 'Approving a shop also switches it on (active = true)', doc: 'BACKEND-HANDOFF.md §0', how: 'Approve a test shop, then open it signed out. It must show in the public list.' },
      { id: 'onboarding-fields', title: 'Shops return missing_fields, deadline_at and days_left', doc: 'BACKEND-HANDOFF.md §1', probe: '/admin/providers', field: 'deadline_at' },
      { id: 'resend-verification', title: 'Resend the confirmation email', doc: 'BACKEND-HANDOFF.md §1.3', how: 'Sign up a test vendor, open the dashboard, tap Resend. The email must arrive.' },
      { id: 'shop-at-signup', title: 'The shop is created at sign-up (no setup steps)', doc: 'AMBASSADOR-BACKEND.md §1', how: 'Sign up a new vendor. Their dashboard must open straight away.' },
      { id: 'referral-code', title: 'Sign-up keeps the referral code', doc: 'AMBASSADOR-BACKEND.md §1', how: 'Sign up with /join?ref=CODE. The ambassador must see the new person.' },
      { id: 'cac', title: 'CAC number saved and returned on shops', doc: 'AMBASSADOR-BACKEND.md §2', probe: '/admin/providers', field: 'cac_number' },
      { id: 'profile-check', title: 'Incomplete applications are sent back automatically with a list of fixes', doc: 'PROFILE-CHECK-BACKEND.md', probe: '/admin/providers', field: 'review_issues' },
      { id: 'more-info-reason', title: 'The admin message reaches the vendor (email, notification, dashboard)', doc: 'PROFILE-CHECK-BACKEND.md §4', probe: '/admin/providers', field: 'status_reason' },
      { id: 'no-filler', title: 'No filler description at sign-up', doc: 'PROFILE-CHECK-BACKEND.md §1', how: 'Sign up a test vendor. Their description must be empty, not "Welcome to my campus catalog…".' },
      { id: 'cac-doc', title: 'CAC certificate photo saved and shown to admins', doc: 'AMBASSADOR-BACKEND.md §2', probe: '/admin/providers', field: 'cac_document_url' },
    ],
  },
  {
    title: 'Messages, calls and alerts',
    priority: 'High',
    items: [
      { id: 'chat', title: 'In-app messages', doc: 'CHAT-BACKEND.md', probe: '/conversations/unread-count' },
      { id: 'chat-reports', title: 'Reported chats for admins', doc: 'CHAT-BACKEND.md', probe: '/admin/chat-reports?status=OPEN' },
      { id: 'calls', title: 'In-app voice calls', doc: 'CALLS-BACKEND.md', probe: '/calls/active' },
      { id: 'push', title: 'Phone alerts when the app is closed (Web Push)', doc: 'PUSH-BACKEND.md', probe: '/push/vapid-public-key' },
    ],
  },
  {
    title: 'Active users',
    priority: 'High',
    items: [
      { id: 'act-ping', title: 'The app reports who is using it', doc: 'ACTIVITY-BACKEND.md §1', how: 'Use the app for a minute, then check that "Active today" went up.' },
      { id: 'act-summary', title: 'Active users totals', doc: 'ACTIVITY-BACKEND.md §2', probe: '/admin/activity/summary' },
      { id: 'act-daily', title: 'Daily active users chart', doc: 'ACTIVITY-BACKEND.md §2', probe: '/admin/activity/daily?days=7' },
      { id: 'act-flags', title: 'Red flags lists', doc: 'ACTIVITY-BACKEND.md §2', probe: '/admin/activity/flags?type=INACTIVE_30' },
    ],
  },
  {
    title: 'Connect Points',
    priority: 'Normal',
    items: [
      { id: 'pts-me', title: 'Points balance, level and streak', doc: 'POINTS-BACKEND.md §2', probe: '/points/me' },
      { id: 'pts-ways', title: 'Ways to earn', doc: 'POINTS-BACKEND.md §2', probe: '/points/ways' },
      { id: 'pts-history', title: 'Points history', doc: 'POINTS-BACKEND.md §2', probe: '/points/history?page=0&size=1' },
      { id: 'pts-rewards', title: 'Rewards catalogue', doc: 'POINTS-BACKEND.md §2', probe: '/points/rewards' },
      { id: 'pts-league', title: 'Campus League', doc: 'POINTS-BACKEND.md §2', probe: '/points/league?period=week&scope=campus' },
      { id: 'pts-checkin', title: 'Daily check-in', doc: 'POINTS-BACKEND.md §2', how: 'On /rewards tap Check in. Points go up by the check-in amount, once a day.' },
      { id: 'pts-notify', title: 'Each award also appears in Notifications', doc: 'POINTS-BACKEND.md §2', how: 'After a check-in, the Notifications page must show the points.' },
      { id: 'deal-field', title: 'Chats carry the deal state', doc: 'POINTS-BACKEND.md §3', probe: '/conversations?limit=1', field: 'deal' },
      { id: 'deal-proof', title: 'Deal confirmation needs proof from both sides', doc: 'POINTS-BACKEND.md §3', how: 'Two test accounts confirm one deal with photos. Points must show "on hold", not spendable.' },
      { id: 'deal-checks', title: 'Deal checks queue (anti-scam)', doc: 'POINTS-BACKEND.md §3', probe: '/admin/points/deal-checks?status=REVIEW' },
      { id: 'pts-admin', title: 'Admin points totals, rules and settings', doc: 'POINTS-BACKEND.md §5', probe: '/admin/points/settings' },
      { id: 'pts-redeem', title: 'Redemptions for admins to send', doc: 'POINTS-BACKEND.md §5', probe: '/admin/points/redemptions?status=PENDING' },
      { id: 'pts-sponsored', title: 'Rewards sponsored by vendors', doc: 'POINTS-BACKEND.md §4', probe: '/admin/points/sponsored?status=PENDING' },
    ],
  },
  {
    title: 'Ambassador programme',
    priority: 'Normal',
    items: [
      { id: 'amb-apps', title: 'Ambassador applications', doc: 'AMBASSADOR-BACKEND.md §4', probe: '/admin/ambassador-applications?status=PENDING' },
      { id: 'amb-list', title: 'Ambassadors, tiers and payouts', doc: 'AMBASSADOR-BACKEND.md §4', probe: '/admin/ambassadors' },
      { id: 'amb-acts', title: 'Activation requests', doc: 'AMBASSADOR-BACKEND.md §4', probe: '/admin/activation-requests?status=OPEN' },
      { id: 'amb-board', title: 'Ambassador leaderboard', doc: 'AMBASSADOR-BACKEND.md §4', probe: '/admin/ambassadors/leaderboard?period=week' },
    ],
  },
  {
    title: 'Parts 8 and 9 (17 December)',
    priority: 'Normal',
    items: [
      { id: 'p9-hide-person', title: 'Hide a person from the public (public_hidden)', doc: 'BACKEND-NOTE-PARTS-8-9.md §2', probe: '/admin/users', field: 'public_hidden' },
      { id: 'p9-fulfilled', title: 'Finished requests keep fulfilled_at', doc: 'BACKEND-NOTE-PARTS-8-9.md §9', how: 'Mark a test request as found. It must show under Done through ECLAT CONNECT on the Requests page, with its date.' },
      { id: 'p9-email-edit', title: 'Admins can change an email (subject and content)', doc: 'BACKEND-NOTE-PARTS-8-9.md §10', probe: '/admin/email-templates/AUTH_VERIFY_EMAIL', field: 'html' },
      { id: 'p9-insights', title: 'Vendor insights: views and taps per shop', doc: 'BACKEND-NOTE-PARTS-8-9.md §4', how: 'Open a shop as a visitor and tap Chat. In that shop\'s dashboard, Insights must count the view and the tap.' },
      { id: 'p9-ask-again', title: '"Ask again" sends the message every time', doc: 'BACKEND-NOTE-PARTS-8-9.md §8', how: 'Ask a test vendor for more information twice, 2 hours apart. Both messages must arrive.' },
      { id: 'p9-deal', title: 'Chats carry the deal state for Connect Points', doc: 'BACKEND-NOTE-PARTS-8-9.md §4', probe: '/conversations?limit=1', field: 'deal' },
    ],
  },
];
