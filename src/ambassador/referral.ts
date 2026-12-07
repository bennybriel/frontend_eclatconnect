/* Referral codes from ambassador links (eclatconnect.com/join?ref=TOLU24, or ?ref= on any page).
   The code is kept on this device for 30 days and sent once, with sign-up (referral_code). The
   server fixes it on the new account and never changes it, so each person or shop counts for
   one ambassador only. */

const KEY = 'eclat_ref';
const DAYS = 30;

export const cleanCode = (raw: string): string => raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);

/** Reads ?ref= from the address once on load; returns true if a code arrived */
export const captureReferral = (): boolean => {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = cleanCode(params.get('ref') || params.get('referral') || '');
    if (!code) return false;
    localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
    // Tidy the address so the code is not shared onwards by accident
    params.delete('ref');
    params.delete('referral');
    const rest = params.toString();
    window.history.replaceState(window.history.state, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash);
    return true;
  } catch {
    return false;
  }
};

export const readReferral = (): string => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return '';
    const { code, at } = JSON.parse(raw);
    if (!code || Date.now() - Number(at) > DAYS * 86400000) {
      localStorage.removeItem(KEY);
      return '';
    }
    return String(code);
  } catch {
    return '';
  }
};

export const clearReferral = () => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // private browsing
  }
};

/** The link an ambassador shares */
export const referralLink = (code: string): string => `${window.location.origin}/join?ref=${encodeURIComponent(code)}`;
