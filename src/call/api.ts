import { request } from '../api/client';

/* In-app voice calls: the calls the frontend makes. The full contract is in docs/CALLS-BACKEND.md.
   The voice itself goes browser to browser (WebRTC); the backend only rings, relays the
   connection setup ("signals") and records how the call went. */

export type CallStatus = 'RINGING' | 'ACCEPTED' | 'ENDED' | 'DECLINED' | 'MISSED' | 'CANCELLED' | 'FAILED';

export interface CallPerson {
  user_id: string;
  name: string;
  image_url?: string | null;
}

export interface Call {
  id: string;
  conversation_id: string;
  status: CallStatus;
  caller: CallPerson;
  callee: CallPerson;
  /** What the chat is about, shown on the call screen */
  about_title?: string | null;
  created_at: string;
  answered_at?: string | null;
  /** STUN/TURN servers for this call (TURN credentials are short-lived) */
  ice_servers?: RTCIceServer[];
}

export interface CallSignal {
  seq: number;
  from_user_id: string;
  type: 'offer' | 'answer' | 'ice';
  data: any;
}

const enc = encodeURIComponent;

export const callApi = {
  /** Start a call in a chat. 409 BUSY if the other person is on another call; 403 if blocked. */
  start: (conversationId: string) => request<Call>('/calls', 'POST', { conversation_id: conversationId }),
  /** My ringing or ongoing call, or null. Polled when there is no live connection. */
  active: async (): Promise<Call | null> => {
    const r = await request<Call | null | { call: Call | null }>('/calls/active');
    if (!r) return null;
    return 'call' in (r as any) ? (r as any).call : (r as Call);
  },
  get: (id: string) => request<Call>(`/calls/${enc(id)}`),
  answer: (id: string) => request<Call>(`/calls/${enc(id)}/answer`, 'POST'),
  decline: (id: string) => request<Call>(`/calls/${enc(id)}/decline`, 'POST'),
  /** Hang up (either side) or cancel before it is answered */
  end: (id: string, reason: 'HANGUP' | 'CANCEL' | 'FAILED' = 'HANGUP') => request<Call>(`/calls/${enc(id)}/end`, 'POST', { reason }),
  signal: (id: string, type: CallSignal['type'], data: any) => request(`/calls/${enc(id)}/signals`, 'POST', { type, data }),
  signals: async (id: string, after: number): Promise<CallSignal[]> => {
    const r = await request<CallSignal[] | { items: CallSignal[] }>(`/calls/${enc(id)}/signals?after=${after}`);
    return Array.isArray(r) ? r : r?.items || [];
  },
};

/** Free public STUN, used only if the backend sends no servers (calls on mobile data usually also need TURN) */
export const FALLBACK_ICE: RTCIceServer[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];

/**
 * Makes the backend's STUN/TURN list acceptable to every browser. Chrome forgives small mistakes
 * that Firefox and Safari refuse outright (the call then fails before it starts):
 * - "stun:host?transport=udp": Firefox throws, so the "?..." is removed from STUN addresses;
 * - a TURN server without username or credential: Firefox and Safari throw, so it is dropped;
 * - the old "url" field instead of "urls", or a single string: both are turned into a list.
 */
export function safeIceServers(list: unknown): RTCIceServer[] {
  if (!Array.isArray(list)) return FALLBACK_ICE;
  const out: RTCIceServer[] = [];
  for (const raw of list as any[]) {
    if (!raw || typeof raw !== 'object') continue;
    const given = raw.urls ?? raw.url;
    const urls = (Array.isArray(given) ? given : [given])
      .filter((u: unknown): u is string => typeof u === 'string' && /^(stuns?|turns?):/i.test(u.trim()))
      .map((u: string) => (/^stuns?:/i.test(u.trim()) ? u.trim().split('?')[0] : u.trim()));
    const stun = urls.filter((u: string) => /^stuns?:/i.test(u));
    const turn = urls.filter((u: string) => /^turns?:/i.test(u));
    if (stun.length) out.push({ urls: stun });
    if (turn.length && raw.username && raw.credential) out.push({ urls: turn, username: String(raw.username), credential: String(raw.credential) });
  }
  return out.length ? out : FALLBACK_ICE;
}
