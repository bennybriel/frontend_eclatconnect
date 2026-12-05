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
