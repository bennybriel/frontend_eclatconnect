import React from 'react';
import { Heart, MapPin, Megaphone, Package, Search, Store, Wrench } from 'lucide-react';
import { Favorite } from '../types';
import { ChatCta } from '../chat/ChatCta';
import { AvailabilityBadge } from '../components/AvailabilityBadge';
import { ApEmpty, ApHead, ApSkeleton } from '../components/AccountShell';
import { naira } from '../utils/time';

import { sized, PHOTO } from '../utils/media';
interface FavouritesPageProps {
  favorites: Favorite[];
  onRemoveFavorite: (itemId: string) => void;
  onSelectItem: (item: any) => void;
  onNavigate: (page: string) => void;
  onToast: (msg: string, type?: 'info' | 'success' | 'error') => void;
  loading?: boolean;
}

const typeIcon = (t?: string) => {
  const k = String(t || '').toUpperCase();
  if (k.includes('SERVICE')) return <Wrench size={40} aria-hidden="true" />;
  if (k.includes('REQUEST')) return <Megaphone size={40} aria-hidden="true" />;
  return <Package size={40} aria-hidden="true" />;
};

export const FavouritesPage: React.FC<FavouritesPageProps> = ({ favorites, onRemoveFavorite, onSelectItem, onNavigate, loading = false }) => {
  return (
    <section className="ap" aria-labelledby="ap-title">
      <ApHead
        icon={<Heart size={26} />}
        title="Saved items"
        sub="Listings you saved to come back to. Tap the heart on any listing to add it here."
        onBack={() => onNavigate('Account')}
        actions={
          <button type="button" className="ap-btn ap-btn-ghost" onClick={() => onNavigate('Products')}>
            <Search size={16} aria-hidden="true" /> Find more
          </button>
        }
        stats={favorites.length ? [{ value: favorites.length, label: favorites.length === 1 ? 'Saved item' : 'Saved items' }] : undefined}
      />

      {loading ? (
        <ApSkeleton rows={3} />
      ) : favorites.length === 0 ? (
        <ApEmpty
          icon={<Heart size={30} />}
          title="Nothing saved yet"
          text="When you see a product, service or used item you like, tap the heart on it. It will wait for you here."
        >
          <button type="button" className="ap-btn ap-btn-lime" onClick={() => onNavigate('Products')}>
            Browse products
          </button>
          <button type="button" className="ap-btn ap-btn-outline" onClick={() => onNavigate('Businesses')}>
            <Store size={16} aria-hidden="true" /> Businesses
          </button>
        </ApEmpty>
      ) : (
        <div className="ap-grid">
          {favorites.map(fav => {
            const title = fav.current_title || fav.item_title;
            const price = fav.current_price != null ? fav.current_price : fav.item_price;
            const imageUrl = fav.current_image_url || fav.item_image_url || '';
            const location = fav.current_location || fav.item_location;
            const providerName = fav.current_provider_name || fav.provider_name;
            const phone = fav.current_phone || fav.phone;
            const whatsapp = fav.current_whatsapp || fav.whatsapp;
            const description = fav.current_description || fav.description;
            const availability = fav.current_availability;

            const modalItem = {
              id: fav.listing_id || fav.item_id,
              name: title,
              title: title,
              price: price,
              location: location,
              image_url: imageUrl,
              provider_name: providerName,
              provider_id: (fav as any).provider_id || (fav as any).current_provider_id,
              phone: phone,
              whatsapp: whatsapp,
              description: description,
              availability_status: availability,
              kind: fav.item_type || 'PRODUCT',
            };

            return (
              <article key={fav.id || fav.item_id} className="ap-card ap-fav">
                <button type="button" className="ap-fav-media" onClick={() => onSelectItem(modalItem)} aria-label={`Open ${title}`}>
                  {imageUrl ? <img src={sized(imageUrl, PHOTO.thumb)} alt="" loading="lazy" /> : typeIcon(fav.item_type)}
                </button>
                {availability && (
                  <span className="ap-fav-badge">
                    <AvailabilityBadge status={availability} size="sm" />
                  </span>
                )}
                <button
                  type="button"
                  className="ap-heart"
                  onClick={() => onRemoveFavorite(fav.item_id)}
                  aria-label={`Remove ${title} from saved items`}
                  title="Remove from saved items"
                >
                  <Heart size={19} fill="currentColor" aria-hidden="true" />
                </button>

                <div className="ap-fav-body">
                  <button type="button" className="ap-fav-title" onClick={() => onSelectItem(modalItem)}>
                    <h3>{title}</h3>
                  </button>
                  {price != null && <div className="ap-fav-price">{naira(price)}</div>}
                  {availability && availability !== 'AVAILABLE' && (
                    <span className="ap-fav-state">{availability === 'SOLD' ? 'Sold' : 'Reserved'}</span>
                  )}
                  <div className="ap-meta">
                    <span>
                      <MapPin size={14} aria-hidden="true" /> {location || 'Ogbomoso'}
                    </span>
                    {providerName && (
                      <span>
                        <Store size={14} aria-hidden="true" /> {providerName}
                      </span>
                    )}
                  </div>
                  <div className="ap-fav-actions">
                    <button type="button" className="ap-btn ap-btn-outline" onClick={() => onSelectItem(modalItem)}>
                      View details
                    </button>
                    <ChatCta item={modalItem} variant="compact" returnTo="Favourites" />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
