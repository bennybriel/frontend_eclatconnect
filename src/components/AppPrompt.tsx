import React, { useEffect, useState } from 'react';
import { BellRing, Download, Share, SquarePlus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  askNotificationPermission,
  askedRecently,
  isInstalledApp,
  isIos,
  notificationPermission,
  registerAppWorker,
  rememberDismissed,
  subscribePush,
} from '../utils/notify';
import '../styles/appPrompt.css';

/* One small card at the bottom of the screen, at most one at a time:
   1. Signed in, alerts not decided yet: "Get message alerts" (turns on phone notifications).
   2. Otherwise, the app not installed yet: "Install the ECLAT CONNECT app" (Android and desktop
      use the browser's install; iPhone shows the two taps: Share, then Add to Home Screen).
   "Not now" hides the install card for 3 days. openInstallCard() (the "Install" buttons on the dashboard, in
   the menus, on Account and in the footer) brings the install card back any time. */

const OPEN_EVENT = 'eclat:install-app';
export const openInstallCard = () => window.dispatchEvent(new Event(OPEN_EVENT));

const INSTALL_KEY = 'eclat_install_dismissed';
const dismissedInstall = () => {
  try {
    return Date.now() - Number(localStorage.getItem(INSTALL_KEY) || 0) < 3 * 86400000;
  } catch {
    return false;
  }
};

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const HAVE_KEY = 'eclat_install_have';

/** The install offer at the top of a dashboard, until the app is on this device. The cross is for
    people who already have it: a browser cannot tell a page that its app is installed. */
export const InstallBanner: React.FC = () => {
  const [hidden, setHidden] = useState(() => {
    try {
      return isInstalledApp() || Date.now() - Number(localStorage.getItem(HAVE_KEY) || 0) < 30 * 86400000;
    } catch {
      return isInstalledApp();
    }
  });
  useEffect(() => {
    const done = () => setHidden(true);
    window.addEventListener('appinstalled', done);
    return () => window.removeEventListener('appinstalled', done);
  }, []);
  if (hidden) return null;
  return (
    <section className="apr-banner" aria-label="Install the app">
      <img src="/icon-192.png" alt="" width={44} height={44} />
      <div>
        <strong>Install the ECLAT CONNECT app</strong>
        <span>Open it from your home screen and never miss a customer.</span>
      </div>
      <button type="button" className="apr-banner-go" onClick={openInstallCard}>
        <Download size={16} aria-hidden="true" /> Install
      </button>
      <button
        type="button"
        className="apr-banner-x"
        aria-label="I already have the app"
        title="I already have the app"
        onClick={() => {
          try {
            localStorage.setItem(HAVE_KEY, String(Date.now()));
          } catch {
            // private browsing
          }
          setHidden(true);
        }}
      >
        <X size={18} aria-hidden="true" />
      </button>
    </section>
  );
};

