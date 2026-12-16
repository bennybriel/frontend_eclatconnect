import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Search } from 'lucide-react';
import { request } from '../api/client';
import { itemPath } from '../utils/share';

import { sized, PHOTO } from '../utils/media';
/* Before someone posts a request, show what is already on ECLAT CONNECT that matches it
   (GET /public/listings/match-request). They can open a match and skip waiting for quotes,
   or carry on posting. Nothing shows while the server has no matches or no such route. */

interface Props {
  title: string;
  description: string;
  categoryId?: string;
}

const nameOf = (m: any) => m?.name || m?.title || m?.listing_title || 'Listing';
const sellerOf = (m: any) => m?.provider_name || m?.business_name || m?.seller_name || '';
const priceOf = (m: any) => {
  const n = Number(m?.price ?? m?.min_price);
  return Number.isFinite(n) && n > 0 ? `₦${n.toLocaleString('en-NG')}` : '';
};

export const RequestMatches: React.FC<Props> = ({ title, description, categoryId }) => {
  const [matches, setMatches] = useState<any[]>([]);

  useEffect(() => {
    const t = title.trim();
    if (t.length < 4) {
      setMatches([]);
      return;
    }
    let live = true;
    const timer = window.setTimeout(() => {
      const qs = new URLSearchParams({ title: t, q: t });
      if (description.trim()) qs.set('description', description.trim().slice(0, 300));
      if (categoryId) qs.set('category_id', categoryId);
      request<any>(`/public/listings/match-request?${qs.toString()}`)
        .then(res => {
          if (!live) return;
          const list = Array.isArray(res) ? res : Array.isArray(res?.content) ? res.content : Array.isArray(res?.items) ? res.items : [];
          setMatches(list.filter((m: any) => m && m.id != null).slice(0, 4));
        })
        .catch(() => live && setMatches([]));
    }, 700);
    return () => {
      live = false;
      window.clearTimeout(timer);
    };
  }, [title, description, categoryId]);

  if (!matches.length) return null;
  return (
    <aside className="pw-matches" aria-label="Already on ECLAT CONNECT">
      <p className="pw-matches-title">
        <Search size={16} aria-hidden="true" /> Already on ECLAT CONNECT. You may not need to wait for quotes:
      </p>
      <ul>
        {matches.map(m => (
          <li key={String(m.id)}>
            <a href={itemPath(m)} target="_blank" rel="noopener noreferrer">
              {m.image_url ? <img src={sized(m.image_url, PHOTO.thumb)} alt="" loading="lazy" /> : <span className="pw-matches-ph" aria-hidden="true" />}
              <span className="pw-matches-text">
                <strong>{nameOf(m)}</strong>
                <span>{[sellerOf(m), priceOf(m)].filter(Boolean).join(' · ')}</span>
              </span>
              <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </li>
        ))}
      </ul>
      <p className="pw-matches-note">None of these right? Carry on and post your request.</p>
    </aside>
  );
};

export default RequestMatches;
