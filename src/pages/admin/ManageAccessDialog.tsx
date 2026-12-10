import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  CheckCircle2,
  Copy,
  Crown,
  FileSearch,
  Hourglass,
  Mail,
  MessageCircle,
  Phone,
  ShieldCheck,
  ShoppingBag,
  UserCheck,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import { Role, User } from '../../types';
import { request } from '../../api/client';
import { lockScroll } from '../../utils/scrollLock';
import { shortDate } from './adminShared';
import { holdsRole, isAdminRoleName, listedRoles, mainRole, roleLabel, rolesDisagree } from '../../utils/userRoles';

/* Manage access for one person: pick a role from cards that say what each role can do, save,
   and see whether the server really saved it. The change is checked by reading the person
   back, because the server can answer "OK" and still keep the old role. */

interface Props {
  user: User;
  roles: Role[];
  pages: number;
  onClose: () => void;
  /** Reload the lists after a change */
  onChanged: () => void;
  onActivate: () => void;
  onOpenDetails: () => void;
}

const ABOUT: Record<string, { icon: React.ComponentType<any>; text: string }> = {
  CUSTOMER: { icon: ShoppingBag, text: 'Browses, posts requests, chats with sellers and leaves reviews.' },
  VENDOR: { icon: Briefcase, text: 'Sells products: gets a shop page and the business dashboard.' },
  ARTISAN: { icon: Wrench, text: 'Offers a skill or service: gets an artisan page and the artisan dashboard: skills and past work, not products.' },
  ADMIN: { icon: Crown, text: 'Runs this console: approves shops, manages people, reads reports.' },
  ADMINISTRATOR: { icon: Crown, text: 'Runs this console: approves shops, manages people, reads reports.' },
  SUPER_ADMIN: { icon: Crown, text: 'Everything an admin can do, plus roles and permissions.' },
};
const ORDER = ['CUSTOMER', 'VENDOR', 'ARTISAN', 'ADMIN', 'ADMINISTRATOR', 'SUPER_ADMIN'];
// When the role list did not load: the main roles by name
const FALLBACK: Role[] = ['CUSTOMER', 'VENDOR', 'ARTISAN', 'ADMIN'].map(n => ({ id: '', name: n, user_category: '', is_system: true }) as Role);

type Step = { kind: 'choose' } | { kind: 'saving' } | { kind: 'done'; role: Role } | { kind: 'failed'; role: Role; tried: string[]; refused: boolean };

const upper = (s?: string) => String(s || '').trim().toUpperCase();

/** Ask the server to change the role, then read the person back to see if it took. The next
 * way is tried only when the server rejects the request's format (an error), never after an OK. */
async function changeRole(user: User, role: Role): Promise<{ ok: boolean; tried: string[]; refused: boolean }> {
  const id = encodeURIComponent(user.id);
  const attempts: { label: string; method: 'PATCH' | 'POST'; path: string; body: any }[] = [];
  // The API description's own example: { "roles": ["VENDOR"] } (role names)
  attempts.push({ label: 'PATCH /admin/users/{id}/roles with the role name', method: 'PATCH', path: `/admin/users/${id}/roles`, body: { roles: [String(role.name).toUpperCase()] } });
  if (role.id) attempts.push({ label: 'PATCH /admin/users/{id}/roles with the role id', method: 'PATCH', path: `/admin/users/${id}/roles`, body: { roles: [role.id], role_id: role.id } });
  attempts.push({ label: 'POST /admin/roles/assign', method: 'POST', path: '/admin/roles/assign', body: { user_id: user.id, role_id: role.id || undefined, role: role.name } });

  const tried: string[] = [];
  const check = async (reply: any) => {
    const back = reply && typeof reply === 'object' ? reply.user || reply.data || reply : null;
    if (back && String(back.id || '') === String(user.id) && holdsRole(back, role)) return true;
    const all = await request<any>('/admin/users').catch(() => null);
    const list = Array.isArray(all) ? all : Array.isArray(all?.content) ? all.content : [];
    const fresh = list.find((u: any) => String(u.id) === String(user.id));
    return Boolean(fresh && holdsRole(fresh, role));
  };

  for (const a of attempts) {
    try {
      const reply = await request<any>(a.path, a.method, a.body);
      if (await check(reply)) {
        tried.push(`${a.label}: saved`);
        return { ok: true, tried, refused: false };
      }
      // Accepted but not saved: stop here. Trying other formats could clear their roles.
      tried.push(`${a.label}: server answered OK, but the role did not change`);
      return { ok: false, tried, refused: false };
    } catch (err: any) {
      const st = err?.status;
      tried.push(`${a.label}: ${st ? `error ${st}` : 'no answer'}${err?.message ? ` (${err.message})` : ''}`);
      // 403: this admin is not allowed to change roles; trying other routes will not help
      if (st === 403) return { ok: false, tried, refused: true };
    }
  }
  return { ok: false, tried, refused: false };
}

