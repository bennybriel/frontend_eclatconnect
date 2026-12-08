import { ComponentType, lazy } from 'react';

/* After each deploy the page files get new names and the old ones are gone (404). A tab opened
   before the deploy still asks for the old names, so tapping Notifications, Messages and so on
   failed until the person reloaded. Now a failed page load reloads the app once, which picks up
   the new files and opens the same page (the address already points at it). */

const KEY = 'eclat_chunk_reload_at';

export function reloadForNewVersion(): boolean {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    // At most once a minute, so a real outage cannot cause a reload loop
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch {
    // storage blocked: still try once
  }
  window.location.reload();
  return true;
}

export const isChunkError = (err: unknown) =>
  /dynamically imported module|Importing a module script failed|error loading dynamically|Failed to fetch|ChunkLoadError|Unable to preload CSS|MIME type/i.test(
    String((err as any)?.message || err)
  );

export function lazyPage<T extends ComponentType<any>>(load: () => Promise<{ default: T }>) {
  return lazy(async () => {
    try {
      return await load();
    } catch (err) {
      // One quick retry covers a dropped connection; then reload for a new version
      try {
        return await load();
      } catch {
        if (isChunkError(err) && reloadForNewVersion()) {
          // Keep the spinner up while the page reloads
          return new Promise<{ default: T }>(() => {});
        }
        throw err;
      }
    }
  });
}

/* Vite reports a failed preload of a page's files here, before React sees it */
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', event => {
    if (reloadForNewVersion()) event.preventDefault();
  });
}
