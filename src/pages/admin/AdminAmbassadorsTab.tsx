import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Check,
  ClipboardList,
  Crown,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trophy,
  UserCheck,
  Wallet,
  X,
} from 'lucide-react';
import { request } from '../../api/client';
import { AdmSearch, ReasonDialog, shortDate } from './adminShared';
import { cleanCode } from '../../ambassador/referral';

/* Admin console: the Ambassador programme.
   - Applications: approve (with a code, tier and area) or decline.
   - Ambassadors: their numbers, tier, pause or resume, and payouts (record a payment).
   - Activation requests: an ambassador says a seller's email never arrived. Call the seller first,
     then activate or decline. Both are written to the audit log by the server.
   - Leaderboard: this week and this month.
   Endpoints: docs/AMBASSADOR-BACKEND.md. Each section copes with an endpoint not built yet. */

interface Props {
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

type Section = 'applications' | 'ambassadors' | 'activations' | 'leaderboard';

interface Application {
  id: string;
  user_id?: string;
  name: string;
  email?: string;
  phone?: string;
  campus?: string;
  level?: string;
  socials?: { instagram?: string; tiktok?: string; x?: string };
  whatsapp_reach?: number;
  estimated_reach?: number;
  focus?: string;
  why?: string;
  promotion_plan?: string;
  status: string;
  created_at?: string;
}

interface Ambassador {
  id: string;
  name: string;
  phone?: string;
  code: string;
  area?: string;
  tier?: string;
  active?: boolean;
  users_registered?: number;
  users_active?: number;
  vendors_registered?: number;
  vendors_live?: number;
  points?: number;
  owed?: number;
  paid?: number;
  last_active_at?: string;
}

interface ActivationRequest {
  id: string;
  seller_name: string;
  seller_phone?: string;
  seller_email?: string;
  ambassador_name?: string;
  ambassador_code?: string;
  note?: string;
  created_at?: string;
  status?: string;
}

interface Payout {
  id: string;
  amount: number;
  reference?: string;
  note?: string;
  created_at?: string;
}

const TIERS = ['STARTER', 'RISING', 'LEAD', 'ELITE'];
const list = <T,>(r: any): T[] => (Array.isArray(r) ? r : Array.isArray(r?.items) ? r.items : Array.isArray(r?.content) ? r.content : []);
const naira = (n?: number) => `₦${Math.round(Number(n || 0)).toLocaleString()}`;

const useLoad = <T,>(path: string) => {
  const [rows, setRows] = useState<T[] | null>(null);
  const [missing, setMissing] = useState(false);
  const load = () => {
    setRows(null);
    setMissing(false);
    request(path)
      .then(r => setRows(list<T>(r)))
      .catch(err => {
        setRows([]);
        setMissing(!err?.status || err.status === 404 || err.status === 405 || err.status >= 500);
      });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, [path]);
  return { rows, setRows, missing, load };
};

const NotReady: React.FC<{ what: string }> = ({ what }) => (
  <section className="vd-card adm-soon">
    <span className="vd-empty-icon" aria-hidden="true">
      <Crown size={28} />
    </span>
    <h2>{what} are not on the server yet</h2>
    <p>This section switches on by itself once the backend adds the ambassador endpoints (docs/AMBASSADOR-BACKEND.md).</p>
  </section>
);

const Empty: React.FC<{ title: string; text: string }> = ({ title, text }) => (
  <section className="vd-card adm-soon">
    <span className="vd-empty-icon" aria-hidden="true">
      <ShieldCheck size={28} />
    </span>
    <h2>{title}</h2>
    <p>{text}</p>
  </section>
);

export const AdminAmbassadorsTab: React.FC<Props> = ({ onToast }) => {
  const [section, setSection] = useState<Section>('applications');
  const [q, setQ] = useState('');

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="vd-seg" role="tablist" aria-label="Ambassador programme">
          {(
            [
              ['applications', 'Applications', ClipboardList],
              ['ambassadors', 'Ambassadors', Crown],
              ['activations', 'Activation requests', UserCheck],
              ['leaderboard', 'Leaderboard', Trophy],
            ] as [Section, string, any][]
          ).map(([k, l, Icon]) => (
            <button key={k} type="button" role="tab" aria-selected={section === k} className={section === k ? 'is-on' : ''} onClick={() => setSection(k)}>
              <Icon size={15} aria-hidden="true" /> {l}
            </button>
          ))}
        </div>
        {(section === 'applications' || section === 'ambassadors') && (
          <div className="adm-toolbar-right">
            <AdmSearch value={q} onChange={setQ} placeholder="Search name, code or campus" icon={<Search size={16} aria-hidden="true" />} />
          </div>
        )}
      </div>

      {section === 'applications' && <Applications q={q} onToast={onToast} />}
      {section === 'ambassadors' && <Ambassadors q={q} onToast={onToast} />}
      {section === 'activations' && <Activations onToast={onToast} />}
      {section === 'leaderboard' && <Board />}
    </div>
  );
};

