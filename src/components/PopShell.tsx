import React, { useEffect, useRef } from 'react';
import { AlertCircle, X } from 'lucide-react';
import { useEscapeToClose } from './useEscapeToClose';
import '../styles/popups.css';

/* Shared frame for the everyday pop-ups (send a quote, leave a review, report).
   A centred card on larger screens, a sheet from the bottom on phones, with the
   action buttons always in reach. */

interface PopProps {
  icon: React.ReactNode;
  title: string;
  sub?: React.ReactNode;
  tone?: 'royal' | 'danger' | 'gold';
  onClose: () => void;
  footer?: React.ReactNode;
  width?: number;
  children: React.ReactNode;
}

export const Pop: React.FC<PopProps> = ({ icon, title, sub, tone = 'royal', onClose, footer, width = 540, children }) => {
  useEscapeToClose(onClose);
  const boxRef = useRef<HTMLDivElement>(null);

  // Keep the page behind still while the pop-up is open, and move focus into it
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    boxRef.current?.focus();
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div
      className="pp-backdrop"
      role="presentation"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div ref={boxRef} className="pp" role="dialog" aria-modal="true" aria-labelledby="pp-title" tabIndex={-1} style={{ maxWidth: width }}>
        <header className="pp-head">
          <span className={`pp-icon is-${tone}`} aria-hidden="true">
            {icon}
          </span>
          <div className="pp-head-text">
            <h2 id="pp-title">{title}</h2>
            {sub && <p>{sub}</p>}
          </div>
          <button type="button" className="pp-close" onClick={onClose} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        </header>
        <div className="pp-body">{children}</div>
        {footer && <footer className="pp-foot">{footer}</footer>}
      </div>
    </div>
  );
};

interface FieldProps {
  label: React.ReactNode;
  htmlFor?: string;
  note?: React.ReactNode;
  error?: string | null;
  id?: string;
  children: React.ReactNode;
}

export const PpField: React.FC<FieldProps> = ({ label, htmlFor, note, error, id, children }) => (
  <div className="pp-field" id={id}>
    <div className="pp-label-row">
      {htmlFor ? (
        <label className="pp-label" htmlFor={htmlFor}>
          {label}
        </label>
      ) : (
        <span className="pp-label">{label}</span>
      )}
      {note && <span className="pp-label-note">{note}</span>}
    </div>
    {children}
    {error && (
      <p className="pp-error" role="alert">
        <AlertCircle size={14} aria-hidden="true" /> {error}
      </p>
    )}
  </div>
);

/** A coloured notice box: info, warning or success */
export const PpNotice: React.FC<{ tone?: 'info' | 'warn' | 'good'; icon: React.ReactNode; title?: string; children?: React.ReactNode; action?: React.ReactNode }> = ({
  tone = 'info',
  icon,
  title,
  children,
  action,
}) => (
  <div className={`pp-notice is-${tone}`}>
    <span className="pp-notice-icon" aria-hidden="true">
      {icon}
    </span>
    <div className="pp-notice-text">
      {title && <strong>{title}</strong>}
      {children}
    </div>
    {action && <div className="pp-notice-action">{action}</div>}
  </div>
);