export const ManageAccessDialog: React.FC<Props> = ({ user, roles, pages, onClose, onChanged, onActivate, onOpenDetails }) => {
  const current = mainRole(user);
  const options = useMemo(() => {
    const seen = new Set<string>();
    const list = (roles.length ? roles : FALLBACK).filter(r => {
      const k = upper(r.name);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    const rank = (r: Role) => {
      const i = ORDER.indexOf(upper(r.name));
      return i < 0 ? 99 : i;
    };
    return list.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  }, [roles]);

  const [pick, setPick] = useState<string>(() => upper(current));
  const [step, setStep] = useState<Step>({ kind: 'choose' });
  const [copied, setCopied] = useState('');
  const chosen = options.find(r => upper(r.name) === pick) || null;
  const busy = step.kind === 'saving';

  useEffect(() => lockScroll(), []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const name = user.name || user.email;
  const first = (user.name || '').trim().split(/\s+/)[0] || 'there';
  const permCount = (r: Role | null) => (r && Array.isArray(r.permissions) ? r.permissions.length : null);
  const emptyAdmin = chosen && isAdminRoleName(chosen.name) && permCount(chosen) === 0;
  const unchanged = chosen && upper(chosen.name) === upper(current) && !rolesDisagree(user);

  const save = async () => {
    if (!chosen) return;
    setStep({ kind: 'saving' });
    const res = await changeRole(user, chosen);
    if (res.ok) {
      setStep({ kind: 'done', role: chosen });
      onChanged();
    } else {
      setStep({ kind: 'failed', role: chosen, tried: res.tried, refused: res.refused });
    }
  };

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(''), 2500);
    } catch {
      setCopied('');
    }
  };

  const messageFor = (r: Role) =>
    `Hello ${first}, your ECLAT CONNECT account is now set up as ${roleLabel(r.name)}. Please sign out of ECLAT CONNECT and sign in again so the change takes effect.`;

  const devNote = (r: Role, tried: string[]) =>
    [
      `Role change did not save (ECLAT CONNECT admin, ${new Date().toLocaleString()})`,
      `Person: ${name} <${user.email}> id ${user.id}`,
      `Was: ${roleLabel(current)} (role field: ${user.role || 'none'}; role list: ${listedRoles(user).join(', ') || 'none'})`,
      `Wanted: ${r.name}${r.id ? ` (role id ${r.id})` : ''}`,
      'Tried:',
      ...tried.map(t => `- ${t}`),
    ].join('\n');

  return (
    <div className="adm-overlay" role="presentation" onMouseDown={e => e.target === e.currentTarget && !busy && onClose()}>
      <div className="adm-dialog adm-ma" role="dialog" aria-modal="true" aria-labelledby="adm-ma-title">
        <div className="adm-dialog-head">
          <h2 id="adm-ma-title">Manage access</h2>
          <button type="button" className="adm-dialog-close" onClick={onClose} aria-label="Close" disabled={busy}>
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <div className="adm-ma-who">
          <span className="adm-person-avatar" aria-hidden="true">
            {(name || '?').trim().charAt(0).toUpperCase()}
          </span>
          <div>
            <strong>{name}</strong>
            <span>
              {user.email}
              {user.created_at ? ` · joined ${shortDate(user.created_at)}` : ''}
              {pages ? ` · ${pages} ${pages === 1 ? 'page' : 'pages'}` : ''}
            </span>
            <span className="adm-ma-now">
              Now: <span className={`adm-role is-${current.toLowerCase()}`}>{roleLabel(current)}</span>
              {user.activated === false ? (
                <span className="adm-pill is-pending">
                  <Hourglass size={12} aria-hidden="true" /> Not activated
                </span>
              ) : (
                <span className="adm-pill is-approved">
                  <CheckCircle2 size={12} aria-hidden="true" /> Active
                </span>
              )}
            </span>
          </div>
        </div>

        <div className="adm-ma-quick">
          {user.phone && (
            <>
              <a className="vd-btn vd-btn-outline" href={`tel:${user.phone}`}>
                <Phone size={14} aria-hidden="true" /> Call
              </a>
              <a className="vd-btn vd-btn-outline" href={`https://wa.me/${user.phone.replace(/\D/g, '').replace(/^0/, '234')}`} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={14} aria-hidden="true" /> WhatsApp
              </a>
            </>
          )}
          <a className="vd-btn vd-btn-outline" href={`mailto:${user.email}`}>
            <Mail size={14} aria-hidden="true" /> Email
          </a>
          <button type="button" className="vd-btn vd-btn-outline" onClick={onOpenDetails}>
            <FileSearch size={14} aria-hidden="true" /> Full details
          </button>
          {user.activated === false && (
            <button type="button" className="vd-btn vd-btn-outline" onClick={onActivate}>
              <UserCheck size={14} aria-hidden="true" /> Activate
            </button>
          )}
        </div>

        {rolesDisagree(user) && step.kind === 'choose' && (
          <p className="adm-ma-alert is-warn">
            <AlertTriangle size={16} aria-hidden="true" />
            <span>
              The server has two roles saved for {first}: <strong>{roleLabel(user.role)}</strong> in the old role field and{' '}
              <strong>{listedRoles(user).map(roleLabel).join(', ')}</strong> in the role list. Saving a role below sets one.
            </span>
          </p>
        )}

        {(step.kind === 'choose' || step.kind === 'saving') && (
          <>
            <fieldset className="adm-ma-roles" disabled={busy}>
              <legend>Role</legend>
              {options.map(r => {
                const k = upper(r.name);
                const about = ABOUT[k];
                const Icon = about?.icon || ShieldCheck;
                const n = permCount(r);
                return (
                  <label key={r.id || k} className={`adm-ma-role${pick === k ? ' is-on' : ''}${isAdminRoleName(k) ? ' is-admin' : ''}`}>
                    <input type="radio" name="adm-ma-role" value={k} checked={pick === k} onChange={() => setPick(k)} />
                    <span className="adm-ma-role-icon" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <span className="adm-ma-role-text">
                      <strong>
                        {roleLabel(k)}
                        {upper(current) === k && <em>current</em>}
                      </strong>
                      <span>{about?.text || r.description || r.user_category || 'A custom role.'}</span>
                      {isAdminRoleName(k) && n !== null && <span className="adm-ma-perm">{n} {n === 1 ? 'permission' : 'permissions'}</span>}
                    </span>
                  </label>
                );
              })}
            </fieldset>

            {chosen && isAdminRoleName(chosen.name) && !unchanged && (
              <p className="adm-ma-alert is-warn">
                <AlertTriangle size={16} aria-hidden="true" />
                <span>
                  {name} will be able to approve shops, manage people and read reported chats. After saving, they must <strong>sign out and sign in again</strong>, or the
                  server keeps refusing them with error 403.
                </span>
              </p>
            )}
            {emptyAdmin && (
              <p className="adm-ma-alert is-bad">
                <XCircle size={16} aria-hidden="true" />
                <span>
                  This role has no permissions ticked, so the server would refuse every admin request (403). Add its permissions in Roles and permissions first.
                </span>
              </p>
            )}

            <div className="adm-dialog-actions">
              <button type="button" className="vd-btn vd-btn-outline" onClick={onClose} disabled={busy}>
                Cancel
              </button>
              <button
                type="button"
                className={`vd-btn ${chosen && isAdminRoleName(chosen.name) ? 'vd-btn-danger' : 'vd-btn-royal'}`}
                onClick={save}
                disabled={busy || !chosen || Boolean(unchanged)}
              >
                {busy ? 'Saving and checking…' : unchanged ? `Already ${roleLabel(current)}` : `Make ${first} ${roleLabel(chosen?.name)}`}
              </button>
            </div>
          </>
        )}

        {step.kind === 'done' && (
          <>
            <p className="adm-ma-alert is-good" role="status">
              <CheckCircle2 size={16} aria-hidden="true" />
              <span>
                Saved and checked: {name} is now <strong>{roleLabel(step.role.name)}</strong>.
              </span>
            </p>
            <div className="adm-ma-next">
              <strong>Tell {first} to sign out and sign in again.</strong>
              <p>Their phone keeps the old role until they do. Send them this message:</p>
              <blockquote>{messageFor(step.role)}</blockquote>
              <div className="adm-ma-quick">
                <button type="button" className="vd-btn vd-btn-outline" onClick={() => copy(messageFor(step.role), 'msg')}>
                  <Copy size={14} aria-hidden="true" /> {copied === 'msg' ? 'Copied' : 'Copy message'}
                </button>
                {user.phone && (
                  <a
                    className="vd-btn vd-btn-outline"
                    href={`https://wa.me/${user.phone.replace(/\D/g, '').replace(/^0/, '234')}?text=${encodeURIComponent(messageFor(step.role))}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle size={14} aria-hidden="true" /> Send on WhatsApp
                  </a>
                )}
              </div>
            </div>
            <div className="adm-dialog-actions">
              <button type="button" className="vd-btn vd-btn-royal" onClick={onClose}>
                Done
              </button>
            </div>
          </>
        )}

        {step.kind === 'failed' && (
          <>
            <p className="adm-ma-alert is-bad" role="alert">
              <XCircle size={16} aria-hidden="true" />
              <span>
                {step.refused ? (
                  <>
                    The server refused (error 403): <strong>your own account</strong> is not allowed to change roles. Sign out and sign in again; if it still happens, your
                    role needs the permission to manage users.
                  </>
                ) : (
                  <>
                    The role did not change. {first} is still <strong>{roleLabel(current)}</strong>. This needs the senior developer: copy the details below and send them.
                  </>
                )}
              </span>
            </p>
            <ul className="adm-ma-tried">
              {step.tried.map(t => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <div className="adm-dialog-actions">
              <button type="button" className="vd-btn vd-btn-outline" onClick={() => copy(devNote(step.role, step.tried), 'dev')}>
                <Copy size={14} aria-hidden="true" /> {copied === 'dev' ? 'Copied' : 'Copy details for the developer'}
              </button>
              <button type="button" className="vd-btn vd-btn-royal" onClick={() => setStep({ kind: 'choose' })}>
                Try again
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
