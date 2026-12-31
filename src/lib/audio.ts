import { MUSIC_TRACKS, SFX_FILES, getMusicTrackById } from './musicConfig';
import { getResolvedHorrorAudio } from './horrorMedia';

export type BgmStatus = 'idle' | 'playing' | 'missing' | 'blocked';

// Centralized MP3 music player & UI SFX engine.
// Plays ONLY real audio files from src/lib/musicConfig.ts — NEVER synthesizes BGM.
class BgtAudioEngine {
  private ctx: AudioContext | null = null;
  private bgmEl: HTMLAudioElement | null = null;
  private bgmSrcLoaded = '';
  private bgmPlaySeq = 0;
  private scareEl: HTMLAudioElement | null = null;
  private droneNodes: {
    oscA: OscillatorNode;
    oscB: OscillatorNode;
    oscRing: OscillatorNode;
    ringGain: GainNode;
    lfo: OscillatorNode;
    lfoGain: GainNode;
    filter: BiquadFilterNode;
    gain: GainNode;
  } | null = null;
  private horrorAmbientEl: HTMLAudioElement | null = null;
  private horrorAmbientSrc = '';
  private horrorSeq = 0;
  private activeHorrorEls = new Set<HTMLAudioElement>();
  private activeHorrorTimers = new Set<ReturnType<typeof setTimeout>>();
  private droneCleanupTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  private heartbeatAudioEl: HTMLAudioElement | null = null;
  private activeHorrorMode: 'search' | 'reload' = 'search';
  private statusListeners = new Set<(status: BgmStatus) => void>();
  private noiseBuffer: AudioBuffer | null = null;
  private lastTileFlipAt = 0;
  private lastHoverAt = 0;

  public soundEnabled = true;
  public sfxVolume = 1.0;
  public genkiSfxEnabled = true;
  public isHorror = false;
  public bgmEnabled = false;
  public currentTrackId = '';
  public bgmVolume = 0.35;
  public bgmStatus: BgmStatus = 'idle';

  public suspend(): void {
    try {
      if (this.ctx && this.ctx.state === 'running') {
        this.ctx.suspend().catch(() => {});
      }
    } catch {
      // ignore
    }
  }

