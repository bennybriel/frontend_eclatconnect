import React, { useState } from 'react';
import { Check, CheckCircle2, Clock, Flag, Mail } from 'lucide-react';
import { request } from '../../api/client';
import { StatusPill, dateTime } from './adminShared';

interface AdminReportsTabProps {
  reports: any[];
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const TARGET: Record<string, string> = { listing: 'Listing', provider: 'Provider', request: 'Request', review: 'Review' };

export const AdminReportsTab: React.FC<AdminReportsTabProps> = ({ reports, onRefresh, onToast }) => {
  const [filter, setFilter] = useState<'OPEN' | 'RESOLVED' | 'ALL'>('OPEN');
  const [busyId, setBusyId] = useState<string | null>(null);

  const handleResolve = async (reportId: string) => {
    setBusyId(reportId);
    try {
      await request(`/admin/reports/${reportId}`, 'PATCH', {
        status: 'RESOLVED',
        resolution: 'Investigated and resolved by platform administrator',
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
  const shown = (filter === 'OPEN' ? open : filter === 'RESOLVED' ? reports.filter(r => r.status !== 'OPEN') : reports)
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
      </div>

      {shown.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <CheckCircle2 size={28} />
          </span>
          <h2>{filter === 'OPEN' ? 'No open reports' : 'Nothing here'}</h2>
          <p>{filter === 'OPEN' ? 'When someone flags a listing or provider, it shows up here for review.' : 'Try another filter.'}</p>
        </section>
      ) : (
        <ul className="adm-cards">
          {shown.map(r => {
            const [headline, ...rest] = String(r.reason || '').split(': ');
            const details = rest.join(': ');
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
                      <span className="adm-type">{TARGET[String(r.target_type).toLowerCase()] || r.target_type || 'Item'}</span>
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
                  {r.resolution && r.status !== 'OPEN' && <span>{r.resolution}</span>}
                </div>
                {r.status === 'OPEN' && (
                  <div className="adm-app-actions">
                    <button type="button" className="vd-btn vd-btn-lime" disabled={busyId === r.id} onClick={() => handleResolve(r.id)}>
                      <Check size={16} aria-hidden="true" /> {busyId === r.id ? 'Saving…' : 'Mark as resolved'}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
