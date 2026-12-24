"""
Builds the ECLAT CONNECT email templates from one shared layout.

Run:  python email-templates/build.py
Out:  email-templates/*.html  (one file per email, ready for the backend)
      email-templates/preview.html  (all emails on one page, sample values filled in)

Placeholders use {{double_braces}}. Swap them for your template engine's syntax
(for Thymeleaf: th:text="${first_name}") when wiring them into the backend.
Every style is inline and the layout is table-based, so it renders in Gmail,
Outlook, Yahoo and phone mail apps.
"""
import html
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))

ROYAL = '#4C016A'
LIME = '#BAF80F'
CHARCOAL = '#1E1D1B'
SAGE = '#F3FED6'
INK2 = '#4A4750'
LINE = '#E7E5EA'
RED = '#B42318'
RED_BG = '#FFF1F0'
AMBER_BG = '#FFF8E6'
AMBER = '#7A4D00'
GREEN = '#13794A'
GREEN_BG = '#E8F7EE'
FONT = "'Montserrat', 'Segoe UI', Roboto, Arial, sans-serif"

SITE = 'https://eclatconnect.com'


def button(label, url_var, tone='lime'):
    href = url_var if url_var.startswith('https://') else '{{' + url_var + '}}'
    bg, fg = (LIME, CHARCOAL) if tone == 'lime' else (ROYAL, '#FFFFFF')
    return f'''
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:24px 0 8px;">
  <tr>
    <td align="center" bgcolor="{bg}" style="border-radius:999px;">
      <a href="{href}" target="_blank" style="display:inline-block;padding:15px 30px;font-family:{FONT};font-size:16px;font-weight:800;color:{fg};text-decoration:none;border-radius:999px;">{label}</a>
    </td>
  </tr>
</table>'''


def note(text, tone='info'):
    colors = {
        'info': ('#F4F2F6', CHARCOAL, ROYAL),
        'warn': (AMBER_BG, AMBER, AMBER),
        'danger': (RED_BG, RED, RED),
        'good': (GREEN_BG, GREEN, GREEN),
    }
    bg, fg, bar = colors[tone]
    return f'''
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:18px 0;">
  <tr>
    <td style="background:{bg};border-left:4px solid {bar};border-radius:6px 14px 14px 6px;padding:14px 16px;font-family:{FONT};font-size:14px;line-height:1.6;color:{fg};">{text}</td>
  </tr>
</table>'''


def p(text, size=15, color=CHARCOAL, margin='0 0 14px'):
    return f'<p style="margin:{margin};font-family:{FONT};font-size:{size}px;line-height:1.65;color:{color};">{text}</p>'


def steps(items):
    rows = ''.join(
        f'''<tr>
  <td valign="top" style="padding:6px 12px 6px 0;width:28px;">
    <div style="width:26px;height:26px;border-radius:50%;background:{ROYAL};color:{LIME};font-family:{FONT};font-size:13px;font-weight:900;line-height:26px;text-align:center;">{i}</div>
  </td>
  <td style="padding:6px 0;font-family:{FONT};font-size:14.5px;line-height:1.55;color:{CHARCOAL};"><strong>{t}</strong><br><span style="color:{INK2};">{d}</span></td>
</tr>'''
        for i, (t, d) in enumerate(items, 1)
    )
    return f'<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 6px;">{rows}</table>'


