import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownUp,
  Ban,
  Briefcase,
  CheckCircle2,
  Crown,
  Hourglass,
  KeyRound,
  Mail,
  Phone,
  RefreshCw,
  RotateCcw,
  Search,
  ShoppingBag,
  Trash2,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import { Provider, User, Role } from '../../types';
import { AdminPersonDetails, shopsOf } from './AdminPersonDetails';
import { ManageAccessDialog } from './ManageAccessDialog';
import { AccountAction, AccountActionDialog, isSuspended } from './AccountActionDialog';
import { useAuth } from '../../context/AuthContext';
import { request } from '../../api/client';
import { AdmSearch, ConfirmDialog, shortDate } from './adminShared';
import { isAdminRoleName, mainRole, roleLabel, rolesDisagree, listedRoles } from '../../utils/userRoles';

/* Users and access: everyone with an account. Tiles count each kind of account and filter the
   list; each person opens "Manage access" (role, activation, contact) or their full record. */

interface AdminUserRolesTabProps {
  users: User[];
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

const time = (u: User) => (u.created_at ? new Date(u.created_at).getTime() || 0 : 0);

export const AdminUserRolesTab: React.FC<AdminUserRolesTabProps> = ({ users, roles, query, onQuery, onRefresh, onToast, providers = [], onOpenShop }) => {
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

      {shown.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <Users size={28} />
          </span>
          <h2>No one here</h2>
          <p>{searchTerm ? `Nobody matches “${searchTerm}”.` : 'No accounts of this kind yet.'}</p>
        </section>
      ) : (
        <div className="vd-card adm-table-card">
          <table className="adm-table adm-ur-table">
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Role</th>
                <th scope="col">Account</th>
                <th scope="col">
                  <span className="vd-sr">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {shown.slice(0, limit).map(u => {
                const r = mainRole(u);
                const pages = shopsOf(u, providers).length;
                const split = rolesDisagree(u);
                return (
                  <tr key={u.id}>
                    <td data-label="Person">
                      <button type="button" className="adm-person adm-person-open" onClick={() => setPersonId(u.id)} aria-label={`Open ${u.name || u.email}'s full details`}>
                        <span className="adm-person-avatar" aria-hidden="true">
                          {(u.name || u.email || '?').trim().charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <strong>{u.name || u.email}</strong>
                          <span>
                            {u.created_at ? `Joined ${shortDate(u.created_at)}` : `ID ${u.id.slice(0, 8)}`}
                            {pages ? ` · ${pages} ${pages === 1 ? 'page' : 'pages'}` : ''}
                          </span>
                          <span className="adm-person-more">See full details</span>
                        </div>
                      </button>
                      <div className="adm-ur-contacts">
                      <a href={`mailto:${u.email}`} className="adm-contact">
                        <Mail size={13} aria-hidden="true" /> {u.email}
                      </a>
                      {u.phone && (
                        <a href={`tel:${u.phone}`} className="adm-contact">
                          <Phone size={13} aria-hidden="true" /> {u.phone}
                        </a>
                      )}
                      </div>
                    </td>
                    <td data-label="Role">
                      <span className={`adm-role is-${r.toLowerCase()}`}>{roleLabel(r)}</span>
                      {split && (
                        <span className="adm-ur-split" title={`Old role field: ${roleLabel(u.role)}. Role list: ${listedRoles(u).map(roleLabel).join(', ')}.`}>
                          <AlertTriangle size={12} aria-hidden="true" /> Two roles saved
                        </span>
                      )}
                    </td>
                    <td data-label="Account">
                      {isSuspended(u) ? (
                        <span className="adm-pill is-rejected">
                          <Ban size={12} aria-hidden="true" /> Suspended
                        </span>
                      ) : u.activated === false ? (
                        <span className="adm-pill is-pending">
                          <Hourglass size={12} aria-hidden="true" /> Not activated
                        </span>
                      ) : (
                        <span className="adm-pill is-approved">
                          <CheckCircle2 size={12} aria-hidden="true" /> Active
                        </span>
                      )}
                    </td>
                    <td data-label="Actions" className="adm-ur-actions">
                      <button type="button" className="vd-btn vd-btn-royal adm-ur-manage" onClick={() => setManageId(u.id)}>
                        <KeyRound size={15} aria-hidden="true" /> Manage
                      </button>
                      {u.activated === false && (
                        <button type="button" className="vd-btn vd-btn-outline adm-activate-btn" onClick={() => setToActivate(u)}>
                          <UserCheck size={14} aria-hidden="true" /> Activate
                        </button>
                      )}
                      {(() => {
                        const why = protectedReason(u);
                        const suspended = isSuspended(u);
                        return (
                          <span className="adm-ur-danger-row">
                            <button
                              type="button"
                              className={`vd-btn vd-btn-outline adm-ur-${suspended ? 'reinstate' : 'suspend'}`}
                              disabled={Boolean(why)}
                              title={why || undefined}
                              onClick={() => setActing({ user: u, action: suspended ? 'unsuspend' : 'suspend' })}
                            >
                              {suspended ? <RotateCcw size={14} aria-hidden="true" /> : <Ban size={14} aria-hidden="true" />} {suspended ? 'Reinstate' : 'Suspend'}
                            </button>
                            <button
                              type="button"
                              className="vd-btn vd-btn-outline adm-ur-delete"
                              disabled={Boolean(why)}
                              title={why || undefined}
                              onClick={() => setActing({ user: u, action: 'delete' })}
                            >
                              <Trash2 size={14} aria-hidden="true" /> Delete
                            </button>
                          </span>
                        );
                      })()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {shown.length > limit && (
            <div style={{ padding: '10px 6px 6px' }}>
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
