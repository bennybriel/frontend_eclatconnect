import React, { useEffect, useState } from 'react';
import { Eye, Gift, Plus, ShieldCheck, Users, X } from 'lucide-react';
import { SponsoredReward, cp, vendorPointsApi } from '../../points/api';

/* Vendor workspace: sponsor a reward in the Connect Points catalogue.
   The shop pays for the reward (e.g. a ₦500 voucher); in return, students see the shop's name
   on the reward and come to the shop to use it. The ECLAT team checks each offer before it goes
   live. Endpoints: docs/POINTS-BACKEND.md section 4. */

interface Props {
  shopName: string;
  isApproved: boolean;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const STATUS: Record<SponsoredReward['status'], { label: string; tone: string }> = {
  PENDING: { label: 'Being checked', tone: 'wait' },
  LIVE: { label: 'Live', tone: 'good' },
  DECLINED: { label: 'Not approved', tone: 'bad' },
  ENDED: { label: 'Ended', tone: 'off' },
};

const blank = { title: '', description: '', cost: '', stock: '' };

export const VendorRewards: React.FC<Props> = ({ shopName, isApproved, onToast }) => {
  const [rows, setRows] = useState<SponsoredReward[] | null>(null);
  const [missing, setMissing] = useState(false);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    vendorPointsApi
      .list()
      .then(setRows)
      .catch(err => {
        setRows([]);
        setMissing(!err?.status || err.status === 404 || err.status === 405 || err.status >= 500);
      });
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cost = Math.trunc(Number(form.cost));
    const stock = form.stock === '' ? null : Math.max(1, Math.trunc(Number(form.stock)));
    if (!form.title.trim()) return onToast('Say what the reward is, e.g. ₦500 off any meal.', 'error');
    if (!form.description.trim()) return onToast('Say how students use it, e.g. show the code at the counter.', 'error');
    if (!(cost > 0)) return onToast('Add how many points it should cost.', 'error');
    setBusy(true);
    try {
      const made = await vendorPointsApi.add({ title: form.title.trim(), description: form.description.trim(), cost, stock });
      const local: SponsoredReward = { id: String(Date.now()), title: form.title.trim(), description: form.description.trim(), cost, stock, status: 'PENDING' };
      setRows(prev => [made?.id ? { ...local, ...made } : local, ...(prev || [])]);
      setForm(blank);
      setOpen(false);
      onToast('Sent. Our team will check it and put it live.', 'success');
    } catch (err: any) {
      onToast(err?.status === 404 ? 'Sponsored rewards are not on the server yet.' : err?.message || 'Could not send. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const end = async (r: SponsoredReward) => {
    try {
      await vendorPointsApi.end(r.id);
      setRows(prev => (prev || []).map(x => (x.id === r.id ? { ...x, status: 'ENDED' } : x)));
      onToast(`${r.title} has ended.`, 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not end it. Try again.', 'error');
    }
  };

  return (
    <div className="vd-view vd-spons">
      <section className="vd-card vd-spons-intro">
        <span className="vd-empty-icon" aria-hidden="true">
          <Gift size={28} />
        </span>
        <div>
          <h2>Sponsor a Connect Points reward</h2>
          <p>
            Students earn Connect Points for using ECLAT CONNECT and swap them for rewards. Offer one from {shopName || 'your shop'}, like ₦500 off or a free
            drink, and students come to you to use it.
          </p>
          <ul className="vd-spons-why">
            <li>
              <Eye size={16} aria-hidden="true" /> Your shop name shows on the reward
            </li>
            <li>
              <Users size={16} aria-hidden="true" /> New customers walk in to use it
            </li>
            <li>
              <ShieldCheck size={16} aria-hidden="true" /> You set how many to give
            </li>
          </ul>
        </div>
        {!missing && (
          <button type="button" className="vd-btn vd-btn-lime" onClick={() => setOpen(o => !o)} disabled={!isApproved} aria-expanded={open}>
            {open ? <X size={16} aria-hidden="true" /> : <Plus size={16} aria-hidden="true" />} {open ? 'Close' : 'Offer a reward'}
          </button>
        )}
      </section>

      {!isApproved && !missing && <p className="vd-hint">Your shop needs to be approved before you can offer a reward.</p>}

      {open && (
        <form className="vd-card vd-form" onSubmit={submit}>
          <div className="vd-field">
            <label className="vd-label" htmlFor="sp-title">
              What is the reward?
            </label>
            <input id="sp-title" className="vd-input" value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} maxLength={60} placeholder="e.g. ₦500 off any meal" />
          </div>
          <div className="vd-field">
            <label className="vd-label" htmlFor="sp-desc">
              How do students use it?
            </label>
            <textarea
              id="sp-desc"
              className="vd-input vd-textarea"
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              maxLength={200}
              placeholder="e.g. Show the code at our counter at Under G. One per person. Valid for 2 weeks."
            />
          </div>
          <div className="vd-grid-2">
            <div className="vd-field">
              <label className="vd-label" htmlFor="sp-cost">
                Points it costs <span className="vd-label-note">Our team may adjust</span>
              </label>
              <input id="sp-cost" className="vd-input" type="number" min={1} inputMode="numeric" value={form.cost} onChange={e => setForm(f => ({ ...f, cost: e.target.value }))} placeholder="e.g. 1000" />
              <p className="vd-hint">Our team checks every price so rewards stay fair for students.</p>
            </div>
            <div className="vd-field">
              <label className="vd-label" htmlFor="sp-stock">
                How many to give <span className="vd-label-note">Optional</span>
              </label>
              <input id="sp-stock" className="vd-input" type="number" min={1} inputMode="numeric" value={form.stock} onChange={e => setForm(f => ({ ...f, stock: e.target.value }))} placeholder="e.g. 20" />
            </div>
          </div>
          <button type="submit" className="vd-btn vd-btn-lime" disabled={busy}>
            {busy ? 'Sending…' : 'Send for checking'}
          </button>
        </form>
      )}

      {rows === null ? (
        <section className="vd-card">
          <p className="vd-hint">Loading…</p>
        </section>
      ) : missing ? (
        <div className="vd-empty-card">
          <span className="vd-empty-icon is-wait" aria-hidden="true">
            <Gift size={30} />
          </span>
          <h2>Coming soon</h2>
          <p>Sponsored rewards switch on together with Connect Points. You will be able to offer one here.</p>
        </div>
      ) : rows.length === 0 ? (
        !open && (
          <div className="vd-empty-card">
            <span className="vd-empty-icon" aria-hidden="true">
              <Gift size={30} />
            </span>
            <h2>No rewards yet</h2>
            <p>Offers you send show here, with how many students used them.</p>
          </div>
        )
      ) : (
        <ul className="vd-spons-list">
          {rows.map(r => {
            const s = STATUS[r.status] || STATUS.PENDING;
            return (
              <li key={r.id} className="vd-card">
                <div className="vd-spons-main">
                  <b>{r.title}</b>
                  {r.description && <span>{r.description}</span>}
                  <small>
                    {cp(r.cost)}
                    {typeof r.stock === 'number' ? ` · ${r.stock} to give` : ''}
                    {r.redeemed_count ? ` · used ${r.redeemed_count} time${r.redeemed_count === 1 ? '' : 's'}` : ''}
                  </small>
                  {r.status === 'DECLINED' && r.admin_note && <small className="vd-spons-note">{r.admin_note}</small>}
                </div>
                <span className={`vd-spons-pill is-${s.tone}`}>{s.label}</span>
                {(r.status === 'LIVE' || r.status === 'PENDING') && (
                  <button type="button" className="vd-btn vd-btn-outline" onClick={() => end(r)}>
                    End
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};

export default VendorRewards;
