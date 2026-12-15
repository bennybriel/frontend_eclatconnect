import { request, cleanPhone } from '../../api/client';
import { Provider } from '../../types';
import { phoneOk } from './followUps';

/* The ECLAT CONNECT vendor community on WhatsApp.
   Every approved vendor and artisan is invited: all at once from the admin page "Vendor community",
   and automatically when an admin approves a new one. Vendors also see a "Join" card on their dashboard.

   The invite link is set here once (it is the same for everyone). Leave it empty and nothing is sent:
   the admin page then says the link is missing. */
export const VENDOR_COMMUNITY_URL = '';

export const communityReady = (): boolean => /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{10,}$/.test(VENDOR_COMMUNITY_URL);

const firstName = (p: Provider): string => {
  const owner = String((p as any).owner_name || '').trim().split(/\s+/)[0];
  return owner || String(p.name || '').trim();
};

/** The WhatsApp invite, exactly as each vendor receives it */
export const communityMessage = (p: Provider): string =>
  `Hello ${firstName(p)}, this is the ECLAT CONNECT team.\n\n` +
  `We have opened a WhatsApp community for all our vendors and artisans. Join it here:\n${VENDOR_COMMUNITY_URL}\n\n` +
  `In the community you can:\n` +
  `- tell us straight away when something is not working, and get help\n` +
  `- hear our announcements first\n` +
  `- share ideas with us and with other sellers\n\n` +
  `Tap the link to join. See you inside.`;

export const vendorPhone = (p: Provider): string => {
  const raw = String((p as any).whatsapp || p.phone || '');
  return phoneOk(raw) ? cleanPhone(raw) : '';
};

// Who was invited, kept on this device as well: the server's WhatsApp history only shows the
// latest 100 messages, so older invites drop out of it
const SENT_KEY = 'eclat.communityInvites';
type SentLog = Record<string, string>; // phone -> ISO time sent
export const loadSent = (): SentLog => {
  try {
    return JSON.parse(localStorage.getItem(SENT_KEY) || '{}') || {};
  } catch {
    return {};
  }
};
const markSent = (phone: string) => {
  const log = loadSent();
  log[phone] = new Date().toISOString();
  localStorage.setItem(SENT_KEY, JSON.stringify(log));
};

/** Send one vendor the invite on WhatsApp (the same admin route as "WhatsApp messages") */
export const sendCommunityInvite = async (p: Provider): Promise<void> => {
  if (!communityReady()) throw new Error('The community link is not set yet.');
  const phone = vendorPhone(p);
  if (!phone) throw new Error(`${p.name} has no valid WhatsApp number.`);
  await request('/admin/whatsapp/send', 'POST', { phone, message: communityMessage(p) });
  markSent(phone);
};

/** Phone numbers that have already received the invite, read from the WhatsApp history */
export const invitedPhones = async (): Promise<Set<string>> => {
  const done = new Set<string>(Object.keys(loadSent()));
  if (!communityReady()) return done;
  const seen = new Set<string>();
  for (let page = 0; page < 20; page++) {
    const d: any = await request(`/admin/whatsapp-logs?size=100&page=${page}`);
    const rows: any[] = Array.isArray(d) ? d : d?.content || d?.items || [];
    let fresh = 0;
    for (const r of rows) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      fresh++;
      if (String(r.content || '').includes(VENDOR_COMMUNITY_URL) && r.status !== 'FAILED') done.add(cleanPhone(String(r.phone || '')));
    }
    // The log may ignore paging and return the same rows again: stop when nothing new comes back
    if (rows.length < 100 || fresh === 0) break;
  }
  return done;
};
