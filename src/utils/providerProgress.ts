import { Provider, User } from '../types';
import { DESC_MIN_CHARS, DESC_MIN_WORDS, descriptionWords, isFillerDescription } from './profileQuality';

/* The onboarding rule for vendors and artisans: a profile only goes to review once
   these nine items are filled, and an incomplete profile is suspended 14 days after
   sign-up. The backend sends missing_fields, deadline_at and days_left; until it does,
   the same list is worked out here from the profile itself. */

export const PROFILE_DEADLINE_DAYS = 14;
export const SUPPORT_EMAIL = 'support@eclatconnect.com';
/** Support's WhatsApp number in international form (e.g. 2348012345678). Empty hides the WhatsApp button. */
export const SUPPORT_WHATSAPP = '2348105148246';

export type RequiredKey =
  | 'name'
  | 'category'
  | 'description'
  | 'phone'
  | 'whatsapp'
  | 'location'
  | 'landmark'
  | 'photo'
  | 'email_confirmed';

export interface RequiredItem {
  key: RequiredKey;
  label: string;
  /** Why it matters, in a few words */
  hint: string;
  /** The field in the profile form that fixes it (none for the email) */
  fieldId?: string;
  done: boolean;
}

const phoneOk = (v?: string) => {
  const d = (v || '').replace(/\D/g, '');
  return /^0[789][01]\d{8}$/.test(d) || /^234[789][01]\d{8}$/.test(d);
};

// Backend field keys mapped to the items above
const BACKEND_KEYS: Record<string, RequiredKey> = {
  name: 'name',
  business_name: 'name',
  category: 'category',
  category_id: 'category',
  custom_category: 'category',
  description: 'description',
  phone: 'phone',
  whatsapp: 'whatsapp',
  location: 'location',
  location_id: 'location',
  landmark: 'landmark',
  image: 'photo',
  image_url: 'photo',
  photo: 'photo',
  email: 'email_confirmed',
  email_confirmed: 'email_confirmed',
  activated: 'email_confirmed',
};

export function requiredItems(provider: Provider, user: User | null, isArtisan: boolean): RequiredItem[] {
  const fromBackend = Array.isArray(provider.missing_fields)
    ? new Set(provider.missing_fields.map(k => BACKEND_KEYS[k] || (k as RequiredKey)))
    : null;
  const local: Record<RequiredKey, boolean> = {
    name: Boolean((provider.name || '').trim()),
    category: Boolean(provider.category_id || provider.custom_category || provider.category_name || provider.category),
    description: (provider.description || '').trim().length >= DESC_MIN_CHARS && descriptionWords(provider.description) >= DESC_MIN_WORDS && !isFillerDescription(provider.description),
    phone: phoneOk(provider.phone),
    whatsapp: phoneOk(provider.whatsapp),
    location: Boolean(provider.location_id || provider.location_area),
    landmark: Boolean((provider.landmark || '').trim()),
    photo: Boolean(provider.image_url),
    // Unknown counts as confirmed: only the backend or an explicit false says otherwise
    email_confirmed: user?.activated !== false,
  };
  const done = (k: RequiredKey) => (fromBackend ? !fromBackend.has(k) : local[k]);

  return [
    { key: 'name', label: isArtisan ? 'Your name or work name' : 'Shop name', hint: 'What customers search for', fieldId: 'vd-p-name', done: done('name') },
    { key: 'category', label: isArtisan ? 'Your main skill' : 'What you sell', hint: 'So the right customers find you', fieldId: 'vd-p-category', done: done('category') },
    { key: 'description', label: 'A description of your business (2 sentences or more)', hint: isArtisan ? 'Your experience and the jobs you do' : 'What you sell and when you open', fieldId: 'vd-p-desc', done: done('description') },
    { key: 'phone', label: 'Phone number', hint: 'A Nigerian number customers can call', fieldId: 'vd-p-phone', done: done('phone') },
    { key: 'whatsapp', label: 'WhatsApp number', hint: 'For alerts when customers message you', fieldId: 'vd-p-wa', done: done('whatsapp') },
    { key: 'location', label: 'Your area', hint: 'Customers filter by area', fieldId: 'vd-p-area', done: done('location') },
    { key: 'landmark', label: 'A landmark customers know', hint: 'e.g. Opposite LAUTECH second gate', fieldId: 'vd-p-landmark', done: done('landmark') },
    { key: 'photo', label: isArtisan ? 'A photo of you or your work' : 'A photo of your shop front', hint: 'Real photos build trust', fieldId: 'vd-p-photo', done: done('photo') },
    { key: 'email_confirmed', label: 'Confirm your email', hint: 'Open the link we emailed you', done: done('email_confirmed') },
  ];
}

/** Whole days left before an incomplete profile is suspended, or null when unknown */
export function daysLeft(provider: Provider): number | null {
  if (typeof provider.days_left === 'number' && Number.isFinite(provider.days_left)) return Math.max(0, Math.floor(provider.days_left));
  const deadline = deadlineDate(provider);
  if (!deadline) return null;
  return Math.max(0, Math.ceil((deadline.getTime() - Date.now()) / 86400000));
}

export function deadlineDate(provider: Provider): Date | null {
  const raw = provider.deadline_at
    ? new Date(provider.deadline_at)
    : provider.created_at
      ? new Date(new Date(provider.created_at).getTime() + PROFILE_DEADLINE_DAYS * 86400000)
      : null;
  return raw && Number.isFinite(raw.getTime()) ? raw : null;
}

export const formatDeadline = (d: Date) =>
  d.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Africa/Lagos' });

/** Signed up, profile not yet complete: the red banner and checklist apply */
export const isDraft = (p?: Provider | null) => p?.status === 'DRAFT';

/**
 * The red banner and checklist apply: DRAFT, or (until the backend uses DRAFT) a PENDING
 * profile that is still missing a required item. With the new backend a PENDING profile is
 * always complete, so this only changes what people see on today's backend.
 */
export function needsCompletion(p: Provider | null | undefined, user: User | null): boolean {
  if (!p) return false;
  if (p.status === 'DRAFT') return true;
  if (p.status !== 'PENDING') return false;
  return requiredItems(p, user, p.type === 'PROFESSIONAL').some(r => !r.done);
}

/** Suspended for missing the 14-day deadline: only the suspended screen is shown */
export const isSuspendedIncomplete = (p?: Provider | null) =>
  p?.status === 'SUSPENDED' && (p.suspended_reason || '').toUpperCase() === 'INCOMPLETE_PROFILE';
