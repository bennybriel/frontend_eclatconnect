import { QrButton } from '../components/QrCode';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BadgeCheck,
  CalendarDays,
  Check,
  ClipboardList,
  Copy,
  Crown,
  Gift,
  Megaphone,
  MessageCircle,
  Phone,
  Plus,
  Share2,
  Shirt,
  Sparkles,
  Store,
  Target,
  Trophy,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  AmbassadorApplication,
  AmbassadorMe,
  AmbassadorTotals,
  Referral,
  STAGE,
  Visit,
  ambassadorApi,
} from '../ambassador/api';
import { referralLink } from '../ambassador/referral';
import { copyText } from '../utils/share';
import '../styles/ambassador.css';

/* The ECLAT CONNECT Ambassador programme (one page, three states):
   - Not an ambassador yet: what the programme is, and the application (signed in).
   - Applied: where the application stands.
   - Ambassador: their own dashboard (code and link, users and vendors they brought in, tier,
     points and earnings, visits to follow up, leaderboard, merchandise and perks).
   Ambassadors see only their own work. They cannot approve, activate or see other people's
   details: the admin console does that. */

interface Props {
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

type Load<T> = { state: 'loading' } | { state: 'ok'; data: T } | { state: 'none' } | { state: 'error' };

const naira = (n?: number) => `₦${Math.round(Number(n || 0)).toLocaleString()}`;
const num = (n?: number) => Number(n || 0).toLocaleString();
const shortDate = (raw?: string) => {
  const d = raw ? new Date(raw) : null;
  return d && !isNaN(d.getTime()) ? d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) : '';
};

export const AmbassadorPage: React.FC<Props> = ({ onNavigate, onToast }) => {
  const { user, isAuthenticated } = useAuth();
  const [me, setMe] = useState<Load<AmbassadorMe>>({ state: 'loading' });
  const [app, setApp] = useState<Load<AmbassadorApplication>>({ state: 'loading' });

  const load = async () => {
    if (!isAuthenticated) {
      setMe({ state: 'none' });
      setApp({ state: 'none' });
      return;
    }
    setMe({ state: 'loading' });
    try {
      setMe({ state: 'ok', data: await ambassadorApi.me() });
      setApp({ state: 'none' });
      return;
    } catch (err: any) {
      setMe(err?.status >= 500 ? { state: 'error' } : { state: 'none' });
    }
    try {
      setApp({ state: 'ok', data: await ambassadorApi.myApplication() });
    } catch {
      setApp({ state: 'none' });
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, user?.id]);

  if (me.state === 'loading' || (me.state === 'none' && app.state === 'loading')) {
    return (
      <div className="am am-center" aria-busy="true">
        <span className="am-spinner" aria-hidden="true" />
        <p>Loading the ambassador programme…</p>
      </div>
    );
  }

  if (me.state === 'ok') return <Dashboard me={me.data} onToast={onToast} />;

  return (
    <div className="am">
      <Landing />
      <section className="am-apply-wrap" aria-labelledby="am-apply-title">
        {!isAuthenticated ? (
          <div className="am-card am-gate">
            <h2 id="am-apply-title">Apply to become an ambassador</h2>
            <p>Ambassadors are ECLAT CONNECT users first. Sign in or create a free account, then come back to this page to apply.</p>
            <button type="button" className="am-btn am-btn-lime" onClick={() => onNavigate('Auth')}>
              Sign in to apply <ArrowRight size={17} aria-hidden="true" />
            </button>
          </div>
        ) : app.state === 'ok' && app.data.status !== 'REJECTED' ? (
          <ApplicationStatus app={app.data} />
        ) : (
          <ApplyForm onDone={load} onToast={onToast} rejected={app.state === 'ok' ? app.data : undefined} />
        )}
      </section>
    </div>
  );
};

/* ------------------------------------------------------------------ */
/* Landing: what the programme is                                     */
/* ------------------------------------------------------------------ */

