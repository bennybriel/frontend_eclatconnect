import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronUp, MessagesSquare, Phone, XCircle, HelpCircle } from 'lucide-react';
import { request } from '../../api/client';
import { DealCheck } from '../../points/api';
import { dateTime } from './adminShared';

/* Is this deal real? The signs a staged deal leaves, side by side, plus the chat itself.
   - From the server (deal.evidence): same phone, same internet, invited each other, the pair's
     earlier deals, the listing's age and price, old or reused photos, confirmed phones.
   - Worked out here from the chat: how many messages each person sent, over how long, whether
     they talked about price, place or time, and how soon after the chat began the deal came.
   Reading the chat uses GET /admin/conversations/{id}/messages (the server must allow it for chats
   with a deal under review; every view is in the audit log). */

interface Msg {
  id: string;
  sender_id?: string;
  sender_name?: string;
  body?: string;
  kind?: string;
  files?: { url: string; type?: string }[];
  created_at?: string;
}

type Sign = { ok: boolean | null; text: string };

const listOf = (res: any): Msg[] => (Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : Array.isArray(res?.content) ? res.content : []);
const mins = (a?: string, b?: string) => (a && b ? Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000) : null);
const span = (m: number) => {
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.round(m / 60)} h`;
  const d = Math.round(m / 1440);
  return `${d} ${d === 1 ? 'day' : 'days'}`;
};

/** Signs from the chat itself */
function chatSigns(d: DealCheck, msgs: Msg[]): Sign[] {
  const before = d.created_at ? msgs.filter(m => !m.created_at || new Date(m.created_at) <= new Date(d.created_at!)) : msgs;
  const people = new Map<string, number>();
  before.forEach(m => {
    if (m.kind === 'CALL' || m.kind === 'SYSTEM') return;
    const k = m.sender_id || m.sender_name || '?';
    people.set(k, (people.get(k) || 0) + 1);
  });
  const counts = [...people.values()].sort((a, b) => a - b);
  const fewest = counts.length >= 2 ? counts[0] : 0;
  const talk = before.map(m => (m.body || '').toLowerCase()).join(' ');
  const amount = d.buyer.amount || d.seller.amount;
  const priceTalk = /₦|naira|\bk\b|price|how much|last price|\d{3,}/.test(talk) || (amount ? talk.includes(String(amount)) : false);
  const placeTalk = /where|gate|hostel|under g|adenike|stadium|aroje|meet|come|deliver|address|location|shop/.test(talk);
  const minutes = before.length ? mins(before[0].created_at, d.created_at || before[before.length - 1].created_at) : null;
  return [
    { ok: counts.length >= 2 && fewest >= 4, text: counts.length < 2 ? 'Only one person wrote in this chat before the deal' : `Messages before the deal: ${counts.join(' and ')} (each should have at least 4)` },
    { ok: minutes === null ? null : minutes >= 30, text: minutes === null ? 'Chat length unknown' : `Chat to deal: ${span(minutes)} (real deals usually take 30 min or more)` },
    { ok: priceTalk, text: priceTalk ? 'They talked about the price' : 'No talk about price' },
    { ok: placeTalk, text: placeTalk ? 'They talked about where or how to meet or deliver' : 'No talk about meeting or delivery' },
  ];
}

/** Signs the server sends */
function serverSigns(d: DealCheck): Sign[] {
  const e = d.evidence || {};
  const out: Sign[] = [];
  const a = d.buyer.amount;
  const b = d.seller.amount;
  if (typeof a === 'number' && typeof b === 'number') {
    const diff = Math.round((Math.abs(a - b) / Math.max(a, b, 1)) * 100);
    out.push({ ok: diff <= 10, text: diff === 0 ? 'Both said the same amount' : `The amounts differ by ${diff}%` });
  }
  if (typeof e.listing_price === 'number' && (a || b)) {
    const paid = (a || b) as number;
    const off = Math.round((Math.abs(paid - e.listing_price) / Math.max(e.listing_price, 1)) * 100);
    out.push({ ok: off <= 50, text: `Paid ₦${paid.toLocaleString()} for a listing priced ₦${e.listing_price.toLocaleString()}` });
  }
  if (e.same_device !== undefined) out.push({ ok: !e.same_device, text: e.same_device ? 'Both confirmed from the SAME phone' : 'Confirmed from two different phones' });
  if (e.same_ip !== undefined) out.push({ ok: !e.same_ip, text: e.same_ip ? 'Both use the same internet connection most of the time' : 'Different internet connections' });
  if (e.referred_each_other) out.push({ ok: false, text: 'One invited the other to ECLAT CONNECT' });
  if (typeof e.pair_deals_90d === 'number') out.push({ ok: e.pair_deals_90d === 0, text: e.pair_deals_90d ? `These two already did ${e.pair_deals_90d} deal${e.pair_deals_90d === 1 ? '' : 's'} together in 90 days` : 'First deal between these two' });
  if (typeof e.listing_age_hours === 'number') out.push({ ok: e.listing_age_hours >= 24, text: `The listing was up ${span(e.listing_age_hours * 60)} before the deal` });
  if (typeof e.oldest_photo_minutes === 'number') out.push({ ok: e.oldest_photo_minutes <= 60 * 24 * 3, text: `Oldest proof photo was taken ${span(e.oldest_photo_minutes)} before it was sent` });
  if (e.photo_reused !== undefined) out.push({ ok: !e.photo_reused, text: e.photo_reused ? 'A proof photo was used before' : 'Proof photos are new' });
  if (e.phones_verified !== undefined) out.push({ ok: e.phones_verified, text: e.phones_verified ? 'Both phone numbers are confirmed' : 'A phone number is not confirmed' });
  return out;
}

const SignRow: React.FC<{ s: Sign }> = ({ s }) => (
  <li className={s.ok === null ? 'is-unknown' : s.ok ? 'is-good' : 'is-bad'}>
    {s.ok === null ? <HelpCircle size={15} aria-hidden="true" /> : s.ok ? <CheckCircle2 size={15} aria-hidden="true" /> : <XCircle size={15} aria-hidden="true" />}
    <span>{s.text}</span>
  </li>
);

export const DealEvidencePanel: React.FC<{ deal: DealCheck }> = ({ deal }) => {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[] | 'loading' | { error: string } | null>(null);
  const fromServer = serverSigns(deal);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next || msgs) return;
    setMsgs('loading');
    try {
      const list = listOf(await request(`/admin/conversations/${encodeURIComponent(deal.conversation_id)}/messages?limit=200`));
      list.sort((a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime());
      setMsgs(list);
    } catch (err: any) {
      setMsgs({
        error:
          err?.status === 403 || err?.status === 404
            ? 'The server only opens reported chats for admins. Opening chats with a deal under review is in the backend note.'
            : err?.message || 'Could not open this chat.',
      });
    }
  };

  const fromChat = Array.isArray(msgs) ? chatSigns(deal, msgs) : [];
  const all = [...fromServer, ...fromChat];
  const bad = all.filter(s => s.ok === false).length;

  return (
    <div className="adm-dev">
      {fromServer.length > 0 && (
        <ul className="adm-dev-signs" aria-label="Signs from the server">
          {fromServer.map(s => (
            <SignRow key={s.text} s={s} />
          ))}
        </ul>
      )}

      <button type="button" className="vd-btn vd-btn-outline adm-dev-toggle" onClick={toggle} aria-expanded={open}>
        <MessagesSquare size={15} aria-hidden="true" /> {open ? 'Hide the chat' : 'Read the chat and check'} {open ? <ChevronUp size={15} aria-hidden="true" /> : <ChevronDown size={15} aria-hidden="true" />}
      </button>

      {open && (
        <div className="adm-dev-body">
          {msgs === 'loading' && <p className="adm-amb-muted">Opening the chat…</p>}
          {msgs && !Array.isArray(msgs) && msgs !== 'loading' && <p className="adm-ma-alert is-bad">{msgs.error}</p>}
          {Array.isArray(msgs) && (
            <>
              <ul className="adm-dev-signs" aria-label="Signs from the chat">
                {fromChat.map(s => (
                  <SignRow key={s.text} s={s} />
                ))}
              </ul>
              <p className={`adm-dev-sum${bad >= 3 ? ' is-bad' : bad ? ' is-mid' : ' is-good'}`}>
                {bad === 0 ? 'Nothing looks staged.' : `${bad} warning sign${bad === 1 ? '' : 's'}.`} Before approving a large or doubtful deal, phone each person on their own and ask what was sold, the price, and where they met. Staged deals rarely tell the same story.
              </p>
              <div className="adm-dev-calls">
                {deal.buyer.phone && (
                  <a className="vd-btn vd-btn-outline" href={`tel:${deal.buyer.phone}`}>
                    <Phone size={14} aria-hidden="true" /> Call buyer
                  </a>
                )}
                {deal.seller.phone && (
                  <a className="vd-btn vd-btn-outline" href={`tel:${deal.seller.phone}`}>
                    <Phone size={14} aria-hidden="true" /> Call seller
                  </a>
                )}
              </div>
              <ol className="adm-dev-thread">
                {msgs.length === 0 && <li className="adm-amb-muted">This chat has no messages.</li>}
                {msgs.map(m => {
                  const after = deal.created_at && m.created_at && new Date(m.created_at) > new Date(deal.created_at);
                  return (
                    <li key={m.id} className={after ? 'is-after' : ''}>
                      <b>{m.sender_name || 'Member'}</b> <small>{m.created_at ? dateTime(m.created_at) : ''}</small>
                      <p>{m.body || (m.files?.length ? `${m.files.length} file${m.files.length === 1 ? '' : 's'}` : m.kind === 'AUDIO' ? 'Voice note' : m.kind || '')}</p>
                    </li>
                  );
                })}
              </ol>
            </>
          )}
        </div>
      )}
    </div>
  );
};
