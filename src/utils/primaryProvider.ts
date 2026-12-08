import { Provider } from '../types';

/* Some accounts have more than one provider profile on the server (for example after an admin
   changed the account's role, a second PENDING profile was created next to the APPROVED one).
   The app shows the first profile, so put the one that matters first: approved and visible,
   then approved, then the furthest along in review, newest first within each. */

const RANK: Record<string, number> = { APPROVED: 0, MORE_INFO: 2, PENDING: 3, DRAFT: 4, SUSPENDED: 5, REJECTED: 6 };

const rank = (p: Provider) => {
  const base = RANK[String(p.status)] ?? 7;
  return p.status === 'APPROVED' && p.active === false ? 1 : base;
};

export function sortMyProviders(list: Provider[] | null | undefined): Provider[] {
  if (!Array.isArray(list)) return [];
  return [...list].sort((a, b) => rank(a) - rank(b) || (Date.parse(String(b.created_at)) || 0) - (Date.parse(String(a.created_at)) || 0));
}
