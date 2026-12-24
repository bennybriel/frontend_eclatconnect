import React, { useState, useEffect } from 'react';
import { Bell, CheckCircle2, Eye, Megaphone, MessageCircle, RefreshCw, Send, Users } from 'lucide-react';
import { BroadcastItem } from '../../types';
import { request } from '../../api/client';
import { dateTime } from './adminShared';
import { SeasonKey } from '../../utils/season';
import { seasonBroadcast } from '../../utils/seasonMessages';

interface AdminBroadcastTabProps {
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

interface AudienceEstimates {
  target_audience: string;
  web_users_count: number;
  whatsapp_recipients_count: number;
  total_estimated_reach: number;
}

export const AdminBroadcastTab: React.FC<AdminBroadcastTabProps> = ({ onToast }) => {
  const [broadcasts, setBroadcasts] = useState<BroadcastItem[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [broadcasting, setBroadcasting] = useState(false);

  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetAudience, setTargetAudience] = useState<string>('ALL');
  const [channelInApp, setChannelInApp] = useState(true);
  const [channelWhatsApp, setChannelWhatsApp] = useState(true);
  // Email is off by default: an email to everyone is easy to send by mistake
  const [channelEmail, setChannelEmail] = useState(false);
  const [actionUrl, setActionUrl] = useState('');
  const [previewTab, setPreviewTab] = useState<'WHATSAPP' | 'IN_APP'>('WHATSAPP');

  const [estimates, setEstimates] = useState<AudienceEstimates | null>(null);
  const [loadingEstimates, setLoadingEstimates] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const loadHistory = async () => {
    setLoadingHistory(true);
    try {
      const data = await request<BroadcastItem[]>('/admin/broadcasts?limit=50');
      setBroadcasts(data || []);
    } catch (err: any) {
      onToast(err.message || 'Failed to load broadcast history', 'error');
    } finally {
      setLoadingHistory(false);
    }
  };

  const loadAudienceEstimates = async (audience: string) => {
    setLoadingEstimates(true);
    try {
      const data = await request<AudienceEstimates>(`/admin/broadcasts/audience-estimates?audience=${encodeURIComponent(audience)}`);
      setEstimates(data);
    } catch {
      // ignore fallback
    } finally {
      setLoadingEstimates(false);
    }
  };

  useEffect(() => {
    loadHistory();
    loadAudienceEstimates(targetAudience);
  }, []);

  useEffect(() => {
    if (!showConfirmModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !broadcasting) setShowConfirmModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showConfirmModal, broadcasting]);

  const handleAudienceChange = (newAudience: string) => {
    setTargetAudience(newAudience);
    loadAudienceEstimates(newAudience);
  };

  /** Fills in the form only; nothing goes out until an admin reviews and confirms it */
  const fillReadyMessage = (key: SeasonKey) => {
    const ready = seasonBroadcast(key);
    setTitle(ready.title);
    setMessage(ready.message);
    setActionUrl('https://eclatconnect.com');
    handleAudienceChange('WEB_ONLY');
    setChannelInApp(true);
    setChannelEmail(true);
    setChannelWhatsApp(false);
    setPreviewTab('IN_APP');
    onToast('Message filled in. Read it, then tap Review & send.', 'info');
  };

  const handleOpenConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      onToast('Please enter an announcement title', 'error');
      return;
    }
    if (!message.trim()) {
      onToast('Please enter a message body', 'error');
      return;
    }
    if (!channelInApp && !channelWhatsApp && !channelEmail) {
      onToast('Select at least one delivery channel (In-App, WhatsApp or Email)', 'error');
      return;
    }
    setShowConfirmModal(true);
  };

  const handleExecuteBroadcast = async () => {
    setShowConfirmModal(false);
    setBroadcasting(true);

    const channels: string[] = [];
    if (channelInApp) channels.push('IN_APP');
    if (channelWhatsApp) channels.push('WHATSAPP');
    if (channelEmail) channels.push('EMAIL');

    try {
      const res = await request<any>('/admin/broadcasts', 'POST', {
        title: title.trim(),
        message: message.trim(),
        target_audience: targetAudience,
        channels: channels,
        action_url: actionUrl.trim() || null,
      });

      onToast(res.message || 'Broadcast dispatched successfully!', 'success');
      setTitle('');
      setMessage('');
      setActionUrl('');
      loadHistory();
      loadAudienceEstimates(targetAudience);
    } catch (err: any) {
      onToast(err.message || 'Failed to dispatch broadcast', 'error');
    } finally {
      setBroadcasting(false);
    }
  };

  const totalBroadcasts = broadcasts.length;
  const totalInAppDelivered = broadcasts.reduce((acc, b) => acc + (b.in_app_count || 0), 0);
  const totalWhatsAppDelivered = broadcasts.reduce((acc, b) => acc + (b.whatsapp_count || 0), 0);

  return (
    <div className="adm-stack">
      {/* KPI Stats */}
      <section className="vd-stats adm-stats-4" aria-label="Broadcast metrics">
        <div className="vd-stat" style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gridTemplateRows: 'auto auto', columnGap: 10, alignItems: 'center', padding: 16, border: '1px solid var(--line)', borderRadius: 20, background: '#fff' }}>
          <span className="vd-stat-icon" aria-hidden="true"><Megaphone size={20} /></span>
          <span className="vd-stat-value">{totalBroadcasts}</span>
          <span className="vd-stat-label">Broadcasts sent</span>
        </div>
        <div className="vd-stat" style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gridTemplateRows: 'auto auto', columnGap: 10, alignItems: 'center', padding: 16, border: '1px solid var(--line)', borderRadius: 20, background: '#fff' }}>
          <span className="vd-stat-icon" aria-hidden="true"><Bell size={20} /></span>
          <span className="vd-stat-value">{totalInAppDelivered}</span>
          <span className="vd-stat-label">In-app deliveries</span>
        </div>
        <div className="vd-stat" style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gridTemplateRows: 'auto auto', columnGap: 10, alignItems: 'center', padding: 16, border: '1px solid var(--line)', borderRadius: 20, background: '#fff' }}>
          <span className="vd-stat-icon" aria-hidden="true"><MessageCircle size={20} /></span>
          <span className="vd-stat-value">{totalWhatsAppDelivered}</span>
          <span className="vd-stat-label">WhatsApp dispatches</span>
        </div>
        <div className="vd-stat is-lime" style={{ display: 'grid', gridTemplateColumns: 'auto minmax(0, 1fr)', gridTemplateRows: 'auto auto', columnGap: 10, alignItems: 'center', padding: 16, border: '1px solid #dff3a8', borderRadius: 20, background: 'linear-gradient(140deg, var(--brand-sage), #fff 80%)' }}>
          <span className="vd-stat-icon" aria-hidden="true"><Users size={20} /></span>
          <span className="vd-stat-value">{estimates ? estimates.total_estimated_reach : '…'}</span>
          <span className="vd-stat-label">Estimated reach</span>
        </div>
      </section>

      {/* Main Broadcast Composer + Live Preview */}
      <div className="adm-2col">
        <section className="vd-card">
          <header className="vd-card-head">
            <h2>
              <Send size={18} aria-hidden="true" /> New announcement
            </h2>
            <span className="adm-type">Multi-channel</span>
          </header>

          <form onSubmit={handleOpenConfirm} className="adm-form-stack">
            <div>
              <span className="vd-label">Ready-made messages</span>
              <div className="adm-check-row">
                <button type="button" className="vd-btn vd-btn-outline adm-sm" onClick={() => fillReadyMessage('christmas')}>
                  Christmas message
                </button>
                <button type="button" className="vd-btn vd-btn-outline adm-sm" onClick={() => fillReadyMessage('new-year')}>
                  New Year message
                </button>
              </div>
              <p className="adm-page-sub" style={{ fontSize: 12.5, marginTop: 6 }}>
                Fills in the form for every registered account, by email and in the app. You still review it before it goes out.
              </p>
            </div>
            <div>
              <label className="vd-label" htmlFor="adm-bc-audience">
                1. Target audience
              </label>
              <select
                id="adm-bc-audience"
                className="vd-input"
                value={targetAudience}
                onChange={e => handleAudienceChange(e.target.value)}
              >
                <option value="ALL">All Users (Web Accounts &amp; WhatsApp Contacts)</option>
                <option value="WHATSAPP_ONLY">WhatsApp Users Only (Registered Phones &amp; Inbound Leads)</option>
                <option value="WEB_ONLY">Web Accounts Only (All Active Registered Accounts)</option>
                <option value="PROVIDERS">Vendors &amp; Artisans Only (Verified Service Providers)</option>
                <option value="VENDORS">Business Vendors Only (Shops, no artisans)</option>
                <option value="ARTISANS">Artisans Only (Skilled Professionals)</option>
                <option value="CUSTOMERS">Customers Only (Non-Vendor Registered Users)</option>
              </select>

              <div className="adm-app-tags" style={{ marginTop: 8, alignItems: 'center' }}>
                <span className="vd-label-note">Estimated reach:</span>
                {loadingEstimates ? (
                  <span className="vd-label-note">Calculating…</span>
                ) : estimates ? (
                  <>
                    <span className="adm-type">{estimates.web_users_count} Web users</span>
                    <span className="adm-pill is-approved">{estimates.whatsapp_recipients_count} WhatsApp phones</span>
                  </>
                ) : null}
              </div>
            </div>

            <div>
              <span className="vd-label">2. Delivery channels</span>
              <div className="adm-check-row">
                <label className="adm-check-pill">
                  <input type="checkbox" checked={channelInApp} onChange={e => setChannelInApp(e.target.checked)} />
                  <span>Web In-App (Notification Bell)</span>
                </label>
                <label className="adm-check-pill">
                  <input type="checkbox" checked={channelWhatsApp} onChange={e => setChannelWhatsApp(e.target.checked)} />
                  <span>WhatsApp Cloud API</span>
                </label>
                <label className="adm-check-pill">
                  <input type="checkbox" checked={channelEmail} onChange={e => setChannelEmail(e.target.checked)} />
                  <span>Email</span>
                </label>
              </div>
            </div>

            <div>
              <label className="vd-label" htmlFor="adm-bc-title">
                3. Subject / title *
              </label>
              <input
                id="adm-bc-title"
                type="text"
                className="vd-input"
                placeholder="e.g. Platform Update: New Verified Artisans in Ogbomoso"
                value={title}
                onChange={e => setTitle(e.target.value)}
                maxLength={150}
                required
              />
            </div>

            <div>
              <label className="vd-label" htmlFor="adm-bc-msg">
                <span>4. Announcement message *</span>
                <span className="vd-label-note">{message.length} chars</span>
              </label>
              <textarea
                id="adm-bc-msg"
                className="vd-input vd-textarea"
                rows={5}
                placeholder="Write your announcement message. Supports WhatsApp formatting like *bold* and _italics_…"
                value={message}
                onChange={e => setMessage(e.target.value)}
                required
              />
            </div>

            <div>
              <label className="vd-label" htmlFor="adm-bc-url">
                5. Action link (optional)
              </label>
              <input
                id="adm-bc-url"
                type="text"
                className="vd-input"
                placeholder="e.g. https://eclatconnect.com/requests or /products"
                value={actionUrl}
                onChange={e => setActionUrl(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className="vd-btn vd-btn-lime vd-btn-block"
              disabled={broadcasting || (!channelInApp && !channelWhatsApp && !channelEmail) || !title.trim() || !message.trim()}
            >
              <Send size={16} aria-hidden="true" />
              {broadcasting ? 'Dispatching broadcast…' : 'Review & send broadcast'}
            </button>
          </form>
        </section>

        {/* Live Recipient Preview */}
        <section className="vd-card adm-form-stack">
          <header className="vd-card-head" style={{ marginBottom: 0 }}>
            <h2>
              <Eye size={18} aria-hidden="true" /> Live preview
            </h2>
            <div className="vd-seg" role="tablist" aria-label="Preview format">
              <button
                type="button"
                role="tab"
                aria-selected={previewTab === 'WHATSAPP'}
                className={previewTab === 'WHATSAPP' ? 'is-on' : ''}
                onClick={() => setPreviewTab('WHATSAPP')}
              >
                WhatsApp
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={previewTab === 'IN_APP'}
                className={previewTab === 'IN_APP' ? 'is-on' : ''}
                onClick={() => setPreviewTab('IN_APP')}
              >
                In-App
              </button>
            </div>
          </header>

          {previewTab === 'WHATSAPP' ? (
            <div className="adm-bc-preview-wa">
              <div className="adm-bc-bubble">
                <div style={{ fontWeight: 800, color: '#075E54', marginBottom: 6 }}>ECLAT CONNECT Announcement</div>
                {title ? (
                  <div style={{ fontWeight: 800, fontSize: 14.5, marginBottom: 8, color: '#128C7E' }}>{title}</div>
                ) : (
                  <div style={{ color: '#8a8492', fontStyle: 'italic', marginBottom: 8 }}>[Announcement title]</div>
                )}
                <div style={{ whiteSpace: 'pre-wrap', marginBottom: 10 }}>
                  {message || (
                    <span style={{ color: '#8a8492', fontStyle: 'italic' }}>
                      [Your announcement body will appear here for WhatsApp recipients…]
                    </span>
                  )}
                </div>
                <div style={{ color: '#007aff', wordBreak: 'break-all', marginBottom: 8 }}>
                  {actionUrl || 'https://eclatconnect.com'}
                </div>
                <div style={{ borderTop: '1px solid #f0edf3', paddingTop: 6, fontSize: 11.5, color: '#8a8492', display: 'flex', justifyContent: 'space-between' }}>
                  <span>ECLAT CONNECT · Ogbomoso</span>
                  <span>12:00 PM ✓✓</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="adm-bc-preview-app">
              <div className="adm-bc-app-card">
                <div className="adm-role-card-head" style={{ marginBottom: 6 }}>
                  <span className="adm-type">Announcement</span>
                  <span className="vd-label-note">Just now</span>
                </div>
                <strong style={{ display: 'block', fontSize: 15.5, marginBottom: 6 }}>
                  {title || '[Announcement title]'}
                </strong>
                <p style={{ margin: 0, fontSize: 13.5, color: 'var(--ink-2)', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
                  {message || '[Notification body shown inside the user notification tray…]'}
                </p>
              </div>
            </div>
          )}

          <p className="adm-page-sub" style={{ fontSize: 12.5, marginTop: 0 }}>
            When both channels are selected, registered web users receive an in-app bell alert and recipients with WhatsApp numbers receive the message directly.
          </p>
        </section>
      </div>

      {/* Broadcast History */}
      <section className="vd-card">
        <header className="vd-card-head">
          <h2>
            <Megaphone size={18} aria-hidden="true" /> Past broadcast history <small>{broadcasts.length}</small>
          </h2>
          <button type="button" className="vd-btn vd-btn-outline adm-sm" onClick={loadHistory} disabled={loadingHistory}>
            <RefreshCw size={14} aria-hidden="true" /> {loadingHistory ? 'Refreshing…' : 'Refresh'}
          </button>
        </header>

        {broadcasts.length === 0 ? (
          <div className="adm-clear">
            <CheckCircle2 size={20} aria-hidden="true" />
            <p>No broadcasts sent yet. Use the composer above to send your first announcement.</p>
          </div>
        ) : (
          <div className="adm-table-card" style={{ padding: 0 }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th scope="col">Date &amp; time</th>
                  <th scope="col">Announcement</th>
                  <th scope="col">Audience</th>
                  <th scope="col">Channels</th>
                  <th scope="col">Delivery</th>
                  <th scope="col">Sender</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {broadcasts.map(b => (
                  <tr key={b.id}>
                    <td data-label="Date & time" style={{ whiteSpace: 'nowrap', fontSize: 12.5, color: 'var(--ink-2)' }}>
                      {dateTime(b.created_at)}
                    </td>
                    <td data-label="Announcement">
                      <strong style={{ display: 'block', marginBottom: 2 }}>{b.title}</strong>
                      <span style={{ fontSize: 12.5, color: 'var(--ink-2)', display: 'block', maxWidth: 320, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {b.message}
                      </span>
                    </td>
                    <td data-label="Audience">
                      <span className="adm-role">{b.target_audience}</span>
                    </td>
                    <td data-label="Channels">
                      <div className="adm-app-tags">
                        {b.channels.includes('IN_APP') && <span className="adm-type">In-App</span>}
                        {b.channels.includes('WHATSAPP') && <span className="adm-pill is-approved">WhatsApp</span>}
                        {b.channels.includes('EMAIL') && <span className="adm-type">Email</span>}
                      </div>
                    </td>
                    <td data-label="Delivery">
                      <strong style={{ display: 'block', fontSize: 13 }}>{b.total_recipients} total</strong>
                      <span style={{ fontSize: 12, color: 'var(--ink-2)' }}>
                        {b.in_app_count} web · {b.whatsapp_count} WhatsApp
                      </span>
                    </td>
                    <td data-label="Sender" style={{ fontSize: 13 }}>
                      {b.sender_name || b.sender_email || 'Administrator'}
                    </td>
                    <td data-label="Status">
                      <span className="adm-pill is-approved">{b.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {showConfirmModal && (
        <div
          className="adm-overlay"
          role="presentation"
          onMouseDown={e => e.target === e.currentTarget && !broadcasting && setShowConfirmModal(false)}
        >
          <div className="adm-dialog" role="dialog" aria-modal="true" aria-labelledby="adm-bc-confirm-title" style={{ maxWidth: 520 }}>
            <div className="adm-dialog-head">
              <h2 id="adm-bc-confirm-title">Confirm broadcast dispatch</h2>
              <button
                type="button"
                className="adm-dialog-close"
                onClick={() => setShowConfirmModal(false)}
                aria-label="Close"
                disabled={broadcasting}
              >
                ×
              </button>
            </div>
            <p>You are about to dispatch an official announcement across the selected channels:</p>

            <div className="adm-role-card" style={{ marginBottom: 14 }}>
              <div style={{ marginBottom: 6 }}>
                <strong>Title:</strong> {title}
              </div>
              <div style={{ marginBottom: 6 }}>
                <strong>Audience:</strong> {targetAudience}
              </div>
              <div style={{ marginBottom: 6 }}>
                <strong>Channels:</strong>{' '}
                {channelInApp && <span className="adm-type" style={{ marginRight: 6 }}>In-App</span>}
                {channelWhatsApp && <span className="adm-pill is-approved" style={{ marginRight: 6 }}>WhatsApp</span>}
                {channelEmail && <span className="adm-type">Email</span>}
              </div>
              <div>
                <strong>Estimated reach:</strong>{' '}
                {estimates ? `${estimates.web_users_count} web users, ${estimates.whatsapp_recipients_count} WhatsApp contacts` : 'Estimating…'}
              </div>
            </div>

            <p style={{ fontSize: 13, color: '#9a5b00', fontWeight: 700, margin: 0 }}>
              Once dispatched, this announcement is sent immediately to all eligible recipients.
            </p>

            <div className="adm-dialog-actions">
              <button type="button" className="vd-btn vd-btn-outline" onClick={() => setShowConfirmModal(false)} disabled={broadcasting}>
                Cancel
              </button>
              <button type="button" className="vd-btn vd-btn-royal" onClick={handleExecuteBroadcast} disabled={broadcasting}>
                {broadcasting ? 'Sending…' : 'Confirm & dispatch now'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
