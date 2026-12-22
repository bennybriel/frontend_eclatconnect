import { PhoneAlertsCard } from '../components/PhoneAlertsCard';
import { RingtoneCard } from '../components/RingtoneCard';
import { openInstallCard } from '../components/AppPrompt';
import { isInstalledApp } from '../utils/notify';
import React, { useState } from 'react';
import {
  Download,
  ArrowRight,
  Bell,
  Check,
  ChevronRight,
  FileText,
  Heart,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Mail,
  MapPin,
  Megaphone,
  MessageSquareQuote,
  Phone,
  Plus,
  Search,
  Send,
  Sparkles,
  ShieldCheck,
  Star,
  Store,
  Tag,
  UserRound,
  Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Location, Provider } from '../types';
import { readHomeArea, saveHomeArea } from '../utils/preferences';
import { usePoints } from '../points/usePoints';
import { AccountSettings } from './account/AccountSettings';
import '../styles/account.css';

interface AccountPageProps {
  myProviders: Provider[];
  myRequestsCount: number;
  quotesCount?: number;
  unreadCount: number;
  favoritesCount?: number;
  locations?: Location[];
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const ROLE_LABEL: Record<string, string> = {
  CUSTOMER: 'Customer',
  VENDOR: 'Vendor',
  ARTISAN: 'Artisan',
  ADMIN: 'Admin',
  SUPER_ADMIN: 'Admin',
};

export const AccountPage: React.FC<AccountPageProps> = ({
  myProviders,
  myRequestsCount,
  quotesCount = 0,
  unreadCount,
  favoritesCount = 0,
  locations = [],
  onNavigate,
  onToast,
}) => {
  const { user, isAdmin, isVendor, logout } = useAuth();
  const [homeArea, setHomeArea] = useState(readHomeArea);
  const [pickingArea, setPickingArea] = useState(false);
  const points = usePoints();

  if (!user) {
    return (
      <section className="ac">
        <div className="ac-gate">
          <span className="ac-gate-icon" aria-hidden="true"><UserRound size={32} /></span>
          <h1>Sign in to see your account</h1>
          <p>Your requests, quotes, saved items and notifications live here.</p>
          <button type="button" className="ac-btn ac-btn-lime" onClick={() => onNavigate('Auth')}>
            Sign in <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  const provider = myProviders[0] || null;
  const isProvider = isVendor || Boolean(provider);
  const first = (user.name || '').trim().split(/\s+/)[0] || 'there';
  const role = ROLE_LABEL[String(user.role)] || String(user.role || '').toLowerCase();

  // A short checklist for new customers; it disappears once everything is done
  const checklist = [
    { done: Boolean(homeArea), label: 'Choose your area', note: 'See what is near you first', go: () => setPickingArea(true) },
    { done: myRequestsCount > 0, label: 'Post your first request', note: 'Providers reply with quotes', go: () => onNavigate('Post What I Need') },
    { done: favoritesCount > 0, label: 'Save something you like', note: 'Tap the heart on any listing', go: () => onNavigate('Businesses') },
  ];
  const doneCount = checklist.filter(c => c.done).length;
  const showChecklist = !isProvider && !isAdmin && doneCount < checklist.length;

  const uniqueAreas = locations.filter((l, i, arr) => arr.findIndex(x => (x.area || '').toLowerCase() === (l.area || '').toLowerCase()) === i);

  const pickArea = (loc: Location) => {
    const v = { id: loc.id, area: loc.area };
    saveHomeArea(v);
    setHomeArea(v);
    setPickingArea(false);
    onToast(`Your area is now ${loc.area}`, 'success');
  };

  const STATS = [
    { icon: <Send size={20} />, value: myRequestsCount, label: 'My requests', go: 'My Requests' },
    { icon: <MessageSquareQuote size={20} />, value: quotesCount, label: 'Quotes received', go: 'Responses' },
    { icon: <Heart size={20} />, value: favoritesCount, label: 'Saved items', go: 'Favourites' },
    { icon: <Bell size={20} />, value: unreadCount, label: 'Unread updates', go: 'Notifications' },
  ];

  const TILES = [
    {
      icon: <Sparkles size={22} />,
      title: 'Connect Points',
      text: points ? `${points.balance.toLocaleString()} CP${points.level ? ` · ${points.level.name}` : ''}` : 'Earn points and swap them for rewards',
      go: 'Rewards',
    },
    { icon: <Send size={22} />, title: 'My requests', text: 'Things you asked for, their quotes and status', go: 'My Requests' },
    { icon: <MessageSquareQuote size={22} />, title: 'Quotes received', text: 'Compare offers from providers and reach them', go: 'Responses' },
    { icon: <Heart size={22} />, title: 'Saved items', text: 'Listings you saved to come back to', go: 'Favourites' },
    { icon: <Star size={22} />, title: 'My reviews', text: 'Ratings you have left for providers', go: 'My Reviews' },
    { icon: <Bell size={22} />, title: 'Notifications', text: unreadCount ? `${unreadCount} new update${unreadCount === 1 ? '' : 's'}` : 'You are all caught up', go: 'Notifications' },
    { icon: <Tag size={22} />, title: 'Sell a used item', text: 'Sell something you no longer use', go: 'Sell Pre-owned Item' },
  ];

  return (
    <section className="ac" aria-labelledby="ac-title">
      {isProvider && (
        <button type="button" className="ac-return" onClick={() => onNavigate('Vendor Workspace')}>
          <span className="ac-return-icon" aria-hidden="true">
            {user.role === 'ARTISAN' ? <Wrench size={20} /> : <Store size={20} />}
          </span>
          <span className="ac-return-text">
            <strong>Back to my {user.role === 'ARTISAN' ? 'artisan' : 'vendor'} dashboard</strong>
            <span>This page is your personal account: what you buy, save and review.</span>
          </span>
          <ArrowRight size={20} aria-hidden="true" />
        </button>
      )}

      {/* Header */}
      <header className="ac-head">
        <span className="ac-avatar" aria-hidden="true">{first.charAt(0).toUpperCase()}</span>
        <div className="ac-head-text">
          <p className="ac-hello">Hello, {first}</p>
          <p className="ac-kind">{isProvider ? 'Personal account' : isAdmin ? 'Admin account' : 'Customer account'}</p>
          <h1 id="ac-title">{user.name}</h1>
          <p className="ac-meta">
            <span className="ac-role">{role}</span>
            <span><Mail size={14} aria-hidden="true" /> {user.email}</span>
            {user.phone && <span><Phone size={14} aria-hidden="true" /> {user.phone}</span>}
            <button type="button" className="ac-area" onClick={() => setPickingArea(p => !p)} aria-expanded={pickingArea}>
              <MapPin size={14} aria-hidden="true" /> {homeArea ? homeArea.area : 'Choose your area'}
              <span>{homeArea ? 'Change' : ''}</span>
            </button>
          </p>
        </div>
        <div className="ac-head-actions">
          {isProvider ? (
            <>
              <button type="button" className="ac-btn ac-btn-lime" onClick={() => onNavigate('Vendor Workspace')}>
                <LayoutDashboard size={17} aria-hidden="true" /> {user.role === 'ARTISAN' ? 'Artisan dashboard' : 'Vendor dashboard'}
              </button>
              <button type="button" className="ac-btn ac-btn-ghost" onClick={() => onNavigate('Post What I Need')}>
                <Plus size={16} aria-hidden="true" /> Post what I need
              </button>
            </>
          ) : (
            <>
              <button type="button" className="ac-btn ac-btn-lime" onClick={() => onNavigate('Post What I Need')}>
                <Plus size={17} aria-hidden="true" /> Post what I need
              </button>
              <button type="button" className="ac-btn ac-btn-ghost" onClick={() => onNavigate('Home')}>
                <Search size={16} aria-hidden="true" /> Browse
              </button>
            </>
          )}
        </div>
      </header>

      {pickingArea && (
        <div className="ac-card ac-areas" role="radiogroup" aria-label="Your area">
          <p className="ac-areas-title">Where are you? We show what is near you first.</p>
          <div className="ac-areas-grid">
            {uniqueAreas.map(loc => (
              <button
                key={loc.id}
                type="button"
                role="radio"
                aria-checked={homeArea?.id === loc.id}
                className={`ac-chip${homeArea?.id === loc.id ? ' is-on' : ''}`}
                onClick={() => pickArea(loc)}
              >
                {homeArea?.id === loc.id && <Check size={14} strokeWidth={3} aria-hidden="true" />} {loc.area}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Getting started, for new customers */}
      {showChecklist && (
        <section className="ac-card ac-start" aria-labelledby="ac-start-title">
          <div className="ac-start-head">
            <h2 id="ac-start-title">Get the most from ECLAT CONNECT</h2>
            <span>{doneCount} of {checklist.length} done</span>
          </div>
          <div className="ac-bar" aria-hidden="true"><i style={{ width: `${(doneCount / checklist.length) * 100}%` }} /></div>
          <ul className="ac-steps">
            {checklist.map(c => (
              <li key={c.label}>
                <button type="button" className={`ac-step${c.done ? ' is-done' : ''}`} onClick={c.go} disabled={c.done}>
                  <span className="ac-step-dot" aria-hidden="true">{c.done && <Check size={13} strokeWidth={3.5} />}</span>
                  <span className="ac-step-text">
                    <strong>{c.label}</strong>
                    <span>{c.done ? 'Done' : c.note}</span>
                  </span>
                  {!c.done && <ChevronRight size={18} aria-hidden="true" />}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Numbers */}
      <div className="ac-stats">
        {STATS.map(s => (
          <button key={s.label} type="button" className="ac-stat" onClick={() => onNavigate(s.go)}>
            <span className="ac-stat-icon" aria-hidden="true">{s.icon}</span>
            <strong>{s.value}</strong>
            <span>{s.label}</span>
          </button>
        ))}
      </div>

      {/* Business or admin space */}
      {isProvider && (
        <button type="button" className="ac-card ac-feature" onClick={() => onNavigate('Vendor Workspace')}>
          <span className="ac-feature-icon" aria-hidden="true"><LayoutDashboard size={24} /></span>
          <span className="ac-feature-text">
            <strong>{user.role === 'ARTISAN' ? 'Your artisan dashboard' : 'Your vendor dashboard'}</strong>
            <span>
              {provider
                ? `${provider.name} · ${provider.status === 'APPROVED' ? 'Approved' : 'Under review'}`
                : 'Set up your profile so customers can find you'}
            </span>
          </span>
          <ArrowRight size={20} aria-hidden="true" />
        </button>
      )}
      {isAdmin && (
        <button type="button" className="ac-card ac-feature is-admin" onClick={() => onNavigate('Admin')}>
          <span className="ac-feature-icon" aria-hidden="true"><ShieldCheck size={24} /></span>
          <span className="ac-feature-text">
            <strong>Admin console</strong>
            <span>Approvals, users, reports and activity</span>
          </span>
          <ArrowRight size={20} aria-hidden="true" />
        </button>
      )}

      {/* Everything in the account */}
      <h2 className="ac-section-title">Your account</h2>
      <div className="ac-tiles">
        {TILES.map(t => (
          <button key={t.title} type="button" className="ac-tile" onClick={() => onNavigate(t.go)}>
            <span className="ac-tile-icon" aria-hidden="true">{t.icon}</span>
            <span className="ac-tile-text">
              <strong>{t.title}</strong>
              <span>{t.text}</span>
            </span>
            <ChevronRight size={18} className="ac-tile-arrow" aria-hidden="true" />
          </button>
        ))}
      </div>

      {!isProvider && !isAdmin && (
        <div className="ac-card ac-promo">
          <span className="ac-feature-icon" aria-hidden="true"><Store size={24} /></span>
          <div>
            <strong>Run a shop or offer a skill?</strong>
            <span>Businesses and artisans get their own page, listings and customer requests.</span>
          </div>
          <button type="button" className="ac-btn ac-btn-royal" onClick={() => onNavigate('Provider Application')}>
            Learn more
          </button>
        </div>
      )}

      {/* Settings and help */}
      <h2 className="ac-section-title">Help and settings</h2>
      <PhoneAlertsCard onToast={onToast} />
      <RingtoneCard kind="ringtone" onToast={onToast} />
      <RingtoneCard kind="callertune" onToast={onToast} />
      <AccountSettings onToast={onToast} />
      <ul className="ac-card ac-list">
        {!isInstalledApp() && (
          <li>
            <button type="button" onClick={openInstallCard}>
              <Download size={19} aria-hidden="true" /> Install the app <ChevronRight size={18} aria-hidden="true" />
            </button>
          </li>
        )}
        <li>
          <a href="mailto:support@eclatconnect.com"><LifeBuoy size={19} aria-hidden="true" /> Help and support <ChevronRight size={18} aria-hidden="true" /></a>
        </li>
        <li>
          <button type="button" onClick={() => onNavigate('Requests')}><Megaphone size={19} aria-hidden="true" /> See what people need <ChevronRight size={18} aria-hidden="true" /></button>
        </li>
        <li>
          <button type="button" onClick={() => onNavigate('Privacy Policy')}><ShieldCheck size={19} aria-hidden="true" /> Privacy policy <ChevronRight size={18} aria-hidden="true" /></button>
        </li>
        <li>
          <button type="button" onClick={() => onNavigate('Terms of Service')}><FileText size={19} aria-hidden="true" /> Terms of service <ChevronRight size={18} aria-hidden="true" /></button>
        </li>
        <li>
          <button
            type="button"
            className="is-danger"
            onClick={() => {
              logout();
              onToast('You have signed out.', 'info');
              onNavigate('Home');
            }}
          >
            <LogOut size={19} aria-hidden="true" /> Sign out
          </button>
        </li>
      </ul>
    </section>
  );
};
