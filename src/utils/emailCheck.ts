/* Email checks for every email box: what is wrong with an address, in plain words, and the
   likely fix for a mistyped domain ("gmial.com", "gmail.con", "yahoo.co"). A wrong address
   means the activation code never arrives, so these run before anything is sent. */

const POPULAR = ['gmail.com', 'yahoo.com', 'hotmail.com', 'outlook.com', 'icloud.com', 'live.com', 'ymail.com', 'aol.com', 'googlemail.com'];

/** Real providers that look like a slip of a popular one ("mail.com" is not a mistyped "gmail.com") */
const REAL = ['mail.com', 'email.com', 'gmx.com', 'me.com', 'msn.com', 'mac.com', 'aim.com', 'zoho.com', 'yandex.com', 'proton.me', 'protonmail.com', 'yahoo.co.uk', 'outlook.co.uk', 'hotmail.co.uk'];

/** Known slips, checked first */
const DOMAIN_FIXES: Record<string, string> = {
  'gmial.com': 'gmail.com', 'gmai.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com', 'gmaill.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmail.con': 'gmail.com',
  'gmail.cm': 'gmail.com', 'gmail.om': 'gmail.com', 'gmail.comm': 'gmail.com', 'gmali.com': 'gmail.com',
  'gmail.cpm': 'gmail.com', 'gmail.vom': 'gmail.com', 'gmail.xom': 'gmail.com', 'gmail.co.m': 'gmail.com',
  'g-mail.com': 'gmail.com', 'gemail.com': 'gmail.com', 'gmeil.com': 'gmail.com', 'gimail.com': 'gmail.com',
  'yahooo.com': 'yahoo.com', 'yaho.com': 'yahoo.com', 'yahoo.co': 'yahoo.com', 'yahoo.con': 'yahoo.com',
  'yhoo.com': 'yahoo.com', 'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmail.co': 'hotmail.com',
  'outlok.com': 'outlook.com', 'outlook.co': 'outlook.com', 'icloud.co': 'icloud.com', 'iclod.com': 'icloud.com',
};

/** Ways people mistype ".com" */
const BAD_COM = /\.(con|cpm|vom|xom|comm|cm|om|cim|coom|ocm|cmo|c0m)$/;

/** Letters that must change to turn one word into the other (insert, delete, swap one letter) */
function distance(a: string, b: string): number {
  const d: number[][] = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j += 1) d[0][j] = j;
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

/** The basic shape: something@something.ending */
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * What is wrong with this address, or '' when it looks right. The wording says what to do,
 * for example "Add the ending after gmail, e.g. gmail.com".
 */
export function emailProblem(raw: string): string {
  const v = raw.trim();
  if (!v) return 'Type your email address.';
  if (/\s/.test(v)) return 'An email address has no spaces.';
  const at = v.split('@').length - 1;
  if (at === 0) return 'Your email needs an @, e.g. yourname@gmail.com';
  if (at > 1) return 'Your email has more than one @. Check it again.';
  const [user, domain] = v.split('@');
  if (!user) return 'Add your name before the @, e.g. yourname@gmail.com';
  if (!domain) return 'Add your email provider after the @, e.g. yourname@gmail.com';
  if (!domain.includes('.')) return `Add the ending after ${domain}, e.g. ${domain}.com`;
  if (/^\.|\.$|\.\./.test(domain) || /^\.|\.$|\.\./.test(user)) return 'Your email has a dot in the wrong place. Check it again.';
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(domain)) return 'The part after the @ does not look right, e.g. gmail.com';
  if (!EMAIL_RE.test(v)) return 'That email does not look complete, e.g. yourname@gmail.com';
  return '';
}

/** "tunde@gmial.com" -> "tunde@gmail.com"; null when nothing looks mistyped */
export function suggestEmail(raw: string): string | null {
  const v = raw.trim().toLowerCase();
  const [user, domain] = v.split('@');
  if (!user || !domain || v.split('@').length !== 2) return null;
  if (POPULAR.includes(domain) || REAL.includes(domain)) return null;
  if (DOMAIN_FIXES[domain]) return `${user}@${DOMAIN_FIXES[domain]}`;
  // "gmail.con", "yahoo.cpm": a popular provider with a mistyped ending
  const name = domain.split('.')[0];
  if (BAD_COM.test(domain)) {
    const hit = POPULAR.find(p => p.split('.')[0] === name);
    if (hit) return `${user}@${hit}`;
  }
  // "gmaul.com", "yahop.com": one or two letters away from a popular provider
  let best: string | null = null;
  let bestD = 3;
  for (const p of POPULAR) {
    const dd = distance(domain, p);
    if (dd > 0 && dd < bestD) {
      best = p;
      bestD = dd;
    }
  }
  // Short domains need a closer match, so real addresses like "ui.edu.ng" are left alone
  if (best && (bestD === 1 || domain.length >= 8)) return `${user}@${best}`;
  return null;
}
