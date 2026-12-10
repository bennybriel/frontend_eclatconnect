import React, { useEffect, useState } from 'react';
import { Ban, CheckCircle2, RotateCcw, Trash2, X, XCircle } from 'lucide-react';
import { User } from '../../types';
import { request } from '../../api/client';

/* Suspend, reinstate or delete an account. Each needs a reason; deleting also needs the person's
   email typed in. The server keeps an audit record and tells the person by email.
   Endpoints (docs/BACKEND-NOTE-10DEC-PART3.md, Part 2):
     POST   /admin/users/{id}/suspend    { reason, note }
     POST   /admin/users/{id}/unsuspend  { note }
     DELETE /admin/users/{id}            { reason, note } */

export type AccountAction = 'suspend' | 'unsuspend' | 'delete';

/** Suspended by either field the server may send */
export const isSuspended = (u: User): boolean => {
  const x = u as any;
  return x.suspended === true || x.is_suspended === true || Boolean(x.suspended_at) || String(x.status || x.account_status || '').toUpperCase() === 'SUSPENDED';
};

/* Delete is a soft delete on the server: the account may still come back in GET /admin/users */
export const isDeleted = (u: User): boolean => {
  const x = u as any;
  return x.deleted === true || x.is_deleted === true || Boolean(x.deleted_at) || String(x.status || x.account_status || '').toUpperCase() === 'DELETED';
};

const REASONS: Record<'suspend' | 'delete', string[]> = {
  suspend: ['Scam or fraud reported', 'Fake or misleading listings', 'Abusive to other users', 'Under review: waiting for information', 'Breaks the rules in another way'],
  delete: ['The person asked us to delete it', 'Fake or duplicate account', 'Scam or fraud confirmed', 'Breaks the rules in another way'],
};

const COPY = {
  suspend: {
    title: 'Suspend account',
    lead: 'They cannot sign in, and their shop, listings and requests are hidden. Nothing is deleted: you can reinstate them at any time.',
    button: 'Suspend account',
    done: 'is suspended. The server does not email them yet, so let them know why yourself.',
  },
  unsuspend: {
    title: 'Reinstate account',
    lead: 'They can sign in again, and their shop and listings show again.',
    button: 'Reinstate account',
    done: 'is active again. The server does not email them yet, so let them know yourself.',
  },
  delete: {
    title: 'Delete account',
    lead: 'This removes the account for good: they cannot sign in, and their shop, listings, requests and reviews are taken down. It cannot be undone. If you are not sure, suspend instead.',
    button: 'Delete for good',
    done: 'was deleted.',
  },
};

export const AccountActionDialog: React.FC<{
  user: User;
  action: AccountAction;
  onClose: () => void;
  onDone: (message: string) => void;
}> = ({ user, action, onClose, onDone }) => {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const name = user.name || user.email;
  const c = COPY[action];
  const needsReason = action !== 'unsuspend';
  const emailOk = action !== 'delete' || typed.trim().toLowerCase() === (user.email || '').toLowerCase();
  const ready = (!needsReason || reason) && emailOk && !busy;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    setBusy(true);
    setError('');
    const id = encodeURIComponent(user.id);
    const body = { reason: reason || undefined, note: note.trim() || undefined };
    try {
      if (action === 'delete') await request(`/admin/users/${id}`, 'DELETE', body);
      else await request(`/admin/users/${id}/${action}`, 'POST', body);
      onDone(`${name} ${c.done}`);
    } catch (err: any) {
      const s = err?.status;
      setError(
        s === 404 || s === 405 || s === 501
          ? 'The server cannot do this yet. It is in backend note part 3 for the senior developer. Nothing was changed.'
          : s === 403
          ? 'The server refused (403): your admin account is not allowed to do this. Sign out and sign in again; if it still happens, your role needs the permission to manage users.'
          : s === 409
          ? err?.message || 'This account cannot be changed right now (for example, it is an admin). Nothing was changed.'
          : err?.message || 'Could not finish. Nothing was changed. Please try again.'
      );
      setBusy(false);
    }
  };

  const Icon = action === 'delete' ? Trash2 : action === 'suspend' ? Ban : RotateCcw;

  return (
    <div className="adm-overlay" role="presentation" onMouseDown={e => e.target === e.currentTarget && !busy && onClose()}>
      <form className={`adm-dialog adm-aa is-${action}`} role="dialog" aria-modal="true" aria-labelledby="adm-aa-title" onSubmit={submit}>
        <div className="adm-dialog-head">
          <h2 id="adm-aa-title">
            <Icon size={18} aria-hidden="true" /> {c.title}
          </h2>
          <button type="button" className="adm-dialog-close" onClick={onClose} aria-label="Close" disabled={busy}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="adm-ma-who">
          <span className="adm-person-avatar" aria-hidden="true">
            {(name || '?').trim().charAt(0).toUpperCase()}
          </span>
          <div>
            <strong>{name}</strong>
            <span>{user.email}</span>
          </div>
        </div>

        <p className={`adm-aa-lead${action === 'delete' ? ' is-danger' : ''}`}>{c.lead}</p>

        {needsReason && (
          <fieldset className="adm-aa-reasons" disabled={busy}>
            <legend>Reason</legend>
            {REASONS[action as 'suspend' | 'delete'].map(r => (
              <label key={r} className={`adm-aa-reason${reason === r ? ' is-on' : ''}`}>
                <input type="radio" name="adm-aa-reason" value={r} checked={reason === r} onChange={() => setReason(r)} />
                <span>{r}</span>
              </label>
            ))}
          </fieldset>
        )}

        <label className="adm-aa-field">
          <span>{action === 'unsuspend' ? 'Note for the record (optional)' : 'Details for the record (optional)'}</span>
          <textarea rows={2} value={note} onChange={e => setNote(e.target.value)} maxLength={500} disabled={busy} placeholder="What happened, report number, who asked" />
        </label>

        {action === 'delete' && (
          <label className="adm-aa-field">
            <span>
              Type <strong>{user.email}</strong> to confirm
            </span>
            <input type="email" value={typed} onChange={e => setTyped(e.target.value)} autoComplete="off" disabled={busy} />
          </label>
        )}

        {error && (
          <p className="adm-ma-alert is-bad" role="alert">
            <XCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </p>
        )}

        <div className="adm-dialog-actions">
          <button type="button" className="vd-btn vd-btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="submit" className={`vd-btn ${action === 'unsuspend' ? 'vd-btn-royal' : 'adm-aa-danger'}`} disabled={!ready}>
            {action === 'unsuspend' ? <CheckCircle2 size={15} aria-hidden="true" /> : <Icon size={15} aria-hidden="true" />} {busy ? 'Working…' : c.button}
          </button>
        </div>
      </form>
    </div>
  );
};
