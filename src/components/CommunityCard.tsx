import React, { useState } from 'react';
import { Users, X } from 'lucide-react';
import { VENDOR_COMMUNITY_URL, communityReady } from '../pages/admin/vendorCommunity';

/* "Join the vendor community" on a vendor's dashboard. Hidden once they tap Join or close it. */
const KEY = 'eclat.communityJoined';

export const CommunityCard: React.FC = () => {
  const [hidden, setHidden] = useState(() => localStorage.getItem(KEY) === '1');
  if (!communityReady() || hidden) return null;
  const hide = () => {
    localStorage.setItem(KEY, '1');
    setHidden(true);
  };
  return (
    <section className="vd-card vd-community" aria-label="Vendor community">
      <span className="vd-community-icon" aria-hidden="true">
        <Users size={22} />
      </span>
      <div className="vd-community-text">
        <h2>Join the ECLAT CONNECT vendor community</h2>
        <p>Our WhatsApp community for vendors and artisans. Ask for help when something is not working, hear our announcements first, and share ideas.</p>
      </div>
      <a className="vd-btn vd-btn-royal vd-community-join" href={VENDOR_COMMUNITY_URL} target="_blank" rel="noopener noreferrer" onClick={hide}>
        Join on WhatsApp
      </a>
      <button type="button" className="vd-community-close" aria-label="Hide this" onClick={hide}>
        <X size={18} aria-hidden="true" />
      </button>
    </section>
  );
};
