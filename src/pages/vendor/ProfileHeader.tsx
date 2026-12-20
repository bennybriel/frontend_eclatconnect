import { QrButton } from '../../components/QrCode';
import React from 'react';
import { BadgeCheck, ExternalLink, Hourglass, Mail, MapPin, Phone, ShieldCheck, Store, UserRound, Wrench } from 'lucide-react';
import { Provider, User } from '../../types';
import { shopPath } from '../../routing';

/* The top of the vendor's Profile page: the shop as customers see it (photo, shop name,
   category and area, status), how complete it is, and the account owner's own details, kept
   apart from the shop name so nobody confuses the two. */

interface Props {
  provider: Provider;
  user: User | null;
  isArtisan: boolean;
  name: string;
  photo: string;
  meta: string;
  statusLabel: string;
  isApproved: boolean;
  done: number;
  total: number;
}

export const ProfileHeader: React.FC<Props> = ({ provider, user, isArtisan, name, photo, meta, statusLabel, isApproved, done, total }) => {
  const pct = total ? Math.round((done / total) * 100) : 100;
  return (
    <section className="vd-ph" aria-labelledby="vd-ph-name">
      <div className="vd-ph-cover" aria-hidden="true" />
      <div className="vd-ph-main">
        <span className="vd-ph-photo">
          {photo ? <img src={photo} alt="" /> : isArtisan ? <Wrench size={34} aria-hidden="true" /> : <Store size={34} aria-hidden="true" />}
        </span>
        <div className="vd-ph-text">
          <p className="vd-ph-kicker">{isArtisan ? 'Your artisan page' : 'Your shop page'}</p>
          <h1 id="vd-ph-name">{name || (isArtisan ? 'Your work name' : 'Your shop name')}</h1>
          <p className="vd-ph-meta">
            <MapPin size={14} aria-hidden="true" /> {meta || 'Category · Area'}
          </p>
          <span className={`vd-ph-status${isApproved ? ' is-ok' : ''}`}>
            {isApproved ? <BadgeCheck size={14} aria-hidden="true" /> : <Hourglass size={14} aria-hidden="true" />} {statusLabel}
          </span>
        </div>
        {isApproved && (
          <a className="vd-btn vd-btn-outline vd-ph-view" href={shopPath(provider.id)} target="_blank" rel="noopener noreferrer">
            View my page <ExternalLink size={15} aria-hidden="true" />
          </a>
        )}
        {isApproved && (
          <QrButton className="vd-btn vd-btn-outline vd-ph-view" url={`${window.location.origin}${shopPath(provider.id)}`} title={provider.name || 'My shop'} label="Shop QR code" sub="Customers scan this to open your shop. Print it for your stall or post it on your status." />
        )}
      </div>

      <div className="vd-ph-row">
        <div className="vd-ph-progress">
          <div className="vd-ph-progress-top">
            <strong>Profile {pct}% complete</strong>
            <span>{done} of {total} done</span>
          </div>
          <div className="vd-ph-bar" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
        </div>
        <div className="vd-ph-owner" aria-label="Account owner">
          <p className="vd-ph-owner-title"><ShieldCheck size={15} aria-hidden="true" /> Account owner <span>Only you can see this box. Your shop page is shown to customers.</span></p>
          <ul>
            <li><UserRound size={15} aria-hidden="true" /> {user?.name || (provider as any).owner_name || '—'}</li>
            <li><Mail size={15} aria-hidden="true" /> {user?.email || (provider as any).owner_email || '—'}</li>
            {(user?.phone || provider.phone) && <li><Phone size={15} aria-hidden="true" /> {user?.phone || provider.phone}</li>}
          </ul>
        </div>
      </div>
    </section>
  );
};

export default ProfileHeader;
