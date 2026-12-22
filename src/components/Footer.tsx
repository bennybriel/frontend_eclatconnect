import { useAuth } from '../context/AuthContext';
import { providerCta, roleOf } from '../utils/access';
import React from 'react';
import { handleLinkClick, pathFor } from '../routing';
import { Download, Mail, MapPin, MessageCircle, ShieldCheck } from 'lucide-react';
import { openInstallCard } from './AppPrompt';
import { isInstalledApp } from '../utils/notify';
import { SUPPORT_WHATSAPP } from '../utils/providerProgress';
import { EclatLogo } from './EclatLogo';
import './Footer.css';

interface FooterProps {
  onNavigate: (page: string) => void;
  /** Every area on ECLAT CONNECT, from the server (one entry per area) */
  areas?: string[];
}

const EXPLORE_LINKS = [
  { label: 'Businesses', page: 'Businesses' },
  { label: 'Products', page: 'Products' },
  { label: 'Artisans', page: 'Artisans' },
  { label: 'Services', page: 'Services' },
  { label: 'Used items', page: 'Pre-owned' },
  { label: 'Remote work', page: 'Remote Work' },
  { label: 'Customer requests', page: 'Requests' },
];

const ACTION_LINKS = [
  { label: 'Post what I need', page: 'Post What I Need' },
  { label: 'Sell a used item', page: 'Sell Pre-owned Item' },
  { label: 'List your business or trade', page: 'Provider Application' },
];

// Shown only until the server's list arrives
const AREAS = ['Under G', 'Adenike', 'Aroje', 'LAUTECH Campus', 'Takie Square', 'Sabo Market'];

export const Footer: React.FC<FooterProps> = ({ onNavigate, areas }) => {
  const shownAreas = areas && areas.length ? areas : AREAS;
  // "List your business" becomes "Go to my dashboard" for vendors and artisans; admins post nothing
  const { user } = useAuth();
  const role = roleOf(user);
  const actionLinks = ACTION_LINKS.flatMap(link => {
    if (link.page === 'Provider Application') {
      const cta = providerCta(role, link.label);
      return cta ? [{ label: cta.label, page: cta.page }] : [];
    }
    return role === 'ADMIN' ? [] : [link];
  });
  // Real links: a normal click stays in the app; Ctrl/Cmd-click opens a new tab
  const goTo = (page: string) => (e: React.MouseEvent) => handleLinkClick(e, () => onNavigate(page));

  return (
    <footer className="fx">
      <div className="fx-inner">
        <div className="fx-grid">
          <div className="fx-brand">
            <EclatLogo light size={40} onClick={() => onNavigate('Home')} />
            <p className="fx-about">
              The local marketplace for LAUTECH and Ogbomoso. Find businesses, artisans, services and used items,
              and contact them directly.
            </p>
            <p className="fx-pill">
              <MessageCircle size={16} aria-hidden="true" /> Chat in the app · No fees
            </p>
          </div>

          <nav className="fx-col" aria-label="Explore">
            <h2 className="fx-title">Explore</h2>
            <ul>
              {EXPLORE_LINKS.map(link => (
                <li key={link.page}>
                  <a href={pathFor(link.page)} onClick={goTo(link.page)}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <nav className="fx-col" aria-label="Get started">
            <h2 className="fx-title">Get started</h2>
            <ul>
              {actionLinks.map(link => (
                <li key={link.page}>
                  <a href={pathFor(link.page)} onClick={goTo(link.page)}>{link.label}</a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="fx-col">
            <h2 className="fx-title">Areas we cover</h2>
            <ul className="fx-areas">
              {shownAreas.map(area => (
                <li key={area}>
                  <MapPin size={14} aria-hidden="true" /> {area}
                </li>
              ))}
            </ul>
          </div>

          <div className="fx-col fx-safety">
            <h2 className="fx-title">
              <ShieldCheck size={18} aria-hidden="true" /> Stay safe
            </h2>
            <p>
              Keep the whole deal in the ECLAT CONNECT chat and confirm it there to earn your points. Meet in public places,
              check items before paying, and never send a deposit to someone you haven't met. Report anything suspicious to
              our team.
            </p>
            <p className="fx-contact">
              <a href="mailto:support@eclatconnect.com">
                <Mail size={16} aria-hidden="true" /> support@eclatconnect.com
              </a>
            </p>
            {/* ECLAT CONNECT's own help line, for problems with the app: deals with shops stay in the chat */}
            <p className="fx-contact">
              <a href={`https://wa.me/${SUPPORT_WHATSAPP}`} target="_blank" rel="noopener noreferrer">
                <MessageCircle size={16} aria-hidden="true" /> Help from our team: 0810 514 8246 (WhatsApp)
              </a>
            </p>
            {!isInstalledApp() && (
              <p className="fx-contact">
                <button type="button" className="fx-install" onClick={openInstallCard}>
                  <Download size={16} aria-hidden="true" /> Install the ECLAT CONNECT app
                </button>
              </p>
            )}
          </div>
        </div>

        <div className="fx-bottom">
          <p>© {new Date().getFullYear()} ECLAT CONNECT · An Eclat Group company</p>
          <nav className="fx-legal" aria-label="Legal">
            <a href="/privacy-policy" onClick={goTo('Privacy Policy')}>Privacy Policy</a>
            <a href="/terms-of-service" onClick={goTo('Terms of Service')}>Terms of Service</a>
          </nav>
        </div>
      </div>
    </footer>
  );
};
