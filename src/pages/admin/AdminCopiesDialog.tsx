import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { Provider } from '../../types';
import { StatusPill, shortDate } from './adminShared';

/* The server can hold several copies of one shop (the owner submitted it more than once).
   The list shows one; this lists the others so an admin can delete the spare copies.
   Deleting is quiet (the owner gets no message) and the server keeps the record for its history. */

interface Props {
  shop: Provider;
  copies: Provider[];
  onDelete: (id: string) => Promise<boolean>;
  onClose: () => void;
}

/** A spare copy that can go: never an approved one (it may hold products), never one already gone */
const removable = (p: Provider) => p.status !== 'APPROVED' && (p as any).status !== 'DELETED';

export const AdminCopiesDialog: React.FC<Props> = ({ shop, copies, onDelete, onClose }) => {
  const [busy, setBusy] = useState<string | null>(null);
  const [sure, setSure] = useState(false);
  const [gone, setGone] = useState<Set<string>>(new Set());
  const waiting = copies.filter(c => removable(c) && !gone.has(c.id));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const deleteOne = async (id: string) => {
    setBusy(id);
    try {
      if (await onDelete(id)) setGone(prev => new Set(prev).add(id));
    } finally {
      setBusy(null);
    }
  };
  const deleteAll = async () => {
    if (!sure) {
      setSure(true);
      return;
    }
    setBusy('ALL');
    try {
      for (const c of waiting) {
        if (!(await onDelete(c.id))) break;
        setGone(prev => new Set(prev).add(c.id));
      }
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
          The owner sent this shop more than once. The main one (shown in the list) is kept. Delete the spare copies to tidy up the
          lists. The owner gets no message, and their main shop is not touched. Deleting cannot be undone from the app.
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
              {gone.has(c.id) ? (
                <span className="adm-copy-done">Deleted</span>
              ) : removable(c) ? (
                <button type="button" className="vd-btn vd-btn-outline" disabled={!!busy} onClick={() => deleteOne(c.id)}>
                  <Trash2 size={15} aria-hidden="true" /> {busy === c.id ? 'Deleting…' : 'Delete'}
                </button>
              ) : (
                <span className="adm-copy-done" title="Approved copies may hold products, so they are left as they are">Leave</span>
              )}
            </li>
          ))}
        </ul>

        <div className="adm-dialog-actions">
          <button type="button" className="vd-btn vd-btn-outline" onClick={onClose} disabled={!!busy}>
            Close
          </button>
          {waiting.length > 1 && (
            <button type="button" className="vd-btn vd-btn-danger" onClick={deleteAll} disabled={!!busy}>
              {busy === 'ALL' ? 'Deleting…' : sure ? `Yes, delete all ${waiting.length}` : `Delete all ${waiting.length} copies`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
