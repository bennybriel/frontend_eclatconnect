import React from 'react';
import { ArrowRight, BadgeCheck, Hammer, LogOut, Mail, MailCheck, ShieldCheck, Store, UserRound, Wrench } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { SIGNUP_ROLE_KEY } from '../utils/access';
import { SUPPORT_EMAIL } from '../utils/providerProgress';
import '../styles/flows.css';
import '../styles/become.css';

/* "List your business" for visitors and customers: what it takes to sell or offer a
   skill on ECLAT CONNECT, and the way to do it. Replaces the old "Customer accounts
   cannot register" dead end. A customer account cannot be switched to a provider one
   yet, so customers are offered a separate provider account or support. */

interface BecomeProviderPageProps {
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
}

const STEPS = [
  { icon: <UserRound size={20} />, title: 'Create your account', text: 'Your name, shop or work name, and what you sell or do.' },
  { icon: <MailCheck size={20} />, title: 'Confirm your email', text: 'Open the link we send you, then sign in.' },
  { icon: <BadgeCheck size={20} />, title: 'Complete your profile', text: 'Phone, area, landmark and a photo, within 14 days.' },
  { icon: <ShieldCheck size={20} />, title: 'We review it', text: 'Once approved, customers around LAUTECH can find you.' },
];

export const BecomeProviderPage: React.FC<BecomeProviderPageProps> = ({ onNavigate, onToast }) => {
  const { user, logout } = useAuth();
  const isCustomer = Boolean(user);

  const startSignUp = (role: 'VENDOR' | 'ARTISAN') => {
    try {
      sessionStorage.setItem(SIGNUP_ROLE_KEY, role);
    } catch {
      // the sign-up form opens on the role choice instead
    }
    if (isCustomer) {
      logout();
      onToast('You are signed out. Create your provider account with a different email.', 'info');
    }
    onNavigate('Auth');
  };

  const mail = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('Switch my customer account to a provider account')}&body=${encodeURIComponent(
    `Hello ECLAT CONNECT support,\n\nI would like to sell or offer a skill with my account${user?.email ? ` (${user.email})` : ''}.\n\nShop or work name:\nWhat I sell or do:\n\nThank you.`
  )}`;

  return (
    <section className="bp" aria-labelledby="bp-title">
      <header className="bp-hero">
        <p className="bp-kicker">For shops, sellers and artisans</p>
        <h1 id="bp-title">Sell or offer your skill on ECLAT CONNECT</h1>
        <p className="bp-lead">
          Get a free page that students and residents around LAUTECH and Ogbomoso can find. They chat with you in the app
          directly: no fees, no middleman.
        </p>
        {isCustomer && (
          <p className="bp-note">
            You are signed in as a customer ({user?.email}). A customer account cannot sell yet, so pick one of the options
            below. You can keep using this account to buy.
          </p>
        )}
      </header>

      <div className="bp-choices">
        <button type="button" className="bp-choice" onClick={() => startSignUp('VENDOR')}>
          <span className="bp-choice-icon" aria-hidden="true">
            <Store size={26} />
          </span>
          <span className="bp-choice-text">
            <strong>I sell products</strong>
            <span>A shop, stall or online store: phones, food, fashion, printing and more.</span>
          </span>
          <span className="bp-choice-cta">
            Create a vendor account <ArrowRight size={16} aria-hidden="true" />
          </span>
        </button>
        <button type="button" className="bp-choice" onClick={() => startSignUp('ARTISAN')}>
          <span className="bp-choice-icon is-artisan" aria-hidden="true">
            <Wrench size={26} />
          </span>
          <span className="bp-choice-text">
            <strong>I offer a skill or trade</strong>
            <span>Electrician, tailor, plumber, hair stylist, repairs, laundry and more.</span>
          </span>
          <span className="bp-choice-cta">
            Create an artisan account <ArrowRight size={16} aria-hidden="true" />
          </span>
        </button>
      </div>

      {isCustomer && (
        <div className="bp-options">
          <div className="bp-option">
            <LogOut size={18} aria-hidden="true" />
            <p>
              <strong>Create a separate provider account.</strong> Choosing an option above signs you out so you can sign up
              with a different email for your shop or work.
            </p>
          </div>
          <div className="bp-option">
            <Mail size={18} aria-hidden="true" />
            <p>
              <strong>Or ask support to switch this account.</strong>{' '}
              <a href={mail}>Email {SUPPORT_EMAIL}</a> with your shop or work name and what you sell or do.
            </p>
          </div>
        </div>
      )}

      <section className="bp-steps" aria-labelledby="bp-steps-title">
        <h2 id="bp-steps-title">
          <Hammer size={18} aria-hidden="true" /> How it works
        </h2>
        <ol>
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <span className="bp-step-icon" aria-hidden="true">
                {s.icon}
              </span>
              <span className="bp-step-num">{i + 1}</span>
              <strong>{s.title}</strong>
              <span>{s.text}</span>
            </li>
          ))}
        </ol>
        <p className="bp-small">
          Free to join. Profiles still incomplete 14 days after sign-up are suspended until you contact support. See the{' '}
          <button type="button" className="bp-link" onClick={() => onNavigate('Terms of Service')}>
            Terms of service
          </button>
          .
        </p>
      </section>
    </section>
  );
};
