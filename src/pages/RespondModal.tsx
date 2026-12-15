import { placeOf } from '../utils/areas';
import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Hourglass, Lock, MapPin, MessageCircle, MessageSquareQuote, Plus, Send, Store, Tag } from 'lucide-react';
import { Provider, ServiceRequest } from '../types';
import { request } from '../api/client';
import { Pop, PpField, PpNotice } from '../components/PopShell';
import { naira, timeAgo } from '../utils/time';
import { hideContacts } from '../chat/offPlatform';
import { useChat } from '../chat/ChatContext';

interface RespondModalProps {
  serviceRequest: ServiceRequest;
  myProviders: Provider[];
  onClose: () => void;
  onSuccess: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const TYPE_LABEL: Record<string, string> = {
  SERVICE: 'Service',
  REQUEST: 'Service',
  PRODUCT: 'Product',
  PREOWNED_REQUEST: 'Used item wanted',
  PREOWNED_SALE: 'For sale',
};

const TIPS = ['When I can do it: ', "What's included: ", 'How long it takes: ', 'Warranty: '];

export const RespondModal: React.FC<RespondModalProps> = ({ serviceRequest, myProviders, onClose, onSuccess, onToast }) => {
  const approved = myProviders.filter(p => p.status === 'APPROVED');
  const [providerId, setProviderId] = useState(approved[0]?.id || myProviders[0]?.id || '');
  // The shop list can arrive after this opens: pick the shop then, or the post goes out without one
  useEffect(() => {
    if (!providerId || !myProviders.some(p => p.id === providerId)) setProviderId(approved[0]?.id || myProviders[0]?.id || '');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [myProviders]);
  const [price, setPrice] = useState(serviceRequest.budget ? String(serviceRequest.budget) : '');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [problem, setProblem] = useState<{ field: 'profile' | 'message'; msg: string } | null>(null);
  // After sending: the quote's id, so the vendor can start the chat with the customer from it
  const [sent, setSent] = useState<{ id: string } | null>(null);
  const [opening, setOpening] = useState(false);
  const { openChat } = useChat();

  const canQuote = approved.length > 0;
  const budget = serviceRequest.budget ? Number(serviceRequest.budget) : 0;
  const priceChips = budget ? [Math.round(budget * 0.9), budget, Math.round(budget * 1.1)].filter((v, i, a) => v > 0 && a.indexOf(v) === i) : [];

  const handleSubmit = async (e?: { preventDefault: () => void }) => {
    e?.preventDefault();
    if (!providerId) {
      setProblem({ field: 'profile', msg: 'Choose the profile you are quoting as.' });
      return;
    }
    if (!message.trim()) {
      setProblem({ field: 'message', msg: 'Tell the customer how you can help.' });
      document.getElementById('pp-quote-msg')?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res: any = await request('/responses', 'POST', {
        request_id: serviceRequest.id,
        provider_id: providerId,
        price: price ? Number(price) : undefined,
        message: message.trim(),
      });
      onToast('Your quote has been sent to the customer.', 'success');
      const id = res?.id || res?.response?.id || res?.data?.id;
      if (id) setSent({ id: String(id) });
      else onSuccess();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const addTip = (prefix: string) => {
    setProblem(null);
    setMessage(m => (m.trim() ? `${m.replace(/\s+$/, '')}\n${prefix}` : prefix));
    requestAnimationFrame(() => {
      const ta = document.getElementById('pp-quote-msg') as HTMLTextAreaElement | null;
      if (ta) {
        ta.focus();
        ta.setSelectionRange(ta.value.length, ta.value.length);
      }
    });
  };

  const chosen = myProviders.find(p => p.id === providerId);

  // Start the chat with the customer about this quote. If the server does not allow a vendor to
  // start it, say how the customer will reach them instead of showing an error.
  const messageCustomer = async () => {
    if (!sent) return;
    setOpening(true);
    let refused = false;
    await openChat(
      { about_type: 'QUOTE', about_id: sent.id, provider_id: providerId },
      { onError: () => (refused = true) }
    );
    setOpening(false);
    if (refused) onToast('The customer can now chat with you from your quote. Their messages will arrive in Messages.', 'info');
    onSuccess();
  };

  if (sent)
    return (
      <Pop
        icon={<CheckCircle2 size={24} />}
        title="Quote sent"
        sub={`The customer has your quote for "${serviceRequest.title}". Start the conversation now, or wait for them to message you.`}
        onClose={onSuccess}
        footer={
          <>
            <button type="button" className="pp-btn pp-btn-quiet" onClick={onSuccess} disabled={opening}>
              Done
            </button>
            <button type="button" className="pp-btn pp-btn-main" onClick={messageCustomer} disabled={opening}>
              <MessageCircle size={16} aria-hidden="true" /> {opening ? 'Opening the chat…' : 'Message the customer'}
            </button>
          </>
        }
      >
        <PpNotice tone="good" icon={<MessageCircle size={18} />}>Replies come to your Messages, and you get a notification when the customer writes.</PpNotice>
      </Pop>
    );

  return (
    <Pop
      icon={<MessageSquareQuote size={24} />}
      title="Send a quote"
      sub="The customer gets your price and message, and can chat with you in the app."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="pp-btn pp-btn-quiet" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="pp-quote-form" className="pp-btn pp-btn-main" disabled={submitting || !canQuote}>
            {submitting ? (
              <>
                <span className="pp-spinner" aria-hidden="true" /> Sending…
              </>
            ) : (
              <>
                <Send size={18} aria-hidden="true" /> Send quote
              </>
            )}
          </button>
        </>
      }
    >
      {/* What they are replying to */}
      <div className="pp-summary">
        <div className="pp-summary-tags">
          <span className="pp-tag">
            <Tag size={12} aria-hidden="true" /> {TYPE_LABEL[String(serviceRequest.request_type || 'SERVICE')] || 'Request'}
          </span>
          {(serviceRequest.category_name || serviceRequest.custom_category) && (
            <span className="pp-tag">{serviceRequest.custom_category || serviceRequest.category_name}</span>
          )}
        </div>
        <h3>{serviceRequest.title}</h3>
        {serviceRequest.description && <p>{hideContacts(serviceRequest.description)}</p>}
        <div className="pp-summary-meta">
          <span>
            <MapPin size={14} aria-hidden="true" /> {placeOf(serviceRequest).line}
          </span>
          {serviceRequest.created_at && (
            <span>
              <Clock size={14} aria-hidden="true" /> {timeAgo(serviceRequest.created_at)}
            </span>
          )}
          {budget > 0 && (
            <span>
              Budget <b>{naira(budget)}</b>
            </span>
          )}
        </div>
        <div className="pp-private">
          <Lock size={13} aria-hidden="true" /> Their exact address stays private until they choose you.
        </div>
      </div>

      {!canQuote &&
        (myProviders.length === 0 ? (
          <PpNotice tone="warn" icon={<Store size={20} />} title="Set up your business profile first">
            Customers only see quotes from approved businesses and professionals. Create your profile from your dashboard.
          </PpNotice>
        ) : (
          <PpNotice tone="warn" icon={<Hourglass size={20} />} title="Your profile is being reviewed">
            You can send quotes as soon as the ECLAT CONNECT team approves it. This usually takes a short while.
          </PpNotice>
        ))}

      <form id="pp-quote-form" onSubmit={handleSubmit}>
        {/* Who is quoting */}
        {myProviders.length > 0 && (
          <PpField label="Quoting as" error={problem?.field === 'profile' ? problem.msg : null}>
            {approved.length > 1 ? (
              <div className="pp-choices" role="radiogroup" aria-label="Quoting as">
                {myProviders.map(p => {
                  const ok = p.status === 'APPROVED';
                  return (
                    <button
                      key={p.id}
                      type="button"
                      role="radio"
                      aria-checked={providerId === p.id}
                      disabled={!ok}
                      className={`pp-choice${providerId === p.id ? ' is-on' : ''}`}
                      onClick={() => {
                        setProviderId(p.id);
                        setProblem(null);
                      }}
                    >
                      <span className="pp-radio" aria-hidden="true" />
                      <span className="pp-choice-text">
                        {p.name}
                        <small>{ok ? 'Approved' : 'Under review'}</small>
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="pp-as">
                <span className="pp-as-avatar" aria-hidden="true">
                  {(chosen?.name || '?').trim().charAt(0).toUpperCase()}
                </span>
                <span>
                  <strong>{chosen?.name}</strong>
                  <small>{chosen?.status === 'APPROVED' ? 'Approved profile' : 'Under review'}</small>
                </span>
              </div>
            )}
          </PpField>
        )}

        <PpField label="Your price" htmlFor="pp-quote-price" note="Optional">
          <div className="pp-input">
            <span className="pp-naira" aria-hidden="true">
              ₦
            </span>
            <input
              id="pp-quote-price"
              type="number"
              min="0"
              inputMode="numeric"
              placeholder="e.g. 4500"
              value={price}
              onChange={e => setPrice(e.target.value)}
            />
          </div>
          {priceChips.length > 0 && (
            <div className="pp-chips" aria-label="Quick prices">
              {priceChips.map(v => (
                <button key={v} type="button" className={`pp-chip${Number(price) === v ? ' is-on' : ''}`} onClick={() => setPrice(String(v))}>
                  {naira(v)}
                  {v === budget ? ' · their budget' : ''}
                </button>
              ))}
            </div>
          )}
          <p className="pp-hint">Leave it empty if you need to see the job first.</p>
        </PpField>

        <PpField
          label="Your message"
          htmlFor="pp-quote-msg"
          note={<span className="pp-counter">{message.length}/1000</span>}
          error={problem?.field === 'message' ? problem.msg : null}
        >
          <div className={`pp-input is-area${problem?.field === 'message' ? ' is-bad' : ''}`}>
            <textarea
              id="pp-quote-msg"
              maxLength={1000}
              placeholder="How you can help, when you can start, what is included, and any warranty."
              value={message}
              onChange={e => {
                setMessage(e.target.value);
                if (problem?.field === 'message') setProblem(null);
              }}
            />
          </div>
          <div className="pp-chips" aria-label="Add to your message">
            {TIPS.map(t => (
              <button key={t} type="button" className="pp-chip is-soft" onClick={() => addTip(t)}>
                <Plus size={13} aria-hidden="true" /> {t.replace(/:\s*$/, '')}
              </button>
            ))}
          </div>
        </PpField>
      </form>
    </Pop>
  );
};
