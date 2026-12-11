/* Ringtones for incoming calls.
   - Five short ECLAT CONNECT songs (public/ringtones/*.mp3): the chorus of each song, cut to an
     18 to 21 second loop, one channel, 64 kbps, all at the same loudness. 140 to 170 KB each
     (the original songs were 1.3 to 3.3 MB).
   - "Classic ring" is made in the browser, so it downloads nothing.
   - The choice is saved on this device only (no server change). Only the chosen song is ever
     downloaded on its own; the others download only when someone taps Play to hear them.
   - The service worker keeps every ringtone it has fetched, so each file is downloaded once. */

export type RingtoneId = 'oya-pick-am-now' | 'oya-pick-it-up' | 'we-dey-connect' | 'from-lautech' | 'eclat-connect' | 'classic';

export interface Ringtone {
  id: RingtoneId;
  name: string;
  about: string;
  /** Path of the sound file; none for the classic ring */
  file?: string;
  /** Size of the file, shown so people know what a preview costs */
  kb?: number;
}

export const RINGTONES: Ringtone[] = [
  { id: 'oya-pick-am-now', name: 'Oya Pick Am Now', about: 'The ECLAT CONNECT song. Tells you to pick up.', file: '/ringtones/oya-pick-am-now.mp3', kb: 143 },
  { id: 'oya-pick-it-up', name: 'Oya Pick It Up', about: 'Upbeat chorus, quick to the point.', file: '/ringtones/oya-pick-it-up.mp3', kb: 143 },
  { id: 'we-dey-connect', name: 'We Dey Connect', about: 'Big group chorus.', file: '/ringtones/we-dey-connect.mp3', kb: 137 },
  { id: 'from-lautech', name: 'From LAUTECH', about: 'Proud campus anthem.', file: '/ringtones/from-lautech.mp3', kb: 143 },
  { id: 'eclat-connect', name: 'ECLAT CONNECT', about: 'Slower and smoother.', file: '/ringtones/eclat-connect.mp3', kb: 163 },
  { id: 'classic', name: 'Classic ring', about: 'A simple phone ring. Uses no data.' },
];

export const DEFAULT_RINGTONE: RingtoneId = 'oya-pick-am-now';
const KEY = 'eclat.ringtone';

export function ringtoneById(id: string | null | undefined): Ringtone {
  return RINGTONES.find(r => r.id === id) || RINGTONES.find(r => r.id === DEFAULT_RINGTONE)!;
}

export function chosenRingtone(): Ringtone {
  try {
    return ringtoneById(localStorage.getItem(KEY));
  } catch {
    return ringtoneById(DEFAULT_RINGTONE);
  }
}

export function chooseRingtone(id: RingtoneId) {
  try {
    localStorage.setItem(KEY, id);
  } catch {
    // private mode: the choice lasts until the page closes
  }
  warmRingtone();
}

/* ---------------------------------------------------------------- shared sound engine */

let ctx: AudioContext | null = null;

/** One audio engine for the whole app (calls and the ringtone previews share it) */
export function audioContext(): AudioContext | null {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    return ctx;
  } catch {
    return null;
  }
}

/** Browsers only allow sound after the person has touched the page. Wake the engine on the
    first touch, so a call that comes in later can ring at once. */
let listening = false;
export function unlockSoundOnFirstTouch() {
  if (listening) return;
  listening = true;
  const wake = () => {
    const c = audioContext();
    if (c && c.state === 'suspended') c.resume().catch(() => {});
    // iPhone: a short silent sound played from a touch keeps the engine allowed
    try {
      if (c) {
        const b = c.createBuffer(1, 1, 22050);
        const s = c.createBufferSource();
        s.buffer = b;
        s.connect(c.destination);
        s.start(0);
      }
    } catch {
      // nothing to do
    }
    if (c && c.state === 'running') ['pointerdown', 'keydown', 'touchend'].forEach(e => window.removeEventListener(e, wake, true));
  };
  ['pointerdown', 'keydown', 'touchend'].forEach(e => window.addEventListener(e, wake, true));
}

const decoded = new Map<string, Promise<AudioBuffer | null>>();

/** Download (once) and decode a ringtone. Resolves to null when it cannot be had. */
export function loadRingtone(r: Ringtone): Promise<AudioBuffer | null> {
  if (!r.file) return Promise.resolve(null);
  const c = audioContext();
  if (!c) return Promise.resolve(null);
  let p = decoded.get(r.file);
  if (!p) {
    p = fetch(r.file)
      .then(res => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(String(res.status)))))
      .then(
        bytes =>
          new Promise<AudioBuffer>((resolve, reject) => {
            // Older Safari only has the callback form
            const out = c.decodeAudioData(bytes, resolve, reject);
            if (out && typeof (out as Promise<AudioBuffer>).then === 'function') (out as Promise<AudioBuffer>).then(resolve, reject);
          })
      )
      .catch(() => {
        decoded.delete(r.file!);
        return null;
      });
    decoded.set(r.file, p);
  }
  return p;
}

/** Get the chosen ringtone onto the phone ahead of time, when the phone is idle, so a call
    rings straight away even on a weak connection. Skipped when the person has asked to save data. */
export function warmRingtone() {
  const r = chosenRingtone();
  if (!r.file) return;
  const conn = (navigator as any).connection;
  if (conn && (conn.saveData || /(^|-)2g$/.test(String(conn.effectiveType || '')))) return;
  const run = () => {
    // Fetching is enough: the service worker keeps the file. Decoding waits for the first ring.
    fetch(r.file!).catch(() => {});
  };
  const idle = (window as any).requestIdleCallback as ((cb: () => void, o?: { timeout: number }) => void) | undefined;
  if (idle) idle(run, { timeout: 10000 });
  else window.setTimeout(run, 4000);
}
