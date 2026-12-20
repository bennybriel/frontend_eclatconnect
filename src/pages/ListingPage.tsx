import { mapLink, placeOf } from '../utils/areas';
import { allPublicListings } from '../utils/publicShops';
import { QrButton } from '../components/QrCode';
import { TrustChecks } from '../components/TrustChecks';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, BadgeCheck, ChevronLeft, ChevronRight, Clock, Copy, Flag, Heart, MapPin, Navigation, Package, Share2, ShieldCheck, Star, Store, Tag } from 'lucide-react';
import { request } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { countView } from '../utils/insights';
import { ChatCta } from '../chat/ChatCta';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { listingPath, routeId, shopPath } from '../routing';
import { copyText, listingUrl, shareListing, whatsappShareUrl } from '../utils/share';
import { naira, timeAgo } from '../utils/time';
import { firstPhoto, listOf, photosOf } from './shopShared';
import { SITE_ORIGIN, absoluteUrl, breadcrumbs, cleanText, setSeo } from '../seo/seo';
import '../styles/shop.css';
import { hideContacts } from '../chat/offPlatform';

import { sized, PHOTO } from '../utils/media';
/* A listing's own page, /listing/<id>: a product, service or past work, with the seller, chat and
   call, and more from the same shop. From the backend's public data:
     GET /public/listings          the listing (by id) and others from the shop or category
     GET /public/providers/{id}    the seller */

interface Props {
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  onReport: (item: any) => void;
  isFavorite?: (id: string) => boolean;
  onToggleFavorite?: (item: any) => void;
}

const KIND_LABEL: Record<string, string> = { PRODUCT: 'Product', SERVICE: 'Service', PROJECT: 'Past work' };