  public resume(): void {
    if (!this.soundEnabled) return;
    try {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
    } catch {
      // ignore
    }
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer | null {
    try {
      if (this.noiseBuffer && this.noiseBuffer.sampleRate === ctx.sampleRate) {
        return this.noiseBuffer;
      }
      const length = Math.max(1, Math.floor(ctx.sampleRate * 0.12));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
      return buffer;
    } catch {
      return null;
    }
  }

  private getSfxScale(): number {
    return Math.min(1.2, Math.max(0, this.sfxVolume));
  }

  private autoDisconnect(source: AudioScheduledSourceNode, nodes: AudioNode[]): void {
    source.onended = () => {
      try {
        source.disconnect();
      } catch {
        // ignore
      }
      for (const n of nodes) {
        try {
          n.disconnect();
        } catch {
          // ignore
        }
      }
    };
  }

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
    const ratio = track && track.volume > 0 ? track.volume / 0.35 : 1;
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
    const id = trackId ?? this.currentTrackId;
    const track = getMusicTrackById(id);
    if (!id || !track || !track.src || typeof window === 'undefined') {
      this.bgmEnabled = false;
      this.stopBgm();
      return;
    }
    this.currentTrackId = id;
    this.bgmEnabled = true;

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
    if (!enabled) {
      this.bgmEnabled = false;
      this.stopBgm();
      return;
    }
    const targetId = trackId ?? this.currentTrackId;
    const track = getMusicTrackById(targetId);
    if (!targetId || !track || !track.src) {
      this.bgmEnabled = false;
      this.stopBgm();
      return;
    }
    this.bgmEnabled = true;
    this.playBgm(targetId);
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
      gain.gain.setValueAtTime(0.025, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.05);
    } catch {
      // ignore
    }
  }

  private releaseAudioEl(el: HTMLAudioElement | null): void {
    if (!el) return;
    try {
      el.onended = null;
      el.onerror = null;
      el.pause();
      el.currentTime = 0;
      el.removeAttribute('src');
      el.load();
    } catch {
      // ignore
    }
  }

  private playTrackedHorrorAudio(src: string, volume: number, maxDurationMs = 2400): void {
    if (!this.soundEnabled || typeof Audio === 'undefined') return;
    const seq = this.horrorSeq;
    try {
      const el = new Audio(src);
      el.preload = 'auto';
      el.volume = Math.min(0.12, Math.max(0, volume));
      this.activeHorrorEls.add(el);

      let timer: ReturnType<typeof setTimeout> | null = null;
      const cleanup = () => {
        if (timer) {
          clearTimeout(timer);
          this.activeHorrorTimers.delete(timer);
          timer = null;
        }
        this.activeHorrorEls.delete(el);
        this.releaseAudioEl(el);
      };

      el.onended = cleanup;
      el.onerror = cleanup;
      timer = setTimeout(cleanup, Math.max(300, maxDurationMs));
      this.activeHorrorTimers.add(timer);

      if (seq !== this.horrorSeq || !this.soundEnabled) {
        cleanup();
        return;
      }

      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          if (seq !== this.horrorSeq || !this.soundEnabled) {
            cleanup();
          }
        }).catch(() => {
          cleanup();
        });
      }
    } catch {
      // ignore
    }
  }

  /**
   * Subtle, non-startling dual-path psychological ambient engine (no loud jumpscare):
   * - 'search': quiet cold surveillance hum + barely-there high undertone
   * - 'reload': quiet decaying VHS sub-drone + gentle low heartbeat (Stage 2–4)
   * Automatically uses optional horror_*.mp3 files in /images/ if present (zero 404 errors).
   */
  public startHorrorDrone(intensity = 1, mode: 'search' | 'reload' = 'search'): void {
    if (!this.soundEnabled) {
      this.stopAllHorrorAudio();
      return;
    }
    this.activeHorrorMode = mode;
    const seq = this.horrorSeq;
    const level = Math.min(4, Math.max(1, intensity));

    // Auto-load optional subtle ambient MP3 ONLY if explicitly added (no curse_bgm auto-fallback)
    try {
      const targetSrc = getResolvedHorrorAudio(mode === 'reload' ? 'droneReload' : 'droneSearch');
      if (targetSrc && typeof Audio !== 'undefined') {
        if (!this.horrorAmbientEl) {
          this.horrorAmbientEl = new Audio();
          this.horrorAmbientEl.loop = true;
          this.horrorAmbientEl.preload = 'auto';
        }
        if (this.horrorAmbientSrc !== targetSrc) {
          this.horrorAmbientEl.pause();
          this.horrorAmbientEl.currentTime = 0;
          this.horrorAmbientEl.src = targetSrc;
          this.horrorAmbientSrc = targetSrc;
        }
        const ambientEl = this.horrorAmbientEl;
        ambientEl.volume = Math.min(0.09, 0.025 + level * 0.016);
        const p = ambientEl.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (seq !== this.horrorSeq || !this.soundEnabled) {
              this.releaseAudioEl(ambientEl);
            }
          }).catch(() => {});
        }
      }
    } catch {
      // ignore autoplay blocks
    }

    if (seq !== this.horrorSeq || !this.soundEnabled) return;

    // Start soft low heartbeat pulse on Reload path Stage 2+ or Search path Stage 4
    this.updateHeartbeatLoop(level, mode, seq);

    const ctx = this.unlock();
    if (!ctx || seq !== this.horrorSeq || !this.soundEnabled) return;

    const isReload = mode === 'reload';
    const targetGain = isReload ? 0.007 + level * 0.0034 : 0.005 + level * 0.0028;
    const targetFilter = isReload ? 120 + level * 32 : 92 + level * 22;
    const baseFreq = isReload ? 42 : 52;
    const detuneFreq = isReload ? 45.2 + level * 1.2 : 53.1 + level * 0.5;
    const ringVol = isReload ? 0.0003 + level * 0.0002 : 0.0005 + level * 0.0003;

    try {
      if (this.droneNodes) {
        const now = ctx.currentTime;
        this.droneNodes.oscA.frequency.linearRampToValueAtTime(baseFreq, now + 0.9);
        this.droneNodes.oscB.frequency.linearRampToValueAtTime(detuneFreq, now + 0.9);
        this.droneNodes.ringGain.gain.linearRampToValueAtTime(ringVol, now + 1.0);
        this.droneNodes.filter.frequency.linearRampToValueAtTime(targetFilter, now + 1.0);
        this.droneNodes.gain.gain.cancelScheduledValues(now);
        this.droneNodes.gain.gain.linearRampToValueAtTime(targetGain, now + 1.0);
        return;
      }
      const now = ctx.currentTime;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const oscRing = ctx.createOscillator();
      const ringGain = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      oscA.type = 'sawtooth';
      oscA.frequency.setValueAtTime(baseFreq, now);
      oscB.type = isReload ? 'sawtooth' : 'triangle';
      oscB.frequency.setValueAtTime(detuneFreq, now);

      oscRing.type = 'sine';
      oscRing.frequency.setValueAtTime(isReload ? 1720 : 2120, now);
      ringGain.gain.setValueAtTime(0.0001, now);
      ringGain.gain.linearRampToValueAtTime(ringVol, now + 1.8);

      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(isReload ? 0.22 : 0.11, now);
      lfoGain.gain.setValueAtTime(isReload ? 24 : 14, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(targetFilter, now);
      filter.Q.setValueAtTime(isReload ? 2.6 : 1.9, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(targetGain, now + 1.4);

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      oscA.connect(filter);
      oscB.connect(filter);
      filter.connect(gain);
      oscRing.connect(ringGain);
      ringGain.connect(ctx.destination);
      gain.connect(ctx.destination);

      oscA.start(now);
      oscB.start(now);
      oscRing.start(now);
      lfo.start(now);
      this.droneNodes = { oscA, oscB, oscRing, ringGain, lfo, lfoGain, filter, gain };
    } catch {
      // ignore
    }
  }

  private updateHeartbeatLoop(level: number, mode: 'search' | 'reload', seq: number): void {
    const shouldBeat = (mode === 'reload' && level >= 2) || (mode === 'search' && level >= 4);
    if (!shouldBeat || !this.soundEnabled || seq !== this.horrorSeq) {
      this.stopHeartbeatLoop();
      return;
    }

    const customHb = getResolvedHorrorAudio('heartbeat');
    if (customHb && typeof Audio !== 'undefined') {
      try {
        if (!this.heartbeatAudioEl) {
          this.heartbeatAudioEl = new Audio(customHb);
          this.heartbeatAudioEl.loop = true;
        }
        const hbEl = this.heartbeatAudioEl;
        hbEl.volume = Math.min(0.11, 0.04 + level * 0.018);
        const p = hbEl.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (seq !== this.horrorSeq || !this.soundEnabled) {
              this.releaseAudioEl(hbEl);
            }
          }).catch(() => {});
        }
        return;
      } catch {
        // fall through to synthesized heartbeat
      }
    }

    const bpm = mode === 'reload' ? 50 + level * 7 : 52;
    const intervalMs = Math.round(60000 / bpm);
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    const pulse = () => {
      if (!this.soundEnabled || seq !== this.horrorSeq) {
        this.stopHeartbeatLoop();
        return;
      }
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      try {
        const now = ctx.currentTime;
        const amp = Math.min(0.032, 0.012 + level * 0.005);
        [0, 0.22].forEach((offset, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'sine';
          const start = now + offset;
          osc.frequency.setValueAtTime(i === 0 ? 68 : 54, start);
          osc.frequency.exponentialRampToValueAtTime(32, start + 0.14);
          gain.gain.setValueAtTime(0.0001, start);
          gain.gain.linearRampToValueAtTime(i === 0 ? amp : amp * 0.7, start + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.19);
          osc.connect(gain);
          gain.connect(ctx.destination);
          this.autoDisconnect(osc, [gain]);
          osc.start(start);
          osc.stop(start + 0.21);
        });
      } catch {
        // ignore
      }
    };
    pulse();
    this.heartbeatTimer = setInterval(pulse, intervalMs);
  }

  private stopHeartbeatLoop(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    if (this.heartbeatAudioEl) {
      this.releaseAudioEl(this.heartbeatAudioEl);
      this.heartbeatAudioEl = null;
    }
  }

  /** Immediately silences and tears down every horror audio channel, loop, and pending promise. */
  public stopAllHorrorAudio(): void {
    this.stopHorrorDrone(0);
  }

  public stopHorrorDrone(fadeSec = 0.18): void {
    this.horrorSeq += 1;
    this.stopHeartbeatLoop();

    if (this.horrorAmbientEl) {
      this.releaseAudioEl(this.horrorAmbientEl);
      this.horrorAmbientEl = null;
    }
    this.horrorAmbientSrc = '';

    this.activeHorrorTimers.forEach((timer) => clearTimeout(timer));
    this.activeHorrorTimers.clear();

    this.activeHorrorEls.forEach((el) => this.releaseAudioEl(el));
    this.activeHorrorEls.clear();

    if (this.droneCleanupTimer) {
      clearTimeout(this.droneCleanupTimer);
      this.droneCleanupTimer = null;
    }

    const nodes = this.droneNodes;
    const ctx = this.ctx;
    this.droneNodes = null;
    if (!nodes) return;

    const disconnectAll = () => {
      try {
        nodes.oscA.disconnect();
        nodes.oscB.disconnect();
        nodes.oscRing.disconnect();
        nodes.ringGain.disconnect();
        nodes.lfo.disconnect();
        nodes.lfoGain.disconnect();
        nodes.filter.disconnect();
        nodes.gain.disconnect();
      } catch {
        // ignore
      }
    };

    try {
      const clampedFade = fadeSec <= 0 ? 0 : Math.min(0.25, Math.max(0.04, fadeSec));
      const now = ctx ? ctx.currentTime : 0;
      if (clampedFade === 0 || !ctx) {
        try {
          nodes.gain.gain.cancelScheduledValues(now);
          nodes.gain.gain.setValueAtTime(0.0001, now);
          nodes.ringGain.gain.cancelScheduledValues(now);
          nodes.ringGain.gain.setValueAtTime(0.0001, now);
          nodes.oscA.stop();
          nodes.oscB.stop();
          nodes.oscRing.stop();
          nodes.lfo.stop();
        } catch {
          // ignore
        }
        disconnectAll();
        return;
      }

      nodes.gain.gain.cancelScheduledValues(now);
      nodes.gain.gain.setValueAtTime(Math.max(0.0001, nodes.gain.gain.value), now);
      nodes.gain.gain.exponentialRampToValueAtTime(0.0001, now + clampedFade);
      nodes.ringGain.gain.cancelScheduledValues(now);
      nodes.ringGain.gain.setValueAtTime(Math.max(0.0001, nodes.ringGain.gain.value), now);
      nodes.ringGain.gain.exponentialRampToValueAtTime(0.0001, now + clampedFade);

      const stopAt = now + clampedFade + 0.03;
      nodes.oscA.stop(stopAt);
      nodes.oscB.stop(stopAt);
      nodes.oscRing.stop(stopAt);
      nodes.lfo.stop(stopAt);
      this.droneCleanupTimer = setTimeout(() => {
        this.droneCleanupTimer = null;
        disconnectAll();
      }, Math.ceil((clampedFade + 0.1) * 1000));
    } catch {
      disconnectAll();
    }
  }

  /** Soft analog tape static tick — auto-uses horror_static.mp3 if present */
  public playHorrorStaticTick(intensity = 1): void {
    if (!this.soundEnabled) return;
    const custom = getResolvedHorrorAudio('staticTick');
    if (custom) {
      this.playTrackedHorrorAudio(custom, Math.min(0.08, 0.03 + intensity * 0.012), 1800);
      return;
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const buffer = this.getNoiseBuffer(ctx);
    if (!buffer) return;
    try {
      const now = ctx.currentTime;
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(
        this.activeHorrorMode === 'reload' ? 620 + Math.random() * 900 : 1050 + Math.random() * 1400,
        now
      );
      filter.Q.setValueAtTime(1.5, now);
      const gain = ctx.createGain();
      const peak = Math.min(0.016, 0.006 + intensity * 0.0025);
      gain.gain.setValueAtTime(peak, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      this.autoDisconnect(noise, [filter, gain]);
      noise.start(now);
      noise.stop(now + 0.085);
    } catch {
      // ignore
    }
  }

  /** Quiet eerie whisper accent for bypass detection (auto-uses horror_whisper.mp3 if present) */
  public playHorrorWhisper(): void {
    if (!this.soundEnabled) return;
    const custom = getResolvedHorrorAudio('whisper');
    if (custom) {
      this.playTrackedHorrorAudio(custom, 0.08, 2600);
      return;
    }
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const buffer = this.getNoiseBuffer(ctx);
    if (!buffer) return;
    try {
      const now = ctx.currentTime;
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(860, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.65);
      filter.Q.setValueAtTime(5.0, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.013, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      this.autoDisconnect(src, [filter, gain]);
      src.start(now);
      src.stop(now + 0.74);
    } catch {
      // ignore
    }
  }

  /** Soft VHS micro-glitch blip — auto-uses horror_glitch.mp3 if present */
  public playHorrorGlitch(): void {
    if (!this.soundEnabled) return;
    const custom = getResolvedHorrorAudio('glitch');
    if (custom) {
      this.playTrackedHorrorAudio(custom, 0.085, 1800);
      return;
    }
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const startFreq = this.activeHorrorMode === 'reload' ? 124 : 162;
      osc.frequency.setValueAtTime(startFreq + Math.random() * 36, now);
      osc.frequency.exponentialRampToValueAtTime(54, now + 0.14);
      gain.gain.setValueAtTime(0.012, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.autoDisconnect(osc, [gain]);
      osc.start(now);
      osc.stop(now + 0.17);
    } catch {
      // ignore
    }
  }

  /** Calm warm harmonic tone when Archive #000 is sealed — auto-uses horror_recover.mp3 if present */
  public playHorrorRecover(): void {
    this.stopHorrorDrone(0);
    if (!this.soundEnabled) return;
    const custom = getResolvedHorrorAudio('recover');
    if (custom) {
      this.playTrackedHorrorAudio(custom, 0.11, 3200);
      return;
    }
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      [261.63, 329.63, 392.0].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const start = now + idx * 0.16;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.linearRampToValueAtTime(0.018, start + 0.08);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        this.autoDisconnect(osc, [gain]);
        osc.start(start);
        osc.stop(start + 1.3);
      });
    } catch {
      // ignore
    }
  }

  /** Kept for compatibility — now triggers a gentle psychological glitch instead of a loud jumpscare */
  public playHorrorJumpscare(): void {
    this.playHorrorGlitch();
    this.playHorrorStaticTick(1);
    void SFX_FILES;
    void this.scareEl;
  }

  /** Web Audio API countdown Tick-Tock SFX for Quiz Minigame (never auto-unlocks from timers) */
  public playQuizTick(isHighTick: boolean, urgent = false, critical = false): void {
    if (!this.soundEnabled) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const s = this.getSfxScale();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = critical ? 'triangle' : 'sine';
      const freq = critical ? (isHighTick ? 1120 : 900) : urgent ? (isHighTick ? 900 : 700) : isHighTick ? 740 : 540;
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.62, now + 0.045);
      const peak = (critical ? 0.09 : urgent ? 0.072 : 0.048) * s;
      gain.gain.setValueAtTime(Math.max(0.001, peak), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.autoDisconnect(osc, [gain]);
      osc.start(now);
      osc.stop(now + 0.06);
    } catch {
      // ignore
    }
  }

  /** Delicate soft hover tick (never unlocks AudioContext) */
  public playQuizHover(): void {
    if (!this.soundEnabled || this.isHorror) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const nowMs = Date.now();
    if (nowMs - this.lastHoverAt < 55) return;
    this.lastHoverAt = nowMs;
    try {
      const now = ctx.currentTime;
      const s = this.getSfxScale();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(760, now + 0.025);
      gain.gain.setValueAtTime(Math.max(0.001, 0.022 * s), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.autoDisconnect(osc, [gain]);
      osc.start(now);
      osc.stop(now + 0.04);
    } catch {
      // ignore
    }
  }

  /** Crisp soft pop for tapping buttons / selecting answers */
  public playQuizSelect(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const s = this.getSfxScale();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(940, now + 0.045);
      gain.gain.setValueAtTime(Math.max(0.001, 0.075 * s), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.autoDisconnect(osc, [gain]);
      osc.start(now);
      osc.stop(now + 0.07);
    } catch {
      // ignore
    }
  }

  /** Soft airy card-flip swoosh when a jigsaw tile reveals (throttled for domino bursts) */
  public playQuizTileFlip(): void {
    if (!this.soundEnabled) return;
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const nowMs = Date.now();
    if (nowMs - this.lastTileFlipAt < 85) return;
    this.lastTileFlipAt = nowMs;
    try {
      const now = ctx.currentTime;
      const s = this.getSfxScale();
      const buffer = this.getNoiseBuffer(ctx);
      if (buffer) {
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(1400, now);
        filter.frequency.exponentialRampToValueAtTime(2800, now + 0.075);
        filter.Q.setValueAtTime(1.8, now);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(Math.max(0.001, 0.032 * s), now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        this.autoDisconnect(noise, [filter, gain]);
        noise.start(now);
        noise.stop(now + 0.09);
      }
      const pop = ctx.createOscillator();
      const popGain = ctx.createGain();
      pop.type = 'triangle';
      pop.frequency.setValueAtTime(420, now);
      pop.frequency.exponentialRampToValueAtTime(640, now + 0.04);
      popGain.gain.setValueAtTime(Math.max(0.001, 0.025 * s), now);
      popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      pop.connect(popGain);
      popGain.connect(ctx.destination);
      this.autoDisconnect(pop, [popGain]);
      pop.start(now);
      pop.stop(now + 0.055);
    } catch {
      // ignore
    }
  }

  /** Bright ascending arpeggio chord that rises cleanly in pitch with streakCount */
  public playQuizCorrect(streakCount = 1): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const s = this.getSfxScale();
      const semitoneLift = Math.min(7, Math.max(0, streakCount - 1));
      const pitchMult = Math.pow(2, semitoneLift / 12);
      const notes = streakCount >= 3
        ? [523.25, 659.25, 783.99, 1046.5]
        : [523.25, 659.25, 783.99];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = i === notes.length - 1 ? 'sine' : 'triangle';
        const start = now + i * 0.058;
        osc.frequency.setValueAtTime(freq * pitchMult, start);
        gain.gain.setValueAtTime(Math.max(0.001, 0.08 * s), start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
        osc.connect(gain);
        gain.connect(ctx.destination);
        this.autoDisconnect(osc, [gain]);
        osc.start(start);
        osc.stop(start + 0.3);
      });
    } catch {
      // ignore
    }
  }

  /** Warm mellow low two-note tone (non-harsh) when player picks a wrong answer */
  public playQuizWrong(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const s = this.getSfxScale();
      const freqs = [240, 185];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const start = now + idx * 0.115;
        osc.frequency.setValueAtTime(f, start);
        osc.frequency.exponentialRampToValueAtTime(f * 0.78, start + 0.2);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(680, start);
        gain.gain.setValueAtTime(Math.max(0.001, 0.1 * s), start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        this.autoDisconnect(osc, [filter, gain]);
        osc.start(start);
        osc.stop(start + 0.26);
      });
    } catch {
      // ignore
    }
  }

  /** Gentle descending double chime when question timer expires */
  public playQuizTimeout(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const s = this.getSfxScale();
      [0, 0.17].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const start = now + offset;
        const base = idx === 0 ? 392 : 293.66;
        osc.frequency.setValueAtTime(base, start);
        osc.frequency.exponentialRampToValueAtTime(base * 0.72, start + 0.25);
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(920, start);
        gain.gain.setValueAtTime(Math.max(0.001, 0.085 * s), start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.3);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        this.autoDisconnect(osc, [filter, gain]);
        osc.start(start);
        osc.stop(start + 0.32);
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
      const s = this.getSfxScale();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.11);
      gain.gain.setValueAtTime(Math.max(0.001, 0.1 * s), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      osc.connect(gain);
      gain.connect(ctx.destination);
      this.autoDisconnect(osc, [gain]);
      osc.start(now);
      osc.stop(now + 0.14);
      // subtle lock click
      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = 'sine';
      clickOsc.frequency.setValueAtTime(340, now + 0.08);
      clickOsc.frequency.exponentialRampToValueAtTime(210, now + 0.135);
      clickGain.gain.setValueAtTime(Math.max(0.001, 0.06 * s), now + 0.08);
      clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.145);
      clickOsc.connect(clickGain);
      clickGain.connect(ctx.destination);
      this.autoDisconnect(clickOsc, [clickGain]);
      clickOsc.start(now + 0.08);
      clickOsc.stop(now + 0.155);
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
      const s = this.getSfxScale();
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const start = now + i * 0.048;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(Math.max(0.001, 0.07 * s), start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        this.autoDisconnect(osc, [gain]);
        osc.start(start);
        osc.stop(start + 0.26);
      });
    } catch {
      // ignore
    }
  }

  /** Crystalline frost chime for Freeze Time power-up */
  public playQuizPowerUpFreeze(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const s = this.getSfxScale();
      [1567.98, 1318.51, 1046.5, 1975.53].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const start = now + i * 0.055;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(Math.max(0.001, 0.065 * s), start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.34);
        osc.connect(gain);
        gain.connect(ctx.destination);
        this.autoDisconnect(osc, [gain]);
        osc.start(start);
        osc.stop(start + 0.36);
      });
    } catch {
      // ignore
    }
  }

  /** Warm sparkle pop for Reveal Tile power-up */
  public playQuizPowerUpReveal(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const s = this.getSfxScale();
      [659.25, 880, 1174.66].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const start = now + i * 0.045;
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(Math.max(0.001, 0.068 * s), start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
        osc.connect(gain);
        gain.connect(ctx.destination);
        this.autoDisconnect(osc, [gain]);
        osc.start(start);
        osc.stop(start + 0.22);
      });
    } catch {
      // ignore
    }
  }

  /** Crisp double snip for Cut Choices power-up */
  public playQuizPowerUpCut(): void {
    if (!this.soundEnabled) return;
    const ctx = this.unlock();
    if (!ctx || ctx.state !== 'running') return;
    try {
      const now = ctx.currentTime;
      const s = this.getSfxScale();
      [0, 0.09].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const start = now + offset;
        osc.frequency.setValueAtTime(idx === 0 ? 1180 : 980, start);
        osc.frequency.exponentialRampToValueAtTime(260, start + 0.07);
        gain.gain.setValueAtTime(Math.max(0.001, 0.08 * s), start);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.085);
        osc.connect(gain);
        gain.connect(ctx.destination);
        this.autoDisconnect(osc, [gain]);
        osc.start(start);
        osc.stop(start + 0.095);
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
