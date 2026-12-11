/* Ringtones for incoming calls, and caller tunes (added 11 December): the song the caller hears
   while their call rings, instead of plain ringing. Each person picks their own of each.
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

/** The caller tune list: the same songs, with plain ringing in place of the classic ring */
export const CALLER_TUNES: Ringtone[] = RINGTONES.map(r =>
  r.id === 'classic' ? { ...r, name: 'Normal ringing', about: 'The usual ring-ring while you wait. Uses no data.' } : r
);

export type SoundKind = 'ringtone' | 'callertune';
export const DEFAULT_RINGTONE: RingtoneId = 'oya-pick-am-now';
/** A different song from the default ringtone, so caller and called do not hear the same one */
export const DEFAULT_CALLER_TUNE: RingtoneId = 'we-dey-connect';
const KEYS: Record<SoundKind, string> = { ringtone: 'eclat.ringtone', callertune: 'eclat.callertune' };
const DEFAULTS: Record<SoundKind, RingtoneId> = { ringtone: DEFAULT_RINGTONE, callertune: DEFAULT_CALLER_TUNE };
export const soundList = (kind: SoundKind) => (kind === 'callertune' ? CALLER_TUNES : RINGTONES);

export function soundById(kind: SoundKind, id: string | null | undefined): Ringtone {
  const list = soundList(kind);
  return list.find(r => r.id === id) || list.find(r => r.id === DEFAULTS[kind])!;
}
export const ringtoneById = (id: string | null | undefined) => soundById('ringtone', id);

export function chosenSound(kind: SoundKind): Ringtone {
  try {
    return soundById(kind, localStorage.getItem(KEYS[kind]));
  } catch {
    return soundById(kind, DEFAULTS[kind]);
  }
}
export const chosenRingtone = () => chosenSound('ringtone');
export const chosenCallerTune = () => chosenSound('callertune');

export function chooseSound(kind: SoundKind, id: RingtoneId) {
  try {
    localStorage.setItem(KEYS[kind], id);
  } catch {
    // private mode: the choice lasts until the page closes
  }
  warmRingtone();
}
export const chooseRingtone = (id: RingtoneId) => chooseSound('ringtone', id);

/* ---------------------------------------------------------------- shared sound player
   All call sounds play through one ordinary media player (an <audio> element), not the
   browser's sound engine (Web Audio), because on phones:
   - iPhone mutes the sound engine when the side switch is on silent; the media player still plays.
   - Once a call opens the microphone, phones send sound-engine output to the quiet earpiece, so
     the caller heard no waiting tone (fixed 11 December). The media player stays on the speaker.
   The simple tones (waiting tone, classic ring) are made here as tiny WAV files, no download. */

let el: HTMLAudioElement | null = null;
let primed = false;

export function player(): HTMLAudioElement {
  if (!el) {
    el = new Audio();
    el.preload = 'auto';
    el.setAttribute('playsinline', '');
    (el as any).playsInline = true;
  }
  return el;
}

/** Build a short WAV from bursts of tone: [frequencies, seconds on, seconds of silence after] */
function wav(bursts: Array<[number[], number, number]>, volume: number, rate = 16000): string {
  const total = bursts.reduce((n, [, on, off]) => n + Math.round((on + off) * rate), 0);
  const buf = new ArrayBuffer(44 + total * 2);
  const v = new DataView(buf);
  const str = (o: number, t: string) => [...t].forEach((ch, k) => v.setUint8(o + k, ch.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + total * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, total * 2, true);
  let o = 44;
  for (const [freqs, on, off] of bursts) {
    const n = Math.round(on * rate);
    const fade = Math.round(0.012 * rate);
    for (let k = 0; k < n; k++) {
      const t = k / rate;
      let x = 0;
      for (const f of freqs) x += Math.sin(2 * Math.PI * f * t);
      x /= freqs.length || 1;
      const env = Math.min(1, k / fade, (n - k) / fade);
      v.setInt16(o, Math.round(x * env * volume * 32767), true);
      o += 2;
    }
    o += Math.round(off * rate) * 2; // silence is already zero
  }
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

const made: Record<string, string> = {};
/** What the caller hears while it rings: the familiar double ring (400 + 450 Hz), loud enough for a phone speaker */
export const ringbackUrl = () => (made.ringback ||= wav([[[400, 450], 0.4, 0.2], [[400, 450], 0.4, 2.0]], 0.55));
/** The classic incoming ring: two bright double tones every 2 seconds */
export const classicUrl = () => (made.classic ||= wav([[[880, 1100], 0.35, 0.15], [[880, 1100], 0.35, 1.15]], 0.6));
const silentUrl = () => (made.silent ||= wav([[[440], 0, 0.05]], 0));

/** Phones only let a page play sound once a tap has started the player. Call this straight from
    a tap (Call, Answer, Play), before anything waits on the network. */
export function primePlayer() {
  if (primed) return;
  const p = player();
  if (p.src && !p.paused) {
    primed = true;
    return;
  }
  const src = silentUrl();
  p.src = src;
  p.loop = false;
  p.play()
    .then(() => {
      primed = true;
      // Only stop the silent clip: a ring may already have taken over the player
      if (p.src === src) p.pause();
    })
    .catch((err: any) => {
      // Cut short by a real sound taking the player: the phone allowed it, so it is started
      if (err?.name === 'AbortError') primed = true;
    });
}

/** Start the player on the first touch anywhere, so a call that comes in later can ring at once. */
let listening = false;
export function unlockSoundOnFirstTouch() {
  if (listening) return;
  listening = true;
  const wake = () => {
    primePlayer();
    if (primed) ['pointerdown', 'keydown', 'touchend'].forEach(e => window.removeEventListener(e, wake, true));
  };
  ['pointerdown', 'keydown', 'touchend'].forEach(e => window.addEventListener(e, wake, true));
}

const loaded = new Map<string, Promise<string | null>>();

/** The playable address of a ringtone: the song downloaded once (the service worker keeps it) and
    held in memory, or the built-in classic ring. Resolves to null when the song cannot be had. */
export function ringtoneUrl(r: Ringtone): Promise<string | null> {
  if (!r.file) return Promise.resolve(classicUrl());
  let p = loaded.get(r.file);
  if (!p) {
    p = fetch(r.file)
      .then(res => (res.ok ? res.blob() : Promise.reject(new Error(String(res.status)))))
      .then(b => URL.createObjectURL(b))
      .catch(() => {
        loaded.delete(r.file!);
        return null;
      });
    loaded.set(r.file, p);
  }
  return p;
}

/** Get the chosen ringtone and caller tune onto the phone ahead of time, when the phone is idle,
    so calls sound straight away even on a weak connection. Skipped when the person has asked to
    save data. Each file is fetched once; the service worker keeps it. */
export function warmRingtone() {
  const files = [...new Set([chosenRingtone().file, chosenCallerTune().file].filter(Boolean) as string[])];
  if (!files.length) return;
  const conn = (navigator as any).connection;
  if (conn && (conn.saveData || /(^|-)2g$/.test(String(conn.effectiveType || '')))) return;
  const run = () => files.forEach(f => fetch(f).catch(() => {}));
  const idle = (window as any).requestIdleCallback as ((cb: () => void, o?: { timeout: number }) => void) | undefined;
  if (idle) idle(run, { timeout: 10000 });
  else window.setTimeout(run, 4000);
}