def layout(subject, preheader, kicker, title, body, tone='royal', picture=None):
    band = {'royal': ROYAL, 'danger': RED, 'good': GREEN, 'christmas': '#8E1022'}[tone]
    kicker_bg = '#FFFFFF' if tone == 'danger' else LIME
    kicker_fg = RED if tone == 'danger' else CHARCOAL
    art = f'<img src="{SITE}/season/{picture}" width="110" height="110" alt="" style="display:block;border:0;width:110px;height:110px;margin:0 0 14px;">' if picture else ''
    return f'''<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>{html.escape(subject)}</title>
<style>
  @media (max-width: 620px) {{
    .wrap {{ width: 100% !important; }}
    .pad {{ padding-left: 20px !important; padding-right: 20px !important; }}
    .title {{ font-size: 24px !important; }}
  }}
</style>
</head>
<body style="margin:0;padding:0;background:#F7F6F9;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#F7F6F9;">{html.escape(preheader)}&#8203;&nbsp;&#8203;&nbsp;&#8203;&nbsp;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#F7F6F9;">
  <tr>
    <td align="center" style="padding:24px 12px;">
      <table role="presentation" class="wrap" width="600" cellpadding="0" cellspacing="0" border="0" style="width:600px;max-width:600px;background:#FFFFFF;border-radius:22px;overflow:hidden;border:1px solid {LINE};">
        <tr>
          <td class="pad" style="padding:22px 32px;background:#FFFFFF;border-bottom:1px solid {LINE};">
            <a href="{SITE}" target="_blank" style="text-decoration:none;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
                <td style="padding-right:10px;"><img src="{SITE}/logo.png" width="40" height="40" alt="" style="display:block;border:0;width:40px;height:40px;"></td>
                <td style="font-family:{FONT};font-size:17px;font-weight:900;line-height:1.05;letter-spacing:0.02em;color:{ROYAL};">ECLAT<br><span style="color:{CHARCOAL};font-size:13px;letter-spacing:0.14em;">CONNECT</span></td>
              </tr></table>
            </a>
          </td>
        </tr>
        <tr>
          <td class="pad" style="padding:30px 32px 28px;background:{band};">
            {art}<span style="display:inline-block;padding:5px 12px;border-radius:999px;background:{kicker_bg};font-family:{FONT};font-size:12px;font-weight:800;letter-spacing:0.06em;text-transform:uppercase;color:{kicker_fg};">{kicker}</span>
            <h1 class="title" style="margin:14px 0 0;font-family:{FONT};font-size:28px;line-height:1.2;font-weight:900;color:#FFFFFF;">{title}</h1>
          </td>
        </tr>
        <tr>
          <td class="pad" style="padding:30px 32px 10px;">
{body}
          </td>
        </tr>
        <tr>
          <td class="pad" style="padding:18px 32px 26px;">
            <hr style="border:0;border-top:1px solid {LINE};margin:0 0 16px;">
            {p('Need help? Reply to this email or write to <a href="mailto:{{support_email}}" style="color:' + ROYAL + ';font-weight:700;">{{support_email}}</a>.', 13, INK2, '0 0 8px')}
            {p('ECLAT CONNECT &middot; The local marketplace for LAUTECH and Ogbomoso &middot; <a href="' + SITE + '" style="color:' + INK2 + ';">eclatconnect.com</a>', 12, INK2, '0 0 6px')}
            {p('You are receiving this because you have an ECLAT CONNECT account. &copy; {{year}} ECLAT CONNECT.', 12, INK2, '0')}
          </td>
        </tr>
      </table>
    </td>
  </tr>
</table>
</body>
</html>
'''


MISSING = '{{missing_items_list}}'  # the backend fills an HTML <li> list of missing items

