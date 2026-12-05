import React, { useState, useEffect } from 'react';
import { Bell, Check, Megaphone, RotateCcw, Search } from 'lucide-react';
import { NotificationTemplate } from '../../types';
import { request } from '../../api/client';
import { AdmSearch, ConfirmDialog } from './adminShared';

interface AdminNotificationTemplatesTabProps {
  onOpenBroadcasts?: () => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const AdminNotificationTemplatesTab: React.FC<AdminNotificationTemplatesTabProps> = ({
  onOpenBroadcasts,
  onToast,
}) => {
  const [templates, setTemplates] = useState<NotificationTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [editedMessages, setEditedMessages] = useState<Record<string, string>>({});
  const [selectedRole, setSelectedRole] = useState<'ALL' | 'CUSTOMER' | 'PROVIDER' | 'ADMINISTRATOR' | 'GENERAL'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const loadTemplates = async () => {
    setLoading(true);
    try {
      const data = await request<NotificationTemplate[]>('/admin/notification-templates');
      setTemplates(data);
      const initial: Record<string, string> = {};
      data.forEach(t => {
        initial[t.event_key] = t.message_template;
      });
      setEditedMessages(initial);
    } catch (err: any) {
      onToast(err.message || 'Failed to load notification templates', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTemplates();
  }, []);

  const handleMessageChange = (key: string, val: string) => {
    setEditedMessages(prev => ({ ...prev, [key]: val }));
  };

  const handleSave = async (tpl: NotificationTemplate) => {
    const newMsg = editedMessages[tpl.event_key];
    if (!newMsg || !newMsg.trim()) {
      onToast('Message cannot be empty', 'error');
      return;
    }

    setSavingKey(tpl.event_key);
    try {
      await request(`/admin/notification-templates/${tpl.event_key}`, 'PUT', {
        message_template: newMsg.trim(),
      });
      onToast(`Updated message for "${tpl.event_name}" successfully!`, 'success');
      loadTemplates();
    } catch (err: any) {
      onToast(err.message || 'Failed to save template', 'error');
    } finally {
      setSavingKey(null);
    }
  };

  const handleResetAll = async () => {
    setLoading(true);
    try {
      await request('/admin/notification-templates/reset', 'POST');
      onToast('All notification templates reset to official defaults!', 'success');
      loadTemplates();
    } catch (err: any) {
      onToast(err.message || 'Failed to reset templates', 'error');
    } finally {
      setLoading(false);
    }
  };

  const filteredTemplates = templates.filter(t => {
    if (selectedRole !== 'ALL' && t.target_role !== selectedRole) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = t.event_name.toLowerCase().includes(q);
      const matchKey = t.event_key.toLowerCase().includes(q);
      const matchMsg = (editedMessages[t.event_key] || t.message_template).toLowerCase().includes(q);
      const matchDesc = (t.description || '').toLowerCase().includes(q);
      if (!matchName && !matchKey && !matchMsg && !matchDesc) return false;
    }
    return true;
  });

  const roleCounts = {
    ALL: templates.length,
    CUSTOMER: templates.filter(t => t.target_role === 'CUSTOMER').length,
    PROVIDER: templates.filter(t => t.target_role === 'PROVIDER').length,
    ADMINISTRATOR: templates.filter(t => t.target_role === 'ADMINISTRATOR').length,
    GENERAL: templates.filter(t => t.target_role === 'GENERAL').length,
  };

  const roleBadgeClass = (role: string) => {
    if (role === 'ADMINISTRATOR') return 'adm-role is-admin';
    if (role === 'PROVIDER') return 'adm-role is-vendor';
    if (role === 'CUSTOMER') return 'adm-role is-artisan';
    return 'adm-role';
  };

  const roleLabel = (role: string) => {
    if (role === 'CUSTOMER') return 'Customer';
    if (role === 'PROVIDER') return 'Provider';
    if (role === 'ADMINISTRATOR') return 'Administrator';
    return 'General / WhatsApp';
  };

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="vd-seg" role="tablist" aria-label="Target audience">
          {(
            [
              ['ALL', 'All', roleCounts.ALL],
              ['CUSTOMER', 'Customer', roleCounts.CUSTOMER],
              ['PROVIDER', 'Provider', roleCounts.PROVIDER],
              ['ADMINISTRATOR', 'Admin', roleCounts.ADMINISTRATOR],
              ['GENERAL', 'WhatsApp & General', roleCounts.GENERAL],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={selectedRole === key}
              className={selectedRole === key ? 'is-on' : ''}
              onClick={() => setSelectedRole(key)}
            >
              {label} <span>{count}</span>
            </button>
          ))}
        </div>

        <div className="adm-toolbar-right">
          <AdmSearch
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search event name, key or text"
            icon={<Search size={16} aria-hidden="true" />}
          />
          <button
            type="button"
            className="vd-btn vd-btn-outline"
            onClick={() => setResetConfirmOpen(true)}
            disabled={loading}
          >
            <RotateCcw size={15} aria-hidden="true" /> Reset defaults
          </button>
          {onOpenBroadcasts && (
            <button type="button" className="vd-btn vd-btn-lime" onClick={onOpenBroadcasts}>
              <Megaphone size={15} aria-hidden="true" /> Send broadcast
            </button>
          )}
        </div>
      </div>

      {loading && (
        <section className="vd-card adm-soon" role="status">
          <p>Loading notification templates…</p>
        </section>
      )}

      {!loading && filteredTemplates.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <Bell size={28} />
          </span>
          <h2>No templates found</h2>
          <p>Try clearing filters or resetting search keywords.</p>
        </section>
      ) : (
        <div className="adm-tpl-grid">
          {filteredTemplates.map(tpl => {
            const currentText = editedMessages[tpl.event_key] ?? tpl.message_template;
            const isDirty = currentText !== tpl.message_template;
            const isSaving = savingKey === tpl.event_key;
            const textareaId = `adm-tpl-${tpl.event_key}`;

            return (
              <section key={tpl.id || tpl.event_key} className={`vd-card adm-tpl-card${isDirty ? ' is-dirty' : ''}`}>
                <div>
                  <div className="adm-tpl-head">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 15.5 }}>{tpl.event_name}</strong>
                      <span className={roleBadgeClass(tpl.target_role)}>{roleLabel(tpl.target_role)}</span>
                    </div>
                    <span className="adm-tpl-code">{tpl.event_key}</span>
                  </div>

                  {tpl.description && (
                    <p className="adm-page-sub" style={{ fontSize: 13, marginTop: 6, marginBottom: 10 }}>
                      Trigger: {tpl.description}
                    </p>
                  )}

                  <div>
                    <label className="vd-label" htmlFor={textareaId} style={{ marginTop: 8 }}>
                      Message copy
                    </label>
                    <textarea
                      id={textareaId}
                      className="vd-input vd-textarea"
                      rows={tpl.event_key === 'WELCOME_MESSAGE' ? 6 : 3}
                      value={currentText}
                      onChange={e => handleMessageChange(tpl.event_key, e.target.value)}
                    />
                    <div className="adm-tpl-meta">
                      <span>{currentText.length} characters</span>
                      {tpl.updated_at && <span>Last updated: {new Date(tpl.updated_at).toLocaleDateString()}</span>}
                    </div>
                  </div>
                </div>

                <div className="adm-app-actions" style={{ marginTop: 0 }}>
                  {isDirty && (
                    <button
                      type="button"
                      className="vd-btn vd-btn-outline adm-sm"
                      onClick={() => handleMessageChange(tpl.event_key, tpl.message_template)}
                      disabled={isSaving}
                    >
                      Cancel
                    </button>
                  )}
                  <button
                    type="button"
                    className={`vd-btn ${isDirty ? 'vd-btn-lime' : 'vd-btn-outline'} adm-sm adm-push`}
                    onClick={() => handleSave(tpl)}
                    disabled={isSaving || !isDirty}
                  >
                    <Check size={15} aria-hidden="true" />
                    {isSaving ? 'Saving…' : isDirty ? 'Save changes' : 'Saved'}
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      )}

      {resetConfirmOpen && (
        <ConfirmDialog
          title="Reset all notification templates?"
          text="Any custom wording you saved across customer, provider, admin, and WhatsApp templates will be overwritten with the official defaults."
          confirmLabel="Reset all templates"
          tone="danger"
          onConfirm={async () => {
            await handleResetAll();
            setResetConfirmOpen(false);
          }}
          onCancel={() => setResetConfirmOpen(false)}
        />
      )}
    </div>
  );
};
