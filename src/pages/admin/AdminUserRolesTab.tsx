import React, { useState } from 'react';
import { CheckCircle2, Hourglass, Mail, Phone, RefreshCw, Search, UserCheck, Users } from 'lucide-react';
import { Provider, User, Role } from '../../types';
import { AdminPersonDetails, shopsOf } from './AdminPersonDetails';
import { request } from '../../api/client';
import { AdmSearch, ConfirmDialog, shortDate } from './adminShared';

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

const ROLE_LABEL: Record<string, string> = {
  CUSTOMER: 'Customer',
  VENDOR: 'Vendor',
  ARTISAN: 'Professional',
  ADMIN: 'Admin',
  ADMINISTRATOR: 'Admin',
  SUPER_ADMIN: 'Super admin',
};

const roleOf = (u: User) => String(u.role || ((u as any).roles && (u as any).roles[0]?.name) || 'CUSTOMER').toUpperCase();

export const AdminUserRolesTab: React.FC<AdminUserRolesTabProps> = ({ users, roles, query, onQuery, onRefresh, onToast, providers = [], onOpenShop }) => {
  // Clicking a person opens their full record
  const [personId, setPersonId] = useState<string | null>(null);
  const person = personId ? users.find(u => u.id === personId) || null : null;
  const [localSearch, setLocalSearch] = useState('');
  const searchTerm = query ?? localSearch;
  const setSearch = onQuery ?? setLocalSearch;
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [assigningUserId, setAssigningUserId] = useState<string | null>(null);
  const [pendingRole, setPendingRole] = useState<{ user: User; role: Role } | null>(null);
  const [limit, setLimit] = useState(50);
  // Activating by hand: only after the admin has phoned the person and confirmed they signed up
  const [toActivate, setToActivate] = useState<User | null>(null);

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

  const handleRoleChange = async (userId: string, newRoleId: string) => {
    if (!newRoleId) return;
    setAssigningUserId(userId);
    try {
      await request(`/admin/users/${userId}/roles`, 'PATCH', {
        roles: [newRoleId],
        role_id: newRoleId,
      });
      onToast('User role updated successfully', 'success');
      onRefresh();
    } catch (err: any) {
      onToast(err.message || 'Failed to update role', 'error');
    } finally {
      setAssigningUserId(null);
    }
  };

  const q = searchTerm.toLowerCase();
  const filteredUsers = users.filter(u => {
    const r = roleOf(u);
    if (roleFilter !== 'ALL' && (ROLE_LABEL[r] || r) !== roleFilter) return false;
    return (
      (u.name || '').toLowerCase().includes(q) ||
      (u.email || '').toLowerCase().includes(q) ||
      (u.phone && u.phone.includes(searchTerm)) ||
      r.toLowerCase().includes(q)
    );
  });

  const roleCounts = users.reduce<Record<string, number>>((acc, u) => {
    const l = ROLE_LABEL[roleOf(u)] || roleOf(u);
    acc[l] = (acc[l] || 0) + 1;
    return acc;
  }, {});
  const awaiting = users.filter(u => u.activated === false).length;

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="vd-seg" role="tablist" aria-label="Role">
          <button type="button" role="tab" aria-selected={roleFilter === 'ALL'} className={roleFilter === 'ALL' ? 'is-on' : ''} onClick={() => { setRoleFilter('ALL'); setLimit(50); }}>
            All <span>{users.length}</span>
          </button>
          {Object.entries(roleCounts).map(([l, n]) => (
            <button key={l} type="button" role="tab" aria-selected={roleFilter === l} className={roleFilter === l ? 'is-on' : ''} onClick={() => { setRoleFilter(l); setLimit(50); }}>
              {l} <span>{n}</span>
            </button>
          ))}
        </div>
        <div className="adm-toolbar-right">
          <AdmSearch value={searchTerm} onChange={setSearch} placeholder="Search name, email, phone or role" icon={<Search size={16} aria-hidden="true" />} />
          <button type="button" className="vd-btn vd-btn-outline" onClick={onRefresh}>
            <RefreshCw size={15} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      {awaiting > 0 && (
        <p className="adm-note">
          <Hourglass size={15} aria-hidden="true" /> {awaiting} {awaiting === 1 ? 'person has' : 'people have'} not activated their email yet.
        </p>
      )}

      {filteredUsers.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <Users size={28} />
          </span>
          <h2>No users found</h2>
          <p>{searchTerm ? `Nobody matches “${searchTerm}”.` : 'Try another filter.'}</p>
        </section>
      ) : (
        <div className="vd-card adm-table-card">
          <table className="adm-table">
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Contact</th>
                <th scope="col">Role</th>
                <th scope="col">Email activation</th>
                <th scope="col">Change role</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.slice(0, limit).map(u => {
                const r = roleOf(u);
                return (
                  <tr key={u.id}>
                    <td data-label="Person">
                      <button type="button" className="adm-person adm-person-open" onClick={() => setPersonId(u.id)} aria-label={`Open ${u.name || u.email}'s full details`}>
                        <span className="adm-person-avatar" aria-hidden="true">
                          {(u.name || '?').trim().charAt(0).toUpperCase()}
                        </span>
                        <div>
                          <strong>{u.name}</strong>
                          <span>
                            {u.created_at ? `Joined ${shortDate(u.created_at)}` : `ID ${u.id.slice(0, 8)}`}
                            {(() => {
                              const n = shopsOf(u, providers).length;
                              return n ? ` · ${n} ${n === 1 ? 'page' : 'pages'}` : '';
                            })()}
                          </span>
                          <span className="adm-person-more">See full details</span>
                        </div>
                      </button>
                    </td>
                    <td data-label="Contact">
                      <a href={`mailto:${u.email}`} className="adm-contact">
                        <Mail size={13} aria-hidden="true" /> {u.email}
                      </a>
                      {u.phone && (
                        <a href={`tel:${u.phone}`} className="adm-contact">
                          <Phone size={13} aria-hidden="true" /> {u.phone}
                        </a>
                      )}
                    </td>
                    <td data-label="Role">
                      <span className={`adm-role is-${r.toLowerCase()}`}>{ROLE_LABEL[r] || r}</span>
                    </td>
                    <td data-label="Email activation">
                      {u.activated === false ? (
                        <div className="adm-activate">
                          <span className="adm-pill is-pending">
                            <Hourglass size={12} aria-hidden="true" /> Not activated
                          </span>
                          <button type="button" className="vd-btn vd-btn-outline adm-activate-btn" onClick={() => setToActivate(u)}>
                            <UserCheck size={14} aria-hidden="true" /> Activate
                          </button>
                        </div>
                      ) : (
                        <span className="adm-pill is-approved">
                          <CheckCircle2 size={12} aria-hidden="true" /> Activated
                        </span>
                      )}
                    </td>
                    <td data-label="Change role">
                      <select
                        className="adm-select"
                        disabled={assigningUserId === u.id}
                        defaultValue=""
                        aria-label={`Change role for ${u.name}`}
                        onChange={e => {
                          const role = roles.find(item => item.id === e.target.value);
                          if (role) {
                            setPendingRole({ user: u, role });
                          }
                          e.target.value = '';
                        }}
                      >
                        <option value="">{assigningUserId === u.id ? 'Saving…' : `Current: ${ROLE_LABEL[r] || r} — change…`}</option>
                        {roles.map(role => (
                          <option key={role.id} value={role.id}>
                            {role.name} {role.user_category ? `(${role.user_category})` : ''}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredUsers.length > limit && (
            <div style={{ padding: '10px 6px 6px' }}>
              <button type="button" className="vd-btn vd-btn-outline vd-btn-block" onClick={() => setLimit(l => l + 50)}>
                Show more ({filteredUsers.length - limit} left)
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

      {pendingRole && (
        <ConfirmDialog
          title={`Change ${pendingRole.user.name}'s role?`}
          text={
            /ADMIN/i.test(`${pendingRole.role.name} ${pendingRole.role.user_category || ''}`)
              ? `You are about to grant "${pendingRole.role.name}" (${pendingRole.role.user_category || 'Admin'}) privileges to ${pendingRole.user.email}. Administrative roles can approve providers, read reported chats, and manage users.`
              : `This will change ${pendingRole.user.name}'s role from ${ROLE_LABEL[roleOf(pendingRole.user)] || roleOf(pendingRole.user)} to ${pendingRole.role.name}.`
          }
          confirmLabel={`Assign ${pendingRole.role.name}`}
          tone={/ADMIN/i.test(`${pendingRole.role.name} ${pendingRole.role.user_category || ''}`) ? 'danger' : 'royal'}
          onConfirm={async () => {
            await handleRoleChange(pendingRole.user.id, pendingRole.role.id);
            setPendingRole(null);
          }}
          onCancel={() => setPendingRole(null)}
        />
      )}
      {person && (
        <AdminPersonDetails
          user={person}
          roleLabel={ROLE_LABEL[roleOf(person)] || roleOf(person)}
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
