import { Provider } from '../types';
import { isRemote, withoutRemoteLine } from './remote';
import { looksLikePhone, savedRegistrationProblem, splitRegistration } from './registration';

/* Automatic profile check: what stops the team from approving a vendor or artisan.
   Plain rules, not guesswork, so every problem can be explained to the vendor in one line
   and fixed from one field. The admin console uses it to ask for fixes in one tap, and the
   vendor dashboard shows the same list. The backend runs the same rules on submission
   (docs/PROFILE-CHECK-BACKEND.md); keep the two in step. */

export interface ProfileIssue {
  key: string;
  /** fix: blocks approval. tip: worth improving, does not block */
  level: 'fix' | 'tip';
  /** What is wrong, said to the vendor */
  title: string;
  /** What to do about it */
  how: string;
  /** The field in the vendor's profile form */
  fieldId?: string;
  /** An admin read it and accepted it as good enough for this shop */
  accepted?: boolean;
}

/* "Good enough": the rules stay strict for everyone, but an admin who has read a shop can accept
   one of the judgement calls below for that shop (a description that is short but clear, a name
   that is the owner's but is how customers know them, no landmark in a small area). The check
   then stops blocking that shop: no fix request, ECLAT AI treats it as done, and the approval
   records which checks were accepted. Facts the server needs (phone, WhatsApp, email, area,
   photo, numbers in the description) can never be accepted this way. Kept on this device. */
export const OVERLOOKABLE: Record<string, string> = {
  description_short: 'description',
  description: 'description',
  name_is_person: 'shop name',
  name_short: 'shop name',
  landmark: 'landmark',
  category: 'category',
};
const ACCEPT_KEY = 'ec_admin_accepted';
const ACCEPT_EVENT = 'ec-admin-accepted';
const readAccepted = (): Record<string, string[]> => {
  try {
    return JSON.parse(localStorage.getItem(ACCEPT_KEY) || '{}') || {};
  } catch {
    return {};
  }
};
/** The checks an admin accepted as good enough for this shop */
export const acceptedChecks = (providerId?: string): string[] => (providerId ? readAccepted()[providerId] || [] : []);
export function setAccepted(providerId: string, key: string, on: boolean) {
  const all = readAccepted();
  const now = new Set(all[providerId] || []);
  if (on) now.add(key);
  else now.delete(key);
  if (now.size) all[providerId] = [...now];
  else delete all[providerId];
  try {
    localStorage.setItem(ACCEPT_KEY, JSON.stringify(all));
  } catch {
    // private browsing: lasts until the page closes
  }
  window.dispatchEvent(new Event(ACCEPT_EVENT));
}
/** Re-runs a component when an admin accepts or undoes a check */
export const onAcceptedChange = (f: () => void) => {
  window.addEventListener(ACCEPT_EVENT, f);
  return () => window.removeEventListener(ACCEPT_EVENT, f);
};
/** Words for the approval reason, e.g. "description, landmark" */
export const acceptedSummary = (providerId?: string) => [...new Set(acceptedChecks(providerId).map(k => OVERLOOKABLE[k]).filter(Boolean))].join(', ');

/** Text the server adds to a new shop; it does not describe anything */
const FILLER = [/^welcome to my (campus )?(catalog|catalogue|shop|store)/i, /^lorem ipsum/i, /^(test|testing|asdf|qwerty|hello|hi)\b/i];

const norm = (s?: string) =>
  (s || '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const phoneOk = (v?: string) => {
  const d = (v || '').replace(/\D/g, '');
  return /^0[789][01]\d{8}$/.test(d) || /^234[789][01]\d{8}$/.test(d);
};

/** True when the shop name is just the owner's own name (e.g. "Abolarinwa Grace") */
export function nameIsOwnerName(shopName?: string, ownerName?: string): boolean {
  const a = norm(shopName);
  const b = norm(ownerName);
  if (!a || !b) return false;
  if (a === b) return true;
  const ta = a.split(' ');
  const tb = b.split(' ');
  // Same words in another order, or the name is only words from the owner's name
  return ta.length >= 1 && ta.every(w => tb.includes(w)) && ta.length >= Math.min(2, tb.length);
}

/** A description must say what the business does: about two sentences */
export const DESC_MIN_CHARS = 80;
export const DESC_MIN_WORDS = 12;

