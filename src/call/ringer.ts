/* Call sounds, all through the shared media player (see ringtones.ts for why not Web Audio):
   - ringback: what the caller hears while the other phone rings: their chosen caller tune (a
     song), or the plain double ring
   - ring: the person's chosen ringtone, on a loop, for an incoming call
   - preview: one play-through of a ringtone in settings */

import { chosenCallerTune, chosenRingtone, classicUrl, player, primePlayer, ringbackUrl, ringtoneUrl, type Ringtone } from './ringtones';

const TOUCH = ['pointerdown', 'touchend', 'keydown'] as const;
/** The Ringer that last used the shared player: only it may stop it (a settings preview closing
    must never silence a ringing call) */
let owner: Ringer | null = null;

export class Ringer {
  /** Changes on every start and stop, so a sound that finishes loading late does not play */
  private run = 0;
  private waitTouch: (() => void) | null = null;

  /** Call straight from the tap on Call or Answer, before anything waits on the network */
  unlock() {
    primePlayer();
  }

  /** Play a sound; if the phone holds sound back until the screen is touched, play at the first touch */
  private play(src: string, loop: boolean, volume = 1, onEnd?: () => void): Promise<boolean> {
    const run = this.run;
    const p = player();
    owner = this;
    p.onended = null;
    if (p.src !== src) p.src = src;
    p.loop = loop;
    p.volume = volume;
    try {
      p.currentTime = 0;
    } catch {
      // not seekable yet
    }
    if (onEnd)
      p.onended = () => {
        if (run === this.run) onEnd();
      };
    return p.play().then(
      () => true,
      (err: any) => {
        if (run !== this.run) return false;
        if (err?.name === 'NotAllowedError') {
          const go = () => {
            this.dropTouch();
            if (run === this.run) p.play().catch(() => {});
          };
          this.waitTouch = go;
          TOUCH.forEach(e => window.addEventListener(e, go, { capture: true, once: true }));
        }
        return false;
      }
    );
  }

  /** What the caller hears while it rings: their caller tune. Plain ringing plays until the song is
      ready (it is usually already on the phone), and stays if the song cannot be had. */
  ringback(tune: Ringtone = chosenCallerTune()) {
    this.loop(tune, ringbackUrl(), 0.85);
  }

  /** Incoming call: the chosen ringtone on a loop, the classic ring standing in the same way */
  ring(tone: Ringtone = chosenRingtone()) {
    this.loop(tone, classicUrl(), 1);
  }

  private loop(tone: Ringtone, plain: string, volume: number) {
    this.stop();
    const run = this.run;
    if (!tone.file) {
      this.play(plain, true, 1);
      return;
    }
    let started = false;
    const fallback = window.setTimeout(() => {
      if (run === this.run && !started) this.play(plain, true, 1);
    }, 700);
    ringtoneUrl(tone).then(url => {
      if (run !== this.run || !url) return;
      started = true;
      window.clearTimeout(fallback);
      this.play(url, true, volume);
    });
  }

  /** Settings: play a ringtone once through. Resolves true when it started. */
  async preview(tone: Ringtone, onEnd?: () => void, plain: 'ring' | 'ringback' = 'ring'): Promise<boolean> {
    this.stop();
    const run = this.run;
    primePlayer();
    if (!tone.file) {
      const ok = await this.play(plain === 'ringback' ? ringbackUrl() : classicUrl(), true, 0.9);
      window.setTimeout(() => {
        if (run === this.run) {
          this.stop();
          onEnd?.();
        }
      }, 6000);
      return ok;
    }
    const url = await ringtoneUrl(tone);
    if (run !== this.run || !url) return false;
    return this.play(url, false, 0.9, onEnd);
  }

  private dropTouch() {
    if (this.waitTouch) TOUCH.forEach(e => window.removeEventListener(e, this.waitTouch!, { capture: true } as any));
    this.waitTouch = null;
  }

  stop() {
    this.run++;
    this.dropTouch();
    if (owner !== this) return;
    owner = null;
    const p = player();
    p.onended = null;
    p.loop = false;
    p.pause();
  }
}
