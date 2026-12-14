import React, { useId, useRef, useState } from 'react';
import { ImagePlus, Loader2, RefreshCw, Trash2, UploadCloud } from 'lucide-react';
import { request } from '../api/client';
import { MAX_PICK_BYTES, MAX_UPLOAD_BYTES, shrinkPhoto } from '../utils/shrinkPhoto';
import './ImageUpload.css';

/* One photo: a large tap or drop area, a clear preview once uploaded, and Change or Remove.
   Replaces the browser's plain "Choose File" box, which looks broken on phones. */

interface ImageUploadProps {
  label: string;
  value?: string;
  onChange: (url: string) => void;
  /** Short line under the main prompt, e.g. "Your shop front, sign or logo" */
  hint?: string;
  /** Who sees the photo once it is added */
  doneNote?: string;
}

const TYPES = ['image/jpeg', 'image/png', 'image/webp'];

export const ImageUpload: React.FC<ImageUploadProps> = ({ label, value, onChange, hint, doneNote = 'Customers and our team see this photo.' }) => {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [over, setOver] = useState(false);

  const upload = async (file?: File | null) => {
    if (!file) return;
    if (!TYPES.includes(file.type)) {
      setError('Use a JPG, PNG or WebP photo.');
      return;
    }
    if (file.size > MAX_PICK_BYTES) {
      setError('That file is too big to be a photo. Pick another one.');
      return;
    }
    setError(null);
    setUploading(true);
    try {
      const small = await shrinkPhoto(file);
      if (small.size > MAX_UPLOAD_BYTES) {
        setError('That photo is over 5 MB. Pick a smaller one.');
        return;
      }
      const formData = new FormData();
      formData.append('file', small);
      const res = await request<{ url: string }>('/media/upload', 'POST', formData, true);
      onChange(res.url);
    } catch (err: any) {
      setError(err.message || 'The photo did not upload. Try again.');
    } finally {
      setUploading(false);
      if (input.current) input.current.value = '';
    }
  };

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setOver(false);
    if (!uploading) upload(e.dataTransfer.files?.[0]);
  };

  return (
    <div className="iu">
      <label className="iu-label" htmlFor={id}>{label}</label>
      <input
        ref={input}
        id={id}
        className="iu-input"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={e => upload(e.target.files?.[0])}
        disabled={uploading}
      />

      {value ? (
        <div className="iu-done">
          <img className="iu-preview" src={value} alt="" />
          <div className="iu-done-text">
            <strong>Photo added</strong>
            <span>{doneNote}</span>
            <div className="iu-actions">
              <button type="button" className="iu-btn" onClick={() => input.current?.click()} disabled={uploading}>
                {uploading ? <Loader2 size={15} className="iu-spin" aria-hidden="true" /> : <RefreshCw size={15} aria-hidden="true" />}
                {uploading ? 'Uploading…' : 'Change'}
              </button>
              <button type="button" className="iu-btn is-danger" onClick={() => onChange('')} disabled={uploading}>
                <Trash2 size={15} aria-hidden="true" /> Remove
              </button>
            </div>
          </div>
        </div>
      ) : (
        <label
          htmlFor={id}
          className={`iu-drop${over ? ' is-over' : ''}${uploading ? ' is-busy' : ''}${error ? ' is-bad' : ''}`}
          onDragOver={e => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={onDrop}
        >
          <span className="iu-icon" aria-hidden="true">
            {uploading ? <Loader2 size={24} className="iu-spin" /> : over ? <UploadCloud size={24} /> : <ImagePlus size={24} />}
          </span>
          <span className="iu-drop-text">
            <strong>{uploading ? 'Uploading your photo…' : 'Tap to add a photo'}</strong>
            <span>{hint ? `${hint}. ` : ''}JPG, PNG or WebP, up to 5 MB</span>
          </span>
          {!uploading && <span className="iu-pill">Choose photo</span>}
        </label>
      )}
      {error && <p className="iu-error" role="alert">{error}</p>}
    </div>
  );
};
