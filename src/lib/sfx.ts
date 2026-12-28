"use client";

class SoundFX {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    if (typeof window !== "undefined") {
      this.muted = window.localStorage.getItem("aether_sfx_muted") === "1";
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setMuted(val: boolean) {
    this.muted = val;
    if (typeof window !== "undefined") {
      window.localStorage.setItem("aether_sfx_muted", val ? "1" : "0");
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted || typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = "sine",
    gainVal = 0.08,
    delay = 0
  ) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(20, endFreq),
        now + duration
      );
    }
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.tone(680, 420, 0.055, "triangle", 0.05);
  }

  build() {
    this.tone(140, 90, 0.14, "sawtooth", 0.08, 0);
    this.tone(360, 720, 0.16, "triangle", 0.06, 0.06);
  }

  coin() {
    this.tone(880, 880, 0.08, "sine", 0.06, 0);
    this.tone(1320, 1320, 0.14, "sine", 0.07, 0.07);
  }

  cycle() {
    this.tone(220, 520, 0.28, "sine", 0.07, 0);
    this.tone(440, 880, 0.25, "triangle", 0.05, 0.08);
  }

  alert() {
    this.tone(320, 220, 0.18, "sawtooth", 0.06, 0);
    this.tone(240, 180, 0.2, "sawtooth", 0.06, 0.18);
  }
}

export const sfx = new SoundFX();
