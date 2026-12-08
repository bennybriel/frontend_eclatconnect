import React, { useEffect, useRef, useState } from 'react';
import { Award, Clock, Sparkles, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { showLocalNotification } from '../utils/notify';
import { POINTS_CHANGED, PointsMe, announcePointsChanged, pointsApi } from './api';
import '../styles/pointsPop.css';

/* "+20 Connect Points": a pop-up whenever the user earns points, reaches a new level, or gets
   points put on hold (a deal being checked). It compares with what this phone saw last time, so
   points earned while the app was closed show up on the next visit ("You earned 45 CP since your
   last visit"). When the app is in the background, it shows a phone notification instead.
   The server also writes each award to the Notifications list (docs/POINTS-BACKEND.md). */

interface Seen {
  lifetime: number;
  pending: number;
  level?: string;
}

type Pop = { kind: 'earn' | 'hold' | 'level'; points?: number; title: string; text: string };

const POLL_MS = 60_000;

export const PointsPopper: React.FC<{ onNavigate: (page: string) => void }> = ({ onNavigate }) => {
  const { user } = useAuth();
  const [pop, setPop] = useState<Pop | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!user) return;
    const key = `eclat_pts_seen_${user.id}`;
    let live = true;
    let off = false;

    const read = (): Seen | null => {
      try {
        return JSON.parse(localStorage.getItem(key) || 'null');
      } catch {
        return null;
      }
    };
    const save = (s: Seen) => {
      try {
        localStorage.setItem(key, JSON.stringify(s));
      } catch {
        // private browsing
      }
    };

    const show = async (p: Pop) => {
      if (document.hidden) {
        const sent = await showLocalNotification({ title: p.title, body: p.text, url: '/rewards', tag: 'eclat-points' });
        if (sent) return;
      }
      setPop(p);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setPop(null), 7000);
    };

    const check = async () => {
      if (off) return;
      let me: PointsMe;
      try {
        me = await pointsApi.me();
      } catch (err: any) {
        // No points on the server yet: stop asking until the next visit
        if (err?.status === 404 || err?.status === 405) off = true;
        return;
      }
      if (!live || !me || typeof me.balance !== 'number') return;
      const now: Seen = { lifetime: me.lifetime ?? me.balance, pending: me.pending || 0, level: me.level?.key };
      const before = read();
      save(now);
      if (!before) return; // first time on this phone: nothing to compare with

      const earned = now.lifetime - before.lifetime;
      const held = now.pending - before.pending;
      if (before.level && now.level && now.level !== before.level && earned > 0) {
        await show({ kind: 'level', title: `You are now ${me.level?.name}!`, text: me.level?.perks?.length ? `New: ${me.level.perks[0]}.` : 'New rewards are open to you.' });
      } else if (earned > 0) {
        let reason = '';
        try {
          const latest = await pointsApi.history(0);
          const fresh = latest.filter(e => e.points > 0 && e.status !== 'PENDING' && e.status !== 'REVERSED');
          reason = fresh.length === 1 || (fresh[0] && fresh[0].points === earned) ? fresh[0].reason : '';
        } catch {
          // the pop-up works without a reason
        }
        const away = document.visibilityState === 'visible' && earned > 0 && !reason;
        await show({
          kind: 'earn',
          points: earned,
          title: `+${earned.toLocaleString()} Connect Points`,
          text: reason || (away ? 'Earned since your last visit. Keep going!' : 'Nice one. Keep going!'),
        });
      } else if (held > 0) {
        await show({ kind: 'hold', points: held, title: `${held.toLocaleString()} CP on hold`, text: 'We are checking your deal. The points are yours once it checks out.' });
      }
      if (earned !== 0 || held !== 0) announcePointsChanged();
    };

    check();
    const id = window.setInterval(() => document.visibilityState === 'visible' && check(), POLL_MS);
    const onVisible = () => document.visibilityState === 'visible' && check();
    const onChanged = () => window.setTimeout(check, 400);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener(POINTS_CHANGED, onChanged);
    return () => {
      live = false;
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener(POINTS_CHANGED, onChanged);
    };
  }, [user]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  if (!pop) return null;
  const Icon = pop.kind === 'level' ? Award : pop.kind === 'hold' ? Clock : Sparkles;

  return (
    <div className={`ptp ptp-${pop.kind}`} role="status" aria-live="polite">
      <span className="ptp-coin" aria-hidden="true">
        <Icon size={22} />
      </span>
      <div className="ptp-text">
        <strong>{pop.title}</strong>
        <span>{pop.text}</span>
      </div>
      <button
        type="button"
        className="ptp-go"
        onClick={() => {
          setPop(null);
          onNavigate('Rewards');
        }}
      >
        See points
      </button>
      <button type="button" className="ptp-x" onClick={() => setPop(null)} aria-label="Close">
        <X size={16} />
      </button>
    </div>
  );
};

export default PointsPopper;
