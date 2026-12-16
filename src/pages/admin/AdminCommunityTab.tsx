import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Link2, Send, Users, XCircle } from 'lucide-react';
import { Provider } from '../../types';
import { ConfirmDialog } from './adminShared';
import { collapseCopies } from '../../utils/primaryProvider';
import { CommunityKind, communityKind, communityMessage, communityName, communityReady, communityUrl, invitedPhones, sendCommunityInvite, vendorPhone } from './vendorCommunity';
import './followUps.css';

/* Vendor community: invite every approved vendor and artisan to the WhatsApp community.
   New vendors are invited automatically when an admin approves them (Applications to review). */

type Row = { p: Provider; phone: string; invited: boolean };
type Result = { name: string; ok: boolean; note?: string };

const pause = (ms: number) => new Promise(r => setTimeout(r, ms));

export const AdminCommunityTab: React.FC<{
  shops: Provider[];
  /** Admin accounts: their own shops are not invited */
  adminIds?: Set<string>;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}> = ({ shops, adminIds, onToast }) => {
  const [invited, setInvited] = useState<Set<string> | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [sending, setSending] = useState<{ done: number; total: number } | null>(null);
  const [results, setResults] = useState<Result[]>([]);

  const load = () => {
    setInvited(null);
    invitedPhones()
      .then(setInvited)
      .catch(() => setInvited(new Set()));
  };
  useEffect(load, []);

  // One row per owner: approved shops only, spare copies of a shop left out
  const rows: Row[] = useMemo(() => {
    // Approved shops only; not the ones an admin hid, and not admins' own shops
    const approved = collapseCopies(
      shops.filter(s => s.status === 'APPROVED' && (s as any).inactive_reason !== 'ADMIN' && !adminIds?.has(String((s as any).owner_id)))
    ).map(g => g.provider);
    const seen = new Set<string>();
    const out: Row[] = [];
    for (const p of approved) {
      const owner = String((p as any).owner_id || p.id);
      if (seen.has(owner)) continue;
      seen.add(owner);
      const phone = vendorPhone(p);
      out.push({ p, phone, invited: !!phone && !!invited?.has(phone) });
    }
    return out.sort((a, b) => Number(a.invited) - Number(b.invited) || a.p.name.localeCompare(b.p.name));
  }, [shops, invited, adminIds]);

  const toSend = rows.filter(r => r.phone && !r.invited && communityReady(communityKind(r.p)));
  const noPhone = rows.filter(r => !r.phone);
  // One example message of each kind, for the confirm box
  const samples = (['BUSINESS', 'PROFESSIONAL'] as CommunityKind[])
    .map(k => toSend.find(r => communityKind(r.p) === k))
    .filter(Boolean) as Row[];
  const ready = communityReady();

  const sendAll = async () => {
    setConfirm(false);
    const list = toSend;
    const out: Result[] = [];
    setResults([]);
    setSending({ done: 0, total: list.length });
    for (let i = 0; i < list.length; i++) {
      try {
        await sendCommunityInvite(list[i].p);
        out.push({ name: list[i].p.name, ok: true });
      } catch (err: any) {
        out.push({ name: list[i].p.name, ok: false, note: err?.message || 'Could not send' });
      }
      setSending({ done: i + 1, total: list.length });
      setResults([...out]);
      // A short gap between messages, so WhatsApp does not treat them as spam
      if (i < list.length - 1) await pause(1500);
    }
    setSending(null);
    const failed = out.filter(r => !r.ok).length;
    onToast(failed ? `Sent ${out.length - failed} invites. ${failed} could not be sent.` : `Sent the invite to ${out.length} vendors.`, failed ? 'error' : 'success');
    load();
  };

  const sendOne = async (r: Row) => {
    try {
      await sendCommunityInvite(r.p);
      onToast(`Invite sent to ${r.p.name}.`, 'success');
      load();
    } catch (err: any) {
      onToast(err?.message || 'Could not send the invite.', 'error');
    }
  };

  return (
    <div className="fu">
      <section className="vd-card fu-card">
        <div className="fu-card-head">
          <span className="fu-icon" aria-hidden="true">
            <Users size={20} />
          </span>
          <div>
            <h2>The vendor community on WhatsApp</h2>
            <p>
              There are two communities: businesses join the Business Vendors community, and artisans join the Skilled Professionals community. Each
              approved shop gets the right invite on WhatsApp. New ones get it automatically the moment you approve them, and each sees a Join button on
              their dashboard.
            </p>
          </div>
        </div>
        {(['BUSINESS', 'PROFESSIONAL'] as CommunityKind[]).map(k =>
          communityReady(k) ? (
            <p className="fu-note" key={k}>
              <Link2 size={15} aria-hidden="true" /> {communityName(k)}:{' '}
              <a href={communityUrl(k)} target="_blank" rel="noopener noreferrer">
                {communityUrl(k)}
              </a>
            </p>
          ) : (
            <p className="fu-note" key={k}>
              <AlertTriangle size={15} aria-hidden="true" /> The {communityName(k)} link is not set yet, so nothing can be sent to them.
            </p>
          )
        )}
      </section>

      <section className="vd-card fu-card">
        <div className="fu-card-head">
          <span className="fu-icon" aria-hidden="true">
            <Send size={20} />
          </span>
          <div>
            <h2>
              {invited === null ? 'Checking who has the invite…' : `${rows.length - toSend.length - noPhone.length} of ${rows.length} vendors have the invite`}
            </h2>
            <p>
              {toSend.length} still to invite
              {noPhone.length ? `, ${noPhone.length} without a WhatsApp number (call them instead)` : ''}.
            </p>
          </div>
        </div>
        <div className="fu-row">
          <button
            type="button"
            className="vd-btn vd-btn-royal"
            disabled={!ready || invited === null || !toSend.length || !!sending}
            onClick={() => setConfirm(true)}
          >
            <Send size={16} aria-hidden="true" />
            {sending ? `Sending ${sending.done} of ${sending.total}…` : `Send the invite to ${toSend.length} vendor${toSend.length === 1 ? '' : 's'}`}
          </button>
        </div>
        {results.length > 0 && (
          <ul className="fu-results" aria-live="polite">
            {results.map((r, i) => (
              <li key={i}>
                {r.ok ? <CheckCircle2 size={15} aria-hidden="true" /> : <XCircle size={15} aria-hidden="true" />} {r.name}
                {r.ok ? ': sent' : `: ${r.note}`}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="vd-card fu-card">
        <h2 className="fu-list-title">Approved vendors and artisans</h2>
        <ul className="fu-list">
          {rows.map(r => (
            <li key={r.p.id} className="fu-item">
              <div>
                <b>{r.p.name}</b>
                <span className="fu-small">
                  {communityKind(r.p) === 'PROFESSIONAL' ? 'Artisan' : 'Business'}
                  {(r.p as any).owner_name ? ` · ${(r.p as any).owner_name}` : ''}
                  {r.phone ? ` · ${r.phone}` : ' · no WhatsApp number'}
                </span>
              </div>
              {r.invited ? (
                <span className="fu-done">
                  <CheckCircle2 size={15} aria-hidden="true" /> Invited
                </span>
              ) : r.phone ? (
                <button type="button" className="vd-btn vd-btn-outline" disabled={!communityReady(communityKind(r.p)) || !!sending} onClick={() => sendOne(r)}>
                  Send invite
                </button>
              ) : (
                <span className="fu-small">Call them</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      {confirm && toSend[0] && (
        <ConfirmDialog
          title={`Send the community invite to ${toSend.length} vendor${toSend.length === 1 ? '' : 's'}?`}
          text={`Each one gets the message for their kind of shop on WhatsApp, with their own name.\n\n${samples
            .map(r => `${communityKind(r.p) === 'PROFESSIONAL' ? 'ARTISANS' : 'BUSINESSES'} get:\n\n${communityMessage(r.p)}`)
            .join('\n\n----------\n\n')}`}
          confirmLabel="Send the invites"
          onConfirm={sendAll}
          onCancel={() => setConfirm(false)}
        />
      )}
    </div>
  );
};
