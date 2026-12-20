/* Keeping deals on ECLAT CONNECT (11 December). The owner's rule: nobody is blocked, suspended or
   punished. People can still send what they like. The app only:
   - asks the sender once ("Keep it here") before a phone number, WhatsApp, social media, a link
     or an email goes out;
   - hides those details for the receiver until they tap "Show anyway", with a safety tip;
   - gives a proper way to share bank details (there is no payment in the app yet), so nobody
     needs WhatsApp to pay.
   The same check is used on listings and shop pages. */

export type ContactKind = 'phone' | 'whatsapp' | 'social' | 'link' | 'email' | 'handle';

export const CONTACT_LABEL: Record<ContactKind, string> = {
  phone: 'a phone number',
  whatsapp: 'WhatsApp',
  social: 'social media',
  link: 'a link',
  email: 'an email address',
  handle: 'a social media name',
};

const WORD_DIGITS: Record<string, string> = {
  zero: '0', oh: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9',
};

/** Our own addresses are always fine to share */
const OURS = /(?:^|\/\/|\.)eclatconnect\.com/i;

// Phone numbers in the original text: 0803 123 4567, +234 803-123-4567, (0803) 1234567 …
const PHONE = /(?:\+\s*234|\b234|\b0)[\s.\-()]*[789][\s.\-()]*[01](?:[\s.\-()]*\d){8}(?!\d)/g;
const WHATSAPP = /\b(?:wh?att?s?\s*-?\s*a+p+|wassap|wasap|w\/app|wapp|wa\.me|wa\.link)\b/gi;
const SOCIAL =
  /\b(?:instagram|insta|tik\s*-?\s*tok|telegram|t\.me\/\S*|snapchat|snap\s+me|facebook|fb|twitter|linktr\.ee\S*|dm\s+me\s+on|my\s+ig|on\s+ig|ig\s+handle|ig\s+page)\b/gi;
const LINK = /\b(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]{2,}\.(?:com|ng|com\.ng|net|org|io|link|shop|store|ly)(?:\/\S*)?\b/gi;
const EMAIL = /\b[\w.+-]+@[\w-]+(?:\.[\w-]+)+\b/g;
const HANDLE = /(?:^|[\s(])@[a-z_][a-z0-9_.]{2,29}\b/gi;

interface Hit {
  kind: ContactKind;
  start: number;
  end: number;
}

function hits(text: string): Hit[] {
  const out: Hit[] = [];
  const add = (re: RegExp, kind: ContactKind) => {
    re.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text))) {
      const raw = m[0];
      if ((kind === 'link' || kind === 'email') && OURS.test(raw)) continue;
      // keep the space before a handle
      const lead = kind === 'handle' ? raw.indexOf('@') : 0;
      out.push({ kind, start: m.index + lead, end: m.index + raw.length });
      if (!m[0].length) re.lastIndex++;
    }
  };
  add(EMAIL, 'email');
  add(PHONE, 'phone');
  add(WHATSAPP, 'whatsapp');
  add(SOCIAL, 'social');
  add(LINK, 'link');
  add(HANDLE, 'handle');
  // Overlaps (an email that also looks like a link): keep the first, longest
  out.sort((a, b) => a.start - b.start || b.end - a.end);
  const kept: Hit[] = [];
  for (const h of out) if (!kept.length || h.start >= kept[kept.length - 1].end) kept.push(h);
  return kept;
}

/** A phone number anywhere, even written in words or broken up ("zero eight zero three…") */
function phoneAnywhere(text: string): boolean {
  const flat = text
    .toLowerCase()
    .replace(/\b(zero|oh|one|two|three|four|five|six|seven|eight|nine)\b/g, w => WORD_DIGITS[w])
    .replace(/(\d)[^\da-z]{1,3}(?=\d)/g, '$1');
  return /(?:234|\b0)[789][01]\d{8}(?!\d)/.test(flat);
}

/** What kinds of contact details the text holds (empty when none) */
export function findContacts(text: string): ContactKind[] {
  if (!text || isBankDetails(text)) return [];
  const kinds = new Set(hits(text).map(h => h.kind));
  if (phoneAnywhere(text)) kinds.add('phone');
  return [...kinds];
}

/** "WhatsApp and a phone number" */
export function describeContacts(kinds: ContactKind[]): string {
  const l = kinds.filter(k => !(k === 'handle' && kinds.includes('social'))).map(k => CONTACT_LABEL[k]);
  return l.length <= 1 ? l[0] || '' : `${l.slice(0, -1).join(', ')} and ${l[l.length - 1]}`;
}