const Landing: React.FC = () => (
  <>
    <header className="am-hero">
      <span className="am-eyebrow">
        <Crown size={14} aria-hidden="true" /> ECLAT CONNECT Ambassadors
      </span>
      <h1>Grow ECLAT CONNECT on your campus. Get rewarded for it.</h1>
      <p>
        Bring students and local shops onto ECLAT CONNECT. Every person who joins with your code and stays active, and every shop that goes live,
        counts toward your tier, points and rewards.
      </p>
    </header>

    <ul className="am-steps">
      {[
        { icon: ClipboardList, title: 'Apply', text: 'Tell us about your campus, your reach and how you would promote ECLAT CONNECT.' },
        { icon: BadgeCheck, title: 'Get your code', text: 'Our team reviews your application and gives you a personal code and link.' },
        { icon: UserPlus, title: 'Bring people in', text: 'Students sign up with your link. Shops and artisans sign up on their own phone, with you beside them.' },
        { icon: Trophy, title: 'Level up', text: 'Real activity, not just sign-ups, moves you up the tiers and earns rewards.' },
      ].map(({ icon: Icon, title, text }, i) => (
        <li key={title} className="am-step">
          <span className="am-step-num">{i + 1}</span>
          <Icon size={22} aria-hidden="true" />
          <h3>{title}</h3>
          <p>{text}</p>
        </li>
      ))}
    </ul>

    <div className="am-perks">
      <h2>What ambassadors get</h2>
      <ul>
        <li>
          <Wallet size={20} aria-hidden="true" /> <span><b>Cash rewards</b> for qualifying users and shops</span>
        </li>
        <li>
          <Sparkles size={20} aria-hidden="true" /> <span><b>Ambassador points</b>, on their own scale</span>
        </li>
        <li>
          <Shirt size={20} aria-hidden="true" /> <span><b>Branded merch</b>: T-shirt, cap, bag and more by tier</span>
        </li>
        <li>
          <Award size={20} aria-hidden="true" /> <span><b>Tiers and recognition</b> on the campus leaderboard</span>
        </li>
      </ul>
      <p className="am-fine">Reward amounts and tier rules are set by the ECLAT CONNECT team and shown in your dashboard.</p>
    </div>
  </>
);

/* ------------------------------------------------------------------ */
/* Application                                                         */
/* ------------------------------------------------------------------ */

const ApplicationStatus: React.FC<{ app: AmbassadorApplication }> = ({ app }) => (
  <div className="am-card am-status">
    <span className={`am-status-icon is-${app.status.toLowerCase()}`} aria-hidden="true">
      {app.status === 'APPROVED' ? <Check size={26} /> : <ClipboardList size={26} />}
    </span>
    <h2 id="am-apply-title">
      {app.status === 'PENDING' && 'Your application is with our team'}
      {app.status === 'MORE_INFO' && 'Our team needs a little more from you'}
      {app.status === 'APPROVED' && 'You are in. Welcome, ambassador.'}
    </h2>
    <p>
      {app.status === 'PENDING' && `Sent on ${shortDate(app.created_at) || 'your last visit'}. We will reply by email and in your notifications.`}
      {app.status === 'MORE_INFO' && (app.admin_note || 'Check your email for what we need.')}
      {app.status === 'APPROVED' && 'Your dashboard is being set up. Refresh this page in a moment.'}
    </p>
  </div>
);

