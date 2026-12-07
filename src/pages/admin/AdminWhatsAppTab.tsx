import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageCircle,
  MousePointerClick,
  Phone,
  RefreshCw,
  Search,
  Send,
  Terminal,
} from 'lucide-react';
import { WhatsAppLog } from '../../types';
import { request, cleanPhone } from '../../api/client';
import { AdmSearch, dateTime } from './adminShared';

interface AdminWhatsAppTabProps {
  logs: WhatsAppLog[];
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const FOLLOWUP_LABELS: Record<string, string> = {
  PENDING: 'Needs follow-up',
  IN_PROGRESS: 'In progress',
  FOLLOWED_UP: 'Followed up',
  RESOLVED: 'Resolved',
  NO_ACTION_NEEDED: 'No action needed',
};

export const AdminWhatsAppTab: React.FC<AdminWhatsAppTabProps> = ({
  logs,
  onRefresh,
  onToast,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [directionFilter, setDirectionFilter] = useState<'ALL' | 'INBOUND' | 'OUTBOUND' | 'LEAD_CLICK'>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'PENDING' | 'IN_PROGRESS' | 'FOLLOWED_UP' | 'RESOLVED' | 'NO_ACTION_NEEDED'>('ALL');
  const [activityFilter, setActivityFilter] = useState<string>('ALL');
  const [limit, setLimit] = useState(40);

  const [editingLogId, setEditingLogId] = useState<string | null>(null);
  const [followUpStatus, setFollowUpStatus] = useState<string>('PENDING');
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [savingFollowUp, setSavingFollowUp] = useState(false);

  const [directPhone, setDirectPhone] = useState('');
  const [directMessage, setDirectMessage] = useState('');
  const [sendingDirect, setSendingDirect] = useState(false);
  const [showSendBox, setShowSendBox] = useState(false);

  const [showSimulator, setShowSimulator] = useState(false);
  const [simPhone, setSimPhone] = useState('08012345678');
  const [simMessage, setSimMessage] = useState('MENU');
  const [simulating, setSimulating] = useState(false);
  const [botReply, setBotReply] = useState<string | null>(null);

  const totalActivities = logs.length;
  const inboundCount = logs.filter(l => l.direction === 'INBOUND').length;
  const outboundCount = logs.filter(l => l.direction === 'OUTBOUND').length;
  const leadClicksCount = logs.filter(l => l.direction === 'LEAD_CLICK' || l.activity_type === 'DIRECT_CONTACT_CLICK').length;
  const pendingFollowups = logs.filter(l => l.follow_up_status === 'PENDING').length;
  const resolvedCount = logs.filter(l => l.follow_up_status === 'FOLLOWED_UP' || l.follow_up_status === 'RESOLVED').length;

  const filteredLogs = logs.filter(l => {
    if (directionFilter !== 'ALL' && l.direction !== directionFilter) return false;
    if (statusFilter !== 'ALL' && (l.follow_up_status || 'PENDING') !== statusFilter) return false;
    if (activityFilter !== 'ALL' && (l.activity_type || 'GENERAL_MESSAGE') !== activityFilter) return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const matchPhone = l.phone?.toLowerCase().includes(q);
      const matchSender = l.sender_name?.toLowerCase().includes(q);
      const matchContent = l.content?.toLowerCase().includes(q);
      const matchNotes = l.admin_notes?.toLowerCase().includes(q);
      const matchUser = l.user_name?.toLowerCase().includes(q);
      if (!matchPhone && !matchSender && !matchContent && !matchNotes && !matchUser) return false;
    }
    return true;
  });

  const handleStartFollowUp = (log: WhatsAppLog) => {
    setEditingLogId(log.id);
    setFollowUpStatus(log.follow_up_status || 'PENDING');
    setAdminNotes(log.admin_notes || '');
  };

  const handleSaveFollowUp = async (logId: string) => {
    setSavingFollowUp(true);
    try {
      await request(`/admin/whatsapp-logs/${logId}/follow-up`, 'PATCH', {
        follow_up_status: followUpStatus,
        admin_notes: adminNotes.trim(),
      });
      onToast('Follow-up record saved successfully!', 'success');
      setEditingLogId(null);
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSavingFollowUp(false);
    }
  };

  const handleSendDirectWhatsApp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!directPhone.trim() || !directMessage.trim()) return;
    setSendingDirect(true);
    try {
      await request('/admin/whatsapp/send', 'POST', {
        phone: directPhone.trim(),
        message: directMessage.trim(),
      });
      onToast(`WhatsApp message dispatched to ${directPhone}!`, 'success');
      setDirectMessage('');
      setShowSendBox(false);
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSendingDirect(false);
    }
  };

  const handleSimulate = async () => {
    if (!simMessage.trim()) return;
    setSimulating(true);
    try {
      const res = await request<{ response: string }>('/whatsapp/simulate', 'POST', {
        phone: simPhone.trim(),
        name: 'Simulation User',
        message: simMessage.trim(),
      });
      setBotReply(res.response);
      onToast('Simulated WhatsApp command executed!', 'success');
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSimulating(false);
    }
  };

  const statCardStyle: React.CSSProperties = {
    display: 'grid',
    gridTemplateColumns: 'auto minmax(0, 1fr)',
    gridTemplateRows: 'auto auto',
    columnGap: 10,
    alignItems: 'center',
    padding: 16,
    border: '1px solid var(--line)',
    borderRadius: 20,
    background: '#fff',
  };

  return (
    <div className="adm-stack">
      <WhatsAppStats />
      {/* Header Controls & KPI Metrics */}
      <div className="adm-toolbar">
        <div className="vd-seg" role="tablist" aria-label="Direction">
          {(
            [
              ['ALL', 'All', totalActivities],
              ['INBOUND', 'Inbound', inboundCount],
              ['OUTBOUND', 'Outbound', outboundCount],
              ['LEAD_CLICK', 'Lead clicks', leadClicksCount],
            ] as const
          ).map(([val, label, count]) => (
            <button
              key={val}
              type="button"
              role="tab"
              aria-selected={directionFilter === val}
              className={directionFilter === val ? 'is-on' : ''}
              onClick={() => {
                setDirectionFilter(val);
                setLimit(40);
              }}
            >
              {label} <span>{count}</span>
            </button>
          ))}
        </div>

        <div className="adm-toolbar-right">
          <button type="button" className="vd-btn vd-btn-lime adm-sm" onClick={() => setShowSendBox(s => !s)}>
            <Send size={15} aria-hidden="true" /> {showSendBox ? 'Hide sender' : 'Send message'}
          </button>
          <button type="button" className="vd-btn vd-btn-outline adm-sm" onClick={() => setShowSimulator(s => !s)}>
            <Terminal size={15} aria-hidden="true" /> {showSimulator ? 'Close simulator' : 'Bot simulator'}
          </button>
          <button type="button" className="vd-btn vd-btn-outline adm-sm" onClick={onRefresh}>
            <RefreshCw size={15} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      <section className="vd-stats adm-stats" aria-label="WhatsApp metrics">
        <div style={statCardStyle}>
          <span className="vd-stat-icon" aria-hidden="true"><MessageCircle size={20} /></span>
          <span className="vd-stat-value">{totalActivities}</span>
          <span className="vd-stat-label">Total activities</span>
        </div>
        <div style={statCardStyle}>
          <span className="vd-stat-icon" aria-hidden="true"><MessageCircle size={20} /></span>
          <span className="vd-stat-value">{inboundCount}</span>
          <span className="vd-stat-label">Inbound messages</span>
        </div>
        <div style={statCardStyle}>
          <span className="vd-stat-icon" aria-hidden="true"><Send size={20} /></span>
          <span className="vd-stat-value">{outboundCount}</span>
          <span className="vd-stat-label">Outbound delivered</span>
        </div>
        <div style={statCardStyle}>
          <span className="vd-stat-icon" aria-hidden="true"><MousePointerClick size={20} /></span>
          <span className="vd-stat-value">{leadClicksCount}</span>
          <span className="vd-stat-label">Web leads clicked</span>
        </div>
        <div style={statCardStyle}>
          <span className="vd-stat-icon" aria-hidden="true" style={{ background: '#fff4d6', color: '#8a5a00' }}><Clock size={20} /></span>
          <span className="vd-stat-value">{pendingFollowups}</span>
          <span className="vd-stat-label">Needs follow-up</span>
        </div>
        <div style={statCardStyle}>
          <span className="vd-stat-icon" aria-hidden="true" style={{ background: '#e3f6e9', color: '#13794a' }}><CheckCircle2 size={20} /></span>
          <span className="vd-stat-value">{resolvedCount}</span>
          <span className="vd-stat-label">Followed up</span>
        </div>
      </section>

      {/* Direct Admin Outbound WhatsApp Sender */}
      {showSendBox && (
        <form onSubmit={handleSendDirectWhatsApp} className="vd-card adm-callout-green adm-form-stack">
          <header className="vd-card-head" style={{ marginBottom: 0 }}>
            <h2>
              <Send size={18} aria-hidden="true" /> Send direct WhatsApp message
            </h2>
          </header>
          <p className="adm-page-sub" style={{ marginTop: 0 }}>
            Send an official message directly from your registered WhatsApp Cloud API number to follow up with a student, artisan, or provider.
          </p>
          <div className="adm-wa-send-grid">
            <input
              className="vd-input"
              aria-label="Recipient phone"
              placeholder="Recipient phone (e.g. 08012345678)"
              value={directPhone}
              onChange={e => setDirectPhone(e.target.value)}
              required
            />
            <input
              className="vd-input"
              aria-label="Follow-up message"
              placeholder="Type your follow-up message…"
              value={directMessage}
              onChange={e => setDirectMessage(e.target.value)}
              required
            />
            <button type="submit" className="vd-btn vd-btn-lime" disabled={sendingDirect}>
              {sendingDirect ? 'Sending…' : 'Send message'}
            </button>
          </div>
        </form>
      )}

      {/* Simulator Drawer */}
      {showSimulator && (
        <section className="vd-card adm-form-stack">
          <header className="vd-card-head" style={{ marginBottom: 0 }}>
            <h2>
              <Terminal size={18} aria-hidden="true" /> Conversational bot simulator
            </h2>
          </header>
          <p className="adm-page-sub" style={{ marginTop: 0 }}>
            Simulate incoming commands (e.g. <code>MENU</code>, <code>SEARCH laundry</code>, <code>REQUEST Need fan repair | Skilled Trades | 4000 | Under G</code>, <code>LEADS</code>).
          </p>
          <div className="adm-wa-sim-row" style={{ marginBottom: 0 }}>
            <input
              className="vd-input adm-wa-sim-phone"
              aria-label="Simulator sender phone"
              placeholder="Sender phone (080…)"
              value={simPhone}
              onChange={e => setSimPhone(e.target.value)}
            />
            <input
              className="vd-input"
              aria-label="Simulator command"
              placeholder="Message (e.g. MENU or SEARCH barbing)"
              value={simMessage}
              onChange={e => setSimMessage(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSimulate()}
              style={{ flex: 1, minWidth: 180 }}
            />
            <button type="button" className="vd-btn vd-btn-lime" onClick={handleSimulate} disabled={simulating || !simMessage.trim()}>
              {simulating ? 'Sending…' : 'Test bot'}
            </button>
          </div>
          {botReply && (
            <div className="adm-wa-bot-reply">
              <div style={{ color: '#25D366', fontWeight: 800, marginBottom: 6 }}>Bot reply:</div>
              {botReply}
            </div>
          )}
        </section>
      )}

      {/* Search & Filter Row */}
      <div className="adm-toolbar">
        <AdmSearch
          value={searchTerm}
          onChange={v => {
            setSearchTerm(v);
            setLimit(40);
          }}
          placeholder="Search phone, sender, message or notes"
          icon={<Search size={16} aria-hidden="true" />}
        />

        <div className="adm-toolbar-right">
          <select
            className="adm-select"
            aria-label="Follow-up status filter"
            value={statusFilter}
            onChange={e => {
              setStatusFilter(e.target.value as any);
              setLimit(40);
            }}
          >
            <option value="ALL">All follow-up statuses</option>
            <option value="PENDING">Needs follow-up</option>
            <option value="IN_PROGRESS">In progress</option>
            <option value="FOLLOWED_UP">Followed up</option>
            <option value="RESOLVED">Resolved</option>
            <option value="NO_ACTION_NEEDED">No action needed</option>
          </select>

          <select
            className="adm-select"
            aria-label="Activity type filter"
            value={activityFilter}
            onChange={e => {
              setActivityFilter(e.target.value);
              setLimit(40);
            }}
          >
            <option value="ALL">All activities</option>
            <option value="REQUEST_POSTED">Requests posted</option>
            <option value="QUOTE_SUBMITTED">Quotes submitted</option>
            <option value="DIRECT_CONTACT_CLICK">Direct contact clicks</option>
            <option value="SEARCH_QUERY">Search queries</option>
            <option value="GENERAL_ENQUIRY">Inquiries</option>
            <option value="MENU_INQUIRY">Menu views</option>
          </select>

          {(searchTerm || directionFilter !== 'ALL' || statusFilter !== 'ALL' || activityFilter !== 'ALL') && (
            <button
              type="button"
              className="vd-btn vd-btn-outline adm-sm"
              onClick={() => {
                setSearchTerm('');
                setDirectionFilter('ALL');
                setStatusFilter('ALL');
                setActivityFilter('ALL');
                setLimit(40);
              }}
            >
              Reset
            </button>
          )}
        </div>
      </div>

      {/* Activities Feed */}
      {filteredLogs.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <MessageCircle size={28} />
          </span>
          <h2>No WhatsApp activity found</h2>
          <p>Nothing matches the current filters.</p>
        </section>
      ) : (
        <>
          <ul className="adm-cards">
            {filteredLogs.slice(0, limit).map(log => {
              const followStatus = log.follow_up_status || 'PENDING';
              const isPending = followStatus === 'PENDING';
              const isResolved = followStatus === 'FOLLOWED_UP' || followStatus === 'RESOLVED';
              const isEditing = editingLogId === log.id;
              const cleanWa = cleanPhone(log.phone);

              return (
                <li key={log.id} className={`vd-card adm-wa-card${isPending ? ' is-pending' : ''}`}>
                  <div className="adm-app-top">
                    <span className="adm-app-avatar" aria-hidden="true">
                      <MessageCircle size={20} />
                    </span>
                    <div className="adm-app-title">
                      <h3>
                        {log.phone}
                        {log.sender_name && <span style={{ fontWeight: 600, color: 'var(--ink-2)', fontSize: 14 }}>({log.sender_name})</span>}
                      </h3>
                      <div className="adm-app-tags">
                        <span className="adm-type">
                          {log.direction === 'LEAD_CLICK' ? 'Lead click' : log.direction === 'INBOUND' ? 'Inbound' : 'Outbound'}
                        </span>
                        {log.activity_type && <span className="adm-pill">{log.activity_type.replace(/_/g, ' ')}</span>}
                        <span className={`adm-pill ${isPending ? 'is-pending' : isResolved ? 'is-approved' : ''}`}>
                          {FOLLOWUP_LABELS[followStatus] || followStatus}
                        </span>
                        {log.user_name && log.user_name !== log.sender_name && (
                          <span className="adm-role is-artisan">
                            {log.user_name} ({log.user_role || 'CUSTOMER'})
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="adm-app-date">
                      <Clock size={13} aria-hidden="true" /> {dateTime(log.created_at)}
                    </span>
                  </div>

                  <p className="adm-wa-body">{log.content}</p>

                  {log.admin_notes && !isEditing && (
                    <p className="adm-onboard" style={{ marginTop: 10 }}>
                      <span>
                        <b>Admin notes:</b> {log.admin_notes}
                        {log.followed_up_by_name && ` — By ${log.followed_up_by_name}`}
                      </span>
                    </p>
                  )}

                  {isEditing ? (
                    <div className="adm-wa-edit">
                      <div className="adm-form-row">
                        <label className="vd-label" htmlFor={`wa-st-${log.id}`} style={{ marginBottom: 0 }}>
                          Follow-up status
                        </label>
                        <select
                          id={`wa-st-${log.id}`}
                          className="adm-select"
                          value={followUpStatus}
                          onChange={e => setFollowUpStatus(e.target.value)}
                        >
                          <option value="PENDING">Needs follow-up</option>
                          <option value="IN_PROGRESS">In progress</option>
                          <option value="FOLLOWED_UP">Followed up</option>
                          <option value="RESOLVED">Resolved</option>
                          <option value="NO_ACTION_NEEDED">No action needed</option>
                        </select>
                      </div>

                      <textarea
                        className="vd-input vd-textarea"
                        aria-label="Follow-up notes"
                        placeholder="Enter follow-up notes (e.g. Called customer, confirmed transaction with artisan)…"
                        value={adminNotes}
                        onChange={e => setAdminNotes(e.target.value)}
                      />

                      <div className="adm-dialog-actions" style={{ marginTop: 0 }}>
                        <button type="button" className="vd-btn vd-btn-outline adm-sm" onClick={() => setEditingLogId(null)}>
                          Cancel
                        </button>
                        <button type="button" className="vd-btn vd-btn-lime adm-sm" onClick={() => handleSaveFollowUp(log.id)} disabled={savingFollowUp}>
                          {savingFollowUp ? 'Saving…' : 'Save follow-up'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="adm-app-actions">
                      {cleanWa && (
                        <a
                          href={`https://wa.me/${cleanWa}?text=${encodeURIComponent('Hello, this is the ECLAT CONNECT Admin team following up on your recent request/activity.')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="vd-btn vd-btn-lime adm-sm"
                        >
                          <ExternalLink size={14} aria-hidden="true" /> Open WhatsApp
                        </a>
                      )}
                      {log.phone && (
                        <a href={`tel:${log.phone}`} className="vd-btn vd-btn-outline adm-sm">
                          <Phone size={14} aria-hidden="true" /> Call
                        </a>
                      )}
                      <button
                        type="button"
                        className="vd-btn vd-btn-outline adm-sm"
                        onClick={() => {
                          setDirectPhone(log.phone);
                          setShowSendBox(true);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        <Send size={14} aria-hidden="true" /> Cloud API reply
                      </button>
                      <button
                        type="button"
                        className="vd-btn vd-btn-outline adm-sm adm-push"
                        onClick={() => handleStartFollowUp(log)}
                      >
                        {log.admin_notes ? 'Update notes' : 'Mark followed up'}
                      </button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          {filteredLogs.length > limit && (
            <button type="button" className="vd-btn vd-btn-outline vd-btn-block" onClick={() => setLimit(l => l + 40)}>
              Show more ({filteredLogs.length - limit} left)
            </button>
          )}
        </>
      )}
    </div>
  );
};

/* Totals from GET /admin/whatsapp/stats: messages in, messages out and alert clicks.
   Shows whatever counts the server sends, labelled in plain words. */
const STAT_LABEL: Record<string, string> = {
  inbound: 'Messages received',
  inbound_count: 'Messages received',
  outbound: 'Messages sent',
  outbound_count: 'Messages sent',
  lead_click: 'Clicks from alerts',
  lead_clicks: 'Clicks from alerts',
  lead_click_count: 'Clicks from alerts',
  total: 'Total',
  total_count: 'Total',
};

const WhatsAppStats: React.FC = () => {
  const [stats, setStats] = useState<[string, number][] | null>(null);
  useEffect(() => {
    let live = true;
    request('/admin/whatsapp/stats')
      .then((r: any) => {
        const src = r && typeof r === 'object' ? (r.stats && typeof r.stats === 'object' ? r.stats : r) : {};
        const rows = Object.entries(src).filter(([, v]) => typeof v === 'number') as [string, number][];
        if (live) setStats(rows);
      })
      .catch(() => live && setStats([]));
    return () => {
      live = false;
    };
  }, []);
  if (!stats || stats.length === 0) return null;
  return (
    <div className="adm-wa-stats" aria-label="WhatsApp totals">
      {stats.map(([k, v]) => (
        <div key={k} className="vd-card adm-wa-stat">
          <strong>{v.toLocaleString('en-NG')}</strong>
          <span>{STAT_LABEL[k.toLowerCase()] || k.replace(/_/g, ' ').replace(/^./, c => c.toUpperCase())}</span>
        </div>
      ))}
    </div>
  );
};