/** The text with contact details covered, for the receiver. `whole` when they could not be
    picked out (a number written in words): then the whole message is hidden. */
export function maskContacts(text: string): { parts: { text: string; hidden?: boolean }[]; whole: boolean } {
  const hs = hits(text);
  // A number in words cannot be picked out of the sentence: hide the whole message
  if (!hs.some(h => h.kind === 'phone') && phoneAnywhere(text)) return { parts: [{ text, hidden: true }], whole: true };
  if (!hs.length) return { parts: [{ text }], whole: false };
  const parts: { text: string; hidden?: boolean }[] = [];
  let at = 0;
  // "WhatsApp 0803…" or "IG @name": one covered piece, not two side by side
  for (let i = hs.length - 1; i > 0; i--)
    if (/^[\s:,.\/\-]*$/.test(text.slice(hs[i - 1].end, hs[i].start))) hs.splice(i - 1, 2, { ...hs[i - 1], end: hs[i].end });
  for (const h of hs) {
    if (h.start > at) parts.push({ text: text.slice(at, h.start) });
    parts.push({ text: text.slice(h.start, h.end), hidden: true });
    at = h.end;
  }
  if (at < text.length) parts.push({ text: text.slice(at) });
  return { parts, whole: false };
}

/* ------------------------------------------------------------------ bank details
   Sent as an ordinary text message in a fixed shape, so it works with the server as it is and
   still reads well in an alert or an older app. The chat turns it into a card with Copy. */

export interface BankDetails {
  bank: string;
  number: string;
  name: string;
}

const BANK_HEAD = 'Bank details';

export function bankMessage(d: BankDetails): string {
  return `${BANK_HEAD}\nBank: ${d.bank.trim()}\nAccount number: ${d.number.replace(/\D/g, '')}\nAccount name: ${d.name.trim()}`;
}

export function readBankDetails(text?: string | null): BankDetails | null {
  if (!text || !text.startsWith(BANK_HEAD + '\n')) return null;
  const get = (k: string) => text.match(new RegExp(`^${k}: (.+)$`, 'm'))?.[1]?.trim() || '';
  const d = { bank: get('Bank'), number: get('Account number'), name: get('Account name') };
  return d.bank && /^\d{10}$/.test(d.number) && d.name ? d : null;
}

export function isBankDetails(text: string): boolean {
  return !!readBankDetails(text);
}

/** Nigerian banks and money apps people use most (the list is only a help: any name can be typed) */
export const BANKS = [
  'Access Bank', 'Fidelity Bank', 'First Bank', 'FCMB', 'GTBank', 'Kuda', 'Moniepoint', 'OPay', 'PalmPay', 'Polaris Bank',
  'Stanbic IBTC', 'Sterling Bank', 'UBA', 'Union Bank', 'Wema Bank', 'Zenith Bank', 'Ecobank', 'Keystone Bank', 'Providus Bank', 'Jaiz Bank',
];

/* ------------------------------------------------------------------ public pages
   Listings, shop pages and requests: contact details show as a pointer to the chat instead.
   The owner is told while typing (ContactNotice), so nothing is a surprise. */

const SPOKEN_NUMBER = /(?:\b(?:zero|oh|one|two|three|four|five|six|seven|eight|nine|\d)\b[\s,.\-]*){7,}/gi;
export const HIDDEN_PUBLIC = '(use Chat on ECLAT CONNECT)';

export function hideContacts(text?: string | null): string {
  if (!text) return text || '';
  const { parts, whole } = maskContacts(text);
  const out = whole ? text.replace(SPOKEN_NUMBER, ` ${HIDDEN_PUBLIC} `) : parts.map(p => (p.hidden ? HIDDEN_PUBLIC : p.text)).join('');
  // "WhatsApp (use Chat…) (use Chat…)" reads badly: say it once
  return out.replace(new RegExp(`(?:${HIDDEN_PUBLIC.replace(/[()]/g, '\\$&')}[\\s/:,.-]*){2,}`, 'g'), `${HIDDEN_PUBLIC} `).replace(/ {2,}/g, ' ').trim();
}

/** Shop and listing text may not carry a phone or WhatsApp number: customers reach sellers
    through Chat and Call, so deals stay on ECLAT CONNECT. Returns the message to show, or ''. */
export function numberInTextProblem(...texts: (string | null | undefined)[]): string {
  const kinds = texts.flatMap(t => findContacts(String(t || '')));
  if (!kinds.includes('phone') && !kinds.includes('whatsapp')) return '';
  return 'Please remove the phone or WhatsApp number from your description. Customers reach you with the Chat and Call buttons on your page, so deals stay safe on ECLAT CONNECT.';
}

