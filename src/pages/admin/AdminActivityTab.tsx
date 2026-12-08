import React, { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, CalendarDays, Flag, Mail, Phone, RefreshCw, Smartphone, Table2, UserPlus, Users, UserX } from 'lucide-react';
import { request } from '../../api/client';
import { shortDate } from './adminShared';

/* Admin console: Active users.
   - Who uses ECLAT CONNECT: total, active today / this week / this month, stickiness, new sign-ups,
     how many come back after a week and a month, and the split by customers, vendors, artisans.
   - Daily active users for the last 30 days.
   - Red flags: people and shops to follow up (stopped coming, never came back, shops with no
     items, accounts that look fake).
   "Active" means a signed-in person used the app that day. Endpoints: docs/ACTIVITY-BACKEND.md. */

interface Props {
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

interface Summary {
  total_users?: number;
  active_today?: number;
  active_week?: number;
  active_month?: number;
  new_week?: number;
  never_active?: number;
  installed_app_users?: number;
  /** % of people who joined 7 (or 30) days ago and came back since */
  retention_7d?: number;
  retention_30d?: number;
  by_role?: { role: string; total: number; active_month: number }[];
  flags?: Partial<Record<FlagType, number>>;
}

interface Day {
  date: string;
  active: number;
  new?: number;
}

type FlagType = 'INACTIVE_30' | 'NEVER_ACTIVE' | 'VENDOR_NO_ITEMS' | 'SUSPICIOUS';

interface FlagRow {
  user_id: string;
  name: string;
  email?: string;
  phone?: string;
  role?: string;
  joined_at?: string;
  last_active_at?: string | null;
  reason?: string;
}

const FLAGS: { key: FlagType; label: string; help: string }[] = [
  { key: 'INACTIVE_30', label: 'Stopped coming', help: 'Used the app before, but not in the last 30 days. A friendly message often brings them back.' },
  { key: 'NEVER_ACTIVE', label: 'Never came back', help: 'Signed up but never used the app after the first day. Check if they confirmed their email.' },
  { key: 'VENDOR_NO_ITEMS', label: 'Shops with no items', help: 'Approved vendors and artisans with nothing for customers to see. Call them to help add items.' },
  { key: 'SUSPICIOUS', label: 'Possible fake accounts', help: 'Many accounts from one phone or device, or a burst of sign-ups and points. Check before rewards are paid.' },
];

const n = (v?: number) => (typeof v === 'number' ? v.toLocaleString() : '–');
const pct = (part?: number, whole?: number) => (part != null && whole ? `${Math.round((part / whole) * 100)}%` : '–');
const ROLE: Record<string, string> = { CUSTOMER: 'Customers', VENDOR: 'Vendors', ARTISAN: 'Artisans', ADMIN: 'Admins', AMBASSADOR: 'Ambassadors' };

const since = (raw?: string | null) => {
  if (!raw) return 'Never';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return 'Never';
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  return days < 1 ? 'Today' : days === 1 ? 'Yesterday' : `${days} days ago`;
};

export const AdminActivityTab: React.FC<Props> = ({ onToast }) => {
  const [sum, setSum] = useState<Summary | null | 'missing' | 'error'>(null);
  const [days, setDays] = useState<Day[] | null>(null);
  const [stamp, setStamp] = useState(0);

  useEffect(() => {
    setSum(null);
    setDays(null);
    request<Summary>('/admin/activity/summary')
      .then(r => setSum(r || {}))
      .catch(err => setSum(err?.status === 404 || err?.status === 405 ? 'missing' : 'error'));
    request<Day[] | { items: Day[] }>('/admin/activity/daily?days=30')
      .then(r => setDays(Array.isArray(r) ? r : r?.items || []))
      .catch(() => setDays([]));
  }, [stamp]);

  if (sum === null) return <section className="vd-card adm-soon"><p>Loading…</p></section>;
  if (sum === 'missing')
    return (
      <section className="vd-card adm-soon">
        <span className="vd-empty-icon" aria-hidden="true">
          <Activity size={28} />
        </span>
        <h2>Active users are not on the server yet</h2>
        <p>
          The app already tells the server when someone uses it. This page switches on by itself once the backend counts it (docs/ACTIVITY-BACKEND.md).
        </p>
      </section>
    );

  if (sum === 'error')
    return (
      <section className="vd-card adm-soon">
        <span className="vd-empty-icon" aria-hidden="true">
          <Activity size={28} />
        </span>
        <h2>The server could not count active users</h2>
        <p>The page is built on both sides, but the totals request failed on the server. Try again; if it keeps failing, ask the backend developer to check the logs for GET /admin/activity/summary.</p>
        <button type="button" className="vd-btn vd-btn-outline" onClick={() => setStamp(Date.now())}>
          <RefreshCw size={15} aria-hidden="true" /> Try again
        </button>
      </section>
    );

  const s = sum;
  return (
    <div className="adm-stack adm-act">
      <div className="adm-toolbar">
        <p className="adm-amb-muted">
          <b>Active</b> means a signed-in person used the app that day.
        </p>
        <div className="adm-toolbar-right">
          <button type="button" className="vd-btn vd-btn-outline" onClick={() => { setStamp(Date.now()); onToast('Updated.', 'info'); }}>
            <RefreshCw size={15} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      <ul className="adm-pts-stats adm-act-stats">
        <Tile icon={Users} label="All users" value={n(s.total_users)} sub={s.installed_app_users != null ? `${n(s.installed_app_users)} use the installed app` : undefined} />
        <Tile icon={Activity} label="Active today" value={n(s.active_today)} sub={`${pct(s.active_today, s.total_users)} of all users`} />
        <Tile icon={CalendarDays} label="Active this week" value={n(s.active_week)} sub={`${pct(s.active_week, s.total_users)} of all users`} />
        <Tile icon={CalendarDays} label="Active this month" value={n(s.active_month)} sub={`${pct(s.active_month, s.total_users)} of all users`} />
        <Tile
          icon={Smartphone}
          label="Daily habit"
          value={pct(s.active_today, s.active_month)}
          sub="of this month's users came today"
          tone={s.active_today != null && s.active_month ? (s.active_today / s.active_month >= 0.2 ? 'good' : 'warn') : undefined}
        />
        <Tile icon={UserPlus} label="New this week" value={n(s.new_week)} sub={s.never_active ? `${n(s.never_active)} never came back` : undefined} tone={s.never_active ? 'warn' : undefined} />
      </ul>

      <div className="adm-act-row">
        <DailyChart days={days} />
        <section className="vd-card adm-pts-section adm-act-health" aria-labelledby="adm-act-health">
          <h2 id="adm-act-health">Do people come back?</h2>
          <Meter label="Back within 7 days" value={s.retention_7d} good={40} />
          <Meter label="Back within 30 days" value={s.retention_30d} good={25} />
          {s.by_role?.length ? (
            <table className="adm-act-roles">
              <thead>
                <tr>
                  <th scope="col">Who</th>
                  <th scope="col">Users</th>
                  <th scope="col">Active this month</th>
                </tr>
              </thead>
              <tbody>
                {s.by_role.map(r => (
                  <tr key={r.role}>
                    <td>{ROLE[r.role] || r.role}</td>
                    <td>{n(r.total)}</td>
                    <td>
                      {n(r.active_month)} <small>({pct(r.active_month, r.total)})</small>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : null}
        </section>
      </div>

      <RedFlags counts={s.flags} />
    </div>
  );
};

const Tile: React.FC<{ icon: React.ComponentType<any>; label: string; value: string; sub?: string; tone?: 'good' | 'warn' }> = ({ icon: Icon, label, value, sub, tone }) => (
  <li className={`vd-card adm-act-tile${tone ? ` is-${tone}` : ''}`}>
    <span>
      <Icon size={15} aria-hidden="true" /> {label}
    </span>
    <b>{value}</b>
    {sub && <small>{sub}</small>}
  </li>
);

const Meter: React.FC<{ label: string; value?: number; good: number }> = ({ label, value, good }) => (
  <div className="adm-act-meter">
    <span>
      {label}
      <b>{value != null ? `${Math.round(value)}%` : '–'}</b>
    </span>
    <span className="adm-act-bar" aria-hidden="true">
      <span className={value != null && value < good ? 'is-low' : ''} style={{ width: `${Math.max(2, Math.min(100, value || 0))}%` }} />
    </span>
    {value != null && value < good && (
      <small>
        <AlertTriangle size={13} aria-hidden="true" /> Below {good}%: worth a reminder message to new users.
      </small>
    )}
  </div>
);

/* Daily active users, last 30 days: one series, so the title names it (no legend) */
const DailyChart: React.FC<{ days: Day[] | null }> = ({ days }) => {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const max = useMemo(() => Math.max(1, ...(days || []).map(d => d.active || 0)), [days]);
  const nice = useMemo(() => {
    // A round top just above the highest bar (e.g. 115 -> 150), so the bars fill the chart
    const step = Math.pow(10, Math.floor(Math.log10(max)));
    const f = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find(x => x * step >= max) || 10;
    return f * step;
  }, [max]);
  const label = (iso: string) => {
    const d = new Date(iso);
    return isNaN(d.getTime()) ? iso : d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
  };

  return (
    <section className="vd-card adm-pts-section adm-act-chart" aria-labelledby="adm-act-chart">
      <div className="adm-act-chart-head">
        <h2 id="adm-act-chart">Daily active users, last 30 days</h2>
        {days && days.length > 0 && (
          <button type="button" className="adm-act-link" onClick={() => setAsTable(t => !t)} aria-pressed={asTable}>
            <Table2 size={14} aria-hidden="true" /> {asTable ? 'Show chart' : 'Show table'}
          </button>
        )}
      </div>
      {days === null ? (
        <p className="adm-amb-muted">Loading…</p>
      ) : days.length === 0 ? (
        <p className="adm-amb-muted">No daily numbers yet.</p>
      ) : asTable ? (
        <div className="adm-act-table-wrap">
          <table className="adm-act-roles">
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Active</th>
                <th scope="col">New</th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map(d => (
                <tr key={d.date}>
                  <td>{label(d.date)}</td>
                  <td>{n(d.active)}</td>
                  <td>{n(d.new)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="adm-act-plot" onMouseLeave={() => setHover(null)}>
          {[1, 0.5].map(f => (
            <span key={f} className="adm-act-grid" style={{ bottom: `${f * 100}%` }}>
              <i>{Math.round(nice * f).toLocaleString()}</i>
            </span>
          ))}
          <div className="adm-act-bars" role="img" aria-label={`Daily active users. Highest: ${max.toLocaleString()}.`}>
            {days.map((d, i) => (
              <button
                type="button"
                key={d.date}
                className={`adm-act-col${hover === i ? ' is-on' : ''}`}
                onMouseEnter={() => setHover(i)}
                onFocus={() => setHover(i)}
                onBlur={() => setHover(null)}
                aria-label={`${label(d.date)}: ${d.active} active`}
              >
                <span style={{ height: `${((d.active || 0) / nice) * 100}%` }} />
              </button>
            ))}
          </div>
          {hover != null && days[hover] && (
            <div className="adm-act-tip" style={{ left: `${((hover + 0.5) / days.length) * 100}%` }} role="status">
              <b>{label(days[hover].date)}</b>
              <span>{n(days[hover].active)} active</span>
              {days[hover].new != null && <span>{n(days[hover].new)} new</span>}
            </div>
          )}
          <div className="adm-act-x" aria-hidden="true">
            {days.map((d, i) => (
              <span key={d.date}>{(i % 7 === 0 && days.length - 1 - i >= 4) || i === days.length - 1 ? label(d.date) : ''}</span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

/* People and shops to follow up */
const RedFlags: React.FC<{ counts?: Summary['flags'] }> = ({ counts }) => {
  const [type, setType] = useState<FlagType>('INACTIVE_30');
  const [rows, setRows] = useState<FlagRow[] | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    setRows(null);
    setMissing(false);
    request<FlagRow[] | { items: FlagRow[] }>(`/admin/activity/flags?type=${type}`)
      .then(r => setRows(Array.isArray(r) ? r : r?.items || []))
      .catch(err => {
        setRows([]);
        setMissing(err?.status === 404 || err?.status === 405 || !err?.status);
      });
  }, [type]);

  const info = FLAGS.find(f => f.key === type)!;

  return (
    <section className="vd-card adm-pts-section" aria-labelledby="adm-act-flags">
      <h2 id="adm-act-flags">
        <Flag size={17} aria-hidden="true" className="adm-act-flagicon" /> Red flags
      </h2>
      <div className="vd-seg adm-act-seg" role="tablist" aria-label="Red flags">
        {FLAGS.map(f => (
          <button key={f.key} type="button" role="tab" aria-selected={type === f.key} className={type === f.key ? 'is-on' : ''} onClick={() => setType(f.key)}>
            {f.label}
            {counts?.[f.key] ? <span className="adm-act-count">{counts[f.key]!.toLocaleString()}</span> : null}
          </button>
        ))}
      </div>
      <p className="adm-amb-muted">{info.help}</p>

      {rows === null ? (
        <p className="adm-amb-muted">Loading…</p>
      ) : missing ? (
        <p className="adm-amb-muted">This list is not on the server yet.</p>
      ) : rows.length === 0 ? (
        <p className="adm-act-clear">Nothing here. Good.</p>
      ) : (
        <div className="adm-amb-table-wrap">
          <table className="adm-amb-table adm-act-table">
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Joined</th>
                <th scope="col">Last active</th>
                <th scope="col">Why</th>
                <th scope="col">
                  <span className="adm-sr">Contact</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.user_id}>
                  <td>
                    <b>{r.name}</b>
                    <small>{ROLE[String(r.role)]?.replace(/s$/, '') || r.role || ''}</small>
                  </td>
                  <td>{r.joined_at ? shortDate(r.joined_at) : '–'}</td>
                  <td className={r.last_active_at ? '' : 'is-owed'}>{since(r.last_active_at)}</td>
                  <td>
                    <span className="adm-act-why">
                      {type === 'SUSPICIOUS' ? <AlertTriangle size={13} aria-hidden="true" /> : <UserX size={13} aria-hidden="true" />} {r.reason || info.label}
                    </span>
                  </td>
                  <td className="adm-amb-rowactions">
                    {r.phone && (
                      <a className="vd-btn vd-btn-outline" href={`tel:${r.phone}`} aria-label={`Call ${r.name}`}>
                        <Phone size={15} aria-hidden="true" />
                      </a>
                    )}
                    {r.email && (
                      <a className="vd-btn vd-btn-outline" href={`mailto:${r.email}`} aria-label={`Email ${r.name}`}>
                        <Mail size={15} aria-hidden="true" />
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

export default AdminActivityTab;
