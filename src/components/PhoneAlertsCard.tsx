import React, { useEffect, useState } from 'react';
import { BellOff, BellRing, CheckCircle2, RefreshCw, Send, Share, SquarePlus } from 'lucide-react';
import {
  alertsTurnedOff,
  browserKind,
  isInstalledApp,
  isIos,
  notificationPermission,
  registerAppWorker,
  showLocalNotification,
  subscribePush,
  turnAlertsOff,
  turnAlertsOn,
  watchPermission,
  type BrowserKind,
} from '../utils/notify';
import './phoneAlerts.css';

/* "Alerts on this device": one switch to turn alerts on or off, any time.
   - Off: this device stops getting alerts (its push address is removed from the server and the
     app shows none). The browser keeps its permission, so turning on again is one tap.
   - On: asks the browser if it has not asked yet, then registers this device with the server.
   - Blocked: once someone taps Block on the browser's question, a website can never ask again;
     only the person can undo it in the browser or phone settings. The card shows the exact steps
     for this browser and notices by itself when they have allowed it.
   - iPhone: alerts need the app on the home screen (Apple's rule). */

type State = 'checking' | 'ios-install' | 'unsupported' | 'blocked' | 'off' | 'not-saved' | 'on';

const STEPS: Record<BrowserKind, React.ReactNode[]> = {
  'iphone-app': [
    <>Open your iPhone <b>Settings</b></>,
    <>Tap <b>Notifications</b>, then <b>ECLAT CONNECT</b></>,
    <>Turn on <b>Allow Notifications</b>, then come back here</>,
  ],
  'iphone-safari': [],
  'android-app': [
    <>Touch and hold the ECLAT CONNECT icon on your home screen</>,
    <>Tap <b>App info</b>, then <b>Notifications</b></>,
    <>Turn on <b>Show notifications</b>, then come back here</>,
  ],
  'android-chrome': [
    <>Tap the icon to the left of the web address at the top</>,
    <>Tap <b>Permissions</b> (or <b>Site settings</b>), then <b>Notifications</b></>,
    <>Choose <b>Allow</b>, then come back here</>,
  ],
  samsung: [
    <>Tap the menu (three lines) at the bottom, then <b>Settings</b></>,
    <>Tap <b>Sites and downloads</b>, then <b>Notifications</b></>,
    <>Find eclatconnect.com and allow it, then come back here</>,
  ],
  firefox: [
    <>Click the icon to the left of the web address</>,
    <>Next to <b>Send notifications</b>, click the <b>×</b> to clear "Blocked"</>,
    <>Reload the page and turn the switch on again</>,
  ],
  'safari-mac': [
    <>In the menu bar, open <b>Safari</b>, then <b>Settings</b></>,
    <>Open <b>Websites</b>, then <b>Notifications</b> on the left</>,
    <>Set eclatconnect.com to <b>Allow</b>, then come back here</>,
  ],
  edge: [
    <>Click the lock icon to the left of the web address</>,
    <>Next to <b>Notifications</b>, choose <b>Allow</b></>,
    <>Reload the page if the switch does not turn on by itself</>,
  ],
  chrome: [
    <>Click the icon to the left of the web address</>,
    <>Turn on <b>Notifications</b> (or open <b>Site settings</b> and choose <b>Allow</b>)</>,
    <>Reload the page if the switch does not turn on by itself</>,
  ],
};

