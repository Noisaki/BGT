// Centralized Web Audio synthesizer & SFX engine (safe against autoplay blocks)
class BgtAudioEngine {
  private ctx: AudioContext | null = null;
  public soundEnabled = true;
  public genkiSfxEnabled = true;
  public isHorror = false;

  public unlock(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    try {
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public playClick(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = this.isHorror ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(this.isHorror ? 160 : 620, now);
      osc.frequency.exponentialRampToValueAtTime(this.isHorror ? 95 : 880, now + 0.055);
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.075);
    } catch {
      // ignore
    }
  }

  public playHover(): void {
    if (!this.soundEnabled || this.isHorror) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520, now);
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.045);
    } catch {
      // ignore
    }
  }

  public playHeartPop(stage = 0): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const base = 420 + stage * 65 + Math.random() * 45;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + 0.08);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.12);
    } catch {
      // ignore
    }
  }

  public playCoin(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      [987.77, 1318.51].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.075);
        gain.gain.setValueAtTime(0.08, now + i * 0.075);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.075 + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.075);
        osc.stop(now + i * 0.075 + 0.19);
      });
    } catch {
      // ignore
    }
  }

  // PROTO-AI Protogen robot FM blip (preserved from original!)
  public playProtoRobotBlip(): void {
    if (!this.soundEnabled || this.isHorror) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      const pitches = [440, 523.25, 587.33, 659.25, 740, 880];
      const baseFreq = pitches[Math.floor(Math.random() * pitches.length)];
      osc.type = 'square';
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.setValueAtTime(baseFreq * (Math.random() < 0.5 ? 1.12 : 0.92), now + 0.025);

      mod.type = 'sine';
      mod.frequency.setValueAtTime(58, now);
      modGain.gain.setValueAtTime(32, now);

      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1450, now);
      filter.Q.setValueAtTime(2.6, now);

      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

      mod.connect(modGain);
      modGain.connect(osc.frequency);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now);
      mod.start(now);
      osc.stop(now + 0.06);
      mod.stop(now + 0.06);
    } catch {
      // ignore
    }
  }

  public playGachaSpin(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      for (let i = 0; i < 6; i++) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(280 + i * 55, now + i * 0.09);
        gain.gain.setValueAtTime(0.07, now + i * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.09);
        osc.stop(now + i * 0.09 + 0.085);
      }
    } catch {
      // ignore
    }
  }

  public playHorrorScare(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      [110, 116.5, 223, 55.4].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.72, now + 0.65);
        gain.gain.setValueAtTime(0.09, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.72);
      });
    } catch {
      // ignore
    }
  }
}

export const audioEngine = new BgtAudioEngine();
