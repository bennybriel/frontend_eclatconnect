import React, { useEffect, useState } from 'react';
import { WifiOff, Wifi } from 'lucide-react';
import '../styles/offline.css';

/* A thin strip at the top while the phone has no connection. Pages and lists seen before still
   open from the copy kept on the phone (public/sw.js); sending, posting and chatting wait until
   the connection is back. When it returns, "Back online" shows for a moment. */
export const OfflineBar: React.FC = () => {
  const [offline, setOffline] = useState(() => typeof navigator !== 'undefined' && navigator.onLine === false);
  const [back, setBack] = useState(false);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const goOff = () => {
      clearTimeout(timer);
      setBack(false);
      setOffline(true);
    };
    const goOn = () => {
      setOffline(was => {
        if (was) {
          setBack(true);
          timer = setTimeout(() => setBack(false), 3000);
        }
        return false;
      });
    };
    window.addEventListener('offline', goOff);
    window.addEventListener('online', goOn);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('offline', goOff);
      window.removeEventListener('online', goOn);
    };
  }, []);

  if (!offline && !back) return null;
  return (
    <div className={`offline-bar${back ? ' is-back' : ''}`} role="status" aria-live="polite">
      {back ? <Wifi size={16} aria-hidden /> : <WifiOff size={16} aria-hidden />}
      <span>{back ? 'Back online' : 'You are offline. Showing what was saved on this phone.'}</span>
    </div>
  );
};
