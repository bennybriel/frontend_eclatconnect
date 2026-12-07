import React from 'react';
import { Star } from 'lucide-react';

/* Small pieces shared by the shop page and the listing page */

/** Lists come back as an array, or wrapped in items/content */
export const listOf = (r: any): any[] => (Array.isArray(r) ? r : Array.isArray(r?.items) ? r.items : Array.isArray(r?.content) ? r.content : []);

/** All photos of an item: `images` may be a list, a JSON list in a string, or comma-separated URLs */
export const photosOf = (item: any): string[] => {
  const out: string[] = [];
  const add = (u: unknown) => {
    const s = typeof u === 'string' ? u.trim() : '';
    if (s && !out.includes(s)) out.push(s);
  };
  if (item?.image_url) add(item.image_url);
  const imgs = item?.images;
  if (Array.isArray(imgs)) imgs.forEach(add);
  else if (typeof imgs === 'string' && imgs.trim()) {
    try {
      const parsed = JSON.parse(imgs);
      if (Array.isArray(parsed)) parsed.forEach(add);
      else add(imgs);
    } catch {
      imgs.split(',').forEach(add);
    }
  }
  return out;
};

export const firstPhoto = (images: unknown): string | null => photosOf({ images })[0] || null;

/** "Dec 2026" */
export const monthYear = (raw?: string): string => {
  const d = raw ? new Date(raw) : null;
  return d && !isNaN(d.getTime()) ? d.toLocaleDateString('en-NG', { month: 'short', year: 'numeric' }) : '';
};

/** Five stars, filled to the rating */
export const Stars: React.FC<{ value: number }> = ({ value }) => (
  <span className="sp-stars" aria-label={`${value.toFixed(1)} out of 5 stars`} role="img">
    {[1, 2, 3, 4, 5].map(i => (
      <Star key={i} size={14} aria-hidden="true" className={i <= Math.round(value) ? 'is-on' : ''} />
    ))}
  </span>
);

/** Splits a seller's description into a specifications table ("Brand: Ego", "Size - 37-42")
    and the remaining lines, the way shopping apps show "Specifications" and "About this item" */
export const parseDescription = (text?: string | null): { specs: [string, string][]; lines: string[] } => {
  const specs: [string, string][] = [];
  const lines: string[] = [];
  String(text || '')
    .split(/\r?\n/)
    .map(l => l.replace(/^[\s•*\-–]+/, '').trim())
    .filter(Boolean)
    .forEach(line => {
      const m = line.match(/^([A-Za-z][A-Za-z0-9 &/().']{0,22}?)\s*[:：]\s*(.+)$/);
      if (m && !/https?$/i.test(m[1]) && !m[2].startsWith('//')) specs.push([m[1].trim(), m[2].trim()]);
      else lines.push(line);
    });
  return { specs, lines };
};
