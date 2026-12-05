import React, { useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { useChat } from './ChatContext';
import { StartChat } from './types';

/* A chat button for a specific target (for example a quote): starts or reopens that chat
   and opens it. Visitors are sent to sign in first, and the chat opens right after.
   Always shown: every deal happens in the app's chat. */

interface MessageButtonProps {
  target: StartChat;
  /** Kept for callers that pass it; navigation goes through the chat context */
  onNavigate?: (page: string) => void;
  onToast?: (msg: string, type?: 'info' | 'success' | 'error') => void;
  label?: string;
  className?: string;
  /** The page to come back to after signing in */
  returnTo?: string;
  /** Hide for the owner of the item */
  hidden?: boolean;
}

export const MessageButton: React.FC<MessageButtonProps> = ({
  target,
  onToast,
  label = 'Chat now',
  className = 'ch-msg-btn',
  returnTo,
  hidden,
}) => {
  const { openChat } = useChat();
  const [busy, setBusy] = useState(false);

  if (hidden) return null;

  const go = async () => {
    setBusy(true);
    try {
      await openChat(target, { returnTo, onToast });
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className={className} onClick={go} disabled={busy}>
      <MessageCircle size={17} aria-hidden="true" /> {busy ? 'Opening chat…' : label}
    </button>
  );
};
