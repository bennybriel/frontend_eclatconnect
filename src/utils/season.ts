import { useEffect, useState } from 'react';

/* Celebrations that switch themselves on and off, on Nigerian time (UTC+1, no daylight saving):
   Christmas for the whole of December, New Year for the first week of January, then back to normal.
   To add another one, add a line to SEASONS. */

export type SeasonKey = 'christmas' | 'new-year';

export interface Season {
  key: SeasonKey;
  /** Names this one celebration, so each person is greeted once for it */
  id: string;
  from: number;
  /** The moment it ends (not included) */
  to: number;
}

export const SEASONS: Season[] = [
  { key: 'christmas', id: 'christmas-2026', from: Date.parse('2026-12-01T00:00:00+01:00'), to: Date.parse('2027-01-01T00:00:00+01:00') },
  { key: 'new-year', id: 'new-year-2027', from: Date.parse('2027-01-01T00:00:00+01:00'), to: Date.parse('2027-01-08T00:00:00+01:00') },
];

export const seasonAt = (now: number): Season | null => SEASONS.find(s => now >= s.from && now < s.to) || null;

/** Milliseconds until the next switch, or null when nothing is left to switch */
export const untilNextSwitch = (now: number): number | null => {
  const next = SEASONS.flatMap(s => [s.from, s.to]).filter(t => t > now).sort((a, b) => a - b)[0];
  return next === undefined ? null : next - now;
};

/** ?season=new-year (or christmas, off) shows a season before its day; only for the person who opens that link */
const previewed = (): Season | null | undefined => {
  try {
    const want = new URLSearchParams(window.location.search).get('season');
    if (want === 'off') return null;
    return SEASONS.find(s => s.key === want);
  } catch {
    return undefined;
  }
};

const HOUR = 3600000;

/** The season now. A page left open changes over by itself at midnight. */
export const useSeason = (): Season | null => {
  const [preview] = useState(previewed);
  const [season, setSeason] = useState<Season | null>(() => seasonAt(Date.now()));
  useEffect(() => {
    if (preview !== undefined) return;
    let timer: number | undefined;
    const check = () => {
      window.clearTimeout(timer);
      setSeason(seasonAt(Date.now()));
      const wait = untilNextSwitch(Date.now());
      // Checked at least hourly: phones pause long timers while asleep
      if (wait !== null) timer = window.setTimeout(check, Math.min(wait + 50, HOUR));
    };
    const onShow = () => !document.hidden && check();
    check();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, [preview]);
  return preview !== undefined ? preview : season;
};
