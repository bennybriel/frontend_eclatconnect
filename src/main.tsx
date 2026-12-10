import React from 'react';
import ReactDOM from 'react-dom/client';
import { AuthProvider } from './context/AuthContext';
import { ChatProvider } from './chat/ChatContext';
import { CallProvider } from './call/CallContext';
import { App } from './App';
import './style.css';
import './styles/overlays.css';
import { captureReferral } from './ambassador/referral';
import { initNativeFeel } from './native/nativeFeel';
import { OfflineBar } from './components/OfflineBar';
import { registerAppWorker } from './utils/notify';

// An ambassador's link (?ref=CODE): keep the code for sign-up before the app reads the address
captureReferral();
// Phone-app behaviour: platform style, pull to refresh, swipe back (see native/nativeFeel.ts)
initNativeFeel();
// The offline helper (public/sw.js) keeps the app on the phone so it opens fast on a weak network.
// Registered once the first screen is up, so it never competes with it.
window.addEventListener('load', () => registerAppWorker(), { once: true });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <ChatProvider>
        <CallProvider>
          <App />
          <OfflineBar />
        </CallProvider>
      </ChatProvider>
    </AuthProvider>
  </React.StrictMode>
);
