import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  Ban,
  Briefcase,
  CheckCircle2,
  Crown,
  Hourglass,
  EyeOff,
  KeyRound,
  Mail,
  MoreHorizontal,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
  UserRound,
  Users,
  Wrench,
} from 'lucide-react';
import { Provider, User, Role } from '../../types';
import { AdminPersonDetails, shopsOf } from './AdminPersonDetails';
import { ManageAccessDialog } from './ManageAccessDialog';
import { AccountAction, AccountActionDialog, isDeleted, isSuspended } from './AccountActionDialog';
import { useAuth } from '../../context/AuthContext';
import { request } from '../../api/client';
import { AdmSearch, ConfirmDialog, shortDate } from './adminShared';
import { isAdminRoleName, mainRole, roleLabel, rolesDisagree, listedRoles } from '../../utils/userRoles';

/* Users and access: everyone with an account. Tiles count each kind of account and filter the
   list; each person opens "Manage access" (role, activation, contact) or their full record. */

interface AdminUserRolesTabProps {
  users: User[];
  /** The server failed to send the list: say so instead of "No one here" */
  failed?: boolean;
  roles: Role[];
  query?: string;
  onQuery?: (q: string) => void;
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  /** Shop and artisan pages, so clicking a person shows what they own */
  providers?: Provider[];
  /** Opens a shop's full details in Shop approvals */
  onOpenShop?: (providerId: string) => void;
}

type Group = 'ALL' | 'CUSTOMER' | 'VENDOR' | 'ARTISAN' | 'ADMIN' | 'INACTIVE' | 'SUSPENDED';
type Sort = 'NEWEST' | 'OLDEST' | 'NAME';

const groupOf = (u: User): Exclude<Group, 'ALL' | 'INACTIVE' | 'SUSPENDED'> => {
  const r = mainRole(u);
  if (isAdminRoleName(r)) return 'ADMIN';
  if (r === 'VENDOR') return 'VENDOR';
  if (r === 'ARTISAN') return 'ARTISAN';
  return 'CUSTOMER';
};

const TILES: { key: Group; label: string; icon: React.ComponentType<any> }[] = [
  { key: 'ALL', label: 'Everyone', icon: Users },
  { key: 'CUSTOMER', label: 'Customers', icon: ShoppingBag },
  { key: 'VENDOR', label: 'Businesses', icon: Briefcase },
  { key: 'ARTISAN', label: 'Artisans', icon: Wrench },
  { key: 'ADMIN', label: 'Admins', icon: Crown },
  { key: 'INACTIVE', label: 'Not activated', icon: Hourglass },
  { key: 'SUSPENDED', label: 'Suspended', icon: Ban },
];

/** 2349132435369 -> 0913 243 5369 (Nigerian numbers read the way people say them) */
const nicePhone = (raw: string) => {
  const d = raw.replace(/\D/g, '');
  const local = d.startsWith('234') && d.length === 13 ? `0${d.slice(3)}` : d.length === 11 && d.startsWith('0') ? d : '';
  return local ? `${local.slice(0, 4)} ${local.slice(4, 7)} ${local.slice(7)}` : raw;
};

const time = (u: User) => (u.created_at ? new Date(u.created_at).getTime() || 0 : 0);