EMAILS = [
    {
        'file': 'verify-email.html',
        'key': 'AUTH_VERIFY_EMAIL',
        'subject': 'Confirm your email for ECLAT CONNECT',
        'preheader': 'Tap the button, or use the code, to confirm your email.',
        'when': 'Right after sign-up (every role), and when someone taps "Resend email".',
        'kicker': 'Confirm your email',
        'title': 'One quick step, {{first_name}}',
        'body': p('Thanks for joining ECLAT CONNECT. Please confirm this is your email so we can keep your account safe and reach you about requests, quotes and reviews.')
        + button('Confirm my email', 'verify_url')
        + p('Or enter this code on the website:', 14, INK2, '14px 0 6px')
        + f'<p style="margin:0 0 16px;padding:12px 14px;border-radius:12px;background:#F6F1F8;font-family:Consolas, Menlo, monospace;font-size:20px;line-height:1.4;font-weight:700;letter-spacing:2px;color:{ROYAL};word-break:break-all;">{{{{code}}}}</p>'
        + p('The link and code expire in {{expires_in_hours}} hours. If you did not create this account, you can ignore this email.', 13, INK2),
    },
    {
        'file': 'welcome-provider.html',
        'key': 'PROVIDER_WELCOME',
        'subject': 'Welcome to ECLAT CONNECT, {{business_name}} is set up',
        'preheader': 'Finish your profile within 14 days so our team can review it.',
        'when': 'Right after a vendor or artisan signs up.',
        'kicker': '{{role_label}} account',
        'title': 'Welcome, {{first_name}}. {{business_name}} is on ECLAT CONNECT.',
        'body': p('Your {{dashboard_label}} is ready. Before customers can find you, our team reviews every profile, and we can only review it once it is complete.')
        + note('<strong>Finish your profile by {{deadline_date}}</strong> (14 days from today). Profiles that are not complete by then are suspended until you contact customer support to reactivate them.', 'warn')
        + p('<strong>What to add:</strong>', 15, CHARCOAL, '6px 0 4px')
        + f'<ul style="margin:0 0 6px;padding-left:20px;font-family:{FONT};font-size:14.5px;line-height:1.8;color:{CHARCOAL};">{MISSING}</ul>'
        + button('Complete my profile', 'dashboard_url')
        + steps([
            ('Complete your profile', 'Every item marked in red on your dashboard'),
            ('We review it', 'Our team checks every profile before it goes live'),
            ('Get found', 'Customers call, WhatsApp you and send requests'),
        ]),
    },
    {
        'file': 'profile-reminder.html',
        'key': 'PROVIDER_PROFILE_REMINDER',
        'subject': '{{days_left}} days left to finish your ECLAT CONNECT profile',
        'preheader': 'A few items are still missing, so your profile cannot be reviewed yet.',
        'when': 'Days 3, 7 and 10 after sign-up, while the profile is still incomplete.',
        'kicker': '{{days_left}} days left',
        'title': '{{business_name}} is not ready for review yet',
        'body': p('Hi {{first_name}}, our team cannot review your profile until these are added:')
        + f'<ul style="margin:0 0 6px;padding-left:20px;font-family:{FONT};font-size:14.5px;line-height:1.8;color:{RED};font-weight:700;">{MISSING}</ul>'
        + button('Finish my profile', 'dashboard_url')
        + note('Complete it by <strong>{{deadline_date}}</strong>. After that date incomplete accounts are suspended.', 'warn')
        + p('It takes about 5 minutes. Customers trust complete profiles with a photo far more, so this also brings you more calls.', 14, INK2),
    },
    {
        'file': 'profile-final-warning.html',
        'key': 'PROVIDER_PROFILE_FINAL_WARNING',
        'subject': 'Final notice: your ECLAT CONNECT account will be suspended in {{days_left}} day(s)',
        'preheader': 'Finish your profile now to keep your account.',
        'when': 'Day 13 after sign-up (24 hours before suspension), while still incomplete.',
        'kicker': 'Final notice',
        'title': 'Your account will be suspended on {{deadline_date}}',
        'tone': 'danger',
        'body': p('Hi {{first_name}}, {{business_name}} is still missing information our team needs for review:')
        + f'<ul style="margin:0 0 6px;padding-left:20px;font-family:{FONT};font-size:14.5px;line-height:1.8;color:{RED};font-weight:700;">{MISSING}</ul>'
        + button('Finish my profile now', 'dashboard_url', 'royal')
        + note('If your profile is not complete by <strong>{{deadline_date}}</strong>, your account will be suspended, and you will need to contact customer support to reactivate it.', 'danger'),
    },
    {
        'file': 'account-suspended.html',
        'key': 'PROVIDER_SUSPENDED_INCOMPLETE',
        'subject': 'Your ECLAT CONNECT account has been suspended',
        'preheader': 'Your profile was not completed within 14 days.',
        'when': 'Day 14 after sign-up, when the account is suspended for an incomplete profile.',
        'kicker': 'Account suspended',
        'title': '{{business_name}} has been suspended',
        'tone': 'danger',
        'body': p('Hi {{first_name}}, your profile was not completed within 14 days of signing up, so your account has been suspended. Customers cannot see you, and you cannot list or quote.')
        + p('<strong>To reactivate your account:</strong>', 15, CHARCOAL, '6px 0 4px')
        + steps([
            ('Contact customer support', 'Write to {{support_email}} with your account email'),
            ('Support reactivates your account', 'Reactivation is free; your dashboard opens again with 7 days to finish'),
            ('Complete your profile', 'Finish every missing item so our team can review it'),
        ])
        + button('Contact customer support', 'support_url', 'royal')
        + p('If you believe this is a mistake, reply to this email and our team will look into it.', 13, INK2),
    },
    {
        'file': 'profile-submitted.html',
        'key': 'PROVIDER_PROFILE_SUBMITTED',
        'subject': 'Thanks, {{business_name}} is now with our review team',
        'preheader': 'Your profile is complete. We will email you when it is approved.',
        'when': 'As soon as the last required item is completed (status moves from Draft to Pending).',
        'kicker': 'Under review',
        'title': 'Your profile is complete and with our team',
        'tone': 'good',
        'body': p('Hi {{first_name}}, everything our team needs is in. We review profiles in the order they arrive and will email you as soon as {{business_name}} is approved.')
        + note('While you wait, you can look at what customers are asking for, sell a used item, and get your {{listing_noun}} photos ready.', 'good')
        + button('Open my dashboard', 'dashboard_url'),
    },
    {
        'file': 'provider-approved.html',
        'key': 'PROVIDER_APPROVED',
        'subject': '{{business_name}} is approved and live on ECLAT CONNECT',
        'preheader': 'Add your first listing and start answering customer requests.',
        'when': 'When an admin approves the profile.',
        'kicker': 'Approved',
        'title': 'You are live, {{first_name}}',
        'tone': 'good',
        'body': p('Good news: {{business_name}} has been approved. Students and residents around LAUTECH and Ogbomoso can now find you.')
        + steps([
            ('Add your first {{listing_noun}}', 'With a clear photo and a price'),
            ('Answer customer requests', 'Send quotes on requests in your category'),
            ('Ask happy customers for a review', 'Good reviews move you up in search'),
        ])
        + button('Go to my dashboard', 'dashboard_url'),
    },
    {
        'file': 'account-reactivated.html',
        'key': 'PROVIDER_REACTIVATED',
        'subject': 'Your ECLAT CONNECT account is active again',
        'preheader': 'Finish your profile so our team can review it.',
        'when': 'When support reactivates a suspended account.',
        'kicker': 'Reactivated',
        'title': 'Welcome back, {{first_name}}',
        'body': p('Your account has been reactivated. {{business_name}} still needs these items before our team can review it:')
        + f'<ul style="margin:0 0 6px;padding-left:20px;font-family:{FONT};font-size:14.5px;line-height:1.8;color:{CHARCOAL};">{MISSING}</ul>'
        + note('Please complete them by <strong>{{deadline_date}}</strong>.', 'warn')
        + button('Complete my profile', 'dashboard_url'),
    },
    {
        'file': 'password-reset.html',
        'key': 'AUTH_PASSWORD_RESET',
        'subject': 'Your ECLAT CONNECT password reset code',
        'preheader': 'Use this code to set a new password.',
        'when': 'When someone asks to reset their password (existing /auth/recover flow).',
        'kicker': 'Password reset',
        'title': 'Reset your password',
        'body': p('Hi {{first_name}}, use this code on the website to set a new password:')
        + f'<p style="margin:6px 0 16px;font-family:{FONT};font-size:30px;font-weight:900;letter-spacing:8px;color:{ROYAL};">{{{{code}}}}</p>'
        + p('The code expires in {{expires_in_minutes}} minutes. If you did not ask for this, ignore this email; your password stays the same.', 13, INK2),
    },
    # The same words as src/utils/seasonMessages.ts, with the person's name
    {
        'file': 'season-christmas.html',
        'key': 'SEASON_CHRISTMAS',
        'subject': 'Merry Christmas from all of us at ECLAT CONNECT',
        'preheader': 'Thank you for being part of our community. We value you.',
        'when': 'Once to every active account (customers, vendors and artisans) at Christmas.',
        'kicker': 'We value you',
        'title': 'Merry Christmas, {{first_name}}!',
        'tone': 'christmas',
        'picture': 'christmas-tree.png',
        'body': p('From all of us at ECLAT CONNECT, we wish you and your family a joyful Christmas.')
        + p('Thank you for being part of our community. Every time you buy from a local shop, hire an artisan, answer a customer or share the app with a friend, you help someone around LAUTECH and Ogbomoso to grow. We value you, and we do not take it for granted.')
        + p('As you celebrate, ECLAT CONNECT is here for you. Find food, fashion, gifts and trusted hands near you, or list what you offer so customers can find you.')
        + p('Have a peaceful and happy Christmas.')
        + button('Open ECLAT CONNECT', SITE)
        + p('With love,<br><strong>The ECLAT CONNECT Team</strong>', margin='14px 0 14px'),
    },
    {
        'file': 'season-new-year.html',
        'key': 'SEASON_NEW_YEAR',
        'subject': 'Happy New Year 2027 from ECLAT CONNECT',
        'preheader': 'Thank you for the trust you gave us in 2026.',
        'when': 'Once to every active account (customers, vendors and artisans), automatically at 00:00 on 1 January 2027, Nigerian time.',
        'kicker': 'Welcome to 2027',
        'title': 'Happy New Year, {{first_name}}!',
        'picture': 'party-popper.png',
        'body': p('Happy New Year from all of us at ECLAT CONNECT.')
        + p('Thank you for the trust you gave us in 2026. You bought, sold, hired and told your friends about us, and that is why our community keeps growing. We value you.')
        + p('We wish you good health, peace and progress in 2027. May your business find more customers, and may you always find the right person for the job.')
        + p('Keep using ECLAT CONNECT this year. Whatever you need, or whatever you offer, start here.')
        + button('Open ECLAT CONNECT', SITE)
        + p('With love,<br><strong>The ECLAT CONNECT Team</strong>', margin='14px 0 14px'),
    },
]