/** Real words only: emoji, symbols and single letters do not count */
export const descriptionWords = (text?: string) => (text || '').split(/\s+/).filter(w => /[a-z]{2,}/i.test(w)).length;

/** Short shouting or a tagline, e.g. "SHOP SMART. SHOP QUALITY" */
const isSlogan = (t: string) => {
  const letters = t.replace(/[^a-z]/gi, '');
  return letters.length > 0 && letters === letters.toUpperCase() && descriptionWords(t) < 20;
};

export function isFillerDescription(text?: string): boolean {
  const t = (text || '').trim();
  return !t || FILLER.some(r => r.test(t));
}

export function checkProfile(p: Provider & Record<string, any>, ownerName?: string): ProfileIssue[] {
  const out: ProfileIssue[] = [];
  const isArtisan = p.type === 'PROFESSIONAL';
  const owner = ownerName || p.owner_name;
  const name = (p.name || '').trim();
  // The app's "Works online" line is not part of what they wrote about their work
  const desc = withoutRemoteLine(p.description).trim();

  // Name
  if (!name) {
    out.push({ key: 'name', level: 'fix', title: isArtisan ? 'Your work name is missing' : 'Your business name is missing', how: 'Add the name customers know you by.', fieldId: 'vd-p-name' });
  } else if (!isArtisan && nameIsOwnerName(name, owner)) {
    out.push({
      key: 'name_is_person',
      level: 'fix',
      title: 'Your shop is named after you, not your business',
      how: `Change "${name}" to your business or shop name, e.g. "Grace Kitchen". Customers search for shop names.`,
      fieldId: 'vd-p-name',
    });
  } else if (name.length < 3) {
    out.push({ key: 'name_short', level: 'fix', title: 'Your name is too short', how: 'Use your full business name, not initials.', fieldId: 'vd-p-name' });
  }

  // Photo or logo
  if (!p.image_url) {
    out.push({
      key: 'photo',
      level: 'fix',
      title: isArtisan ? 'No photo of you or your work' : 'No logo or shop photo',
      how: isArtisan ? 'Add a clear photo of you or of a job you did.' : 'Add your business logo or a photo of your shop front.',
      fieldId: 'vd-p-photo',
    });
  }

  // Description: we need to know what they really do before approving
  const words = descriptionWords(desc);
  const echoesName = norm(desc).replace(norm(name), '').trim().length < 15;
  if (isFillerDescription(desc)) {
    out.push({
      key: 'description',
      level: 'fix',
      title: 'No real description of your business yet',
      how: isArtisan
        ? 'In 2 or 3 sentences, say what jobs you do, your experience and when you are available.'
        : 'In 2 or 3 sentences, say what you sell, your price range and your opening hours.',
      fieldId: 'vd-p-desc',
    });
  } else if (desc.length < DESC_MIN_CHARS || words < DESC_MIN_WORDS || echoesName || isSlogan(desc)) {
    out.push({
      key: 'description_short',
      level: 'fix',
      title: 'Your description does not tell customers enough',
      how: `Write at least ${DESC_MIN_WORDS} words (about 2 sentences) on ${isArtisan ? 'the jobs you do and your experience' : 'what you sell and who it is for'}. A slogan is not enough.`,
      fieldId: 'vd-p-desc',
    });
  } else {
    if (!/(₦|naira|n\s?\d|\d{3,}|price|from \d|per |cheap|afford)/i.test(desc)) {
      out.push({ key: 'description_price', level: 'tip', title: 'No prices in your description', how: 'Add a price range, e.g. "from ₦1,500".', fieldId: 'vd-p-desc' });
    }
    if (!/(\d{1,2}\s?(am|pm)|open|daily|monday|weekend|available|hours|24\/7|any ?time)/i.test(desc)) {
      out.push({ key: 'description_hours', level: 'tip', title: isArtisan ? 'No availability in your description' : 'No opening hours in your description', how: isArtisan ? 'Say when you can take jobs.' : 'Add your opening days and hours.', fieldId: 'vd-p-desc' });
    }
  }
  if (/(\+?234|0)[789][01]\d{8}|wa\.me|https?:\/\//i.test(desc.replace(/\s/g, ''))) {
    out.push({ key: 'description_contacts', level: 'fix', title: 'Your description has a phone number or link', how: 'Remove it. Customers reach you through chat in the app.', fieldId: 'vd-p-desc' });
  }

  // Category, area, landmark
  if (!(p.category_id || p.category_name || p.category)) {
    out.push(
      p.custom_category
        ? { key: 'category_custom', level: 'tip', title: `Your category "${p.custom_category}" is waiting for our team`, how: 'If one of our categories fits, pick it so customers find you sooner.', fieldId: 'vd-p-category' }
        : { key: 'category', level: 'fix', title: isArtisan ? 'Your main skill is missing' : 'What you sell is missing', how: 'Pick the category that fits best.', fieldId: 'vd-p-category' }
    );
  }
  if (!(p.location_id || p.location_area)) out.push({ key: 'location', level: 'fix', title: 'Your area is missing', how: 'Pick your area so nearby customers find you.', fieldId: 'vd-p-area' });
  // Freelancers who work online meet clients in the chat, so a landmark is only a tip for them
  if (!(p.landmark || '').trim())
    out.push({ key: 'landmark', level: isRemote(p) ? 'tip' : 'fix', title: 'No landmark', how: 'Add a place customers know, e.g. "Opposite LAUTECH second gate".', fieldId: 'vd-p-landmark' });

  // Contacts
  if (!phoneOk(p.phone)) out.push({ key: 'phone', level: 'fix', title: 'Your phone number is missing or wrong', how: 'Use an 11-digit Nigerian number, e.g. 08012345678.', fieldId: 'vd-p-phone' });
  // Required by the server too (missing_fields lists "WhatsApp number")
  if (!phoneOk(p.whatsapp)) out.push({ key: 'whatsapp', level: 'fix', title: 'Your WhatsApp number is missing or wrong', how: 'Add an 11-digit WhatsApp number so we can tell you when a customer messages you.', fieldId: 'vd-p-wa' });

  // Email
  if (Array.isArray(p.missing_fields) && p.missing_fields.some((k: string) => /e-?mail|activat|confirm|verif/i.test(k) && !/whats\s?app/i.test(k))) {
    out.push({ key: 'email', level: 'fix', title: 'Your email is not confirmed', how: 'Open the link we emailed you, or tap Resend on your dashboard.' });
  }

  // CAC or SMEDAN number (a phone number typed in that box is the common slip)
  const regProblem = savedRegistrationProblem(p.cac_number);
  if (regProblem) {
    const reg = splitRegistration(p.cac_number);
    out.push({
      key: 'cac_format',
      level: 'tip',
      title: looksLikePhone(reg.number) ? `Your ${reg.type} number is a phone number` : `Your ${reg.type} number looks wrong`,
      how: regProblem,
      fieldId: 'vd-p-cac',
    });
  } else if (p.cac_number && !p.cac_document_url && !p.cac_verified) {
    const t = splitRegistration(p.cac_number).type;
    out.push({ key: 'cac_photo', level: 'tip', title: `Add a photo of your ${t} certificate`, how: 'It helps our team check your number faster.', fieldId: 'vd-p-cac' });
  }

  // Checks an admin accepted for this shop become suggestions, not blockers
  const ok = acceptedChecks(p.id);
  if (ok.length) return out.map(i => (i.level === 'fix' && OVERLOOKABLE[i.key] && ok.includes(i.key) ? { ...i, level: 'tip', accepted: true } : i));
  return out;
}

export const blockingIssues = (issues: ProfileIssue[]) => issues.filter(i => i.level === 'fix');

/** The message the vendor receives (email and in-app), listing what to fix */
export function fixRequestMessage(p: Provider, issues: ProfileIssue[]): string {
  const fixes = blockingIssues(issues);
  const tips = issues.filter(i => i.level === 'tip');
  const lines = [
    `Hello, thank you for applying to sell on ECLAT CONNECT as ${p.name || 'a vendor'}.`,
    `Before our team can approve your ${p.type === 'PROFESSIONAL' ? 'profile' : 'shop'}, please fix ${fixes.length === 1 ? 'this' : `these ${fixes.length} things`}:`,
    ...fixes.map((i, n) => `${n + 1}. ${i.title}. ${i.how}`),
  ];
  if (tips.length) lines.push('', 'It would also help to:', ...tips.map(i => `- ${i.title}: ${i.how.charAt(0).toLowerCase()}${i.how.slice(1)}`));
  lines.push('', 'Open your dashboard, tap Edit profile, make the changes and save. We will review it again straight away.');
  return lines.join('\n');
}
