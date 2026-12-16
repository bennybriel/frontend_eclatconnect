/* In-app messaging: the shapes the frontend expects from the backend.
   The full contract (endpoints, fields, rules) is in docs/CHAT-BACKEND.md. */

/** What a conversation is about, so both people always know the context */
export type AboutType = 'LISTING' | 'REQUEST' | 'QUOTE' | 'PROVIDER' | 'ORDER';

export interface ChatAbout {
  type: AboutType;
  id: string;
  title: string;
  price?: number | null;
  image_url?: string | null;
  /** e.g. AVAILABLE, SOLD, OPEN, ACCEPTED */
  status?: string | null;
}

export interface ChatPerson {
  user_id: string;
  name: string;
  image_url?: string | null;
  role?: string;
  /** Set when the other person is a vendor or artisan */
  provider_id?: string | null;
  verified?: boolean;
  online?: boolean;
  last_seen_at?: string | null;
}

/** AUDIO is a voice note; CALL is a call record ("Voice call, 2 min", "Missed call") */
export type MessageKind = 'TEXT' | 'IMAGE' | 'FILE' | 'SYSTEM' | 'OFFER' | 'AUDIO' | 'CALL';
/** SENDING and FAILED exist only on this device, before the backend confirms */
export type MessageStatus = 'SENDING' | 'FAILED' | 'SENT' | 'DELIVERED' | 'READ';

export interface ChatFile {
  url: string;
  type?: string;
  width?: number;
  height?: number;
  /** Voice notes: length in seconds */
  duration?: number;
}

export interface ChatMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  kind: MessageKind;
  body?: string | null;
  files?: ChatFile[];
  created_at: string;
  status?: MessageStatus;
  /** Echo of the id the sender gave, so this device can match its pending copy */
  client_id?: string | null;
  /** OFFER messages: the price offered, when the server sends it */
  price?: number | null;
  /** CALL messages: how the call went */
  call?: { status: 'COMPLETED' | 'MISSED' | 'DECLINED' | 'CANCELLED' | 'FAILED'; duration_seconds?: number; caller_id?: string } | null;
}

export interface Conversation {
  id: string;
  about: ChatAbout;
  other: ChatPerson;
  /** BUYER when the signed-in person is the customer, SELLER when they are the provider */
  my_role: 'BUYER' | 'SELLER';
  last_message?: Pick<ChatMessage, 'body' | 'kind' | 'sender_id' | 'created_at'> | null;
  unread_count: number;
  muted?: boolean;
  archived?: boolean;
  /** The signed-in person blocked the other one */
  blocked?: boolean;
  /** The other person blocked the signed-in one: they cannot send */
  blocked_by_other?: boolean;
  created_at: string;
  last_message_at?: string | null;
  /** Missing when the server has no deal confirmation yet: the deal bar stays hidden */
  deal?: DealState | null;
}

/** "We completed this deal": both people confirm with proof, the server checks it, then
    gives Connect Points after a hold period (docs/POINTS-BACKEND.md section 3) */
export interface DealState {
  status: 'NONE' | 'I_CONFIRMED' | 'THEY_CONFIRMED' | 'CONFIRMED' | 'UNDER_REVIEW' | 'REJECTED';
  /** What the signed-in person gets (or got) for this deal */
  points?: number;
  /** HELD until the checks and the hold period are done; then RELEASED */
  points_status?: 'HELD' | 'RELEASED' | 'REVERSED';
  release_at?: string | null;
  confirmed_at?: string | null;
  /** Why it was rejected, in plain words */
  note?: string | null;
  /** How many deals these two have completed in this chat (deals can repeat; added 11 December) */
  deals_count?: number;
}

/** What each person sends when they confirm a deal */
export interface DealProof {
  amount: number;
  method: 'CASH' | 'TRANSFER' | 'POS';
  proof_urls: string[];
  note?: string;
  agreed: true;
  /** This phone's id (utils/deviceId): the server flags a deal confirmed by both sides from one phone */
  device_id?: string;
  /** When each proof photo was taken (the file's date) and whether it came straight from the camera */
  proof_meta?: { taken_at: string | null; minutes_old: number | null }[];
}

export type InboxTab = 'all' | 'unread' | 'buying' | 'selling' | 'archived';

/** Where a "Message" button starts a chat from */
export interface StartChat {
  about_type: AboutType;
  about_id: string;
  /** The provider being contacted (listing, provider page, quote) */
  provider_id?: string | null;
  /** The person being contacted when there is no provider (e.g. a pre-owned seller) */
  recipient_id?: string | null;
}
