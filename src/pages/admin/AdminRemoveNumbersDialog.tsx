import React, { useEffect, useState } from 'react';
import { PhoneOff, X } from 'lucide-react';
import { Provider } from '../../types';
import { request } from '../../api/client';
import '../../styles/eclatAi.css';
import { removeNumbers } from '../../chat/offPlatform';

/** What the description becomes without its phone or WhatsApp numbers; null when nothing to remove,
    'manual' when it cannot be done safely (number in words, or nothing would be left) */
export function numbersFix(p: Provider): { text: string } | 'manual' | null {
  const r = removeNumbers(p.description);
  if (!r.changed && !r.manual) return null;
  if (r.manual || r.text.length < 10) return 'manual';
  return { text: r.text };
}

interface Props {
  shops: Provider[];
  onDone: () => void;
  onClose: () => void;
  onToast: (msg: string, type?: 'success' | 'error' | 'info') => void;
}

/** Shows each description before and after, then saves the cleaned ones for their owners */
export const AdminRemoveNumbersDialog: React.FC<Props> = ({ shops, onDone, onClose, onToast }) => {
  const [busy, setBusy] = useState(false);
  const rows = shops.map(p => ({ p, fix: numbersFix(p) }));
  const ready = rows.filter(r => r.fix && r.fix !== 'manual') as { p: Provider; fix: { text: string } }[];
  const manual = rows.filter(r => r.fix === 'manual').map(r => r.p);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const save = async () => {
    setBusy(true);
    let done = 0;
    const failed: string[] = [];
    for (const { p, fix } of ready) {
      try {
        await request(`/providers/${p.id}`, 'PATCH', { description: fix.text });
        done++;
      } catch {
        failed.push(p.name);
      }
    }
    setBusy(false);
    onToast(
      `Numbers removed from ${done} description${done === 1 ? '' : 's'}.${failed.length ? ` Could not save: ${failed.join(', ')}.` : ''}`,
      failed.length ? 'error' : 'success'
    );
    onDone();
    onClose();
  };

  return (
    <div className="adm-overlay" role="presentation" onMouseDown={e => e.target === e.currentTarget && !busy && onClose()}>
      <div className="adm-dialog adm-rn" role="dialog" aria-modal="true" aria-labelledby="adm-rn-title">
        <div className="adm-dialog-head">
          <h2 id="adm-rn-title">
            <PhoneOff size={18} aria-hidden="true" /> Remove numbers from {shops.length === 1 ? shops[0].name : `${shops.length} descriptions`}
          </h2>
          <button type="button" className="adm-dialog-close" onClick={onClose} aria-label="Close" disabled={busy}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p>Phone and WhatsApp numbers come out, with words like "Call or WhatsApp:". Everything else they wrote stays. Customers reach them with Chat and Call.</p>
        <ul className="adm-rn-list">
          {ready.map(({ p, fix }) => (
            <li key={p.id}>
              <b>{p.name}</b>
              <span className="adm-rn-before">{p.description}</span>
              <span className="adm-rn-after">{fix.text}</span>
            </li>
          ))}
        </ul>
        {manual.length > 0 && (
          <p className="adm-rn-manual">
            Edit by hand (number written in words, or nothing would be left): {manual.map(p => p.name).join(', ')}.
          </p>
        )}
        <div className="adm-dialog-actions">
          <button type="button" className="vd-btn vd-btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="vd-btn vd-btn-royal" onClick={save} disabled={busy || ready.length === 0}>
            {busy ? 'Saving…' : `Remove numbers${ready.length > 1 ? ` (${ready.length})` : ''}`}
          </button>
        </div>
      </div>
    </div>
  );
};
