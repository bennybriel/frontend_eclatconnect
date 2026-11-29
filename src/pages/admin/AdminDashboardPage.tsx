import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Bell,
  Box,
  Briefcase,
  ChevronLeft,
  ClipboardList,
  FileClock,
  Flag,
  FolderTree,
  Globe,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  MessageCircle,
  MessagesSquare,
  Search,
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
import { AdminVendorApprovalsTab } from './AdminVendorApprovalsTab';
import { AdminUserRolesTab } from './AdminUserRolesTab';
import { AdminRolesPermissionsTab } from './AdminRolesPermissionsTab';
import { AdminActivityAuditTab } from './AdminActivityAuditTab';
import { AdminWhatsAppTab } from './AdminWhatsAppTab';
import { AdminReportsTab } from './AdminReportsTab';
import { AdminTaxonomyTab } from './AdminTaxonomyTab';
import { AdminNotificationTemplatesTab } from './AdminNotificationTemplatesTab';
import { AdminBroadcastTab } from './AdminBroadcastTab';
import { AdminOverview } from './AdminOverview';
import '../../styles/vendor.css';
import '../../styles/admin.css';

interface AdminDashboardPageProps {
  overviewData: any;
  providers: Provider[];
  users: User[];
  roles: Role[];
  permissions: Permission[];
  activityLogs: ActivityLog[];
  whatsappLogs: WhatsAppLog[];
  reports: any[];
  categories: Category[];
  locations: Location[];
  unreadCount?: number;
  onRefresh: () => void;
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

export type AdminTab =
  | 'overview'
  | 'approvals'
  | 'users'
  | 'roles'
  | 'reports'
  | 'activity'
  | 'taxonomy'
  | 'notifications'
  | 'broadcasts'
  | 'whatsapp'
  | 'messages'
  | 'reviews'
  | 'analytics';

const TITLE: Record<AdminTab, string> = {
  overview: 'Admin overview',
  approvals: 'Provider approvals',
  users: 'Users',
  roles: 'Roles & permissions',
  reports: 'Reports',
  activity: 'Audit log',
  taxonomy: 'Categories & locations',
  notifications: 'Notification messages',
  broadcasts: 'Broadcasts',
  whatsapp: 'WhatsApp',
  messages: 'Messages',
  reviews: 'Reviews moderation',
  analytics: 'Analytics',
};

const SUB: Partial<Record<AdminTab, string>> = {
  approvals: 'Approve, question or reject businesses and skilled professionals, and manage the Verified badge.',
  users: 'Everyone with an account, their role and whether they activated their email.',
  roles: 'What each role is allowed to do.',
  reports: 'Listings and providers that people flagged.',
  activity: 'Sign-ins, changes and admin actions across the platform.',
  taxonomy: 'The categories and areas people choose from.',
  notifications: 'The wording of messages the platform sends.',
  broadcasts: 'Send an announcement on the website and WhatsApp.',
  whatsapp: 'WhatsApp Cloud API messages and test tools.',
};

export const AdminDashboardPage: React.FC<AdminDashboardPageProps> = ({
  overviewData,
  providers,
  users,
  roles,
  permissions,
  activityLogs,
  whatsappLogs,
  reports,
  categories,
  locations,
  unreadCount = 0,
  onRefresh,
  onNavigate,
  onToast,
}) => {
  const { user, logout } = useAuth();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'BUSINESS' | 'PROFESSIONAL'>('ALL');
  const [focusId, setFocusId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);

  const pendingCount = providers.filter(p => p.status === 'PENDING' || p.status === 'MORE_INFO').length;
  const openReports = reports.filter(r => r.status === 'OPEN').length;
  const businessCount = providers.filter(p => p.type !== 'PROFESSIONAL').length;
  const proCount = providers.filter(p => p.type === 'PROFESSIONAL').length;

  const goTab = (t: AdminTab, opts?: { type?: 'ALL' | 'BUSINESS' | 'PROFESSIONAL'; focus?: string | null }) => {
    setTab(t);
    if (opts?.type) setTypeFilter(opts.type);
    setFocusId(opts?.focus ?? null);
    setDrawerOpen(false);
    window.scrollTo({ top: 0 });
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
        <div className="vd-side-logo" onClick={() => goPage('Home')} role="link" tabIndex={0} onKeyDown={e => e.key === 'Enter' && goPage('Home')}>
          <EclatLogo light={true} size={34} />
        </div>
        <button type="button" className="adm-side-close" onClick={() => setDrawerOpen(false)} aria-label="Close menu">
          <X size={20} aria-hidden="true" />
        </button>

        <div className="vd-side-card">
          <span className="vd-side-avatar">
            <ShieldCheck size={20} aria-hidden="true" />
          </span>
          <div style={{ minWidth: 0 }}>
            <span className="vd-side-name">{user?.name || 'Admin'}</span>
            <span className="vd-side-badge">Platform administrator</span>
          </div>
        </div>

        <nav aria-label="Overview">
          <NavBtn t="overview" icon={<LayoutDashboard size={19} />} label="Overview" />
        </nav>

        <p className="vd-side-label">Providers</p>
        <nav aria-label="Providers">
          <NavBtn t="approvals" type="ALL" icon={<ShieldCheck size={19} />} label="Provider approvals" count={pendingCount} alert />
          <NavBtn t="approvals" type="BUSINESS" icon={<Store size={19} />} label="Businesses" count={businessCount} />
          <NavBtn t="approvals" type="PROFESSIONAL" icon={<Wrench size={19} />} label="Professionals" count={proCount} />
        </nav>

        <p className="vd-side-label">People & safety</p>
        <nav aria-label="People and safety">
          <NavBtn t="users" icon={<Users size={19} />} label="Users" count={users.length} />
          <NavBtn t="roles" icon={<KeyRound size={19} />} label="Roles & permissions" />
          <NavBtn t="reports" icon={<Flag size={19} />} label="Reports" count={openReports} alert />
          <NavBtn t="reviews" icon={<Star size={19} />} label="Reviews" soon />
          <NavBtn t="messages" icon={<MessagesSquare size={19} />} label="Messages" soon />
        </nav>

        <p className="vd-side-label">Marketplace</p>
        <nav aria-label="Marketplace">
          <NavBtn page="Products" icon={<Box size={19} />} label="Products" />
          <NavBtn page="Services" icon={<Briefcase size={19} />} label="Services" />
          <NavBtn page="Pre-owned" icon={<Tag size={19} />} label="Pre-owned items" />
          <NavBtn page="Requests" icon={<ClipboardList size={19} />} label="Customer requests" />
        </nav>

        <p className="vd-side-label">Settings</p>
        <nav aria-label="Settings">
          <NavBtn t="taxonomy" icon={<FolderTree size={19} />} label="Categories & locations" />
          <NavBtn t="notifications" icon={<Bell size={19} />} label="Notification messages" />
          <NavBtn t="broadcasts" icon={<Megaphone size={19} />} label="Broadcasts" />
          <NavBtn t="whatsapp" icon={<MessageCircle size={19} />} label="WhatsApp" />
          <NavBtn t="analytics" icon={<BarChart3 size={19} />} label="Analytics" soon />
          <NavBtn t="activity" icon={<FileClock size={19} />} label="Audit log" />
        </nav>

        <div className="vd-side-foot">
          <nav aria-label="More">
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
              placeholder="Search businesses, professionals and users…"
              value={query}
              onChange={e => setQuery(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && runSearch()}
            />
          </label>
          <div className="vd-top-right">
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
              providers={providers}
              users={users}
              reports={reports}
              activityLogs={activityLogs}
              onTab={goTab}
              onNavigate={goPage}
            />
          ) : (
            <>
              <div className="vd-page-head">
                <button type="button" className="vd-link" onClick={() => goTab('overview')}>
                  <ChevronLeft size={16} aria-hidden="true" /> Overview
                </button>
                <h1 className="vd-page-title">
                  {tab === 'approvals' && typeFilter === 'BUSINESS' ? 'Businesses' : tab === 'approvals' && typeFilter === 'PROFESSIONAL' ? 'Skilled professionals' : TITLE[tab]}
                </h1>
                {SUB[tab] && <p className="adm-page-sub">{SUB[tab]}</p>}
              </div>

              {tab === 'approvals' && (
                <AdminVendorApprovalsTab
                  providers={filteredProviders}
                  allCount={providers.length}
                  query={query}
                  onQuery={setQuery}
                  typeFilter={typeFilter}
                  onTypeFilter={setTypeFilter}
                  focusId={focusId}
                  onRefresh={onRefresh}
                  onToast={onToast}
                />
              )}
              {tab === 'users' && <AdminUserRolesTab users={users} roles={roles} query={query} onQuery={setQuery} onRefresh={onRefresh} onToast={onToast} />}
              {tab === 'reports' && <AdminReportsTab reports={reports} onRefresh={onRefresh} onToast={onToast} />}
              {tab === 'activity' && <AdminActivityAuditTab logs={activityLogs} onRefresh={onRefresh} />}

              {/* Settings tools keep their own layout inside a styled panel */}
              {['roles', 'taxonomy', 'notifications', 'broadcasts', 'whatsapp'].includes(tab) && (
                <div className="adm-legacy">
                  {tab === 'roles' && <AdminRolesPermissionsTab roles={roles} permissions={permissions} onRefresh={onRefresh} onToast={onToast} />}
                  {tab === 'taxonomy' && <AdminTaxonomyTab categories={categories} locations={locations} onRefresh={onRefresh} onToast={onToast} />}
                  {tab === 'notifications' && <AdminNotificationTemplatesTab onToast={onToast} />}
                  {tab === 'broadcasts' && <AdminBroadcastTab onToast={onToast} />}
                  {tab === 'whatsapp' && <AdminWhatsAppTab logs={whatsappLogs} onRefresh={onRefresh} onToast={onToast} />}
                </div>
              )}

              {['messages', 'reviews', 'analytics'].includes(tab) && (
                <section className="vd-card adm-soon">
                  <span className="vd-empty-icon" aria-hidden="true">
                    {tab === 'messages' ? <MessagesSquare size={28} /> : tab === 'reviews' ? <Star size={28} /> : <BarChart3 size={28} />}
                  </span>
                  <h2>{TITLE[tab]} is coming soon</h2>
                  <p>
                    {tab === 'messages'
                      ? 'In-app messaging between customers and providers is planned. Moderation tools for it will live here.'
                      : tab === 'reviews'
                      ? 'Tools to hide or restore reviews need a new backend endpoint. Until then, reported providers show up in Reports.'
                      : 'Charts for growth, listings and requests over time need reporting endpoints on the backend. The overview already shows the last 30 days.'}
                  </p>
                  <button type="button" className="vd-btn vd-btn-lime" onClick={() => goTab(tab === 'reviews' ? 'reports' : 'overview')}>
                    {tab === 'reviews' ? 'Go to reports' : 'Back to overview'}
                  </button>
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
