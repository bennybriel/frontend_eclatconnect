import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  ArrowLeft,
  BadgeCheck,
  Ban,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  Clock,
  Flag,
  ImagePlus,
  Inbox,
  Loader2,
  MessageSquare,
  MoreVertical,
  RotateCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { chatApi, isNotBuilt } from '../chat/api';
import { useChat } from '../chat/ChatContext';
import { ChatFile, ChatMessage, Conversation, InboxTab } from '../chat/types';
import { Pop } from '../components/PopShell';
import '../styles/chat.css';

/* Messages: the inbox and the chat. On a computer both show side by side; on a phone
   the inbox shows first and a chat opens over it.

   Live updates poll for now (every 4 s in an open chat, 12 s for the inbox). When the
   backend adds its WebSocket (/ws), only the refresh calls below need to change. */

interface MessagesPageProps {
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const THREAD_POLL_MS = 4000;
const INBOX_POLL_MS = 12000;
const MAX_PHOTOS = 5;
const MAX_PHOTO_MB = 10;

const TABS: { id: InboxTab; label: string; sellerOnly?: boolean }[] = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
  { id: 'buying', label: 'Buying' },
  { id: 'selling', label: 'Selling', sellerOnly: true },
  { id: 'archived', label: 'Archived' },
];

const QUICK = {
  BUYER: ['Is this still available?', 'What is your best price?', 'Where are you located?', 'When can you deliver?'],
  SELLER: ['Yes, it is available.', 'I can come today.', 'What is your budget?', 'Please share your area.'],
};

const REPORT_REASONS = [
  'Asking for money or a deposit first',
  'Asking to pay or deal outside ECLAT CONNECT',
  'Rude, abusive or threatening',
  'Spam or fake',
  'Something else',
];

const ABOUT_LABEL: Record<string, string> = { LISTING: 'Item', REQUEST: 'Request', QUOTE: 'Quote', PROVIDER: 'Profile', ORDER: 'Order' };

// Things that move a deal off the platform: a gentle notice, never a block
const OFF_PLATFORM = [
  /(?:\+?234|0)[789][01]\d[\s-]?\d{3}[\s-]?\d{4}/,
  /\b\d{10}\b/,
  /pay (?:me )?(?:directly|direct)|send (?:the )?money|transfer to my (?:account|acct)|my account number|whatsapp me|call me on/i,
];

const time = (raw?: string | null) => {
  const d = raw ? new Date(raw) : null;
  return d && !isNaN(d.getTime()) ? d.toLocaleTimeString('en-NG', { hour: 'numeric', minute: '2-digit' }) : '';
};

