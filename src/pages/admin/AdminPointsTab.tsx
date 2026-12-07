import React, { useEffect, useState } from 'react';
import { Check, Gift, PackageCheck, Plus, Save, ShieldCheck, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import {
  AdminRedemption,
  PointsRule,
  PointsSummary,
  Reward,
  adminPointsApi,
  cp,
} from '../../points/api';
import { ReasonDialog, shortDate } from './adminShared';

/* Admin console: Connect Points.
   - Overview: points given and redeemed this month, and a manual adjustment (with a reason).
   - Earning rules: points per action, daily limits, on or off. Management sets the numbers.
   - Rewards: the catalogue (add, change cost and stock, hide).
   - Redemptions: send the reward (with a code if there is one) or decline (points go back).
   Endpoints: docs/POINTS-BACKEND.md. Each section copes with an endpoint not built yet. */

interface Props {
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

type Section = 'overview' | 'rules' | 'rewards' | 'redemptions';
const KINDS = ['CREDIT', 'BOOST', 'MERCH', 'VOUCHER', 'PERK'];

const useRows = <T,>(fn: () => Promise<T[]>) => {
  const [rows, setRows] = useState<T[] | null>(null);
  const [missing, setMissing] = useState(false);
  const load = () => {
    setRows(null);
    setMissing(false);
    fn()
      .then(setRows)
      .catch(err => {
        setRows([]);
        setMissing(!err?.status || err.status === 404 || err.status === 405 || err.status >= 500);
      });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(load, []);
  return { rows, setRows, missing, load };
};

const NotReady: React.FC<{ what: string }> = ({ what }) => (
  <section className="vd-card adm-soon">
    <span className="vd-empty-icon" aria-hidden="true">
      <Sparkles size={28} />
    </span>
    <h2>{what} are not on the server yet</h2>
    <p>This section switches on by itself once the backend adds the Connect Points endpoints (docs/POINTS-BACKEND.md).</p>
  </section>
);

const Loading = () => (
  <section className="vd-card adm-soon">
    <p>Loading…</p>
  </section>
);

export const AdminPointsTab: React.FC<Props> = ({ onToast }) => {
  const [section, setSection] = useState<Section>('overview');
  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="vd-seg" role="tablist" aria-label="Connect Points">
          {(
            [
              ['overview', 'Overview', Sparkles],
              ['rules', 'Earning rules', SlidersHorizontal],
              ['rewards', 'Rewards', Gift],
              ['redemptions', 'Redemptions', PackageCheck],
            ] as [Section, string, any][]
          ).map(([k, l, Icon]) => (
            <button key={k} type="button" role="tab" aria-selected={section === k} className={section === k ? 'is-on' : ''} onClick={() => setSection(k)}>
              <Icon size={15} aria-hidden="true" /> {l}
            </button>
          ))}
        </div>
      </div>
      {section === 'overview' && <Overview onToast={onToast} />}
      {section === 'rules' && <Rules onToast={onToast} />}
      {section === 'rewards' && <Rewards onToast={onToast} />}
      {section === 'redemptions' && <Redemptions onToast={onToast} />}
    </div>
  );
};

/* ---------- Overview and manual adjustment ---------- */

const Overview: React.FC<Props> = ({ onToast }) => {
  const [sum, setSum] = useState<PointsSummary | null | 'missing'>(null);
  const [form, setForm] = useState({ email: '', points: '', reason: '' });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    adminPointsApi
      .summary()
      .then(setSum)
      .catch(() => setSum('missing'));
  }, []);

  const adjust = async (e: React.FormEvent) => {
    e.preventDefault();
    const points = Math.trunc(Number(form.points));
    if (!form.email.trim() || !points || !form.reason.trim()) return onToast('Add the email, the points (use minus to take away) and a reason.', 'error');
    setBusy(true);
    try {
      await adminPointsApi.adjust({ email: form.email.trim(), points, reason: form.reason.trim() });
      onToast(`${points > 0 ? 'Added' : 'Took away'} ${cp(Math.abs(points))} for ${form.email.trim()}.`, 'success');
      setForm({ email: '', points: '', reason: '' });
    } catch (err: any) {
      onToast(err?.status === 404 ? 'No user with that email, or adjustments are not on the server yet.' : err?.message || 'Could not save. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {sum === null ? (
        <Loading />
      ) : sum === 'missing' ? (
        <NotReady what="Points totals" />
      ) : (
        <ul className="adm-pts-stats">
          <li className="vd-card">
            <span>Given this month</span>
            <b>{cp(sum.issued_month)}</b>
          </li>
          <li className="vd-card">
            <span>Redeemed this month</span>
            <b>{cp(sum.redeemed_month)}</b>
          </li>
          <li className="vd-card">
            <span>Held by users</span>
            <b>{cp(sum.outstanding)}</b>
          </li>
          <li className="vd-card">
            <span>People earning this month</span>
            <b>{Number(sum.active_earners_month || 0).toLocaleString()}</b>
          </li>
          <li className="vd-card">
            <span>Rewards to send</span>
            <b>{Number(sum.pending_redemptions || 0).toLocaleString()}</b>
          </li>
        </ul>
      )}

      <section className="vd-card adm-pts-section" aria-labelledby="adm-pts-adjust">
        <h2 id="adm-pts-adjust">Adjust a user’s points</h2>
        <p className="adm-amb-muted">For fixing a mistake or a one-off thank-you. The user sees the reason in their history.</p>
        <form className="adm-amb-approve" onSubmit={adjust}>
          <label>
            <span>User email</span>
            <input type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="name@example.com" />
          </label>
          <label>
            <span>Points (minus to take away)</span>
            <input type="number" inputMode="numeric" value={form.points} onChange={e => setForm(f => ({ ...f, points: e.target.value }))} placeholder="e.g. 50 or -50" />
          </label>
          <label className="adm-pts-grow">
            <span>Reason</span>
            <input value={form.reason} onChange={e => setForm(f => ({ ...f, reason: e.target.value }))} maxLength={120} placeholder="e.g. Points missed for a review" />
          </label>
          <div className="adm-amb-actions">
            <button type="submit" className="vd-btn vd-btn-lime" disabled={busy}>
              <Check size={15} aria-hidden="true" /> {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
        <p className="adm-note">
          <ShieldCheck size={15} aria-hidden="true" /> Every adjustment is written to the audit log with your name.
        </p>
      </section>
    </>
  );
};

/* ---------- Earning rules ---------- */

const Rules: React.FC<Props> = ({ onToast }) => {
  const { rows, setRows, missing } = useRows(adminPointsApi.rules);
  const [edits, setEdits] = useState<Record<string, Partial<PointsRule>>>({});
  const [saving, setSaving] = useState<string | null>(null);

  if (!rows) return <Loading />;
  if (missing) return <NotReady what="Earning rules" />;

  const val = (r: PointsRule) => ({ ...r, ...edits[r.key] });
  const change = (key: string, patch: Partial<PointsRule>) => setEdits(e => ({ ...e, [key]: { ...e[key], ...patch } }));

  const save = async (r: PointsRule) => {
    const v = val(r);
    if (!(Number(v.points) >= 0)) return onToast('Points must be 0 or more.', 'error');
    setSaving(r.key);
    try {
      const body = { points: Number(v.points), daily_cap: v.daily_cap === null || v.daily_cap === undefined || (v.daily_cap as any) === '' ? null : Number(v.daily_cap), active: v.active };
      await adminPointsApi.saveRule(r.key, body);
      setRows(prev => (prev || []).map(x => (x.key === r.key ? { ...x, ...body } : x)));
      setEdits(e => {
        const n = { ...e };
        delete n[r.key];
        return n;
      });
      onToast(`Saved: ${r.title}.`, 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not save. Try again.', 'error');
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="vd-card adm-amb-table-wrap">
      <table className="adm-amb-table adm-pts-table">
        <thead>
          <tr>
            <th scope="col">Action</th>
            <th scope="col">Points</th>
            <th scope="col">Daily limit</th>
            <th scope="col">On</th>
            <th scope="col">
              <span className="adm-sr">Save</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map(r => {
            const v = val(r);
            const dirty = Boolean(edits[r.key]);
            return (
              <tr key={r.key} className={v.active ? '' : 'is-paused'}>
                <td>
                  <b>{r.title}</b>
                  {r.note && <small>{r.note}</small>}
                </td>
                <td>
                  <input aria-label={`Points for ${r.title}`} type="number" min={0} inputMode="numeric" value={v.points as any} onChange={e => change(r.key, { points: e.target.value as any })} />
                </td>
                <td>
                  <input
                    aria-label={`Daily limit for ${r.title}`}
                    type="number"
                    min={0}
                    inputMode="numeric"
                    placeholder="None"
                    value={(v.daily_cap ?? '') as any}
                    onChange={e => change(r.key, { daily_cap: e.target.value as any })}
                  />
                </td>
                <td>
                  <input type="checkbox" className="adm-pts-check" aria-label={`${r.title} on`} checked={Boolean(v.active)} onChange={e => change(r.key, { active: e.target.checked })} />
                </td>
                <td className="adm-amb-rowactions">
                  <button type="button" className="vd-btn vd-btn-outline" disabled={!dirty || saving === r.key} onClick={() => save(r)}>
                    <Save size={15} aria-hidden="true" /> {saving === r.key ? 'Saving…' : 'Save'}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="adm-note adm-pts-tablenote">
        <ShieldCheck size={15} aria-hidden="true" /> Changes apply to new points only. Points already given stay as they are.
      </p>
    </div>
  );
};

/* ---------- Rewards catalogue ---------- */

const blank = { title: '', description: '', cost: '', kind: 'BOOST', stock: '', min_level: '' };

const Rewards: React.FC<Props> = ({ onToast }) => {
  const { rows, setRows, missing } = useRows(adminPointsApi.rewards);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);

  if (!rows) return <Loading />;
  if (missing) return <NotReady what="Rewards" />;

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const cost = Math.trunc(Number(form.cost));
    if (!form.title.trim() || !(cost > 0)) return onToast('Add a name and a cost in points.', 'error');
    setBusy(true);
    try {
      const body: Partial<Reward> = {
        title: form.title.trim(),
        description: form.description.trim() || undefined,
        cost,
        kind: form.kind,
        stock: form.stock === '' ? null : Math.max(0, Math.trunc(Number(form.stock))),
        min_level: form.min_level.trim().toUpperCase() || undefined,
      };
      const made = await adminPointsApi.addReward(body);
      setRows(prev => [...(prev || []), { ...body, ...(made || {}), id: made?.id || String(Date.now()) } as Reward]);
      setForm(blank);
      setAdding(false);
      onToast(`Added ${body.title}.`, 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not add. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const update = async (r: Reward, patch: Partial<Reward> & { active?: boolean }, msg: string) => {
    try {
      await adminPointsApi.saveReward(r.id, patch);
      setRows(prev => (prev || []).map(x => (x.id === r.id ? { ...x, ...patch, available: patch.active ?? x.available } : x)));
      onToast(msg, 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not save. Try again.', 'error');
    }
  };

  return (
    <>
      <div className="adm-toolbar">
        <p className="adm-amb-muted">Rewards users can swap their points for. Prices are in points.</p>
        <div className="adm-toolbar-right">
          <button type="button" className="vd-btn vd-btn-lime" onClick={() => setAdding(a => !a)} aria-expanded={adding}>
            {adding ? <X size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />} {adding ? 'Close' : 'Add a reward'}
          </button>
        </div>
      </div>

      {adding && (
        <form className="vd-card adm-amb-approve adm-pts-section" onSubmit={add}>
          <label className="adm-pts-grow">
            <span>Name</span>
            <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} maxLength={60} placeholder="e.g. Featured listing for 3 days" />
          </label>
          <label>
            <span>Type</span>
            <select value={form.kind} onChange={e => setForm(f => ({ ...f, kind: e.target.value }))}>
              {KINDS.map(k => (
                <option key={k} value={k}>
                  {k.charAt(0) + k.slice(1).toLowerCase()}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Cost (CP)</span>
            <input type="number" min={1} inputMode="numeric" value={form.cost} onChange={e => setForm(f => ({ ...f, cost: e.target.value }))} />
          </label>
          <label>
            <span>Stock (empty = no limit)</span>
            <input type="number" min={0} inputMode="numeric" value={form.stock} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))} />
          </label>
          <label>
            <span>Lowest level (optional)</span>
            <input value={form.min_level} onChange={e => setForm(f => ({ ...f, min_level: e.target.value }))} placeholder="e.g. REGULAR" maxLength={20} />
          </label>
          <label className="adm-pts-full">
            <span>Short description</span>
            <input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} maxLength={140} placeholder="What the user gets" />
          </label>
          <div className="adm-amb-actions">
            <button type="submit" className="vd-btn vd-btn-lime" disabled={busy}>
              <Plus size={15} aria-hidden="true" /> {busy ? 'Adding…' : 'Add reward'}
            </button>
          </div>
        </form>
      )}

      {rows.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <Gift size={28} />
          </span>
          <h2>No rewards yet</h2>
          <p>Add the first reward so users have something to save points for.</p>
        </section>
      ) : (
        <div className="vd-card adm-amb-table-wrap">
          <table className="adm-amb-table adm-pts-table">
            <thead>
              <tr>
                <th scope="col">Reward</th>
                <th scope="col">Cost</th>
                <th scope="col">Stock</th>
                <th scope="col">
                  <span className="adm-sr">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.id} className={r.available === false ? 'is-paused' : ''}>
                  <td>
                    <b>{r.title}</b>
                    <small>
                      {[r.kind && r.kind.charAt(0) + r.kind.slice(1).toLowerCase(), r.min_level && `from ${r.min_level.toLowerCase()}`, r.available === false && 'hidden']
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                  </td>
                  <td>
                    <input
                      aria-label={`Cost of ${r.title}`}
                      type="number"
                      min={1}
                      inputMode="numeric"
                      defaultValue={r.cost}
                      onBlur={e => {
                        const n = Math.trunc(Number(e.target.value));
                        if (n > 0 && n !== r.cost) update(r, { cost: n }, `${r.title} now costs ${cp(n)}.`);
                      }}
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`Stock of ${r.title}`}
                      type="number"
                      min={0}
                      inputMode="numeric"
                      placeholder="No limit"
                      defaultValue={r.stock ?? ''}
                      onBlur={e => {
                        const n = e.target.value === '' ? null : Math.max(0, Math.trunc(Number(e.target.value)));
                        if (n !== (r.stock ?? null)) update(r, { stock: n }, `Stock saved for ${r.title}.`);
                      }}
                    />
                  </td>
                  <td className="adm-amb-rowactions">
                    <button
                      type="button"
                      className="vd-btn vd-btn-outline"
                      onClick={() => update(r, { active: r.available === false }, r.available === false ? `${r.title} is showing again.` : `${r.title} is hidden from users.`)}
                    >
                      {r.available === false ? 'Show' : 'Hide'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="adm-note adm-pts-tablenote">
            <ShieldCheck size={15} aria-hidden="true" /> Cost and stock save when you leave the box.
          </p>
        </div>
      )}
    </>
  );
};

/* ---------- Redemptions ---------- */

const Redemptions: React.FC<Props> = ({ onToast }) => {
  const { rows, setRows, missing } = useRows(() => adminPointsApi.redemptions('PENDING'));
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [declining, setDeclining] = useState<AdminRedemption | null>(null);

  if (!rows) return <Loading />;
  if (missing) return <NotReady what="Redemptions" />;
  if (rows.length === 0)
    return (
      <section className="vd-card adm-soon">
        <span className="vd-empty-icon" aria-hidden="true">
          <PackageCheck size={28} />
        </span>
        <h2>Nothing to send</h2>
        <p>Rewards users redeem will wait here until you send them.</p>
      </section>
    );

  const drop = (id: string) => setRows(prev => (prev || []).filter(r => r.id !== id));

  const fulfil = async (r: AdminRedemption) => {
    setBusy(r.id);
    try {
      await adminPointsApi.fulfil(r.id, { code: codes[r.id]?.trim() || undefined });
      drop(r.id);
      onToast(`Marked as sent: ${r.reward_title} for ${r.user_name || 'the user'}.`, 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not save. Try again.', 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <ul className="adm-cards adm-amb-list">
        {rows.map(r => (
          <li key={r.id} className="vd-card adm-pts-redeem">
            <div className="adm-amb-head">
              <span className="adm-amb-avatar" aria-hidden="true">
                <Gift size={18} />
              </span>
              <div>
                <h3>{r.reward_title}</h3>
                <p>
                  {r.user_name || 'User'} · {cp(r.cost)}
                  {r.created_at ? ` · ${shortDate(r.created_at)}` : ''}
                </p>
              </div>
            </div>
            <dl className="adm-amb-facts">
              {r.user_email && (
                <div>
                  <dt>Email</dt>
                  <dd>{r.user_email}</dd>
                </div>
              )}
              {r.user_phone && (
                <div>
                  <dt>Phone</dt>
                  <dd>
                    <a href={`tel:${r.user_phone}`}>{r.user_phone}</a>
                  </dd>
                </div>
              )}
            </dl>
            <div className="adm-amb-approve">
              <label className="adm-pts-grow">
                <span>Code for the user (optional)</span>
                <input value={codes[r.id] || ''} onChange={e => setCodes(c => ({ ...c, [r.id]: e.target.value }))} maxLength={60} placeholder="e.g. voucher or pickup code" />
              </label>
              <div className="adm-amb-actions">
                <button type="button" className="vd-btn vd-btn-lime" disabled={busy === r.id} onClick={() => fulfil(r)}>
                  <Check size={15} aria-hidden="true" /> {busy === r.id ? 'Saving…' : 'Mark as sent'}
                </button>
                <button type="button" className="vd-btn vd-btn-outline" disabled={busy === r.id} onClick={() => setDeclining(r)}>
                  Decline
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {declining && (
        <ReasonDialog
          title={`Decline ${declining.reward_title}?`}
          text={`${cp(declining.cost)} go back to ${declining.user_name || 'the user'}. They see your message.`}
          defaultReason="Sorry, this reward is not available right now. Your points are back in your balance."
          confirmLabel="Decline and return points"
          fieldLabel="Message to the user"
          danger
          onCancel={() => setDeclining(null)}
          onConfirm={async note => {
            try {
              await adminPointsApi.reject(declining.id, note);
              drop(declining.id);
              onToast('Declined. The points are back with the user.', 'success');
              setDeclining(null);
            } catch (err: any) {
              onToast(err?.message || 'Could not save. Try again.', 'error');
            }
          }}
        />
      )}
    </>
  );
};

export default AdminPointsTab;
