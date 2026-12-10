import { placeOf } from '../utils/areas';
import React, { useMemo, useState } from 'react';
import { CheckCircle2, Hourglass, PartyPopper, XCircle, Lock, MapPin, MessageSquareQuote, Plus, Search, Send, ShoppingBag, Star, Tag, Wrench } from 'lucide-react';
import { ServiceRequest, AvailabilityStatus } from '../types';
import { request } from '../api/client';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { ApConfirm, ApEmpty, ApHead, ApTabs } from '../components/AccountShell';
import { naira, timeAgo } from '../utils/time';

interface MyRequestsPageProps {
  requests: ServiceRequest[];
  onRefresh: () => void;
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const TYPE: Record<string, { label: string; icon: React.ReactNode }> = {
  SERVICE: { label: 'Service', icon: <Wrench size={13} /> },
  REQUEST: { label: 'Service', icon: <Wrench size={13} /> },
  PRODUCT: { label: 'Product', icon: <ShoppingBag size={13} /> },
  PREOWNED_REQUEST: { label: 'Used item wanted', icon: <Search size={13} /> },
  PREOWNED_SALE: { label: 'For sale', icon: <Tag size={13} /> },
};

type Filter = 'all' | 'open' | 'closed';

export const MyRequestsPage: React.FC<MyRequestsPageProps> = ({ requests, onRefresh, onNavigate, onToast }) => {
  const [filter, setFilter] = useState<Filter>('all');
  const [closing, setClosing] = useState<ServiceRequest | null>(null);
  /** found: "Found it" (POST /requests/{id}/fulfill); close: just close it */
  const [mode, setMode] = useState<'found' | 'close'>('close');
  const [busy, setBusy] = useState(false);

  const handleMarkFulfilled = async (requestId: string) => {
    try {
      await request(`/requests/${requestId}/fulfill`, 'POST').catch((err: any) => {
        // Older servers only know "close"
        if (err?.status === 404 || err?.status === 405) return request(`/requests/${requestId}/close`, 'PATCH');
        throw err;
      });
      onToast('Great, you found it. Please review the provider who helped you.', 'success');
      onRefresh();
      onNavigate('Responses');
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleClose = async (requestId: string) => {
    try {
      await request(`/requests/${requestId}/close`, 'PATCH');
      onToast('Closed. Providers can no longer send quotes.', 'success');
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const isFound = (r: ServiceRequest) => ['FULFILLED', 'FOUND', 'COMPLETED'].includes(String(r.status || '').toUpperCase());

  const handleUpdateAvailability = async (requestId: string, newStatus: AvailabilityStatus) => {
    try {
      await request(`/requests/${requestId}/availability`, 'PATCH', { availability_status: newStatus });
      const statusLabel = newStatus === 'SOLD' ? 'Sold' : newStatus === 'RESERVED' ? 'Reserved' : 'Available';
      onToast(`Item availability updated to: ${statusLabel}!`, 'success');
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const sorted = useMemo(
    () => [...requests].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()),
    [requests]
  );
  const openCount = requests.filter(r => r.status === 'OPEN').length;
  const quoteCount = requests.reduce((sum, r) => sum + (Number(r.response_count) || 0), 0);
  const shown = sorted.filter(r => (filter === 'all' ? true : filter === 'open' ? r.status === 'OPEN' : r.status !== 'OPEN'));

  const confirmClose = async () => {
    if (!closing) return;
    setBusy(true);
    if (mode === 'found' && closing.request_type !== 'PREOWNED_SALE') await handleMarkFulfilled(closing.id);
    else await handleClose(closing.id);
    setBusy(false);
    setClosing(null);
  };

  return (
    <section className="ap" aria-labelledby="ap-title">
      <ApHead
        icon={<Send size={26} />}
        title="My requests"
        sub="Everything you have asked for or put up for sale, with the quotes providers sent you."
        onBack={() => onNavigate('Account')}
        actions={
          <button type="button" className="ap-btn ap-btn-lime" onClick={() => onNavigate('Post What I Need')}>
            <Plus size={17} aria-hidden="true" /> Post what I need
          </button>
        }
        stats={[
          { value: requests.length, label: 'Posted' },
          { value: openCount, label: 'Still open' },
          { value: quoteCount, label: 'Quotes received' },
        ]}
      />

      {requests.length > 0 && (
        <div className="ap-toolbar">
          <ApTabs<Filter>
            label="Show"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', count: requests.length },
              { value: 'open', label: 'Open', count: openCount },
              { value: 'closed', label: 'Closed', count: requests.length - openCount },
            ]}
          />
        </div>
      )}

      {requests.length === 0 ? (
        <ApEmpty
          icon={<Send size={30} />}
          title="You have not posted anything yet"
          text="Tell providers around LAUTECH and Ogbomoso what you need. They reply with quotes, and you pick the best one."
        >
          <button type="button" className="ap-btn ap-btn-lime" onClick={() => onNavigate('Post What I Need')}>
            <Plus size={17} aria-hidden="true" /> Post what I need
          </button>
          <button type="button" className="ap-btn ap-btn-outline" onClick={() => onNavigate('Home')}>
            Browse the marketplace
          </button>
        </ApEmpty>
      ) : shown.length === 0 ? (
        <ApEmpty
          icon={filter === 'open' ? <Hourglass size={30} /> : <CheckCircle2 size={30} />}
          title={filter === 'open' ? 'Nothing open right now' : 'Nothing closed yet'}
          text={filter === 'open' ? 'All your requests are closed. Post a new one any time.' : 'Requests you mark as done show up here.'}
        />
      ) : (
        <div className="ap-list">
          {shown.map(req => {
            const isOpen = req.status === 'OPEN';
            const isSale = req.request_type === 'PREOWNED_SALE';
            const type = TYPE[String(req.request_type || 'SERVICE')] || TYPE.SERVICE;
            const quotes = Number(req.response_count) || 0;
            return (
              <article key={req.id} className="ap-card">
                <div className="ap-row">
                  <span className={`ap-tag${isSale ? ' is-sale' : ''}`}>
                    {type.icon} {type.label}
                  </span>
                  <span className={`ap-status ${isOpen ? 'is-open' : isFound(req) ? 'is-found' : 'is-closed'}`}>{isOpen ? 'Open' : isFound(req) ? 'Found' : 'Closed'}</span>
                  {isSale && (
                    <AvailabilityBadge
                      status={req.availability_status || 'AVAILABLE'}
                      interactive
                      size="sm"
                      onStatusChange={newStatus => handleUpdateAvailability(req.id, newStatus)}
                    />
                  )}
                  <span className="ap-when">{timeAgo(req.created_at)}</span>
                </div>

                <div className="ap-req-body">
                  <div>
                    <h3>{req.title}</h3>
                    {req.description && <p className="ap-desc">{req.description}</p>}
                    <div className="ap-meta">
                      <span>
                        <MapPin size={14} aria-hidden="true" /> {placeOf(req).line}
                      </span>
                      {(req.category_name || req.custom_category) && (
                        <span>
                          <Tag size={14} aria-hidden="true" /> {req.custom_category || req.category_name}
                        </span>
                      )}
                    </div>
                    {req.private_address && (
                      <span className="ap-private">
                        <Lock size={13} aria-hidden="true" /> {req.private_address} · only you can see this
                      </span>
                    )}
                  </div>
                  {req.budget ? (
                    <div className="ap-price">
                      <span>{isSale ? 'Price' : 'Budget'}</span>
                      <strong>{naira(req.budget)}</strong>
                    </div>
                  ) : null}
                </div>

                <div className="ap-foot">
                  {!isSale && (
                    <span className={`ap-foot-note${quotes > 0 ? ' is-good' : ''}`}>
                      <MessageSquareQuote size={16} aria-hidden="true" />
                      {quotes > 0
                        ? `${quotes} quote${quotes === 1 ? '' : 's'} received`
                        : isOpen
                        ? 'Waiting for quotes. Providers nearby can see it.'
                        : 'No quotes'}
                    </span>
                  )}
                  {isSale && (
                    <span className="ap-foot-note">
                      {isOpen ? 'Buyers can chat with you in the app.' : 'This listing is closed.'}
                    </span>
                  )}
                  {quotes > 0 && (
                    <button type="button" className="ap-btn ap-btn-lime" onClick={() => onNavigate('Responses')}>
                      See quotes ({quotes})
                    </button>
                  )}
                  {isOpen ? (
                    isSale ? (
                      <button type="button" className="ap-btn ap-btn-outline" onClick={() => { setMode('close'); setClosing(req); }}>
                        <CheckCircle2 size={16} aria-hidden="true" /> Close listing
                      </button>
                    ) : (
                      <>
                        <button type="button" className="ap-btn ap-btn-royal" onClick={() => { setMode('found'); setClosing(req); }}>
                          <PartyPopper size={16} aria-hidden="true" /> Found it
                        </button>
                        <button type="button" className="ap-btn ap-btn-outline" onClick={() => { setMode('close'); setClosing(req); }}>
                          <XCircle size={16} aria-hidden="true" /> Close
                        </button>
                      </>
                    )
                  ) : (
                    !isSale && (
                      <button type="button" className="ap-btn ap-btn-outline" onClick={() => onNavigate('Responses')}>
                        <Star size={16} aria-hidden="true" /> Review who helped you
                      </button>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {closing && (
        <ApConfirm
          title={closing.request_type === 'PREOWNED_SALE' ? 'Close this listing?' : mode === 'found' ? 'Did you find what you needed?' : 'Close this request?'}
          text={
            closing.request_type === 'PREOWNED_SALE'
              ? `"${closing.title}" will close and buyers will no longer see it.`
              : mode === 'found'
              ? `"${closing.title}" will be marked as found and closed. You can then review the provider who helped you.`
              : `"${closing.title}" will close and providers can no longer send quotes. Use this if you no longer need it or found it elsewhere.`
          }
          confirmLabel={closing.request_type === 'PREOWNED_SALE' ? 'Close listing' : mode === 'found' ? 'Yes, I found it' : 'Close request'}
          busy={busy}
          onConfirm={confirmClose}
          onCancel={() => setClosing(null)}
        />
      )}
    </section>
  );
};
