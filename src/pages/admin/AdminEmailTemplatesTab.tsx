import React, { useCallback, useEffect, useState } from 'react';
import { BadgeCheck, CheckCircle2, KeyRound, Mail, MailCheck, Monitor, PencilLine, RefreshCw, RotateCcw, Send, Smartphone, Store, TriangleAlert, UserCheck } from 'lucide-react';
import { request } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

/* Emails: see every email the platform sends, preview it as a desktop or a phone shows it,
   and send a real test to yourself, to check that emails go out.
     GET  /admin/email-templates
     GET  /admin/email-templates/{eventKey}/preview
     POST /admin/email-templates/{eventKey}/send-test  { to_email, to_name }
   And change one: GET /admin/email-templates/{eventKey} -> { subject, html, customized },
   PUT the same with { subject, html }, DELETE to go back to the built-in email. */

interface Template {
  key: string;
  name: string;
  subject?: string;
  when?: string;
}

type Device = 'desktop' | 'phone';

const listOf = (r: any): any[] => (Array.isArray(r) ? r : Array.isArray(r?.items) ? r.items : Array.isArray(r?.templates) ? r.templates : Array.isArray(r?.content) ? r.content : []);

const nice = (key: string) =>
  key
    .replace(/^AUTH_|^PROVIDER_|^ACCOUNT_/i, '')
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/^./, c => c.toUpperCase());

/** The preview may come back as HTML text or as JSON holding it */
const htmlOf = (r: any): string => {
  if (typeof r === 'string') return r;
  return r?.html || r?.body || r?.content || r?.rendered || r?.message || '';
};

/** An icon that says what each email is about */
const iconFor = (key: string) => {
  const k = key.toUpperCase();
  if (k.includes('PASSWORD') || k.includes('RESET')) return KeyRound;
  if (k.includes('VERIFY') || k.includes('ACTIVAT') || k.includes('CONFIRM')) return MailCheck;
  if (k.includes('APPROV')) return BadgeCheck;
  if (k.includes('SUSPEND') || k.includes('WARNING') || k.includes('DEADLINE')) return TriangleAlert;
  if (k.includes('REACTIVAT')) return UserCheck;
  if (k.includes('WELCOME') || k.includes('PROVIDER') || k.includes('PROFILE')) return Store;
  return Mail;
};

const clockTime = () => new Date().toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' });

