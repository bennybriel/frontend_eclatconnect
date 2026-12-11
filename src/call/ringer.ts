/* Call sounds: the ringback the caller hears (made in the browser), and the ring for an
   incoming call, which plays the person's chosen ringtone (see ringtones.ts) on a loop. */

import { audioContext, chosenRingtone, loadRingtone, type Ringtone } from './ringtones';

export class Ringer {
  private timer: number | null = null;
  private song: AudioBufferSourceNode | null = null;
  private songGain: GainNode | null = null;
  /** Changes on every start and stop, so a ringtone that finishes loading late does not play */
  private run = 0;
  private waitTouch: (() => void) | null = null;

  private tone(freqs: number[], ms: number, volume = 0.12) {
    try {
      const ctx = audioContext();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const gain = ctx.createGain();
      gain.gain.value = volume;
      gain.connect(ctx.destination);
      const end = ctx.currentTime + ms / 1000;
      freqs.forEach(f => {
        const o = ctx.createOscillator();
        o.frequency.value = f;
        o.connect(gain);
        o.start();
        o.stop(end);
      });
      gain.gain.setValueAtTime(volume, end - 0.05);
      gain.gain.linearRampToValueAtTime(0, end);
    } catch {
      // sound is a nice-to-have
    }
  }

  /**
   * Call this straight from the tap on Call or Answer, before anything waits on the network:
   * Safari and Firefox only allow sound that a tap started.
   */
  unlock() {
    const ctx = audioContext();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  /** What the caller hears while it rings: one long tone every 3 seconds */
  ringback() {
    this.stop();
    const beep = () => this.tone([425], 1000, 0.08);
    beep();
    this.timer = window.setInterval(beep, 3000);
  }

  private classic() {
    const ring = () => {
      this.tone([880, 1100], 350);
      window.setTimeout(() => this.tone([880, 1100], 350), 500);
    };
    ring();
    this.timer = window.setInterval(ring, 2000);
  }

  private playSong(buf: AudioBuffer, volume = 1) {
    const ctx = audioContext();
    if (!ctx) return false;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const gain = ctx.createGain();
    // A quick fade in, so the song does not start with a jolt
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(volume, ctx.currentTime + 0.25);
    src.connect(gain);
    gain.connect(ctx.destination);
    src.start();
    this.song = src;
    this.songGain = gain;
    return true;
  }

  /** Incoming call: the chosen ringtone on a loop. The classic ring plays while the song loads
      (it is usually already on the phone) and whenever the song cannot be had. */
  ring(tone: Ringtone = chosenRingtone()) {
    this.stop();
    const run = this.run;
    const ctx = audioContext();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});

    // The browser has not been touched since the page opened, so it holds all sound back.
    // The first touch anywhere on the call screen starts the ringtone.
    if (ctx && ctx.state === 'suspended') {
      const go = () => {
        this.dropTouch();
        if (run === this.run) {
          ctx.resume().catch(() => {});
          this.ring(tone);
        }
      };
      this.waitTouch = go;
      ['pointerdown', 'touchend', 'keydown'].forEach(e => window.addEventListener(e, go, { capture: true, once: true }));
      // Get the song ready meanwhile; nothing is scheduled on a held-back engine
      loadRingtone(tone);
      return;
    }

    if (!tone.file) {
      this.classic();
      return;
    }
    let started = false;
    // Only fall back to the classic ring if the song is not ready almost at once
    const fallback = window.setTimeout(() => {
      if (run === this.run && !started) this.classic();
    }, 600);
    loadRingtone(tone).then(buf => {
      if (run !== this.run) return;
      if (!buf) return; // the classic ring carries on
      window.clearTimeout(fallback);
      if (this.timer) window.clearInterval(this.timer);
      this.timer = null;
      started = this.playSong(buf);
      if (!started) this.classic();
    });
  }

  /** Settings: play a ringtone once through, so people can hear it before choosing it.
      Resolves when it has started (true) or could not play (false). */
  async preview(tone: Ringtone, onEnd?: () => void): Promise<boolean> {
    this.stop();
    const run = this.run;
    this.unlock();
    if (!tone.file) {
      this.classic();
      window.setTimeout(() => {
        if (run === this.run) {
          this.stop();
          onEnd?.();
        }
      }, 6000);
      return true;
    }
    const buf = await loadRingtone(tone);
    if (run !== this.run || !buf) return false;
    const ok = this.playSong(buf, 0.9);
    if (ok && this.song) {
      this.song.loop = false;
      this.song.onended = () => {
        if (run === this.run) {
          this.song = null;
          onEnd?.();
        }
      };
    }
    return ok;
  }

  private dropTouch() {
    if (this.waitTouch) ['pointerdown', 'touchend', 'keydown'].forEach(e => window.removeEventListener(e, this.waitTouch!, { capture: true } as any));
    this.waitTouch = null;
  }

  stop() {
    this.run++;
    this.dropTouch();
    if (this.timer) window.clearInterval(this.timer);
    this.timer = null;
    const ctx = audioContext();
    if (this.song) {
      const s = this.song;
      const g = this.songGain;
      try {
        if (ctx && g) {
          g.gain.cancelScheduledValues(ctx.currentTime);
          g.gain.setValueAtTime(g.gain.value, ctx.currentTime);
          g.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.08);
          s.stop(ctx.currentTime + 0.1);
        } else s.stop();
      } catch {
        // already stopped
      }
      s.onended = null;
    }
    this.song = null;
    this.songGain = null;
  }
}
