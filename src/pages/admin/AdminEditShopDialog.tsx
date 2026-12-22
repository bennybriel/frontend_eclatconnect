import React, { useEffect, useMemo, useState } from 'react';
import { Check, Sparkles, Store, Wrench, X } from 'lucide-react';
import { request } from '../../api/client';
import { Category, Provider } from '../../types';
import { isArtisanType, placeholderName, rememberCategories, suggestCategory } from './shopCategory';
import { roleNamesOf } from '../../utils/userRoles';

/* Tidy a shop for its owner: put it in the right category, switch it between business vendor and
   artisan, or replace a placeholder name. For owners who picked the wrong option at sign-up.
   Only the fields that change are sent. Switching the type also switches the owner's role, so
   their dashboard and public page show the business (or artisan) tools straight away. */

interface Props {
  provider: Provider;
  /** The owner's account is an admin: their role is left alone */
  ownerIsAdmin?: boolean;
  onDone: () => void;
  onClose: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

type Kind = 'BUSINESS' | 'PROFESSIONAL';

export const AdminEditShopDialog: React.FC<Props> = ({ provider: p, ownerIsAdmin, onDone, onClose, onToast }) => {
  const startKind: Kind = isArtisanType(p.type) ? 'PROFESSIONAL' : 'BUSINESS';
  const suggestion = suggestCategory(p);
  const [cats, setCats] = useState<Category[] | null>(null);
  const [categoryId, setCategoryId] = useState<string>(String(p.category_id || ''));
  const [kind, setKind] = useState<Kind>(startKind);
  const [name, setName] = useState(placeholderName(p.name) ? '' : p.name || '');
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState(false);

  useEffect(() => {
    request<Category[]>('/public/categories')
      .then(d => {
        const list = Array.isArray(d) ? d : [];
        rememberCategories(list.map(c => c.name));
        setCats(list);
      })
      .catch(() => setCats([]));
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const suggested = useMemo(() => (suggestion && cats ? cats.find(c => c.name === suggestion) || null : null), [suggestion, cats]);
  const chosen = cats?.find(c => String(c.id) === categoryId) || null;
  const nameNow = String(p.name || '').trim();

  const changes: Record<string, unknown> = {};
  if (categoryId && categoryId !== String(p.category_id || '')) changes.category_id = categoryId;
  if (kind !== startKind) changes.type = kind;
  if (name.trim() && name.trim() !== nameNow) changes.name = name.trim();
  const nothing = Object.keys(changes).length === 0;
  const nameBad = placeholderName(p.name) && !name.trim();

  const save = async () => {
    if (nothing) return;
    setBusy(true);
    try {
      await request(`/providers/${p.id}`, 'PATCH', changes);
      // The dashboard and menus follow the account's role, so switch it with the shop type
      let roleNote = '';
      if (changes.type && !ownerIsAdmin && (p as any).owner_id) {
        try {
          // Swap only VENDOR and ARTISAN; any other role they hold (ambassador, for example) stays
          const owner: any = await request(`/admin/users/${(p as any).owner_id}`).catch(() => null);
          const now = owner ? roleNamesOf(owner) : [];
          const want = kind === 'PROFESSIONAL' ? 'ARTISAN' : 'VENDOR';
          const roles = [want, ...now.filter(r => r !== 'VENDOR' && r !== 'ARTISAN' && r !== 'CUSTOMER' && r !== want)];
          await request(`/admin/users/${(p as any).owner_id}/roles`, 'PATCH', { roles });
        } catch {
          roleNote = ' Their account role did not change: change it under Who can do what.';
        }
      }
      const what = [
        changes.category_id ? `category: ${chosen?.name}` : '',
        changes.type ? (kind === 'PROFESSIONAL' ? 'now an artisan' : 'now a business vendor') : '',
        changes.name ? `name: ${changes.name}` : '',
      ]
        .filter(Boolean)
        .join(', ');
      onToast(`${changes.name || nameNow} updated (${what}).${roleNote}`, roleNote ? 'info' : 'success');
      onDone();
      onClose();
    } catch (err: any) {
      if (err?.status === 401 || err?.status === 403 || err?.status === 404) setRefused(true);
      else onToast(err?.message || 'The changes could not be saved. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="adm-overlay" role="presentation" onMouseDown={e => e.target === e.currentTarget && !busy && onClose()}>
      <div className="adm-dialog adm-edit-shop" role="dialog" aria-modal="true" aria-labelledby="adm-edit-title">
        <div className="adm-dialog-head">
          <h2 id="adm-edit-title">Tidy {nameNow || 'this shop'}</h2>
          <button type="button" className="adm-dialog-close" onClick={onClose} aria-label="Close" disabled={busy}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        <p>For owners who picked the wrong option when they signed up. Customers see the change straight away.</p>
        {p.description && <blockquote className="adm-edit-says">{String(p.description).slice(0, 260)}</blockquote>}

        <label className="vd-label" htmlFor="adm-edit-cat">
          Category
        </label>
        <select id="adm-edit-cat" className="vd-input" value={categoryId} onChange={e => setCategoryId(e.target.value)} disabled={!cats}>
          {!categoryId && <option value="">Choose a category</option>}
          {/* The shop's category may be one no longer offered: still show it, so the box tells the truth */}
          {categoryId && cats && !cats.some(c => String(c.id) === categoryId) && (
            <option value={categoryId}>{p.category_name || 'Their category'} (now)</option>
          )}
          {(cats || []).map(c => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
              {String(c.id) === String(p.category_id || '') ? ' (now)' : ''}
            </option>
          ))}
        </select>
        {suggested && String(suggested.id) !== categoryId && (
          <button type="button" className="adm-edit-suggest" onClick={() => setCategoryId(String(suggested.id))}>
            <Sparkles size={14} aria-hidden="true" />
            <span className="adm-edit-suggest-text">
              Better fit from what they sell: <b>{suggested.name}</b>
            </span>
            <span className="adm-edit-suggest-use">Use it</span>
          </button>
        )}

        <span className="vd-label" style={{ marginTop: 14 }}>
          They are
        </span>
        <div className="adm-edit-kind" role="radiogroup" aria-label="Business vendor or artisan">
          {(
            [
              ['BUSINESS', 'A business vendor', 'Sells products', <Store key="s" size={18} aria-hidden="true" />],
              ['PROFESSIONAL', 'An artisan', 'Offers a skill or service', <Wrench key="w" size={18} aria-hidden="true" />],
            ] as [Kind, string, string, React.ReactNode][]
          ).map(([k, title, sub, icon]) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>
              {icon}
              <span>
                <b>{title}</b>
                <small>{sub}</small>
              </span>
            </button>
          ))}
        </div>
        {kind !== startKind && (
          <p className="adm-edit-note">
            {kind === 'BUSINESS'
              ? 'Their page will show products and a shop, and their dashboard the business tools.'
              : 'Their page will show skills and past work, and their dashboard the artisan tools.'}
            {ownerIsAdmin ? ' Their account is an admin, so its role stays as it is.' : ' Their account role changes to match.'}
          </p>
        )}

        <label className="vd-label" htmlFor="adm-edit-name" style={{ marginTop: 14 }}>
          Shop name {placeholderName(p.name) && <span className="vd-label-note">"{nameNow}" is not a real name: ask them for it</span>}
        </label>
        <input id="adm-edit-name" className="vd-input" value={name} maxLength={80} placeholder={placeholderName(p.name) ? 'Their real shop or brand name' : ''} onChange={e => setName(e.target.value)} />

        {refused && (
          <p className="adm-photo-refused" role="alert">
            The server does not let admins change another person's shop yet. This is with the developer.
          </p>
        )}

        <div className="adm-dialog-actions">
          <button type="button" className="vd-btn vd-btn-outline" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="vd-btn vd-btn-lime" onClick={save} disabled={busy || nothing || refused} title={nameBad ? 'You can save the category and type now, and the name later' : undefined}>
            <Check size={16} aria-hidden="true" /> {busy ? 'Saving…' : 'Save changes'}
          </button>
        </div>
      </div>
    </div>
  );
};
