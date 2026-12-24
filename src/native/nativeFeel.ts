import './native.css';

/* Makes the installed app (and the site on a phone) behave like a phone app.
   - Marks the page with the platform (plat-ios / plat-android), whether it runs as the installed
     app (is-app) and whether it is a touch screen (is-touch), so CSS can follow each phone's style.
   - Pull to refresh in the installed app, where the browser's own pull to refresh is missing:
     an iPhone spinner on iPhone, a round Material arrow on Android. In a browser tab the browser's
     own pull to refresh is kept.
   - Swipe from the left edge to go back, on iPhone in the installed app (iPhone has no back button
     and the installed app has no back gesture). Android has its own back gesture and button.
   - iPhone only: stops the zoom-in when a text box is tapped (pinch zoom still works on iPhone).
   Nothing here runs on a computer with a mouse. */

const ua = navigator.userAgent;
export const isIosDevice = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const isAndroidDevice = /android/i.test(ua);
const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
// Local testing only: sessionStorage eclat_force_app=1 acts as the installed app (removed from live builds)
const forcedApp = () => Boolean((import.meta as any).env?.DEV) && sessionStorage.getItem('eclat_force_app') === '1';
const isStandalone = () => forcedApp() || matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;

const PULL_TRIGGER = 72; // how far (after damping) the finger must pull to refresh
const PULL_MAX = 120;

/** True when the finger started inside something that scrolls on its own (a chat, a sheet, a list) */
function insideScroller(el: Element | null): boolean {
  for (let n = el; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && n.scrollHeight > n.clientHeight + 1) return true;
  }
  return false;
}

function blocked(target: EventTarget | null): boolean {
  const el = target as Element | null;
  if (!el || !(el instanceof Element)) return true;
  if (el.closest('input, textarea, select, [contenteditable="true"], [data-no-pull]')) return true;
  if (document.querySelector('[aria-modal="true"]')) return true; // a sheet or popup is open
  if (document.body.style.overflow === 'hidden' || document.documentElement.style.overflow === 'hidden') return true;
  return insideScroller(el);
}

