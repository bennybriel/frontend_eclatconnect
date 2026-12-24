import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Season, SeasonKey, useSeason } from '../utils/season';
import { SEASON_WORDS } from '../utils/seasonMessages';
import { useEscapeToClose } from './useEscapeToClose';
import { lockScroll } from '../utils/scrollLock';
import '../styles/popups.css';
import '../styles/season.css';

/* Christmas and New Year touches. Everything here shows and hides itself by date (utils/season.ts):
   a banner and moving decoration on the home page, a Santa hat on the logo, and a greeting that
   opens by itself, with the person's name when they are signed in. */

const firstName = (name?: string) => (name || '').trim().split(/\s+/)[0] || '';

/** Even spread without randomness, so the picture is the same on every visit */
const spread = (i: number, step: number) => (i * step) % 100;

/** Snow at Christmas, confetti at New Year */
const Falling: React.FC<{ season: SeasonKey; count: number }> = ({ season, count }) => (
  <span className={`sn-fall is-${season}`} aria-hidden="true">
    {Array.from({ length: count }, (_, i) => (
      <i
        key={i}
        style={
          {
            left: `${spread(i, 61.8)}%`,
            '--sn-size': `${4 + (i % 4) * 2}px`,
            '--sn-time': `${9 + (i % 5) * 2}s`,
            '--sn-wait': `${-spread(i, 37) / 6}s`,
          } as React.CSSProperties
        }
      />
    ))}
  </span>
);

/** A string of lights along the top edge */
const Lights: React.FC = () => (
  <span className="sn-lights" aria-hidden="true">
    {Array.from({ length: 28 }, (_, i) => (
      <i key={i} />
    ))}
  </span>
);

const Burst: React.FC<{ x: number; y: number; r: number; color: string; wait: number }> = ({ x, y, r, color, wait }) => (
  <g transform={`translate(${x} ${y})`}>
    <g className="sn-burst" style={{ animationDelay: `${wait}s` }} stroke={color} strokeWidth="3.4" strokeLinecap="round">
      {Array.from({ length: 12 }, (_, i) => (
        <line key={i} x1={0} y1={-r * 0.35} x2={0} y2={-r} transform={`rotate(${i * 30})`} />
      ))}
    </g>
  </g>
);

const picture = (name: string) => <img className={`sn-pic is-${name}`} src={`/season/${name}.webp`} alt="" width={256} height={256} decoding="async" />;

/** The picture for each season: a tree and gifts, or a party popper under fireworks */
const Scene: React.FC<{ season: SeasonKey }> = ({ season }) => (
  <div className={`sn-scene is-${season}`} aria-hidden="true">
    {season === 'christmas' ? (
      <>
        {picture('christmas-tree')}
        {picture('wrapped-gift')}
      </>
    ) : (
      <>
        <svg viewBox="0 0 140 140" focusable="false">
          <Burst x={48} y={42} r={38} color="#ffd45e" wait={0} />
          <Burst x={108} y={30} r={26} color="#baf80f" wait={0.8} />
          <Burst x={112} y={88} r={24} color="#e59bff" wait={1.6} />
        </svg>
        {picture('party-popper')}
      </>
    )}
  </div>
);

const MessageDialog: React.FC<{ season: Season; name: string; onClose: () => void }> = ({ season, name, onClose }) => {
  const words = SEASON_WORDS[season.key];
  const button = useRef<HTMLButtonElement>(null);
  useEscapeToClose(onClose);
  useEffect(() => {
    const unlock = lockScroll();
    button.current?.focus({ preventScroll: true });
    return unlock;
  }, []);
  return (
    <div className="pp-backdrop sn-backdrop" role="presentation" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="sn-dialog" role="dialog" aria-modal="true" aria-labelledby="sn-dialog-title">
        <div className={`sn-top is-${season.key}`}>
          <Lights />
          <Falling season={season.key} count={16} />
          <Scene season={season.key} />
          <h2 id="sn-dialog-title" className="sn-title">
            {words.greeting}
            {name ? `, ${name}` : ''}!
          </h2>
          <button type="button" className="sn-close" onClick={onClose} aria-label="Close">
            <X size={20} aria-hidden="true" />
          </button>
        </div>
        <div className="sn-message">
          {words.popup.map(text => (
            <p key={text}>{text}</p>
          ))}
          <p className="sn-sign">The ECLAT CONNECT Team</p>
        </div>
        <div className="sn-foot">
          <button ref={button} type="button" className="sn-thanks" onClick={onClose}>
            Thank you
          </button>
        </div>
      </div>
    </div>
  );
};

/** The banner at the top of the home page */
export const SeasonBanner: React.FC = () => {
  const season = useSeason();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (!season) return null;
  const words = SEASON_WORDS[season.key];
  const name = firstName(user?.name);
  return (
    <>
      <section className={`sn-banner is-${season.key}`} aria-label={words.greeting}>
        <Lights />
        <Falling season={season.key} count={22} />
        <Scene season={season.key} />
        <div className="sn-text">
          <p className="sn-title">
            {words.greeting}
            {name ? `, ${name}` : ''}!
          </p>
          <p className="sn-sub">{words.bannerText}</p>
        </div>
        <button type="button" className="sn-read" onClick={() => setOpen(true)}>
          Read our message
        </button>
      </section>
      {open && <MessageDialog season={season} name={name} onClose={() => setOpen(false)} />}
    </>
  );
};

/** Snow or confetti over the purple hero */
export const SeasonHeroDecor: React.FC = () => {
  const season = useSeason();
  return season ? <Falling season={season.key} count={26} /> : null;
};

/** A Santa hat on the logo, for Christmas only */
export const SeasonHat: React.FC = () => {
  const season = useSeason();
  if (season?.key !== 'christmas') return null;
  return (
    <svg className="sn-hat" viewBox="0 0 40 30" aria-hidden="true" focusable="false">
      <path d="M6 23 C8 9 18 1 31 6 C35 8 36 13 35 18 C32 13 29 12 27 13 C29 17 30 20 30 23 Z" fill="#d3202f" />
      <rect x="3" y="21" width="30" height="7" rx="3.5" fill="#fff" stroke="#e7e5ea" strokeWidth="0.8" />
      <circle cx="35" cy="19.5" r="4" fill="#fff" stroke="#e7e5ea" strokeWidth="0.8" />
    </svg>
  );
};

/** Opens the message by itself as soon as someone opens the app: once per device for each season,
    so it is a greeting and never a nuisance. "Read our message" on the banner opens it again. */
export const SeasonGreeting: React.FC<{ active: boolean }> = ({ active }) => {
  const season = useSeason();
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!season || !active || /bot|crawl|spider/i.test(navigator.userAgent)) return;
    const key = `eclat.greeted.${season.id}`;
    try {
      if (localStorage.getItem(key)) return;
    } catch {
      return; // nowhere to remember it, and greeting on every visit would annoy
    }
    // Never on top of another pop-up: wait until it is closed
    const timer = window.setInterval(() => {
      if (document.hidden || document.querySelector('[aria-modal="true"]')) return;
      window.clearInterval(timer);
      setOpen(true);
    }, 600);
    return () => window.clearInterval(timer);
  }, [season, active]);

  if (!open || !season) return null;
  const close = () => {
    try {
      localStorage.setItem(`eclat.greeted.${season.id}`, '1');
    } catch {
      // private browsing
    }
    setOpen(false);
  };
  return <MessageDialog season={season} name={firstName(user?.name)} onClose={close} />;
};
