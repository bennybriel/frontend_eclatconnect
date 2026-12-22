import { mapLink, placeOf } from '../utils/areas';
import { isRemote, withoutRemoteLine } from '../utils/remote';
import { RemoteWorkNote } from '../components/RemoteWorkNote';
import { allPublicListings } from '../utils/publicShops';
import { registrationLabel, splitRegistration } from '../utils/registration';
import { QrButton } from '../components/QrCode';
import { TrustChecks } from '../components/TrustChecks';
import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, BadgeCheck, CalendarDays, Copy, Flag, Globe, Landmark, MapPin, Navigation, Package, PenLine, Share2, ShieldCheck, Star, Store, Wrench } from 'lucide-react';
import { request } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { ChatCta } from '../chat/ChatCta';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { listingPath, routeId, shopPath } from '../routing';
import { SITE_ORIGIN, absoluteUrl, breadcrumbs, cleanText, postalAddress, setSeo } from '../seo/seo';
import { copyText, listingUrl, shareListing, whatsappShareUrl } from '../utils/share';
import { naira, timeAgo } from '../utils/time';
import { firstPhoto, listOf, monthYear, Stars } from './shopShared';
import '../styles/shop.css';
import { hideContacts } from '../chat/offPlatform';

import { sized, PHOTO } from '../utils/media';
/* A shop's own page, /shop/<id>: like a small website for each business or artisan, with a link
   they can post on WhatsApp, Instagram or a flyer. Everything comes from the backend's public data:
     GET /public/providers/{id}            the shop
     GET /public/listings                  its products, services and projects (by provider_id)
     GET /public/providers/{id}/reviews    its reviews */

interface Props {
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  onReport: (item: any) => void;
}

type Kind = 'ALL' | 'PRODUCT' | 'SERVICE' | 'PROJECT';
const KIND_LABEL: Record<Exclude<Kind, 'ALL'>, string> = { PRODUCT: 'Products', SERVICE: 'Services', PROJECT: 'Past work' };

