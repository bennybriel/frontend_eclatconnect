import React, { useState } from 'react';
import { MessageCircle, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChat } from './ChatContext';
import { useCall } from '../call/CallContext';
import { chatTargetFor, chatWho, isOwnItem } from './target';
import { StartChat } from './types';
import { trackContact } from '../utils/leads';
import './chatCta.css';

/* The contact action everywhere in the marketplace: "Chat now" opens the in-app chat.
   Every deal happens inside ECLAT CONNECT, so there is no WhatsApp button and no phone number.
   Call is a small icon beside it that starts an in-app voice call. Both need an account:
   visitors are sent to sign in (and their chat opens right after). */

interface ChatCtaProps {
  /** The listing, provider or pre-owned item being contacted */
  item: any;
  /** Overrides the chat target (for example a quote) */
  target?: StartChat;
  /** "compact" for cards: Chat now plus a call icon. "full" for the item pop-up. */
  variant?: 'compact' | 'full';
  label?: string;
  /** The page to come back to after signing in */
  returnTo?: string;
  onToast?: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const ChatCta: React.FC<ChatCtaProps> = ({ item, target, variant = 'compact', label, returnTo, onToast }) => {
  const { user } = useAuth();
  const { openChat } = useChat();
  const { callAbout } = useCall();
  const [busy, setBusy] = useState(false);

  if (!item || isOwnItem(item, user?.id)) return null;

  const title: string = item.name || item.title || 'this listing';
  const who = chatWho(item);
  const text = label || (variant === 'full' ? `Chat with the ${who}` : 'Chat now');

  const chat = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    trackContact(item, 'CHAT');
    try {
      await openChat(target || chatTargetFor(item), { returnTo, onToast });
    } finally {
      setBusy(false);
    }
  };

  const call = (e: React.MouseEvent) => {
    e.stopPropagation();
    trackContact(item, 'CALL');
    callAbout(target || chatTargetFor(item), { returnTo });
  };

  return (
    <div className={`cta-chat is-${variant}`} onClick={e => e.stopPropagation()}>
      <button type="button" className="cta-chat-main" onClick={chat} disabled={busy} aria-busy={busy}>
        <MessageCircle size={variant === 'full' ? 19 : 16} strokeWidth={2.2} aria-hidden="true" />
        <span className="cta-chat-text">{busy ? 'Opening chat…' : text}</span>
        {/* Small home-page cards on phones show this one word instead */}
        <span className="cta-chat-short" aria-hidden="true">{busy ? '…' : 'Chat'}</span>
      </button>
      <button
        type="button"
        className="cta-chat-call"
        onClick={call}
        aria-label={`Voice call the ${who} about ${title} in the app`}
        title={user ? 'Voice call in the app' : 'Sign in to call'}
      >
        <Phone size={variant === 'full' ? 18 : 16} strokeWidth={2.2} aria-hidden="true" />
        {variant === 'full' && <span>Call</span>}
      </button>
    </div>
  );
};