export const ListingPage: React.FC<Props> = ({ onNavigate, onToast, onReport, isFavorite, onToggleFavorite }) => {
  const { user } = useAuth();
  const id = routeId();
  const [item, setItem] = useState<any | null>(null);
  const [all, setAll] = useState<any[]>([]);
  const [shop, setShop] = useState<any | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'error'>('loading');
  const [photo, setPhoto] = useState(0);

  useEffect(() => {
    let live = true;
    setState('loading');
    setPhoto(0);
    (async () => {
      try {
        const list = listOf(await allPublicListings());
        const found = list.find(l => String(l.id) === id);
        if (!live) return;
        setAll(list);
        if (!found) {
          setState('missing');
          return;
        }
        setItem(found);
        setState('ready');
        countView(found, user?.id);
        if (found.provider_id) {
          const raw = await request<any>(`/public/providers/${encodeURIComponent(found.provider_id)}`).catch(() => null);
          if (live && raw) setShop(raw.provider || raw);
        }
      } catch {
        if (live) setState('error');
      }
    })();
    window.scrollTo({ top: 0 });
    return () => {
      live = false;
    };
  }, [id]);

  // What Google and link previews read: title, description, photo, and structured product data
  useEffect(() => {
    if (state === 'missing') {
      setSeo({ title: 'Listing not found · ECLAT CONNECT', path: listingPath(id), noindex: true });
      return;
    }
    if (!item) return;
    const price = Number(item.price);
    const name = String(item.name || item.title || 'Listing');
    const place = placeOf(item);
    const kindWord = KIND_LABEL[item.kind] || 'Listing';
    const description =
      cleanText(item.description || '', 120) ||
      `${kindWord} from ${item.provider_name || 'a local seller'}${place.area ? ` in ${place.area}` : ''}, Ogbomoso.`;
    const images = photosOf(item).map(absoluteUrl);
    const url = `${SITE_ORIGIN}${listingPath(item.id)}`;
    const seller = item.provider_name ? { '@type': 'LocalBusiness', name: item.provider_name, ...(item.provider_id ? { url: `${SITE_ORIGIN}${shopPath(item.provider_id)}` } : {}) } : undefined;
    const offer =
      price > 0
        ? {
            '@type': 'Offer',
            price: price.toFixed(2),
            priceCurrency: 'NGN',
            url,
            availability: /out|sold|unavail/i.test(String(item.availability_status || '')) ? 'https://schema.org/OutOfStock' : 'https://schema.org/InStock',
            areaServed: 'Ogbomoso',
            ...(seller ? { seller } : {}),
          }
        : undefined;
    const main =
      item.kind === 'PRODUCT'
        ? { '@context': 'https://schema.org', '@type': 'Product', name, description, url, ...(images.length ? { image: images } : {}), ...(item.category_name ? { category: item.category_name } : {}), ...(offer ? { offers: offer } : {}) }
        : item.kind === 'SERVICE'
          ? { '@context': 'https://schema.org', '@type': 'Service', name, description, url, areaServed: 'Ogbomoso', ...(images.length ? { image: images } : {}), ...(seller ? { provider: seller } : {}), ...(offer ? { offers: offer } : {}) }
          : { '@context': 'https://schema.org', '@type': 'CreativeWork', name, description, url, ...(images.length ? { image: images } : {}), ...(seller ? { creator: seller } : {}) };
    // Products need a price or reviews for Google's product results; without a price, describe it as a page
    const data = item.kind === 'PRODUCT' && !offer ? { ...main, '@type': 'WebPage' } : main;
    setSeo({
      title: `${name}${price > 0 ? ` · ${naira(price)}` : ''}${place.area ? ` · ${place.area}` : ''} · ECLAT CONNECT`,
      description: `${price > 0 ? `${naira(price)}. ` : ''}${description}`,
      path: listingPath(item.id),
      image: images[0],
      type: item.kind === 'PRODUCT' ? 'product' : 'website',
      jsonLd: [
        data,
        breadcrumbs([
          { name: 'Home', path: '/' },
          ...(item.provider_name && item.provider_id ? [{ name: String(item.provider_name), path: shopPath(item.provider_id) }] : []),
          { name, path: listingPath(item.id) },
        ]),
      ],
    });
  }, [item, state, id]);

  const photos = useMemo(() => (item ? photosOf(item) : []), [item]);
  const step = (d: number) => setPhoto(p => (p + d + photos.length) % photos.length);
  const touch = useRef<number | null>(null);

  const fromShop = useMemo(() => (item ? all.filter(l => l.provider_id && String(l.provider_id) === String(item.provider_id) && l.id !== item.id).slice(0, 8) : []), [all, item]);
  const similar = useMemo(
    () =>
      item
        ? all
            .filter(l => l.id !== item.id && String(l.provider_id) !== String(item.provider_id) && ((item.category_id && l.category_id === item.category_id) || l.kind === item.kind))
            .slice(0, 8)
        : [],
    [all, item]
  );

  const share = async () => {
    const r = await shareListing(item);
    if (r === 'copied') onToast('Link copied. Paste it anywhere to share.', 'success');
    if (r === 'failed') onToast('Could not share from this browser.', 'error');
  };
  const copy = async () => onToast((await copyText(listingUrl(item))) ? 'Link copied.' : 'Could not copy the link.', 'info');
  const go = (e: React.MouseEvent, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(path);
  };

  if (state === 'loading') {
    return (
      <section className="sp lp" aria-busy="true">
        <div className="lp-top">
          <div className="lp-gallery sp-skeleton" />
          <div className="sp-skeleton" style={{ height: 320, borderRadius: 20 }} />
        </div>
      </section>
    );
  }

  if (state !== 'ready' || !item) {
    return (
      <section className="sp sp-empty">
        <span className="sp-empty-icon" aria-hidden="true">
          <Package size={32} />
        </span>
        <h1>{state === 'missing' ? 'This listing is no longer available' : 'We could not load this listing'}</h1>
        <p>{state === 'missing' ? 'It may have been sold or removed.' : 'Please check your connection and try again.'}</p>
        <button type="button" className="sp-btn sp-btn-royal" onClick={() => onNavigate('Products')}>
          Browse products
        </button>
      </section>
    );
  }

  const price = Number(item.price);
  const isMine = !!user && (item.owner_id === user.id || shop?.owner_id === user.id);
  const place = placeOf(item.location_area || item.location_id ? item : shop || item);
  const area = place.line;
  const mapUrl = mapLink({ landmark: item.landmark || shop?.landmark, address: place.address, area: place.area });
  const category = item.category_name || item.category || item.custom_category;
  const saved = isFavorite ? isFavorite(String(item.id)) : false;
  const sellerName = shop?.name || item.provider_name;
  const sellerPhoto = shop?.image_url || firstPhoto(shop?.images);

  const Card: React.FC<{ l: any }> = ({ l }) => {
    const img = l.image_url || firstPhoto(l.images);
    const p = Number(l.price);
    return (
      <li className="sp-card">
        <a className="sp-card-link" href={listingPath(l.id)} onClick={e => go(e, listingPath(l.id))}>
          <span className="sp-card-img">{img ? <img src={sized(img, PHOTO.card)} alt="" loading="lazy" /> : <Package size={28} aria-hidden="true" />}</span>
          <span className="sp-card-body">
            <strong>{l.name || l.title}</strong>
            <span className="sp-card-price">{p > 0 ? naira(p) : 'Price on request'}</span>
            {l.provider_name && <span className="sp-card-by">{l.provider_name}</span>}
          </span>
        </a>
      </li>
    );
  };

  return (
    <section className="sp lp" aria-labelledby="lp-name">
      <button type="button" className="sp-back" onClick={() => (window.history.length > 1 ? window.history.back() : onNavigate('Products'))}>
        <ArrowLeft size={16} aria-hidden="true" /> Back
      </button>

      <div className="lp-top">
        {/* ---------- Photos ---------- */}
        <div
          className={`lp-gallery${photos.length ? '' : ' is-empty'}`}
          onTouchStart={e => (touch.current = e.touches[0].clientX)}
          onTouchEnd={e => {
            if (touch.current == null || photos.length < 2) return;
            const dx = e.changedTouches[0].clientX - touch.current;
            if (Math.abs(dx) > 40) step(dx < 0 ? 1 : -1);
            touch.current = null;
          }}
        >
          {photos.length ? (
            <img src={sized(photos[photo], PHOTO.full)} alt={`${item.name}, photo ${photo + 1} of ${photos.length}`} />
          ) : (
            <span className="lp-noimg">
              <Package size={46} aria-hidden="true" />
              No photo yet
            </span>
          )}
          {photos.length > 1 && (
            <>
              <button type="button" className="lp-nav is-prev" onClick={() => step(-1)} aria-label="Previous photo">
                <ChevronLeft size={22} />
              </button>
              <button type="button" className="lp-nav is-next" onClick={() => step(1)} aria-label="Next photo">
                <ChevronRight size={22} />
              </button>
              <div className="lp-thumbs" role="tablist" aria-label="Photos">
                {photos.map((src, i) => (
                  <button key={src} type="button" role="tab" aria-selected={i === photo} className={i === photo ? 'is-on' : ''} onClick={() => setPhoto(i)} aria-label={`Photo ${i + 1}`}>
                    <img src={sized(src, PHOTO.thumb)} alt="" loading="lazy" />
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* ---------- Details ---------- */}
        <div className="lp-info">
          <div className="lp-tags">
            {item.kind && <span className="sp-type">{KIND_LABEL[item.kind] || item.kind}</span>}
            {item.availability_status && <AvailabilityBadge status={item.availability_status} />}
          </div>
          <h1 id="lp-name">{item.name || item.title}</h1>
          <p className="lp-price">{price > 0 ? naira(price) : 'Price on request'}</p>
          <ul className="sp-facts">
            {category && (
              <li>
                <Tag size={15} aria-hidden="true" /> {category}
              </li>
            )}
            {area && (
              <li>
                <MapPin size={15} aria-hidden="true" /> {area}
              </li>
            )}
            {mapUrl && (
              <li>
                <a className="sp-map" href={mapUrl} target="_blank" rel="noopener noreferrer">
                  <Navigation size={15} aria-hidden="true" /> See on map
                </a>
              </li>
            )}
            {item.created_at && (
              <li>
                <Clock size={15} aria-hidden="true" /> Posted {timeAgo(item.created_at)}
              </li>
            )}
          </ul>

          <div className="lp-cta">
            {!isMine && <ChatCta item={item} variant="full" onToast={onToast} />}
            <div className="sp-share">
              {onToggleFavorite && (
                <button type="button" className={`sp-btn sp-btn-ghost${saved ? ' is-saved' : ''}`} onClick={() => onToggleFavorite(item)} aria-pressed={saved}>
                  <Heart size={16} aria-hidden="true" /> {saved ? 'Saved' : 'Save'}
                </button>
              )}
              <button type="button" className="sp-btn sp-btn-ghost" onClick={share}>
                <Share2 size={16} aria-hidden="true" /> Share
              </button>
              <button type="button" className="sp-btn sp-btn-ghost sp-icon" onClick={copy} aria-label="Copy the link" title="Copy link">
                <Copy size={16} />
              </button>
              <a className="sp-btn sp-btn-ghost" href={whatsappShareUrl(item)} target="_blank" rel="noopener noreferrer">
                Share on WhatsApp
              </a>
              <QrButton className="sp-btn sp-btn-ghost" url={`${window.location.origin}${listingPath(item.id)}`} title={String(item.name || item.title || 'Listing')} onToast={onToast} />
            </div>
          </div>

          {/* ---------- Seller ---------- */}
          {item.provider_id && (
            <a className="lp-seller" href={shopPath(item.provider_id)} onClick={e => go(e, shopPath(item.provider_id))}>
              <span className="sp-avatar is-small">{sellerPhoto ? <img src={sized(sellerPhoto, PHOTO.avatar)} alt="" /> : <span>{(sellerName || 'E').charAt(0).toUpperCase()}</span>}</span>
              <span className="lp-seller-text">
                <small>Posted by</small>
                <strong>
                  {sellerName || 'View the seller'}
                  {(shop?.verified || item.provider_verified) && <BadgeCheck size={16} className="sp-verified-icon" aria-label="Verified" />}
                </strong>
                <span>
                  {shop?.avg_rating ? (
                    <>
                      <Star size={13} aria-hidden="true" className="sp-star" /> {Number(shop.avg_rating).toFixed(1)} ·{' '}
                    </>
                  ) : null}
                  Visit the shop
                </span>
              </span>
              <Store size={18} aria-hidden="true" className="lp-seller-icon" />
            </a>
          )}
        </div>
      </div>

      <div className="sp-layout">
        <div className="sp-main">
          {item.description && (
            <section className="sp-section" aria-labelledby="lp-about">
              <h2 id="lp-about">Details</h2>
              <p className="sp-about">{hideContacts(item.description)}</p>
            </section>
          )}

          {fromShop.length > 0 && (
            <section className="sp-section" aria-labelledby="lp-more">
              <div className="sp-section-head">
                <h2 id="lp-more">More from {sellerName || 'this shop'}</h2>
                <a className="sp-link" href={shopPath(item.provider_id)} onClick={e => go(e, shopPath(item.provider_id))}>
                  See the shop
                </a>
              </div>
              <ul className="sp-grid">
                {fromShop.map(l => (
                  <Card key={l.id} l={l} />
                ))}
              </ul>
            </section>
          )}

          {similar.length > 0 && (
            <section className="sp-section" aria-labelledby="lp-similar">
              <h2 id="lp-similar">Similar near you</h2>
              <ul className="sp-grid">
                {similar.map(l => (
                  <Card key={l.id} l={l} />
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="sp-side">
          {item.provider_id && (
            <TrustChecks
              aboutSeller
              isArtisan={shop?.type === 'ARTISAN' || shop?.type === 'PROFESSIONAL'}
              facts={{ verified: Boolean(shop?.verified || item.provider_verified), cac_verified: shop?.cac_verified, cac_number: shop?.cac_number, created_at: shop?.created_at }}
              rating={(() => {
                const value = Number(shop?.avg_rating ?? item.provider_rating ?? 0);
                const count = Number(shop?.review_count ?? item.provider_review_count ?? 0);
                return value > 0 && count > 0 ? { value, count } : null;
              })()}
            />
          )}
          {!isMine && (
            <button type="button" className="sp-report" onClick={() => onReport(item)}>
              <Flag size={15} aria-hidden="true" /> Report this listing
            </button>
          )}
        </aside>
      </div>
    </section>
  );
};
