import React, { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { request } from '../../api/client';
import { ImageUpload } from '../../components/ImageUpload';
import { Provider } from '../../types';

/* Add or change a shop's photo for the owner: for people whose phone cannot upload it
   (they send it on WhatsApp, the admin saves it on this device and picks it here).
   Only the photo is sent to the server: nothing else about the shop changes. */

interface Props {
  provider: Provider;
  onDone: () => void;
  onClose: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const AdminPhotoDialog: React.FC<Props> = ({ provider, onDone, onClose, onToast }) => {
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const save = async () => {
    if (!url) return;
    setBusy(true);
    try {
      await request(`/providers/${provider.id}`, 'PATCH', { image_url: url });
      onToast(`Photo added to ${provider.name}.`, 'success');
      onDone();
      onClose();
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403 || err?.status === 404) setRefused(true);
      else onToast(err?.message || 'The photo could not be saved. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-overlay" role="presentation" onMouseDown={e => e.target === e.currentTarget && !busy && onClose()}>
      <div className="adm-dialog adm-photo-dialog" role="dialog" aria-modal="true" aria-labelledby="adm-photo-title">
        <div className="adm-dialog-head">
          <h2 id="adm-photo-title">{provider.image_url ? 'Change' : 'Add'} the photo for {provider.name}</h2>
          <button type="button" className="adm-dialog-close" onClick={onClose} aria-label="Close" disabled={busy}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p>For when their phone cannot upload it. Ask them to send the logo or shop photo on WhatsApp, save it on this device, then choose it below.</p>

        {provider.image_url && !url && (
          <div className="adm-photo-now">
            <img src={provider.image_url} alt="" />
            <span>Their photo now</span>
          </div>
        )}

        <ImageUpload label="Their logo or shop photo" value={url} onChange={setUrl} doneNote="Not on their shop yet: tap Save to their shop." />

        {refused && (
          <p className="adm-photo-refused" role="alert">
            The server does not let admins add a shop's photo yet. This is with the developer. For now, ask them to try from another phone or a laptop.
          </p>
        )}

        <div className="adm-dialog-actions">
          <button type="button" className="vd-btn vd-btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="vd-btn vd-btn-lime" onClick={save} disabled={busy || !url || refused}>
            <Check size={16} aria-hidden="true" /> {busy ? 'Saving…' : 'Save to their shop'}
          </button>
        </div>
      </div>
    </div>
  );
};
