import React, { useMemo, useState } from 'react';
import { MessageButton } from '../chat/MessageButton';
import { BadgeCheck, Clock, MessageCircle, MessageSquareQuote, Phone, Plus, Send, Star } from 'lucide-react';
import { RequestResponse } from '../types';
import { cleanPhone } from '../api/client';
import { ApEmpty, ApHead, ApTabs } from '../components/AccountShell';
import { naira, timeAgo } from '../utils/time';

interface ResponsesPageProps {
  responses: RequestResponse[];
  onNavigate: (page: string) => void;
  onReviewProvider?: (target: { providerId: string; providerName: string; serviceTitle?: string }) => void;
}

type Sort = 'cheapest' | 'newest';

const time = (r: RequestResponse) => new Date(r.created_at).getTime() || 0;

export const ResponsesPage: React.FC<ResponsesPageProps> = ({ responses, onNavigate, onReviewProvider }) => {
  const [sort, setSort] = useState<Sort>('cheapest');

  // One group per request, newest activity first, so quotes for the same thing sit side by side
  const groups = useMemo(() => {
    const map = new Map<string, { title: string; items: RequestResponse[] }>();
    responses.forEach(r => {
      const key = r.request_id || r.request_title || 'other';
      if (!map.has(key)) map.set(key, { title: r.request_title || 'Your request', items: [] });
      map.get(key)!.items.push(r);
    });
    const list = [...map.entries()].map(([key, g]) => {
      const items = [...g.items].sort((a, b) => {
        if (sort === 'newest') return time(b) - time(a);
        const pa = a.price ? Number(a.price) : Infinity;
        const pb = b.price ? Number(b.price) : Infinity;
        return pa - pb || time(b) - time(a);
      });
      const priced = items.filter(i => i.price);
      const lowest = priced.length > 1 ? Math.min(...priced.map(i => Number(i.price))) : null;
      return { key, title: g.title, items, lowest, latest: Math.max(...items.map(time)) };
    });
    return list.sort((a, b) => b.latest - a.latest);
  }, [responses, sort]);

  const verifiedCount = new Set(responses.filter(r => r.verified).map(r => r.provider_id)).size;

  return (
    <section className="ap" aria-labelledby="ap-title">
      <ApHead
        icon={<MessageSquareQuote size={26} />}
        title="Quotes received"
        sub="Offers from providers for the things you asked for. Compare them, then call or WhatsApp the one you like."
        onBack={() => onNavigate('Account')}
        actions={
          <button type="button" className="ap-btn ap-btn-ghost" onClick={() => onNavigate('My Requests')}>
            <Send size={16} aria-hidden="true" /> My requests
          </button>
        }
        stats={[
          { value: responses.length, label: 'Quotes' },
          { value: groups.length, label: 'Requests' },
          { value: verifiedCount, label: 'Verified providers' },
        ]}
      />

      {responses.length > 1 && (
        <div className="ap-toolbar">
          <ApTabs<Sort>
            label="Sort quotes"
            value={sort}
            onChange={setSort}
            options={[
              { value: 'cheapest', label: 'Lowest price first' },
              { value: 'newest', label: 'Newest first' },
            ]}
          />
        </div>
      )}

      {responses.length === 0 ? (
        <ApEmpty
          icon={<MessageSquareQuote size={30} />}
          title="No quotes yet"
          text="When providers reply to your requests, their prices and messages show up here. Requests with clear details and a budget get quotes faster."
        >
          <button type="button" className="ap-btn ap-btn-lime" onClick={() => onNavigate('Post What I Need')}>
            <Plus size={17} aria-hidden="true" /> Post what I need
          </button>
          <button type="button" className="ap-btn ap-btn-outline" onClick={() => onNavigate('My Requests')}>
            See my requests
          </button>
        </ApEmpty>
      ) : (
        groups.map(group => (
          <div className="ap-group" key={group.key}>
            <h2 className="ap-group-title">
              For “{group.title}”
              <span>
                {group.items.length} quote{group.items.length === 1 ? '' : 's'}
              </span>
            </h2>
            {group.items.map(resp => {
              const providerPhone = resp.provider_phone || resp.phone;
              const providerWa = resp.provider_whatsapp || resp.whatsapp || providerPhone;
              const waNumber = cleanPhone(providerWa);
              const waMessage = encodeURIComponent(
                `Hello! I received your quote of ${resp.price ? naira(resp.price) : 'your price'} for "${resp.request_title || 'my request'}" on ECLAT CONNECT. I would like to proceed!`
              );
              const isBest = group.lowest != null && Number(resp.price) === group.lowest;
              return (
                <article key={resp.id} className={`ap-card ap-quote${isBest ? ' is-best' : ''}`}>
                  <div className="ap-quote-top">
                    <div className="ap-who">
                      <span className="ap-avatar" aria-hidden="true">
                        {(resp.provider_name || '?').trim().charAt(0).toUpperCase()}
                      </span>
                      <div className="ap-who-text">
                        <strong>{resp.provider_name}</strong>
                        {resp.verified && (
                          <span className="ap-verified">
                            <BadgeCheck size={14} aria-hidden="true" /> Verified provider
                          </span>
                        )}{' '}
                        <span>
                          <Clock size={13} aria-hidden="true" /> {timeAgo(resp.created_at)}
                        </span>
                      </div>
                    </div>
                    <div className="ap-price">
                      <span>Their price</span>
                      <strong>{resp.price ? naira(resp.price) : 'Ask them'}</strong>
                      {isBest && <em>Lowest price</em>}
                    </div>
                  </div>

                  {resp.message && <p className="ap-message">{resp.message}</p>}

                  <div className="ap-foot">
                    <MessageButton
                      target={{ about_type: 'QUOTE', about_id: resp.id, provider_id: resp.provider_id }}
                      label="Message"
                      className="ap-btn ap-btn-royal"
                      onNavigate={onNavigate}
                    />
                    {providerWa && (
                      <a className="ap-btn ap-btn-wa" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${waNumber}?text=${waMessage}`}>
                        <MessageCircle size={17} aria-hidden="true" /> WhatsApp
                      </a>
                    )}
                    {providerPhone && (
                      <a className="ap-btn ap-btn-outline" href={`tel:${providerPhone}`}>
                        <Phone size={16} aria-hidden="true" /> Call
                      </a>
                    )}
                    {onReviewProvider && (
                      <button
                        type="button"
                        className="ap-btn ap-btn-outline"
                        onClick={() =>
                          onReviewProvider({
                            providerId: resp.provider_id,
                            providerName: resp.provider_name,
                            serviceTitle: resp.request_title,
                          })
                        }
                      >
                        <Star size={16} aria-hidden="true" /> Review
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        ))
      )}
    </section>
  );
};
