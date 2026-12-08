import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, ArrowRight, Check, Phone, Store, Wrench } from 'lucide-react';
import { request } from '../api/client';
import { Category, User } from '../types';
import { getCategoriesForType } from './CategorySelect';
import { clearPendingShop, readPendingShop } from '../utils/pendingShop';
import '../styles/quickshop.css';

/* What a vendor or artisan sees when they open their dashboard and their shop does not exist yet:
   no setup steps. The shop is created straight away from what they typed at sign-up (kept on this
   device) or, failing that, from their account name, and the dashboard opens. They finish the rest
   (category, photo, area, description, CAC) from the dashboard's "Finish your profile" list.
   Only if the server refuses (for example no phone number on the account) does one short screen
   appear, showing what is missing. It sends what the old setup sent: POST /providers. */

interface Props {
  user: User;
  role: 'VENDOR' | 'ARTISAN';
  categories: Category[];
  onCreated: () => void;
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const phoneOk = (v: string) => {
  const d = v.replace(/\D/g, '');
  return /^0[789][01]\d{8}$/.test(d) || /^234[789][01]\d{8}$/.test(d);
};

export const QuickShopSetup: React.FC<Props> = ({ user, role, categories, onCreated, onNavigate, onToast }) => {
  const isArtisan = role === 'ARTISAN';
  const pending = readPendingShop(user.email);
  const [phase, setPhase] = useState<'creating' | 'form'>('creating');
  const startName = (pending?.name || user.name || '').trim();
  const [name, setName] = useState(startName);
  const [categoryId, setCategoryId] = useState(pending?.category_id || '');
  const [customCategory, setCustomCategory] = useState(pending?.custom_category || '');
  const [phone, setPhone] = useState(user.phone || pending?.phone || '');
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const started = useRef(false);

  const cats = getCategoriesForType(categories, isArtisan ? 'ARTISAN' : 'BUSINESS');
  const isOthers = (cats.find(c => c.id === categoryId)?.name || '').trim().toLowerCase() === 'others';
  const needPhone = !phoneOk(user.phone || '');

  const create = async (details: { name: string; category_id?: string; custom_category?: string; phone: string }) => {
    // Ask the server first: if this account already has a shop, open it instead of making a copy
    const mine = await request<any>('/me/providers');
    const list = Array.isArray(mine) ? mine : mine?.providers || mine?.data || [];
    if (list.length > 0) {
      onCreated();
      return;
    }
    const clean = details.phone.replace(/\s/g, '');
    await request('/providers', 'POST', {
      type: isArtisan ? 'PROFESSIONAL' : 'BUSINESS',
      name: details.name.trim(),
      category_id: details.category_id || undefined,
      custom_category: details.custom_category?.trim() || undefined,
      location: 'Ogbomoso',
      phone: clean,
      whatsapp: clean,
    });
    clearPendingShop();
    onToast(`${details.name.trim()} is set up. Finish your profile so customers can find you.`, 'success');
    onCreated();
  };

  // With the sign-up details: create the shop at once and open the dashboard
  useEffect(() => {
    if (phase !== 'creating' || started.current) return;
    started.current = true;
    create({ name: startName || 'My shop', category_id: pending?.category_id, custom_category: pending?.custom_category, phone: user.phone || pending?.phone || '' }).catch(
      (err: any) => {
        setProblem(err?.message || 'We could not set up your shop automatically. Check the details below and try again.');
        setPhase('form');
      }
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem('');
    if (name.trim().length < 2) return setProblem(isArtisan ? 'Type your name or work name.' : 'Type your shop name.');
    if (isOthers && !customCategory.trim()) return setProblem(isArtisan ? 'Type your skill.' : 'Type what you sell.');
    if (needPhone && !phoneOk(phone)) return setProblem('Enter your phone number, for example 0803 123 4567.');
    setBusy(true);
    try {
      await create({ name, category_id: categoryId, custom_category: isOthers ? customCategory : undefined, phone: needPhone ? phone : user.phone || '' });
    } catch (err: any) {
      setProblem(err?.message || 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const RoleIcon = isArtisan ? Wrench : Store;

  if (phase === 'creating') {
    return (
      <section className="qs" aria-live="polite" aria-busy="true">
        <div className="qs-card qs-creating">
          <span className="qs-spinner" aria-hidden="true" />
          <h1>Opening your dashboard…</h1>
          <p>Setting up {startName || (isArtisan ? 'your artisan profile' : 'your shop')}. You can finish your details inside.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="qs" aria-labelledby="qs-title">
      <form className="qs-card" onSubmit={submit} noValidate>
        <div className="qs-head">
          <span className="qs-icon" aria-hidden="true">
            <RoleIcon size={26} />
          </span>
          <span className={`qs-role${isArtisan ? ' is-artisan' : ''}`}>
            <RoleIcon size={13} aria-hidden="true" /> {isArtisan ? 'Artisan account' : 'Vendor account'}
          </span>
        </div>
        <h1 id="qs-title">{isArtisan ? 'One step to your artisan dashboard' : 'One step to your shop dashboard'}</h1>
        <p className="qs-sub">
          Tell us your {isArtisan ? 'work name and main skill' : 'shop name and what you sell'}. You can add your photo, area and description from your
          dashboard.
        </p>

        <label className="qs-label" htmlFor="qs-name">
          {isArtisan ? 'Your name or work name' : 'Shop name'}
        </label>
        <div className="qs-input">
          <RoleIcon size={18} aria-hidden="true" />
          <input
            id="qs-name"
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder={isArtisan ? 'e.g. Bright Spark Electricals' : 'e.g. Gadget Corner'}
            autoComplete="organization"
            maxLength={80}
          />
        </div>

        <p className="qs-label" id="qs-cat-label">
          {isArtisan ? 'Your main skill' : 'What do you mainly sell?'}
        </p>
        <div className="qs-chips" role="radiogroup" aria-labelledby="qs-cat-label">
          {cats.map(c => {
            const on = categoryId === c.id;
            return (
              <button key={c.id} type="button" role="radio" aria-checked={on} className={on ? 'is-on' : ''} onClick={() => setCategoryId(c.id)}>
                {on && <Check size={14} strokeWidth={3} aria-hidden="true" />} {c.name}
              </button>
            );
          })}
        </div>
        {isOthers && (
          <div className="qs-input qs-other">
            <input value={customCategory} onChange={e => setCustomCategory(e.target.value)} placeholder={isArtisan ? 'Type your skill' : 'Type what you sell'} maxLength={60} aria-label="Your category" />
          </div>
        )}

        {needPhone && (
          <>
            <label className="qs-label" htmlFor="qs-phone">
              Phone number
            </label>
            <div className="qs-input">
              <Phone size={18} aria-hidden="true" />
              <input id="qs-phone" type="tel" inputMode="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="0803 123 4567" autoComplete="tel" />
            </div>
          </>
        )}

        {problem && (
          <p className="qs-error" role="alert">
            <AlertCircle size={16} aria-hidden="true" /> {problem}
          </p>
        )}

        <button type="submit" className="qs-primary" disabled={busy}>
          {busy ? (
            <>
              <span className="qs-spinner is-small" aria-hidden="true" /> Opening your dashboard…
            </>
          ) : (
            <>
              Open my dashboard <ArrowRight size={18} aria-hidden="true" />
            </>
          )}
        </button>
        <button type="button" className="qs-secondary" onClick={() => onNavigate('Home')}>
          Back to the marketplace
        </button>
      </form>
    </section>
  );
};
