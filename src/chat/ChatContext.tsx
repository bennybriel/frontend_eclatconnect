import { notificationPermission, showLocalNotification } from '../utils/notify';
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { chatApi } from './api';
import { StartChat } from './types';
import { onRealtime, setRealtimeToken } from './realtime';

/* Messaging for the whole app: the unread badge, and starting a chat from any "Chat now" button.

   Every deal happens inside ECLAT CONNECT: buyers and sellers talk here, never on WhatsApp.
   `openChat` is the one way in:
   - signed in: start (or reopen) the chat and open the Messages page;
   - not signed in: remember the chat, send them to sign in, and open it as soon as they are in;
   - the chat server not answering: say so plainly. */

const OPEN_CHAT_KEY = 'eclat_open_chat';
/** The chat a visitor asked for before signing in */
const CHAT_AFTER_SIGNIN_KEY = 'eclat_chat_after_signin';
/** Same key as PostRequestPage's RETURN_TO_KEY: where sign-in sends people back to */
const RETURN_TO_KEY = 'eclat_return_to';

type Navigate = (page: string) => void;
type Toast = (msg: string, type?: 'info' | 'success' | 'error') => void;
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
  /** Chat now: opens the chat, or sends a visitor to sign in first */
  openChat: (target: StartChat, opts?: { returnTo?: string; onToast?: Toast; onError?: (err: any) => void }) => Promise<void>;
  /** For Call and other signed-in-only actions: sends a visitor to sign in */
  requireSignIn: (opts?: { returnTo?: string; onToast?: Toast; message?: string }) => boolean;
  /** App registers its page navigation here so any button can move between pages */
  registerNavigator: (fn: Navigate, toast?: Toast) => void;
}

const ChatContext = createContext<ChatContextValue>({
  available: false,
  unread: 0,
  refreshUnread: () => {},
  startChat: async () => '',
  takePendingChat: () => null,
  setPendingChat: () => {},
  openChat: async () => {},
  requireSignIn: () => false,
  registerNavigator: () => {},
});

export const ChatProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, token } = useAuth();
  const [available, setAvailable] = useState<boolean | null>(null);
  const [unread, setUnread] = useState(0);
  const timer = useRef<number | null>(null);
  const navRef = useRef<Navigate | null>(null);
  const toastRef = useRef<Toast | null>(null);
  const registerNavigator = useCallback((fn: Navigate, toast?: Toast) => {
    navRef.current = fn;
    if (toast) toastRef.current = toast;
  }, []);

  const lastUnread = useRef<number | null>(null);
  const check = useCallback(async () => {
    if (!user) {
      setAvailable(false);
      setUnread(0);
      lastUnread.current = null;
      return;
    }
    try {
      const count = await chatApi.unreadCount();
      // A new message while the app is in the background: a phone notification, like WhatsApp
      const before = lastUnread.current;
      lastUnread.current = count;
      if (before != null && count > before && document.visibilityState !== 'visible') {
        const fresh = count - before;
        showLocalNotification({
          title: fresh === 1 ? 'New message' : `${fresh} new messages`,
          body: count === 1 ? 'Someone sent you a message on ECLAT CONNECT. Tap to reply.' : `You have ${count} unread messages. Tap to reply.`,
          url: '/messages',
          tag: 'eclat-chat',
          kind: 'message',
        });
      }
      setUnread(count);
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
    // In the background it still checks now and then, so a new message can raise a notification
    let ticks = 0;
    timer.current = window.setInterval(() => {
      ticks += 1;
      if (document.visibilityState === 'visible') check();
      else if (notificationPermission() === 'granted' && ticks % 4 === 0) check();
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

  const sendToSignIn = (returnTo: string | undefined, onToast: Toast | undefined, message: string) => {
    try {
      if (returnTo) sessionStorage.setItem(RETURN_TO_KEY, returnTo);
    } catch {
      // private browsing: they land on their home page after signing in
    }
    (onToast || toastRef.current)?.(message, 'info');
    navRef.current?.('Auth');
  };

  const requireSignIn: ChatContextValue['requireSignIn'] = (opts = {}) => {
    if (user) return true;
    sendToSignIn(opts.returnTo, opts.onToast, opts.message || 'Sign in or create a free account to contact sellers.');
    return false;
  };

  const openChat: ChatContextValue['openChat'] = async (target, opts = {}) => {
    if (!user) {
      try {
        sessionStorage.setItem(CHAT_AFTER_SIGNIN_KEY, JSON.stringify(target));
      } catch {
        // private browsing: they sign in, then tap Chat now again
      }
      sendToSignIn(opts.returnTo, opts.onToast, 'Sign in or create a free account to chat. Your chat opens right after.');
      return;
    }
    try {
      await startChat(target);
      navRef.current?.('Messages');
    } catch (err: any) {
      if (opts.onError) return opts.onError(err);
      const status = err?.status;
      (opts.onToast || toastRef.current)?.(
        status === 403
          ? err?.message || 'You cannot message this person.'
          : !status || status === 404 || status >= 500
          ? 'Chat is not available right now. Please try again in a few minutes.'
          : err?.message || 'Could not open the chat. Please try again.',
        'error'
      );
    }
  };

  // Live updates: connect while signed in; any chat event refreshes the unread badge at once
  useEffect(() => {
    setRealtimeToken(user ? token || localStorage.getItem('token') : null);
  }, [user, token]);
  useEffect(
    () =>
      onRealtime(ev => {
        if (ev.type.startsWith('message.') || ev.type === 'conversation.updated') check();
      }),
    [check]
  );

  // Tapping a phone notification while the app is open: go to the page it points to
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    const onMessage = (e: MessageEvent) => {
      if (e.data?.type !== 'navigate' || typeof e.data.url !== 'string') return;
      const url = new URL(e.data.url, window.location.origin);
      const chatId = url.searchParams.get('chat');
      if (chatId) setPendingChat(chatId);
      if (/^\/(messages|inbox|chat)\/?$/.test(url.pathname)) navRef.current?.('Messages');
      else navRef.current?.(url.pathname + url.search);
    };
    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A link from a WhatsApp or email alert (/messages?chat=ID): remember the chat, so it still
  // opens if the person has to sign in first
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('chat');
    if (id && /\/(messages|inbox|chat)\/?$/.test(window.location.pathname)) setPendingChat(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A visitor tapped Chat now, then signed in: open that chat straight away
  useEffect(() => {
    if (!user) return;
    let raw: string | null = null;
    try {
      raw = sessionStorage.getItem(CHAT_AFTER_SIGNIN_KEY);
      if (raw) sessionStorage.removeItem(CHAT_AFTER_SIGNIN_KEY);
    } catch {
      return;
    }
    if (!raw) return;
    let target: StartChat | null = null;
    try {
      target = JSON.parse(raw);
    } catch {
      return;
    }
    if (!target) return;
    chatApi
      .start(target)
      .then(conv => {
        setPendingChat(conv.id);
        navRef.current?.('Messages');
      })
      .catch(() => {
        // The chat could not start; they are back where they were and can tap Chat now again
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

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
    <ChatContext.Provider value={{ available, unread, refreshUnread: check, startChat, takePendingChat, setPendingChat, openChat, requireSignIn, registerNavigator }}>
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => useContext(ChatContext);