export const AdminUserRolesTab: React.FC<AdminUserRolesTabProps> = ({ users: allUsers, failed = false, roles, query, onQuery, onRefresh, onToast, providers = [], onOpenShop }) => {
  // Deleted accounts (soft delete on the server) are left out of the list
  const users = useMemo(() => allUsers.filter(u => !isDeleted(u)), [allUsers]);
  const [personId, setPersonId] = useState<string | null>(null);
  const [manageId, setManageId] = useState<string | null>(null);
  const person = personId ? users.find(u => u.id === personId) || null : null;
  const managed = manageId ? users.find(u => u.id === manageId) || null : null;
  const [localSearch, setLocalSearch] = useState('');
  const searchTerm = query ?? localSearch;
  const setSearch = onQuery ?? setLocalSearch;
  const [group, setGroup] = useState<Group>('ALL');
  const [sort, setSort] = useState<Sort>('NEWEST');
  const [limit, setLimit] = useState(50);
  // Activating by hand: only after the admin has phoned the person and confirmed they signed up
  const [toActivate, setToActivate] = useState<User | null>(null);
  // Suspend, reinstate or delete; admins (and yourself) are protected
  const [acting, setActing] = useState<{ user: User; action: AccountAction } | null>(null);
  const { user: me } = useAuth();
  // The row's "more" menu: one open at a time, closed by a tap elsewhere or Escape
  const [menuId, setMenuId] = useState<string | null>(null);
  useEffect(() => {
    if (!menuId) return;
    const close = () => setMenuId(null);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [menuId]);
  const protectedReason = (u: User) =>
    u.id === me?.id ? 'This is your own account' : isAdminRoleName(mainRole(u)) ? 'Admins cannot be suspended or deleted here. Change their role first.' : '';

  const handleActivate = async (u: User) => {
    try {
      const r: any = await request(`/admin/users/${encodeURIComponent(u.id)}/activate`, 'POST');
      onToast(r?.message || `${u.name || u.email}'s account is now active. They can sign in.`, 'success');
      setToActivate(null);
      onRefresh();
    } catch (err: any) {
      onToast(err?.message || 'Could not activate this account.', 'error');
    }
  };

  const counts = useMemo(() => {
    const c: Record<Group, number> = { ALL: users.length, CUSTOMER: 0, VENDOR: 0, ARTISAN: 0, ADMIN: 0, INACTIVE: 0, SUSPENDED: 0 };
    users.forEach(u => {
      c[groupOf(u)] += 1;
      if (u.activated === false) c.INACTIVE += 1;
      if (isSuspended(u)) c.SUSPENDED += 1;
    });
    return c;
  }, [users]);

  const mismatched = useMemo(() => users.filter(u => rolesDisagree(u)).length, [users]);

  const shown = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = users.filter(u => {
      if (group === 'INACTIVE' && u.activated !== false) return false;
      if (group === 'SUSPENDED' && !isSuspended(u)) return false;
      if (group !== 'ALL' && group !== 'INACTIVE' && group !== 'SUSPENDED' && groupOf(u) !== group) return false;
      if (!q) return true;
      return (
        (u.name || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.phone || '').replace(/\s/g, '').includes(q.replace(/\s/g, '')) ||
        roleLabel(mainRole(u)).toLowerCase().includes(q)
      );
    });
    return list.sort((a, b) =>
      sort === 'NAME' ? (a.name || a.email || '').localeCompare(b.name || b.email || '') : sort === 'OLDEST' ? time(a) - time(b) : time(b) - time(a)
    );
  }, [users, group, sort, searchTerm]);

  return (
    <div className="adm-stack">
      <div className="adm-ur-tiles" role="tablist" aria-label="Kind of account">
        {TILES.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={group === key}
            className={`adm-ur-tile is-${key.toLowerCase()}${group === key ? ' is-on' : ''}`}
            onClick={() => {
              setGroup(key);
              setLimit(50);
            }}
          >
            <span className="adm-ur-tile-icon" aria-hidden="true">
              <Icon size={17} />
            </span>
            <strong>{counts[key]}</strong>
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="adm-toolbar">
        <AdmSearch value={searchTerm} onChange={setSearch} placeholder="Search name, email, phone or role" icon={<Search size={16} aria-hidden="true" />} />
        <div className="adm-toolbar-right">
          <label className="adm-ur-sort">
            <ArrowDownUp size={15} aria-hidden="true" />
            <span className="vd-sr">Sort</span>
            <select value={sort} onChange={e => setSort(e.target.value as Sort)}>
              <option value="NEWEST">Newest first</option>
              <option value="OLDEST">Oldest first</option>
              <option value="NAME">Name A to Z</option>
            </select>
          </label>
          <button type="button" className="vd-btn vd-btn-outline" onClick={onRefresh}>
            <RefreshCw size={15} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      {mismatched > 0 && (
        <p className="adm-note adm-ur-warn">
          <AlertTriangle size={15} aria-hidden="true" /> {mismatched} {mismatched === 1 ? 'account shows' : 'accounts show'} two different roles on the server.
          They are marked below; tap Manage to set one role.
        </p>
      )}

      {failed && users.length === 0 ? (
        <section className="vd-card adm-soon" role="alert">
          <span className="vd-empty-icon" aria-hidden="true">
            <AlertTriangle size={28} />
          </span>
          <h2>The users list did not load</h2>
          <p>The server had an error sending it. Nobody's account is affected. Try again; if it keeps failing, the backend developer needs to check <code>GET /admin/users</code>.</p>
          <div className="vd-form-foot" style={{ justifyContent: 'center', borderTop: 0 }}>
            <button type="button" className="vd-btn vd-btn-royal" onClick={() => onRefresh()}>Try again</button>
          </div>
        </section>
      ) : shown.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <Users size={28} />
          </span>
          <h2>No one here</h2>
          <p>{searchTerm ? `Nobody matches “${searchTerm}”.` : 'No accounts of this kind yet.'}</p>
        </section>
      ) : (
        <div className="vd-card adm-ul">
          <div className="adm-ul-head" aria-hidden="true">
            <span>Person</span>
            <span>Role</span>
            <span>Account</span>
            <span>Joined</span>
            <span />
          </div>
          <ul className="adm-ul-list">
            {shown.slice(0, limit).map(u => {
              const r = mainRole(u);
              const pages = shopsOf(u, providers).length;
              const split = rolesDisagree(u);
              const suspended = isSuspended(u);
              const why = protectedReason(u);
              const isMe = u.id === me?.id;
              const tone = suspended ? 'suspended' : groupOf(u).toLowerCase();
              return (
                <li key={u.id} className={`adm-ul-row${suspended ? ' is-suspended' : ''}`}>
                  <div className="adm-ul-person">
                    <span className={`adm-ul-avatar is-${tone}`} aria-hidden="true">
                      {(u.name || u.email || '?').trim().charAt(0).toUpperCase()}
                    </span>
                    <div className="adm-ul-who">
                      <button type="button" className="adm-ul-name" onClick={() => setPersonId(u.id)} aria-label={`Open ${u.name || u.email}'s full details`}>
                        {u.name || u.email}
                        {isMe && <span className="adm-ul-me">You</span>}
                      </button>
                      <div className="adm-ul-contacts">
                        <a href={`mailto:${u.email}`}>
                          <Mail size={12} aria-hidden="true" /> {u.email}
                        </a>
                        {u.phone && (
                          <a href={`tel:${u.phone}`}>
                            <Phone size={12} aria-hidden="true" /> {nicePhone(u.phone)}
                          </a>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="adm-ul-role">
                    <span className={`adm-role is-${r.toLowerCase()}`}>{roleLabel(r)}</span>
                    {split && (
                      <span className="adm-ur-split" title={`Old role field: ${roleLabel(u.role)}. Role list: ${listedRoles(u).map(roleLabel).join(', ')}.`}>
                        <AlertTriangle size={12} aria-hidden="true" /> Two roles saved
                      </span>
                    )}
                  </div>

                  <div className="adm-ul-status">
                    {suspended ? (
                      <span className="adm-ul-state is-suspended">
                        <Ban size={13} aria-hidden="true" /> Suspended
                      </span>
                    ) : u.activated === false ? (
                      <span className="adm-ul-state is-pending">
                        <Hourglass size={13} aria-hidden="true" /> Not activated
                      </span>
                    ) : (
                      <span className="adm-ul-state is-active">
                        <span className="adm-ul-dot" aria-hidden="true" /> Active
                      </span>
                    )}
                    {(u as any).public_hidden && (
                      <span className="adm-ul-state is-pending" title="Their shop, listings, pre-owned items and reviewer name are not shown to the public">
                        <EyeOff size={13} aria-hidden="true" /> Hidden
                      </span>
                    )}
                  </div>

                  <div className="adm-ul-joined">
                    <span>{u.created_at ? shortDate(u.created_at) : '-'}</span>
                    {pages > 0 && (
                      <small>
                        {pages} {pages === 1 ? 'page' : 'pages'}
                      </small>
                    )}
                  </div>

                  <div className="adm-ul-actions">
                    {u.activated === false && !suspended && (
                      <button type="button" className="adm-ul-btn is-lime" onClick={() => setToActivate(u)}>
                        <UserCheck size={14} aria-hidden="true" /> Activate
                      </button>
                    )}
                    <button type="button" className="adm-ul-btn is-royal" onClick={() => setManageId(u.id)}>
                      <KeyRound size={14} aria-hidden="true" /> Manage
                    </button>
                    <div className="adm-ul-more">
                      <button
                        type="button"
                        className="adm-ul-btn is-icon"
                        aria-haspopup="menu"
                        aria-expanded={menuId === u.id}
                        aria-label={`More for ${u.name || u.email}`}
                        onClick={e => {
                          e.stopPropagation();
                          setMenuId(id => (id === u.id ? null : u.id));
                        }}
                      >
                        <MoreHorizontal size={18} aria-hidden="true" />
                      </button>
                      {menuId === u.id && (
                        <div className="adm-ul-menu" role="menu" onClick={e => e.stopPropagation()}>
                          <button type="button" role="menuitem" onClick={() => { setMenuId(null); setPersonId(u.id); }}>
                            <UserRound size={15} aria-hidden="true" /> Full details
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            disabled={Boolean(why)}
                            title={why || undefined}
                            onClick={() => { setMenuId(null); setActing({ user: u, action: suspended ? 'unsuspend' : 'suspend' }); }}
                          >
                            {suspended ? <RotateCcw size={15} aria-hidden="true" /> : <Ban size={15} aria-hidden="true" />} {suspended ? 'Reinstate account' : 'Suspend account'}
                          </button>
                          <button
                            type="button"
                            role="menuitem"
                            className="is-danger"
                            disabled={Boolean(why)}
                            title={why || undefined}
                            onClick={() => { setMenuId(null); setActing({ user: u, action: 'delete' }); }}
                          >
                            <Trash2 size={15} aria-hidden="true" /> Delete account
                          </button>
                          {why && <p className="adm-ul-menu-note">{why}</p>}
                        </div>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
          {shown.length > limit && (
            <div className="adm-ul-more-rows">
              <button type="button" className="vd-btn vd-btn-outline vd-btn-block" onClick={() => setLimit(l => l + 50)}>
                Show more ({shown.length - limit} left)
              </button>
            </div>
          )}
        </div>
      )}

      {toActivate && (
        <ConfirmDialog
          title={`Activate ${toActivate.name || toActivate.email}'s account?`}
          text={`Only do this after you have called ${toActivate.phone || 'them'} and they confirmed that they signed up with ${toActivate.email}. Activating lets them sign in without the confirmation email, and it is saved in the audit log.`}
          confirmLabel="I called them, activate"
          tone="royal"
          onConfirm={() => handleActivate(toActivate)}
          onCancel={() => setToActivate(null)}
        />
      )}

      {acting && (
        <AccountActionDialog
          user={acting.user}
          action={acting.action}
          onClose={() => setActing(null)}
          onDone={msg => {
            setActing(null);
            onToast(msg, 'success');
            onRefresh();
          }}
        />
      )}

      {managed && (
        <ManageAccessDialog
          user={managed}
          roles={roles}
          pages={shopsOf(managed, providers).length}
          onClose={() => setManageId(null)}
          onChanged={onRefresh}
          onActivate={() => {
            setManageId(null);
            setToActivate(managed);
          }}
          onOpenDetails={() => {
            setManageId(null);
            setPersonId(managed.id);
          }}
        />
      )}

      {person && (
        <AdminPersonDetails
          user={person}
          roleLabel={roleLabel(mainRole(person))}
          providers={providers}
          onToast={onToast}
          onRefresh={onRefresh}
          onClose={() => setPersonId(null)}
          onOpenShop={
            onOpenShop
              ? id => {
                  setPersonId(null);
                  onOpenShop(id);
                }
              : undefined
          }
        />
      )}
    </div>
  );
};
