/** Small preferences remembered on this device (no account data, nothing sent to the server). */

export interface HomeArea {
  id: string;
  area: string;
}

const HOME_AREA_KEY = 'eclat_home_area';

export const readHomeArea = (): HomeArea | null => {
  try {
    const raw = localStorage.getItem(HOME_AREA_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw);
    return v && typeof v.id === 'string' && typeof v.area === 'string' ? v : null;
  } catch {
    return null;
  }
};

export const saveHomeArea = (value: HomeArea | null): void => {
  try {
    if (value) localStorage.setItem(HOME_AREA_KEY, JSON.stringify(value));
    else localStorage.removeItem(HOME_AREA_KEY);
  } catch {
    // private browsing: nothing to remember
  }
};
