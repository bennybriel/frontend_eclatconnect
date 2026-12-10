/* A random id for this phone or browser, kept on the device. It is not personal data: it only
   lets the server notice when a "buyer" and a "seller" confirm a deal from the same phone,
   which is how staged deals are usually made. A new id is made if the browser data is cleared. */
const KEY = 'eclat_device';

export function deviceId(): string {
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = (crypto as any).randomUUID?.() || `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
      localStorage.setItem(KEY, id as string);
    }
    return id as string;
  } catch {
    return '';
  }
}
