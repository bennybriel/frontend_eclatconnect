import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardCheck, ExternalLink, Hourglass, MessageCircle, MessagesSquare, PhoneCall, RefreshCw } from 'lucide-react';
import { ServiceRequest, User } from '../../types';
import { request } from '../../api/client';
import { useChat } from '../../chat/ChatContext';
import { isMet } from '../../utils/requestState';
import { phoneOk, whatsAppLink } from './followUps';
import './followUps.css';

/* Requests taking too long: someone posted what they need, sellers replied, but the request is
   still open days later. The admin asks the person what happened (on WhatsApp, by phone or in the
   app chat), the way the owner checked on the rechargeable fan on 20 December. If they already got
   it, the admin asks them to tap "Found it" so the request joins "Done through ECLAT CONNECT". */

type Group = 'quoted' | 'none' | 'asked';
type Outcome = 'GOT_IT' | 'STILL_LOOKING' | 'NO_ANSWER';
interface Ask { at: string; outcome: Outcome }

const OUTCOMES: { key: Outcome; label: string }[] = [
  { key: 'GOT_IT', label: 'They already got it' },
  { key: 'STILL_LOOKING', label: 'Still looking' },
  { key: 'NO_ANSWER', label: 'No answer yet' },
];

const ASKS_KEY = 'ec_admin_slow_request_asks';
const DAYS_KEY = 'ec_admin_slow_request_days';
const readAsks = (): Record<string, Ask> => {
  try { return JSON.parse(localStorage.getItem(ASKS_KEY) || '{}'); } catch { return {}; }
};

const daysSince = (iso?: string) => {
  const t = iso ? Date.parse(iso) : NaN;
  return Number.isFinite(t) ? Math.floor((Date.now() - t) / 86400000) : 0;
};
const ago = (iso?: string) => {
  const d = daysSince(iso);
  return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};

/** Who posted it, from what the server sends (and the admin users list when only an id comes) */
function posterOf(r: any, users: User[]) {
  const id: string | undefined = r.customer_id || r.user_id || r.owner_id || r.posted_by;
  const u = id ? users.find(x => x.id === id) : undefined;
  const name: string = r.customer_name || r.user_name || r.owner_name || r.posted_by_name || u?.name || '';
  const phone: string = r.customer_phone || r.user_phone || r.contact_phone || r.whatsapp || u?.phone || '';
  return { id, name, phone };
}

function askMessage(name: string, r: ServiceRequest): string {
  const first = name ? name.trim().split(/\s+/)[0] : '';
  const replies = r.response_count || 0;
  return [
    `Hello${first ? ` ${first}` : ''}, this is ECLAT CONNECT.`,
    `You posted a request for "${r.title}"${replies ? ` and ${replies} ${replies === 1 ? 'seller has' : 'sellers have'} replied` : ''}.`,
    'Have you gotten what you needed? If yes, please open My requests and tap "Found it", so others can see it worked.',
    'If not, tell us what you are still looking for and we will help you find it.',
    'Thank you.',
  ].join('\n');
}

