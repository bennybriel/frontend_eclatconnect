import React, { useState } from 'react';
import { Check, CheckCircle2, Clock, ExternalLink, EyeOff, Flag, Mail, RefreshCw, Search } from 'lucide-react';
import { request } from '../../api/client';
import { AdmSearch, ReasonDialog, StatusPill, dateTime } from './adminShared';

interface AdminReportsTabProps {
  reports: any[];
  onInspectProvider?: (providerId: string) => void;
  /** Open Hide content with this reported listing, request or review ready to hide */
  onHideContent?: (kind: 'listings' | 'requests' | 'reviews', id: string) => void;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const TARGET: Record<string, string> = { listing: 'Listing', provider: 'Provider', request: 'Request', review: 'Review' };

export const AdminReportsTab: React.FC<AdminReportsTabProps> = ({ reports, onInspectProvider, onHideContent, onRefresh, onToast }) => {
  const [filter, setFilter] = useState<'OPEN' | 'RESOLVED' | 'ALL'>('OPEN');
  const [targetFilter, setTargetFilter] = useState<'ALL' | 'listing' | 'provider' | 'other'>('ALL');
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [resolving, setResolving] = useState<any | null>(null);

  const handleResolve = async (reportId: string, resolution: string) => {
    setBusyId(reportId);
    try {
      await request(`/admin/reports/${reportId}`, 'PATCH', {
        status: 'RESOLVED',
        resolution: resolution.trim() || 'Investigated and resolved by platform administrator',
      });
      onToast('Report marked as resolved', 'success');
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  };

  const open = reports.filter(r => r.status === 'OPEN');
  const q = search.trim().toLowerCase();
  const shown = reports
    .filter(r => {
      if (filter === 'OPEN' && r.status !== 'OPEN') return false;
      if (filter === 'RESOLVED' && r.status === 'OPEN') return false;
      const t = String(r.target_type || '').toLowerCase();
      if (targetFilter === 'listing' && t !== 'listing') return false;
      if (targetFilter === 'provider' && t !== 'provider') return false;
      if (targetFilter === 'other' && ['listing', 'provider'].includes(t)) return false;
      if (!q) return true;
      return `${r.reason || ''} ${r.reporter_email || ''} ${r.target_id || ''} ${r.resolution || ''} ${t}`.toLowerCase().includes(q);
    })
    .slice()
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="vd-seg" role="tablist" aria-label="Show">
          {(
            [
              ['OPEN', 'Open', open.length],
              ['RESOLVED', 'Resolved', reports.length - open.length],
              ['ALL', 'All', reports.length],
            ] as ['OPEN' | 'RESOLVED' | 'ALL', string, number][]
          ).map(([v, l, n]) => (
            <button key={v} type="button" role="tab" aria-selected={filter === v} className={filter === v ? 'is-on' : ''} onClick={() => setFilter(v)}>
              {l} <span>{n}</span>
            </button>
          ))}
        </div>
        <div className="adm-toolbar-right">
          <div className="vd-seg" role="group" aria-label="Target type">
            {(
              [
                ['ALL', 'All targets'],
                ['listing', 'Listings'],
                ['provider', 'Providers'],
                ['other', 'Other'],
              ] as ['ALL' | 'listing' | 'provider' | 'other', string][]
            ).map(([v, l]) => (
              <button key={v} type="button" className={targetFilter === v ? 'is-on' : ''} aria-pressed={targetFilter === v} onClick={() => setTargetFilter(v)}>
                {l}
              </button>
            ))}
          </div>
          <AdmSearch value={search} onChange={setSearch} placeholder="Search reason, reporter or ID" icon={<Search size={16} aria-hidden="true" />} />
          <button type="button" className="vd-btn vd-btn-outline" onClick={onRefresh}>
            <RefreshCw size={15} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      {shown.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <CheckCircle2 size={28} />
          </span>
          <h2>{filter === 'OPEN' && !search && targetFilter === 'ALL' ? 'No open reports' : 'Nothing here'}</h2>
          <p>
            {search
              ? `No reports match “${search}”.`
              : filter === 'OPEN'
              ? 'When someone flags a listing or provider, it shows up here for review.'
              : 'Try another filter.'}
          </p>
        </section>
      ) : (
        <ul className="adm-cards">
          {shown.map(r => {
            const [headline, ...rest] = String(r.reason || '').split(': ');
            const details = rest.join(': ');
            const targetType = String(r.target_type || '').toLowerCase();
            const hideKind = targetType === 'listing' ? 'listings' : targetType === 'request' ? 'requests' : targetType === 'review' ? 'reviews' : null;
            return (
              <li key={r.id} className={`vd-card adm-report${r.status === 'OPEN' ? ' is-open' : ''}`}>
                <div className="adm-app-top">
                  <span className="adm-app-avatar is-danger" aria-hidden="true">
                    <Flag size={20} />
                  </span>
                  <div className="adm-app-title">
                    <h3>{headline || 'No reason given'}</h3>
                    <div className="adm-app-tags">
                      <StatusPill status={r.status} />
                      <span className="adm-type">{TARGET[targetType] || r.target_type || 'Item'}</span>
                    </div>
                  </div>
                  <span className="adm-app-date">
                    <Clock size={13} aria-hidden="true" /> {dateTime(r.created_at)}
                  </span>
                </div>
                {details && <p className="adm-app-desc adm-quote">{details}</p>}
                <div className="adm-app-meta">
                  {r.reporter_email && (
                    <a href={`mailto:${r.reporter_email}`}>
                      <Mail size={14} aria-hidden="true" /> Reported by {r.reporter_email}
                    </a>
                  )}
                  {r.target_id && <span>ID {String(r.target_id).slice(0, 8)}</span>}
                  {r.resolution && r.status !== 'OPEN' && <span>Resolution: {r.resolution}</span>}
                </div>
                {(r.status === 'OPEN' || (targetType === 'provider' && r.target_id && onInspectProvider) || (hideKind && r.target_id && onHideContent)) && (
                  <div className="adm-app-actions">
                    {r.status === 'OPEN' && (
                      <button type="button" className="vd-btn vd-btn-lime" disabled={busyId === r.id} onClick={() => setResolving(r)}>
                        <Check size={16} aria-hidden="true" /> {busyId === r.id ? 'Saving…' : 'Resolve with notes'}
                      </button>
                    )}
                    {targetType === 'provider' && r.target_id && onInspectProvider && (
                      <button type="button" className="vd-btn vd-btn-outline" onClick={() => onInspectProvider(String(r.target_id))}>
                        <ExternalLink size={15} aria-hidden="true" /> Inspect provider
                      </button>
                    )}
                    {hideKind && r.target_id && onHideContent && (
                      <button type="button" className="vd-btn vd-btn-outline" onClick={() => onHideContent(hideKind, String(r.target_id))}>
                        <EyeOff size={15} aria-hidden="true" /> Hide this {TARGET[targetType]?.toLowerCase() || 'item'}
                      </button>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {resolving && (
        <ReasonDialog
          title="Resolve this report?"
          text="Record what you checked or what action you took. This resolution note is stored on the report."
          fieldLabel="Resolution notes"
          placeholder="e.g. Contacted provider, removed misleading price, or verified listing is accurate"
          defaultReason="Investigated and resolved by platform administrator"
          confirmLabel="Mark as resolved"
          onConfirm={async note => {
            await handleResolve(resolving.id, note);
            setResolving(null);
          }}
          onCancel={() => setResolving(null)}
        />
      )}
    </div>
  );
};
