import React from 'react';
import { ArrowRight, BadgeCheck, Lock, MessageSquareQuote, Star } from 'lucide-react';
import { FlowBrand } from './FlowBrand';
import { RETURN_TO_KEY } from '../pages/PostRequestPage';
import '../styles/flows.css';

/* Shown in place of a page that needs an account, for visitors who are not signed in.
   After signing in they come straight back to the page they wanted. */

interface SignInGateProps {
  page: string;
  title: string;
  text: string;
  onNavigate: (page: string) => void;
}

const SAMPLES = [
  { icon: <MessageSquareQuote size={18} />, title: 'Quotes on your requests', text: 'Providers reply with a price' },
  { icon: <BadgeCheck size={18} />, title: 'Verified local providers', text: 'Shops and artisans around LAUTECH' },
  { icon: <Star size={18} />, title: 'Reviews you can trust', text: 'From people who used them' },
];

export const SignInGate: React.FC<SignInGateProps> = ({ page, title, text, onNavigate }) => {
  const toAuth = () => {
    try {
      sessionStorage.setItem(RETURN_TO_KEY, page);
    } catch {
      // private browsing: they land on the home page instead
    }
    onNavigate('Auth');
  };
  return (
    <section className="fl" aria-labelledby="fl-gate-title">
      <div className="fl-gate">
        <FlowBrand
          kicker="Your ECLAT CONNECT account"
          title={
            <>
              Sign in to <span className="fl-script">continue.</span>
            </>
          }
          photo={false}
        >
          <ul className="fl-samples" aria-label="What you get with an account">
            {SAMPLES.map((s, i) => (
              <li key={s.title} className="fl-sample" style={{ '--fl-i': i } as React.CSSProperties}>
                <span className="fl-sample-icon" aria-hidden="true">{s.icon}</span>
                <div>
                  <strong>{s.title}</strong>
                  <span>{s.text}</span>
                </div>
              </li>
            ))}
          </ul>
        </FlowBrand>

        <div className="fl-main">
          <div className="fl-main-inner">
            <span className="fl-bell" aria-hidden="true">
              <Lock size={32} />
            </span>
            <h1 className="fl-title" id="fl-gate-title">{title}</h1>
            <p className="fl-sub">{text}</p>
            <div className="fl-actions">
              <button type="button" className="fl-btn fl-btn-lime fl-btn-block" onClick={toAuth}>
                Sign in <ArrowRight size={18} />
              </button>
              <button type="button" className="fl-btn fl-btn-outline fl-btn-block" onClick={toAuth}>
                Create a free account
              </button>
            </div>
            <p className="fl-legal">
              Just looking?{' '}
              <button type="button" className="fl-link" onClick={() => onNavigate('Home')}>
                Browse the marketplace
              </button>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};
