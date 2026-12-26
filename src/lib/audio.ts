import { MUSIC_TRACKS, SFX_FILES, getMusicTrackById } from './musicConfig';

export type BgmStatus = 'idle' | 'playing' | 'missing' | 'blocked';

// Centralized MP3 music player & UI SFX engine.
// Plays ONLY real audio files from src/lib/musicConfig.ts — NEVER synthesizes BGM.
class BgtAudioEngine {
  private ctx: AudioContext | null = null;
  private bgmEl: HTMLAudioElement | null = null;
  private bgmSrcLoaded = '';
  private bgmPlaySeq = 0;
  private scareEl: HTMLAudioElement | null = null;
  private statusListeners = new Set<(status: BgmStatus) => void>();

  public soundEnabled = true;
  public genkiSfxEnabled = true;
  public isHorror = false;
  public bgmEnabled = false;
  public currentTrackId = 'xmas';
  public bgmVolume = 0.35;
  public bgmStatus: BgmStatus = 'idle';

  public onBgmStatus(listener: (status: BgmStatus) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.bgmStatus);
    return () => this.statusListeners.delete(listener);
  }

  private setStatus(status: BgmStatus): void {
    this.bgmStatus = status;
    this.statusListeners.forEach((fn) => fn(status));
  }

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

  private getEffectiveVolume(trackId: string): number {
    const track = getMusicTrackById(trackId);
    const ratio = track.volume > 0 ? track.volume / 0.35 : 1;
    return Math.min(1, Math.max(0, this.bgmVolume * ratio));
  }

  public stopBgm(): void {
    this.bgmPlaySeq += 1;
    if (this.bgmEl) {
      try {
        this.bgmEl.pause();
      } catch {
        // ignore
      }
    }
    this.setStatus('idle');
  }

  public playBgm(trackId?: string): void {
    const id = trackId || this.currentTrackId;
    this.currentTrackId = id;
    this.bgmEnabled = true;
    const track = getMusicTrackById(id);
    if (!track || typeof window === 'undefined') return;

    const seq = ++this.bgmPlaySeq;

    try {
      if (!this.bgmEl) {
        this.bgmEl = new Audio();
        this.bgmEl.loop = true;
        this.bgmEl.preload = 'auto';
      }

      const targetSrc = track.src;
      const isSameSrc = this.bgmSrcLoaded === targetSrc;

      this.bgmEl.volume = this.getEffectiveVolume(id);

      // Avoid restarting or overlapping if the exact same track is already playing
      if (isSameSrc && !this.bgmEl.paused && !this.bgmEl.ended) {
        this.setStatus('playing');
        return;
      }

      if (!isSameSrc) {
        this.bgmEl.pause();
        this.bgmEl.currentTime = 0;
        this.bgmEl.src = targetSrc;
        this.bgmSrcLoaded = targetSrc;
      }

      this.bgmEl.onerror = () => {
        if (seq !== this.bgmPlaySeq) return;
        this.setStatus('missing');
      };

      this.bgmEl.onplaying = () => {
        if (seq !== this.bgmPlaySeq) return;
        this.setStatus('playing');
      };

      const playPromise = this.bgmEl.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            if (seq !== this.bgmPlaySeq) return;
            this.setStatus('playing');
          })
          .catch((err) => {
            if (seq !== this.bgmPlaySeq) return;
            const name = err instanceof DOMException ? err.name : '';
            if (name === 'NotAllowedError') {
              this.setStatus('blocked');
            } else if (name === 'AbortError') {
              // Replaced cleanly by another play/pause call
            } else {
              this.setStatus('missing');
            }
          });
      }
    } catch {
      if (seq === this.bgmPlaySeq) {
        this.setStatus('missing');
      }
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
      this.bgmEl.volume = this.getEffectiveVolume(this.currentTrackId);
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

  /** Single non-overlapping jumpscare MP3 (no synthesized screech stacking) */
  public playHorrorJumpscare(): void {
    if (!this.soundEnabled) return;
    try {
      if (!this.scareEl) {
        this.scareEl = new Audio(SFX_FILES.jumpscare);
      } else {
        this.scareEl.pause();
        this.scareEl.currentTime = 0;
      }
      this.scareEl.volume = 0.72;
      this.scareEl.play().catch(() => {});
    } catch {
      // ignore
    }
  }

  /** Web Audio API countdown Tick-Tock SFX for Quiz Minigame (no external audio needed) */
  public playQuizTick(isHighTick: boolean, urgent = false, critical = false): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = critical ? 'square' : 'triangle';
      const freq = critical ? (isHighTick ? 1180 : 960) : urgent ? (isHighTick ? 940 : 720) : isHighTick ? 760 : 540;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.6, now + 0.045);
      const peak = critical ? 0.1 : urgent ? 0.08 : 0.055;
      gain.gain.setValueAtTime(peak, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    } catch {
      // ignore
    }
  }

  /** Crisp buzzer/thud SFX when player picks a wrong answer */
  public playQuizWrong(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const freqs = [210, 155];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        const start = now + idx * 0.11;
        osc.frequency.setValueAtTime(f, start);
        osc.frequency.exponentialRampToValueAtTime(f * 0.68, start + 0.18);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(900, start);
        gain.gain.setValueAtTime(0.11, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.23);
      });
    } catch {
      // ignore
    }
  }

  /** Dramatic double alarm/gong drop when question timer expires */
  public playQuizTimeout(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      [0, 0.16].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'square';
        const start = now + offset;
        const base = idx === 0 ? 520 : 310;
        osc.frequency.setValueAtTime(base, start);
        osc.frequency.exponentialRampToValueAtTime(base * 0.52, start + 0.24);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, start);
        gain.gain.setValueAtTime(0.09, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.29);
      });
    } catch {
      // ignore
    }
  }

  /** Crisp slash + lock snap SFX when a wrong choice is eliminated */
  public playQuizEliminate(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.11);
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.14);
      // subtle lock click
      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = 'square';
      clickOsc.frequency.setValueAtTime(340, now + 0.08);
      clickOsc.frequency.exponentialRampToValueAtTime(220, now + 0.13);
      clickGain.gain.setValueAtTime(0.055, now + 0.08);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      clickOsc.connect(clickGain);
      clickGain.connect(ctx.destination);
      clickOsc.start(now + 0.08);
      clickOsc.stop(now + 0.15);
    } catch {
      // ignore
    }
  }

  /** Bright ascending sweep SFX when player uses Reveal All hint */
  public playQuizRevealAll(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const start = now + i * 0.045;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.075, start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.25);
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