interface Props {
  users: User[];
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const AdminSlowRequestsTab: React.FC<Props> = ({ users, onToast }) => {
  const { openChat } = useChat();
  const [items, setItems] = useState<ServiceRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [days, setDays] = useState<number>(() => Number(localStorage.getItem(DAYS_KEY)) || 3);
  const [group, setGroup] = useState<Group>('quoted');
  const [asks, setAsks] = useState<Record<string, Ask>>(readAsks);
  const [marking, setMarking] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setFailed(false);
    try {
      const data = await request<any>('/public/requests?status=ALL');
      const list = Array.isArray(data) ? data : data?.data || data?.items || [];
      setItems(list.filter((r: ServiceRequest) => r.request_type !== 'PREOWNED_SALE'));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);

  const pickDays = (d: number) => {
    setDays(d);
    localStorage.setItem(DAYS_KEY, String(d));
  };
  const mark = (id: string, outcome: Outcome) => {
    const next = { ...asks, [id]: { at: new Date().toISOString(), outcome } };
    setAsks(next);
    localStorage.setItem(ASKS_KEY, JSON.stringify(next));
    setMarking(null);
    onToast(outcome === 'GOT_IT' ? 'Saved. Ask them to tap "Found it" so it shows as done on the board.' : 'Saved.', 'success');
  };

  const slow = useMemo(
    () => items.filter(r => !isMet(r) && String(r.status || '').toUpperCase() === 'OPEN' && daysSince(r.created_at) >= days)
      .sort((a, b) => (b.response_count || 0) - (a.response_count || 0) || Date.parse(a.created_at) - Date.parse(b.created_at)),
    [items, days],
  );
  const lists: Record<Group, ServiceRequest[]> = {
    quoted: slow.filter(r => (r.response_count || 0) > 0 && !asks[r.id]),
    none: slow.filter(r => !(r.response_count || 0) && !asks[r.id]),
    asked: slow.filter(r => asks[r.id]),
  };
  const GROUPS: { key: Group; label: string; help: string }[] = [
    { key: 'quoted', label: 'Replied but still open', help: `Sellers replied, but the request is still open after ${days} days. Ask the person if they got it.` },
    { key: 'none', label: 'No replies yet', help: `Nobody has replied in ${days} days. Find a seller for them, or ask what they need.` },
    { key: 'asked', label: 'Already asked', help: 'Requests you have checked on, with what they said.' },
  ];
  const shown = lists[group];
  const noContact = shown.some(r => !posterOf(r, users).phone);

  return (
    <div className="fu">
      <section className="vd-card">
        <div className="fu-card-head">
          <span className="fu-icon" aria-hidden="true"><Hourglass size={18} /></span>
          <div>
            <h2>Requests taking too long</h2>
            <p className="fu-small">Open requests older than</p>
          </div>
        </div>
        <div className="fu-days" role="group" aria-label="How many days before a request counts as slow">
          {[2, 3, 5, 7].map(d => (
            <button key={d} type="button" className={`fu-outcome${days === d ? ' is-on' : ''}`} aria-pressed={days === d} onClick={() => pickDays(d)}>
              {d} days
            </button>
          ))}
          <button type="button" className="vd-btn vd-btn-ghost" onClick={load} disabled={loading}>
            <RefreshCw size={15} aria-hidden="true" /> Refresh
          </button>
        </div>
      </section>

      <div className="fu-tabs" role="tablist" aria-label="Lists">
        {GROUPS.map(g => (
          <button
            key={g.key}
            type="button"
            role="tab"
            aria-selected={group === g.key}
            className={`fu-tab${group === g.key ? ' is-on' : ''}${g.key === 'quoted' && lists.quoted.length ? ' is-hot' : ''}`}
            onClick={() => setGroup(g.key)}
          >
            {g.label}
            <span className="fu-count">{lists[g.key].length}</span>
          </button>
        ))}
      </div>
      <p className="fu-help">{GROUPS.find(g => g.key === group)?.help}</p>
      {noContact && group !== 'asked' && (
        <p className="fu-note">
          Some phone numbers are missing because the server does not send who posted a request yet. Use Chat in the app where it shows, and ask the developer to add the poster's name and phone for admins.
        </p>
      )}

      {loading ? (
        <section className="vd-card fu-empty"><p>Loading requests...</p></section>
      ) : failed ? (
        <section className="vd-card fu-empty">
          <h2>Could not load requests</h2>
          <p>Check the connection and tap Refresh.</p>
        </section>
      ) : shown.length === 0 ? (
        <section className="vd-card fu-empty">
          <CheckCircle2 size={28} aria-hidden="true" />
          <h2>Nothing here</h2>
          <p>{group === 'asked' ? 'You have not checked on any request yet.' : 'No request is waiting too long right now.'}</p>
        </section>
      ) : (
        <ul className="fu-list">
          {shown.map(r => {
            const who = posterOf(r, users);
            const ask = asks[r.id];
            const replies = r.response_count || 0;
            const area = (r as any).location_area || (r as any).location?.area || '';
            const canWhatsApp = Boolean(who.phone && phoneOk(who.phone));
            return (
              <li key={r.id} className="vd-card fu-person">
                <div className="fu-person-head">
                  <span className="fu-icon" aria-hidden="true"><Hourglass size={18} /></span>
                  <div className="fu-person-name">
                    <h3>{r.title}</h3>
                    <p>
                      {who.name || 'Poster not shown by the server'}
                      {who.phone ? ` · ${who.phone}` : ''}
                      {area ? ` · ${area}` : ''}
                    </p>
                  </div>
                </div>
                <p className="fu-when">
                  Posted {ago(r.created_at)} ({daysSince(r.created_at)} days open).{' '}
                  <b className={replies ? 'fu-bad' : ''}>
                    {replies ? `${replies} ${replies === 1 ? 'seller' : 'sellers'} replied` : 'No replies yet'}
                  </b>
                </p>
                {ask && (
                  <p className="fu-called">
                    <ClipboardCheck size={14} aria-hidden="true" /> Asked {ago(ask.at)}: {OUTCOMES.find(o => o.key === ask.outcome)?.label.toLowerCase()}
                  </p>
                )}
                <div className="fu-actions">
                  {canWhatsApp && (
                    <a className="vd-btn vd-btn-royal" href={whatsAppLink(who.phone, askMessage(who.name, r))} target="_blank" rel="noopener noreferrer">
                      <MessageCircle size={15} aria-hidden="true" /> Ask on WhatsApp
                    </a>
                  )}
                  {who.id && (
                    <button
                      type="button"
                      className={`vd-btn ${canWhatsApp ? 'vd-btn-outline' : 'vd-btn-royal'}`}
                      onClick={() => openChat({ about_type: 'REQUEST', about_id: r.id, recipient_id: who.id } as any, { onToast })}
                    >
                      <MessagesSquare size={15} aria-hidden="true" /> Chat in the app
                    </button>
                  )}
                  {who.phone && (
                    <a className="vd-btn vd-btn-outline" href={`tel:${who.phone}`}>
                      <PhoneCall size={15} aria-hidden="true" /> Call
                    </a>
                  )}
                  <button type="button" className="vd-btn vd-btn-outline" onClick={() => setMarking(marking === r.id ? null : r.id)} aria-expanded={marking === r.id}>
                    <ClipboardCheck size={15} aria-hidden="true" /> What did they say?
                  </button>
                  <a className="vd-btn vd-btn-ghost" href={`/requests?open=${encodeURIComponent(r.id)}`} target="_blank" rel="noopener noreferrer">
                    <ExternalLink size={15} aria-hidden="true" /> Open
                  </a>
                </div>
                {marking === r.id && (
                  <div className="fu-outcomes" role="group" aria-label="What did they say?">
                    {OUTCOMES.map(o => (
                      <button key={o.key} type="button" className="fu-outcome" onClick={() => mark(r.id, o.key)}>{o.label}</button>
                    ))}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
