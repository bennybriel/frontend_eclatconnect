import { request, cleanPhone } from '../../api/client';
import { Provider } from '../../types';
import { phoneOk } from './followUps';

/* The ECLAT CONNECT WhatsApp communities. There are two:
   - businesses join the Business Vendors community,
   - artisans (skilled professionals) join the Skilled Professionals community.
   Each approved shop is invited to its own one: all at once from the admin page "Vendor community",
   and automatically when an admin approves a new one. Vendors also see a "Join" card on their dashboard.

   The links and the messages are the owner's, word for word (15 December). A link left empty sends nothing,
   and the admin page then says that link is missing. */
export const BUSINESS_COMMUNITY_URL = 'https://chat.whatsapp.com/HmowQSxAcG9LNfczqCZGpU';
export const PROFESSIONAL_COMMUNITY_URL = 'https://chat.whatsapp.com/KTGy9yXn6Gh6c1WzNqassL';

export type CommunityKind = 'BUSINESS' | 'PROFESSIONAL';

/** Artisans are PROFESSIONAL (the API's ARTISAN is read as PROFESSIONAL); everything else is a business */
export const communityKind = (p: Pick<Provider, 'type'> | { type?: string } | null | undefined): CommunityKind => {
  const t = String((p as any)?.type || '').toUpperCase();
  return t === 'PROFESSIONAL' || t === 'ARTISAN' ? 'PROFESSIONAL' : 'BUSINESS';
};

export const communityUrl = (kind: CommunityKind): string => (kind === 'PROFESSIONAL' ? PROFESSIONAL_COMMUNITY_URL : BUSINESS_COMMUNITY_URL);

export const communityName = (kind: CommunityKind): string => (kind === 'PROFESSIONAL' ? 'Skilled Professionals community' : 'Business Vendors community');

const LINK_OK = /^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]{10,}$/;

/** Is the link for this kind of shop set? With no argument: is at least one set? */
export const communityReady = (kind?: CommunityKind): boolean =>
  kind ? LINK_OK.test(communityUrl(kind)) : LINK_OK.test(BUSINESS_COMMUNITY_URL) || LINK_OK.test(PROFESSIONAL_COMMUNITY_URL);

const shopName = (p: Provider): string => String(p.name || '').trim() || String((p as any).owner_name || '').trim() || 'there';

/** The WhatsApp invite, exactly as each shop receives it (the owner's wording) */
export const communityMessage = (p: Provider): string => {
  const kind = communityKind(p);
  const link = communityUrl(kind);
  if (kind === 'PROFESSIONAL') {
    return [
      '*CONGRATULATIONS! YOUR APPLICATION HAS BEEN APPROVED!*',
      `Hello ${shopName(p)},`,
      'We are delighted to inform you that your application as a *Skilled Professional on ECLAT CONNECT* has been successfully reviewed and approved!',
      'Welcome to the ECLAT CONNECT professional network. We are excited to have you on board and look forward to helping you showcase your skills, promote your services, connect with potential customers, and discover new opportunities.',
      'As an approved Skilled Professional, you are invited to join our official Skilled Professionals WhatsApp Community. This community will serve as a channel for important announcements, platform updates, professional opportunities, promotional activities, helpful information, and engagement with other professionals.',
      `*Click the link below to join the community:*\n\n👉${link}`,
      'We encourage you to complete your professional profile, add your services, and upload samples of your work or portfolio where applicable.',
      'Thank you for becoming part of ECLAT CONNECT.',
      '*ECLAT CONNECT – Within Your Reach.*',
    ].join('\n\n');
  }
  return [
    '*CONGRATULATIONS! YOUR BUSINESS HAS BEEN APPROVED!*',
    `Hello ${shopName(p)},`,
    'We are pleased to inform you that your Business Vendor application on *ECLAT CONNECT* has been successfully reviewed and approved!',
    'Welcome to the ECLAT CONNECT business network. We are excited to have your business on our platform and look forward to helping you connect with potential customers, showcase your products, and grow your business.',
    'As an approved Business Vendor, you are invited to join our official Business Vendors WhatsApp Community, where you will receive important announcements, platform updates, promotional opportunities, business tips, and other relevant information.',
    `*Click the link below to join the community:*\n\n${link}`,
    'We encourage you to complete your business profile and upload your available products to make the most of the platform.',
    'Thank you for choosing ECLAT CONNECT.',
    '*ECLAT CONNECT – Within Your Reach.*',
  ].join('\n\n');
};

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
  if (!communityReady(communityKind(p))) throw new Error(`The ${communityName(communityKind(p))} link is not set yet.`);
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
      const text = String(r.content || '');
      const sent = (BUSINESS_COMMUNITY_URL && text.includes(BUSINESS_COMMUNITY_URL)) || (PROFESSIONAL_COMMUNITY_URL && text.includes(PROFESSIONAL_COMMUNITY_URL));
      if (sent && r.status !== 'FAILED') done.add(cleanPhone(String(r.phone || '')));
    }
    // The log may ignore paging and return the same rows again: stop when nothing new comes back
    if (rows.length < 100 || fresh === 0) break;
  }
  return done;
};