/* ---------- Applications ---------- */

const Applications: React.FC<{ q: string; onToast: Props['onToast'] }> = ({ q, onToast }) => {
  const { rows, setRows, missing, load } = useLoad<Application>('/admin/ambassador-applications?status=PENDING');
  const [approving, setApproving] = useState<Application | null>(null);
  const [declining, setDeclining] = useState<Application | null>(null);
  const [form, setForm] = useState({ code: '', tier: 'STARTER', area: '' });
  const [busy, setBusy] = useState(false);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (rows || []).filter(a => !s || [a.name, a.email, a.campus].some(v => (v || '').toLowerCase().includes(s)));
  }, [rows, q]);

  const startApprove = (a: Application) => {
    // Suggested code: first name plus two digits (TOLU24); the admin can change it
    const first = cleanCode((a.name || '').split(' ')[0]).slice(0, 8) || 'AMB';
    setForm({ code: `${first}${String(Math.floor(10 + Math.random() * 90))}`, tier: 'STARTER', area: a.campus || '' });
    setApproving(a);
  };

  const approve = async () => {
    if (!approving) return;
    const code = cleanCode(form.code);
    if (code.length < 4) return onToast('The code needs at least 4 letters or numbers.', 'error');
    setBusy(true);
    try {
      await request(`/admin/ambassador-applications/${approving.id}/approve`, 'POST', { code, tier: form.tier, area: form.area.trim() || undefined });
      onToast(`${approving.name} is now an ambassador with code ${code}.`, 'success');
      setRows(prev => (prev || []).filter(r => r.id !== approving.id));
      setApproving(null);
    } catch (err: any) {
      onToast(err?.status === 409 ? 'That code is taken. Try another.' : err?.message || 'Could not approve. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const decline = async (reason: string) => {
    if (!declining) return;
    try {
      await request(`/admin/ambassador-applications/${declining.id}/reject`, 'POST', { note: reason });
      onToast('Application declined. The person is told by email.', 'success');
      setRows(prev => (prev || []).filter(r => r.id !== declining.id));
    } catch (err: any) {
      onToast(err?.message || 'Could not decline. Try again.', 'error');
    } finally {
      setDeclining(null);
    }
  };

  if (!rows) return <section className="vd-card adm-soon"><p>Loading…</p></section>;
  if (missing) return <NotReady what="Applications" />;
  if (shown.length === 0)
    return <Empty title="No applications waiting" text="People apply from the ambassador page (/ambassador). New applications show here." />;

  return (
    <>
      <div className="adm-toolbar-right">
        <button type="button" className="vd-btn vd-btn-outline" onClick={load}>
          <RefreshCw size={15} aria-hidden="true" /> Refresh
        </button>
      </div>
      <ul className="adm-cards adm-amb-list">
        {shown.map(a => (
          <li key={a.id} className="vd-card adm-amb-card">
            <div className="adm-amb-head">
              <span className="adm-amb-avatar" aria-hidden="true">
                {(a.name || 'A').charAt(0).toUpperCase()}
              </span>
              <div>
                <h3>{a.name}</h3>
                <p>
                  {[a.campus, a.level, a.created_at && `Applied ${shortDate(a.created_at)}`].filter(Boolean).join(' · ')}
                </p>
              </div>
              {a.focus && <span className="adm-amb-focus">{a.focus === 'BOTH' ? 'Users and vendors' : a.focus === 'VENDORS' ? 'Vendors' : 'Users'}</span>}
            </div>

            <dl className="adm-amb-facts">
              {a.phone && (
                <div>
                  <dt>Phone</dt>
                  <dd>
                    <a href={`tel:${a.phone}`}>{a.phone}</a>
                  </dd>
                </div>
              )}
              {a.email && (
                <div>
                  <dt>Email</dt>
                  <dd>{a.email}</dd>
                </div>
              )}
              {(a.socials?.instagram || a.socials?.tiktok || a.socials?.x) && (
                <div>
                  <dt>Socials</dt>
                  <dd>
                    {[a.socials?.instagram && `IG ${a.socials.instagram}`, a.socials?.tiktok && `TikTok ${a.socials.tiktok}`, a.socials?.x && `X ${a.socials.x}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </dd>
                </div>
              )}
              {(a.whatsapp_reach || a.estimated_reach) && (
                <div>
                  <dt>Reach</dt>
                  <dd>
                    {[a.whatsapp_reach && `${a.whatsapp_reach.toLocaleString()} WhatsApp status views`, a.estimated_reach && `${a.estimated_reach.toLocaleString()} followers`]
                      .filter(Boolean)
                      .join(' · ')}
                  </dd>
                </div>
              )}
            </dl>
            {a.why && (
              <p className="adm-amb-quote">
                <b>Why:</b> {a.why}
              </p>
            )}
            {a.promotion_plan && (
              <p className="adm-amb-quote">
                <b>Plan:</b> {a.promotion_plan}
              </p>
            )}

            {approving?.id === a.id ? (
              <div className="adm-amb-approve">
                <label>
                  <span>Code</span>
                  <input value={form.code} onChange={e => setForm({ ...form, code: cleanCode(e.target.value) })} maxLength={16} />
                </label>
                <label>
                  <span>Tier</span>
                  <select value={form.tier} onChange={e => setForm({ ...form, tier: e.target.value })}>
                    {TIERS.map(t => (
                      <option key={t} value={t}>
                        {t.charAt(0) + t.slice(1).toLowerCase()}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Area</span>
                  <input value={form.area} onChange={e => setForm({ ...form, area: e.target.value })} maxLength={60} />
                </label>
                <div className="adm-amb-actions">
                  <button type="button" className="vd-btn vd-btn-lime" onClick={approve} disabled={busy}>
                    <Check size={15} aria-hidden="true" /> {busy ? 'Approving…' : 'Approve'}
                  </button>
                  <button type="button" className="vd-btn vd-btn-outline" onClick={() => setApproving(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="adm-amb-actions">
                <button type="button" className="vd-btn vd-btn-lime" onClick={() => startApprove(a)}>
                  <BadgeCheck size={15} aria-hidden="true" /> Approve
                </button>
                <button type="button" className="vd-btn adm-btn-danger-soft" onClick={() => setDeclining(a)}>
                  <X size={15} aria-hidden="true" /> Decline
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>

      {declining && (
        <ReasonDialog
          title={`Decline ${declining.name}?`}
          text="They are told by email and can apply again later."
          defaultReason="Not enough reach yet. Stay active and apply again."
          fieldLabel="Reason (they see this)"
          confirmLabel="Decline"
          danger
          onConfirm={decline}
          onCancel={() => setDeclining(null)}
        />
      )}
    </>
  );
};

/* ---------- Ambassadors and payouts ---------- */

const Ambassadors: React.FC<{ q: string; onToast: Props['onToast'] }> = ({ q, onToast }) => {
  const { rows, setRows, missing } = useLoad<Ambassador>('/admin/ambassadors');
  const [open, setOpen] = useState<string | null>(null);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (rows || []).filter(a => !s || [a.name, a.code, a.area].some(v => (v || '').toLowerCase().includes(s)));
  }, [rows, q]);

  const update = async (a: Ambassador, body: Partial<Ambassador>, msg: string) => {
    try {
      await request(`/admin/ambassadors/${a.id}`, 'PATCH', body);
      setRows(prev => (prev || []).map(r => (r.id === a.id ? { ...r, ...body } : r)));
      onToast(msg, 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not save. Try again.', 'error');
    }
  };

  if (!rows) return <section className="vd-card adm-soon"><p>Loading…</p></section>;
  if (missing) return <NotReady what="Ambassadors" />;
  if (shown.length === 0) return <Empty title="No ambassadors yet" text="Approve an application to add the first one." />;

  return (
    <div className="vd-card adm-amb-table-wrap">
      <table className="adm-amb-table">
        <thead>
          <tr>
            <th scope="col">Ambassador</th>
            <th scope="col">Tier</th>
            <th scope="col">Users</th>
            <th scope="col">Vendors</th>
            <th scope="col">Points</th>
            <th scope="col">Owed</th>
            <th scope="col">
              <span className="adm-sr">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {shown.map(a => (
            <React.Fragment key={a.id}>
              <tr className={a.active === false ? 'is-paused' : ''}>
                <td>
                  <b>{a.name}</b>
                  <small>
                    {a.code}
                    {a.area ? ` · ${a.area}` : ''}
                    {a.active === false ? ' · paused' : ''}
                  </small>
                </td>
                <td>
                  <select
                    aria-label={`Tier for ${a.name}`}
                    value={a.tier || 'STARTER'}
                    onChange={e => update(a, { tier: e.target.value }, `${a.name} moved to ${e.target.value.toLowerCase()}.`)}
                  >
                    {TIERS.map(t => (
                      <option key={t} value={t}>
                        {t.charAt(0) + t.slice(1).toLowerCase()}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  {a.users_registered ?? 0}
                  <small>{a.users_active ?? 0} active</small>
                </td>
                <td>
                  {a.vendors_registered ?? 0}
                  <small>{a.vendors_live ?? 0} live</small>
                </td>
                <td>{Number(a.points || 0).toLocaleString()}</td>
                <td className={a.owed ? 'is-owed' : ''}>{naira(a.owed)}</td>
                <td className="adm-amb-rowactions">
                  <button type="button" className="vd-btn vd-btn-outline" onClick={() => setOpen(open === a.id ? null : a.id)} aria-expanded={open === a.id}>
                    <Wallet size={15} aria-hidden="true" /> Payouts
                  </button>
                  <button
                    type="button"
                    className="vd-btn vd-btn-outline"
                    onClick={() => update(a, { active: a.active === false }, a.active === false ? `${a.name} is active again.` : `${a.name} is paused.`)}
                  >
                    {a.active === false ? 'Resume' : 'Pause'}
                  </button>
                </td>
              </tr>
              {open === a.id && (
                <tr className="adm-amb-payrow">
                  <td colSpan={7}>
                    <Payouts amb={a} onToast={onToast} onPaid={amount => setRows(prev => (prev || []).map(r => (r.id === a.id ? { ...r, owed: Math.max(0, (r.owed || 0) - amount), paid: (r.paid || 0) + amount } : r)))} />
                  </td>
                </tr>
              )}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
};

const Payouts: React.FC<{ amb: Ambassador; onToast: Props['onToast']; onPaid: (amount: number) => void }> = ({ amb, onToast, onPaid }) => {
  const { rows, setRows, missing } = useLoad<Payout>(`/admin/ambassadors/${amb.id}/payouts`);
  const [amount, setAmount] = useState(amb.owed ? String(Math.round(amb.owed)) : '');
  const [reference, setReference] = useState('');
  const [busy, setBusy] = useState(false);

  const record = async (e: React.FormEvent) => {
    e.preventDefault();
    const n = Number(amount);
    if (!n || n <= 0) return onToast('Type the amount paid.', 'error');
    if (!reference.trim()) return onToast('Add the transfer reference, so the payment can be traced.', 'error');
    setBusy(true);
    try {
      const saved = await request<Payout>(`/admin/ambassadors/${amb.id}/payouts`, 'POST', { amount: n, reference: reference.trim() });
      setRows(prev => [saved || { id: String(Date.now()), amount: n, reference, created_at: new Date().toISOString() }, ...(prev || [])]);
      onPaid(n);
      setReference('');
      onToast(`${naira(n)} recorded as paid to ${amb.name}.`, 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not record the payment.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-amb-pay">
      <form onSubmit={record} className="adm-amb-approve">
        <label>
          <span>Amount paid (₦)</span>
          <input type="number" min={1} inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} />
        </label>
        <label>
          <span>Transfer reference</span>
          <input value={reference} onChange={e => setReference(e.target.value)} maxLength={60} placeholder="Bank or transfer reference" />
        </label>
        <div className="adm-amb-actions">
          <button type="submit" className="vd-btn vd-btn-lime" disabled={busy}>
            <Wallet size={15} aria-hidden="true" /> {busy ? 'Saving…' : 'Record payment'}
          </button>
        </div>
      </form>
      <p className="adm-note">
        <ShieldCheck size={15} aria-hidden="true" /> This only records a payment you already made. It does not send money.
      </p>
      {missing ? (
        <p className="adm-amb-muted">Payment history is not on the server yet.</p>
      ) : rows && rows.length > 0 ? (
        <ul className="adm-amb-paylist">
          {rows.map(p => (
            <li key={p.id}>
              <b>{naira(p.amount)}</b> <span>{[p.reference, shortDate(p.created_at)].filter(Boolean).join(' · ')}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="adm-amb-muted">No payments recorded yet.</p>
      )}
    </div>
  );
};

/* ---------- Activation requests ---------- */

const Activations: React.FC<{ onToast: Props['onToast'] }> = ({ onToast }) => {
  const { rows, setRows, missing } = useLoad<ActivationRequest>('/admin/activation-requests?status=OPEN');
  const [declining, setDeclining] = useState<ActivationRequest | null>(null);
  const [called, setCalled] = useState<Record<string, boolean>>({});

  const resolve = async (r: ActivationRequest, action: 'ACTIVATE' | 'REJECT', note: string) => {
    try {
      await request(`/admin/activation-requests/${r.id}/resolve`, 'POST', { action, note });
      setRows(prev => (prev || []).filter(x => x.id !== r.id));
      onToast(action === 'ACTIVATE' ? `${r.seller_name}'s account is active.` : 'Request declined.', 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not save. Try again.', 'error');
    }
  };

  if (!rows) return <section className="vd-card adm-soon"><p>Loading…</p></section>;
  if (missing) return <NotReady what="Activation requests" />;
  if (rows.length === 0)
    return <Empty title="No activation requests" text="When an ambassador reports that a seller's confirmation email never arrived, it shows here." />;

  return (
    <>
      <p className="adm-note">
        <Phone size={15} aria-hidden="true" /> Always call the seller on their number first, and activate only if they confirm they signed up themselves.
      </p>
      <ul className="adm-cards adm-amb-list">
        {rows.map(r => (
          <li key={r.id} className="vd-card adm-amb-card">
            <div className="adm-amb-head">
              <span className="adm-amb-avatar" aria-hidden="true">
                {(r.seller_name || 'S').charAt(0).toUpperCase()}
              </span>
              <div>
                <h3>{r.seller_name}</h3>
                <p>{[r.seller_email, r.created_at && `Requested ${shortDate(r.created_at)}`].filter(Boolean).join(' · ')}</p>
              </div>
            </div>
            <dl className="adm-amb-facts">
              {r.seller_phone && (
                <div>
                  <dt>Seller's phone</dt>
                  <dd>
                    <a href={`tel:${r.seller_phone}`}>{r.seller_phone}</a>
                  </dd>
                </div>
              )}
              <div>
                <dt>Ambassador</dt>
                <dd>{[r.ambassador_name, r.ambassador_code].filter(Boolean).join(' · ') || 'Unknown'}</dd>
              </div>
            </dl>
            {r.note && (
              <p className="adm-amb-quote">
                <b>Note:</b> {r.note}
              </p>
            )}
            <label className="adm-amb-called">
              <input type="checkbox" checked={!!called[r.id]} onChange={e => setCalled({ ...called, [r.id]: e.target.checked })} />I called the seller and they
              confirmed they signed up themselves
            </label>
            <div className="adm-amb-actions">
              <button type="button" className="vd-btn vd-btn-lime" disabled={!called[r.id]} onClick={() => resolve(r, 'ACTIVATE', 'Seller confirmed by phone')}>
                <UserCheck size={15} aria-hidden="true" /> Activate
              </button>
              <button type="button" className="vd-btn adm-btn-danger-soft" onClick={() => setDeclining(r)}>
                <X size={15} aria-hidden="true" /> Could not confirm
              </button>
            </div>
          </li>
        ))}
      </ul>
      {declining && (
        <ReasonDialog
          title={`Decline activation for ${declining.seller_name}?`}
          text="The account stays unconfirmed. The ambassador sees that it was declined."
          defaultReason="Could not reach the seller to confirm"
          fieldLabel="Reason (saved in the audit log)"
          confirmLabel="Decline"
          danger
          onConfirm={reason => {
            resolve(declining, 'REJECT', reason);
            setDeclining(null);
          }}
          onCancel={() => setDeclining(null)}
        />
      )}
    </>
  );
};

/* ---------- Leaderboard ---------- */

const Board: React.FC = () => {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const { rows, missing } = useLoad<{ rank: number; name: string; code?: string; area?: string; points: number; conversions?: number }>(
    `/admin/ambassadors/leaderboard?period=${period}`
  );
  return (
    <>
      <div className="vd-seg" role="tablist" aria-label="Period">
        {(['week', 'month'] as const).map(p => (
          <button key={p} type="button" role="tab" aria-selected={period === p} className={period === p ? 'is-on' : ''} onClick={() => setPeriod(p)}>
            This {p}
          </button>
        ))}
      </div>
      {!rows ? (
        <section className="vd-card adm-soon"><p>Loading…</p></section>
      ) : missing ? (
        <NotReady what="Rankings" />
      ) : rows.length === 0 ? (
        <Empty title="No rankings yet" text="Rankings appear once ambassadors bring in users and vendors." />
      ) : (
        <div className="vd-card adm-amb-table-wrap">
          <table className="adm-amb-table">
            <thead>
              <tr>
                <th scope="col">#</th>
                <th scope="col">Ambassador</th>
                <th scope="col">Conversions</th>
                <th scope="col">Points</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={`${r.rank}-${r.name}`}>
                  <td>{r.rank}</td>
                  <td>
                    <b>{r.name}</b>
                    <small>{[r.code, r.area].filter(Boolean).join(' · ')}</small>
                  </td>
                  <td>{r.conversions ?? 0}</td>
                  <td>{Number(r.points || 0).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
};
