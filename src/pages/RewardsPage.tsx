import { QrButton } from '../components/QrCode';
import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Gift,
  History,
  Lock,
  Megaphone,
  MessageCircle,
  PackageCheck,
  Rocket,
  Search,
  Share2,
  ShieldCheck,
  Shirt,
  Sparkles,
  Star,
  Store,
  Ticket,
  Trophy,
  UserPlus,
  UserRound,
  Wallet,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  EarnWay,
  LeagueRow,
  PointsEntry,
  PointsMe,
  Redemption,
  Reward,
  announcePointsChanged,
  cp,
  pointsApi,
} from '../points/api';
import { referralLink } from '../ambassador/referral';
import { copyText } from '../utils/share';
import '../styles/rewards.css';

/* Connect Points: the user's rewards page.
   - Balance, level and progress, today's points, and the daily check-in streak.
   - Earn: the ways to earn, as the server lists them (points and limits are set by management).
   - Rewards: the catalogue, redeeming, and the user's own redemptions.
   - League: the Connect Campus League (this week or month, my campus or everyone).
   - History: every point in and out.
   Nothing here moves money. Redeeming asks the team, who fulfil it. */

interface Props {
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

type Tab = 'earn' | 'rewards' | 'league' | 'history';
type Load<T> = { state: 'loading' } | { state: 'ok'; data: T } | { state: 'none' } | { state: 'error' };

const num = (n?: number) => Number(n || 0).toLocaleString();
const shortDate = (raw?: string) => {
  const d = raw ? new Date(raw) : null;
  return d && !isNaN(d.getTime()) ? d.toLocaleDateString('en-NG', { day: 'numeric', month: 'short' }) : '';
};

/* Where each "way to earn" button goes */
const ACTIONS: Record<string, { label: string; page?: string; icon: React.ComponentType<any> }> = {
  POST_REQUEST: { label: 'Post a request', page: 'Post What I Need', icon: Megaphone },
  BROWSE: { label: 'Browse', page: 'Products', icon: Search },
  MESSAGES: { label: 'Open messages', page: 'Messages', icon: MessageCircle },
  REVIEW: { label: 'Write a review', page: 'My Reviews', icon: Star },
  PROFILE: { label: 'Finish profile', page: 'Account', icon: UserRound },
  INVITE: { label: 'Invite friends', icon: UserPlus },
  CHECK_IN: { label: 'Check in', icon: Flame },
  SELL: { label: 'Sell an item', page: 'Sell Pre-owned Item', icon: Wallet },
};

const KIND_ICON: Record<string, React.ComponentType<any>> = {
  CREDIT: Wallet,
  BOOST: Rocket,
  MERCH: Shirt,
  VOUCHER: Ticket,
  PERK: Sparkles,
};

export const RewardsPage: React.FC<Props> = ({ onNavigate, onToast }) => {
  const { user, isAuthenticated } = useAuth();
  const [me, setMe] = useState<Load<PointsMe>>({ state: 'loading' });
  const [tab, setTab] = useState<Tab>('earn');
  // Which sign-in state the answer in `me` belongs to, so a signed-in person never sees
  // the "switching on soon" page meant for an answer that is not theirs yet
  const [meFor, setMeFor] = useState<boolean | null>(null);

  const load = async () => {
    if (!isAuthenticated) {
      setMeFor(false);
      return setMe({ state: 'none' });
    }
    try {
      const r = await pointsApi.me();
      setMe(r && typeof r.balance === 'number' ? { state: 'ok', data: r } : { state: 'none' });
    } catch (err: any) {
      setMe(err?.status >= 500 || !err?.status ? { state: 'error' } : { state: 'none' });
    }
    setMeFor(true);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const refresh = () => {
    load();
    announcePointsChanged();
  };

  if (!isAuthenticated) return <Intro onNavigate={onNavigate} signedOut />;
  if (me.state === 'loading' || meFor !== true)
    return (
      <div className="rw rw-center" aria-live="polite">
        <span className="rw-spinner" aria-hidden="true" />
        <p>Loading your points…</p>
      </div>
    );
  if (me.state === 'error')
    return (
      <div className="rw rw-center">
        <p>We could not load your points. Check your connection and try again.</p>
        <button type="button" className="rw-btn rw-btn-royal" onClick={load}>
          Try again
        </button>
      </div>
    );
  if (me.state === 'none') return <Intro onNavigate={onNavigate} />;

  const p = me.data;
  const first = (user?.name || '').split(' ')[0];

  return (
    <div className="rw">
      <header className="rw-hero">
        <div className="rw-hero-main">
          <span className="rw-eyebrow">
            <Sparkles size={14} aria-hidden="true" /> Connect Points
          </span>
          <h1>{first ? `${first}, you have` : 'You have'}</h1>
          <p className="rw-balance">
            <b>{num(p.balance)}</b> <span>CP</span>
          </p>
          <p className="rw-hero-meta">
            {p.level && (
              <span className="rw-level-badge">
                <Award size={15} aria-hidden="true" /> {p.level.name}
              </span>
            )}
            {p.pending ? (
              <span className="rw-meta-pill">
                <Clock size={14} aria-hidden="true" /> {cp(p.pending)} on hold
              </span>
            ) : null}
            {p.league_rank ? (
              <span className="rw-meta-pill">
                <Trophy size={14} aria-hidden="true" /> #{p.league_rank} {p.campus ? `at ${p.campus}` : 'this week'}
              </span>
            ) : null}
          </p>
          {/* What a point is worth in naira is kept private on purpose (owner's decision, 9 Dec) */}
        </div>

        <Streak me={p} onToast={onToast} onDone={refresh} />
      </header>

      <NextReward balance={p.balance} onOpen={k => setTab(k)} />

      <div className="rw-row">
        {p.level && (
          <section className="rw-card rw-level" aria-labelledby="rw-level-title">
            <h2 id="rw-level-title">
              <Award size={18} aria-hidden="true" /> Your level
            </h2>
            <div className="rw-level-names">
              <b>{p.level.name}</b>
              {p.level.next_name && (
                <span>
                  Next: <b>{p.level.next_name}</b>
                </span>
              )}
            </div>
            {p.level.next_name ? (
              <>
                <div className="rw-bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(p.level.progress || 0)} aria-label={`Progress to ${p.level.next_name}`}>
                  <span style={{ width: `${Math.max(3, Math.min(100, p.level.progress || 0))}%` }} />
                </div>
                {p.level.points_to_next ? (
                  <p className="rw-muted">
                    {cp(p.level.points_to_next)} more to reach {p.level.next_name}.
                  </p>
                ) : null}
              </>
            ) : (
              <p className="rw-muted">You are at the top level. Well done.</p>
            )}
            {p.level.perks?.length ? (
              <ul className="rw-perks">
                {p.level.perks.map(k => (
                  <li key={k}>
                    <Check size={15} aria-hidden="true" /> {k}
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        )}

        <section className="rw-card rw-today" aria-labelledby="rw-today-title">
          <h2 id="rw-today-title">
            <Sparkles size={18} aria-hidden="true" /> Everyday points
          </h2>
          <p className="rw-today-num">
            <b>{num(p.today?.earned)}</b>
            {p.today?.cap ? <span> of {num(p.today.cap)} CP today</span> : <span> CP today</span>}
          </p>
          <ul className="rw-limits">
            {(
              [
                ['Today', p.today, 'Come back tomorrow.'],
                ['This week', p.week, 'Opens again on Monday.'],
                ['This month', p.month, 'Opens again next month.'],
              ] as const
            )
              .filter(([, l]) => l?.cap)
              .map(([label, l, again]) => {
                const full = (l!.earned || 0) >= (l!.cap || 0);
                return (
                  <li key={label} className={full ? 'is-full' : ''}>
                    <span className="rw-limit-label">
                      {label}
                      <b>
                        {num(l!.earned)} / {num(l!.cap)}
                      </b>
                    </span>
                    <span className="rw-bar is-lime" aria-hidden="true">
                      <span style={{ width: `${Math.min(100, ((l!.earned || 0) / (l!.cap || 1)) * 100)}%` }} />
                    </span>
                    {full && <small>Limit reached. {again}</small>}
                  </li>
                );
              })}
          </ul>
          <p className="rw-muted">
            Limits keep points fair for everyone. Deals and invites do not count toward them. Lifetime: <b>{cp(p.lifetime ?? p.balance)}</b>
          </p>
        </section>
      </div>

      <div className="rw-tabs" role="tablist" aria-label="Connect Points">
        {(
          [
            ['earn', 'Earn', Sparkles],
            ['rewards', 'Rewards', Gift],
            ['league', 'League', Trophy],
            ['history', 'History', History],
          ] as const
        ).map(([k, label, Icon]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'is-on' : ''} onClick={() => setTab(k)}>
            <Icon size={16} aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      {tab === 'earn' && <Earn key={p.streak?.checked_in_today ? 'in' : 'out'} me={p} onNavigate={onNavigate} onToast={onToast} onCheckIn={refresh} />}
      {tab === 'rewards' && <Rewards balance={p.balance} onToast={onToast} onRedeemed={refresh} />}
      {tab === 'league' && <League campus={p.campus} />}
      {tab === 'history' && <HistoryList />}

      <p className="rw-fine">
        Points have no cash value outside ECLAT CONNECT and cannot be sold or transferred. Points from deals that are cancelled, reported or found to be fake are taken back. The team may change how many points each action gives.
      </p>
    </div>
  );
};

/* The goal that makes points concrete: the nearest reward, how far away it is, and the quickest ways there */
const NextReward: React.FC<{ balance: number; onOpen: (tab: Tab) => void }> = ({ balance, onOpen }) => {
  const [rewards, setRewards] = useState<Reward[] | null>(null);
  const [ways, setWays] = useState<EarnWay[]>([]);
  useEffect(() => {
    let live = true;
    pointsApi.rewards().then(r => live && setRewards(r)).catch(() => live && setRewards([]));
    pointsApi.ways().then(w => live && setWays(w)).catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  if (!rewards || rewards.length === 0) return null;

  // The server marks a reward "not available" both when points are short ("Need 795 more CP") and when a
  // higher level is needed ("Requires Explorer level"). Short on points is exactly the goal to show, so only
  // level-locked rewards are left out (unless every reward is level-locked)
  const inStock = rewards.filter(r => (r as any).active !== false && (r.stock == null || r.stock > 0) && r.cost > 0);
  const levelLocked = (r: Reward) => r.available === false && r.cost <= balance ? true : r.available === false && /level/i.test(r.unavailable_reason || '');
  const reachable = inStock.filter(r => !levelLocked(r));
  const open = (reachable.length ? reachable : inStock).sort((a, b) => a.cost - b.cost);
  if (open.length === 0) return null;
  const affordable = open.filter(r => r.cost <= balance && r.available !== false);
  const now = affordable[affordable.length - 1];
  const next = open.find(r => r.cost > balance);
  const best = [...ways].filter(w => w.points > 0).sort((a, b) => b.points - a.points).slice(0, 3);
  const pct = next ? Math.max(3, Math.min(100, (balance / next.cost) * 100)) : 100;

  return (
    <section className="rw-card rw-next" aria-labelledby="rw-next-title">
      <div className="rw-next-goal">
        <h2 id="rw-next-title">
          <Gift size={18} aria-hidden="true" /> {now && !next ? 'You can get a reward now' : 'Your next reward'}
        </h2>
        {next ? (
          <>
            <p className="rw-next-name">
              <b>{next.title}</b> <span>{cp(next.cost)}</span>
            </p>
            <div className="rw-bar" role="progressbar" aria-valuemin={0} aria-valuemax={next.cost} aria-valuenow={balance} aria-label={`Points towards ${next.title}`}>
              <span style={{ width: `${pct}%` }} />
            </div>
            <p className="rw-muted">
              <b>{cp(next.cost - balance)}</b> more to go.
              {levelLocked(next) && next.unavailable_reason ? ` ${next.unavailable_reason}.` : ''}
              {now ? ` You can already get ${now.title}.` : ''}
            </p>
          </>
        ) : (
          <p className="rw-next-name">
            <b>{now!.title}</b> <span>{cp(now!.cost)}</span>
          </p>
        )}
        {now && (
          <button type="button" className="rw-btn rw-btn-lime rw-btn-sm" onClick={() => onOpen('rewards')}>
            See rewards you can get <ArrowRight size={15} aria-hidden="true" />
          </button>
        )}
      </div>
      {best.length > 0 && (
        <div className="rw-next-ways">
          <h3>Quickest ways to earn</h3>
          <ul>
            {best.map(w => (
              <li key={w.key}>
                <span>{w.title}</span>
                <b>+{num(w.points)}</b>
              </li>
            ))}
          </ul>
          <button type="button" className="rw-link" onClick={() => onOpen('earn')}>
            All ways to earn
          </button>
        </div>
      )}
    </section>
  );
};

/* Signed out, or the server has no points yet */
const Intro: React.FC<{ onNavigate: Props['onNavigate']; signedOut?: boolean }> = ({ onNavigate, signedOut }) => (
  <div className="rw">
    <header className="rw-hero is-intro">
      <div className="rw-hero-main">
        <span className="rw-eyebrow">
          <Sparkles size={14} aria-hidden="true" /> Connect Points
        </span>
        <h1>Get rewarded for using ECLAT CONNECT.</h1>
        <p className="rw-lead">
          Earn Connect Points (CP) when you post what you need, chat with sellers, leave honest reviews, invite friends and check in each day. Use them for rewards.
        </p>
        {signedOut ? (
          <button type="button" className="rw-btn rw-btn-lime" onClick={() => onNavigate('Auth')}>
            Sign in to start earning <ArrowRight size={16} aria-hidden="true" />
          </button>
        ) : (
          <p className="rw-soon">
            <Clock size={16} aria-hidden="true" /> Connect Points are switching on soon. What you do now will count from launch day.
          </p>
        )}
      </div>
    </header>
    <ul className="rw-steps">
      {[
        { icon: Sparkles, t: 'Earn', d: 'Every useful thing you do on ECLAT CONNECT earns points, with a fair daily limit.' },
        { icon: Flame, t: 'Keep a streak', d: 'Check in each day. Longer streaks give bonus points.' },
        { icon: Award, t: 'Level up', d: 'Go from Newbie to Legend and unlock better rewards.' },
        { icon: Gift, t: 'Redeem', d: 'Swap points for rewards like listing boosts, merch and vouchers.' },
      ].map(s => (
        <li key={s.t} className="rw-card">
          <span className="rw-step-icon" aria-hidden="true">
            <s.icon size={22} />
          </span>
          <b>{s.t}</b>
          <p>{s.d}</p>
        </li>
      ))}
    </ul>
  </div>
);

/* Seven dots for the week, and the check-in button */
const Streak: React.FC<{ me: PointsMe; onToast: Props['onToast']; onDone: () => void }> = ({ me, onToast, onDone }) => {
  const [busy, setBusy] = useState(false);
  const s = me.streak;
  if (!s) return null;
  const days = s.days || 0;
  const inWeek = days === 0 ? 0 : ((days - 1) % 7) + 1;

  const checkIn = async () => {
    setBusy(true);
    try {
      const r = await pointsApi.checkIn();
      onToast(r?.points ? `Checked in. +${num(r.points)} CP` : 'Checked in for today.', 'success');
      onDone();
    } catch (err: any) {
      onToast(err?.status === 409 ? 'You already checked in today.' : err?.status === 404 ? 'Check-ins are not on the server yet.' : 'Could not check in. Try again.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rw-streak" aria-labelledby="rw-streak-title">
      <h2 id="rw-streak-title">
        <Flame size={18} aria-hidden="true" /> {days} day streak
      </h2>
      <ol className="rw-dots" aria-label={`${inWeek} of 7 days this week`}>
        {Array.from({ length: 7 }, (_, i) => (
          <li key={i} className={i < inWeek ? 'is-on' : ''}>
            {i < inWeek ? <Check size={13} aria-hidden="true" /> : i + 1}
          </li>
        ))}
      </ol>
      {s.protection_tokens ? (
        <p className="rw-shield" title="If you miss a day, a token saves your streak. It is used for you.">
          <ShieldCheck size={15} aria-hidden="true" /> {s.protection_tokens} streak {s.protection_tokens === 1 ? 'saver' : 'savers'}: miss a day and your streak stays
        </p>
      ) : null}
      {s.next_bonus_day && s.next_bonus_points ? (
        <p className="rw-streak-note">
          Day {s.next_bonus_day} bonus: +{num(s.next_bonus_points)} CP
        </p>
      ) : s.best ? (
        <p className="rw-streak-note">Best: {s.best} days</p>
      ) : null}
      {s.checked_in_today ? (
        <p className="rw-checked">
          <CheckCircle2 size={17} aria-hidden="true" /> Checked in today
        </p>
      ) : (
        <button type="button" className="rw-btn rw-btn-lime rw-btn-block" onClick={checkIn} disabled={busy}>
          <Flame size={16} aria-hidden="true" /> {busy ? 'Checking in…' : s.today_points ? `Check in · +${num(s.today_points)} CP` : 'Check in for today'}
        </button>
      )}
    </section>
  );
};

const useList = <T,>(fn: () => Promise<T[]>, deps: unknown[]) => {
  const [rows, setRows] = useState<Load<T[]>>({ state: 'loading' });
  const reload = () => {
    setRows({ state: 'loading' });
    fn()
      .then(data => setRows({ state: 'ok', data }))
      .catch((err: any) => setRows(err?.status === 404 || err?.status === 405 ? { state: 'none' } : { state: 'error' }));
  };
  useEffect(reload, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return [rows, reload] as const;
};

const Blank: React.FC<{ rows: Load<unknown>; none: string; empty?: string; onRetry: () => void; count?: number }> = ({ rows, none, empty, onRetry, count }) => {
  if (rows.state === 'loading')
    return (
      <div className="rw-blank" aria-live="polite">
        <span className="rw-spinner is-sm" aria-hidden="true" />
      </div>
    );
  if (rows.state === 'none') return <p className="rw-blank">{none}</p>;
  if (rows.state === 'error')
    return (
      <p className="rw-blank">
        Could not load this.{' '}
        <button type="button" className="rw-link" onClick={onRetry}>
          Try again
        </button>
      </p>
    );
  if (count === 0 && empty) return <p className="rw-blank">{empty}</p>;
  return null;
};

/* Ways to earn */
const Earn: React.FC<{ me: PointsMe; onNavigate: Props['onNavigate']; onToast: Props['onToast']; onCheckIn: () => void }> = ({ me, onNavigate, onToast, onCheckIn }) => {
  const [rows, reload] = useList(pointsApi.ways, []);
  const [copied, setCopied] = useState(false);
  const link = me.invite_code ? referralLink(me.invite_code) : '';

  const go = async (w: EarnWay) => {
    const a = ACTIONS[w.action || ''];
    if (w.action === 'INVITE') return document.getElementById('rw-invite')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (w.action === 'CHECK_IN') {
      try {
        const r = await pointsApi.checkIn();
        onToast(r?.points ? `Checked in. +${num(r.points)} CP` : 'Checked in for today.', 'success');
        onCheckIn();
        reload();
      } catch (err: any) {
        onToast(err?.status === 409 ? 'You already checked in today.' : 'Could not check in. Try again.', 'error');
      }
      return;
    }
    if (a?.page) onNavigate(a.page);
  };

  const copy = async () => {
    if (!(await copyText(link))) return onToast('Could not copy from this browser.', 'error');
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };
  const share = async () => {
    const text = 'Join me on ECLAT CONNECT: buy, sell and hire around LAUTECH and Ogbomoso.';
    if (navigator.share) {
      try {
        await navigator.share({ title: 'ECLAT CONNECT', text, url: link });
      } catch {
        // closed the share sheet
      }
      return;
    }
    copy();
  };

  const list = rows.state === 'ok' ? rows.data : [];

  return (
    <div className="rw-earn">
      <section className="rw-card" aria-labelledby="rw-earn-title">
        <h2 id="rw-earn-title">
          <Sparkles size={18} aria-hidden="true" /> Ways to earn
        </h2>
        <Blank rows={rows} none="The list of ways to earn is not on the server yet." empty="No ways to earn right now. Check back soon." onRetry={reload} count={list.length} />
        {list.length > 0 && (
          <ul className="rw-ways">
            {list.map(w => {
              const a = ACTIONS[w.action || ''];
              const Icon = a?.icon || Sparkles;
              return (
                <li key={w.key} className={w.done ? 'is-done' : ''}>
                  <span className="rw-way-icon" aria-hidden="true">
                    {w.done ? <Check size={20} /> : <Icon size={20} />}
                  </span>
                  <div className="rw-way-text">
                    <b>{w.title}</b>
                    {w.description && <span>{w.description}</span>}
                    {w.limit_note && <small>{w.limit_note}</small>}
                  </div>
                  <span className="rw-way-pts">+{num(w.points)} CP</span>
                  {w.done ? (
                    <span className="rw-way-done">Done</span>
                  ) : a ? (
                    <button type="button" className="rw-btn rw-btn-ghost rw-btn-sm" onClick={() => go(w)}>
                      {a.label}
                    </button>
                  ) : (
                    <span />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {link && (
        <section className="rw-card rw-invite" id="rw-invite" aria-labelledby="rw-invite-title">
          <div>
            <h2 id="rw-invite-title">
              <UserPlus size={18} aria-hidden="true" /> Invite friends
            </h2>
            <p className="rw-muted">You earn points when a friend joins with your link and starts using ECLAT CONNECT.</p>
          </div>
          <div className="rw-invite-box">
            <code>{link.replace(/^https?:\/\//, '')}</code>
            <div className="rw-invite-actions">
              <a
                className="rw-btn rw-btn-wa"
                href={`https://wa.me/?text=${encodeURIComponent(`Join me on ECLAT CONNECT: buy, sell and hire around LAUTECH and Ogbomoso. ${link}`)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle size={16} aria-hidden="true" /> WhatsApp
              </a>
              <button type="button" className="rw-btn rw-btn-ghost" onClick={share}>
                <Share2 size={16} aria-hidden="true" /> Share
              </button>
              <button type="button" className="rw-btn rw-btn-ghost" onClick={copy}>
                {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />} {copied ? 'Copied' : 'Copy'}
              </button>
              <QrButton className="rw-btn rw-btn-ghost" url={link} title="Join me on ECLAT CONNECT" sub="Friends scan this to sign up with your invite." />
            </div>
          </div>
        </section>
      )}
    </div>
  );
};

/* The rewards catalogue and the user's redemptions */
const Rewards: React.FC<{ balance: number; onToast: Props['onToast']; onRedeemed: () => void }> = ({ balance, onToast, onRedeemed }) => {
  const [rows, reload] = useList(pointsApi.rewards, []);
  const [mine, reloadMine] = useList(pointsApi.redemptions, []);
  const [pick, setPick] = useState<Reward | null>(null);
  const [busy, setBusy] = useState(false);

  const redeem = async () => {
    if (!pick) return;
    setBusy(true);
    try {
      await pointsApi.redeem(pick.id);
      onToast(`Done. Our team will get ${pick.title} to you.`, 'success');
      setPick(null);
      onRedeemed();
      reload();
      reloadMine();
    } catch (err: any) {
      onToast(
        err?.status === 409 || err?.status === 422
          ? err?.message || 'This reward cannot be taken right now.'
          : err?.status === 404
            ? 'Redeeming is not on the server yet.'
            : 'Could not redeem. Try again.',
        'error'
      );
    } finally {
      setBusy(false);
    }
  };

  const list = rows.state === 'ok' ? rows.data : [];
  const myList = mine.state === 'ok' ? mine.data : [];

  return (
    <div className="rw-rewards">
      <Blank rows={rows} none="The rewards catalogue is not on the server yet." empty="No rewards right now. New ones are added often." onRetry={reload} count={list.length} />
      {list.length > 0 && (
        <ul className="rw-catalogue">
          {list.map(r => {
            const Icon = KIND_ICON[r.kind || ''] || Gift;
            const out = r.stock === 0;
            const locked = r.available === false || out;
            const short = !locked && balance < r.cost;
            return (
              <li key={r.id} className={`rw-reward${locked ? ' is-locked' : ''}`}>
                <div className="rw-reward-art">
                  {r.image_url ? <img src={r.image_url} alt="" loading="lazy" /> : <Icon size={34} aria-hidden="true" />}
                  {r.kind && <span className="rw-reward-kind">{r.kind.toLowerCase()}</span>}
                </div>
                <div className="rw-reward-body">
                  <b>{r.title}</b>
                  {r.sponsor_name && (
                    <small className="rw-sponsor">
                      <Store size={13} aria-hidden="true" /> From {r.sponsor_name}
                    </small>
                  )}
                  {r.description && <p>{r.description}</p>}
                  <p className="rw-reward-cost">{cp(r.cost)}</p>
                  {typeof r.stock === 'number' && r.stock > 0 && r.stock <= 10 && <small className="rw-stock">Only {r.stock} left</small>}
                </div>
                {locked ? (
                  <p className="rw-reward-lock">
                    <Lock size={14} aria-hidden="true" />{' '}
                    {out ? 'Out of stock' : r.unavailable_reason || (r.min_level_name ? `Unlocks at ${r.min_level_name}` : 'Not available yet')}
                  </p>
                ) : short ? (
                  <p className="rw-reward-lock">{cp(r.cost - balance)} more needed</p>
                ) : (
                  <button type="button" className="rw-btn rw-btn-royal rw-btn-block" onClick={() => setPick(r)}>
                    Redeem
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <section className="rw-card" aria-labelledby="rw-mine-title">
        <h2 id="rw-mine-title">
          <PackageCheck size={18} aria-hidden="true" /> My rewards
        </h2>
        <Blank rows={mine} none="Your rewards will show here." empty="Rewards you redeem will show here." onRetry={reloadMine} count={myList.length} />
        {myList.length > 0 && (
          <ul className="rw-mine">
            {myList.map(m => (
              <RedemptionRow key={m.id} r={m} />
            ))}
          </ul>
        )}
      </section>

      {pick && (
        <div className="rw-modal-back" onClick={() => !busy && setPick(null)}>
          <div className="rw-modal" role="dialog" aria-modal="true" aria-labelledby="rw-confirm-title" onClick={e => e.stopPropagation()}>
            <button type="button" className="rw-modal-x" onClick={() => setPick(null)} aria-label="Close" disabled={busy}>
              <X size={18} />
            </button>
            <span className="rw-step-icon" aria-hidden="true">
              <Gift size={24} />
            </span>
            <h2 id="rw-confirm-title">Redeem {pick.title}?</h2>
            <dl className="rw-confirm">
              <div>
                <dt>Cost</dt>
                <dd>{cp(pick.cost)}</dd>
              </div>
              <div>
                <dt>Balance after</dt>
                <dd>{cp(balance - pick.cost)}</dd>
              </div>
            </dl>
            <p className="rw-muted">Our team gets your request and sends the reward. You will see it under My rewards. If we cannot send it, your points come back.</p>
            <div className="rw-modal-actions">
              <button type="button" className="rw-btn rw-btn-ghost" onClick={() => setPick(null)} disabled={busy}>
                Cancel
              </button>
              <button type="button" className="rw-btn rw-btn-royal" onClick={redeem} disabled={busy}>
                {busy ? 'Redeeming…' : `Redeem for ${cp(pick.cost)}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const RSTATUS: Record<Redemption['status'], { label: string; tone: string }> = {
  PENDING: { label: 'On its way', tone: 'wait' },
  FULFILLED: { label: 'Received', tone: 'good' },
  REJECTED: { label: 'Not sent · points returned', tone: 'off' },
  CANCELLED: { label: 'Cancelled', tone: 'off' },
};

const RedemptionRow: React.FC<{ r: Redemption }> = ({ r }) => {
  const s = RSTATUS[r.status] || RSTATUS.PENDING;
  return (
    <li>
      <div>
        <b>{r.reward_title}</b>
        <small>
          {cp(r.cost)}
          {r.created_at ? ` · ${shortDate(r.created_at)}` : ''}
        </small>
        {r.code && (
          <small className="rw-code">
            Code: <code>{r.code}</code>
          </small>
        )}
        {r.note && <small>{r.note}</small>}
      </div>
      <span className={`rw-pill is-${s.tone}`}>{s.label}</span>
    </li>
  );
};

/* Connect Campus League */
const League: React.FC<{ campus?: string }> = ({ campus }) => {
  const [period, setPeriod] = useState<'week' | 'month'>('week');
  const [scope, setScope] = useState<'campus' | 'all'>('campus');
  const [rows, reload] = useList(() => pointsApi.league(period, scope), [period, scope]);
  const list = rows.state === 'ok' ? rows.data : [];

  return (
    <section className="rw-card rw-league" aria-labelledby="rw-league-title">
      <div className="rw-league-head">
        <h2 id="rw-league-title">
          <Trophy size={18} aria-hidden="true" /> Connect Campus League
        </h2>
        <div className="rw-toggles">
          <div className="rw-seg" role="tablist" aria-label="Period">
            {(['week', 'month'] as const).map(k => (
              <button key={k} type="button" role="tab" aria-selected={period === k} className={period === k ? 'is-on' : ''} onClick={() => setPeriod(k)}>
                This {k}
              </button>
            ))}
          </div>
          <div className="rw-seg" role="tablist" aria-label="Who">
            {(['campus', 'all'] as const).map(k => (
              <button key={k} type="button" role="tab" aria-selected={scope === k} className={scope === k ? 'is-on' : ''} onClick={() => setScope(k)}>
                {k === 'campus' ? campus || 'My campus' : 'Everyone'}
              </button>
            ))}
          </div>
        </div>
      </div>
      <Blank rows={rows} none="The league is not on the server yet." empty="No one has points yet this period. Be the first." onRetry={reload} count={list.length} />
      {list.length > 0 && (
        <ol className="rw-board">
          {list.map((r: LeagueRow) => (
            <li key={`${r.rank}-${r.name}`} className={r.is_me ? 'is-me' : ''}>
              <span className={`rw-rank${r.rank <= 3 ? ` is-top is-${r.rank}` : ''}`}>{r.rank}</span>
              <div className="rw-board-name">
                <b>
                  {r.name}
                  {r.is_me ? ' (you)' : ''}
                </b>
                <small>{[r.level_name, scope === 'all' ? r.campus : ''].filter(Boolean).join(' · ')}</small>
              </div>
              <span className="rw-board-pts">{cp(r.points)}</span>
            </li>
          ))}
        </ol>
      )}
      <p className="rw-muted rw-league-note">Only points earned in this period count. Points that are taken back drop off the table.</p>
    </section>
  );
};

/* Every point in and out */
const HistoryList: React.FC = () => {
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<PointsEntry[]>([]);
  const [state, setState] = useState<Load<null>>({ state: 'loading' });
  const [more, setMore] = useState(true);

  const fetchPage = (n: number) => {
    if (n === 0) setState({ state: 'loading' });
    pointsApi
      .history(n)
      .then(data => {
        setRows(prev => (n === 0 ? data : [...prev, ...data]));
        setMore(data.length >= 20);
        setPage(n);
        setState({ state: 'ok', data: null });
      })
      .catch((err: any) => setState(err?.status === 404 ? { state: 'none' } : { state: 'error' }));
  };
  useEffect(() => fetchPage(0), []);

  return (
    <section className="rw-card" aria-labelledby="rw-history-title">
      <h2 id="rw-history-title">
        <History size={18} aria-hidden="true" /> Points history
      </h2>
      <Blank rows={state} none="Your points history is not on the server yet." empty="No points yet. Start with the ways to earn." onRetry={() => fetchPage(0)} count={rows.length} />
      {rows.length > 0 && (
        <>
          <ul className="rw-history">
            {rows.map(e => (
              <li key={e.id} className={e.status === 'REVERSED' ? 'is-reversed' : ''}>
                <div>
                  <b>{e.reason}</b>
                  <small>
                    {shortDate(e.created_at)}
                    {e.status === 'PENDING' ? ' · pending check' : e.status === 'REVERSED' ? ' · taken back' : ''}
                  </small>
                </div>
                <span className={`rw-delta${e.points < 0 ? ' is-minus' : ''}`}>
                  {e.points > 0 ? '+' : ''}
                  {num(e.points)} CP
                </span>
              </li>
            ))}
          </ul>
          {more && (
            <button type="button" className="rw-btn rw-btn-ghost rw-btn-block" onClick={() => fetchPage(page + 1)}>
              Show more
            </button>
          )}
        </>
      )}
    </section>
  );
};

export default RewardsPage;
