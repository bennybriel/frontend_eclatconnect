/* One shared lock for "keep the page still while this is open" (menu drawer, pop-ups, sheets).
   Each opener used to save and restore body overflow itself; when two overlapped, the last to
   close could restore "hidden" and the page stayed frozen until a reload. Now the page scrolls
   again as soon as nothing holds the lock. */

let holders = 0;

export function lockScroll(): () => void {
  holders += 1;
  document.body.style.overflow = 'hidden';
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders = Math.max(0, holders - 1);
    if (holders === 0) document.body.style.overflow = '';
  };
}

/* Safety net: on every page change, if nothing is open, make sure the page can scroll */
export function ensureScrollable() {
  if (holders === 0 && document.body.style.overflow === 'hidden') document.body.style.overflow = '';
}
