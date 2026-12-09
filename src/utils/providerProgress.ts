import { Provider, User } from '../types';
import { hasRegistration } from './registration';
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

/**
 * Turns one entry of the server's missing_fields into an item above. The live server sends
 * labels ("Primary category", "Profile photo or business logo", "WhatsApp number"), older
 * builds sent keys ("category_id", "image_url"); both are matched by keyword. Order matters:
 * WhatsApp before phone, landmark before location, email before name.
 */
export function missingFieldKey(raw: string): RequiredKey | null {
  const k = String(raw || '').toLowerCase();
  if (/whats\s?app/.test(k)) return 'whatsapp';
  if (/e-?mail|activat|confirm|verif/.test(k)) return 'email_confirmed';
  if (/categor|skill/.test(k)) return 'category';
  if (/descri|about|bio/.test(k)) return 'description';
  if (/landmark|address/.test(k)) return 'landmark';
  if (/photo|logo|image|picture/.test(k)) return 'photo';
  if (/phone|mobile/.test(k)) return 'phone';
  if (/area|location|city|town/.test(k)) return 'location';
  if (/name/.test(k)) return 'name';
  return null;
}

export function requiredItems(provider: Provider, user: User | null, isArtisan: boolean): RequiredItem[] {
  const fromBackend = Array.isArray(provider.missing_fields)
    ? new Set(provider.missing_fields.map(missingFieldKey).filter((k): k is RequiredKey => k !== null))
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
  // Done only when both agree: the server still accepts filler text and slogans as a
  // description, so our stricter rule must also pass. The email is the server's call.
  const done = (k: RequiredKey) => {
    const serverOk = fromBackend ? !fromBackend.has(k) : true;
    if (k === 'email_confirmed') return fromBackend ? serverOk : local[k];
    return serverOk && local[k];
  };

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

/**
 * Everything that makes a profile 100%: the items needed for review, plus a CAC or SMEDAN number.
 * The number is not needed to be approved (people can trade without it), but without it a
 * profile shows 90% and cannot get the Verified badge. Existing profiles drop below 100% too.
 */
export function completionItems(provider: Provider, user: User | null, isArtisan: boolean) {
  return [
    ...requiredItems(provider, user, isArtisan),
    {
      key: 'registration' as const,
      label: 'CAC or SMEDAN registration number',
      hint: 'Needed for 100% and the Verified badge',
      fieldId: 'vd-p-cac',
      done: hasRegistration(provider),
    },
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
