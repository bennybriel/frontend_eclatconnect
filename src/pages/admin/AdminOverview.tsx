import React, { useEffect, useMemo, useState } from 'react';
import { allPublicListings, allPublicShops } from '../../utils/publicShops';
import { dedupePublicShops } from '../../utils/primaryProvider';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FileClock,
  FilePen,
  Flag,
  Layers,
  PhoneCall,
  ShieldAlert,
  ShieldCheck,
  Store,
  TrendingUp,
  UserPlus,
  UserRound,
} from 'lucide-react';
import { ActivityLog, Provider, User } from '../../types';
import { request } from '../../api/client';
import type { AdminTab } from './AdminDashboardPage';
import { StatusPill, dateTime, shortDate, typeLabel } from './adminShared';

interface AdminOverviewProps {
  overviewData: any;
  providers: Provider[];
  users: User[];
  reports: any[];
  activityLogs: ActivityLog[];
  loading?: boolean;
  onTab: (t: AdminTab, opts?: { type?: 'ALL' | 'BUSINESS' | 'PROFESSIONAL'; focus?: string | null }) => void;
  onNavigate: (page: string) => void;
  /** People with unfinished profiles who now need a call */
  callCount?: number;
}

const DAY = 24 * 3600 * 1000;
const num = (v: any) => (v == null || v === '' || !Number.isFinite(Number(v)) ? null : Number(v));

