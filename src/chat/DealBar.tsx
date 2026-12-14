import { deviceId } from '../utils/deviceId';
import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, CheckCircle2, Clock, Handshake, Hourglass, ShieldAlert, ShieldCheck, Sparkles, X } from 'lucide-react';
import { request } from '../api/client';
import { announcePointsChanged } from '../points/api';
import { chatApi } from './api';
import { Conversation, DealProof, DealState } from './types';
import './dealBar.css';

/* "We completed this deal". There is no payment in the app, so a deal counts only when:
   1. both people confirm it, each with a photo as proof (the item received, the handover,
      or the payment receipt) and the amount;
   2. the server's checks pass (amounts match, proof photos are new, the chat is real, the
      accounts are not linked, limits are respected; see docs/POINTS-BACKEND.md section 3);
   3. the hold period ends. Until then the points are "on hold" and cannot be spent.
   Anything that looks wrong goes to the admin's Deal checks queue. Hidden until the server
   sends `deal` on the conversation.
   Deals can repeat (11 December): the same two people can close as many deals as they like, in
   the same chat, any day. Once a deal is finished (confirmed, checked or turned down), the bar
   offers "Record another deal". Limits only ever apply to the points, never to the deals. */

interface Props {
  conv: Conversation;
  onChange: (deal: DealState) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const MAX_MB = 25; // shrunk to about 300 KB before upload

export const DealBar: React.FC<Props> = ({ conv, onChange, onToast }) => {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const deal = conv.deal;
  if (!deal || conv.blocked || conv.blocked_by_other) return null;
  const first = conv.other.name.split(' ')[0];
  const pts = deal.points ? `+${deal.points.toLocaleString()} CP` : '';

  const undo = async () => {
    setBusy(true);
    try {
      const r = await request<{ deal?: DealState }>(`/conversations/${encodeURIComponent(conv.id)}/deal/undo`, 'POST', {});
      onChange(r?.deal || { ...deal, status: 'NONE' });
    } catch (err: any) {
      onToast(err?.message || 'Could not undo. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const confirmed = (next: DealState) => {
    onChange(next);
    setOpen(false);
    if (next.status === 'CONFIRMED') {
      onToast(next.points_status === 'RELEASED' ? `Deal confirmed. ${pts} added.` : 'Deal confirmed by both. Your points are on hold while we check it.', 'success');
      announcePointsChanged();
    } else onToast(`Sent. ${first} needs to confirm too, with their own proof.`, 'success');
  };

  // A finished deal never blocks the next one with the same person
  const another = (
    <button type="button" className="ch-deal-btn is-ghost" onClick={() => setOpen(true)}>
      Record another deal
    </button>
  );

  let bar: React.ReactNode;
  if (deal.status === 'REJECTED')
    bar = (
      <div className="ch-deal is-bad" role="status">
        <ShieldAlert size={18} aria-hidden="true" />
        <p>
          <strong>This deal did not pass our checks</strong>
          <span>{deal.note || 'No points were given. Contact support if you think this is a mistake.'}</span>
        </p>
        {another}
      </div>
    );
  else if (deal.status === 'UNDER_REVIEW')
    bar = (
      <div className="ch-deal is-wait" role="status">
        <ShieldCheck size={18} aria-hidden="true" />
        <p>
          <strong>Our team is checking this deal</strong>
          <span>Points come once the check is done. This usually takes a day or two.</span>
        </p>
        {another}
      </div>
    );
  else if (deal.status === 'CONFIRMED')
    bar = (
      <div className="ch-deal is-done" role="status">
        <CheckCircle2 size={18} aria-hidden="true" />
        <p>
          <strong>
            Deal confirmed by both{pts ? ` · ${pts}` : ''}
          </strong>
          <span>
            {deal.points_status === 'HELD'
              ? `Points on hold until ${deal.release_at ? new Date(deal.release_at).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) : 'the check is done'}, then you can use them.`
              : deal.deals_count && deal.deals_count > 1
                ? `${deal.deals_count} deals together in this chat. Thanks for keeping it on ECLAT CONNECT.`
                : 'Thanks for keeping it on ECLAT CONNECT.'}
          </span>
        </p>
        {another}
      </div>
    );
  else if (deal.status === 'I_CONFIRMED')
    bar = (
      <div className="ch-deal is-wait">
        <Hourglass size={18} aria-hidden="true" />
        <p>
          <strong>You sent your proof</strong>
          <span>Waiting for {first} to confirm with theirs.</span>
        </p>
        <button type="button" className="ch-deal-btn is-ghost" onClick={undo} disabled={busy}>
          Undo
        </button>
      </div>
    );
  else if (deal.status === 'THEY_CONFIRMED')
    bar = (
      <div className="ch-deal is-ask">
        <Handshake size={18} aria-hidden="true" />
        <p>
          <strong>{first} says you completed a deal</strong>
          <span>Confirm only if it really happened. You need a photo as proof.</span>
        </p>
        <button type="button" className="ch-deal-btn" onClick={() => setOpen(true)}>
          Confirm
        </button>
      </div>
    );
  else
    bar = (
      <div className="ch-deal">
        <Sparkles size={18} aria-hidden="true" />
        <p>
          <strong>Done a deal with {first}?</strong>
          <span>Confirm it with a photo. When you both confirm and it checks out, you earn Connect Points.</span>
        </p>
        <button type="button" className="ch-deal-btn" onClick={() => setOpen(true)}>
          We completed it
        </button>
      </div>
    );

  return (
    <>
      {bar}
      {open && <ProofForm conv={conv} onClose={() => setOpen(false)} onDone={confirmed} onToast={onToast} />}
    </>
  );
};

/* The proof: what changed hands, for how much, how it was paid, and at least one photo */
const ProofForm: React.FC<{ conv: Conversation; onClose: () => void; onDone: (d: DealState) => void; onToast: Props['onToast'] }> = ({ conv, onClose, onDone, onToast }) => {
  const seller = conv.my_role === 'SELLER';
  const [amount, setAmount] = useState(conv.about.price ? String(conv.about.price) : '');
  const [method, setMethod] = useState<DealProof['method']>('CASH');
  const [photos, setPhotos] = useState<{ file: File; preview: string }[]>([]);
  const [note, setNote] = useState('');
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);
  useEffect(() => () => photos.forEach(p => URL.revokeObjectURL(p.preview)), []); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (list: FileList | null) => {
    const files = Array.from(list || []).filter(f => f.type.startsWith('image/'));
    if (files.some(f => f.size > MAX_MB * 1024 * 1024)) onToast(`Photos must be under ${MAX_MB} MB.`, 'error');
    const ok = files.filter(f => f.size <= MAX_MB * 1024 * 1024);
    setPhotos(prev => [...prev, ...ok.map(file => ({ file, preview: URL.createObjectURL(file) }))].slice(0, 3));
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Math.round(Number(amount));
    if (!(n > 0)) return onToast('Enter the amount that was paid.', 'error');
    if (!photos.length) return onToast('Add at least one photo as proof.', 'error');
    if (!agree) return onToast('Tick the box to confirm this is true.', 'error');
    setBusy(true);
    try {
      const uploaded = [];
      for (const p of photos) uploaded.push((await chatApi.upload(p.file)).url);
      const now = Date.now();
      const body: DealProof = {
        amount: n,
        method,
        proof_urls: uploaded,
        note: note.trim() || undefined,
        agreed: true,
        device_id: deviceId() || undefined,
        // An old gallery photo is a warning sign; a photo taken minutes ago is not
        proof_meta: photos.map(p => {
          const t = p.file.lastModified;
          return t ? { taken_at: new Date(t).toISOString(), minutes_old: Math.max(0, Math.round((now - t) / 60000)) } : { taken_at: null, minutes_old: null };
        }),
      };
      const r = await request<{ deal?: DealState }>(`/conversations/${encodeURIComponent(conv.id)}/deal/confirm`, 'POST', body);
      onDone(
        r?.deal || {
          ...(conv.deal as DealState),
          status: conv.deal?.status === 'THEY_CONFIRMED' ? 'CONFIRMED' : 'I_CONFIRMED',
          points: undefined,
          points_status: undefined,
          release_at: null,
          note: null,
        }
      );
    } catch (err: any) {
      const again = !!conv.deal && ['CONFIRMED', 'UNDER_REVIEW', 'REJECTED'].includes(conv.deal.status);
      onToast(
        err?.status === 404
          ? 'Deal confirmation is not on the server yet.'
          : again && (err?.status === 409 || err?.status === 429)
            ? 'Another deal in this chat cannot be recorded yet. We are switching this on soon. Your deal is still fine to do.'
            : err?.status === 422 || err?.status === 409 || err?.status === 429
            ? err?.message || 'This deal cannot be confirmed right now.'
            : err?.message || 'Could not send. Try again.',
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ch-proof-back" onClick={() => !busy && onClose()}>
      <form className="ch-proof" role="dialog" aria-modal="true" aria-labelledby="ch-proof-title" onClick={e => e.stopPropagation()} onSubmit={send}>
        <button type="button" className="ch-proof-x" onClick={onClose} aria-label="Close" disabled={busy}>
          <X size={18} />
        </button>
        <h2 id="ch-proof-title">Confirm your deal</h2>
        <p className="ch-proof-about">
          {conv.about.title} · with {conv.other.name}
        </p>

        <label className="ch-proof-field">
          <span>{seller ? 'Amount you received (₦)' : 'Amount you paid (₦)'}</span>
          <input type="number" min={1} inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} required />
        </label>

        <fieldset className="ch-proof-field">
          <legend>How was it paid?</legend>
          <div className="ch-proof-seg">
            {(
              [
                ['CASH', 'Cash'],
                ['TRANSFER', 'Transfer'],
                ['POS', 'POS'],
              ] as const
            ).map(([k, l]) => (
              <button key={k} type="button" className={method === k ? 'is-on' : ''} aria-pressed={method === k} onClick={() => setMethod(k)}>
                {l}
              </button>
            ))}
          </div>
        </fieldset>

        <div className="ch-proof-field">
          <span>Proof photo (1 to 3)</span>
          <small>
            {seller
              ? 'A photo of the handover, or of the payment you received.'
              : method === 'CASH'
                ? 'A photo of the item or work you received.'
                : 'Your transfer receipt, or a photo of the item you received.'}{' '}
            Photos must be new. Copied or reused photos are rejected.
          </small>
          <div className="ch-proof-photos">
            {photos.map((p, i) => (
              <span key={p.preview}>
                <img src={p.preview} alt={`Proof ${i + 1}`} />
                <button type="button" onClick={() => setPhotos(ps => ps.filter((_, j) => j !== i))} aria-label={`Remove photo ${i + 1}`}>
                  <X size={13} />
                </button>
              </span>
            ))}
            {photos.length < 3 && (
              <button type="button" className="ch-proof-add" onClick={() => fileRef.current?.click()}>
                <Camera size={20} aria-hidden="true" />
                Add photo
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" capture="environment" multiple hidden onChange={e => { pick(e.target.files); e.target.value = ''; }} />
        </div>

        <label className="ch-proof-field">
          <span>
            Anything else? <em>Optional</em>
          </span>
          <input value={note} onChange={e => setNote(e.target.value)} maxLength={140} placeholder="e.g. Met at Under G gate, 4pm" />
        </label>

        <label className="ch-proof-agree">
          <input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} />
          <span>This deal really happened. I understand that false claims lose all points and can get my account closed.</span>
        </label>

        <p className="ch-proof-note">
          <Clock size={14} aria-hidden="true" /> Points are on hold for a few days while we check the deal. Then you can use them.
        </p>
        <p className="ch-proof-note is-warn">
          <AlertTriangle size={14} aria-hidden="true" /> Never send money before you see the item. Points never replace a safe deal.
        </p>

        <div className="ch-proof-actions">
          <button type="button" className="ch-deal-btn is-ghost" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className="ch-deal-btn" disabled={busy}>
            {busy ? 'Sending…' : 'Send proof'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default DealBar;