export const PhoneAlertsCard: React.FC<{ onToast?: (msg: string, type?: 'info' | 'success' | 'error') => void }> = ({ onToast }) => {
  const [state, setState] = useState<State>('checking');
  const [busy, setBusy] = useState(false);
  const [showSteps, setShowSteps] = useState(false);

  const check = async (): Promise<State> => {
    let next: State;
    if (isIos() && !isInstalledApp()) next = 'ios-install';
    else {
      const perm = notificationPermission();
      if (perm === 'unsupported') next = 'unsupported';
      else if (perm === 'denied') next = 'blocked';
      else if (perm === 'default' || alertsTurnedOff()) next = 'off';
      else next = (await subscribePush()) ? 'on' : 'not-saved';
    }
    setState(next);
    return next;
  };

  useEffect(() => {
    check();
    // Notice when the person allows alerts in the browser settings and comes back
    return watchPermission(() => {
      check().then(s => {
        if (s !== 'blocked') setShowSteps(false);
      });
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const isOn = state === 'on' || state === 'not-saved';

  const toggle = async () => {
    if (busy) return;
    if (state === 'blocked') return setShowSteps(s => !s);
    setBusy(true);
    try {
      if (isOn) {
        await turnAlertsOff();
        await check();
        onToast?.('Alerts are off on this device. Turn them back on here any time.', 'info');
      } else {
        await registerAppWorker();
        const perm = await turnAlertsOn();
        const s = await check();
        if (perm === 'denied') {
          setShowSteps(true);
          onToast?.('Your browser blocked alerts. Follow the steps below to allow them.', 'info');
        } else if (s === 'on') onToast?.('Alerts are on for this device.', 'success');
        else if (s === 'not-saved') onToast?.('Alerts are allowed, but this device could not be registered yet. Try again in a minute.', 'info');
      }
    } finally {
      setBusy(false);
    }
  };

  const test = async () => {
    const ok = await showLocalNotification({ title: 'ECLAT CONNECT', body: 'Alerts work on this device. You will see new messages and deal updates like this.', url: '/notifications', tag: 'test-alert' });
    onToast?.(ok ? 'Test alert sent. Look at the top of your screen.' : 'This device did not show the alert. Check that alerts are allowed for ECLAT CONNECT in your settings.', ok ? 'success' : 'error');
  };

  if (state === 'checking') return null;

  const canSwitch = state !== 'ios-install' && state !== 'unsupported';
  const kind = browserKind();

  const text: Record<Exclude<State, 'checking'>, string> = {
    on: 'New messages, calls, deal confirmations and Connect Points reach this device, even when ECLAT CONNECT is closed.',
    'not-saved': 'Alerts are allowed, but this device is not registered with ECLAT CONNECT yet. Tap Try again; if it keeps happening, the alert service is being set up.',
    off: 'Turn on to know the moment someone messages you, calls you or confirms a deal.',
    blocked: 'Alerts are blocked in your browser settings, so the switch cannot turn them on by itself. Tap the switch to see how to allow them.',
    'ios-install': 'On iPhone, alerts only work after you add ECLAT CONNECT to your home screen. Then open it from the icon and turn alerts on here.',
    unsupported: 'This browser cannot show alerts. Open ECLAT CONNECT in Chrome, Edge, Firefox or Safari.',
  };

  return (
    <section className={`pa-card${state === 'on' ? ' is-on' : ''}`} aria-labelledby="pa-title">
      <div className="pa-head">
        <span className="pa-icon" aria-hidden="true">
          {state === 'on' ? <CheckCircle2 size={20} /> : state === 'blocked' || state === 'off' ? <BellOff size={20} /> : <BellRing size={20} />}
        </span>
        <div className="pa-text">
          <h2 id="pa-title">Alerts on this device</h2>
          <p>{text[state]}</p>
        </div>
        {canSwitch && (
          <button
            type="button"
            role="switch"
            aria-checked={isOn}
            aria-label="Alerts on this device"
            aria-describedby={state === 'blocked' ? 'pa-steps' : undefined}
            className={`pa-switch${isOn ? ' is-on' : ''}${state === 'blocked' ? ' is-blocked' : ''}`}
            onClick={toggle}
            disabled={busy}
          >
            <i aria-hidden="true" />
          </button>
        )}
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

      {state === 'blocked' && showSteps && (
        <div className="pa-unblock" id="pa-steps">
          <strong>How to allow alerts again</strong>
          <ol className="pa-steps">
            {STEPS[kind].map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>
      )}

      <div className="pa-actions">
        {state === 'not-saved' && (
          <button type="button" className="pa-btn is-primary" onClick={() => check()} disabled={busy}>
            <RefreshCw size={15} aria-hidden="true" /> Try again
          </button>
        )}
        {isOn && (
          <button type="button" className="pa-btn" onClick={test}>
            <Send size={15} aria-hidden="true" /> Send a test alert
          </button>
        )}
        {state === 'blocked' && showSteps && (
          <button type="button" className="pa-btn" onClick={() => check()}>
            <RefreshCw size={15} aria-hidden="true" /> I allowed them, check again
          </button>
        )}
      </div>
    </section>
  );
};