// Words that only introduce a number ("Call or WhatsApp:", "reach us on") go with it
const NUMBER_LEAD =
  /(?:(?:(?:to|call|whatsapp|whats\s?app|watsapp|wa|w\/app|contact|reach|text|sms|dm|chat|message|order|phone|tel|mobile|line|number|no\.?|or|and|me|us|on|via|at|through|with)\b|📞|📱|☎️?)[\s:;,.\-–/&|]*)*[\s:;,.\-–/&|(]*$/i;
const WA_LINK = /\b(?:https?:\/\/)?(?:wa\.me|wa\.link|api\.whatsapp\.com)\/\S*/gi;

/** The text with phone and WhatsApp numbers taken out (and the words that only introduced them).
    `manual` when a number is written in words or broken up, so it cannot be cut out safely. */
export function removeNumbers(text?: string | null): { text: string; changed: boolean; manual: boolean } {
  const src = String(text || '');
  // A WhatsApp link is a number too: handled the same way below
  let out = src.replace(WA_LINK, ' 08000000000 ');
  let phones = hits(out).filter(h => h.kind === 'phone');
  for (let i = phones.length - 1; i >= 0; i--) {
    const h = phones[i];
    const pre = out.slice(0, h.start);
    const post = out.slice(h.end);
    if (/\[\s*$/.test(pre) && /^\s*\]/.test(post)) out = pre.replace(/\[\s*$/, '') + out.slice(h.start, h.end) + post.replace(/^\s*\]/, '');
  }
  phones = hits(out).filter(h => h.kind === 'phone');
  // Nothing to take out: the owner's text is left exactly as written
  if (!phones.length) return { text: src, changed: false, manual: findContacts(src).includes('phone') };
  const MARK = '\u0000';
  for (let i = phones.length - 1; i >= 0; i--) {
    const h = phones[i];
    const before = out.slice(0, h.start);
    // "(08031234567)" in the middle of a sentence: just the brackets and the number
    if (/\(\s*$/.test(before) && /^\s*\)/.test(out.slice(h.end)) && !/[:\n]\s*\(\s*$/.test(before)) {
      out = before.replace(/[ \t]*\(\s*$/, '') + MARK + out.slice(h.end).replace(/^\s*\)/, '');
      continue;
    }
    const lead = before.match(NUMBER_LEAD)?.[0] || '';
    // Keep a sentence that only happens to end in "on" or "at": take the lead-in words only
    // when they are short and contact-like
    const cut = lead.length <= 40 && /call|whats|wa\b|contact|reach|text|sms|dm|chat|message|order|via|phone|tel|mobile|line|number|no\b|[:\-]/i.test(lead) ? lead.length : 0;
    let end = h.end;
    let say = '';
    // "0803… / 0905…": take the joining marks too
    while (end < out.length && /[ \t)/,|&]/.test(out[end])) end++;
    // "Contact us on 0803… for bookings." : the rest of that short contact sentence goes too
    if (cut) {
      const rest = out.slice(end).match(/^[^.!?\n]*[.!?]?/)?.[0] || '';
      const short = rest.trim().split(/\s+/).filter(Boolean).length <= 5;
      PHONE.lastIndex = 0;
      if (short && !PHONE.test(rest)) end += rest.length;
      // A longer sentence keeps its meaning: "Call 0803… for your birthday cakes" becomes
      // "Message us on ECLAT CONNECT for your birthday cakes"
      else if (!short) say = 'Message us on ECLAT CONNECT';
      PHONE.lastIndex = 0;
    }
    const left = before.slice(0, before.length - cut).replace(/[ \t]+$/, '');
    const right = out.slice(end).replace(/^[ \t]+/, '');
    const gap = (a: string, b: string) => (a && b && !/\n$/.test(a) && !/^[\n.,!?;:]/.test(b) ? ' ' : '');
    out = say ? left + gap(left, 'x') + say + gap('x', right) + right : left + MARK + gap(left, right) + right;
  }
  // Lines that held only the number disappear; elsewhere the text stays as the owner wrote it
  out = out
    .split('\n')
    .filter(l => !(l.includes(MARK) && !l.replace(new RegExp(MARK, 'g'), '').trim()))
    .join('\n')
    .replace(new RegExp(MARK, 'g'), '')
    .trim();
  const manual = findContacts(out).includes('phone');
  return { text: out, changed: out !== src.trim(), manual };
}
