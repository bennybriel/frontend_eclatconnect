// A small in-memory localStorage and window for rules that remember things on the device
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
  setItem: (k: string, v: string) => void store.set(k, String(v)),
  removeItem: (k: string) => void store.delete(k),
  clear: () => store.clear(),
};
if (!(globalThis as any).window) {
  const target = new EventTarget();
  (globalThis as any).window = Object.assign(target, { localStorage: (globalThis as any).localStorage, location: new URL('https://frontend.eclatconnect.com/') });
}
