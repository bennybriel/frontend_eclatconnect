import React, { useState } from 'react';
import { KeyRound, Plus, ShieldCheck } from 'lucide-react';
import { Role, Permission } from '../../types';
import { request } from '../../api/client';

interface AdminRolesPermissionsTabProps {
  roles: Role[];
  permissions: Permission[];
  onRefresh: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const AdminRolesPermissionsTab: React.FC<AdminRolesPermissionsTabProps> = ({
  roles,
  permissions,
  onRefresh,
  onToast,
}) => {
  const [roleName, setRoleName] = useState('');
  const [description, setDescription] = useState('');
  const [userCategory, setUserCategory] = useState<'CUSTOMER' | 'VENDOR' | 'ADMINISTRATOR'>('CUSTOMER');
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!roleName.trim()) return;

    setSubmitting(true);
    try {
      await request('/admin/roles', 'POST', {
        name: roleName.trim().toUpperCase(),
        description: description.trim(),
        user_category: userCategory,
        permission_ids: selectedPerms,
      });
      onToast(`Role ${roleName.toUpperCase()} created successfully!`, 'success');
      setRoleName('');
      setDescription('');
      setSelectedPerms([]);
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const togglePerm = (permId: string) => {
    setSelectedPerms(prev =>
      prev.includes(permId) ? prev.filter(p => p !== permId) : [...prev, permId]
    );
  };

  return (
    <div className="adm-2col">
      {/* Existing Roles */}
      <section className="vd-card">
        <header className="vd-card-head">
          <h2>
            <ShieldCheck size={19} aria-hidden="true" /> Configured roles <small>{roles.length}</small>
          </h2>
        </header>
        <div className="adm-role-list">
          {roles.map(r => (
            <div key={r.id} className="adm-role-card">
              <div className="adm-role-card-head">
                <strong>{r.name}</strong>
                <span className={`adm-role is-${String(r.user_category || '').toLowerCase()}`}>
                  {r.user_category}
                  {r.is_system ? ' · System' : ''}
                </span>
              </div>
              <p>{r.description || 'No description provided'}</p>
              {r.permissions && r.permissions.length > 0 && (
                <div className="adm-perm-chips">
                  {r.permissions.map(p => (
                    <span key={p} className="adm-perm-chip">
                      {p}
                    </span>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Create New Role Form */}
      <section className="vd-card">
        <header className="vd-card-head">
          <h2>
            <KeyRound size={19} aria-hidden="true" /> Create new role
          </h2>
        </header>
        <form onSubmit={handleCreateRole} className="adm-form-stack">
          <div>
            <label className="vd-label" htmlFor="adm-role-name">
              Role name *
            </label>
            <input
              id="adm-role-name"
              className="vd-input"
              required
              placeholder="e.g. MODERATOR or SENIOR_VENDOR"
              value={roleName}
              onChange={e => setRoleName(e.target.value)}
            />
          </div>

          <div>
            <label className="vd-label" htmlFor="adm-role-cat">
              User category *
            </label>
            <select
              id="adm-role-cat"
              className="vd-input"
              value={userCategory}
              onChange={e => setUserCategory(e.target.value as any)}
            >
              <option value="CUSTOMER">CUSTOMER</option>
              <option value="VENDOR">VENDOR</option>
              <option value="ADMINISTRATOR">ADMINISTRATOR</option>
            </select>
          </div>

          <div>
            <label className="vd-label" htmlFor="adm-role-desc">
              Description
            </label>
            <input
              id="adm-role-desc"
              className="vd-input"
              placeholder="Responsibilities and purpose of this role"
              value={description}
              onChange={e => setDescription(e.target.value)}
            />
          </div>

          <div>
            <span className="vd-label">
              <span>Assign permissions</span>
              <span className="vd-label-note">{selectedPerms.length} selected</span>
            </span>
            <div className="adm-perm-box">
              {permissions.map(p => (
                <label key={p.id} className="adm-perm-item">
                  <input
                    type="checkbox"
                    checked={selectedPerms.includes(p.id)}
                    onChange={() => togglePerm(p.id)}
                  />
                  <span>
                    <strong>{p.name}</strong> <small>({p.category})</small>
                  </span>
                </label>
              ))}
            </div>
          </div>

          <button type="submit" className="vd-btn vd-btn-lime vd-btn-block" disabled={submitting}>
            <Plus size={16} aria-hidden="true" /> {submitting ? 'Creating role…' : 'Create role'}
          </button>
        </form>
      </section>
    </div>
  );
};
