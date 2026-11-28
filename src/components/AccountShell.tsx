import React, { useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import '../styles/acpages.css';

/* Shared pieces for the pages under My account: My requests, Quotes received,
   Saved items, My reviews and Notifications. Same look as the account page. */

interface ApHeadProps {
  icon: React.ReactNode;
  title: string;
  sub: string;
  onBack: () => void;
  backLabel?: string;
  actions?: React.ReactNode;
  stats?: { value: React.ReactNode; label: string }[];
}

export const ApHead: React.FC<ApHeadProps> = ({ icon, title, sub, onBack, backLabel = 'My account', actions, stats }) => (
  <header className="ap-head">
    <button type="button" className="ap-back" onClick={onBack}>
      <ArrowLeft size={16} aria-hidden="true" /> {backLabel}
    </button>
    <div className="ap-head-row">
      <span className="ap-head-icon" aria-hidden="true">{icon}</span>
      <div className="ap-head-text">
        <h1 id="ap-title">{title}</h1>
        <p>{sub}</p>
      </div>
      {actions && <div className="ap-head-actions">{actions}</div>}
    </div>
    {stats && stats.length > 0 && (
      <dl className="ap-head-stats">
        {stats.map(s => (
          <div key={s.label}>
            <dt>{s.label}</dt>
            <dd>{s.value}</dd>
          </div>
        ))}
      </dl>
    )}
  </header>
);

interface ApTabsProps<T extends string> {
  label: string;
  value: T;
  onChange: (v: T) => void;
  options: { value: T; label: string; count?: number }[];
}

export function ApTabs<T extends string>({ label, value, onChange, options }: ApTabsProps<T>) {
  return (
    <div className="ap-tabs" role="tablist" aria-label={label}>
      {options.map(o => (
        <button
          key={o.value}
          type="button"
          role="tab"
          aria-selected={value === o.value}
          className={`ap-tab${value === o.value ? ' is-on' : ''}`}
          onClick={() => onChange(o.value)}
        >
          {o.label}
          {o.count != null && <span className="ap-tab-count">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

interface ApEmptyProps {
  icon: React.ReactNode;
  title: string;
  text: string;
  children?: React.ReactNode;
}

export const ApEmpty: React.FC<ApEmptyProps> = ({ icon, title, text, children }) => (
  <div className="ap-empty">
    <span className="ap-empty-icon" aria-hidden="true">{icon}</span>
    <h2>{title}</h2>
    <p>{text}</p>
    {children && <div className="ap-empty-actions">{children}</div>}
  </div>
);

export const ApSkeleton: React.FC<{ rows?: number }> = ({ rows = 3 }) => (
  <div className="ap-list" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="ap-card ap-skel">
        <span />
        <span />
        <span />
      </div>
    ))}
  </div>
);

interface ApConfirmProps {
  title: string;
  text: string;
  confirmLabel: string;
  danger?: boolean;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

/** A small, on-brand confirm pop-up in place of the browser's own box. */
export const ApConfirm: React.FC<ApConfirmProps> = ({ title, text, confirmLabel, danger, busy, onConfirm, onCancel }) => {
  const cancelRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onCancel]);

  return (
    <div className="ap ap-overlay" role="presentation" onClick={() => !busy && onCancel()}>
      <div className="ap-dialog" role="alertdialog" aria-modal="true" aria-labelledby="ap-dialog-title" onClick={e => e.stopPropagation()}>
        <h2 id="ap-dialog-title">{title}</h2>
        <p>{text}</p>
        <div className="ap-dialog-actions">
          <button ref={cancelRef} type="button" className="ap-btn ap-btn-outline" onClick={onCancel} disabled={busy}>
            Cancel
          </button>
          <button type="button" className={`ap-btn ${danger ? 'ap-btn-danger' : 'ap-btn-royal'}`} onClick={onConfirm} disabled={busy}>
            {busy ? 'Please wait…' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
