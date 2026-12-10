import React, { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import './UpdateNotice.css';

/* A tab left open keeps the version it loaded. Every few minutes, and when the tab comes back
   into view, ask the server which version is live; if it is newer, offer a one-tap refresh. */

const CHECK_EVERY = 5 * 60 * 1000;

const loadedBuild = (): string | null => {
  const s = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/assets/index-"]');
  const m = s?.getAttribute('src')?.match(/index-[^/]+\.js/);
  return m ? m[0] : null;
};

export const UpdateNotice: React.FC = () => {
  const [ready, setReady] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const mine = loadedBuild();
    if (!mine) return; // local development: nothing to compare
    let stop = false;
    const check = async () => {
      if (stop || document.visibilityState !== 'visible') return;
      try {
        const html = await fetch(`/?v=${Date.now()}`, { cache: 'no-store' }).then(r => (r.ok ? r.text() : ''));
        const live = html.match(/index-[^"'/]+\.js/)?.[0];
        if (live && live !== mine) {
          setReady(true);
          stop = true;
        }
      } catch {
        // offline: try again later
      }
    };
    const timer = window.setInterval(check, CHECK_EVERY);
    const onShow = () => document.visibilityState === 'visible' && check();
    document.addEventListener('visibilitychange', onShow);
    return () => {
      stop = true;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onShow);
    };
  }, []);

  if (!ready || hidden) return null;
  return (
    <div className="upd-note" role="status">
      <span>ECLAT CONNECT was updated. Refresh to get the newest version.</span>
      <button type="button" className="upd-go" onClick={() => window.location.reload()}>
        <RefreshCw size={15} aria-hidden="true" /> Refresh
      </button>
      <button type="button" className="upd-x" onClick={() => setHidden(true)} aria-label="Not now">
        <X size={16} aria-hidden="true" />
      </button>
    </div>
  );
};
