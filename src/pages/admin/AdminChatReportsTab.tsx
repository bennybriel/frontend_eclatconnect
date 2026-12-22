import React, { useCallback, useEffect, useState } from 'react';
import { safeUrl } from '../../utils/safeUrl';
import { Check, CheckCircle2, Clock, Eye, EyeOff, Flag, Mail, MessagesSquare, RotateCw, ShieldAlert, X } from 'lucide-react';
import { request } from '../../api/client';
import { StatusPill, dateTime } from './adminShared';

/* Reported chats: what people flagged in the in-app chat. An admin can read a chat only
   after it has been reported, and the backend records every view in the audit log.
     GET   /admin/chat-reports?status=OPEN|RESOLVED|DISMISSED|ALL
     GET   /admin/conversations/{id}/messages   (reported chats only; audited)
     PATCH /admin/chat-reports/{id}             { status, resolution } */

type Filter = 'OPEN' | 'RESOLVED' | 'DISMISSED' | 'ALL';

interface ChatReport {
  id: string;
  conversation_id: string;
  message_id?: string | null;
  reason?: string;
  status?: string;
  resolution?: string;
  reporter_email?: string;
  reporter_name?: string;
  reported_user_name?: string;
  reported_user_email?: string;
  conversation_title?: string;
  created_at?: string;
}

interface AdminMessage {
  id: string;
  sender_id?: string;
  sender_name?: string;
  body?: string;
  files?: { url: string; type?: string }[];
  kind?: string;
  created_at?: string;
}

const listOf = <T,>(res: any): T[] => (Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : Array.isArray(res?.content) ? res.content : []);

