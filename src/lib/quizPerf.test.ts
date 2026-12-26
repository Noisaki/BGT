import test from 'node:test';
import assert from 'node:assert/strict';
import {
  evaluateQuizPerfTier,
  buildQuizPerfProfile,
  getQuizTimerZone,
  type QuizPerfCapabilities,
} from './quizPerf.ts';

const desktopCaps: QuizPerfCapabilities = {
  viewportWidth: 1440,
  coarsePointer: false,
  prefersReducedMotion: false,
  hardwareConcurrency: 8,
  deviceMemory: 16,
};

test('evaluateQuizPerfTier picks high for capable desktop browsers', () => {
  assert.deepEqual(evaluateQuizPerfTier(desktopCaps), {
    tier: 'high',
    reason: 'desktop-high',
  });
});

test('evaluateQuizPerfTier prioritizes prefers-reduced-motion as lite', () => {
  assert.deepEqual(
    evaluateQuizPerfTier({ ...desktopCaps, prefersReducedMotion: true }),
    { tier: 'lite', reason: 'reduced-motion' }
  );
});

test('evaluateQuizPerfTier picks lite for mobile viewport or coarse pointer', () => {
  assert.deepEqual(
    evaluateQuizPerfTier({ ...desktopCaps, viewportWidth: 768 }),
    { tier: 'lite', reason: 'mobile-viewport' }
  );
  assert.deepEqual(
    evaluateQuizPerfTier({ ...desktopCaps, coarsePointer: true }),
    { tier: 'lite', reason: 'mobile-viewport' }
  );
});

test('evaluateQuizPerfTier picks lite for low CPU or low memory devices', () => {
  assert.deepEqual(
    evaluateQuizPerfTier({ ...desktopCaps, hardwareConcurrency: 4 }),
    { tier: 'lite', reason: 'low-spec-device' }
  );
  assert.deepEqual(
    evaluateQuizPerfTier({ ...desktopCaps, deviceMemory: 4 }),
    { tier: 'lite', reason: 'low-spec-device' }
  );
});

test('buildQuizPerfProfile scales particles down ~68% in lite and disables them for reduced motion', () => {
  const high = buildQuizPerfProfile('auto', desktopCaps);
  const lite = buildQuizPerfProfile('auto', { ...desktopCaps, viewportWidth: 390, coarsePointer: true });
  const reduced = buildQuizPerfProfile('high', { ...desktopCaps, prefersReducedMotion: true });

  assert.equal(high.tier, 'high');
  assert.equal(high.particleCount, 48);
  assert.equal(high.enableGlow, true);
  assert.equal(high.enableBackdropBlur, true);
  assert.equal(high.enableHeavyBlurFilter, true);

  assert.equal(lite.tier, 'lite');
  assert.equal(lite.particleCount, 15);
  assert.ok(lite.particleCount / high.particleCount <= 0.35);
  assert.equal(lite.enableGlow, false);
  assert.equal(lite.enableBackdropBlur, false);
  assert.equal(lite.enableHeavyBlurFilter, false);

  assert.equal(reduced.tier, 'high');
  assert.equal(reduced.reason, 'manual-high');
  assert.equal(reduced.particleCount, 0);
  assert.equal(reduced.dominoStaggerMs, 0);
  assert.equal(reduced.confettiDurationMs, 0);
  assert.equal(reduced.enableAmbientMotion, false);
});

test('buildQuizPerfProfile respects manual lite override on desktop', () => {
  const manualLite = buildQuizPerfProfile('lite', desktopCaps);
  assert.equal(manualLite.isLite, true);
  assert.equal(manualLite.reason, 'manual-lite');
  assert.equal(manualLite.particleCount, 15);
});

test('getQuizTimerZone classifies frozen, safe, warn, and danger thresholds', () => {
  assert.equal(getQuizTimerZone(2, 20, true), 'frozen');
  assert.equal(getQuizTimerZone(20, 20, false), 'safe');
  assert.equal(getQuizTimerZone(10, 20, false), 'safe');
  assert.equal(getQuizTimerZone(9.9, 20, false), 'warn');
  assert.equal(getQuizTimerZone(5, 20, false), 'warn');
  assert.equal(getQuizTimerZone(4.9, 20, false), 'danger');
  assert.equal(getQuizTimerZone(3, 30, false), 'danger');
  assert.equal(getQuizTimerZone(0, 20, false), 'danger');
});