const ApplyForm: React.FC<{ onDone: () => void; onToast: Props['onToast']; rejected?: AmbassadorApplication }> = ({ onDone, onToast, rejected }) => {
  const { user } = useAuth();
  const [f, setF] = useState({
    campus: 'LAUTECH, Ogbomoso',
    level: '',
    phone: user?.phone || '',
    instagram: '',
    tiktok: '',
    x: '',
    whatsapp_reach: '',
    reach: '',
    focus: 'BOTH',
    why: '',
    plan: '',
    agree: false,
  });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const [closed, setClosed] = useState(false);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setF(prev => ({ ...prev, [k]: e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProblem('');
    if (!f.campus.trim()) return setProblem('Tell us your campus or area.');
    if (!/^(\+?234|0)[789][01]\d{8}$/.test(f.phone.replace(/\s/g, ''))) return setProblem('Add a phone number our team can call, e.g. 0803 123 4567.');
    if (!f.instagram.trim() && !f.tiktok.trim() && !f.x.trim() && !f.whatsapp_reach.trim()) return setProblem('Add at least one social account or your WhatsApp status reach.');
    if (f.why.trim().length < 20) return setProblem('Tell us a little more about why you want to be an ambassador (a sentence or two).');
    if (f.plan.trim().length < 20) return setProblem('Tell us how you would promote ECLAT CONNECT (a sentence or two).');
    if (!f.agree) return setProblem('Please agree to the ambassador guidelines.');
    setBusy(true);
    try {
      await ambassadorApi.apply({
        campus: f.campus.trim(),
        level: f.level.trim() || undefined,
        phone: f.phone.replace(/\s/g, ''),
        socials: { instagram: f.instagram.trim() || undefined, tiktok: f.tiktok.trim() || undefined, x: f.x.trim() || undefined },
        whatsapp_reach: f.whatsapp_reach ? Number(f.whatsapp_reach) : undefined,
        estimated_reach: f.reach ? Number(f.reach) : undefined,
        focus: f.focus,
        why: f.why.trim(),
        promotion_plan: f.plan.trim(),
        agreed_guidelines: true,
      });
      onToast('Application sent. Our team will get back to you.', 'success');
      onDone();
    } catch (err: any) {
      if (!err?.status || err.status === 404 || err.status === 405 || err.status >= 500) setClosed(true);
      else setProblem(err?.message || 'Could not send your application. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  if (closed) {
    return (
      <div className="am-card am-status">
        <span className="am-status-icon" aria-hidden="true">
          <Megaphone size={26} />
        </span>
        <h2 id="am-apply-title">Applications open very soon</h2>
        <p>We are getting the programme ready. Your answers were not sent. Please try again in a few days, or talk to the ECLAT CONNECT team.</p>
      </div>
    );
  }

  return (
    <form className="am-card am-form" onSubmit={submit} noValidate>
      <h2 id="am-apply-title">Apply to become an ambassador</h2>
      {rejected && (
        <p className="am-note">
          Your last application was not accepted{rejected.admin_note ? `: ${rejected.admin_note}` : '.'} You can apply again.
        </p>
      )}
      <p className="am-form-sub">It takes about 3 minutes. Our team reviews every application.</p>

      <div className="am-grid-2">
        <label className="am-field">
          <span>Campus or area</span>
          <input value={f.campus} onChange={set('campus')} maxLength={80} />
        </label>
        <label className="am-field">
          <span>
            Level or role <em>Optional</em>
          </span>
          <input value={f.level} onChange={set('level')} placeholder="e.g. 300L Computer Science" maxLength={60} />
        </label>
      </div>

      <label className="am-field">
        <span>Phone number</span>
        <input type="tel" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="0803 123 4567" autoComplete="tel" />
      </label>

      <fieldset className="am-fieldset">
        <legend>Your reach (at least one)</legend>
        <div className="am-grid-2">
          <label className="am-field">
            <span>Instagram</span>
            <input value={f.instagram} onChange={set('instagram')} placeholder="@yourname" maxLength={40} />
          </label>
          <label className="am-field">
            <span>TikTok</span>
            <input value={f.tiktok} onChange={set('tiktok')} placeholder="@yourname" maxLength={40} />
          </label>
          <label className="am-field">
            <span>X (Twitter)</span>
            <input value={f.x} onChange={set('x')} placeholder="@yourname" maxLength={40} />
          </label>
          <label className="am-field">
            <span>WhatsApp status views (about)</span>
            <input type="number" min={0} inputMode="numeric" value={f.whatsapp_reach} onChange={set('whatsapp_reach')} placeholder="e.g. 300" />
          </label>
        </div>
        <label className="am-field">
          <span>
            Followers across all your accounts (about) <em>Optional</em>
          </span>
          <input type="number" min={0} inputMode="numeric" value={f.reach} onChange={set('reach')} placeholder="e.g. 2500" />
        </label>
      </fieldset>

      <fieldset className="am-fieldset">
        <legend>What would you focus on?</legend>
        <div className="am-choice">
          {[
            { v: 'USERS', label: 'Students and users', icon: Users },
            { v: 'VENDORS', label: 'Shops and artisans', icon: Store },
            { v: 'BOTH', label: 'Both', icon: Sparkles },
          ].map(({ v, label, icon: Icon }) => (
            <label key={v} className={`am-choice-item${f.focus === v ? ' is-on' : ''}`}>
              <input type="radio" name="focus" value={v} checked={f.focus === v} onChange={set('focus')} />
              <Icon size={18} aria-hidden="true" /> {label}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="am-field">
        <span>Why do you want to be an ECLAT CONNECT ambassador?</span>
        <textarea value={f.why} onChange={set('why')} rows={3} maxLength={600} />
      </label>
      <label className="am-field">
        <span>How would you promote ECLAT CONNECT? Content, events, shop visits…</span>
        <textarea value={f.plan} onChange={set('plan')} rows={3} maxLength={800} />
      </label>

      <label className="am-check">
        <input type="checkbox" checked={f.agree} onChange={set('agree')} />
        <span>
          I agree to the ambassador guidelines: honest promotion only, no fake accounts or shops, sellers sign up on their own phone, and I never ask anyone for
          their password or money.
        </span>
      </label>

      {problem && (
        <p className="am-error" role="alert">
          {problem}
        </p>
      )}

      <button type="submit" className="am-btn am-btn-lime am-btn-block" disabled={busy}>
        {busy ? 'Sending…' : <>Send my application <ArrowRight size={17} aria-hidden="true" /></>}
      </button>
    </form>
  );
};

/* ------------------------------------------------------------------ */
/* Ambassador dashboard                                                */
/* ------------------------------------------------------------------ */

type Tab = 'vendors' | 'users' | 'visits' | 'leaderboard';

const Dashboard: React.FC<{ me: AmbassadorMe; onToast: Props['onToast'] }> = ({ me, onToast }) => {
  const { user } = useAuth();
  const [period, setPeriod] = useState<'month' | 'all_time'>('month');
  const [tab, setTab] = useState<Tab>('vendors');
  const [copied, setCopied] = useState<'code' | 'link' | null>(null);
  const link = referralLink(me.code);
  const t: AmbassadorTotals = (period === 'month' ? me.month : me.all_time) || {};
  const all: AmbassadorTotals = me.all_time || {};
  const first = (user?.name || '').split(' ')[0];

  const copy = async (what: 'code' | 'link') => {
    const ok = await copyText(what === 'code' ? me.code : link);
    if (!ok) return onToast('Could not copy from this browser.', 'error');
    setCopied(what);
    window.setTimeout(() => setCopied(null), 1800);
  };
  const share = async () => {
    const text = `Join me on ECLAT CONNECT: buy, sell and hire around LAUTECH and Ogbomoso. Sign up with my code ${me.code}:`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'ECLAT CONNECT', text, url: link });
        return;
      } catch {
        return;
      }
    }
    copy('link');
  };
  const wa = `https://wa.me/?text=${encodeURIComponent(
    `Join me on ECLAT CONNECT: buy, sell and hire around LAUTECH and Ogbomoso. Sign up here with my code ${me.code}: ${link}`
  )}`;

  return (
    <div className="am am-dash">
      <header className="am-dhead">
        <div className="am-dhead-text">
          <span className="am-eyebrow is-light">
            <Crown size={14} aria-hidden="true" /> Ambassador{me.area ? ` · ${me.area}` : ''}
          </span>
          <h1>Hi {first || 'there'}, keep it growing.</h1>
          {me.tier && (
            <p className="am-tier-line">
              <span className="am-tier-badge">
                <Award size={15} aria-hidden="true" /> {me.tier.name}
              </span>
              {me.rank ? <span className="am-rank">#{me.rank} this month</span> : null}
              {me.status === 'PAUSED' && <span className="am-paused">Paused by the team</span>}
            </p>
          )}
        </div>

        <div className="am-codecard">
          <span className="am-codecard-label">Your code</span>
          <button type="button" className="am-code" onClick={() => copy('code')} aria-label={`Copy your code ${me.code}`}>
            {me.code} {copied === 'code' ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
          </button>
          <div className="am-codecard-actions">
            <a className="am-btn am-btn-wa" href={wa} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={16} aria-hidden="true" /> WhatsApp
            </a>
            <button type="button" className="am-btn am-btn-ghost" onClick={share}>
              <Share2 size={16} aria-hidden="true" /> Share
            </button>
            <button type="button" className="am-btn am-btn-ghost" onClick={() => copy('link')}>
              {copied === 'link' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied === 'link' ? 'Copied' : 'Link'}
            </button>
            <QrButton className="am-btn am-btn-ghost" url={link} title="Join ECLAT CONNECT" sub={`People scan this to sign up with your code ${me.code}. Print it for campus visits.`} />
          </div>
        </div>
      </header>

      <div className="am-period" role="tablist" aria-label="Period">
        {(['month', 'all_time'] as const).map(p => (
          <button key={p} type="button" role="tab" aria-selected={period === p} className={period === p ? 'is-on' : ''} onClick={() => setPeriod(p)}>
            {p === 'month' ? 'This month' : 'All time'}
          </button>
        ))}
      </div>

      <ul className="am-stats">
        <Stat icon={Users} label="Users joined" value={num(t.users_registered)} sub={`${num(t.users_active)} active`} />
        <Stat icon={Store} label="Vendors joined" value={num(t.vendors_registered)} sub={`${num(t.vendors_activated)} activated`} />
        <Stat icon={BadgeCheck} label="Vendors live" value={num(t.vendors_live)} sub={`${num(t.vendors_subscribed)} subscribed`} />
        <Stat icon={Sparkles} label="Points" value={num(t.points)} sub="ambassador points" tone="lime" />
      </ul>

      <div className="am-row">
        {me.tier && (
          <section className="am-card am-tier" aria-labelledby="am-tier-title">
            <h2 id="am-tier-title">
              <Target size={18} aria-hidden="true" /> Your tier
            </h2>
            <div className="am-tier-names">
              <b>{me.tier.name}</b>
              {me.tier.next_name && (
                <span>
                  Next: <b>{me.tier.next_name}</b>
                </span>
              )}
            </div>
            <div className="am-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(me.tier.progress || 0)}>
              <span style={{ width: `${Math.min(100, Math.max(0, me.tier.progress || 0))}%` }} />
            </div>
            <p className="am-muted">{me.tier.next_requirement || (me.tier.next_name ? 'Keep bringing in active users and live shops.' : 'You are at the top tier.')}</p>
          </section>
        )}

        <section className="am-card am-earn" aria-labelledby="am-earn-title">
          <h2 id="am-earn-title">
            <Wallet size={18} aria-hidden="true" /> Rewards
          </h2>
          <dl>
            <div>
              <dt>Earned</dt>
              <dd>{naira(all.earned)}</dd>
            </div>
            <div>
              <dt>Paid to you</dt>
              <dd>{naira(all.paid)}</dd>
            </div>
            <div className="is-owed">
              <dt>Still owed</dt>
              <dd>{naira(all.owed)}</dd>
            </div>
          </dl>
          <p className="am-muted">Rewards count once a user or shop qualifies under the programme rules. The team pays them out and records each payment.</p>
        </section>
      </div>

      {me.perks && me.perks.length > 0 && (
        <section className="am-card am-merch" aria-labelledby="am-merch-title">
          <h2 id="am-merch-title">
            <Gift size={18} aria-hidden="true" /> Merch and perks
          </h2>
          <ul>
            {me.perks.map(p => (
              <li key={p.name} className={p.received ? 'is-received' : p.eligible ? 'is-eligible' : ''}>
                <Shirt size={18} aria-hidden="true" />
                <span>{p.name}</span>
                <em>{p.received ? 'Received' : p.eligible ? 'Ready to collect' : p.note || 'Unlocks at a higher tier'}</em>
              </li>
            ))}
          </ul>
        </section>
      )}

      <nav className="am-tabs" role="tablist" aria-label="Your work">
        {(
          [
            ['vendors', 'My vendors', Store],
            ['users', 'My users', Users],
            ['visits', 'Visits', CalendarDays],
            ['leaderboard', 'Leaderboard', Trophy],
          ] as const
        ).map(([k, label, Icon]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>
            <Icon size={16} aria-hidden="true" /> {label}
          </button>
        ))}
      </nav>

      {tab === 'vendors' && <ReferralList kind="VENDOR" onToast={onToast} />}
      {tab === 'users' && <ReferralList kind="USER" onToast={onToast} />}
      {tab === 'visits' && <Visits onToast={onToast} />}
      {tab === 'leaderboard' && <Leaderboard />}
    </div>
  );
};

const Stat: React.FC<{ icon: React.ComponentType<any>; label: string; value: string; sub?: string; tone?: 'lime' }> = ({ icon: Icon, label, value, sub, tone }) => (
  <li className={`am-stat${tone ? ` is-${tone}` : ''}`}>
    <span className="am-stat-icon" aria-hidden="true">
      <Icon size={18} />
    </span>
    <span className="am-stat-value">{value}</span>
    <span className="am-stat-label">{label}</span>
    {sub && <span className="am-stat-sub">{sub}</span>}
  </li>
);

const useList = <T,>(fn: () => Promise<T[]>, deps: unknown[]) => {
  const [rows, setRows] = useState<T[] | null>(null);
  const [failed, setFailed] = useState(false);
  const reload = () => {
    setFailed(false);
    fn()
      .then(setRows)
      .catch(() => {
        setRows([]);
        setFailed(true);
      });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(reload, deps);
  return { rows, failed, reload, setRows };
};

const ReferralList: React.FC<{ kind: 'USER' | 'VENDOR'; onToast: Props['onToast'] }> = ({ kind, onToast }) => {
  const { rows, failed, reload } = useList(() => ambassadorApi.referrals(kind), [kind]);
  const [asking, setAsking] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const requestActivation = async (r: Referral) => {
    try {
      await ambassadorApi.requestActivation(r.id, note.trim());
      onToast('Sent. Our team will call them to confirm before activating.', 'success');
      setAsking(null);
      setNote('');
      reload();
    } catch (err: any) {
      onToast(err?.message || 'Could not send the request. Try again.', 'error');
    }
  };

  if (!rows) return <p className="am-muted am-pad">Loading…</p>;
  if (rows.length === 0)
    return (
      <div className="am-empty">
        {kind === 'VENDOR' ? <Store size={28} aria-hidden="true" /> : <Users size={28} aria-hidden="true" />}
        <p>
          {failed
            ? 'This list is not available yet.'
            : kind === 'VENDOR'
              ? 'No vendors yet. Visit a shop, open your link on their phone and help them sign up.'
              : 'No users yet. Share your link on WhatsApp and with your classmates.'}
        </p>
      </div>
    );

  return (
    <ul className="am-refs">
      {rows.map(r => {
        const st = STAGE[r.stage] || { label: r.stage, tone: 'wait' as const };
        return (
          <li key={r.id} className="am-ref">
            <span className="am-ref-avatar" aria-hidden="true">
              {r.name.trim().charAt(0).toUpperCase()}
            </span>
            <div className="am-ref-main">
              <div className="am-ref-top">
                <b>{r.name}</b>
                <span className={`am-pill is-${st.tone}`}>{st.label}</span>
              </div>
              <p className="am-ref-meta">
                {r.joined_at && <>Joined {shortDate(r.joined_at)}</>}
                {kind === 'VENDOR' && r.items_with_photos != null && <> · {r.items_with_photos >= 5 ? `${r.items_with_photos} items with photos` : `${r.items_with_photos} of 5 items with photos`}</>}
                {kind === 'VENDOR' && r.replied_to_customer && <> · replied to a customer</>}
                {r.points ? <> · {num(r.points)} pts</> : null}
              </p>
              {st.next && <p className="am-ref-next">{st.next}</p>}

              {kind === 'VENDOR' && r.stage === 'REGISTERED' && !r.activation_requested && (
                <>
                  {asking === r.id ? (
                    <div className="am-ask">
                      <label className="am-field">
                        <span>Note for the team (what happened with the email?)</span>
                        <input value={note} onChange={e => setNote(e.target.value)} maxLength={200} placeholder="e.g. Checked spam, resent twice, nothing arrived" />
                      </label>
                      <div className="am-ask-actions">
                        <button type="button" className="am-btn am-btn-royal" onClick={() => requestActivation(r)}>
                          <Phone size={15} aria-hidden="true" /> Ask the team to call and activate
                        </button>
                        <button type="button" className="am-btn am-btn-ghost" onClick={() => setAsking(null)}>
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button type="button" className="am-link" onClick={() => setAsking(r.id)}>
                      Email never arrived? Request activation
                    </button>
                  )}
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
};

const Visits: React.FC<{ onToast: Props['onToast'] }> = ({ onToast }) => {
  const { rows, failed, setRows } = useList(ambassadorApi.visits, []);
  const [open, setOpen] = useState(false);
  const [v, setV] = useState({ shop_name: '', area: '', type: 'BUSINESS' as 'BUSINESS' | 'ARTISAN', phone: '', note: '' });
  const [busy, setBusy] = useState(false);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (v.shop_name.trim().length < 2) return onToast('Type the shop name.', 'error');
    setBusy(true);
    try {
      const saved = await ambassadorApi.addVisit({ ...v, shop_name: v.shop_name.trim(), phone: v.phone.trim() || undefined, note: v.note.trim() || undefined });
      setRows(prev => [saved, ...(prev || [])]);
      setV({ shop_name: '', area: '', type: 'BUSINESS', phone: '', note: '' });
      setOpen(false);
      onToast('Visit saved. Follow up soon.', 'success');
    } catch (err: any) {
      onToast(err?.status === 404 ? 'Logging visits is not available yet.' : err?.message || 'Could not save the visit.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      {!open ? (
        <button type="button" className="am-btn am-btn-lime am-add" onClick={() => setOpen(true)}>
          <Plus size={17} aria-hidden="true" /> Log a visit
        </button>
      ) : (
        <form className="am-card am-form am-visit-form" onSubmit={save}>
          <div className="am-grid-2">
            <label className="am-field">
              <span>Shop or artisan name</span>
              <input value={v.shop_name} onChange={e => setV({ ...v, shop_name: e.target.value })} maxLength={80} />
            </label>
            <label className="am-field">
              <span>Area</span>
              <input value={v.area} onChange={e => setV({ ...v, area: e.target.value })} placeholder="e.g. Under G" maxLength={60} />
            </label>
            <label className="am-field">
              <span>Type</span>
              <select value={v.type} onChange={e => setV({ ...v, type: e.target.value as 'BUSINESS' | 'ARTISAN' })}>
                <option value="BUSINESS">Shop or business</option>
                <option value="ARTISAN">Artisan</option>
              </select>
            </label>
            <label className="am-field">
              <span>
                Their phone <em>Optional</em>
              </span>
              <input type="tel" value={v.phone} onChange={e => setV({ ...v, phone: e.target.value })} />
            </label>
          </div>
          <label className="am-field">
            <span>Note</span>
            <input value={v.note} onChange={e => setV({ ...v, note: e.target.value })} placeholder="e.g. Interested, come back Friday after 4pm" maxLength={200} />
          </label>
          <div className="am-ask-actions">
            <button type="submit" className="am-btn am-btn-royal" disabled={busy}>
              {busy ? 'Saving…' : 'Save visit'}
            </button>
            <button type="button" className="am-btn am-btn-ghost" onClick={() => setOpen(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {!rows ? (
        <p className="am-muted am-pad">Loading…</p>
      ) : rows.length === 0 ? (
        <div className="am-empty">
          <CalendarDays size={28} aria-hidden="true" />
          <p>{failed ? 'Visits are not available yet.' : 'Shops you visit but have not signed up yet go here, so you remember to follow up.'}</p>
        </div>
      ) : (
        <ul className="am-refs">
          {rows.map(r => (
            <li key={r.id} className="am-ref">
              <span className="am-ref-avatar is-visit" aria-hidden="true">
                <Store size={18} />
              </span>
              <div className="am-ref-main">
                <div className="am-ref-top">
                  <b>{r.shop_name}</b>
                  <span className="am-pill is-wait">{r.type === 'ARTISAN' ? 'Artisan' : 'Shop'}</span>
                </div>
                <p className="am-ref-meta">
                  {[r.area, shortDate(r.created_at), r.phone].filter(Boolean).join(' · ')}
                </p>
                {r.note && <p className="am-ref-next">{r.note}</p>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

const Leaderboard: React.FC = () => {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const { rows, failed } = useList(() => ambassadorApi.leaderboard(period), [period]);
  const top = useMemo(() => (rows || []).slice(0, 20), [rows]);

  return (
    <section className="am-card am-board" aria-label="Leaderboard">
      <div className="am-period is-small" role="tablist" aria-label="Leaderboard period">
        {(['week', 'month'] as const).map(p => (
          <button key={p} type="button" role="tab" aria-selected={period === p} className={period === p ? 'is-on' : ''} onClick={() => setPeriod(p)}>
            This {p}
          </button>
        ))}
      </div>
      {!rows ? (
        <p className="am-muted am-pad">Loading…</p>
      ) : top.length === 0 ? (
        <div className="am-empty">
          <Trophy size={28} aria-hidden="true" />
          <p>{failed ? 'The leaderboard is not available yet.' : 'No rankings yet this period. Be the first.'}</p>
        </div>
      ) : (
        <ol className="am-board-list">
          {top.map(r => (
            <li key={`${r.rank}-${r.name}`} className={r.is_me ? 'is-me' : ''}>
              <span className={`am-board-rank${r.rank <= 3 ? ` is-top${r.rank}` : ''}`}>{r.rank}</span>
              <span className="am-board-name">
                {r.name}
                {r.is_me && <em> (you)</em>}
                {r.area && <small>{r.area}</small>}
              </span>
              <span className="am-board-pts">{num(r.points)} pts</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
};

export default AmbassadorPage;

