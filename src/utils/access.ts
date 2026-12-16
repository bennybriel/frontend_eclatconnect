import { mainRole } from './userRoles';
import { User } from '../types';

/* Who may open which page. The app checks this on every navigation (including
   addresses typed into the address bar), so pages no longer guard themselves one by one.
   Each role is sent to the right place: sign in, its own dashboard, the "Become a
   provider" page, or back with a short notice. */

export type Role = 'VISITOR' | 'CUSTOMER' | 'VENDOR' | 'ARTISAN' | 'ADMIN';

export type Access =
  | { kind: 'ok' }
  /** Show the sign-in panel in place of the page */
  | { kind: 'signin'; title: string; text: string }
  /** Show the "Become a provider" page in place of the page */
  | { kind: 'become-provider' }
  /** Go somewhere else, with an optional notice */
  | { kind: 'redirect'; to: string; notice?: string }
  /** Not decided yet (for example an admin's shops are still loading): show nothing for a moment */
  | { kind: 'wait' };

export function roleOf(user: User | null | undefined): Role {
  if (!user) return 'VISITOR';
  // Both role stores (see utils/userRoles): an admin's change can land only in the `roles` list
  const r = mainRole(user);
  if (r === 'ADMIN' || r === 'ADMINISTRATOR' || r === 'SUPER_ADMIN') return 'ADMIN';
  if (r === 'VENDOR') return 'VENDOR';
  if (r === 'ARTISAN') return 'ARTISAN';
  return 'CUSTOMER';
}

export const isProviderRole = (r: Role) => r === 'VENDOR' || r === 'ARTISAN';

/** Where each signed-in role belongs */
export function homeFor(role: Role): string {
  if (role === 'ADMIN') return 'Admin';
  if (isProviderRole(role)) return 'Vendor Workspace';
  if (role === 'CUSTOMER') return 'Account';
  return 'Home';
}

// Pages that need an account, with the words for their sign-in panel
const NEEDS_ACCOUNT: Record<string, { title: string; text: string }> = {
  Account: { title: 'Sign in to see your account', text: 'Your requests, quotes, saved items and reviews in one place.' },
  'My Requests': { title: 'Sign in to see your requests', text: 'Everything you have posted, and the quotes providers sent you.' },
  Responses: { title: 'Sign in to see your quotes', text: 'Prices and replies from providers on the things you asked for.' },
  Favourites: { title: 'Sign in to see your saved items', text: 'Save shops, artisans and items to find them again quickly.' },
  'My Reviews': { title: 'Sign in to see your reviews', text: 'The reviews you have written for providers.' },
  Notifications: { title: 'Sign in to see your notifications', text: 'Quotes, replies and updates to your account.' },
  Messages: { title: 'Sign in to see your messages', text: 'Your chats with shops, artisans and customers, with the item or request they are about.' },
  'Vendor Workspace': { title: 'Sign in to your dashboard', text: 'Vendors and artisans manage their shop, listings and customer requests here.' },
  'Vendor Dashboard': { title: 'Sign in to your dashboard', text: 'Vendors and artisans manage their shop, listings and customer requests here.' },
  'New Listing': { title: 'Sign in to add a listing', text: 'Vendors and artisans add products and services from their dashboard.' },
  Admin: { title: 'Sign in to the admin console', text: 'The console is for ECLAT CONNECT administrators.' },
};

const POST_PAGES = ['Post What I Need', 'Post Pre-owned Request', 'Post Product Request', 'Post Service Request', 'Sell Pre-owned Item'];

/**
 * @param ownShop for admins only: do they own a shop (one that is not rejected)?
 *   null while their shops are still loading. Admins with a shop can switch to their vendor page.
 */
export function accessFor(page: string, role: Role, ownShop?: boolean | null): Access {
  // Signing up as a provider: one page that explains the options, never a dead end
  if (page === 'Provider Application') {
    if (role === 'VISITOR' || role === 'CUSTOMER') return { kind: 'become-provider' };
    if (role === 'ADMIN') return { kind: 'redirect', to: 'Admin', notice: 'Provider sign-up is for vendors and artisans.' };
    return { kind: 'redirect', to: 'Vendor Workspace', notice: 'Edit your profile from "My shop profile" in your dashboard.' };
  }

  if (role === 'VISITOR' && NEEDS_ACCOUNT[page]) return { kind: 'signin', ...NEEDS_ACCOUNT[page] };

  if (page === 'Admin' && role !== 'ADMIN') {
    return { kind: 'redirect', to: homeFor(role), notice: 'That page is for ECLAT CONNECT administrators.' };
  }

  if (page === 'Vendor Workspace' || page === 'Vendor Dashboard' || page === 'New Listing') {
    if (role === 'CUSTOMER') return { kind: 'become-provider' };
    if (role === 'ADMIN') {
      // An admin who also runs a shop switches between the console and their vendor page
      if (ownShop === null) return { kind: 'wait' };
      if (ownShop) return { kind: 'ok' };
      return { kind: 'redirect', to: 'Admin', notice: 'The dashboard is for vendors and artisans. Review providers from the console.' };
    }
  }

  // Admins moderate; they do not post requests or items
  if (role === 'ADMIN' && POST_PAGES.includes(page)) {
    return { kind: 'redirect', to: 'Admin', notice: 'Admin accounts do not post requests. Moderate them from the console.' };
  }

  return { kind: 'ok' };
}

/**
 * The "list your business" call to action, by role. Visitors and customers are
 * invited to become a provider; vendors and artisans go to their dashboard; admins
 * see nothing.
 */
export function providerCta(role: Role, label = 'List your business free'): { label: string; page: string } | null {
  if (role === 'ADMIN') return null;
  if (isProviderRole(role)) return { label: 'Go to my dashboard', page: 'Vendor Workspace' };
  return { label, page: 'Provider Application' };
}

/** Remember the role picked on "Become a provider", so sign-up opens on that form */
export const SIGNUP_ROLE_KEY = 'eclat_signup_role';

/** Open the vendor or artisan dashboard on a given tab (for example the profile form) */
export const WORKSPACE_TAB_KEY = 'eclat_workspace_tab';
