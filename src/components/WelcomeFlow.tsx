import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  MapPin,
  Megaphone,
  PartyPopper,
  Search,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Wrench,
} from 'lucide-react';
import { request } from '../api/client';
import { Location, User } from '../types';
import { saveHomeArea } from '../utils/preferences';

/** Three short steps after a customer creates an account: welcome, your area, what first. */
interface WelcomeFlowProps {
  user: User;
  /** Finish: go to a page (or home when none) */
  onDone: (target?: string) => void;
}

const GOALS = [
  { id: 'service', icon: <Wrench size={22} />, title: 'Find a service', desc: 'Repairs, laundry, tailoring, hair…', target: 'Artisans', cta: 'Find a service' },
  { id: 'product', icon: <ShoppingBag size={22} />, title: 'Buy something', desc: 'From shops around you', target: 'Products', cta: 'Browse products' },
  { id: 'used', icon: <Search size={22} />, title: 'Buy a used item', desc: 'Second-hand, cheaper', target: 'Pre-owned', cta: 'See used items' },
  { id: 'sell', icon: <Tag size={22} />, title: 'Sell something I own', desc: 'To students and residents nearby', target: 'Sell Pre-owned Item', cta: 'Sell an item' },
  { id: 'post', icon: <Megaphone size={22} />, title: 'Post what I need', desc: 'Providers come to you with quotes', target: 'Post What I Need', cta: 'Post what I need' },
] as const;

export const WelcomeFlow: React.FC<WelcomeFlowProps> = ({ user, onDone }) => {
  const [step, setStep] = useState(0);
  const [locations, setLocations] = useState<Location[]>([]);
  const [areaId, setAreaId] = useState('');
  const [goal, setGoal] = useState<(typeof GOALS)[number]['id'] | ''>('');
  const first = (user.name || '').trim().split(/\s+/)[0] || 'there';

  useEffect(() => {
    request<Location[]>('/public/locations')
      .then(d => {
        // one entry per area name
        const seen = new Set<string>();
        setLocations((Array.isArray(d) ? d : []).filter(l => {
          const k = (l.area || '').trim().toLowerCase();
          if (!k || seen.has(k)) return false;
          seen.add(k);
          return true;
        }));
      })
      .catch(() => setLocations([]));
  }, []);

  const chosenGoal = GOALS.find(g => g.id === goal);
  const chooseArea = (loc: Location) => {
    setAreaId(loc.id);
    saveHomeArea({ id: loc.id, area: loc.area });
  };

  const Dots = () => (
    <div className="wf-dots" aria-label={`Step ${step + 1} of 3`}>
      {[0, 1, 2].map(i => (
        <span key={i} className={i === step ? 'is-on' : i < step ? 'is-done' : ''} />
      ))}
    </div>
  );

  return (
    <div className="wf fl-anim" key={step}>
      <div className="wf-top">
        {step > 0 ? (
          <button type="button" className="fl-link wf-back" onClick={() => setStep(s => s - 1)}>
            <ArrowLeft size={15} aria-hidden="true" /> Back
          </button>
        ) : (
          <span />
        )}
        <Dots />
        <button type="button" className="fl-link wf-skip" onClick={() => onDone()}>
          Skip
        </button>
      </div>

      {step === 0 && (
        <>
          <span className="wf-icon" aria-hidden="true"><PartyPopper size={34} /></span>
          <h2 className="fl-title">Welcome, {first}!</h2>
          <p className="fl-sub">Your account is ready. Here is what you can do on ECLAT CONNECT.</p>
          <ul className="wf-list">
            <li><span aria-hidden="true"><Search size={18} /></span><div><strong>Find what you need nearby</strong>Shops, artisans and services around LAUTECH and Ogbomoso.</div></li>
            <li><span aria-hidden="true"><Megaphone size={18} /></span><div><strong>Post a request, get quotes</strong>Tell providers what you need and they come to you.</div></li>
            <li><span aria-hidden="true"><Bell size={18} /></span><div><strong>Stay in the loop</strong>We notify you when someone answers.</div></li>
            <li><span aria-hidden="true"><ShieldCheck size={18} /></span><div><strong>Your details stay private</strong>Only your general area is ever shown.</div></li>
          </ul>
          <button type="button" className="fl-btn fl-btn-lime fl-btn-block" onClick={() => setStep(1)}>
            Let's set you up <ArrowRight size={18} />
          </button>
          <p className="fl-legal">It takes about 20 seconds.</p>
        </>
      )}

      {step === 1 && (
        <>
          <span className="wf-icon" aria-hidden="true"><MapPin size={32} /></span>
          <h2 className="fl-title">Where are you?</h2>
          <p className="fl-sub">We'll show you what's near you first. You can change this any time.</p>
          {locations.length > 0 ? (
            <div className="wf-areas" role="radiogroup" aria-label="Your area">
              {locations.map(loc => (
                <button
                  key={loc.id}
                  type="button"
                  role="radio"
                  aria-checked={areaId === loc.id}
                  className={`wf-area${areaId === loc.id ? ' is-on' : ''}`}
                  onClick={() => chooseArea(loc)}
                >
                  <strong>{loc.area}</strong>
                  {loc.landmark && <span>{loc.landmark}</span>}
                  {areaId === loc.id && <Check size={15} strokeWidth={3} className="wf-tick" aria-hidden="true" />}
                </button>
              ))}
            </div>
          ) : (
            <p className="fl-hint">Loading areas…</p>
          )}
          <button type="button" className="fl-btn fl-btn-lime fl-btn-block" onClick={() => setStep(2)}>
            {areaId ? 'Continue' : 'Skip this step'} <ArrowRight size={18} />
          </button>
        </>
      )}

      {step === 2 && (
        <>
          <span className="wf-icon" aria-hidden="true"><Search size={32} /></span>
          <h2 className="fl-title">What would you like to do first?</h2>
          <p className="fl-sub">Pick one and we'll take you straight there.</p>
          <div className="wf-goals" role="radiogroup" aria-label="What first">
            {GOALS.map(g => (
              <button
                key={g.id}
                type="button"
                role="radio"
                aria-checked={goal === g.id}
                className={`au-choice wf-goal${goal === g.id ? ' is-on' : ''}`}
                onClick={() => setGoal(g.id)}
              >
                <span className="au-choice-icon" aria-hidden="true">{g.icon}</span>
                <span>
                  <span className="au-choice-title">{g.title}</span>
                  <span className="au-choice-desc">{g.desc}</span>
                </span>
                <span className="au-choice-arrow" aria-hidden="true">
                  {goal === g.id ? <Check size={16} strokeWidth={3} /> : <ArrowRight size={16} />}
                </span>
              </button>
            ))}
          </div>
          <button type="button" className="fl-btn fl-btn-lime fl-btn-block" onClick={() => onDone(chosenGoal?.target)}>
            {chosenGoal ? chosenGoal.cta : 'Explore ECLAT CONNECT'} <ArrowRight size={18} />
          </button>
          <p className="fl-legal">
            <button type="button" className="fl-link" onClick={() => onDone('Account')}>
              Go to my account instead
            </button>
          </p>
        </>
      )}
    </div>
  );
};
