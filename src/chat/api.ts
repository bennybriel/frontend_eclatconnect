import { request } from '../api/client';
import { shrinkPhoto } from '../utils/shrinkPhoto';
import { ChatFile, ChatMessage, Conversation, InboxTab, StartChat } from './types';

/* Every call the messaging screens make. Lists accept either a plain array or
   { items, next_cursor }, so the backend can add paging without breaking anything. */

type Paged<T> = { items: T[]; next_cursor?: string | null };

function paged<T>(res: unknown): Paged<T> {
  if (Array.isArray(res)) return { items: res as T[], next_cursor: null };
  const r = (res || {}) as Paged<T>;
  return { items: Array.isArray(r.items) ? r.items : [], next_cursor: r.next_cursor ?? null };
}

const qs = (params: Record<string, string | number | undefined | null>) => {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  });
  const s = p.toString();
  return s ? `?${s}` : '';
};

export const chatApi = {
  /** Total unread messages, for the badge */
  unreadCount: async (): Promise<number> => {
    const r = await request<{ count?: number; unread_count?: number } | number>('/conversations/unread-count');
    return typeof r === 'number' ? r : Number(r?.count ?? r?.unread_count ?? 0) || 0;
  },

  list: async (tab: InboxTab, q: string, cursor?: string | null) =>
    paged<Conversation>(await request(`/conversations${qs({ tab, q, cursor, limit: 30 })}`)),

  get: (id: string) => request<Conversation>(`/conversations/${encodeURIComponent(id)}`),

  /** Start a chat, or reopen the existing one about the same thing */
  start: (body: StartChat) => request<Conversation>('/conversations', 'POST', body),

  /** Newest first; pass `before` (a message id) for older pages, `after` for new ones */
  messages: async (id: string, opts: { before?: string; after?: string } = {}) =>
    paged<ChatMessage>(await request(`/conversations/${encodeURIComponent(id)}/messages${qs({ ...opts, limit: 40 })}`)),

  send: (id: string, body: { body?: string; files?: ChatFile[]; client_id: string }) =>
    request<ChatMessage>(`/conversations/${encodeURIComponent(id)}/messages`, 'POST', body),

  markRead: (id: string, upToMessageId: string) =>
    request(`/conversations/${encodeURIComponent(id)}/read`, 'POST', { up_to_message_id: upToMessageId }),

  update: (id: string, body: { muted?: boolean; archived?: boolean }) =>
    request<Conversation>(`/conversations/${encodeURIComponent(id)}`, 'PATCH', body),

  block: (userId: string) => request(`/users/${encodeURIComponent(userId)}/block`, 'POST'),
  unblock: (userId: string) => request(`/users/${encodeURIComponent(userId)}/block`, 'DELETE'),

  report: (body: { conversation_id: string; message_id?: string; reason: string }) => request('/chat-reports', 'POST', body),

  /** Photos go through the existing upload first; the message carries their URLs */
  upload: async (file: File): Promise<ChatFile> => {
    const small = await shrinkPhoto(file);
    const form = new FormData();
    form.append('file', small);
    const res = await request<{ url: string }>('/media/upload', 'POST', form, true);
    return { url: res.url, type: small.type };
  },
};

/** A 404 or 501 means the backend has no messaging yet: hide the feature, keep the site working */
export const isNotBuilt = (err: unknown) => {
  const e = err as { status?: number; message?: string };
  return e?.status === 404 || e?.status === 501 || /\b(404|501)\b|not found/i.test(String(e?.message || ''));
};