/** Two lines over the last 30 days, no chart library */
const TwoLineChart: React.FC<{ a: number[]; b: number[]; labels: string[] }> = ({ a, b, labels }) => {
  const W = 640;
  const H = 200;
  const pad = { l: 30, r: 16, t: 12, b: 26 };
  const max = Math.max(1, ...a, ...b);
  const step = (W - pad.l - pad.r) / Math.max(1, a.length - 1);
  const y = (v: number) => pad.t + (H - pad.t - pad.b) * (1 - v / max);
  const path = (s: number[]) => s.map((v, i) => `${i ? 'L' : 'M'}${(pad.l + i * step).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const ticks = [0, Math.round(max / 2), max].filter((t, i, arr) => arr.indexOf(t) === i);
  return (
    <svg className="vd-chart-svg" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Running total of new users and provider applications over the last 30 days">
      {ticks.map(t => (
        <g key={t}>
          <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="#ece8f0" />
          <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" className="vd-chart-tick">
            {t}
          </text>
        </g>
      ))}
      <path d={path(b)} fill="none" stroke="#8fc21a" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      <path d={path(a)} fill="none" stroke="#4C016A" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
      {labels.map((l, i) =>
        l ? (
          <text key={i} x={pad.l + i * step} y={H - 6} textAnchor="middle" className="vd-chart-tick">
            {l}
          </text>
        ) : null
      )}
    </svg>
  );
};

export const AdminOverview: React.FC<AdminOverviewProps> = ({ overviewData, providers, users, reports, activityLogs, loading = false, onTab, onNavigate, callCount = 0 }) => {
  const o = overviewData || {};
  const initialLoading = loading && !overviewData && providers.length === 0 && users.length === 0;
  // The server's summary has no listings count yet: count the live public listings instead
  const [publicListings, setPublicListings] = useState<number | null>(null);
  useEffect(() => {
    if (overviewData?.active_listings != null) return;
    let alive = true;
    allPublicListings()
      .then(d => {
        const rows = Array.isArray(d) ? d : null;
        if (alive && rows) setPublicListings(rows.length);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [overviewData?.active_listings]);
  // The shops customers see, counted exactly as the home page counts them, so the two numbers can be compared
  const [shown, setShown] = useState<{ count: number; ids: Set<string> } | null>(null);
  useEffect(() => {
    let alive = true;
    allPublicShops()
      .then(d => alive && d.length && setShown({ count: dedupePublicShops(d).length, ids: new Set(d.map((p: any) => String(p.id))) }))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  const pending = providers.filter(p => p.status === 'PENDING' || p.status === 'MORE_INFO');
  const approved = providers.filter(p => p.status === 'APPROVED');
  const openReports = reports.filter(r => r.status === 'OPEN');

  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const usersWithDates = users.filter(u => u.created_at);
  const newThisMonth = usersWithDates.filter(u => new Date(u.created_at as string).getTime() >= monthStart.getTime()).length;

  const approvedTotal = num(o.approved_providers) ?? approved.length;
  const notShown = shown ? Math.max(0, approvedTotal - shown.count) : 0;
  const notShownShops = shown ? approved.filter(p => !shown.ids.has(String(p.id))) : [];
  const notListed = Math.max(0, notShown - notShownShops.length);

  const stats: { icon: React.ReactNode; value: React.ReactNode; label: string; note?: string; go: () => void; tone: string }[] = [
    { icon: <FilePen size={22} />, value: initialLoading ? '…' : providers.length ? pending.length : num(o.pending_providers) ?? pending.length, label: 'Applications to review', go: () => onTab('approvals', { type: 'ALL' }), tone: pending.length ? 'warn' : '' },
    { icon: <CheckCircle2 size={22} />, value: initialLoading ? '…' : approvedTotal, label: 'Approved providers', note: shown && !initialLoading ? `${shown.count} on the home page${notShown ? `, ${notShown} not shown` : ''}` : undefined, go: () => onTab('approvals', { type: 'ALL' }), tone: 'lime' },
    { icon: <Layers size={22} />, value: initialLoading ? '…' : num(o.active_listings) ?? publicListings ?? '—', label: 'Active listings', go: () => onNavigate('Products'), tone: '' },
    { icon: <ClipboardList size={22} />, value: initialLoading ? '…' : num(o.open_requests) ?? '—', label: 'Open customer requests', go: () => onNavigate('Requests'), tone: '' },
    { icon: <Flag size={22} />, value: initialLoading ? '…' : num(o.open_reports) ?? openReports.length, label: 'Unresolved reports', go: () => onTab('reports'), tone: openReports.length ? 'danger' : '' },
    usersWithDates.length
      ? { icon: <UserPlus size={22} />, value: initialLoading ? '…' : newThisMonth, label: 'New users this month', go: () => onTab('users'), tone: '' }
      : { icon: <UserPlus size={22} />, value: initialLoading ? '…' : num(o.users) ?? users.length, label: 'Registered users', go: () => onTab('users'), tone: '' },
  ];

  // Last 30 days: new users and new provider applications per day
  const chart = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const start = today.getTime() - 29 * DAY;
    const a = new Array(30).fill(0);
    const b = new Array(30).fill(0);
    const bucket = (raw: string | undefined, arr: number[]) => {
      const t = raw ? new Date(raw).getTime() : NaN;
      if (!Number.isFinite(t) || t < start) return;
      const i = Math.min(29, Math.floor((t - start) / DAY));
      arr[i] += 1;
    };
    users.forEach(u => bucket(u.created_at, a));
    providers.forEach(p => bucket(p.created_at, b));
    const labels = a.map((_, i) => (i % 5 === 0 || i === 29 ? new Date(start + i * DAY).toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) : ''));
    // A running total reads clearly even when most days have 0 or 1 sign-ups
    const run = (arr: number[]) => arr.map((_, i) => arr.slice(0, i + 1).reduce((s, v) => s + v, 0));
    return { a: run(a), b: run(b), labels, totalA: a.reduce((s, v) => s + v, 0), totalB: b.reduce((s, v) => s + v, 0) };
  }, [users, providers]);

  const queue = [...pending].sort((x, y) => new Date(y.created_at).getTime() - new Date(x.created_at).getTime()).slice(0, 6);

  const reportGroups = [
    { key: 'listing', label: 'Reported listings', note: 'Products, services and items flagged by users', count: openReports.filter(r => String(r.target_type).toLowerCase() === 'listing').length },
    { key: 'provider', label: 'Reported providers', note: 'Businesses and artisans flagged by users', count: openReports.filter(r => String(r.target_type).toLowerCase() === 'provider').length },
    {
      key: 'other',
      label: 'Other reports',
      note: 'Requests, reviews and anything else',
      count: openReports.filter(r => !['listing', 'provider'].includes(String(r.target_type).toLowerCase())).length,
    },
  ];

  const adminActs = [...activityLogs]
    .filter(l => String(l.module).toUpperCase() === 'ADMIN' || /admin/i.test(String(l.actor_role || '')))
    .sort((x, y) => new Date(y.created_at).getTime() - new Date(x.created_at).getTime())
    .slice(0, 6);

  const hour = new Date().getHours();

  return (
    <div className="vd-overview adm-overview">
      <header className="adm-hello">
        <div>
          <h1 className="vd-page-title">Today</h1>
          <p className="adm-page-sub">
            {hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'}. Here is what needs you today.
          </p>
        </div>
      </header>

      <section className="vd-card adm-todo" aria-label="To do today">
        <h2>To do today</h2>
        {(() => {
          const openReports = reports.filter((r: any) => r.status === 'OPEN').length;
          const jobs = [
            { n: pending.length, icon: <ShieldCheck size={19} />, text: `${pending.length} application${pending.length === 1 ? '' : 's'} to review`, help: 'Open each one, check it, then approve it or ask them to fix something.', go: () => onTab('approvals', { type: 'ALL' }), cta: 'Review' },
            { n: callCount, icon: <PhoneCall size={19} />, text: `${callCount} ${callCount === 1 ? 'person' : 'people'} to call`, help: 'Their profile is still not finished after the reminders. Send the list to your caller.', go: () => onTab('followups'), cta: 'See the list' },
            { n: openReports, icon: <Flag size={19} />, text: `${openReports} report${openReports === 1 ? '' : 's'} from users`, help: 'Someone told us something looks wrong. Check it.', go: () => onTab('reports'), cta: 'Check' },
          ].filter(j => j.n > 0);
          return jobs.length ? (
            <ul className="adm-todo-list">
              {jobs.map(j => (
                <li key={j.text}>
                  <span className="adm-todo-icon" aria-hidden="true">{j.icon}</span>
                  <div>
                    <strong>{j.text}</strong>
                    <span>{j.help}</span>
                  </div>
                  <button type="button" className="vd-btn vd-btn-royal" onClick={j.go}>
                    {j.cta} <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="adm-todo-done">
              <CheckCircle2 size={18} aria-hidden="true" /> All done. Nothing needs you right now.
            </p>
          );
        })()}
      </section>

      <section className="vd-stats adm-stats" aria-label="Platform numbers">
        {stats.map(s => (
          <button key={s.label} type="button" className={`vd-stat${s.tone === 'lime' ? ' is-lime' : ''}${s.tone ? ` adm-${s.tone}` : ''}`} onClick={s.go}>
            <span className="vd-stat-icon" aria-hidden="true">
              {s.icon}
            </span>
            <span className="vd-stat-value">{s.value}</span>
            <span className="vd-stat-label">{s.label}</span>
            {s.note && <span className="vd-stat-note">{s.note}</span>}
          </button>
        ))}
      </section>

      {!initialLoading && notShown > 0 && (
        <details className="vd-card adm-not-shown">
          <summary>
            Why Admin says {approvedTotal} and the home page says {shown?.count}
          </summary>
          <p>The home page counts only the shops customers can open. These are approved but not shown to customers:</p>
          <ul>
            {notShownShops.map(p => (
              <li key={p.id}>
                <strong>{p.name}</strong> {p.active === false ? 'Hidden by an admin' : 'Approved, but the server does not show it to customers'}
              </li>
            ))}
            {notListed > 0 && (
              <li>
                {notListed} more {notListed === 1 ? 'is' : 'are'} a spare copy of a shop, or not in the list the server sends to Admin.
              </li>
            )}
          </ul>
          <button type="button" className="vd-link" onClick={() => onTab('approvals', { type: 'ALL' })}>
            Open the shops list <ArrowRight size={15} aria-hidden="true" />
          </button>
        </details>
      )}

      <div className="adm-row adm-row-a">
        {/* Approval queue */}
        <section className="vd-card adm-queue">
          <header className="vd-card-head">
            <h2>
              <ShieldCheck size={19} aria-hidden="true" /> Approval queue <small>{pending.length} waiting</small>
            </h2>
            <button type="button" className="vd-link" onClick={() => onTab('approvals', { type: 'ALL' })}>
              View all <ArrowRight size={15} aria-hidden="true" />
            </button>
          </header>
          {queue.length ? (
            <ul className="adm-queue-list">
              {queue.map(p => (
                <li key={p.id}>
                  <span className="adm-queue-icon" aria-hidden="true">
                    {p.type === 'PROFESSIONAL' ? <UserRound size={18} /> : <Store size={18} />}
                  </span>
                  <div className="adm-queue-main">
                    <strong>{p.name}</strong>
                    <span>
                      {typeLabel(p.type)} · {p.category_name || p.category || 'No category'} · {p.location_area || p.location || 'No area'}
                    </span>
                  </div>
                  <span className="adm-queue-date">{shortDate(p.created_at)}</span>
                  <StatusPill status={p.status} />
                  <button type="button" className="vd-btn vd-btn-lime adm-sm" onClick={() => onTab('approvals', { type: 'ALL', focus: p.id })}>
                    Review
                  </button>
                </li>
              ))}
            </ul>
          ) : initialLoading ? (
            <p className="vd-empty">Loading applications…</p>
          ) : (
            <div className="adm-clear">
              <CheckCircle2 size={22} aria-hidden="true" />
              <p>
                <strong>All caught up.</strong> No applications are waiting for review.
              </p>
            </div>
          )}
        </section>

        {/* Activity chart */}
        <section className="vd-card">
          <header className="vd-card-head">
            <h2>
              <TrendingUp size={19} aria-hidden="true" /> Platform growth <small>Running total, last 30 days</small>
            </h2>
          </header>
          <div className="adm-legend">
            <span>
              <i className="is-royal" /> New users ({chart.totalA})
            </span>
            <span>
              <i className="is-lime" /> Provider applications ({chart.totalB})
            </span>
          </div>
          <div className="vd-chart">
            <TwoLineChart a={chart.a} b={chart.b} labels={chart.labels} />
            {chart.totalA + chart.totalB === 0 && <p className="vd-chart-empty">No sign-ups or applications in the last 30 days.</p>}
          </div>
        </section>
      </div>

      <div className="adm-row adm-row-b">
        {/* Safety */}
        <section className="vd-card">
          <header className="vd-card-head">
            <h2>
              <ShieldAlert size={19} aria-hidden="true" /> Content & safety
            </h2>
          </header>
          <ul className="adm-alerts">
            {reportGroups.map(g => (
              <li key={g.key}>
                <div>
                  <strong>{g.label}</strong>
                  <span>{g.note}</span>
                </div>
                <span className={`adm-count${g.count ? ' is-hot' : ''}`}>{g.count}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="vd-btn vd-btn-lime vd-btn-block" onClick={() => onTab('reports')}>
            <Flag size={16} aria-hidden="true" /> Review all reports
          </button>
        </section>

        {/* Recent admin activity */}
        <section className="vd-card">
          <header className="vd-card-head">
            <h2>
              <FileClock size={19} aria-hidden="true" /> Recent admin activity
            </h2>
            <button type="button" className="vd-link" onClick={() => onTab('activity')}>
              Audit log <ArrowRight size={15} aria-hidden="true" />
            </button>
          </header>
          {adminActs.length ? (
            <ul className="adm-acts">
              {adminActs.map(l => (
                <li key={l.id}>
                  <span className="adm-queue-icon" aria-hidden="true">
                    <UserRound size={16} />
                  </span>
                  <div>
                    <strong>{l.details || l.action}</strong>
                    <span>
                      {l.actor_email || 'Admin'} · {dateTime(l.created_at)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="vd-empty">Approvals, role changes and other admin actions will show here.</p>
          )}
        </section>
      </div>

      <div className="adm-row adm-row-c">
        {/* Status legend */}
        <section className="vd-card">
          <header className="vd-card-head">
            <h2>
              <Layers size={19} aria-hidden="true" /> Provider approval workflow
            </h2>
          </header>
          <ol className="adm-flow">
            {[
              ['DRAFT', 'Signed up, finishing the profile (14 days)'],
              ['PENDING', 'Profile complete, waiting for review'],
              ['MORE_INFO', 'Waiting for details from the applicant'],
              ['APPROVED', 'Can list and appear on the platform'],
              ['REJECTED', 'Not approved, with a reason'],
              ['SUSPENDED', 'Restricted, or missed the 14-day deadline'],
            ].map(([s, d]) => (
              <li key={s}>
                <StatusPill status={s} />
                <span>{d}</span>
              </li>
            ))}
          </ol>
        </section>

        <section className="adm-remind">
          <ShieldCheck size={30} aria-hidden="true" />
          <div>
            <h2>Approval is not the same as Verified</h2>
            <p>
              Approval lets a business or artisan list and appear on ECLAT CONNECT. The <strong>Verified</strong> badge is an extra trust mark you give only after
              further checks. Grant it from Provider approvals.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
};
