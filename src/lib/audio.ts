import { MUSIC_TRACKS, SFX_FILES, getMusicTrackById } from './musicConfig';

// Centralized Web Audio synthesizer, MP3 music player & SFX engine
// Uses src/lib/musicConfig.ts as the single source of truth for all tracks.
class BgtAudioEngine {
  private ctx: AudioContext | null = null;
  private bgmEl: HTMLAudioElement | null = null;
  private bgmSynthTimer: ReturnType<typeof setInterval> | null = null;
  private synthStep = 0;
  private usingSynthFallback = false;

  public soundEnabled = true;
  public genkiSfxEnabled = true;
  public isHorror = false;
  public bgmEnabled = false;
  public currentTrackId = 'xmas';
  public bgmVolume = 0.35;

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

  public stopBgm(): void {
    if (this.bgmEl) {
      try {
        this.bgmEl.pause();
      } catch {
        // ignore
      }
    }
    if (this.bgmSynthTimer) {
      clearInterval(this.bgmSynthTimer);
      this.bgmSynthTimer = null;
    }
    this.usingSynthFallback = false;
  }

  private startSynthFallback(mood: 'xmas' | 'cozy' | 'thai' | 'horror' | 'none'): void {
    if (this.bgmSynthTimer) {
      clearInterval(this.bgmSynthTimer);
      this.bgmSynthTimer = null;
    }
    if (mood === 'none' || !this.bgmEnabled) return;
    this.usingSynthFallback = true;

    // Gentle festive / cozy / horror note sequences (Hz)
    const seqMap: Record<string, number[]> = {
      xmas: [
        659.25, 659.25, 659.25, 0,
        659.25, 659.25, 659.25, 0,
        659.25, 783.99, 523.25, 587.33, 659.25, 0, 0, 0,
        698.46, 698.46, 698.46, 698.46,
        698.46, 659.25, 659.25, 659.25,
        783.99, 783.99, 698.46, 587.33, 523.25, 0, 0, 0,
      ],
      cozy: [523.25, 0, 587.33, 659.25, 0, 783.99, 659.25, 0, 587.33, 0, 523.25, 0, 440, 0, 493.88, 0],
      thai: [523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 0, 659.25, 783.99, 880, 783.99, 659.25, 0, 587.33, 0],
      horror: [110, 0, 103.8, 0, 98, 0, 116.5, 0],
    };
    const notes = seqMap[mood] || seqMap.cozy;
    const tempoMs = mood === 'xmas' ? 320 : mood === 'horror' ? 680 : 420;
    this.synthStep = 0;

    this.bgmSynthTimer = setInterval(() => {
      if (!this.bgmEnabled) {
        this.stopBgm();
        return;
      }
      const freq = notes[this.synthStep % notes.length];
      this.synthStep += 1;
      if (!freq) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      try {
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = mood === 'horror' ? 'sawtooth' : mood === 'xmas' ? 'sine' : 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        const peak = Math.max(0.015, this.bgmVolume * (mood === 'horror' ? 0.12 : 0.18));
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(peak, now + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + tempoMs / 1000 * 1.45);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + tempoMs / 1000 * 1.5);
      } catch {
        // ignore
      }
    }, tempoMs);
  }

  public playBgm(trackId?: string): void {
    const id = trackId || this.currentTrackId;
    this.currentTrackId = id;
    this.bgmEnabled = true;
    const track = getMusicTrackById(id);
    if (!track || typeof window === 'undefined') return;

    this.unlock();
    this.stopBgm();

    try {
      if (!this.bgmEl) {
        this.bgmEl = new Audio();
        this.bgmEl.loop = true;
        this.bgmEl.preload = 'auto';
      }
      this.bgmEl.src = track.src;
      this.bgmEl.volume = Math.min(1, Math.max(0, this.bgmVolume * (track.volume / 0.35)));
      this.bgmEl.onerror = () => {
        if (this.bgmEnabled && !this.usingSynthFallback) {
          this.startSynthFallback(track.fallbackMood);
        }
      };
      const playPromise = this.bgmEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // If file missing or autoplay blocked before interaction, fall back gracefully
          if (this.bgmEnabled && !this.usingSynthFallback) {
            this.startSynthFallback(track.fallbackMood);
          }
        });
      }
    } catch {
      this.startSynthFallback(track.fallbackMood);
    }
  }

  public setBgmEnabled(enabled: boolean, trackId?: string): void {
    this.bgmEnabled = enabled;
    if (!enabled) {
      this.stopBgm();
    } else {
      this.playBgm(trackId || this.currentTrackId);
    }
  }

  public setBgmVolume(vol: number): void {
    this.bgmVolume = Math.min(1, Math.max(0, vol));
    if (this.bgmEl) {
      const track = getMusicTrackById(this.currentTrackId);
      this.bgmEl.volume = Math.min(1, Math.max(0, this.bgmVolume * (track.volume / 0.35)));
    }
  }

  public getVisibleTracks() {
    return MUSIC_TRACKS.filter((t) => t.visibleInPicker);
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

  /** Eerie low typewriter voice blip (Chara/Undertale style) */
  public playCurseVoiceBlip(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(82 + Math.random() * 24, now);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch {
      // ignore
    }
  }

  /** Loud claw-slash jumpscare layered with real MP3 if uploaded */
  public playHorrorJumpscare(): void {
    if (!this.soundEnabled) return;
    try {
      const el = new Audio(SFX_FILES.jumpscare);
      el.volume = 0.72;
      el.play().catch(() => {});
    } catch {
      // ignore
    }
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      // Harsh screech chord + deep bass impact
      [55, 110, 118, 224, 587, 612, 1244].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = idx < 2 ? 'sawtooth' : 'square';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq * (idx < 2 ? 0.55 : 0.78)), now + 0.9);
        gain.gain.setValueAtTime(idx < 2 ? 0.16 : 0.055, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.0);
      });
    } catch {
      // ignore
    }
  }

  public playHorrorScare(): void {
    this.playHorrorJumpscare();
  }
}

export const audioEngine = new BgtAudioEngine();
