/* Links that come from the server or from other people (chat photos, files) are only opened when
   they are ordinary web addresses: our own paths, or http(s). Anything else, such as a
   "javascript:" or "data:" link someone slipped in, becomes a harmless "#". */
export function safeUrl(raw?: string | null): string {
  const url = String(raw || '').trim();
  if (!url) return '#';
  if (url.startsWith('/') && !url.startsWith('//')) return url;
  try {
    const u = new URL(url, window.location.origin);
    return u.protocol === 'https:' || u.protocol === 'http:' || u.protocol === 'blob:' ? u.href : '#';
  } catch {
    return '#';
  }
}
