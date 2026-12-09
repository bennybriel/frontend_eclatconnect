/* Call sounds made in the browser (no audio files): the ringback the caller hears,
   and the ring for an incoming call. */

export class Ringer {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;

  private tone(freqs: number[], ms: number, volume = 0.12) {
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      this.ctx = this.ctx || new AC();
      const ctx = this.ctx!;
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
    try {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      this.ctx = this.ctx || new AC();
      if (this.ctx!.state === 'suspended') this.ctx!.resume().catch(() => {});
    } catch {
      // sound is a nice-to-have
    }
  }

  /** What the caller hears while it rings: one long tone every 3 seconds */
  ringback() {
    this.stop();
    const beep = () => this.tone([425], 1000, 0.08);
    beep();
    this.timer = window.setInterval(beep, 3000);
  }

  /** Incoming call: two short double-tones every 2 seconds */
  ring() {
    this.stop();
    const ring = () => {
      this.tone([880, 1100], 350);
      window.setTimeout(() => this.tone([880, 1100], 350), 500);
    };
    ring();
    this.timer = window.setInterval(ring, 2000);
  }

  stop() {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = null;
  }
}
