import React, { useState } from 'react';
import { Users, X } from 'lucide-react';
import { CommunityKind, communityName, communityReady, communityUrl } from '../pages/admin/vendorCommunity';

/* "Join the community" on a vendor's dashboard: businesses get the Business Vendors community,
   artisans the Skilled Professionals one. Hidden once they tap Join or close it. */
const KEY = 'eclat.communityJoined';

export const CommunityCard: React.FC<{ kind: CommunityKind }> = ({ kind }) => {
  const [hidden, setHidden] = useState(() => localStorage.getItem(KEY) === '1');
  if (!communityReady(kind) || hidden) return null;
  const hide = () => {
    localStorage.setItem(KEY, '1');
    setHidden(true);
  };
  return (
    <section className="vd-card vd-community" aria-label={communityName(kind)}>
      <span className="vd-community-icon" aria-hidden="true">
        <Users size={22} />
      </span>
      <div className="vd-community-text">
        <h2>Join the ECLAT CONNECT {kind === 'PROFESSIONAL' ? 'Skilled Professionals' : 'Business Vendors'} community</h2>
        <p>
          Our official WhatsApp community for {kind === 'PROFESSIONAL' ? 'skilled professionals' : 'business vendors'}: announcements, platform updates, opportunities,
          helpful tips, and help when something is not working.
        </p>
      </div>
      <a className="vd-btn vd-btn-royal vd-community-join" href={communityUrl(kind)} target="_blank" rel="noopener noreferrer" onClick={hide}>
        Join on WhatsApp
      </a>
      <button type="button" className="vd-community-close" aria-label="Hide this" onClick={hide}>
        <X size={18} aria-hidden="true" />
      </button>
    </section>
  );
};
