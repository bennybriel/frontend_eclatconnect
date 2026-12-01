import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { chatApi } from './api';
import { StartChat } from './types';

/* Messaging for the whole app: whether the backend has it yet, the unread badge,
   and starting a chat from any "Message" button.

   Until the backend answers /conversations/unread-count, `available` stays false:
   no Message buttons or Messages links appear, and the site works exactly as before. */

const OPEN_CHAT_KEY = 'eclat_open_chat';
const POLL_MS = 30000;

interface ChatContextValue {
  /** null while checking, then true or false */
  available: boolean | null;
  unread: number;
  refreshUnread: () => void;
  /** Start (or reopen) a chat and remember it so the Messages page opens it */
  startChat: (target: StartChat) => Promise<string>;
  /** The chat the Messages page should open first, read once */
  takePendingChat: () => string | null;
  setPendingChat: (id: string) => void;
}

const ChatContext = createContext<ChatContextValue>({
  available: false,
  unread: 0,
  refreshUnread: () => {},
  startChat: async () => '',
  takePendingChat: () => null,
  setPendingChat: () => {},
});

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [available, setAvailable] = useState<boolean | null>(null);
  const [unread, setUnread] = useState(0);
  const timer = useRef<number | null>(null);

  const check = useCallback(async () => {
    if (!user) {
      setAvailable(false);
      setUnread(0);
      return;
    }
    try {
      setUnread(await chatApi.unreadCount());
      setAvailable(true);
    } catch (err) {
      const status = (err as { status?: number })?.status;
      // A server hiccup keeps the last known state; anything else means not built (yet)
      if (status && status >= 500) return;
      setAvailable(false);
    }
  }, [user]);

  useEffect(() => {
    check();
    if (timer.current) window.clearInterval(timer.current);
    if (!user) return;
    timer.current = window.setInterval(() => {
      if (document.visibilityState === 'visible') check();
    }, POLL_MS);
    const onFocus = () => check();
    window.addEventListener('focus', onFocus);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
      window.removeEventListener('focus', onFocus);
    };
  }, [user, check]);

  const setPendingChat = (id: string) => {
    try {
      sessionStorage.setItem(OPEN_CHAT_KEY, id);
    } catch {
      // private browsing: the inbox opens without a chat selected
    }
  };

  const startChat = async (target: StartChat) => {
    const conv = await chatApi.start(target);
    setPendingChat(conv.id);
    return conv.id;
  };

  const takePendingChat = () => {
    try {
      const id = sessionStorage.getItem(OPEN_CHAT_KEY);
      if (id) sessionStorage.removeItem(OPEN_CHAT_KEY);
      return id;
    } catch {
      return null;
    }
  };

  return (
    <ChatContext.Provider value={{ available, unread, refreshUnread: check, startChat, takePendingChat, setPendingChat }}>
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => useContext(ChatContext);
