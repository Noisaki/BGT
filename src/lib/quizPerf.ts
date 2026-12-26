export type QuizPerfTier = 'high' | 'lite';
export type QuizPerfPreference = 'auto' | QuizPerfTier;

export interface QuizPerfCapabilities {
  viewportWidth: number;
  coarsePointer: boolean;
  prefersReducedMotion: boolean;
  hardwareConcurrency?: number;
  deviceMemory?: number;
}

export interface QuizPerfProfile {
  tier: QuizPerfTier;
  isLite: boolean;
  reducedMotion: boolean;
  particleCount: number;
  enableGlow: boolean;
  enableBackdropBlur: boolean;
  enableAmbientMotion: boolean;
  enableHeavyBlurFilter: boolean;
  dominoStaggerMs: number;
  confettiDurationMs: number;
  label: string;
  reason: string;
}

const PERF_PREF_STORAGE_KEY = 'bgt_quiz_perf_pref_v1';

/** Pure detector so logic can be unit-tested cleanly without DOM globals. */
export function evaluateQuizPerfTier(caps: QuizPerfCapabilities): {
  tier: QuizPerfTier;
  reason: string;
} {
  if (caps.prefersReducedMotion) {
    return { tier: 'lite', reason: 'reduced-motion' };
  }
  const isSmallScreen = Number.isFinite(caps.viewportWidth) && caps.viewportWidth > 0 && caps.viewportWidth <= 768;
  const isLowCpu = typeof caps.hardwareConcurrency === 'number' && caps.hardwareConcurrency > 0 && caps.hardwareConcurrency <= 4;
  const isLowMem = typeof caps.deviceMemory === 'number' && caps.deviceMemory > 0 && caps.deviceMemory <= 4;

  if (caps.coarsePointer || isSmallScreen) {
    return { tier: 'lite', reason: 'mobile-viewport' };
  }
  if (isLowCpu || isLowMem) {
    return { tier: 'lite', reason: 'low-spec-device' };
  }
  return { tier: 'high', reason: 'desktop-high' };
}

export function buildQuizPerfProfile(
  preference: QuizPerfPreference,
  caps: QuizPerfCapabilities
): QuizPerfProfile {
  const auto = evaluateQuizPerfTier(caps);
  const resolvedTier: QuizPerfTier = preference === 'auto' ? auto.tier : preference;
  const isLite = resolvedTier === 'lite';
  const reducedMotion = caps.prefersReducedMotion;

  return {
    tier: resolvedTier,
    isLite,
    reducedMotion,
    // Lite cuts particle budget by ~68% (48 -> 15), or 0 when OS asks for reduced motion
    particleCount: reducedMotion ? 0 : isLite ? 15 : 48,
    enableGlow: !isLite,
    enableBackdropBlur: !isLite,
    enableAmbientMotion: !isLite && !reducedMotion,
    enableHeavyBlurFilter: !isLite,
    dominoStaggerMs: reducedMotion ? 0 : isLite ? 16 : 26,
    confettiDurationMs: reducedMotion ? 0 : isLite ? 950 : 1450,
    label: isLite ? 'Lite' : 'High',
    reason: preference === 'auto' ? auto.reason : `manual-${preference}`,
  };
}

export function readBrowserPerfCapabilities(): QuizPerfCapabilities {
  if (typeof window === 'undefined') {
    return {
      viewportWidth: 1280,
      coarsePointer: false,
      prefersReducedMotion: false,
    };
  }
  const match = (q: string): boolean => {
    try {
      return typeof window.matchMedia === 'function' && window.matchMedia(q).matches;
    } catch {
      return false;
    }
  };
  const nav = navigator as Navigator & { deviceMemory?: number };
  return {
    viewportWidth: window.innerWidth || 1280,
    coarsePointer: match('(pointer: coarse)'),
    prefersReducedMotion: match('(prefers-reduced-motion: reduce)'),
    hardwareConcurrency: typeof nav.hardwareConcurrency === 'number' ? nav.hardwareConcurrency : undefined,
    deviceMemory: typeof nav.deviceMemory === 'number' ? nav.deviceMemory : undefined,
  };
}

export function loadQuizPerfPreference(): QuizPerfPreference {
  if (typeof window === 'undefined') return 'auto';
  try {
    const raw = window.localStorage.getItem(PERF_PREF_STORAGE_KEY);
    if (raw === 'high' || raw === 'lite' || raw === 'auto') return raw;
  } catch {
    // ignore storage errors
  }
  return 'auto';
}

export function saveQuizPerfPreference(pref: QuizPerfPreference): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PERF_PREF_STORAGE_KEY, pref);
  } catch {
    // ignore storage errors
  }
}

/** Dynamic timer zone for color grading & urgency pulse. */
export function getQuizTimerZone(
  timeLeftSec: number,
  timeLimitSec: number,
  frozen = false
): 'frozen' | 'safe' | 'warn' | 'danger' {
  if (frozen) return 'frozen';
  const safeLimit = Math.max(0.1, timeLimitSec);
  const ratio = timeLeftSec / safeLimit;
  if (ratio < 0.25 || timeLeftSec <= 3) return 'danger';
  if (ratio < 0.5) return 'warn';
  return 'safe';
}
