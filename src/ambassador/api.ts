import { request } from '../api/client';

/* Ambassador programme: what the app reads and sends. The endpoints are listed for the backend in
   docs/AMBASSADOR-BACKEND.md. Every screen copes with an endpoint that is not built yet. */

export interface AmbassadorTier {
  /** e.g. STARTER, RISING, LEAD, ELITE: set by the team */
  key: string;
  name: string;
  level: number;
  next_name?: string;
  /** 0 to 100 toward the next tier */
  progress?: number;
  /** "8 more activated vendors" */
  next_requirement?: string;
}

export interface AmbassadorTotals {
  users_registered?: number;
  users_active?: number;
  vendors_registered?: number;
  vendors_activated?: number;
  vendors_live?: number;
  vendors_subscribed?: number;
  points?: number;
  earned?: number;
  paid?: number;
  owed?: number;
}

export interface AmbassadorPerk {
  name: string;
  eligible: boolean;
  received?: boolean;
  note?: string;
}

export interface AmbassadorMe {
  id: string;
  code: string;
  status?: 'ACTIVE' | 'PAUSED';
  area?: string;
  tier?: AmbassadorTier;
  joined_at?: string;
  rank?: number;
  month?: AmbassadorTotals;
  all_time?: AmbassadorTotals;
  perks?: AmbassadorPerk[];
}

export type ReferralStage =
  | 'REGISTERED'
  | 'EMAIL_CONFIRMED'
  | 'NEEDS_ACTIVATION'
  | 'PENDING_APPROVAL'
  | 'LIVE'
  | 'ACTIVE'
  | 'FIRST_DEAL'
  | 'QUALIFIED'
  | 'SUBSCRIBED'
  | 'INACTIVE';

export interface Referral {
  id: string;
  kind: 'USER' | 'VENDOR';
  name: string;
  joined_at?: string;
  stage: ReferralStage;
  items_with_photos?: number;
  replied_to_customer?: boolean;
  activation_requested?: boolean;
  points?: number;
}

export interface Visit {
  id: string;
  shop_name: string;
  area?: string;
  type?: 'BUSINESS' | 'ARTISAN';
  phone?: string;
  note?: string;
  created_at?: string;
}

export interface AmbassadorApplication {
  id: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'MORE_INFO';
  campus?: string;
  admin_note?: string;
  created_at?: string;
}

export interface LeaderRow {
  rank: number;
  name: string;
  area?: string;
  points: number;
  conversions?: number;
  is_me?: boolean;
}

const list = <T,>(r: any): T[] => (Array.isArray(r) ? r : Array.isArray(r?.items) ? r.items : Array.isArray(r?.content) ? r.content : []);

export const ambassadorApi = {
  me: () => request<AmbassadorMe>('/ambassador/me'),
  myApplication: () => request<AmbassadorApplication>('/ambassador/application'),
  apply: (body: Record<string, unknown>) => request<AmbassadorApplication>('/ambassador/application', 'POST', body),
  referrals: async (kind: 'USER' | 'VENDOR') => list<Referral>(await request(`/ambassador/referrals?kind=${kind}`)),
  requestActivation: (id: string, note: string) => request(`/ambassador/referrals/${id}/activation-request`, 'POST', { note }),
  visits: async () => list<Visit>(await request('/ambassador/visits')),
  addVisit: (v: Omit<Visit, 'id' | 'created_at'>) => request<Visit>('/ambassador/visits', 'POST', v),
  leaderboard: async (period: 'week' | 'month') => list<LeaderRow>(await request(`/ambassador/leaderboard?period=${period}`)),
};

/* What each stage means to an ambassador, and what to do next */
export const STAGE: Record<ReferralStage, { label: string; tone: 'wait' | 'act' | 'good' | 'done' | 'off'; next?: string }> = {
  REGISTERED: { label: 'Waiting for email confirmation', tone: 'act', next: 'Ask them to open their email and tap Confirm.' },
  EMAIL_CONFIRMED: { label: 'Email confirmed', tone: 'wait', next: 'Help them finish their profile and add items with photos.' },
  NEEDS_ACTIVATION: { label: 'Activation requested', tone: 'wait', next: 'Our team will call them to confirm, then activate.' },
  PENDING_APPROVAL: { label: 'Waiting for approval', tone: 'wait', next: 'Our team is reviewing the shop.' },
  LIVE: { label: 'Live', tone: 'good', next: 'Help them reply to their first customer.' },
  ACTIVE: { label: 'Active', tone: 'good', next: 'Encourage their first deal.' },
  FIRST_DEAL: { label: 'First deal done', tone: 'done' },
  QUALIFIED: { label: 'Qualified', tone: 'done' },
  SUBSCRIBED: { label: 'Subscribed', tone: 'done' },
  INACTIVE: { label: 'Inactive', tone: 'off', next: 'Check in with them.' },
};
