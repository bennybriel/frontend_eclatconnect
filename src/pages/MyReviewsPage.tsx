import React, { useState, useEffect } from 'react';
import { Clock, Star, Store, Trash2 } from 'lucide-react';
import { Review } from '../types';
import { request } from '../api/client';
import { ApConfirm, ApEmpty, ApHead, ApSkeleton } from '../components/AccountShell';
import { timeAgo } from '../utils/time';

interface MyReviewsPageProps {
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const Stars: React.FC<{ value: number }> = ({ value }) => (
  <span className="ap-stars" role="img" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map(i => (
      <Star key={i} size={17} fill={i <= value ? 'currentColor' : 'none'} className={i <= value ? '' : 'is-off'} aria-hidden="true" />
    ))}
  </span>
);

const TYPE_LABEL: Record<string, string> = { BUSINESS: 'Business', VENDOR: 'Business', PROFESSIONAL: 'Professional', ARTISAN: 'Professional' };

export const MyReviewsPage: React.FC<MyReviewsPageProps> = ({ onNavigate, onToast }) => {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [toDelete, setToDelete] = useState<Review | null>(null);

  const fetchReviews = async () => {
    setLoading(true);
    try {
      const data = await request<Review[]>('/me/reviews');
      setReviews(data);
    } catch (err: any) {
      onToast(err.message || 'Could not load your reviews', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviews();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await request(`/reviews/${id}`, 'DELETE');
      onToast('Review deleted successfully.', 'info');
      setReviews(prev => prev.filter(r => r.id !== id));
    } catch (err: any) {
      onToast(err.message || 'Could not delete review', 'error');
    } finally {
      setDeletingId(null);
      setToDelete(null);
    }
  };

  const average = reviews.length ? reviews.reduce((s, r) => s + (Number(r.rating) || 0), 0) / reviews.length : 0;

  return (
    <section className="ap" aria-labelledby="ap-title">
      <ApHead
        icon={<Star size={26} />}
        title="My reviews"
        sub="Ratings you have left for businesses and professionals. Honest reviews help everyone on campus choose well."
        onBack={() => onNavigate('Account')}
        actions={
          <button type="button" className="ap-btn ap-btn-ghost" onClick={() => onNavigate('Responses')}>
            <Star size={16} aria-hidden="true" /> Review someone
          </button>
        }
        stats={
          reviews.length
            ? [
                { value: reviews.length, label: reviews.length === 1 ? 'Review' : 'Reviews' },
                { value: `${average.toFixed(1)} / 5`, label: 'Average you gave' },
              ]
            : undefined
        }
      />

      {loading ? (
        <ApSkeleton rows={2} />
      ) : reviews.length === 0 ? (
        <ApEmpty
          icon={<Star size={30} />}
          title="No reviews yet"
          text="After a provider helps you, open Quotes received and tap Review. It takes a few seconds and helps other students find good people."
        >
          <button type="button" className="ap-btn ap-btn-lime" onClick={() => onNavigate('Responses')}>
            Go to quotes received
          </button>
          <button type="button" className="ap-btn ap-btn-outline" onClick={() => onNavigate('Businesses')}>
            <Store size={16} aria-hidden="true" /> Browse providers
          </button>
        </ApEmpty>
      ) : (
        <div className="ap-list">
          {reviews.map(r => (
            <article key={r.id} className="ap-card">
              <div className="ap-quote-top">
                <div className="ap-who">
                  <span className="ap-avatar" aria-hidden="true">
                    {(r.provider_name || 'P').trim().charAt(0).toUpperCase()}
                  </span>
                  <div className="ap-who-text">
                    <strong>{r.provider_name || 'Provider'}</strong>
                    <span>
                      {[TYPE_LABEL[String(r.provider_type || '').toUpperCase()], r.category_name].filter(Boolean).join(' · ') || 'Provider'}
                    </span>
                  </div>
                </div>
                <div className="ap-row">
                  <Stars value={Number(r.rating) || 0} />
                  <span className="ap-review-score">{Number(r.rating) || 0}/5</span>
                </div>
              </div>

              {r.comment && <p className="ap-quote-text">{r.comment}</p>}

              <div className="ap-foot is-inline">
                <span className="ap-foot-note">
                  <Clock size={14} aria-hidden="true" /> {timeAgo(r.created_at)}
                </span>
                <button
                  type="button"
                  className="ap-btn ap-btn-text-danger"
                  disabled={deletingId === r.id}
                  onClick={() => setToDelete(r)}
                >
                  <Trash2 size={16} aria-hidden="true" /> Delete
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {toDelete && (
        <ApConfirm
          title="Delete this review?"
          text={`Your review of ${toDelete.provider_name || 'this provider'} will be removed for good. You cannot undo this.`}
          confirmLabel="Delete review"
          danger
          busy={deletingId === toDelete.id}
          onConfirm={() => handleDelete(toDelete.id)}
          onCancel={() => setToDelete(null)}
        />
      )}
    </section>
  );
};
