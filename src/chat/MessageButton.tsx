import React, { useState } from 'react';
import { MessageSquare } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useChat } from './ChatContext';
import { StartChat } from './types';
import { RETURN_TO_KEY } from '../pages/PostRequestPage';

/* "Message" button: starts (or reopens) a chat about this listing, provider or quote
   and opens it. Shows nothing until the backend has messaging, so WhatsApp and Call
   stay the way to reach people until then. */

interface MessageButtonProps {
  target: StartChat;
  onNavigate: (page: string) => void;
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
  onNavigate,
  onToast,
  label = 'Message',
  className = 'ch-msg-btn',
  returnTo,
  hidden,
}) => {
  const { user } = useAuth();
  const { available, startChat } = useChat();
  const [busy, setBusy] = useState(false);

  // Only once the backend has messaging (checked after sign-in); visitors keep Call and WhatsApp
  if (hidden || available !== true) return null;

  const go = async () => {
    if (!user) {
      try {
        if (returnTo) sessionStorage.setItem(RETURN_TO_KEY, returnTo);
      } catch {
        // private browsing
      }
      onToast?.('Sign in to send a message.', 'info');
      onNavigate('Auth');
      return;
    }
    setBusy(true);
    try {
      await startChat(target);
      onNavigate('Messages');
    } catch (err: any) {
      onToast?.(err?.message || 'Could not open the chat. Please try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className={className} onClick={go} disabled={busy}>
      <MessageSquare size={17} aria-hidden="true" /> {busy ? 'Opening…' : label}
    </button>
  );
};
