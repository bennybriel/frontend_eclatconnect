/**
 * Smaller copies of uploaded photos.
 *
 * The server makes a copy of any width on request (`/api/public/media/{id}?w=480`) and caches it,
 * so a phone downloads about 20 KB for a card instead of the full upload. Only our own media
 * addresses get the width; anything else (a data URL, another site) is left as it is.
 */
const MEDIA = /^(?:https?:\/\/[^/]+)?\/api\/public\/media\/[A-Za-z0-9-]+$/;

export function sized(url: string | null | undefined, width: number): string {
  const u = String(url || '').trim();
  if (!u || !MEDIA.test(u)) return u;
  return `${u}?w=${Math.round(width)}`;
}

/** Widths used across the app (twice the shown size, for sharp phone screens) */
export const PHOTO = { avatar: 160, thumb: 240, card: 480, wide: 800, full: 1200 } as const;