export const AdminEmailTemplatesTab: React.FC<{ onToast: (msg: string, type?: 'info' | 'success' | 'error') => void }> = ({ onToast }) => {
  const { user } = useAuth();
  const [templates, setTemplates] = useState<Template[] | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [preview, setPreview] = useState<{ subject?: string; html: string } | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [device, setDevice] = useState<Device>('desktop');
  const [toEmail, setToEmail] = useState(user?.email || '');
  const [toName, setToName] = useState(user?.name?.split(' ')[0] || '');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState<{ key: string; to: string; at: string } | null>(null);
  // Editing: the saved version, the draft, and whether this email was changed from the built-in one
  const [edit, setEdit] = useState<{ key: string; subject: string; html: string; customized: boolean } | null>(null);
  const [draft, setDraft] = useState<{ subject: string; html: string } | null>(null);
  const [editStep, setEditStep] = useState<'idle' | 'loading' | 'confirm' | 'saving' | 'confirm-reset'>('idle');
  const [canEdit, setCanEdit] = useState(true);

  const open = useCallback(
    async (key: string) => {
      setSelected(key);
      setEdit(null);
      setDraft(null);
      setEditStep('idle');
      setPreview(null);
      setPreviewing(true);
      try {
        const r = await request(`/admin/email-templates/${encodeURIComponent(key)}/preview`);
        setPreview({ subject: r?.subject, html: htmlOf(r) });
      } catch (err: any) {
        onToast(err?.message || 'Could not preview this email.', 'error');
      } finally {
        setPreviewing(false);
      }
    },
    [onToast]
  );

  const load = useCallback(async () => {
    setError('');
    try {
      const rows = listOf(await request('/admin/email-templates'))
        .map((t: any) => {
          const key = String(t.event_key || t.eventKey || t.key || t.id || '');
          return { key, name: t.name || t.title || nice(key), subject: t.subject, when: t.description || t.when || t.trigger } as Template;
        })
        .filter((t: Template) => t.key);
      setTemplates(rows);
      // Open the first email straight away, so the preview is never empty
      if (rows.length) open(rows[0].key);
    } catch (err: any) {
      setTemplates([]);
      setError(err?.status === 404 ? 'Email templates are not available on the server yet.' : err?.message || 'Could not load the emails.');
    }
  }, [open]);

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const sendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    const to = toEmail.trim();
    if (!selected || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(to)) {
      onToast('Type the email address to send the test to.', 'error');
      return;
    }
    setSending(true);
    try {
      const r = await request(`/admin/email-templates/${encodeURIComponent(selected)}/send-test`, 'POST', {
        to_email: to,
        to_name: toName.trim() || 'Admin',
      });
      setSent({ key: selected, to, at: clockTime() });
      onToast(r?.message || `Test email sent to ${to}. Check the inbox and the spam folder.`, 'success');
    } catch (err: any) {
      onToast(err?.message || 'The test email could not be sent.', 'error');
    } finally {
      setSending(false);
    }
  };

  const startEdit = async () => {
    if (!selected) return;
    setEditStep('loading');
    try {
      const r: any = await request(`/admin/email-templates/${encodeURIComponent(selected)}`);
      const saved = { key: selected, subject: String(r?.subject || ''), html: String(r?.html || ''), customized: Boolean(r?.customized) };
      setEdit(saved);
      setDraft({ subject: saved.subject, html: saved.html });
      setEditStep('idle');
    } catch (err: any) {
      setEditStep('idle');
      if (err?.status === 404 || err?.status === 405) {
        setCanEdit(false);
        onToast('Changing emails is not available on the server yet.', 'error');
      } else onToast(err?.message || 'Could not open this email for editing.', 'error');
    }
  };
  const changed = Boolean(edit && draft && (draft.subject !== edit.subject || draft.html !== edit.html));
  const saveEdit = async () => {
    if (!edit || !draft) return;
    if (!draft.subject.trim() || !draft.html.trim()) {
      onToast('An email needs a subject and some content.', 'error');
      return;
    }
    if (editStep !== 'confirm') return setEditStep('confirm');
    setEditStep('saving');
    try {
      await request(`/admin/email-templates/${encodeURIComponent(edit.key)}`, 'PUT', { subject: draft.subject.trim(), html: draft.html });
      onToast('Email saved. From now on, everyone gets this version.', 'success');
      await open(edit.key);
    } catch (err: any) {
      setEditStep('idle');
      onToast(err?.message || 'The email could not be saved.', 'error');
    }
  };
  const resetEdit = async () => {
    if (!edit) return;
    if (editStep !== 'confirm-reset') return setEditStep('confirm-reset');
    setEditStep('saving');
    try {
      await request(`/admin/email-templates/${encodeURIComponent(edit.key)}`, 'DELETE');
      onToast('Back to the original email.', 'success');
      await open(edit.key);
    } catch (err: any) {
      setEditStep('idle');
      onToast(err?.message || 'The email could not be reset.', 'error');
    }
  };

  const current = templates?.find(t => t.key === selected);
  const subject = (draft && draft.subject) || preview?.subject || current?.subject;
  // While editing, the preview shows the draft (placeholders such as {{name}} stay as they are)
  const shownHtml = draft ? draft.html : preview?.html;

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <p className="adm-note" style={{ margin: 0 }}>
          <Mail size={15} aria-hidden="true" /> {templates?.length ? `${templates.length} emails. ` : ''}Preview each one, then send a test to yourself to
          check that emails reach inboxes.
        </p>
        <div className="adm-toolbar-right">
          <button type="button" className="vd-btn vd-btn-outline" onClick={load}>
            <RefreshCw size={15} aria-hidden="true" /> Refresh
          </button>
        </div>
      </div>

      {templates === null ? (
        <section className="vd-card adm-soon">
          <p>Loading the emails…</p>
        </section>
      ) : error ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <Mail size={28} />
          </span>
          <h2>Could not load the emails</h2>
          <p>{error}</p>
        </section>
      ) : templates.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <Mail size={28} />
          </span>
          <h2>No emails yet</h2>
          <p>The server has no email templates set up.</p>
        </section>
      ) : (
        <div className="adm-email-grid">
          <ul className="adm-email-list" aria-label="Emails">
            {templates.map(t => {
              const Icon = iconFor(t.key);
              const on = selected === t.key;
              return (
                <li key={t.key}>
                  <button type="button" className={on ? 'is-on' : ''} onClick={() => open(t.key)} aria-pressed={on}>
                    <span className="adm-email-icon" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <span className="adm-email-text">
                      <strong>{t.name}</strong>
                      {t.when && <em>{t.when}</em>}
                    </span>
                    {sent?.key === t.key && <CheckCircle2 size={16} className="adm-email-sent-mark" aria-label="Test sent" />}
                  </button>
                </li>
              );
            })}
          </ul>

          <section className="vd-card adm-email-preview" aria-label="Preview">
            <form className="adm-email-test" onSubmit={sendTest}>
              <label>
                <span>Send a test to</span>
                <input className="vd-input" type="email" value={toEmail} onChange={e => setToEmail(e.target.value)} placeholder="you@example.com" />
              </label>
              <label className="adm-email-test-name">
                <span>Name in the email</span>
                <input className="vd-input" value={toName} onChange={e => setToName(e.target.value)} placeholder="Tunde" />
              </label>
              <button type="submit" className="vd-btn vd-btn-lime" disabled={sending || !selected}>
                <Send size={15} aria-hidden="true" /> {sending ? 'Sending…' : 'Send test'}
              </button>
              {sent?.key === selected && (
                <p className="adm-email-sent" role="status">
                  <CheckCircle2 size={14} aria-hidden="true" /> Sent to {sent.to} at {sent.at}. Check the inbox and the spam folder.
                </p>
              )}
            </form>

            {draft && edit ? (
              <div className="adm-email-edit">
                <p className="adm-note" style={{ margin: 0 }}>
                  <TriangleAlert size={15} aria-hidden="true" /> Changes go to real people as soon as you save. Keep the words in double curly
                  brackets, such as {'{{name}}'}: the server fills them in. Send yourself a test after saving.
                </p>
                <label>
                  <span>Subject</span>
                  <input className="vd-input" value={draft.subject} onChange={e => setDraft({ ...draft, subject: e.target.value })} maxLength={200} />
                </label>
                <label>
                  <span>Email content (HTML)</span>
                  <textarea className="vd-input adm-email-code" value={draft.html} onChange={e => setDraft({ ...draft, html: e.target.value })} spellCheck={false} rows={12} />
                </label>
                <div className="adm-email-edit-foot">
                  <button type="button" className={`vd-btn ${editStep === 'confirm' ? 'vd-btn-danger' : 'vd-btn-royal'}`} onClick={saveEdit} disabled={!changed || editStep === 'saving'}>
                    {editStep === 'saving' ? 'Saving…' : editStep === 'confirm' ? 'Yes, save for everyone' : 'Save changes'}
                  </button>
                  <button
                    type="button"
                    className="vd-btn vd-btn-outline"
                    onClick={() => {
                      setDraft(null);
                      setEdit(null);
                      setEditStep('idle');
                    }}
                    disabled={editStep === 'saving'}
                  >
                    Cancel
                  </button>
                  {edit.customized && (
                    <button type="button" className={`vd-btn ${editStep === 'confirm-reset' ? 'vd-btn-danger' : 'vd-btn-outline'}`} onClick={resetEdit} disabled={editStep === 'saving'}>
                      <RotateCcw size={15} aria-hidden="true" /> {editStep === 'confirm-reset' ? 'Yes, go back to the original' : 'Back to the original'}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              canEdit && (
                <div className="adm-email-edit-open">
                  <button type="button" className="vd-btn vd-btn-outline" onClick={startEdit} disabled={!selected || editStep === 'loading'}>
                    <PencilLine size={15} aria-hidden="true" /> {editStep === 'loading' ? 'Opening…' : 'Edit this email'}
                  </button>
                </div>
              )
            )}

            <div className="adm-email-bar">
              <div className="adm-email-device" role="group" aria-label="Preview size">
                <button type="button" className={device === 'desktop' ? 'is-on' : ''} aria-pressed={device === 'desktop'} onClick={() => setDevice('desktop')}>
                  <Monitor size={15} aria-hidden="true" /> Desktop
                </button>
                <button type="button" className={device === 'phone' ? 'is-on' : ''} aria-pressed={device === 'phone'} onClick={() => setDevice('phone')}>
                  <Smartphone size={15} aria-hidden="true" /> Phone
                </button>
              </div>
            </div>

            <div className={`adm-email-stage is-${device}`}>
              <div className="adm-email-window">
                <div className="adm-email-meta">
                  <span className="adm-email-from" aria-hidden="true">
                    E
                  </span>
                  <div>
                    <strong>{subject || current?.name}</strong>
                    <span>ECLAT CONNECT &lt;no-reply@eclatconnect.com&gt; · to {toName.trim() || 'you'}</span>
                  </div>
                </div>
                {previewing ? (
                  <p className="adm-email-loading">Loading the preview…</p>
                ) : shownHtml ? (
                  <iframe className="adm-email-frame" title={`Preview of ${current?.name}`} sandbox="" srcDoc={shownHtml} />
                ) : (
                  <p className="adm-email-loading">No preview came back for this email.</p>
                )}
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
};
