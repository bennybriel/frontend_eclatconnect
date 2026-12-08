import React, { useEffect, useState } from 'react';
import { BellRing, KeyRound } from 'lucide-react';
import { request } from '../../api/client';

/* Account settings that the API supports:
   - Change password: POST /me/change-password { current_password, new_password }
     (falls back to POST /auth/change-password on servers that only have that one).
   - Promotional alerts: GET and PATCH /push/preferences. Turning them off keeps chat and
     order alerts. Hidden when the server does not answer. */

interface Props {
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const PROMO_KEYS = ['promotions_enabled', 'promotional_enabled', 'promotions', 'marketing_enabled', 'promotional'];

function readPromo(res: any): { key: string; on: boolean } | null {
  if (!res || typeof res !== 'object') return null;
  for (const k of PROMO_KEYS) if (typeof res[k] === 'boolean') return { key: k, on: res[k] };
  const k = Object.keys(res).find(x => /promo|market/i.test(x) && typeof res[x] === 'boolean');
  return k ? { key: k, on: res[k] } : null;
}

export const AccountSettings: React.FC<Props> = ({ onToast }) => {
  const [promo, setPromo] = useState<{ key: string; on: boolean } | null>(null);
  const [promoBusy, setPromoBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    request<any>('/push/preferences')
      .then(res => setPromo(readPromo(res)))
      .catch(() => setPromo(null));
  }, []);

  const togglePromo = async () => {
    if (!promo) return;
    const on = !promo.on;
    setPromoBusy(true);
    try {
      const res = await request<any>('/push/preferences', 'PATCH', { [promo.key]: on });
      setPromo(readPromo(res) || { key: promo.key, on });
      onToast(on ? 'Offers and promotions are on.' : 'No more offers and promotions. Chat and order alerts stay on.', 'success');
    } catch (err: any) {
      onToast(err.message || 'Could not save that. Try again.', 'error');
    } finally {
      setPromoBusy(false);
    }
  };

  const problem =
    next && next.length < 8 ? 'Use at least 8 characters.' : again && next !== again ? 'The two new passwords do not match.' : next && next === current ? 'Pick a password you have not used here.' : '';

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!current || !next || problem) return;
    setBusy(true);
    const body = { current_password: current, new_password: next };
    try {
      try {
        await request('/me/change-password', 'POST', body);
      } catch (err: any) {
        if (err?.status === 404 || err?.status === 405) await request('/auth/change-password', 'POST', body);
        else throw err;
      }
      setCurrent('');
      setNext('');
      setAgain('');
      setOpen(false);
      onToast('Your password is changed.', 'success');
    } catch (err: any) {
      onToast(err?.status === 400 || err?.status === 401 ? 'Your current password is not right.' : err.message || 'Could not change your password.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      {promo && (
        <div className="ac-card ac-setting">
          <BellRing size={19} aria-hidden="true" />
          <span className="ac-setting-text">
            <strong>Offers and promotions</strong>
            <span>Deals and news from ECLAT CONNECT. Chat and order alerts always stay on.</span>
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={promo.on}
            aria-label="Offers and promotions"
            className={`ac-switch${promo.on ? ' is-on' : ''}`}
            onClick={togglePromo}
            disabled={promoBusy}
          >
            <i aria-hidden="true" />
          </button>
        </div>
      )}

      <div className="ac-card ac-setting is-col">
        <button type="button" className="ac-setting-head" aria-expanded={open} onClick={() => setOpen(o => !o)}>
          <KeyRound size={19} aria-hidden="true" />
          <span className="ac-setting-text">
            <strong>Change password</strong>
            <span>You stay signed in on this device.</span>
          </span>
        </button>
        {open && (
          <form className="ac-pw" onSubmit={changePassword}>
            <label>
              Current password
              <input type="password" autoComplete="current-password" value={current} onChange={e => setCurrent(e.target.value)} required />
            </label>
            <label>
              New password
              <input type="password" autoComplete="new-password" value={next} onChange={e => setNext(e.target.value)} minLength={8} required />
            </label>
            <label>
              New password again
              <input type="password" autoComplete="new-password" value={again} onChange={e => setAgain(e.target.value)} required />
            </label>
            {problem && <p className="ac-pw-error" role="alert">{problem}</p>}
            <button type="submit" className="ac-btn ac-btn-royal" disabled={busy || !current || !next || !again || Boolean(problem)}>
              {busy ? 'Saving…' : 'Change password'}
            </button>
          </form>
        )}
      </div>
    </>
  );
};

export default AccountSettings;
