/** "Just now", "5 min ago", "3h ago", "2d ago", then a short date. */
export function timeAgo(raw?: string): string {
  const t = raw ? new Date(raw).getTime() : NaN;
  if (!Number.isFinite(t)) return '';
  const mins = Math.max(0, Math.round((Date.now() - t) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(t).toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: days > 300 ? 'numeric' : undefined });
}

/** Today, This week or Earlier, for grouping lists by date. */
export function dayGroup(raw?: string): 'Today' | 'This week' | 'Earlier' {
  const t = raw ? new Date(raw).getTime() : NaN;
  if (!Number.isFinite(t)) return 'Earlier';
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  if (t >= start.getTime()) return 'Today';
  if (Date.now() - t < 7 * 24 * 3600 * 1000) return 'This week';
  return 'Earlier';
}

export const naira = (n?: number | null): string => (n == null || !Number.isFinite(Number(n)) ? '' : `₦${Number(n).toLocaleString('en-NG')}`);