function setupPullToRefresh() {
  const ind = document.createElement('div');
  ind.className = `ptr ${isIosDevice ? 'ptr-ios' : 'ptr-android'}`;
  ind.setAttribute('aria-hidden', 'true');
  ind.innerHTML = isIosDevice
    ? `<span class="ptr-spin">${Array.from({ length: 12 }, (_, i) => `<i style="--i:${i}"></i>`).join('')}</span>`
    : `<span class="ptr-disc"><svg viewBox="0 0 24 24" width="22" height="22"><path class="ptr-arc" d="M12 4a8 8 0 1 1-7.4 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path class="ptr-head" d="M2.6 4.6 4.6 9l4.4-1.6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
  document.body.appendChild(ind);
  const status = document.createElement('div');
  status.className = 'ptr-sr';
  status.setAttribute('role', 'status');
  document.body.appendChild(status);

  let startY = 0;
  let startX = 0;
  let pull = 0;
  let tracking = false;
  let decided = false;
  let armed = false;
  let busy = false;

  const paint = (d: number) => {
    const p = Math.min(d / PULL_TRIGGER, 1);
    ind.style.setProperty('--pull', String(d));
    ind.style.setProperty('--p', p.toFixed(3));
    ind.classList.toggle('is-shown', d > 4);
    ind.classList.toggle('is-armed', d >= PULL_TRIGGER);
  };

  const reset = () => {
    tracking = false;
    decided = false;
    pull = 0;
    ind.classList.add('is-returning');
    paint(0);
    window.setTimeout(() => ind.classList.remove('is-returning'), 250);
  };

  window.addEventListener(
    'touchstart',
    e => {
      if (busy || e.touches.length !== 1 || window.scrollY > 0 || blocked(e.target)) return;
      tracking = true;
      decided = false;
      armed = false;
      startY = e.touches[0].clientY;
      startX = e.touches[0].clientX;
    },
    { passive: true }
  );

  window.addEventListener(
    'touchmove',
    e => {
      if (!tracking) return;
      const dy = e.touches[0].clientY - startY;
      const dx = e.touches[0].clientX - startX;
      if (!decided) {
        if (Math.abs(dy) < 8 && Math.abs(dx) < 8) return;
        // only a downward, mostly vertical pull from the very top
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy) || window.scrollY > 0) {
          tracking = false;
          return;
        }
        decided = true;
      }
      pull = Math.min(PULL_MAX, Math.max(0, dy) * 0.5);
      paint(pull);
      if (pull >= PULL_TRIGGER && !armed) {
        armed = true;
        if (isAndroidDevice) navigator.vibrate?.(8);
      } else if (pull < PULL_TRIGGER) armed = false;
    },
    { passive: true }
  );

  const end = () => {
    if (!tracking) return;
    if (decided && pull >= PULL_TRIGGER) {
      busy = true;
      tracking = false;
      ind.classList.add('is-loading', 'is-returning');
      paint(PULL_TRIGGER * 0.85);
      status.textContent = 'Refreshing';
      window.setTimeout(() => window.location.reload(), 380);
    } else reset();
  };
  window.addEventListener('touchend', end, { passive: true });
  window.addEventListener('touchcancel', reset, { passive: true });
}

function setupEdgeSwipeBack() {
  const EDGE = 22;
  const TRIGGER = 80;
  const hint = document.createElement('div');
  hint.className = 'esb';
  hint.setAttribute('aria-hidden', 'true');
  hint.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  document.body.appendChild(hint);

  let sx = 0;
  let sy = 0;
  let dx = 0;
  let on = false;
  let decided = false;

  window.addEventListener(
    'touchstart',
    e => {
      const t = e.touches[0];
      if (e.touches.length !== 1 || t.clientX > EDGE || window.history.length < 2 || document.querySelector('[aria-modal="true"]')) return;
      on = true;
      decided = false;
      sx = t.clientX;
      sy = t.clientY;
      dx = 0;
      hint.style.top = `${t.clientY}px`;
    },
    { passive: true }
  );
  window.addEventListener(
    'touchmove',
    e => {
      if (!on) return;
      const t = e.touches[0];
      dx = t.clientX - sx;
      const dy = t.clientY - sy;
      if (!decided) {
        if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
        if (dx <= 0 || Math.abs(dy) > Math.abs(dx)) {
          on = false;
          return;
        }
        decided = true;
      }
      const p = Math.min(dx / TRIGGER, 1);
      hint.style.setProperty('--p', p.toFixed(3));
      hint.classList.add('is-shown');
      hint.classList.toggle('is-armed', p >= 1);
    },
    { passive: true }
  );
  const done = () => {
    if (!on) return;
    on = false;
    hint.classList.remove('is-shown', 'is-armed');
    hint.style.setProperty('--p', '0');
    if (decided && dx >= TRIGGER) window.history.back();
  };
  window.addEventListener('touchend', done, { passive: true });
  window.addEventListener('touchcancel', done, { passive: true });
}

export function initNativeFeel() {
  const root = document.documentElement;
  root.classList.add(isIosDevice ? 'plat-ios' : isAndroidDevice ? 'plat-android' : 'plat-other');
  if (isTouch) root.classList.add('is-touch');
  // The strip behind the clock: white on iPhone (index.html), one surface with the header. Android keeps the brand purple.
  if (isAndroidDevice) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#4C016A');
  const markApp = () => root.classList.toggle('is-app', isStandalone());
  markApp();
  matchMedia('(display-mode: standalone)').addEventListener?.('change', markApp);

  // iPhone zooms in on any text box with text under 16px and does not zoom back out
  if (isIosDevice) {
    const vp = document.querySelector('meta[name="viewport"]');
    if (vp && !/maximum-scale/.test(vp.getAttribute('content') || '')) vp.setAttribute('content', `${vp.getAttribute('content')}, maximum-scale=1`);
  }

  if (!isTouch || !isStandalone()) return;
  setupPullToRefresh();
  if (isIosDevice) setupEdgeSwipeBack();
}