const dayLabel = (raw: string) => {
  const d = new Date(raw);
  const today = new Date();
  const y = new Date();
  y.setDate(today.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Today';
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString('en-NG', { weekday: 'long', day: 'numeric', month: 'long' });
};

const listTime = (raw?: string | null) => {
  if (!raw) return '';
  const d = new Date(raw);
  if (isNaN(d.getTime())) return '';
  const diff = Date.now() - d.getTime();
  if (diff < 86400000 && new Date().toDateString() === d.toDateString()) return time(raw);
  if (diff < 7 * 86400000) return d.toLocaleDateString('en-NG', { weekday: 'short' });
  return d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' });
};

const naira = (n?: number | null) => (n ? `₦${Number(n).toLocaleString('en-NG')}` : '');
const initial = (name?: string) => (name || '?').trim().charAt(0).toUpperCase();
const newClientId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const Avatar: React.FC<{ person: Conversation['other']; size?: number }> = ({ person, size = 44 }) => (
  <span className="ch-avatar" style={{ width: size, height: size }}>
    {person.image_url ? <img src={person.image_url} alt="" /> : <span>{initial(person.name)}</span>}
    {person.online && <i className="ch-online" aria-label="Online" />}
  </span>
);

const Ticks: React.FC<{ status?: string }> = ({ status }) => {
  if (status === 'SENDING') return <Clock size={13} aria-label="Sending" />;
  if (status === 'FAILED') return null;
  if (status === 'READ') return <CheckCheck size={14} className="is-read" aria-label="Read" />;
  if (status === 'DELIVERED') return <CheckCheck size={14} aria-label="Delivered" />;
  return <Check size={14} aria-label="Sent" />;
};

export const MessagesPage: React.FC<MessagesPageProps> = ({ onNavigate, onToast }) => {
  const { user } = useAuth();
  const { available, takePendingChat, refreshUnread } = useChat();
  const isSellerRole = user?.role === 'VENDOR' || user?.role === 'ARTISAN';

  // ---- inbox
  const [tab, setTab] = useState<InboxTab>('all');
  const [q, setQ] = useState('');
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [notBuilt, setNotBuilt] = useState(false);
  const [listError, setListError] = useState('');

  // ---- open chat
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [conv, setConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [olderCursor, setOlderCursor] = useState<string | null>(null);
  const [loadingThread, setLoadingThread] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState('');
  const [photos, setPhotos] = useState<{ file: File; preview: string }[]>([]);
  const [sending, setSending] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [safetyClosed, setSafetyClosed] = useState(false);

  const listRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const draftRef = useRef<HTMLTextAreaElement>(null);
  const stickToBottom = useRef(true);

  // ---------------------------------------------------------------- inbox
  const loadInbox = useCallback(
    async (quiet = false) => {
      if (!quiet) setLoadingList(true);
      try {
        const res = await chatApi.list(tab, q.trim());
        setConvs(res.items);
        setNotBuilt(false);
        setListError('');
      } catch (err) {
        if (isNotBuilt(err) || (err as { status?: number })?.status === 403) setNotBuilt(true);
        else if (!quiet) setListError((err as Error)?.message || 'Could not load your messages.');
      } finally {
        if (!quiet) setLoadingList(false);
      }
    },
    [tab, q]
  );

  useEffect(() => {
    const t = window.setTimeout(() => loadInbox(), q ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [loadInbox, q]);

  useEffect(() => {
    if (notBuilt) return;
    const id = window.setInterval(() => document.visibilityState === 'visible' && loadInbox(true), INBOX_POLL_MS);
    return () => window.clearInterval(id);
  }, [loadInbox, notBuilt]);

  // A chat started from a Message button opens straight away
  useEffect(() => {
    const pending = takePendingChat();
    if (pending) setSelectedId(pending);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---------------------------------------------------------------- thread
  const mergeMessages = (prev: ChatMessage[], incoming: ChatMessage[]) => {
    const byId = new Map(prev.map(m => [m.id, m]));
    for (const m of incoming) {
      // replace this device's pending copy when the server echoes it back
      if (m.client_id) {
        for (const [k, v] of byId) if (v.client_id === m.client_id && k !== m.id) byId.delete(k);
      }
      byId.set(m.id, { ...byId.get(m.id), ...m });
    }
    return [...byId.values()].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
  };

  const markReadIfNeeded = useCallback(
    (list: ChatMessage[]) => {
      if (!selectedId || !user || document.visibilityState !== 'visible') return;
      const lastTheirs = [...list].reverse().find(m => m.sender_id !== user.id && m.status !== 'READ');
      if (lastTheirs) {
        chatApi
          .markRead(selectedId, lastTheirs.id)
          .then(() => {
            refreshUnread();
            setConvs(cs => cs.map(c => (c.id === selectedId ? { ...c, unread_count: 0 } : c)));
          })
          .catch(() => {});
      }
    },
    [selectedId, user, refreshUnread]
  );

  // Open a chat: its details and the latest page of messages
  useEffect(() => {
    if (!selectedId) {
      setConv(null);
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingThread(true);
    setMenuOpen(false);
    setDraft('');
    setPhotos([]);
    setSafetyClosed(false);
    stickToBottom.current = true;
    const fromList = convs.find(c => c.id === selectedId) || null;
    setConv(fromList);
    Promise.all([fromList ? Promise.resolve(fromList) : chatApi.get(selectedId), chatApi.messages(selectedId)])
      .then(([c, page]) => {
        if (cancelled) return;
        setConv(c);
        const asc = [...page.items].sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime());
        setMessages(asc);
        setOlderCursor(page.next_cursor || null);
        markReadIfNeeded(asc);
      })
      .catch(err => {
        if (!cancelled) onToast((err as Error)?.message || 'Could not open this chat.', 'error');
      })
      .finally(() => !cancelled && setLoadingThread(false));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  // New messages while the chat is open
  useEffect(() => {
    if (!selectedId || notBuilt) return;
    const id = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        // The latest page: brings new messages and the read ticks on mine
        const page = await chatApi.messages(selectedId);
        if (page.items.length) {
          setMessages(prev => {
            const merged = mergeMessages(prev, page.items);
            markReadIfNeeded(merged);
            return merged;
          });
        }
      } catch {
        // try again on the next tick
      }
    }, THREAD_POLL_MS);
    return () => window.clearInterval(id);
  }, [selectedId, notBuilt, markReadIfNeeded]);

  // Keep the newest message in view unless the person scrolled up to read older ones
  useEffect(() => {
    const el = listRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages, selectedId]);

  const onScroll = async () => {
    const el = listRef.current;
    if (!el || !selectedId) return;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (el.scrollTop < 60 && olderCursor && !loadingOlder) {
      setLoadingOlder(true);
      const before = el.scrollHeight;
      try {
        const page = await chatApi.messages(selectedId, { before: olderCursor });
        setMessages(prev => mergeMessages(prev, page.items));
        setOlderCursor(page.next_cursor || null);
        requestAnimationFrame(() => {
          if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight - before;
        });
      } catch {
        // keep what is shown
      } finally {
        setLoadingOlder(false);
      }
    }
  };

  // ---------------------------------------------------------------- sending
  const offPlatform = OFF_PLATFORM.some(r => r.test(draft));

  const addPhotos = (files: FileList | null) => {
    if (!files) return;
    const list = Array.from(files).filter(f => f.type.startsWith('image/'));
    const tooBig = list.find(f => f.size > MAX_PHOTO_MB * 1024 * 1024);
    if (tooBig) onToast(`Photos must be under ${MAX_PHOTO_MB} MB.`, 'error');
    const ok = list.filter(f => f.size <= MAX_PHOTO_MB * 1024 * 1024);
    setPhotos(prev => {
      const next = [...prev, ...ok.map(file => ({ file, preview: URL.createObjectURL(file) }))];
      if (next.length > MAX_PHOTOS) onToast(`Up to ${MAX_PHOTOS} photos per message.`, 'info');
      return next.slice(0, MAX_PHOTOS);
    });
    if (fileRef.current) fileRef.current.value = '';
  };

  const sendMessage = async (text?: string, retry?: ChatMessage) => {
    if (!selectedId || !user || sending) return;
    const body = (text ?? draft).trim();
    const attach = retry ? [] : photos;
    if (!body && !attach.length && !retry) return;
    const clientId = retry?.client_id || newClientId();
    const optimistic: ChatMessage = retry
      ? { ...retry, status: 'SENDING' }
      : {
          id: clientId,
          client_id: clientId,
          conversation_id: selectedId,
          sender_id: user.id,
          kind: attach.length ? 'IMAGE' : 'TEXT',
          body,
          files: attach.map(p => ({ url: p.preview, type: p.file.type })),
          created_at: new Date().toISOString(),
          status: 'SENDING',
        };
    stickToBottom.current = true;
    setMessages(prev => mergeMessages(prev.filter(m => m.id !== optimistic.id), [optimistic]));
    if (!retry) {
      setDraft('');
      setPhotos([]);
    }
    setSending(true);
    try {
      let files: ChatFile[] = retry?.files?.filter(f => !f.url.startsWith('blob:')) || [];
      if (attach.length) files = await Promise.all(attach.map(p => chatApi.upload(p.file)));
      const saved = await chatApi.send(selectedId, { body: optimistic.body || undefined, files: files.length ? files : undefined, client_id: clientId });
      setMessages(prev => mergeMessages(prev.filter(m => m.id !== optimistic.id), [{ ...saved, client_id: clientId, status: saved.status || 'SENT' }]));
      setConvs(cs =>
        cs
          .map(c => (c.id === selectedId ? { ...c, last_message: { body: saved.body, kind: saved.kind, sender_id: user.id, created_at: saved.created_at }, last_message_at: saved.created_at } : c))
          .sort((a, b) => new Date(b.last_message_at || b.created_at).getTime() - new Date(a.last_message_at || a.created_at).getTime())
      );
    } catch (err) {
      setMessages(prev => prev.map(m => (m.id === optimistic.id ? { ...m, status: 'FAILED' } : m)));
      onToast((err as Error)?.message || 'Message not sent. Tap it to try again.', 'error');
    } finally {
      setSending(false);
      draftRef.current?.focus();
    }
  };

  // ---------------------------------------------------------------- chat actions
  const patchConv = async (body: { muted?: boolean; archived?: boolean }, done: string) => {
    if (!conv) return;
    setMenuOpen(false);
    try {
      const updated = await chatApi.update(conv.id, body);
      setConv(c => (c ? { ...c, ...body, ...updated } : c));
      onToast(done, 'success');
      loadInbox(true);
    } catch (err) {
      onToast((err as Error)?.message || 'Could not update this chat.', 'error');
    }
  };

  const toggleBlock = async () => {
    if (!conv) return;
    try {
      if (conv.blocked) await chatApi.unblock(conv.other.user_id);
      else await chatApi.block(conv.other.user_id);
      setConv(c => (c ? { ...c, blocked: !c.blocked } : c));
      onToast(conv.blocked ? `${conv.other.name} is unblocked.` : `${conv.other.name} is blocked. They cannot message you.`, 'success');
    } catch (err) {
      onToast((err as Error)?.message || 'Could not update the block.', 'error');
    } finally {
      setBlockOpen(false);
      setMenuOpen(false);
    }
  };

  // ---------------------------------------------------------------- render helpers
  const visibleTabs = TABS.filter(t => !t.sellerOnly || isSellerRole);
  const open = Boolean(selectedId);
  const firstContact = messages.length <= 2;
  const canSend = conv && !conv.blocked && !conv.blocked_by_other;

  const grouped = useMemo(() => {
    const out: { day: string; items: ChatMessage[] }[] = [];
    for (const m of messages) {
      const d = dayLabel(m.created_at);
      if (!out.length || out[out.length - 1].day !== d) out.push({ day: d, items: [] });
      out[out.length - 1].items.push(m);
    }
    return out;
  }, [messages]);

  if (notBuilt || available === false) {
    return (
      <section className="ch-soon" aria-labelledby="ch-soon-title">
        <span className="ch-soon-icon" aria-hidden="true">
          <MessageSquare size={34} />
        </span>
        <h1 id="ch-soon-title">Messages are coming soon</h1>
        <p>
          Soon you will chat with shops and artisans right here, keep every deal in one place, and get notified when they
          reply. For now, call or WhatsApp them from their page.
        </p>
        <button type="button" className="ch-btn ch-btn-lime" onClick={() => onNavigate('Home')}>
          Browse the marketplace
        </button>
      </section>
    );
  }

  return (
    <section className={`ch${open ? ' is-open' : ''}`} aria-label="Messages">
      {/* ================= Inbox ================= */}
      <aside className="ch-inbox" aria-label="Conversations">
        <header className="ch-inbox-head">
          <h1>Messages</h1>
          <label className="ch-search">
            <Search size={17} aria-hidden="true" />
            <span className="ch-sr">Search messages</span>
            <input type="search" placeholder="Search by name or item" value={q} onChange={e => setQ(e.target.value)} />
          </label>
          <div className="ch-tabs" role="tablist" aria-label="Show">
            {visibleTabs.map(t => (
              <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'is-on' : ''} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>
        </header>

        <div className="ch-list">
          {loadingList && !convs.length ? (
            <div className="ch-list-loading" role="status">
              {[0, 1, 2, 3].map(i => (
                <span key={i} className="ch-skel" />
              ))}
            </div>
          ) : listError ? (
            <div className="ch-empty">
              <p>{listError}</p>
              <button type="button" className="ch-btn ch-btn-outline" onClick={() => loadInbox()}>
                <RotateCw size={15} aria-hidden="true" /> Try again
              </button>
            </div>
          ) : !convs.length ? (
            <div className="ch-empty">
              <Inbox size={30} aria-hidden="true" />
              <strong>{q ? 'No chats match your search' : tab === 'all' ? 'No messages yet' : 'Nothing here'}</strong>
              <p>
                {tab === 'all' && !q
                  ? isSellerRole
                    ? 'When customers message you about your shop, items or quotes, the chats appear here.'
                    : 'Tap "Message" on any item, shop or quote to start a chat.'
                  : 'Try another tab.'}
              </p>
              {tab === 'all' && !q && (
                <button type="button" className="ch-btn ch-btn-lime" onClick={() => onNavigate(isSellerRole ? 'Requests' : 'Products')}>
                  {isSellerRole ? 'See customer requests' : 'Browse items'}
                </button>
              )}
            </div>
          ) : (
            <ul>
              {convs.map(c => {
                const mine = c.last_message?.sender_id === user?.id;
                const preview =
                  c.last_message?.kind === 'IMAGE' && !c.last_message?.body ? 'Photo' : c.last_message?.body || 'Say hello';
                return (
                  <li key={c.id}>
                    <button type="button" className={`ch-row${c.id === selectedId ? ' is-on' : ''}${c.unread_count ? ' is-unread' : ''}`} onClick={() => setSelectedId(c.id)}>
                      <Avatar person={c.other} />
                      <span className="ch-row-text">
                        <span className="ch-row-top">
                          <strong>{c.other.name}</strong>
                          {c.other.verified && <BadgeCheck size={14} className="ch-verified" aria-label="Verified" />}
                          <time>{listTime(c.last_message_at || c.created_at)}</time>
                        </span>
                        <span className="ch-row-about">
                          {ABOUT_LABEL[c.about.type] || 'Chat'} · {c.about.title}
                        </span>
                        <span className="ch-row-last">
                          {mine && 'You: '}
                          {preview}
                          {c.muted && <BellOff size={13} aria-label="Muted" />}
                          {c.unread_count > 0 && <b className="ch-count">{c.unread_count > 99 ? '99+' : c.unread_count}</b>}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>

      {/* ================= Chat ================= */}
      <div className="ch-thread" aria-label="Chat">
        {!open ? (
          <div className="ch-placeholder">
            <MessageSquare size={40} aria-hidden="true" />
            <strong>Pick a chat</strong>
            <p>Your conversations with shops, artisans and customers stay here, with the item or request they are about.</p>
          </div>
        ) : !conv ? (
          <div className="ch-placeholder" role="status">
            <Loader2 size={28} className="ch-spin" aria-hidden="true" />
          </div>
        ) : (
          <>
            <header className="ch-thread-head">
              <button type="button" className="ch-icon-btn ch-back" onClick={() => setSelectedId(null)} aria-label="Back to messages">
                <ArrowLeft size={20} />
              </button>
              <Avatar person={conv.other} size={40} />
              <div className="ch-thread-who">
                <strong>
                  {conv.other.name}
                  {conv.other.verified && <BadgeCheck size={15} className="ch-verified" aria-label="Verified" />}
                </strong>
                <span>
                  {conv.other.online
                    ? 'Online'
                    : conv.other.last_seen_at
                      ? `Last seen ${listTime(conv.other.last_seen_at)}`
                      : conv.my_role === 'BUYER'
                        ? conv.other.role === 'ARTISAN'
                          ? 'Artisan'
                          : 'Vendor'
                        : 'Customer'}
                </span>
              </div>
              <div className="ch-menu-wrap">
                <button type="button" className="ch-icon-btn" onClick={() => setMenuOpen(o => !o)} aria-label="Chat options" aria-expanded={menuOpen}>
                  <MoreVertical size={20} />
                </button>
                {menuOpen && (
                  <div className="ch-menu" role="menu">
                    <button type="button" role="menuitem" onClick={() => patchConv({ muted: !conv.muted }, conv.muted ? 'Notifications are on for this chat.' : 'This chat is muted.')}>
                      {conv.muted ? <Bell size={16} /> : <BellOff size={16} />} {conv.muted ? 'Unmute' : 'Mute'}
                    </button>
                    <button type="button" role="menuitem" onClick={() => patchConv({ archived: !conv.archived }, conv.archived ? 'Moved back to your inbox.' : 'Chat archived.')}>
                      {conv.archived ? <ArchiveRestore size={16} /> : <Archive size={16} />} {conv.archived ? 'Unarchive' : 'Archive'}
                    </button>
                    <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); setBlockOpen(true); }}>
                      <Ban size={16} /> {conv.blocked ? 'Unblock' : 'Block'}
                    </button>
                    <button type="button" role="menuitem" className="is-danger" onClick={() => { setMenuOpen(false); setReportOpen(true); }}>
                      <Flag size={16} /> Report
                    </button>
                  </div>
                )}
              </div>
            </header>

            {/* What this chat is about */}
            <div className="ch-about">
              <span className="ch-about-img">
                {conv.about.image_url ? <img src={conv.about.image_url} alt="" /> : <MessageSquare size={18} aria-hidden="true" />}
              </span>
              <span className="ch-about-text">
                <small>{ABOUT_LABEL[conv.about.type] || 'About'}</small>
                <strong>{conv.about.title}</strong>
              </span>
              {(conv.about.price || conv.about.status) && (
                <span className="ch-about-side">
                  {conv.about.price ? <b>{naira(conv.about.price)}</b> : null}
                  {conv.about.status ? <em>{conv.about.status.replace(/_/g, ' ').toLowerCase()}</em> : null}
                </span>
              )}
            </div>

            <div className="ch-messages" ref={listRef} onScroll={onScroll}>
              {loadingOlder && (
                <p className="ch-older" role="status">
                  <Loader2 size={14} className="ch-spin" aria-hidden="true" /> Loading earlier messages
                </p>
              )}
              {firstContact && !safetyClosed && (
                <div className="ch-safety" role="note">
                  <ShieldCheck size={18} aria-hidden="true" />
                  <p>
                    <strong>Stay safe.</strong> Keep your chat and deal on ECLAT CONNECT, meet in a public place, and never pay a
                    deposit before you see the item or the work.
                  </p>
                  <button type="button" className="ch-icon-btn" onClick={() => setSafetyClosed(true)} aria-label="Close">
                    <X size={16} />
                  </button>
                </div>
              )}
              {loadingThread && !messages.length ? (
                <p className="ch-older" role="status">
                  <Loader2 size={16} className="ch-spin" aria-hidden="true" /> Loading the chat
                </p>
              ) : !messages.length ? (
                <p className="ch-start">
                  Say hello to {conv.other.name.split(' ')[0]} and ask about “{conv.about.title}”.
                </p>
              ) : (
                grouped.map(g => (
                  <React.Fragment key={g.day}>
                    <p className="ch-day">
                      <span>{g.day}</span>
                    </p>
                    {g.items.map(m => {
                      if (m.kind === 'SYSTEM') {
                        return (
                          <p key={m.id} className="ch-system">
                            {m.body}
                          </p>
                        );
                      }
                      const mine = m.sender_id === user?.id;
                      const failed = m.status === 'FAILED';
                      return (
                        <div key={m.id} className={`ch-msg ${mine ? 'is-mine' : 'is-theirs'}${failed ? ' is-failed' : ''}`}>
                          <div className="ch-bubble">
                            {m.files && m.files.length > 0 && (
                              <div className={`ch-photos n${Math.min(m.files.length, 4)}`}>
                                {m.files.slice(0, 5).map((f, i) => (
                                  <a key={i} href={f.url} target="_blank" rel="noopener noreferrer">
                                    <img src={f.url} alt={`Photo ${i + 1}`} loading="lazy" />
                                  </a>
                                ))}
                              </div>
                            )}
                            {m.kind === 'OFFER' && <p className="ch-offer-note">Offer (coming soon to the app)</p>}
                            {m.body && <p className="ch-text">{m.body}</p>}
                            <span className="ch-meta">
                              {time(m.created_at)}
                              {mine && <Ticks status={m.status} />}
                            </span>
                          </div>
                          {failed && (
                            <button type="button" className="ch-retry" onClick={() => sendMessage(undefined, m)}>
                              <RotateCw size={13} aria-hidden="true" /> Not sent. Tap to try again
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </React.Fragment>
                ))
              )}
            </div>

            {/* Composer */}
            {!canSend ? (
              <div className="ch-blocked">
                <Ban size={16} aria-hidden="true" />
                {conv.blocked ? (
                  <>
                    You blocked {conv.other.name}.{' '}
                    <button type="button" className="ch-link" onClick={() => setBlockOpen(true)}>
                      Unblock
                    </button>
                  </>
                ) : (
                  'You cannot reply to this chat.'
                )}
              </div>
            ) : (
              <div className="ch-compose">
                {offPlatform && (
                  <p className="ch-warn" role="note">
                    <ShieldAlert size={16} aria-hidden="true" />
                    Deals made outside ECLAT CONNECT are not covered by reviews or our support. Never pay before you see the item.
                  </p>
                )}
                {messages.length < 4 && !draft && !photos.length && (
                  <div className="ch-quick" aria-label="Quick replies">
                    {QUICK[conv.my_role].map(t => (
                      <button key={t} type="button" onClick={() => sendMessage(t)}>
                        {t}
                      </button>
                    ))}
                  </div>
                )}
                {photos.length > 0 && (
                  <div className="ch-attach">
                    {photos.map((p, i) => (
                      <span key={p.preview}>
                        <img src={p.preview} alt={`Photo ${i + 1}`} />
                        <button type="button" onClick={() => setPhotos(ps => ps.filter((_, j) => j !== i))} aria-label={`Remove photo ${i + 1}`}>
                          <X size={13} />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
                <form
                  className="ch-compose-row"
                  onSubmit={e => {
                    e.preventDefault();
                    sendMessage();
                  }}
                >
                  <button type="button" className="ch-icon-btn" onClick={() => fileRef.current?.click()} aria-label="Add photos" disabled={photos.length >= MAX_PHOTOS}>
                    <ImagePlus size={21} />
                  </button>
                  <input ref={fileRef} type="file" accept="image/*" multiple hidden onChange={e => addPhotos(e.target.files)} />
                  <textarea
                    ref={draftRef}
                    rows={1}
                    placeholder="Write a message"
                    aria-label="Message"
                    value={draft}
                    maxLength={2000}
                    onChange={e => {
                      setDraft(e.target.value);
                      e.target.style.height = 'auto';
                      e.target.style.height = `${Math.min(140, e.target.scrollHeight)}px`;
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Enter' && !e.shiftKey && window.matchMedia('(min-width: 760px)').matches) {
                        e.preventDefault();
                        sendMessage();
                      }
                    }}
                  />
                  <button type="submit" className="ch-send" disabled={sending || (!draft.trim() && !photos.length)} aria-label="Send">
                    <Send size={19} />
                  </button>
                </form>
              </div>
            )}
          </>
        )}
      </div>

      {reportOpen && conv && <ReportChat conversationId={conv.id} name={conv.other.name} onClose={() => setReportOpen(false)} onToast={onToast} />}
      {blockOpen && conv && (
        <Pop
          icon={<Ban size={22} />}
          tone="danger"
          title={conv.blocked ? `Unblock ${conv.other.name}?` : `Block ${conv.other.name}?`}
          sub={conv.blocked ? 'They will be able to message you again.' : 'They will not be able to message you. You can unblock them later.'}
          onClose={() => setBlockOpen(false)}
          footer={
            <>
              <button type="button" className="pp-btn pp-btn-quiet" onClick={() => setBlockOpen(false)}>
                Cancel
              </button>
              <button type="button" className="pp-btn pp-btn-danger" onClick={toggleBlock}>
                {conv.blocked ? 'Unblock' : 'Block'}
              </button>
            </>
          }
        >
          <span />
        </Pop>
      )}
    </section>
  );
};

/** Report a chat: the same reasons people see elsewhere, plus a short note */
const ReportChat: React.FC<{ conversationId: string; name: string; onClose: () => void; onToast: MessagesPageProps['onToast'] }> = ({
  conversationId,
  name,
  onClose,
  onToast,
}) => {
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (!reason) return;
    setBusy(true);
    try {
      await chatApi.report({ conversation_id: conversationId, reason: note.trim() ? `${reason}: ${note.trim()}` : reason });
      onToast('Thanks. Our team will look at this chat.', 'success');
      onClose();
    } catch (err) {
      onToast((err as Error)?.message || 'Could not send the report.', 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pop
      icon={<Flag size={22} />}
      tone="danger"
      title={`Report your chat with ${name}`}
      sub="Our team reads reported chats and acts on them. The other person is not told who reported them."
      onClose={onClose}
      footer={
        <>
          <button type="button" className="pp-btn pp-btn-quiet" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="pp-btn pp-btn-danger" onClick={submit} disabled={!reason || busy}>
            {busy ? 'Sending…' : 'Send report'}
          </button>
        </>
      }
    >
      <div className="ch-reasons" role="radiogroup" aria-label="Reason">
        {REPORT_REASONS.map(r => (
          <label key={r} className={reason === r ? 'is-on' : ''}>
            <input type="radio" name="ch-reason" checked={reason === r} onChange={() => setReason(r)} />
            {r}
          </label>
        ))}
      </div>
      <textarea className="ch-report-note" rows={3} placeholder="Anything else our team should know (optional)" value={note} onChange={e => setNote(e.target.value)} maxLength={500} />
    </Pop>
  );
};
