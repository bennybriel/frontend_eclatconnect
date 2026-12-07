import { request } from '../api/client';

/* Connect Points (CP): what the app reads and sends. Every number (points per action, daily caps,
   levels, streak bonuses, reward prices, what a point is worth) comes from the server, because
   management sets them. The endpoints are listed for the backend in docs/POINTS-BACKEND.md. */

export interface PointsLevel {
  /** e.g. NEWBIE, EXPLORER, REGULAR, INSIDER, ELITE, LEGEND */
  key: string;
  name: string;
  level: number;
  next_name?: string;
  /** 0 to 100 toward the next level */
  progress?: number;
  points_to_next?: number;
  perks?: string[];
}

export interface PointsStreak {
  days: number;
  best?: number;
  checked_in_today?: boolean;
  /** Points for today's check-in, when the server knows it */
  today_points?: number;
  /** "Day 7 bonus" */
  next_bonus_day?: number;
  next_bonus_points?: number;
}

export interface PointsMe {
  balance: number;
  lifetime?: number;
  /** Points waiting for a check (e.g. a review that is still being moderated) */
  pending?: number;
  level?: PointsLevel;
  streak?: PointsStreak;
  today?: { earned: number; cap?: number };
  campus?: string;
  league_rank?: number;
  /** The user's own invite code, for the invite link */
  invite_code?: string;
  /** Plain words from the server, e.g. "100 CP = ₦10 in marketplace credit" */
  value_note?: string;
}

export interface EarnWay {
  key: string;
  title: string;
  description?: string;
  points: number;
  /** "Up to 3 a day" */
  limit_note?: string;
  done?: boolean;
  /** Where the button goes: POST_REQUEST, BROWSE, MESSAGES, REVIEW, PROFILE, INVITE, CHECK_IN */
  action?: string;
}

export interface PointsEntry {
  id: string;
  points: number;
  reason: string;
  status?: 'CONFIRMED' | 'PENDING' | 'REVERSED';
  created_at?: string;
}

export interface Reward {
  id: string;
  title: string;
  description?: string;
  cost: number;
  /** CREDIT, BOOST, MERCH, VOUCHER, PERK */
  kind?: string;
  image_url?: string;
  stock?: number | null;
  min_level?: string;
  min_level_name?: string;
  available?: boolean;
  /** Why it cannot be taken right now, in plain words */
  unavailable_reason?: string;
}

export interface Redemption {
  id: string;
  reward_title: string;
  cost: number;
  status: 'PENDING' | 'FULFILLED' | 'REJECTED' | 'CANCELLED';
  note?: string;
  /** e.g. a voucher code, once fulfilled */
  code?: string;
  created_at?: string;
}

export interface LeagueRow {
  rank: number;
  name: string;
  campus?: string;
  level_name?: string;
  points: number;
  is_me?: boolean;
}

const list = <T,>(r: any): T[] => (Array.isArray(r) ? r : Array.isArray(r?.items) ? r.items : Array.isArray(r?.content) ? r.content : []);

export const pointsApi = {
  me: () => request<PointsMe>('/points/me'),
  ways: async () => list<EarnWay>(await request('/points/ways')),
  history: async (page = 0) => list<PointsEntry>(await request(`/points/history?page=${page}&size=20`)),
  checkIn: () => request<{ points: number; streak?: PointsStreak; balance?: number }>('/points/check-in', 'POST', {}),
  rewards: async () => list<Reward>(await request('/points/rewards')),
  redeem: (rewardId: string) => request<Redemption>('/points/redemptions', 'POST', { reward_id: rewardId }),
  redemptions: async () => list<Redemption>(await request('/points/redemptions')),
  league: async (period: 'week' | 'month', scope: 'campus' | 'all') =>
    list<LeagueRow>(await request(`/points/league?period=${period}&scope=${scope}`)),
};

/* Admin side */
export interface PointsRule {
  key: string;
  title: string;
  points: number;
  daily_cap?: number | null;
  active: boolean;
  note?: string;
}

export interface AdminRedemption extends Redemption {
  user_name?: string;
  user_email?: string;
  user_phone?: string;
}

export interface PointsSummary {
  issued_month?: number;
  redeemed_month?: number;
  outstanding?: number;
  active_earners_month?: number;
  pending_redemptions?: number;
}

export const adminPointsApi = {
  summary: () => request<PointsSummary>('/admin/points/summary'),
  rules: async () => list<PointsRule>(await request('/admin/points/rules')),
  saveRule: (key: string, body: Partial<PointsRule>) => request<PointsRule>(`/admin/points/rules/${encodeURIComponent(key)}`, 'PUT', body),
  rewards: async () => list<Reward>(await request('/admin/points/rewards')),
  addReward: (body: Partial<Reward>) => request<Reward>('/admin/points/rewards', 'POST', body),
  saveReward: (id: string, body: Partial<Reward> & { active?: boolean }) => request<Reward>(`/admin/points/rewards/${id}`, 'PUT', body),
  redemptions: async (status: string) => list<AdminRedemption>(await request(`/admin/points/redemptions?status=${status}`)),
  fulfil: (id: string, body: { code?: string; note?: string }) => request(`/admin/points/redemptions/${id}/fulfil`, 'POST', body),
  reject: (id: string, note: string) => request(`/admin/points/redemptions/${id}/reject`, 'POST', { note }),
  adjust: (body: { email: string; points: number; reason: string }) => request('/admin/points/adjust', 'POST', body),
};

/* Lets the header and account page refresh the balance after a check-in or a redemption */
export const POINTS_CHANGED = 'eclat:points-changed';
export const announcePointsChanged = () => window.dispatchEvent(new Event(POINTS_CHANGED));

export const cp = (n?: number) => `${Number(n || 0).toLocaleString()} CP`;
