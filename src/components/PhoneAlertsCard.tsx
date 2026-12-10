import React, { useEffect, useState } from 'react';
import { BellRing, CheckCircle2, Send, SquarePlus, Share, XCircle } from 'lucide-react';
import {
  askNotificationPermission,
  isInstalledApp,
  isIos,
  notificationPermission,
  registerAppWorker,
  showLocalNotification,
  subscribePush,
} from '../utils/notify';
import './phoneAlerts.css';

/* "Alerts on this phone": the honest state of phone alerts for this device, and how to fix it.
   1. iPhone: alerts need the app on the home screen (Apple's rule).
   2. Permission: allowed, blocked (must be changed in the phone's settings) or not asked yet.
   3. Registered with the server: the phone's push address was saved (POST /push/subscribe).
   "Send a test alert" shows one through the phone's own alert system, so the person sees that
   their phone can show ECLAT CONNECT alerts. Alerts sent by the server need the server to send
   them for each event (see the backend note). */

type State = 'checking' | 'ios-install' | 'unsupported' | 'blocked' | 'ask' | 'not-saved' | 'on';

export const PhoneAlertsCard: React.FC<{ onToast?: (msg: string, type?: 'info' | 'success' | 'error') => void }> = ({ onToast }) => {
  const [state, setState] = useState<State>('checking');
  const [busy, setBusy] = useState(false);

  const check = async () => {
    if (isIos() && !isInstalledApp()) return setState('ios-install');
    const perm = notificationPermission();
    if (perm === 'unsupported') return setState('unsupported');
    if (perm === 'denied') return setState('blocked');
    if (perm === 'default') return setState('ask');
    setState((await subscribePush()) ? 'on' : 'not-saved');
  };

  useEffect(() => {
    check();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const turnOn = async () => {
    setBusy(true);
    try {
      await registerAppWorker();
      await askNotificationPermission();
      await check();
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    const ok = await showLocalNotification({ title: 'ECLAT CONNECT', body: 'Alerts work on this phone. You will see new messages and deal updates like this.', url: '/notifications', tag: 'test-alert' });
    onToast?.(ok ? 'Test alert sent. Look at the top of your screen.' : 'This phone did not show the alert. Check that alerts are allowed for ECLAT CONNECT in your phone settings.', ok ? 'success' : 'error');
  };

  if (state === 'checking') return null;

  const good = state === 'on';
  return (
    <section className={`pa-card${good ? ' is-on' : ''}`} aria-labelledby="pa-title">
      <div className="pa-head">
        <span className="pa-icon" aria-hidden="true">
          {good ? <CheckCircle2 size={20} /> : <BellRing size={20} />}
        </span>
        <div>
          <h2 id="pa-title">{good ? 'Alerts are on for this phone' : 'Get alerts when the app is closed'}</h2>
          <p>
            {state === 'on' && 'New messages, deal confirmations and Connect Points reach this phone, even when ECLAT CONNECT is closed.'}
            {state === 'ios-install' && 'On iPhone, alerts only work after you add ECLAT CONNECT to your home screen. Then open it from the icon and turn alerts on here.'}
            {state === 'unsupported' && 'This browser cannot show alerts. Open ECLAT CONNECT in Chrome (Android) or add it to your home screen (iPhone).'}
            {state === 'blocked' && 'Alerts are blocked for ECLAT CONNECT on this phone. Open your phone settings, find ECLAT CONNECT (or your browser), tap Notifications and allow them. Then come back here.'}
            {state === 'ask' && 'Turn on alerts so you know the moment someone messages you or confirms a deal.'}
            {state === 'not-saved' && 'Alerts are allowed, but this phone is not registered with ECLAT CONNECT yet. Tap Try again; if it keeps happening, the alert service is being set up.'}
          </p>
        </div>
      </div>

      {state === 'ios-install' && (
        <ol className="pa-steps">
          <li>
            Tap <Share size={14} aria-hidden="true" /> <b>Share</b> at the bottom of Safari
          </li>
          <li>
            Choose <SquarePlus size={14} aria-hidden="true" /> <b>Add to Home Screen</b>
          </li>
          <li>Open ECLAT CONNECT from the new icon and come back to this page</li>
        </ol>
      )}

      <div className="pa-actions">
        {state === 'ask' && (
          <button type="button" className="pa-btn is-primary" onClick={turnOn} disabled={busy}>
            <BellRing size={16} aria-hidden="true" /> {busy ? 'Turning on…' : 'Turn on alerts'}
          </button>
        )}
        {state === 'not-saved' && (
          <button type="button" className="pa-btn is-primary" onClick={turnOn} disabled={busy}>
            {busy ? 'Trying…' : 'Try again'}
          </button>
        )}
        {(state === 'on' || state === 'not-saved') && (
          <button type="button" className="pa-btn" onClick={test}>
            <Send size={15} aria-hidden="true" /> Send a test alert
          </button>
        )}
        {state === 'blocked' && (
          <button type="button" className="pa-btn" onClick={check}>
            <XCircle size={15} aria-hidden="true" /> I allowed them, check again
          </button>
        )}
      </div>
    </section>
  );
};