interface Props {
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const AdminChatReportsTab: React.FC<Props> = ({ onToast }) => {
  const [filter, setFilter] = useState<Filter>('OPEN');
  const [reports, setReports] = useState<ChatReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [thread, setThread] = useState<Record<string, AdminMessage[] | 'loading' | { error: string }>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setReports(listOf<ChatReport>(await request(`/admin/chat-reports?status=${filter}`)));
    } catch (err: any) {
      setError(err?.status === 404 ? 'Reported chats are not available on the server yet.' : err?.message || 'Could not load reported chats.');
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    load();
  }, [load]);

  const readChat = async (r: ChatReport) => {
    if (openId === r.id) {
      setOpenId(null);
      return;
    }
    setOpenId(r.id);
    if (Array.isArray(thread[r.conversation_id])) return;
    setThread(t => ({ ...t, [r.conversation_id]: 'loading' }));
    try {
      const msgs = listOf<AdminMessage>(await request(`/admin/conversations/${encodeURIComponent(r.conversation_id)}/messages?limit=100`));
      // Oldest first, like reading a chat
      msgs.sort((a, b) => new Date(a.created_at || 0).getTime() - new Date(b.created_at || 0).getTime());
      setThread(t => ({ ...t, [r.conversation_id]: msgs }));
    } catch (err: any) {
      setThread(t => ({ ...t, [r.conversation_id]: { error: err?.message || 'Could not open this chat.' } }));
    }
  };

  const decide = async (r: ChatReport, status: 'RESOLVED' | 'DISMISSED') => {
    setBusyId(r.id);
    try {
      await request(`/admin/chat-reports/${encodeURIComponent(r.id)}`, 'PATCH', {
        status,
        resolution:
          notes[r.id]?.trim() ||
          (status === 'RESOLVED' ? 'Reviewed and action taken by an administrator' : 'Reviewed; no action needed'),
      });
      onToast(status === 'RESOLVED' ? 'Report resolved' : 'Report dismissed', 'success');
      load();
    } catch (err: any) {
      onToast(err?.message || 'Could not save. Please try again.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="adm-stack">
      <div className="adm-toolbar">
        <div className="vd-seg" role="tablist" aria-label="Show">
          {(
            [
              ['OPEN', 'Open'],
              ['RESOLVED', 'Resolved'],
              ['DISMISSED', 'Dismissed'],
              ['ALL', 'All'],
            ] as [Filter, string][]
          ).map(([v, l]) => (
            <button key={v} type="button" role="tab" aria-selected={filter === v} className={filter === v ? 'is-on' : ''} onClick={() => setFilter(v)}>
              {l}
            </button>
          ))}
        </div>
        <button type="button" className="vd-btn vd-btn-outline" onClick={load} disabled={loading}>
          <RotateCw size={15} aria-hidden="true" /> Refresh
        </button>
      </div>

      <p className="adm-chat-privacy">
        <ShieldAlert size={16} aria-hidden="true" /> You can only read a chat after someone reports it. Every time you open one,
        it is recorded in the audit log.
      </p>

      {loading ? (
        <section className="vd-card adm-soon">
          <p>Loading reported chats…</p>
        </section>
      ) : error ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <MessagesSquare size={28} />
          </span>
          <h2>Could not load reported chats</h2>
          <p>{error}</p>
          <button type="button" className="vd-btn vd-btn-lime" onClick={load}>
            Try again
          </button>
        </section>
      ) : reports.length === 0 ? (
        <section className="vd-card adm-soon">
          <span className="vd-empty-icon" aria-hidden="true">
            <CheckCircle2 size={28} />
          </span>
          <h2>{filter === 'OPEN' ? 'No reported chats' : 'Nothing here'}</h2>
          <p>{filter === 'OPEN' ? 'When someone reports a chat or a message, it shows up here.' : 'Try another filter.'}</p>
        </section>
      ) : (
        <ul className="adm-cards">
          {reports.map(r => {
            const t = thread[r.conversation_id];
            const isOpen = openId === r.id;
            const status = String(r.status || 'OPEN').toUpperCase();
            return (
              <li key={r.id} className={`vd-card adm-report${status === 'OPEN' ? ' is-open' : ''}`}>
                <div className="adm-app-top">
                  <span className="adm-app-avatar is-danger" aria-hidden="true">
                    <Flag size={20} />
                  </span>
                  <div className="adm-app-title">
                    <h3>{r.reason || 'No reason given'}</h3>
                    <div className="adm-app-tags">
                      <StatusPill status={status} />
                      <span className="adm-type">{r.message_id ? 'Message' : 'Whole chat'}</span>
                    </div>
                  </div>
                  <span className="adm-app-date">
                    <Clock size={13} aria-hidden="true" /> {r.created_at ? dateTime(r.created_at) : ''}
                  </span>
                </div>

                <div className="adm-app-meta">
                  {(r.reporter_email || r.reporter_name) && (
                    <span>
                      <Mail size={14} aria-hidden="true" /> Reported by {r.reporter_name || r.reporter_email}
                    </span>
                  )}
                  {(r.reported_user_name || r.reported_user_email) && <span>About {r.reported_user_name || r.reported_user_email}</span>}
                  {r.conversation_title && <span>Chat about {r.conversation_title}</span>}
                  {r.resolution && status !== 'OPEN' && <span>{r.resolution}</span>}
                </div>

                <div className="adm-app-actions">
                  <button type="button" className="vd-btn vd-btn-outline" onClick={() => readChat(r)} aria-expanded={isOpen}>
                    {isOpen ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />} {isOpen ? 'Hide chat' : 'Read the chat'}
                  </button>
                </div>

                {isOpen && (
                  <div className="adm-chat-thread" aria-label="Reported chat">
                    {t === 'loading' || t === undefined ? (
                      <p className="adm-chat-note">Opening the chat…</p>
                    ) : !Array.isArray(t) ? (
                      <p className="adm-chat-note">{t.error}</p>
                    ) : t.length === 0 ? (
                      <p className="adm-chat-note">This chat has no messages.</p>
                    ) : (
                      <ol>
                        {t.map(m => (
                          <li key={m.id} className={m.id === r.message_id ? 'is-reported' : ''}>
                            <div className="adm-chat-who">
                              <strong>{m.sender_name || 'Member'}</strong>
                              <span>{m.created_at ? dateTime(m.created_at) : ''}</span>
                              {m.id === r.message_id && <em>Reported message</em>}
                            </div>
                            {m.body && <p>{m.body}</p>}
                            {m.files?.map(f =>
                              String(f.type || '').startsWith('audio') ? (
                                <audio key={f.url} controls preload="none" src={f.url} />
                              ) : (
                                <a key={f.url} href={safeUrl(f.url)} target="_blank" rel="noopener noreferrer" className="adm-chat-photo">
                                  <img src={f.url} alt="Photo in the chat" loading="lazy" />
                                </a>
                              )
                            )}
                            {!m.body && !m.files?.length && m.kind && <p className="adm-chat-note">{m.kind.toLowerCase().replace('_', ' ')}</p>}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                )}

                {status === 'OPEN' && (
                  <div className="adm-chat-decide">
                    <label className="vd-label" htmlFor={`adm-note-${r.id}`}>
                      Note for the audit log (optional)
                    </label>
                    <input
                      id={`adm-note-${r.id}`}
                      className="vd-input"
                      placeholder="For example: warned the seller, removed the listing"
                      value={notes[r.id] || ''}
                      onChange={e => setNotes(n => ({ ...n, [r.id]: e.target.value }))}
                    />
                    <div className="adm-app-actions">
                      <button type="button" className="vd-btn vd-btn-lime" disabled={busyId === r.id} onClick={() => decide(r, 'RESOLVED')}>
                        <Check size={16} aria-hidden="true" /> {busyId === r.id ? 'Saving…' : 'Resolve'}
                      </button>
                      <button type="button" className="vd-btn vd-btn-outline" disabled={busyId === r.id} onClick={() => decide(r, 'DISMISSED')}>
                        <X size={16} aria-hidden="true" /> Dismiss
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
