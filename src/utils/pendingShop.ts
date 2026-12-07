/* The shop details a vendor or artisan typed at sign-up (name, category, phone), kept on this
   device until their shop exists. The backend does not create the shop from sign-up yet, so the
   dashboard creates it from these on first open and goes straight in: no setup steps. */

const KEY = 'eclat_pending_shop';

export interface PendingShop {
  email: string;
  role: 'VENDOR' | 'ARTISAN';
  name: string;
  category_id?: string;
  custom_category?: string;
  phone?: string;
}

export const savePendingShop = (shop: PendingShop) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...shop, email: shop.email.trim().toLowerCase() }));
  } catch {
    // private browsing: the dashboard asks for the two details instead
  }
};

/** The saved details, only if they belong to this account */
export const readPendingShop = (email?: string | null): PendingShop | null => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw || !email) return null;
    const shop = JSON.parse(raw) as PendingShop;
    return shop && shop.email === email.trim().toLowerCase() && shop.name ? shop : null;
  } catch {
    return null;
  }
};

export const clearPendingShop = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // nothing to clear
  }
};
