import React from 'react';
import { ArrowRight, Globe, LogOut, Mail, MessageCircle, PauseCircle, ReceiptText, ShieldCheck } from 'lucide-react';
import { Provider } from '../../types';
import { EclatLogo } from '../../components/EclatLogo';
import { SUPPORT_EMAIL, SUPPORT_WHATSAPP } from '../../utils/providerProgress';

/* Shown instead of the dashboard when a vendor or artisan missed the 14-day deadline
   to finish their profile. No dashboard tools: only why, what it costs to come back,
   how to reach support, and signing out. */

interface SuspendedScreenProps {
  provider: Provider;
  userName: string;
  isArtisan: boolean;
  onSignOut: () => void;
  onHome: () => void;
}

export const SuspendedScreen: React.FC<SuspendedScreenProps> = ({ provider, userName, isArtisan, onSignOut, onHome }) => {
  const firstName = (userName || '').trim().split(/\s+/)[0] || 'there';
  const ref = provider.id ? provider.id.slice(0, 8).toUpperCase() : '';
  const subject = `Reactivate my ${isArtisan ? 'artisan' : 'vendor'} account: ${provider.name}${ref ? ` (${ref})` : ''}`;
  const body = `Hello ECLAT CONNECT support,\n\nI would like to reactivate my account.\n\n${isArtisan ? 'Work name' : 'Shop name'}: ${provider.name}\nReference: ${ref}\n\nThank you.`;
  const mail = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const wa = SUPPORT_WHATSAPP ? `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(`${subject}. Please help me reactivate it.`)}` : '';

  return (
    <section className="vd-suspended" aria-labelledby="vd-sus-title">
      <header className="vd-sus-top">
        <EclatLogo light={true} size={32} />
        <button type="button" className="vd-sus-out" onClick={onSignOut}>
          <LogOut size={16} aria-hidden="true" /> Sign out
        </button>
      </header>

      <div className="vd-sus-card">
        <span className="vd-sus-icon" aria-hidden="true">
          <PauseCircle size={34} />
        </span>
        <p className="vd-sus-kicker">{isArtisan ? 'Artisan account' : 'Vendor account'} suspended</p>
        <h1 id="vd-sus-title">{firstName}, your account is suspended.</h1>
        <p className="vd-sus-lead">
          Your {isArtisan ? 'artisan' : 'shop'} profile, <b>{provider.name}</b>, was not completed within 14 days of signing up. While it is
          suspended you cannot list, send quotes or appear in search.
        </p>

        <ol className="vd-sus-steps">
          <li>
            <span aria-hidden="true">
              <Mail size={18} />
            </span>
            <div>
              <strong>Contact customer support</strong>
              <p>Tell us your {isArtisan ? 'work name' : 'shop name'}{ref ? <> and reference <b>{ref}</b></> : null}.</p>
            </div>
          </li>
          <li>
            <span aria-hidden="true">
              <ReceiptText size={18} />
            </span>
            <div>
              <strong>We reactivate your account</strong>
              <p>Reactivation is free. Support turns your account back on for you.</p>
            </div>
          </li>
          <li>
            <span aria-hidden="true">
              <ShieldCheck size={18} />
            </span>
            <div>
              <strong>Finish your profile within 7 days</strong>
              <p>Once reactivated, your dashboard opens again with 7 days to complete it.</p>
            </div>
          </li>
        </ol>

        <div className="vd-sus-actions">
          <a className="vd-btn vd-btn-lime vd-btn-link" href={mail}>
            <Mail size={17} aria-hidden="true" /> Email customer support <ArrowRight size={16} aria-hidden="true" />
          </a>
          {wa && (
            <a className="vd-btn vd-btn-outline vd-btn-link" href={wa} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={17} aria-hidden="true" /> WhatsApp support
            </a>
          )}
        </div>
        <p className="vd-sus-mail">
          Or write to <a href={mail}>{SUPPORT_EMAIL}</a>
        </p>

        <button type="button" className="vd-link vd-sus-home" onClick={onHome}>
          <Globe size={15} aria-hidden="true" /> Back to the marketplace
        </button>
      </div>
    </section>
  );
};
