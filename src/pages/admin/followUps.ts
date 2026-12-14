/* People who signed up but have not finished their shop or artisan profile.
   Used by the "People to call" page, the menu count and the Today page. */
import { Provider } from '../../types';
import { cleanPhone } from '../../api/client';

export type FollowGroup = 'call' | 'reminders' | 'approved' | 'ready';

export interface FollowUp {
  provider: Provider;
  /** What is still missing, in plain words */
  missing: string[];
  /** Whole days since they signed up */
  daysIn: number;
  /** Days before the account is paused for an unfinished profile */
  daysLeft: number | null;
  group: FollowGroup;
  paused: boolean;
}

export interface CallRecord {
  at: string;
  outcome: CallOutcome;
  note?: string;
}

export type CallOutcome = 'WILL_FINISH' | 'NO_ANSWER' | 'CALL_BACK' | 'WRONG_NUMBER' | 'NOT_INTERESTED';

export const OUTCOMES: { key: CallOutcome; label: string }[] = [
  { key: 'WILL_FINISH', label: 'Spoke to them: they will finish it' },
  { key: 'CALL_BACK', label: 'Asked us to call back later' },
  { key: 'NO_ANSWER', label: 'No answer' },
  { key: 'WRONG_NUMBER', label: 'Wrong number' },
  { key: 'NOT_INTERESTED', label: 'Not interested any more' },
];

export interface Caller {
  name: string;
  phone: string;
}

export interface ReminderSettings {
  enabled: boolean;
  times: string[];
  call_after_days: number;
}

export const DEFAULT_REMINDERS: ReminderSettings = { enabled: true, times: ['06:00', '12:00', '19:00'], call_after_days: 2 };

const CALLER_KEY = 'eclat.admin.caller';
const CALLS_KEY = 'eclat.admin.calls';
const REMIND_KEY = 'eclat.admin.reminders';

const read = <T,>(key: string, fallback: T): T => {
  try {
    const v = localStorage.getItem(key);
    return v ? { ...fallback, ...JSON.parse(v) } : fallback;
  } catch {
    return fallback;
  }
};
const write = (key: string, v: unknown) => {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    // private mode: kept for this visit only
  }
};

export const loadCaller = (): Caller => read<Caller>(CALLER_KEY, { name: '', phone: '' });
export const saveCaller = (c: Caller) => write(CALLER_KEY, c);
export const loadCalls = (): Record<string, CallRecord> => read<Record<string, CallRecord>>(CALLS_KEY, {});
export const saveCalls = (c: Record<string, CallRecord>) => write(CALLS_KEY, c);
export const loadReminderPrefs = (): ReminderSettings => read<ReminderSettings>(REMIND_KEY, DEFAULT_REMINDERS);
export const saveReminderPrefs = (r: ReminderSettings) => write(REMIND_KEY, r);

const DAY = 24 * 60 * 60 * 1000;

export const isToday = (iso?: string) => !!iso && new Date(iso).toDateString() === new Date().toDateString();

/** Sort into: call now, still getting reminders, approved but unfinished, finished and ready to review */
export function followUps(shops: Provider[], callAfterDays: number): FollowUp[] {
  const out: FollowUp[] = [];
  for (const p of shops) {
    if (p.status === 'REJECTED' || (p as any).status === 'DELETED') continue;
    const paused = p.status === 'SUSPENDED' && /INCOMPLETE/i.test(String((p as any).suspended_reason || (p as any).inactive_reason || ''));
    if (p.status === 'SUSPENDED' && !paused) continue;
    const missing = Array.isArray(p.missing_fields) ? p.missing_fields.filter(Boolean).map(String) : [];
    const daysIn = Math.max(0, Math.floor((Date.now() - new Date(p.created_at).getTime()) / DAY));
    const daysLeft = typeof p.days_left === 'number' ? p.days_left : null;
    let group: FollowGroup;
    if (!missing.length) {
      if (p.status === 'PENDING' || p.status === 'MORE_INFO') group = 'ready';
      else continue;
    } else if (p.status === 'APPROVED') group = 'approved';
    else if (paused || daysIn >= callAfterDays) group = 'call';
    else group = 'reminders';
    out.push({ provider: p, missing, daysIn, daysLeft, group, paused });
  }
  // Most urgent first: paused, then the fewest days left, then the longest waiting
  return out.sort((a, b) => Number(b.paused) - Number(a.paused) || (a.daysLeft ?? 99) - (b.daysLeft ?? 99) || b.daysIn - a.daysIn);
}

const kindOf = (p: Provider) => (p.type === 'PROFESSIONAL' ? 'artisan' : 'business');
const days = (n: number) => (n === 0 ? 'today' : n === 1 ? '1 day ago' : `${n} days ago`);

/** One person, written for the caller */
export function callBrief(f: FollowUp): string {
  const p = f.provider;
  const owner = String((p as any).owner_name || '').trim();
  const who = owner && owner.toLowerCase() !== String(p.name || '').trim().toLowerCase() ? `${owner} (${p.name})` : p.name;
  const lines = [
    `*${who}*, ${kindOf(p)}${p.location_area ? `, ${p.location_area}` : ''}`,
    `Phone: ${p.phone || 'not given'}${p.whatsapp && p.whatsapp !== p.phone ? ` · WhatsApp: ${p.whatsapp}` : ''}`,
    `Signed up ${days(f.daysIn)}.${f.paused ? ' Account is paused because the profile was not finished.' : f.daysLeft != null ? ` ${f.daysLeft} day${f.daysLeft === 1 ? '' : 's'} left before the account is paused.` : ''}`,
    'Still missing:',
    ...f.missing.map(m => `- ${m}`),
  ];
  return lines.join('\n');
}

/** The message to the caller: one person or a whole list */
export function callerMessage(callerName: string, list: FollowUp[]): string {
  const hi = `Hello${callerName ? ` ${callerName.split(' ')[0]}` : ''},`;
  const intro =
    list.length === 1
      ? 'please call this person about their ECLAT CONNECT profile:'
      : `please call these ${list.length} people about their ECLAT CONNECT profiles:`;
  const how =
    'Ask them to open frontend.eclatconnect.com, sign in, tap Dashboard and fill in what is missing, so we can approve them. ' +
    'Please tell me how each call went.';
  return [hi, intro, '', list.map(callBrief).join('\n\n'), '', how, 'Thank you.'].join('\n');
}

/** A WhatsApp link that opens a chat with this number, with the message typed in */
export function whatsAppLink(phone: string, text: string): string {
  const n = cleanPhone(phone);
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

export const phoneOk = (phone: string) => /^234[789][01]\d{8}$/.test(cleanPhone(phone));
