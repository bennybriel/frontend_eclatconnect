import React from 'react';
import { BadgeCheck, CalendarDays, CircleDashed, ShieldCheck, Star, UserCheck } from 'lucide-react';
import { splitRegistration } from '../utils/registration';
import { monthYear } from '../pages/shopShared';
import '../styles/trust.css';

/* "Why you can trust this shop": only the checks ECLAT CONNECT really does, each shown as done or
   not yet, in plain words. No "Buyer Protected" style promises: payments do not go through us. */

export interface TrustFacts {
  verified?: boolean;
  cac_verified?: boolean;
  cac_number?: string | null;
  created_at?: string | null;
}

interface Props {
  facts: TrustFacts;
  rating?: { value: number; count: number } | null;
  isArtisan?: boolean;
  /** Listing page: the checks are about the seller */
  aboutSeller?: boolean;
}

export const TrustChecks: React.FC<Props> = ({ facts, rating, isArtisan, aboutSeller }) => {
  const who = isArtisan ? 'artisan' : 'shop';
  const reg = facts.cac_number ? (splitRegistration(facts.cac_number).type === 'SMEDAN' ? 'SMEDAN' : 'CAC') : 'CAC or SMEDAN';
  const registered = Boolean(facts.cac_verified);

  const rows: { done: boolean; icon: React.ElementType; title: string; text: string }[] = [
    {
      done: true,
      icon: UserCheck,
      title: 'Approved by our team',
      text: `Our team reviewed this ${who}'s page before it went live.`,
    },
    facts.verified
      ? { done: true, icon: BadgeCheck, title: 'Verified', text: `Our team checked their ${reg} business registration.` }
      : registered
      ? { done: true, icon: ShieldCheck, title: `${reg} registered`, text: `Their ${reg} number has been checked. The Verified badge is still to come.` }
      : facts.cac_number
      ? {
          done: false,
          icon: BadgeCheck,
          title: `${reg} number sent`,
          text: `They gave their ${reg} number. Our team is checking it; the Verified badge comes after.`,
        }
      : {
          done: false,
          icon: BadgeCheck,
          title: 'Not verified yet',
          text: `No checked ${reg} number yet. Many small ${isArtisan ? 'artisans' : 'shops'} and students start this way.`,
        },
    rating && rating.count > 0
      ? {
          done: true,
          icon: Star,
          title: `${rating.value.toFixed(1)} out of 5`,
          text: `From ${rating.count} customer review${rating.count === 1 ? '' : 's'} on ECLAT CONNECT.`,
        }
      : { done: false, icon: Star, title: 'No reviews yet', text: 'Reviews appear here after customers deal with them.' },
  ];
  if (facts.created_at && monthYear(facts.created_at))
    rows.push({ done: true, icon: CalendarDays, title: `Here since ${monthYear(facts.created_at)}`, text: 'Time on ECLAT CONNECT.' });

  return (
    <section className="tc" aria-labelledby="tc-title">
      <h2 id="tc-title">
        <ShieldCheck size={18} aria-hidden="true" /> {aboutSeller ? 'About this seller' : `Why you can trust this ${who}`}
      </h2>
      <ul className="tc-list">
        {rows.map(r => (
          <li key={r.title} className={r.done ? 'is-done' : 'is-todo'}>
            <span className="tc-mark" aria-hidden="true">
              {r.done ? <r.icon size={16} /> : <CircleDashed size={16} />}
            </span>
            <span>
              <strong>
                {r.title}
                <span className="sr-only">{r.done ? ' (checked)' : ' (not yet)'}</span>
              </strong>
              <small>{r.text}</small>
            </span>
          </li>
        ))}
      </ul>
      <p className="tc-safe">
        <b>Deal safely.</b> ECLAT CONNECT does not hold your money. Keep the chat in the app, meet in a public place, and pay only when you have the item or the work is done.
      </p>
    </section>
  );
};
