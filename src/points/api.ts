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
  /** Saves the streak once when a day is missed (used automatically) */
  protection_tokens?: number;
}

export interface PointsLimit {
  earned: number;
  cap?: number;
}

export interface PointsMe {
  balance: number;
  lifetime?: number;
  /** Points waiting for a check (e.g. a review that is still being moderated) */
  pending?: number;
  level?: PointsLevel;
  streak?: PointsStreak;
  /** Everyday and game points against the limits */
  today?: PointsLimit;
  week?: PointsLimit;
  month?: PointsLimit;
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
  /** Set when a vendor pays for the reward */
  sponsor_name?: string;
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

export interface PointsSettings {
  daily_cap?: number | null;
  weekly_cap?: number | null;
  monthly_cap?: number | null;
  value_note?: string;
  streak_protection_per_month?: number;
}

export interface SponsoredReward {
  id: string;
  title: string;
  description?: string;
  cost: number;
  stock?: number | null;
  status: 'PENDING' | 'LIVE' | 'DECLINED' | 'ENDED';
  admin_note?: string;
  redeemed_count?: number;
  provider_id?: string;
  provider_name?: string;
  created_at?: string;
}

export interface DealParty {
  name: string;
  email?: string;
  phone?: string;
  joined_at?: string;
  amount?: number;
  method?: string;
  proof_urls?: string[];
  note?: string;
  /** Deals this person confirmed in the last 30 days */
  deals_30d?: number;
  /** Earlier rejected claims */
  strikes?: number;
}

export interface DealCheck {
  id: string;
  conversation_id: string;
  about_title: string;
  buyer: DealParty;
  seller: DealParty;
  points?: number;
  /** 0 (fine) to 100 (very likely fake) */
  risk_score?: number;
  /** Plain words, e.g. "Amounts differ by 40%", "Same phone as the seller", "Proof photo used before" */
  reasons?: string[];
  status: 'REVIEW' | 'APPROVED' | 'REJECTED';
  created_at?: string;
  /** What the server found (each field optional; the admin screen shows what is sent) */
  evidence?: DealEvidence;
}

export interface DealEvidence {
  /** Both confirmations came from the same phone or browser (device_id) */
  same_device?: boolean;
  /** Both people use the same internet address most of the time */
  same_ip?: boolean;
  /** One invited the other (referral code) */
  referred_each_other?: boolean;
  /** Deals these same two people confirmed together in the last 90 days */
  pair_deals_90d?: number;
  /** The listing's price and how long it was up before the deal */
  listing_price?: number | null;
  listing_age_hours?: number | null;
  /** Oldest proof photo, in minutes before it was sent */
  oldest_photo_minutes?: number | null;
  /** A proof photo matches an earlier deal or a listing photo */
  photo_reused?: boolean;
  /** Both phone numbers confirmed by SMS or WhatsApp code */
  phones_verified?: boolean;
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
  dealChecks: async (status: string) => list<DealCheck>(await request(`/admin/points/deal-checks?status=${status}`)),
  approveDeal: (id: string, checks: { phoned_both?: boolean } = {}) => request(`/admin/points/deal-checks/${id}/approve`, 'POST', Object.keys(checks).length ? { checks } : {}),
  rejectDeal: (id: string, body: { note: string; strike: boolean }) => request(`/admin/points/deal-checks/${id}/reject`, 'POST', body),
  settings: () => request<PointsSettings>('/admin/points/settings'),
  saveSettings: (body: PointsSettings) => request<PointsSettings>('/admin/points/settings', 'PUT', body),
  sponsored: async (status: string) => list<SponsoredReward>(await request(`/admin/points/sponsored?status=${status}`)),
  approveSponsored: (id: string, cost: number) => request(`/admin/points/sponsored/${id}/approve`, 'POST', { cost }),
  declineSponsored: (id: string, note: string) => request(`/admin/points/sponsored/${id}/decline`, 'POST', { note }),
};

/* Vendor side: rewards a shop pays for, in exchange for being seen */
export const vendorPointsApi = {
  list: async () => list<SponsoredReward>(await request('/provider/sponsored-rewards')),
  add: (body: { title: string; description: string; cost: number; stock: number | null }) => request<SponsoredReward>('/provider/sponsored-rewards', 'POST', body),
  end: (id: string) => request(`/provider/sponsored-rewards/${id}/end`, 'POST', {}),
};

/* Lets the header and account page refresh the balance after a check-in or a redemption */
export const POINTS_CHANGED = 'eclat:points-changed';
export const announcePointsChanged = () => window.dispatchEvent(new Event(POINTS_CHANGED));

export const cp = (n?: number) => `${Number(n || 0).toLocaleString()} CP`;