export const ShopPage: React.FC<Props> = ({ onNavigate, onToast, onReport }) => {
  const { user } = useAuth();
  const id = routeId();
  const [shop, setShop] = useState<any | null>(null);
  const [listings, setListings] = useState<any[]>([]);
  const [reviews, setReviews] = useState<any[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [kind, setKind] = useState<Kind>('ALL');

  useEffect(() => {
    let live = true;
    setState('loading');
    (async () => {
      try {
        const raw = await request<any>(`/public/providers/${encodeURIComponent(id)}`);
        const p = raw?.provider || raw;
        if (!p || !p.id) {
          if (live) setState('missing');
          return;
        }
        if (!live) return;
        setShop(p);
        setState('ready');
        const [all, revs] = await Promise.all([
          allPublicListings().catch(() => []),
          request<any>(`/public/providers/${encodeURIComponent(p.id)}/reviews`).catch(() => []),
        ]);
        if (!live) return;
        setListings(listOf(all).filter((l: any) => String(l.provider_id) === String(p.id)));
        setReviews(listOf(revs));
      } catch (err: any) {
        if (live) setState(err?.status === 404 ? 'missing' : 'error');
      }
    })();
    window.scrollTo({ top: 0 });
    return () => {
      live = false;
    };
  }, [id]);

  const avg = useMemo(() => {
    const r = reviews.filter(x => Number(x.rating) > 0);
    if (r.length) return { value: r.reduce((a, x) => a + Number(x.rating), 0) / r.length, count: r.length };
    const listed = Number(shop?.avg_rating || 0);
    return listed > 0 ? { value: listed, count: Number(shop?.review_count || 0) } : null;
  }, [reviews, shop]);

  // The tab and search-result title name the shop, e.g. "Gadget Corner · Adenike · ECLAT CONNECT",
  // and structured data tells Google it is a local business in Ogbomoso
  useEffect(() => {
    if (state === 'missing') {
      setSeo({ title: 'Shop not found · ECLAT CONNECT', path: shopPath(id), noindex: true });
      return;
    }
    if (!shop) return;
    const place = placeOf(shop);
    const area = place.area;
    const isArtisan = shop.type === 'PROFESSIONAL' || shop.type === 'ARTISAN';
    const what = shop.category || shop.category_name || shop.custom_category || (isArtisan ? 'Artisan' : 'Business');
    const description =
      cleanText(shop.description || '', 130) ||
      `${shop.name}: ${String(what).toLowerCase()}${area ? ` in ${area}` : ''}, Ogbomoso. See prices${isArtisan ? ' and past work' : ''}, chat in the app and call.`;
    const image = shop.image_url ? absoluteUrl(shop.image_url) : undefined;
    setSeo({
      title: `${shop.name}${area ? ` · ${area}` : ''}, Ogbomoso · ECLAT CONNECT`,
      description,
      path: shopPath(shop.id),
      image,
      type: 'profile',
      jsonLd: [
        {
          '@context': 'https://schema.org',
          '@type': 'LocalBusiness',
          name: shop.name,
          description,
          url: `${SITE_ORIGIN}${shopPath(shop.id)}`,
          ...(image ? { image } : {}),
          address: postalAddress(place.line || shop.location),
          areaServed: 'Ogbomoso',
          ...(avg && avg.count > 0 ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: avg.value.toFixed(1), reviewCount: avg.count, bestRating: 5, worstRating: 1 } } : {}),
        },
        breadcrumbs([
          { name: 'Home', path: '/' },
          { name: isArtisan ? 'Artisans' : 'Businesses', path: isArtisan ? '/artisans' : '/businesses' },
          { name: String(shop.name), path: shopPath(shop.id) },
        ]),
      ],
    });
  }, [shop, avg, state, id]);

  const kinds = useMemo(() => (['PRODUCT', 'SERVICE', 'PROJECT'] as const).filter(k => listings.some(l => l.kind === k)), [listings]);
  const shown = kind === 'ALL' ? listings : listings.filter(l => l.kind === kind);

  const share = async () => {
    const r = await shareListing(shop);
    if (r === 'copied') onToast('Shop link copied. Paste it anywhere to share.', 'success');
    if (r === 'failed') onToast('Could not share from this browser.', 'error');
  };
  const copy = async () => onToast((await copyText(listingUrl(shop))) ? 'Shop link copied.' : 'Could not copy the link.', 'info');

  if (state === 'loading') {
    return (
      <section className="sp" aria-busy="true">
        <div className="sp-head sp-skeleton" />
        <div className="sp-grid">
          {[0, 1, 2].map(i => (
            <div key={i} className="sp-card sp-skeleton" style={{ height: 230 }} />
          ))}
        </div>
      </section>
    );
  }

  if (state !== 'ready' || !shop) {
    return (
      <section className="sp sp-empty">
        <span className="sp-empty-icon" aria-hidden="true">
          <Store size={32} />
        </span>
        <h1>{state === 'missing' ? 'This shop is not on ECLAT CONNECT' : 'We could not load this shop'}</h1>
        <p>{state === 'missing' ? 'It may have closed, or the link is wrong.' : 'Please check your connection and try again.'}</p>
        <button type="button" className="sp-btn sp-btn-royal" onClick={() => onNavigate('Businesses')}>
          Browse shops
        </button>
      </section>
    );
  }

  const isArtisan = shop.type === 'PROFESSIONAL' || shop.type === 'ARTISAN';
  // Phones: a short label, so the chat button keeps room beside Call
  const narrow = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 640px)').matches;
  const isMine = !!user && (shop.owner_id === user.id || shop.user_id === user.id);
  // The area picked from the list, then the owner's own address when it adds something
  const place = placeOf(shop);
  const area = place.line;
  const mapUrl = mapLink({ landmark: shop.landmark, address: place.address, area: place.area });
  const category = shop.category_name || shop.category || shop.custom_category;
  const photo = shop.image_url || firstPhoto(shop.images);

  return (
    <section className="sp" aria-labelledby="sp-name">
      <button type="button" className="sp-back" onClick={() => (window.history.length > 1 ? window.history.back() : onNavigate(isArtisan ? 'Artisans' : 'Businesses'))}>
        <ArrowLeft size={16} aria-hidden="true" /> Back
      </button>

      {/* ---------- Header ---------- */}
      <header className="sp-head">
        <div className="sp-cover" aria-hidden="true" />
        <div className="sp-head-body">
          <span className="sp-avatar">{photo ? <img src={sized(photo, PHOTO.avatar)} alt="" /> : <span>{(shop.name || 'E').charAt(0).toUpperCase()}</span>}</span>
          <div className="sp-head-text">
            <span className={`sp-type${isArtisan ? ' is-artisan' : ''}`}>
              {isArtisan ? <Wrench size={13} aria-hidden="true" /> : <Store size={13} aria-hidden="true" />}
              {isArtisan ? 'Artisan' : 'Business'}
            </span>
            <h1 id="sp-name">
              {shop.name}
              {shop.verified && (
                <span className="sp-verified">
                  <BadgeCheck size={18} aria-hidden="true" /> Verified
                </span>
              )}
            </h1>
            <ul className="sp-facts">
              {category && (
                <li>
                  <Package size={15} aria-hidden="true" /> {category}
                </li>
              )}
              {area && (
                <li>
                  <MapPin size={15} aria-hidden="true" /> {area}
                </li>
              )}
              {isRemote(shop) && (
                <li className="sp-online">
                  <Globe size={15} aria-hidden="true" /> Works online
                </li>
              )}
              {shop.landmark && (
                <li>
                  <Landmark size={15} aria-hidden="true" /> {shop.landmark}
                </li>
              )}
              {mapUrl && (
                <li>
                  <a className="sp-map" href={mapUrl} target="_blank" rel="noopener noreferrer">
                    <Navigation size={15} aria-hidden="true" /> See on map
                  </a>
                </li>
              )}
              {shop.cac_verified && shop.cac_number && (
                <li className="sp-cac" title={registrationLabel(shop.cac_number)}>
                  <ShieldCheck size={15} aria-hidden="true" /> {splitRegistration(shop.cac_number).type === 'SMEDAN' ? 'SMEDAN registered' : 'CAC registered'}
                </li>
              )}
              {avg && (
                <li>
                  <Star size={15} aria-hidden="true" className="sp-star" /> {avg.value.toFixed(1)} ({avg.count} review{avg.count === 1 ? '' : 's'})
                </li>
              )}
              {shop.created_at && (
                <li>
                  <CalendarDays size={15} aria-hidden="true" /> On ECLAT CONNECT since {monthYear(shop.created_at)}
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="sp-actions">
          {isMine ? (
            <button type="button" className="sp-btn sp-btn-royal" onClick={() => onNavigate('Vendor Workspace')}>
              <PenLine size={16} aria-hidden="true" /> This is your shop: edit it
            </button>
          ) : (
            <ChatCta
              item={shop}
              variant="full"
              label={
                narrow
                  ? 'Chat now'
                  : String(shop.name || '').length <= 16
                  ? `Chat with ${shop.name}`
                  : isArtisan
                  ? 'Chat with this artisan'
                  : 'Chat with this shop'
              }
              onToast={onToast}
            />
          )}
          <div className="sp-share">
            <button type="button" className="sp-btn sp-btn-ghost" onClick={share}>
              <Share2 size={16} aria-hidden="true" /> Share shop
            </button>
            <button type="button" className="sp-btn sp-btn-ghost sp-icon" onClick={copy} aria-label="Copy the shop link" title="Copy link">
              <Copy size={16} />
            </button>
            <a className="sp-btn sp-btn-ghost" href={whatsappShareUrl(shop)} target="_blank" rel="noopener noreferrer">
              Share on WhatsApp
            </a>
            <QrButton className="sp-btn sp-btn-ghost" url={listingUrl(shop)} title={shop.name} sub="Customers scan this to open your shop. Print it for your stall or post it on your status." onToast={onToast} />
          </div>
        </div>
      </header>

      <div className="sp-layout">
        <div className="sp-main">
          {isRemote(shop) && <RemoteWorkNote name={shop.name} />}
          {withoutRemoteLine(shop.description) && (
            <section className="sp-section" aria-labelledby="sp-about">
              <h2 id="sp-about">About {shop.name}</h2>
              <p className="sp-about">{hideContacts(withoutRemoteLine(shop.description))}</p>
            </section>
          )}

          {/* ---------- What they sell ---------- */}
          <section className="sp-section" aria-labelledby="sp-items">
            <div className="sp-section-head">
              <h2 id="sp-items">
                {isArtisan ? 'Services and work' : 'What we sell'} <span className="sp-count">{listings.length}</span>
              </h2>
              {kinds.length > 1 && (
                <div className="sp-chips" role="tablist" aria-label="Show">
                  {(['ALL', ...kinds] as Kind[]).map(k => (
                    <button key={k} type="button" role="tab" aria-selected={kind === k} className={kind === k ? 'is-on' : ''} onClick={() => setKind(k)}>
                      {k === 'ALL' ? 'All' : KIND_LABEL[k]}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {shown.length === 0 ? (
              <p className="sp-muted">{isMine ? 'Add your first listing from your dashboard, so customers see what you offer.' : 'Nothing listed yet. Chat with them to ask what they have.'}</p>
            ) : (
              <ul className="sp-grid">
                {shown.map(l => {
                  const img = l.image_url || firstPhoto(l.images);
                  const price = Number(l.price);
                  return (
                    <li key={l.id} className="sp-card">
                      <a
                        className="sp-card-link"
                        href={listingPath(l.id)}
                        onClick={e => {
                          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                          e.preventDefault();
                          onNavigate(listingPath(l.id));
                        }}
                      >
                        <span className="sp-card-img">{img ? <img src={sized(img, PHOTO.card)} alt="" loading="lazy" /> : <Package size={28} aria-hidden="true" />}</span>
                        <span className="sp-card-body">
                          <strong>{l.name || l.title}</strong>
                          <span className="sp-card-price">{price > 0 ? naira(price) : 'Price on request'}</span>
                          {l.availability_status && l.availability_status !== 'AVAILABLE' && <AvailabilityBadge status={l.availability_status} />}
                        </span>
                      </a>
                      {!isMine && (
                        <div className="sp-card-cta">
                          <ChatCta item={{ ...l, provider_id: shop.id }} variant="compact" onToast={onToast} />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* ---------- Reviews ---------- */}
          <section className="sp-section" aria-labelledby="sp-reviews">
            <div className="sp-section-head">
              <h2 id="sp-reviews">
                Reviews <span className="sp-count">{reviews.length}</span>
              </h2>
              {avg && (
                <span className="sp-avg">
                  <Stars value={avg.value} /> {avg.value.toFixed(1)} out of 5
                </span>
              )}
            </div>
            {reviews.length === 0 ? (
              <p className="sp-muted">No reviews yet. After you deal with {shop.name}, you can rate them.</p>
            ) : (
              <ul className="sp-reviews">
                {reviews.slice(0, 20).map((r: any) => (
                  <li key={r.id} className="sp-review">
                    <div className="sp-review-head">
                      <strong>{r.reviewer_name || r.customer_name || 'Customer'}</strong>
                      <Stars value={Number(r.rating) || 0} />
                      {r.created_at && <span>{timeAgo(r.created_at)}</span>}
                    </div>
                    {(r.comment || r.text) && <p>{r.comment || r.text}</p>}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside className="sp-side">
          <TrustChecks facts={shop} rating={avg} isArtisan={isArtisan} />
          {!isMine && (
            <button type="button" className="sp-report" onClick={() => onReport(shop)}>
              <Flag size={15} aria-hidden="true" /> Report this {isArtisan ? 'artisan' : 'shop'}
            </button>
          )}
        </aside>
      </div>
    </section>
  );
};
