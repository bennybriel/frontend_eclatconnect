import React, { useState } from 'react';
import { FileClock, Globe, RefreshCw, Search, UserRound } from 'lucide-react';
import { ActivityLog } from '../../types';
import { AdmSearch, StatusPill, dateTime } from './adminShared';

interface AdminActivityAuditTabProps {
  logs: ActivityLog[];
  onRefresh: () => void;
}

const MODULES = ['AUTH', 'REQUEST', 'LISTINGS', 'ADMIN', 'WHATSAPP'];
const MODULE_LABEL: Record<string, string> = { AUTH: 'Sign-in', REQUEST: 'Requests', LISTINGS: 'Listings', ADMIN: 'Admin', WHATSAPP: 'WhatsApp' };

export const AdminActivityAuditTab: React.FC<AdminActivityAuditTabProps> = ({ logs, onRefresh }) => {
  const [filterModule, setFilterModule] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(50);

  const filtered = logs
    .filter(l => {
      if (filterModule && l.module !== filterModule) return false;
      if (filterStatus && l.status !== filterStatus) return false;
      if (search) {
        const q = search.toLowerCase();
        return (
          (l.action && l.action.toLowerCase().includes(q)) ||
          (l.actor_email && l.actor_email.toLowerCase().includes(q)) ||
          (l.details && l.details.toLowerCase().includes(q)) ||
          (l.ip_address && l.ip_address.includes(q))
        );
      }
      return true;
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const failed = logs.filter(l => l.status && l.status !== 'SUCCESS').length;

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="vd-seg" role="tablist" aria-label="Area">
          <button type="button" role="tab" aria-selected={!filterModule} className={!filterModule ? 'is-on' : ''} onClick={() => setFilterModule('')}>
            All
          </button>
          {MODULES.map(m => (
            <button key={m} type="button" role="tab" aria-selected={filterModule === m} className={filterModule === m ? 'is-on' : ''} onClick={() => setFilterModule(m)}>
              {MODULE_LABEL[m]}
            </button>
          ))}
        </div>
        <div className="adm-toolbar-right">
          <div className="vd-seg" role="group" aria-label="Result">
            {[
              ['', 'Any result'],
              ['FAILED', 'Failed'],
              ['BLOCKED', 'Blocked'],
            ].map(([v, l]) => (
              <button key={v || 'any'} type="button" className={filterStatus === v ? 'is-on' : ''} aria-pressed={filterStatus === v} onClick={() => setFilterStatus(v)}>
                {l}
                {v === 'FAILED' && failed > 0 ? <span>{failed}</span> : null}
              </button>
            ))}
          </div>
          <AdmSearch value={search} onChange={setSearch} placeholder="Search action, person, details or IP" icon={<Search size={16} aria-hidden="true" />} />
          <button type="button" className="vd-btn vd-btn-outline" onClick={onRefresh}>
            <RefreshCw size={15} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      {filtered.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <FileClock size={28} />
          </span>
          <h2>No activity found</h2>
          <p>Nothing matches these filters.</p>
        </section>
      ) : (
        <div className="vd-card adm-log-card">
          <ul className="adm-log">
            {filtered.slice(0, limit).map(log => (
              <li key={log.id} className={log.status && log.status !== 'SUCCESS' ? 'is-bad' : ''}>
                <div className="adm-log-top">
                  <strong>{log.action}</strong>
                  <span className="adm-type">{MODULE_LABEL[log.module] || log.module}</span>
                  <StatusPill status={log.status} />
                  <span className="adm-log-time">{dateTime(log.created_at)}</span>
                </div>
                {log.details && <p>{log.details}</p>}
                <div className="adm-log-meta">
                  <span>
                    <UserRound size={13} aria-hidden="true" /> {log.actor_email || log.actor_id || 'Guest'}
                    {log.actor_role ? ` · ${log.actor_role}` : ''}
                  </span>
                  {log.ip_address && (
                    <span>
                      <Globe size={13} aria-hidden="true" /> {log.ip_address}
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {filtered.length > limit && (
            <button type="button" className="vd-btn vd-btn-outline vd-btn-block" onClick={() => setLimit(l => l + 50)}>
              Show more ({filtered.length - limit} left)
            </button>
          )}
        </div>
      )}
    </div>
  );
};
