import React, { useEffect, useMemo, useState } from 'react';
import { useChat } from '../../chat/ChatContext';
import { adminPointsApi } from '../../points/api';
import {
  BadgeCheck,
  BarChart3,
  EyeOff,
  Mail,
  Bell,
  Box,
  Briefcase,
  ChevronLeft,
  ClipboardList,
  PhoneCall,
  Hourglass,
  FileClock,
  Flag,
  FolderTree,
  Globe,
  KeyRound,
  ClipboardCheck,
  Crown,
  Sparkles,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageCircle,
  MessagesSquare,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  Store,
  Tag,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { Provider, User, Role, Permission, ActivityLog, WhatsAppLog, Category, Location } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { EclatLogo } from '../../components/EclatLogo';
import { collapseCopies } from '../../utils/primaryProvider';
import { isAdminRoleName, roleLabel, roleNamesOf } from '../../utils/userRoles';
import { AdminVendorApprovalsTab } from './AdminVendorApprovalsTab';
import { AdminUserRolesTab } from './AdminUserRolesTab';
import { AdminRolesPermissionsTab } from './AdminRolesPermissionsTab';
import { AdminActivityAuditTab } from './AdminActivityAuditTab';
import { AdminWhatsAppTab } from './AdminWhatsAppTab';
import { AdminReportsTab } from './AdminReportsTab';
import { AdminChatReportsTab } from './AdminChatReportsTab';
import { AdminContentTab } from './AdminContentTab';
import { AdminEmailTemplatesTab } from './AdminEmailTemplatesTab';
import { AdminAmbassadorsTab } from './AdminAmbassadorsTab';
import { AdminPointsTab } from './AdminPointsTab';
import { AdminActivityTab } from './AdminActivityTab';
import { AdminBackendTab } from './AdminBackendTab';
import { AdminTaxonomyTab } from './AdminTaxonomyTab';
import { AdminNotificationTemplatesTab } from './AdminNotificationTemplatesTab';
import { AdminBroadcastTab } from './AdminBroadcastTab';
import { AdminOverview } from './AdminOverview';
import { AdminCommunityTab } from './AdminCommunityTab';
import { AdminFollowUpTab } from './AdminFollowUpTab';
import { AdminSlowRequestsTab } from './AdminSlowRequestsTab';
import { followUps, loadReminderPrefs } from './followUps';
import { isDeleted } from './AccountActionDialog';
import '../../styles/vendor.css';
import '../../styles/admin.css';

interface AdminDashboardPageProps {
  overviewData: any;
  providers: Provider[];
  users: User[];
  /** The users list failed on the server */
  usersFailed?: boolean;
  roles: Role[];
  permissions: Permission[];
  activityLogs: ActivityLog[];
  whatsappLogs: WhatsAppLog[];
  reports: any[];
  /** The server answered 403 to this sign-in's admin requests */
  accessRefused?: boolean;
  categories: Category[];
  locations: Location[];
  unreadCount?: number;
  loading?: boolean;
  onRefresh: () => void;
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export type AdminTab =
  | 'overview'
  | 'approvals'
  | 'followups'
  | 'slowrequests'
  | 'users'
  | 'roles'
  | 'reports'
  | 'activity'
  | 'taxonomy'
  | 'notifications'
  | 'emails'
  | 'broadcasts'
  | 'whatsapp'
  | 'messages'
  | 'reviews'
  | 'ambassadors'
  | 'points'
  | 'community'
  | 'analytics'
  | 'backend';

const TITLE: Record<AdminTab, string> = {
  overview: 'Admin overview',
  approvals: 'Applications to review',
  followups: 'People to call',
  slowrequests: 'Requests taking too long',
  users: 'People and accounts',
  roles: 'Who can do what',
  reports: 'Reports from users',
  activity: 'History of changes',
  taxonomy: 'Categories and areas',
  notifications: 'Message wording',
  emails: 'Emails',
  broadcasts: 'Send an announcement',
  whatsapp: 'WhatsApp messages',
  messages: 'Reported chats',
  reviews: 'Hide a post or review',
  ambassadors: 'Ambassadors',
  points: 'Connect Points',
  community: 'Vendor community',
  analytics: 'Active users',
  backend: 'For the developer',
};

const SUB: Partial<Record<AdminTab, string>> = {
  approvals: 'New shops and artisans. Open one, check it, then approve it or ask them to fix something.',
  slowrequests: 'Requests that sellers replied to but are still open after some days. Ask the person what happened, on WhatsApp or in the app.',
  followups: 'People who signed up but have not finished their profile. Send them to your caller with one tap.',
  users: 'Everyone with an account. Tap Manage to change what someone can do, or to switch an account on or off.',
  roles: 'What customers, sellers and admins are each allowed to do.',
  reports: 'Things people told us look wrong. Check each one and decide what to do.',
  messages: 'Conversations flagged by users. Viewing a chat is recorded in the audit log.',
  activity: 'Every sign-in and change, with who did it and when.',
  taxonomy: 'The categories and areas people choose from.',
  notifications: 'The wording of messages the platform sends.',
  broadcasts: 'Send an announcement on the website and WhatsApp.',
  whatsapp: 'Messages the platform sent on WhatsApp, and a way to test them.',
  reviews: 'Take listings, requests and reviews off the marketplace. Every action is saved in the audit log.',
  emails: 'Preview the emails the platform sends, and send yourself a test.',
  ambassadors: 'Applications, ambassadors and their payouts, activation requests and the leaderboard.',
  community: 'Bring every vendor and artisan into the WhatsApp community, for help, ideas and announcements.',
  points: 'Points given and redeemed, deal checks, earning rules, the rewards catalogue and rewards to send.',
  analytics: 'Who uses ECLAT CONNECT, who comes back, and who needs a follow-up.',
  backend: 'For the developer: which server features are finished.',
};

const VALID_TABS: AdminTab[] = [
  'overview',
  'approvals',
  'followups',
  'slowrequests',
  'users',
  'roles',
  'reports',
  'activity',
  'taxonomy',
  'notifications',
  'emails',
  'broadcasts',
  'whatsapp',
  'messages',
  'reviews',
  'ambassadors',
  'points',
  'community',
  'analytics',
  'backend',
];

const readUrlTab = (): { tab: AdminTab; type: 'ALL' | 'BUSINESS' | 'PROFESSIONAL' } => {
  const params = new URLSearchParams(window.location.search);
  const rawTab = params.get('tab') as AdminTab | null;
  const rawType = (params.get('type') || '').toUpperCase();
  return {
    tab: rawTab && VALID_TABS.includes(rawTab) ? rawTab : 'overview',
    type: rawType === 'BUSINESS' || rawType === 'PROFESSIONAL' ? rawType : 'ALL',
  };
};

const writeUrlTab = (t: AdminTab, type: 'ALL' | 'BUSINESS' | 'PROFESSIONAL', replace = false) => {
  const params = new URLSearchParams();
  if (t !== 'overview') params.set('tab', t);
  if (t === 'approvals' && type !== 'ALL') params.set('type', type);
  const qs = params.toString();
  const next = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
  if (next !== window.location.pathname + window.location.search) {
    if (replace) window.history.replaceState(window.history.state, '', next);
    else window.history.pushState(window.history.state, '', next);
  }
};

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  overviewData,
  providers,
  users: allUsers,
  usersFailed = false,
  roles,
  permissions,
  activityLogs,
  whatsappLogs,
  reports,
  accessRefused = false,
  categories,
  locations,
  unreadCount = 0,
  loading = false,
  onRefresh,
  onNavigate,
  onToast,
}) => {
  const { user, logout } = useAuth();
  // This admin's own shop, if they run one: a one-tap switch to their vendor page
  // Accounts with an admin role, so their shops can be labelled (and hidden from the public if wanted)
  const adminIds = useMemo(() => new Set(allUsers.filter(u => roleNamesOf(u).some(isAdminRoleName)).map(u => u.id)), [allUsers]);
  const ownShop = useMemo(
    () => providers.find(p => (p as any).owner_id === user?.id && !['REJECTED', 'DELETED'].includes(String(p.status))) || null,
    [providers, user?.id]
  );
  const { unread: chatUnread } = useChat();
  const [tab, setTab] = useState<AdminTab>(() => readUrlTab().tab);
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'BUSINESS' | 'PROFESSIONAL'>(() => readUrlTab().type);
  const [focusId, setFocusId] = useState<string | null>(null);
  // A reported listing, request or review to hide, opened from Reports
  // Keep the open tab's menu item in view, even when it sits low in a long menu
  useEffect(() => {
    const t = window.setTimeout(() => document.querySelector('.vd.adm .vd-side .vd-nav.is-on')?.scrollIntoView({ block: 'nearest' }), 50);
    return () => window.clearTimeout(t);
  }, [tab]);
  const [contentFocus, setContentFocus] = useState<{ kind: 'listings' | 'requests' | 'reviews'; id: string } | null>(null);
  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const onPop = () => {
      const next = readUrlTab();
      setTab(next.tab);
      setTypeFilter(next.type);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  // One per shop: the server holds copies of some shops (see collapseCopies)
  const shops = useMemo(() => collapseCopies(providers).map(g => g.provider), [providers]);
  // Deleted accounts stay on the server (status DELETED) but are left out of every count and list here
  const users = useMemo(() => allUsers.filter(u => !isDeleted(u)), [allUsers]);
  const pendingCount = shops.filter(p => p.status === 'PENDING' || p.status === 'MORE_INFO').length;
  // People to call: unfinished profiles older than the "call after" days the admin chose
  const [reminderPrefs, setReminderPrefs] = useState(loadReminderPrefs);
  const callCount = useMemo(() => followUps(shops, reminderPrefs.call_after_days).filter(f => f.group === 'call').length, [shops, reminderPrefs.call_after_days]);
  const openReports = reports.filter(r => r.status === 'OPEN').length;
  const businessCount = providers.filter(p => p.type !== 'PROFESSIONAL').length;
  const proCount = providers.filter(p => p.type === 'PROFESSIONAL').length;

  const goTab = (t: AdminTab, opts?: { type?: 'ALL' | 'BUSINESS' | 'PROFESSIONAL'; focus?: string | null }) => {
    const nextType = opts?.type ?? (t === 'approvals' ? typeFilter : 'ALL');
    setTab(t);
    if (opts?.type) setTypeFilter(opts.type);
    setFocusId(opts?.focus ?? null);
    setContentFocus(null);
    setDrawerOpen(false);
    writeUrlTab(t, nextType);
    window.scrollTo({ top: 0 });
  };
  const changeTypeFilter = (nextType: 'ALL' | 'BUSINESS' | 'PROFESSIONAL') => {
    setTypeFilter(nextType);
    writeUrlTab(tab, nextType, true);
  };
  const goPage = (page: string) => {
    setDrawerOpen(false);
    onNavigate(page);
  };

  // Top search: jump to the first place that has a match
  const runSearch = () => {
    const q = query.trim().toLowerCase();
    if (!q) return;
    const inProviders = providers.some(p => `${p.name} ${p.category_name || ''} ${p.location_area || ''}`.toLowerCase().includes(q));
    goTab(inProviders ? 'approvals' : 'users', { type: 'ALL' });
  };

  // Connect Points work waiting for an admin: deals to check, rewards to hand over, shop rewards to review
  const [pointsWaiting, setPointsWaiting] = useState(0);
  useEffect(() => {
    let live = true;
    const n = (p: Promise<unknown[]>) => p.then(r => r.length).catch(() => 0);
    const load = () =>
      Promise.all([n(adminPointsApi.dealChecks('REVIEW')), n(adminPointsApi.redemptions('PENDING')), n(adminPointsApi.sponsored('PENDING'))]).then(
        ([a, b, c]) => live && setPointsWaiting(a + b + c)
      );
    load();
    const t = window.setInterval(load, 120000);
    return () => {
      live = false;
      window.clearInterval(t);
    };
  }, [tab]);

  const NavBtn: React.FC<{ t?: AdminTab; page?: string; type?: 'ALL' | 'BUSINESS' | 'PROFESSIONAL'; icon: React.ReactNode; label: string; count?: number; alert?: boolean; soon?: boolean }> = ({
    t,
    page,
    type,
    icon,
    label,
    count,
    alert,
    soon,
  }) => {
    const on = t === tab && (t !== 'approvals' || !type || type === typeFilter);
    return (
      <button
        type="button"
        className={`vd-nav${on ? ' is-on' : ''}`}
        aria-current={on ? 'page' : undefined}
        onClick={() => (t ? goTab(t, { type: type || (t === 'approvals' ? 'ALL' : undefined) }) : page ? goPage(page) : undefined)}
      >
        {icon}
        <span>{label}</span>
        {soon ? (
          <span className="vd-nav-soon">Soon</span>
        ) : count ? (
          <span className={`vd-nav-count${alert ? ' adm-alert' : ''}`}>{count > 99 ? '99+' : count}</span>
        ) : null}
      </button>
    );
  };

  const filteredProviders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return providers.filter(p => {
      if (typeFilter === 'BUSINESS' && p.type === 'PROFESSIONAL') return false;
      if (typeFilter === 'PROFESSIONAL' && p.type !== 'PROFESSIONAL') return false;
      if (!q) return true;
      return `${p.name} ${p.category_name || p.category || ''} ${p.location_area || p.location || ''} ${p.phone || ''}`.toLowerCase().includes(q);
    });
  }, [providers, typeFilter, query]);

  return (
    <div className="vd adm">
      {/* Sidebar (slide-out menu on phones) */}
      <aside className={`vd-side${drawerOpen ? ' is-open' : ''}`} aria-label="Admin menu">
        <button type="button" className="vd-side-logo" onClick={() => goPage('Home')} aria-label="ECLAT CONNECT home">
          <EclatLogo light={true} size={34} />
        </button>
        <button type="button" className="adm-side-close" onClick={() => setDrawerOpen(false)} aria-label="Close menu">
          <X size={20} aria-hidden="true" />
        </button>

        <div className="vd-side-card">
          <span className="vd-side-avatar">
            <ShieldCheck size={20} aria-hidden="true" />
          </span>
          <div>
            <span className="vd-side-name" title={user?.name || 'Admin'}>{user?.name || 'Admin'}</span>
            <span className="vd-side-badge">
              <BadgeCheck size={13} aria-hidden="true" />
              <span className="vd-side-badge-text">Administrator</span>
            </span>
          </div>
        </div>

        <nav aria-label="Overview">
          <NavBtn t="overview" icon={<LayoutDashboard size={19} />} label="Today" />
          <NavBtn t="analytics" icon={<BarChart3 size={19} />} label="Active users" />
          <NavBtn page="Messages" icon={<MessagesSquare size={19} />} label="My messages" count={chatUnread} />
        </nav>

        <p className="vd-side-label">Shops and artisans</p>
        <nav aria-label="Shops and artisans">
          <NavBtn t="approvals" type="ALL" icon={<ShieldCheck size={19} />} label="Applications to review" count={pendingCount} alert />
          <NavBtn t="followups" icon={<PhoneCall size={19} />} label="People to call" count={callCount} alert />
          <NavBtn t="slowrequests" icon={<Hourglass size={19} />} label="Requests taking too long" />
          <NavBtn t="community" icon={<Users size={19} />} label="Vendor community" />
          <NavBtn t="approvals" type="BUSINESS" icon={<Store size={19} />} label="Businesses" count={businessCount} />
          <NavBtn t="approvals" type="PROFESSIONAL" icon={<Wrench size={19} />} label="Artisans" count={proCount} />
        </nav>

        <p className="vd-side-label">People and safety</p>
        <nav aria-label="People and safety">
          <NavBtn t="users" icon={<Users size={19} />} label="People and accounts" count={users.length} />
          <NavBtn t="roles" icon={<KeyRound size={19} />} label="Who can do what" />
          <NavBtn t="reports" icon={<Flag size={19} />} label="Reports from users" count={openReports} alert />
          <NavBtn t="reviews" icon={<EyeOff size={19} />} label="Hide a post or review" />
          <NavBtn t="messages" icon={<MessagesSquare size={19} />} label="Reported chats" />
          <NavBtn t="ambassadors" icon={<Crown size={19} />} label="Ambassadors" />
          <NavBtn t="points" icon={<Sparkles size={19} />} label="Connect Points" count={pointsWaiting} />
        </nav>

        <p className="vd-side-label">Marketplace</p>
        <nav aria-label="Marketplace">
          <NavBtn page="Products" icon={<Box size={19} />} label="Products" />
          <NavBtn page="Services" icon={<Briefcase size={19} />} label="Services" />
          <NavBtn page="Pre-owned" icon={<Tag size={19} />} label="Used items" />
          <NavBtn page="Requests" icon={<ClipboardList size={19} />} label="Customer requests" />
        </nav>

        <p className="vd-side-label">Settings</p>
        <nav aria-label="Settings">
          <NavBtn t="taxonomy" icon={<FolderTree size={19} />} label="Categories and areas" />
          <NavBtn t="notifications" icon={<Bell size={19} />} label="Message wording" />
          <NavBtn t="emails" icon={<Mail size={19} />} label="Emails" />
          <NavBtn t="broadcasts" icon={<Megaphone size={19} />} label="Send an announcement" />
          <NavBtn t="whatsapp" icon={<MessageCircle size={19} />} label="WhatsApp messages" />
          <NavBtn t="activity" icon={<FileClock size={19} />} label="History of changes" />
          <NavBtn t="backend" icon={<ClipboardCheck size={19} />} label="For the developer" />
        </nav>

        <div className="vd-side-foot">
          <nav aria-label="More">
            {ownShop && <NavBtn page="Vendor Workspace" icon={<Store size={19} />} label={ownShop.type === 'PROFESSIONAL' ? 'My artisan page' : 'My shop'} />}
            <NavBtn page="Home" icon={<Globe size={19} />} label="Back to marketplace" />
            <NavBtn page="Account" icon={<UserCog size={19} />} label="My account" />
            <button
              type="button"
              className="vd-nav"
              onClick={() => {
                logout();
                onToast('You are signed out', 'info');
                onNavigate('Home');
              }}
            >
              <LogOut size={19} />
              <span>Log out</span>
            </button>
          </nav>
        </div>
      </aside>
      {drawerOpen && <div className="vd-scrim" onClick={() => setDrawerOpen(false)} aria-hidden="true" />}

      <div className="vd-body">
        <header className="vd-top">
          <button type="button" className="vd-top-menu" onClick={() => setDrawerOpen(true)} aria-label="Open menu">
            <Menu size={22} />
          </button>
          <span className="vd-top-logo">
            <EclatLogo light={true} size={30} />
          </span>
          <label className="vd-search">
            <Search size={18} aria-hidden="true" />
            <span className="vd-sr">Search providers and users</span>
            <input
              type="search"
              placeholder="Search businesses, artisans and users…"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && runSearch()}
            />
          </label>
          <div className="vd-top-right">
            <button type="button" className="vd-icon-btn" onClick={() => onNavigate('Messages')} aria-label={`Messages${chatUnread ? `, ${chatUnread} unread` : ''}`} title="Messages">
              <MessagesSquare size={20} />
              {chatUnread > 0 && <span className="vd-dot">{chatUnread > 9 ? '9+' : chatUnread}</span>}
            </button>
            <button type="button" className="vd-icon-btn" onClick={() => onNavigate('Notifications')} aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}>
              <Bell size={20} />
              {unreadCount > 0 && <span className="vd-dot">{unreadCount > 9 ? '9+' : unreadCount}</span>}
            </button>
            <span className="vd-user">
              <span className="vd-side-avatar">{(user?.name || 'A').charAt(0).toUpperCase()}</span>
              <strong>{user?.name || 'Admin'}</strong>
            </span>
          </div>
        </header>

        <main className="vd-main">
          {tab === 'overview' ? (
            <AdminOverview
              overviewData={overviewData}
              providers={shops}
              users={users}
              reports={reports}
              activityLogs={activityLogs}
              loading={loading}
              onTab={goTab}
              onNavigate={goPage}
              callCount={callCount}
            />
          ) : (
            <>
              <div className="vd-page-head">
                <button type="button" className="vd-link" onClick={() => goTab('overview')}>
                  <ChevronLeft size={16} aria-hidden="true" /> Today
                </button>
                <h1 className="vd-page-title">
                  {tab === 'approvals' && typeFilter === 'BUSINESS' ? 'Businesses' : tab === 'approvals' && typeFilter === 'PROFESSIONAL' ? 'Skilled professionals' : TITLE[tab]}
                </h1>
                {SUB[tab] && <p className="adm-page-sub">{SUB[tab]}</p>}
              </div>

              {accessRefused && !loading ? (
                <section className="vd-card adm-refused" role="alert">
                  <span className="adm-refused-icon" aria-hidden="true">
                    <ShieldAlert size={26} />
                  </span>
                  <h2>Your admin access is not switched on yet</h2>
                  <p>
                    The server turned down this sign-in's admin requests (error 403). This usually happens when admin access was
                    given after you signed in: your sign-in still carries your old role.
                  </p>
                  <ol className="adm-refused-steps">
                    <li>
                      <strong>Sign out and sign in again.</strong> Your new access starts with the new sign-in.
                    </li>
                    <li>
                      <strong>Still refused?</strong> Ask the admin who added you to open <em>Users and access</em>, find {user?.email || 'your account'} and check it shows
                      Admin. In <em>Roles and permissions</em>, the Admin role must have its permissions ticked.
                    </li>
                  </ol>
                  <p className="adm-refused-who">
                    Signed in as <strong>{user?.email}</strong> · role on this sign-in: <strong>{roleNamesOf(user).map(roleLabel).join(', ') || 'none'}</strong>
                  </p>
                  <div className="adm-refused-actions">
                    <button
                      type="button"
                      className="vd-btn vd-btn-royal"
                      onClick={() => {
                        logout();
                        onNavigate('Auth');
                      }}
                    >
                      <LogOut size={16} aria-hidden="true" /> Sign out and sign in again
                    </button>
                    <button type="button" className="vd-btn vd-btn-outline" onClick={() => onRefresh()}>
                      <RefreshCw size={16} aria-hidden="true" /> Try again
                    </button>
                  </div>
                </section>
              ) : loading && providers.length === 0 && users.length === 0 && !['messages', 'roles', 'taxonomy', 'notifications', 'broadcasts'].includes(tab) ? (
                <section className="vd-card adm-soon" role="status">
                  <p>Loading admin data…</p>
                </section>
              ) : (
                <>
                  {tab === 'approvals' && (
                    <AdminVendorApprovalsTab
                      providers={filteredProviders}
                      allCount={providers.length}
                      query={query}
                      onQuery={setQuery}
                      typeFilter={typeFilter}
                      onTypeFilter={changeTypeFilter}
                      focusId={focusId}
                      adminIds={adminIds}
                      onRefresh={onRefresh}
                      onToast={onToast}
                    />
                  )}
                  {tab === 'users' && (
                    <AdminUserRolesTab
                      users={users}
                      failed={usersFailed}
                      roles={roles}
                      query={query}
                      onQuery={setQuery}
                      onRefresh={onRefresh}
                      onToast={onToast}
                      providers={providers}
                      onOpenShop={id => {
                        setQuery('');
                        goTab('approvals', { type: 'ALL', focus: id });
                      }}
                    />
                  )}
                  {tab === 'reports' && (
                    <AdminReportsTab
                      reports={reports}
                      onInspectProvider={id => goTab('approvals', { type: 'ALL', focus: id })}
                      onHideContent={(kind, id) => {
                        goTab('reviews');
                        setContentFocus({ kind, id });
                      }}
                      onRefresh={onRefresh}
                      onToast={onToast}
                    />
                  )}
                  {tab === 'messages' && <AdminChatReportsTab onToast={onToast} />}
              {tab === 'community' && <AdminCommunityTab shops={shops} adminIds={adminIds} onToast={onToast} />}
              {tab === 'slowrequests' && <AdminSlowRequestsTab users={users} onToast={onToast} />}
              {tab === 'followups' && (
                <AdminFollowUpTab
                  shops={shops}
                  onOpenShop={id => goTab('approvals', { type: 'ALL', focus: id })}
                  onToast={onToast}
                  onSettings={setReminderPrefs}
                />
              )}
                  {tab === 'activity' && <AdminActivityAuditTab logs={activityLogs} onRefresh={onRefresh} />}
                </>
              )}

              {tab === 'roles' && <AdminRolesPermissionsTab roles={roles} permissions={permissions} onRefresh={onRefresh} onToast={onToast} />}
              {tab === 'taxonomy' && <AdminTaxonomyTab categories={categories} locations={locations} providers={shops} onRefresh={onRefresh} onToast={onToast} />}
              {tab === 'notifications' && (
                <AdminNotificationTemplatesTab
                  onOpenBroadcasts={() => goTab('broadcasts')}
                  onToast={onToast}
                />
              )}
              {tab === 'broadcasts' && <AdminBroadcastTab onToast={onToast} />}
              {tab === 'emails' && <AdminEmailTemplatesTab onToast={onToast} />}
              {tab === 'ambassadors' && <AdminAmbassadorsTab onToast={onToast} />}
              {tab === 'points' && <AdminPointsTab onToast={onToast} />}
              {tab === 'reviews' && <AdminContentTab key={contentFocus?.id || 'all'} providers={providers} focus={contentFocus} onToast={onToast} />}
              {tab === 'whatsapp' && <AdminWhatsAppTab logs={whatsappLogs} onRefresh={onRefresh} onToast={onToast} />}

              {tab === 'analytics' && <AdminActivityTab onToast={onToast} />}
              {tab === 'backend' && <AdminBackendTab onToast={onToast} />}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
