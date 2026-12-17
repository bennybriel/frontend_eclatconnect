import React, { useEffect, useState } from 'react';
import { BarChart3, Eye, MessageCircle, Package, Phone, RefreshCw, TrendingUp } from 'lucide-react';
import { request } from '../../api/client';

/* Vendor workspace: how many people saw the shop and tried to reach it.
   GET /me/providers/{id}/insights?days=7|30|90 -> profile_views, listing_views, chat_taps,
   call_taps, whatsapp_taps, total_views_all_time. Taps are recorded by the public pages
   (POST /public/providers/{id}/tap, see src/utils/insights.ts). */

interface Insights {
  days: number;
  profile_views: number;
  listing_views: number;
  chat_taps: number;
  call_taps: number;
  whatsapp_taps: number;
  total_views_all_time?: number;
}

interface Props {
  providerId: string;
  isArtisan: boolean;
  isApproved: boolean;
  onOpenPublicPage: () => void;
  onAddItem: () => void;
}

const WINDOWS = [7, 30, 90] as const;
const n = (v: unknown) => (Number.isFinite(Number(v)) ? Number(v) : 0);

export const VendorInsights: React.FC<Props> = ({ providerId, isArtisan, isApproved, onOpenPublicPage, onAddItem }) => {
  const [days, setDays] = useState<(typeof WINDOWS)[number]>(30);
  const [data, setData] = useState<Insights | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let live = true;
    setState('loading');
    request<Insights>(`/me/providers/${encodeURIComponent(providerId)}/insights?days=${days}`)
      .then(res => {
        if (!live) return;
        setData(res);
        setState('ready');
      })
      .catch(err => {
        if (!live) return;
        setState(err?.status === 404 || err?.status === 405 || err?.status === 501 ? 'missing' : 'error');
      });
    return () => {
      live = false;
    };
  }, [providerId, days, tick]);

  if (state === 'missing') {
    return (
      <div className="vd-empty-card vd-soon">
        <span className="vd-empty-icon" aria-hidden="true">
          <BarChart3 size={30} />
        </span>
        <h2>Insights are not ready yet</h2>
        <p>You will see how many people viewed your shop and tapped Chat or Call.</p>
      </div>
    );
  }

  const views = n(data?.profile_views);
  const itemViews = n(data?.listing_views);
  const chats = n(data?.chat_taps);
  const calls = n(data?.call_taps);
  const whatsapp = n(data?.whatsapp_taps); // no WhatsApp button in the app; kept in the total if the server counts any
  const contacts = chats + calls + whatsapp;
  const allViews = views + itemViews;
  // Of the people who looked, how many tried to reach you
  const rate = allViews > 0 ? Math.round((contacts / allViews) * 100) : 0;
  const things = isArtisan ? 'services' : 'products';

  const cards = [
    { icon: <Eye size={20} />, value: views, label: 'Shop page views', note: 'People who opened your page' },
    { icon: <Package size={20} />, value: itemViews, label: `Views of your ${things}`, note: `People who opened one of your ${things}` },
    { icon: <MessageCircle size={20} />, value: chats, label: 'Chat taps', note: 'Tapped Chat now' },
    { icon: <Phone size={20} />, value: calls, label: 'Call taps', note: 'Tapped Call' },
    { icon: <BarChart3 size={20} />, value: n(data?.total_views_all_time), label: 'Views, all time', note: `Your shop and ${things} since counting began` },
    { icon: <TrendingUp size={20} />, value: rate, suffix: '%', label: 'Reached out', note: 'Of the people who looked, how many tapped to contact you' },
  ];

  return (
    <div className="vd-view vd-ins">
      <div className="vd-toolbar">
        <div className="vd-seg" role="group" aria-label="Time period">
          {WINDOWS.map(d => (
            <button key={d} type="button" className={days === d ? 'is-on' : ''} aria-pressed={days === d} onClick={() => setDays(d)}>
              Last {d} days
            </button>
          ))}
        </div>
        <p className="vd-toolbar-note">Counting started on 17 December 2026.</p>
        <button type="button" className="vd-btn vd-btn-outline" onClick={() => setTick(t => t + 1)} disabled={state === 'loading'}>
          <RefreshCw size={16} aria-hidden="true" /> Refresh
        </button>
      </div>

      {state === 'error' ? (
        <section className="vd-card" role="alert">
          <p>Your numbers could not be loaded. Check your connection and tap Refresh.</p>
        </section>
      ) : (
        <>
          <section className="vd-ins-grid" aria-label={`Your numbers for the last ${days} days`} aria-busy={state === 'loading'}>
            {cards.map(c => (
              <div key={c.label} className="vd-ins-card">
                <span className="vd-stat-icon" aria-hidden="true">
                  {c.icon}
                </span>
                <span className="vd-stat-value">
                  {state === 'loading' ? '…' : c.value.toLocaleString()}
                  {c.suffix && state !== 'loading' ? <small>{c.suffix}</small> : null}
                </span>
                <span className="vd-stat-label">{c.label}</span>
                <span className="vd-stat-note">{c.note}</span>
              </div>
            ))}
          </section>

          {state === 'ready' && (
            <section className="vd-card vd-ins-tips">
              <h2>{!isApproved ? 'Customers cannot see your shop right now' : allViews === 0 ? 'Get your first visitors' : contacts === 0 ? 'Turn views into messages' : 'Keep it going'}</h2>
              <ul>
                {!isApproved && <li>Your shop has to be approved and visible before customers can find it. The note at the top of your dashboard says what to do.</li>}
                {allViews === 0 && <li>Share your shop link on your WhatsApp status and in your groups.</li>}
                <li>Add clear photos and prices to every one of your {things}: people tap what they can see.</li>
                {contacts === 0 && allViews > 0 && <li>Reply quickly and keep your opening hours and area up to date, so people trust you enough to reach out.</li>}
                <li>Answer customer requests in your category: each quote puts your shop in front of a buyer.</li>
              </ul>
              <div className="vd-form-foot" style={{ borderTop: 0, paddingTop: 0 }}>
                <button type="button" className="vd-btn vd-btn-royal" onClick={onOpenPublicPage} disabled={!isApproved}>
                  View my public page
                </button>
                <button type="button" className="vd-btn vd-btn-outline" onClick={onAddItem}>
                  Add {isArtisan ? 'a service' : 'a product'}
                </button>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
};
