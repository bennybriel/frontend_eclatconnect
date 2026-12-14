import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

/* Small shared pieces for the admin console */

export const STATUS_LABEL: Record<string, string> = {
  DRAFT: 'Draft',
  PENDING: 'Pending',
  MORE_INFO: 'More info needed',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
  OPEN: 'Open',
  RESOLVED: 'Resolved',
  DISMISSED: 'Dismissed',
  SUCCESS: 'Success',
  FAILED: 'Failed',
  BLOCKED: 'Blocked',
};

export const StatusPill: React.FC<{ status?: string }> = ({ status }) => {
  const s = String(status || '').toUpperCase();
  return <span className={`adm-pill is-${s.toLowerCase().replace(/_/g, '-')}`}>{STATUS_LABEL[s] || s || 'Unknown'}</span>;
};

export const typeLabel = (t?: string) => (String(t).toUpperCase() === 'PROFESSIONAL' ? 'Artisan' : 'Business');

export const shortDate = (raw?: string) => {
  const t = raw ? new Date(raw) : null;
  return t && !isNaN(t.getTime()) ? t.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
};

export const dateTime = (raw?: string) => {
  const t = raw ? new Date(raw) : null;
  return t && !isNaN(t.getTime())
    ? t.toLocaleString('en-NG', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    : '—';
};

/** A pop-up that asks for a short reason before an admin action */
export const ReasonDialog: React.FC<{
  title: string;
  text: string;
  defaultReason: string;
  confirmLabel: string;
  danger?: boolean;
  /** The field's label; a message to the applicant by default */
  fieldLabel?: string;
  placeholder?: string;
  onConfirm: (reason: string) => Promise<void> | void;
  onCancel: () => void;
}> = ({ title, text, defaultReason, confirmLabel, danger, fieldLabel = 'Message to the applicant', placeholder, onConfirm, onCancel }) => {
  const [reason, setReason] = useState(defaultReason);
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  const go = async () => {
    if (!reason.trim()) return;
    setBusy(true);
    try {
      await onConfirm(reason.trim());
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-overlay" role="presentation" onMouseDown={e => e.target === e.currentTarget && !busy && onCancel()}>
      <div className="adm-dialog" role="dialog" aria-modal="true" aria-labelledby="adm-dialog-title">
        <div className="adm-dialog-head">
          <h2 id="adm-dialog-title">{title}</h2>
          <button type="button" className="adm-dialog-close" onClick={onCancel} aria-label="Close" disabled={busy}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p>{text}</p>
        <label className="adm-label" htmlFor="adm-reason">
          {fieldLabel}
        </label>
        <textarea id="adm-reason" ref={ref} className="adm-textarea" value={reason} placeholder={placeholder} onChange={e => setReason(e.target.value)} maxLength={500} />
        <div className="adm-dialog-actions">
          <button type="button" className="vd-btn vd-btn-outline" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={`vd-btn ${danger ? 'vd-btn-danger' : 'vd-btn-royal'}`} onClick={go} disabled={busy || !reason.trim()}>
            {busy ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

/** A lightweight confirmation dialog for sensitive one-click admin actions */
export const ConfirmDialog: React.FC<{
  title: string;
  text: string;
  confirmLabel: string;
  tone?: 'royal' | 'lime' | 'danger';
  onConfirm: () => Promise<void> | void;
  onCancel: () => void;
}> = ({ title, text, confirmLabel, tone = 'royal', onConfirm, onCancel }) => {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  const go = async () => {
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  const btnClass = tone === 'danger' ? 'vd-btn-danger' : tone === 'lime' ? 'vd-btn-lime' : 'vd-btn-royal';

  return (
    <div className="adm-overlay" role="presentation" onMouseDown={e => e.target === e.currentTarget && !busy && onCancel()}>
      <div className="adm-dialog" role="dialog" aria-modal="true" aria-labelledby="adm-confirm-title">
        <div className="adm-dialog-head">
          <h2 id="adm-confirm-title">{title}</h2>
          <button type="button" className="adm-dialog-close" onClick={onCancel} aria-label="Close" disabled={busy}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p style={{ whiteSpace: 'pre-line' }}>{text}</p>
        <div className="adm-dialog-actions">
          <button type="button" className="vd-btn vd-btn-outline" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={`vd-btn ${btnClass}`} onClick={go} disabled={busy}>
            {busy ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

/** Simple search box used across the admin tabs */
export const AdmSearch: React.FC<{ value: string; onChange: (v: string) => void; placeholder: string; icon: React.ReactNode }> = ({ value, onChange, placeholder, icon }) => (
  <label className="vd-field-inline adm-search">
    {icon}
    <span className="vd-sr">{placeholder}</span>
    <input type="search" placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} />
  </label>
);
