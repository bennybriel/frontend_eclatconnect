import React, { useEffect, useState } from 'react';
import { X, XCircle } from 'lucide-react';
import { Provider } from '../../types';
import { StatusPill, shortDate } from './adminShared';

/* The server can hold several copies of one shop (the owner submitted it more than once).
   The list shows one; this lists the others so an admin can reject the spare copies.
   The server has no delete yet, so rejecting is the clean way to take them off the review list. */

interface Props {
  shop: Provider;
  copies: Provider[];
  onReject: (id: string) => Promise<void> | void;
  onClose: () => void;
}

const open = (p: Provider) => p.status !== 'REJECTED' && p.status !== 'APPROVED' && (p as any).status !== 'DELETED';

export const AdminCopiesDialog: React.FC<Props> = ({ shop, copies, onReject, onClose }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const waiting = copies.filter(open);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const rejectOne = async (id: string) => {
    setBusy(id);
    try {
      await onReject(id);
    } finally {
      setBusy(null);
    }
  };
  const rejectAll = async () => {
    if (!sure) {
      setSure(true);
      return;
    }
    setBusy('ALL');
    try {
      for (const c of waiting) await onReject(c.id);
    } finally {
      setBusy(null);
      setSure(false);
    }
  };

  return (
    <div className="adm-overlay" role="presentation" onMouseDown={e => e.target === e.currentTarget && !busy && onClose()}>
      <div className="adm-dialog adm-copies-dialog" role="dialog" aria-modal="true" aria-labelledby="adm-copies-title">
        <div className="adm-dialog-head">
          <h2 id="adm-copies-title">Copies of {shop.name}</h2>
          <button type="button" className="adm-dialog-close" onClick={onClose} aria-label="Close" disabled={!!busy}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p>
          The owner sent this shop more than once. The main one (shown in the list) is kept. Reject the spare copies to take them off
          your review list. The owner gets a short note saying their main shop stays live.
        </p>

        <div className="adm-copy-main">
          <StatusPill status={shop.status} />
          <span>
            <b>Main shop</b>, sent {shortDate(shop.created_at)}. Kept.
          </span>
        </div>
        <ul className="adm-copy-list">
          {copies.map(c => (
            <li key={c.id}>
              <span className="adm-copy-info">
                <StatusPill status={c.status} /> Copy sent {shortDate(c.created_at)}
                {c.image_url ? ', has a photo' : ''}
              </span>
              {open(c) ? (
                <button type="button" className="vd-btn vd-btn-outline" disabled={!!busy} onClick={() => rejectOne(c.id)}>
                  <XCircle size={15} aria-hidden="true" /> {busy === c.id ? 'Rejecting…' : 'Reject'}
                </button>
              ) : (
                <span className="adm-copy-done">{c.status === 'REJECTED' ? 'Rejected' : 'Leave'}</span>
              )}
            </li>
          ))}
        </ul>

        <div className="adm-dialog-actions">
          <button type="button" className="vd-btn vd-btn-outline" onClick={onClose} disabled={!!busy}>
            Close
          </button>
          {waiting.length > 1 && (
            <button type="button" className="vd-btn vd-btn-danger" onClick={rejectAll} disabled={!!busy}>
              {busy === 'ALL' ? 'Rejecting…' : sure ? `Yes, reject all ${waiting.length}` : `Reject all ${waiting.length} copies`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
