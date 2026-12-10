import React, { useState } from 'react';
import { NotificationItem, Provider } from '../types';
import { request } from '../api/client';
import { useAuth } from '../context/AuthContext';
import {
  AlertTriangle,
  ArrowRight,
  BadgeCheck,
  Bell,
  Check,
  CheckCheck,
  Coins,
  ChevronRight,
  LayoutDashboard,
  Mail,
  Megaphone,
  MessageSquareQuote,
  PauseCircle,
  Pin,
  PlayCircle,
  Send,
  Settings,
  Sparkles,
  Star,
} from 'lucide-react';
import { daysLeft, needsCompletion, requiredItems } from '../utils/providerProgress';
import { ApEmpty, ApHead, ApTabs } from '../components/AccountShell';
import { dayGroup, timeAgo } from '../utils/time';
import { FlowBrand } from '../components/FlowBrand';
import { PhoneAlertsCard } from '../components/PhoneAlertsCard';
import '../styles/flows.css';

interface NotificationsPageProps {
  notifications: NotificationItem[];
  /** The signed-in vendor's or artisan's profile, for the pinned "Finish your profile" item */
  provider?: Provider | null;
  onRefresh: () => void;
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export const NotificationsPage: React.FC<NotificationsPageProps> = ({
  notifications,
  provider = null,
  onRefresh,
  onNavigate,
  onToast,
}) => {
  const { user, isAdmin, isVendor } = useAuth();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const handleMarkRead = async (id: string) => {
    try {
      await request(`/me/notifications/${id}/read`, 'PATCH');
      onRefresh();
    } catch (err: any) {
      onToast(err.message, 'error');
    }
  };

  const handleMarkAllRead = async () => {
    const unread = notifications.filter(n => !n.read_at);
    // Mark all unread notifications in parallel instead of one after another
    await Promise.all(
      unread.map(item => request(`/me/notifications/${item.id}/read`, 'PATCH').catch(() => null))
    );
    onToast('All notifications marked as read', 'success');
    onRefresh();
  };

  const unreadCount = notifications.filter(n => !n.read_at).length;

  const handleActionClick = (n: NotificationItem) => {
    if (!n.read_at) {
      handleMarkRead(n.id);
    }
    if (n.link_type === 'REQUEST') {
      onNavigate('Requests');
    } else if (n.link_type === 'RESPONSE') {
      onNavigate('Responses');
    } else if (n.link_type === 'MESSAGE') {
      onNavigate('Messages');
    } else if (n.link_type === 'PROVIDER') {
      // A vendor's or artisan's own profile updates open their dashboard
      onNavigate(isVendor ? 'Vendor Workspace' : 'Businesses');
    } else if (n.link_type === 'POINTS' || n.link_type === 'REDEMPTION' || /POINTS|REDEMPTION|STREAK/.test(String(n.event_key || '').toUpperCase())) {
      onNavigate('Rewards');
    } else if (n.link_type === 'REVIEW') {
      onNavigate('My Reviews');
    } else {
      onNavigate('Account');
    }
  };

  /** What kind of update this is, for its icon and label */
  const kindOf = (eventKey?: string): { key: string; label: string; icon: React.ReactNode } => {
    const k = String(eventKey || '').toUpperCase();
    // Onboarding: the 14-day profile deadline
    if (k.includes('MORE_INFO') || k.includes('NEEDS_FIX')) return { key: 'alert', label: 'Action needed', icon: <AlertTriangle size={20} /> };
    if (k.includes('FINAL_WARNING')) return { key: 'alert', label: 'Final notice', icon: <AlertTriangle size={20} /> };
    if (k.includes('PROFILE_REMINDER')) return { key: 'alert', label: 'Finish your profile', icon: <AlertTriangle size={20} /> };
    if (k.includes('SUSPENDED')) return { key: 'alert', label: 'Account suspended', icon: <PauseCircle size={20} /> };
    if (k.includes('EMAIL_NOT_CONFIRMED') || k.includes('VERIFY_EMAIL')) return { key: 'alert', label: 'Confirm your email', icon: <Mail size={20} /> };
    if (k.includes('PROFILE_SUBMITTED')) return { key: 'welcome', label: 'Submitted for review', icon: <Send size={20} /> };
    if (k.includes('REACTIVATED')) return { key: 'approved', label: 'Account active again', icon: <PlayCircle size={20} /> };
    // Connect Points and deal confirmations
    if (k.includes('POINTS') || k.startsWith('DEAL_') || k.includes('REDEMPTION') || k.includes('STREAK')) return { key: 'approved', label: 'Connect Points', icon: <Coins size={20} /> };
    if (k.startsWith('CHAT_')) return { key: 'quote', label: 'New message', icon: <MessageSquareQuote size={20} /> };
    if (k.includes('RESPONSE')) return { key: 'quote', label: 'New quote', icon: <MessageSquareQuote size={20} /> };
    if (k.includes('APPROVED') || k.includes('ACTIVATED')) return { key: 'approved', label: 'Approved', icon: <BadgeCheck size={20} /> };
    if (k.includes('REVIEW')) return { key: 'review', label: 'Review', icon: <Star size={20} /> };
    if (k.includes('WELCOME')) return { key: 'welcome', label: 'Welcome', icon: <Sparkles size={20} /> };
    if (k.includes('REQUEST')) return { key: 'request', label: 'Request update', icon: <Megaphone size={20} /> };
    return { key: 'other', label: 'Update', icon: <Bell size={20} /> };
  };

  const linkText = (t?: string) =>
    t === 'MESSAGE'
      ? 'Open chat'
      : t === 'REQUEST'
      ? 'View request'
      : t === 'RESPONSE'
        ? 'View quotes'
        : t === 'POINTS' || t === 'REDEMPTION'
        ? 'See my points'
        : t === 'PROVIDER'
          ? isVendor
            ? 'Open my dashboard'
            : 'View provider'
          : t === 'REVIEW'
            ? 'View reviews'
            : 'Open';

  if (!user) {
    const samples = [
      { icon: <MessageSquareQuote size={18} />, title: 'New quote on your request', text: 'A provider replied with a price' },
      { icon: <BadgeCheck size={18} />, title: 'Your profile was approved', text: 'You can now be found by customers' },
      { icon: <Star size={18} />, title: 'You got a new review', text: 'See what a customer said' },
    ];
    return (
      <section className="fl" aria-labelledby="fl-notif-title">
        <div className="fl-gate">
          <FlowBrand
            kicker="Stay in the loop"
            title={
              <>
                Never miss a <span className="fl-script">reply.</span>
              </>
            }
            photo={false}
          >
            <ul className="fl-samples" aria-label="Examples of notifications">
              {samples.map((s, i) => (
                <li key={s.title} className="fl-sample" style={{ '--fl-i': i } as React.CSSProperties}>
                  <span className="fl-sample-icon" aria-hidden="true">{s.icon}</span>
                  <div>
                    <strong>{s.title}</strong>
                    <span>{s.text}</span>
                  </div>
                </li>
              ))}
            </ul>
          </FlowBrand>

          <div className="fl-main">
            <div className="fl-main-inner">
              <span className="fl-bell" aria-hidden="true">
                <Bell size={34} />
                <span className="fl-bell-dot" />
              </span>
              <h1 className="fl-title" id="fl-notif-title">Sign in to see your notifications</h1>
              <p className="fl-sub">
                Quotes on your requests, replies from providers and updates to your profile all show up here.
              </p>
              <div className="fl-actions">
                <button type="button" className="fl-btn fl-btn-lime fl-btn-block" onClick={() => onNavigate('Auth')}>
                  Sign in <ArrowRight size={18} />
                </button>
                <button type="button" className="fl-btn fl-btn-outline fl-btn-block" onClick={() => onNavigate('Auth')}>
                  Create a free account
                </button>
              </div>
              <p className="fl-legal">
                Just looking?{' '}
                <button type="button" className="fl-link" onClick={() => onNavigate('Home')}>
                  Browse the marketplace
                </button>
              </p>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const isUserAdmin = isAdmin || user?.role === 'ADMIN' || user?.role === 'ADMINISTRATOR';
  const isUserProvider = isVendor || user?.role === 'VENDOR' || user?.role === 'ARTISAN';
  const shown = filter === 'unread' ? notifications.filter(n => !n.read_at) : notifications;
  const sorted = [...shown].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  const days = (['Today', 'This week', 'Earlier'] as const)
    .map(d => ({ day: d, items: sorted.filter(n => dayGroup(n.created_at) === d) }))
    .filter(g => g.items.length);

  // Pinned while a vendor's or artisan's profile is incomplete: it stays until it is done
  const pinned = (() => {
    if (!isUserProvider || !provider || !needsCompletion(provider, user)) return null;
    const missing = requiredItems(provider, user, provider.type === 'PROFESSIONAL').filter(r => !r.done);
    const left = daysLeft(provider);
    return (
      <div className="ap-card ap-notes ap-pinned">
        <div className="ap-note is-unread">
          <button type="button" className="ap-note-main" onClick={() => onNavigate('Vendor Workspace')}>
            <span className="ap-note-icon is-alert" aria-hidden="true">
              <AlertTriangle size={20} />
            </span>
            <span className="ap-note-text">
              <span className="ap-note-kind">
                <Pin size={12} aria-hidden="true" /> Pinned · Finish your profile
              </span>
              <span className="ap-note-msg">
                {missing.length} item{missing.length === 1 ? '' : 's'} still needed before our team can review your profile
                {left !== null ? `. ${left} day${left === 1 ? '' : 's'} left before your account is suspended.` : '.'}
              </span>
              <span className="ap-note-foot">
                <span className="ap-note-link">
                  Finish my profile <ChevronRight size={14} aria-hidden="true" />
                </span>
              </span>
            </span>
          </button>
        </div>
      </div>
    );
  })();

  let emptyDescription = 'You will get an update here when providers reply to your requests.';
  if (isUserAdmin) emptyDescription = 'You will get updates about provider applications, reports and activity on the platform.';
  else if (isUserProvider) emptyDescription = 'You will get updates about customer requests, enquiries and your listings.';

  return (
    <section className="ap" aria-labelledby="ap-title">
      <ApHead
        icon={<Bell size={26} />}
        title="Notifications"
        sub="Quotes on your requests, replies from providers and updates to your account."
        onBack={() => onNavigate('Account')}
        actions={
          <>
            {unreadCount > 0 && (
              <button type="button" className="ap-btn ap-btn-lime" onClick={handleMarkAllRead}>
                <CheckCheck size={17} aria-hidden="true" /> Mark all as read
              </button>
            )}
            {isAdmin && (
              <button type="button" className="ap-btn ap-btn-ghost" onClick={() => onNavigate('Admin')}>
                <Settings size={16} aria-hidden="true" /> Manage messages
              </button>
            )}
          </>
        }
      />

      <PhoneAlertsCard onToast={onToast} />

      {notifications.length > 0 && (
        <div className="ap-toolbar">
          <ApTabs<'all' | 'unread'>
            label="Show"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'All', count: notifications.length },
              { value: 'unread', label: 'Unread', count: unreadCount },
            ]}
          />
        </div>
      )}

      {pinned}

      {notifications.length === 0 ? (
        <ApEmpty icon={<Bell size={30} />} title="No notifications yet" text={emptyDescription}>
          {isUserAdmin ? (
            <button type="button" className="ap-btn ap-btn-lime" onClick={() => onNavigate('Admin')}>
              <LayoutDashboard size={16} aria-hidden="true" /> Admin dashboard
            </button>
          ) : isUserProvider ? (
            <>
              <button type="button" className="ap-btn ap-btn-lime" onClick={() => onNavigate('Requests')}>
                See customer requests
              </button>
              <button type="button" className="ap-btn ap-btn-outline" onClick={() => onNavigate('Vendor Workspace')}>
                <LayoutDashboard size={16} aria-hidden="true" /> My dashboard
              </button>
            </>
          ) : (
            <>
              <button type="button" className="ap-btn ap-btn-lime" onClick={() => onNavigate('Post What I Need')}>
                Post what I need
              </button>
              <button type="button" className="ap-btn ap-btn-outline" onClick={() => onNavigate('Home')}>
                Browse the marketplace
              </button>
            </>
          )}
        </ApEmpty>
      ) : sorted.length === 0 ? (
        <ApEmpty icon={<CheckCheck size={30} />} title="You are all caught up" text="No unread notifications. New ones will show up here." />
      ) : (
        days.map(group => (
          <React.Fragment key={group.day}>
            <h2 className="ap-day">{group.day}</h2>
            <ul className="ap-card ap-notes">
              {group.items.map(n => {
                const kind = kindOf(n.event_key);
                const unread = !n.read_at;
                return (
                  <li key={n.id} className={`ap-note${unread ? ' is-unread' : ''}`}>
                    <button
                      type="button"
                      className="ap-note-main"
                      onClick={() => (n.link_type ? handleActionClick(n) : unread && handleMarkRead(n.id))}
                    >
                      <span className={`ap-note-icon is-${kind.key}`} aria-hidden="true">
                        {kind.icon}
                      </span>
                      <span className="ap-note-text">
                        <span className="ap-note-kind">{kind.label}</span>
                        <span className="ap-note-msg">{n.message}</span>
                        <span className="ap-note-foot">
                          <span>{timeAgo(n.created_at)}</span>
                          {n.link_type && (
                            <span className="ap-note-link">
                              {linkText(n.link_type)} <ChevronRight size={14} aria-hidden="true" />
                            </span>
                          )}
                        </span>
                      </span>
                      {unread && <span className="ap-dot" aria-label="Unread" />}
                    </button>
                    {unread && (
                      <button type="button" className="ap-note-read" onClick={() => handleMarkRead(n.id)} aria-label="Mark as read" title="Mark as read">
                        <Check size={18} aria-hidden="true" />
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </React.Fragment>
        ))
      )}
    </section>
  );
};