export const AppPrompt: React.FC<{ onToast?: (msg: string, type?: 'info' | 'success' | 'error') => void }> = ({ onToast }) => {
  const { user } = useAuth();
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [show, setShow] = useState<'alerts' | 'install' | 'ios' | 'manual' | null>(null);
  const [iosSteps, setIosSteps] = useState(false);

  useEffect(() => {
    registerAppWorker();
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallEvent);
    };
    const onInstalled = () => {
      setInstallEvent(null);
      setShow(null);
      onToast?.('ECLAT CONNECT is on your home screen.', 'success');
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Asked for from a button: show the right way to install on this device, ignoring "Not now"
  useEffect(() => {
    const onOpen = () => {
      try {
        localStorage.removeItem(INSTALL_KEY);
      } catch {
        // private browsing
      }
      if (isInstalledApp()) {
        onToast?.('You are already using the ECLAT CONNECT app.', 'info');
        return;
      }
      if (installEvent) setShow('install');
      else if (isIos()) {
        setShow('ios');
        setIosSteps(true);
      } else setShow('manual');
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [installEvent]);

  // Already allowed (and not switched off): make sure the server has this phone's push address
  useEffect(() => {
    if (user && notificationPermission() === 'granted') subscribePush();
  }, [user]);

  // Decide which card, a few seconds after the page settles (never on top of the first look)
  useEffect(() => {
    let t = 0;
    const decide = () => {
      // Wait while a pop-up is open, so two never stack
      if (document.querySelector('[aria-modal="true"]')) {
        t = window.setTimeout(decide, 2000);
        return;
      }
      if (user && notificationPermission() === 'default' && !askedRecently()) setShow('alerts');
      else if (!isInstalledApp() && !dismissedInstall()) {
        if (installEvent) setShow('install');
        else if (isIos()) setShow('ios');
        else setShow(null);
      } else setShow(null);
    };
    t = window.setTimeout(decide, 6000);
    return () => window.clearTimeout(t);
  }, [user, installEvent]);

  if (!show) return null;

  const close = () => {
    if (show === 'alerts') rememberDismissed();
    else {
      try {
        localStorage.setItem(INSTALL_KEY, String(Date.now()));
      } catch {
        // private browsing
      }
    }
    setShow(null);
    setIosSteps(false);
  };

  const turnOnAlerts = async () => {
    const result = await askNotificationPermission();
    setShow(null);
    if (result === 'granted') onToast?.('Alerts are on. New messages will show on your phone.', 'success');
    else if (result === 'denied') onToast?.('Alerts are blocked. To allow them later, go to Account, Alerts on this device.', 'info');
    else if (result === 'unsupported')
      onToast?.(isIos() ? 'On iPhone, add ECLAT CONNECT to your home screen first, then turn on alerts.' : 'This browser cannot show alerts.', 'info');
  };

  const install = async () => {
    if (!installEvent) return;
    await installEvent.prompt();
    const choice = await installEvent.userChoice.catch(() => ({ outcome: 'dismissed' as const }));
    setInstallEvent(null);
    if (choice.outcome !== 'accepted') close();
    else setShow(null);
  };

  return (
    <aside className="apr" role="dialog" aria-labelledby="ap-title" aria-live="polite">
      <button type="button" className="apr-x" onClick={close} aria-label="Close">
        <X size={18} aria-hidden="true" />
      </button>
      <span className="apr-icon" aria-hidden="true">
        {show === 'alerts' ? <BellRing size={22} /> : <img src="/icon-192.png" alt="" />}
      </span>
      <div className="apr-text">
        {show === 'alerts' ? (
          <>
            <p id="ap-title" className="apr-title">Get message alerts</p>
            <p className="apr-sub">Know the moment a buyer or seller replies, even when the app is closed.</p>
          </>
        ) : iosSteps ? (
          <>
            <p id="ap-title" className="apr-title">Add to your home screen</p>
            <ol className="apr-steps">
              <li>
                Tap <Share size={15} aria-label="Share" /> at the bottom of Safari
              </li>
              <li>
                Choose <SquarePlus size={15} aria-hidden="true" /> <b>Add to Home Screen</b>
              </li>
            </ol>
          </>
        ) : show === 'manual' ? (
          <>
            <p id="ap-title" className="apr-title">Install from your browser menu</p>
            <ol className="apr-steps">
              <li>
                Open your browser menu (<b>&#8942;</b> in Chrome or Edge, at the top right)
              </li>
              <li>
                Choose <b>Install app</b> or <b>Add to Home screen</b>
              </li>
            </ol>
          </>
        ) : (
          <>
            <p id="ap-title" className="apr-title">Get the ECLAT CONNECT app</p>
            <p className="apr-sub">Opens full screen from your home screen, with message alerts. Free, and no Play Store download.</p>
          </>
        )}
        <div className="apr-actions">
          {show === 'alerts' && (
            <button type="button" className="apr-primary" onClick={turnOnAlerts}>
              <BellRing size={16} aria-hidden="true" /> Turn on alerts
            </button>
          )}
          {show === 'install' && (
            <button type="button" className="apr-primary" onClick={install}>
              <Download size={16} aria-hidden="true" /> Install app
            </button>
          )}
          {show === 'ios' && !iosSteps && (
            <button type="button" className="apr-primary" onClick={() => setIosSteps(true)}>
              <Download size={16} aria-hidden="true" /> Show me how
            </button>
          )}
          <button type="button" className="apr-later" onClick={close}>
            {iosSteps || show === 'manual' ? 'Done' : 'Not now'}
          </button>
        </div>
      </div>
    </aside>
  );
};
