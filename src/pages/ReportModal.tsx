import React, { useState } from 'react';
import { Flag, LogIn, ShieldCheck } from 'lucide-react';
import { request } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { Pop, PpField, PpNotice } from '../components/PopShell';

interface ReportModalProps {
  item: any;
  onClose: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  onSignIn?: () => void;
}

// The value is what is sent to the team (unchanged); the label and note are what people read
const REASONS: { value: string; label: string; note: string }[] = [
  { value: 'Misleading information or incorrect price', label: 'Wrong information or price', note: 'The details or price are not true' },
  { value: 'Suspicious, fraud or non-existent business', label: 'Scam or fake business', note: 'Asked for money first, or does not exist' },
  { value: 'Prohibited or harmful items', label: 'Not allowed or dangerous', note: 'Illegal, harmful or banned items' },
  { value: 'Duplicate or spam listing', label: 'Spam or posted many times', note: 'The same thing again and again' },
  { value: 'Harassment or inappropriate communication', label: 'Rude or harassing', note: 'Insults, threats or unwanted messages' },
  { value: 'Other', label: 'Something else', note: 'Tell us below' },
];

export const ReportModal: React.FC<ReportModalProps> = ({ item, onClose, onToast, onSignIn }) => {
  const { isAuthenticated } = useAuth();
  const [reason, setReason] = useState(REASONS[0].value);
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const what = item?.kind ? 'listing' : 'provider';
  const name = item?.name || item?.title || `this ${what}`;

  const handleSubmit = async (e?: { preventDefault: () => void }) => {
    e?.preventDefault();
    if (!isAuthenticated) {
      onToast('Please sign in to report content', 'error');
      return;
    }
    if (reason === 'Other' && !details.trim()) {
      setProblem('Tell us briefly what is wrong.');
      document.getElementById('pp-report-details')?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await request('/reports', 'POST', {
        target_type: item.kind ? 'listing' : 'provider',
        target_id: item.id,
        reason: `${reason}${details ? ': ' + details : ''}`,
      });
      onToast('Thank you. Our team will look into it.', 'success');
      onClose();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Pop
      icon={<Flag size={22} />}
      tone="danger"
      title={`Report this ${what}`}
      sub={
        <>
          You are reporting <strong>“{name}”</strong>. Our team reviews every report.
        </>
      }
      width={500}
      onClose={onClose}
      footer={
        isAuthenticated ? (
          <>
            <button type="button" className="pp-btn pp-btn-quiet" onClick={onClose} disabled={submitting}>
              Cancel
            </button>
            <button type="submit" form="pp-report-form" className="pp-btn pp-btn-danger" disabled={submitting}>
              {submitting ? (
                <>
                  <span className="pp-spinner" aria-hidden="true" /> Sending…
                </>
              ) : (
                <>
                  <Flag size={17} aria-hidden="true" /> Send report
                </>
              )}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="pp-btn pp-btn-quiet" onClick={onClose}>
              Cancel
            </button>
            {onSignIn && (
              <button type="button" className="pp-btn pp-btn-main" onClick={onSignIn}>
                <LogIn size={17} aria-hidden="true" /> Sign in to report
              </button>
            )}
          </>
        )
      }
    >
      {!isAuthenticated ? (
        <PpNotice tone="info" icon={<ShieldCheck size={20} />} title="Please sign in first">
          Signing in lets our team follow up with you and helps stop false reports.
        </PpNotice>
      ) : (
        <form id="pp-report-form" onSubmit={handleSubmit}>
          <PpField label="What is wrong?">
            <div className="pp-choices" role="radiogroup" aria-label="Reason">
              {REASONS.map(r => (
                <button
                  key={r.value}
                  type="button"
                  role="radio"
                  aria-checked={reason === r.value}
                  className={`pp-choice is-danger${reason === r.value ? ' is-on' : ''}`}
                  onClick={() => {
                    setReason(r.value);
                    setProblem(null);
                  }}
                >
                  <span className="pp-radio" aria-hidden="true" />
                  <span className="pp-choice-text">
                    {r.label}
                    <small>{r.note}</small>
                  </span>
                </button>
              ))}
            </div>
          </PpField>

          <PpField
            label="More details"
            htmlFor="pp-report-details"
            note={reason === 'Other' ? 'Needed' : 'Optional'}
            error={problem}
          >
            <div className={`pp-input is-area${problem ? ' is-bad' : ''}`}>
              <textarea
                id="pp-report-details"
                maxLength={1000}
                placeholder="What happened? Dates, amounts or messages help our team."
                value={details}
                onChange={e => {
                  setDetails(e.target.value);
                  setProblem(null);
                }}
              />
            </div>
          </PpField>
        </form>
      )}
    </Pop>
  );
};