SAMPLE = {
    'first_name': 'Tunde',
    'business_name': 'Tunde Electricals',
    'role_label': 'Artisan',
    'dashboard_label': 'artisan dashboard',
    'listing_noun': 'service',
    'verify_url': SITE + '/?activate=SAMPLE',
    'dashboard_url': SITE + '/workspace',
    'support_url': 'mailto:support@eclatconnect.com',
    'support_email': 'support@eclatconnect.com',
    'code': '482913',
    'expires_in_hours': '24',
    'expires_in_minutes': '30',
    'days_left': '7',
    'deadline_date': '14 December 2026',
    'year': '2026',
    'missing_items_list': '<li>Your main skill</li><li>WhatsApp number</li><li>A landmark customers know</li><li>A photo of you or your work</li>',
}


def fill(s):
    return re.sub(r'\{\{(\w+)\}\}', lambda m: SAMPLE.get(m.group(1), m.group(0)), s)


def main():
    cards = []
    for e in EMAILS:
        page = layout(e['subject'], e['preheader'], e['kicker'], e['title'], e['body'], e.get('tone', 'royal'), e.get('picture'))
        with open(os.path.join(HERE, e['file']), 'w', encoding='utf-8') as f:
            f.write(page)
        placeholders = sorted(set(re.findall(r'\{\{(\w+)\}\}', page)))
        cards.append((e, fill(page), placeholders))

    index = ''.join(
        f'''<section style="margin:0 0 40px;">
  <h2 style="font-family:{FONT};color:{ROYAL};margin:0 0 4px;">{html.escape(e["file"])} <small style="color:{INK2};font-weight:600;">{e["key"]}</small></h2>
  <p style="font-family:{FONT};margin:0 0 4px;"><strong>Subject:</strong> {html.escape(fill(e["subject"]))}</p>
  <p style="font-family:{FONT};margin:0 0 4px;"><strong>Sent:</strong> {html.escape(e["when"])}</p>
  <p style="font-family:{FONT};margin:0 0 12px;font-size:13px;color:{INK2};"><strong>Placeholders:</strong> {", ".join(ph)}</p>
  <iframe srcdoc="{html.escape(filled)}" style="width:100%;max-width:680px;height:900px;border:1px solid {LINE};border-radius:12px;background:#fff;"></iframe>
</section>'''
        for e, filled, ph in cards
    )
    with open(os.path.join(HERE, 'preview.html'), 'w', encoding='utf-8') as f:
        f.write(f'<!DOCTYPE html><html><head><meta charset="utf-8"><title>ECLAT CONNECT email templates</title></head><body style="margin:0;padding:32px;background:#F7F6F9;"><h1 style="font-family:{FONT};color:{ROYAL};">ECLAT CONNECT email templates</h1><p style="font-family:{FONT};color:{INK2};">Sample values filled in. Each template file uses {{{{placeholders}}}} instead.</p>{index}</body></html>')
    print(f'built {len(EMAILS)} templates + preview.html')


if __name__ == '__main__':
    main()
