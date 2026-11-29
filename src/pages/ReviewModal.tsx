import React, { useState } from 'react';
import { Check, Plus, Star } from 'lucide-react';
import { request } from '../api/client';
import { Pop, PpField } from '../components/PopShell';

export interface ReviewTarget {
  providerId: string;
  providerName: string;
  serviceTitle?: string;
}

interface ReviewModalProps {
  target: ReviewTarget;
  onClose: () => void;
  onSuccess: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const LABELS: Record<number, string> = {
  5: 'Excellent, I recommend them',
  4: 'Very good',
  3: 'Good',
  2: 'Fair, could be better',
  1: 'Poor',
};

const QUICK = ['On time', 'Fair price', 'Good quality', 'Friendly', 'Easy to reach', 'Would use again'];

export const ReviewModal: React.FC<ReviewModalProps> = ({ target, onClose, onSuccess, onToast }) => {
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [interactionConfirmed, setInteractionConfirmed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<{ field: 'comment' | 'confirm'; msg: string } | null>(null);

  const handleSubmit = async (e?: { preventDefault: () => void }) => {
    e?.preventDefault();
    if (!comment.trim()) {
      setProblem({ field: 'comment', msg: 'Write a few words about your experience.' });
      document.getElementById('pp-review-text')?.focus();
      return;
    }
    if (!interactionConfirmed) {
      setProblem({ field: 'confirm', msg: 'Please confirm you used this provider.' });
      return;
    }

    setSubmitting(true);
    try {
      await request('/reviews', 'POST', {
        provider_id: target.providerId,
        rating,
        comment: comment.trim(),
        interaction_confirmed: interactionConfirmed,
      });
      onToast(`Review posted. Thank you for rating ${target.providerName}.`, 'success');
      onSuccess();
    } catch (err: any) {
      onToast(err.message || 'Could not submit review', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const shown = hoverRating || rating;
  const used = QUICK.filter(q => comment.toLowerCase().includes(q.toLowerCase()));

  const addQuick = (q: string) => {
    if (used.includes(q)) return;
    setProblem(null);
    setComment(c => (c.trim() ? `${c.replace(/[\s.]+$/, '')}. ${q}.` : `${q}.`));
  };

  return (
    <Pop
      icon={<Star size={24} />}
      tone="gold"
      title={`Rate ${target.providerName}`}
      sub="Honest reviews help other students and residents choose well."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="pp-btn pp-btn-quiet" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="pp-review-form" className="pp-btn pp-btn-main" disabled={submitting}>
            {submitting ? (
              <>
                <span className="pp-spinner" aria-hidden="true" /> Posting…
              </>
            ) : (
              'Post review'
            )}
          </button>
        </>
      }
    >
      <div className="pp-who">
        <span className="pp-as-avatar" aria-hidden="true">
          {(target.providerName || '?').trim().charAt(0).toUpperCase()}
        </span>
        <span>
          <strong>{target.providerName}</strong>
          {target.serviceTitle && <small>For “{target.serviceTitle}”</small>}
        </span>
      </div>

      <form id="pp-review-form" onSubmit={handleSubmit}>
        <PpField label="How was it?">
          <div className="pp-stars" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHoverRating(0)}>
            {[1, 2, 3, 4, 5].map(star => (
              <button
                key={star}
                type="button"
                role="radio"
                aria-checked={rating === star}
                aria-label={`${star} star${star === 1 ? '' : 's'}: ${LABELS[star]}`}
                className={`pp-star${shown >= star ? ' is-on' : ''}`}
                onClick={() => setRating(star)}
                onMouseEnter={() => setHoverRating(star)}
              >
                <Star size={34} fill={shown >= star ? 'currentColor' : 'none'} aria-hidden="true" />
              </button>
            ))}
          </div>
          <p className="pp-star-label" aria-live="polite">
            {shown}/5 · {LABELS[shown]}
          </p>
        </PpField>

        <PpField
          label="Tell others about it"
          htmlFor="pp-review-text"
          note={<span className="pp-counter">{comment.length}/1000</span>}
          error={problem?.field === 'comment' ? problem.msg : null}
        >
          <div className={`pp-input is-area${problem?.field === 'comment' ? ' is-bad' : ''}`}>
            <textarea
              id="pp-review-text"
              maxLength={1000}
              placeholder="Quality, timing, price and how they treated you."
              value={comment}
              onChange={e => {
                setComment(e.target.value);
                if (problem?.field === 'comment') setProblem(null);
              }}
            />
          </div>
          <div className="pp-chips" aria-label="Quick words">
            {QUICK.map(q => (
              <button key={q} type="button" className={`pp-chip is-soft${used.includes(q) ? ' is-on' : ''}`} onClick={() => addQuick(q)} aria-pressed={used.includes(q)}>
                {used.includes(q) ? <Check size={13} aria-hidden="true" /> : <Plus size={13} aria-hidden="true" />} {q}
              </button>
            ))}
          </div>
        </PpField>

        <label className={`pp-check${interactionConfirmed ? ' is-on' : ''}${problem?.field === 'confirm' ? ' is-bad' : ''}`}>
          <input
            type="checkbox"
            checked={interactionConfirmed}
            onChange={e => {
              setInteractionConfirmed(e.target.checked);
              if (problem?.field === 'confirm') setProblem(null);
            }}
          />
          <span className="pp-check-box" aria-hidden="true">
            {interactionConfirmed && <Check size={15} strokeWidth={3.5} />}
          </span>
          <span>
            I hired, bought from or dealt directly with <strong>{target.providerName}</strong>.
          </span>
        </label>
        {problem?.field === 'confirm' && (
          <p className="pp-error" role="alert" style={{ marginTop: -6, marginBottom: 14 }}>
            {problem.msg}
          </p>
        )}
      </form>
    </Pop>
  );
};
