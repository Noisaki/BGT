import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  AUDIO_HINT_EXTEND_SEC,
  DEFAULT_HINT_PENALTY,
  DEFAULT_QUIZ_SETTINGS,
  QUIZ_BASE_SCORE,
  QUIZ_DIFFICULTY_META,
  QUIZ_MIN_SCORE,
  buildRandomizedQuizDeck,
  calculateQuizScore,
  cloneQuizQuestion,
  detectOpaqueGridCells,
  getCgBlurPx,
  getCharacterRevealClipPath,
  getCharacterRevealProgress,
  getEffectiveHintText,
  getProgressiveRevealedTileCount,
  getQuestionHintsList,
  getRevealedTileIndices,
  getTickIntervalMs,
  parseAnswerPoolText,
  parseHintsText,
  resolveModeHintAction,
  resolveQuestionChoices,
  sanitizeQuizQuestion,
  sanitizeQuizSettings,
  sanitizeSafeAudioSrc,
  shuffleQuestionChoices,
  sortQuizLeaderboard,
  type QuizQuestion,
} from './quiz';

describe('v3 difficulty config & unified pool rules', () => {
  it('matches exact Easy / Medium / Hard timers, grids, audio snippets, hints, and character modes', () => {
    assert.equal(QUIZ_DIFFICULTY_META.easy.multiplier, 1.0);
    assert.equal(QUIZ_DIFFICULTY_META.easy.defaultTimeSec, 20);
    assert.equal(QUIZ_DIFFICULTY_META.easy.gridSize, 2);
    assert.equal(QUIZ_DIFFICULTY_META.easy.tileCount, 4);
    assert.equal(QUIZ_DIFFICULTY_META.easy.audioSnippetSec, 5.0);
    assert.equal(QUIZ_DIFFICULTY_META.easy.maxHints, 2);
    assert.equal(QUIZ_DIFFICULTY_META.easy.charSilhouetteMode, 'color');

    assert.equal(QUIZ_DIFFICULTY_META.medium.multiplier, 1.5);
    assert.equal(QUIZ_DIFFICULTY_META.medium.defaultTimeSec, 15);
    assert.equal(QUIZ_DIFFICULTY_META.medium.gridSize, 4);
    assert.equal(QUIZ_DIFFICULTY_META.medium.tileCount, 16);
    assert.equal(QUIZ_DIFFICULTY_META.medium.audioSnippetSec, 3.0);
    assert.equal(QUIZ_DIFFICULTY_META.medium.maxHints, 3);
    assert.equal(QUIZ_DIFFICULTY_META.medium.charSilhouetteMode, 'silhouette_fade');

    assert.equal(QUIZ_DIFFICULTY_META.hard.multiplier, 2.0);
    assert.equal(QUIZ_DIFFICULTY_META.hard.defaultTimeSec, 10);
    assert.equal(QUIZ_DIFFICULTY_META.hard.gridSize, 6);
    assert.equal(QUIZ_DIFFICULTY_META.hard.tileCount, 36);
    assert.equal(QUIZ_DIFFICULTY_META.hard.audioSnippetSec, 1.8);
    assert.equal(QUIZ_DIFFICULTY_META.hard.maxHints, 4);
    assert.equal(QUIZ_DIFFICULTY_META.hard.charSilhouetteMode, 'silhouette_strict');
  });
});

describe('v3 dynamic real-time score formula', () => {
  it('returns 0 when answer is incorrect', () => {
    const res = calculateQuizScore({
      isCorrect: false,
      difficulty: 'hard',
      timeLeftSec: 9,
      timeLimitSec: 10,
      hintsUsed: 0,
    });
    assert.equal(res.total, 0);
  });

  it('computes Math.max(20, Math.round(((100 * (timeLeft / timeLimit)) - (hints * penalty)) * mult))', () => {
    assert.equal(QUIZ_BASE_SCORE, 100);
    assert.equal(QUIZ_MIN_SCORE, 20);
    assert.equal(DEFAULT_HINT_PENALTY, 15);

    const medHalfTimeOneHint = calculateQuizScore({
      isCorrect: true,
      difficulty: 'medium',
      timeLeftSec: 7.5,
      timeLimitSec: 15,
      hintsUsed: 1,
      hintPenaltyPoints: 15,
    });
    // ((100 * 0.5) - 15) * 1.5 = 35 * 1.5 = 52.5 -> 53
    assert.equal(medHalfTimeOneHint.total, Math.max(20, Math.round((100 * 0.5 - 15) * 1.5)));

    const hardFullNoHint = calculateQuizScore({
      isCorrect: true,
      difficulty: 'hard',
      timeLeftSec: 10,
      timeLimitSec: 10,
      hintsUsed: 0,
    });
    assert.equal(hardFullNoHint.total, 200);

    // Floor protection at 20 points even at the very last second with multiple hints
    const lastSecondFloor = calculateQuizScore({
      isCorrect: true,
      difficulty: 'easy',
      timeLeftSec: 0.1,
      timeLimitSec: 20,
      hintsUsed: 2,
      hintPenaltyPoints: 15,
    });
    assert.equal(lastSecondFloor.total, 20);
  });

  it('respects custom admin hintPenaltyPoints', () => {
    const res = calculateQuizScore({
      isCorrect: true,
      difficulty: 'easy',
      timeLeftSec: 20,
      timeLimitSec: 20,
      hintsUsed: 1,
      hintPenaltyPoints: 35,
    });
    assert.equal(res.hintPenaltyApplied, 35);
    assert.equal(res.total, 65);
  });
});

describe('Canvas alpha pixel scanner & progressive auto-reveal', () => {
  it('detectOpaqueGridCells skips transparent background cells with <= 5% alpha coverage', () => {
    // 4x4 pixel image split into 2x2 grid (each cell is 2x2 = 4 pixels)
    // Top-left (0): 0% opaque -> skip
    // Top-right (1): 100% opaque -> keep
    // Bottom-left (2): 25% opaque -> keep (> 5%)
    // Bottom-right (3): 0% opaque -> skip
    const rgba = new Uint8ClampedArray(4 * 4 * 4);
    const setAlpha = (x: number, y: number, a: number) => {
      rgba[(y * 4 + x) * 4 + 3] = a;
    };
    // Fill top-right cell (x: 2..3, y: 0..1)
    setAlpha(2, 0, 255);
    setAlpha(3, 0, 255);
    setAlpha(2, 1, 255);
    setAlpha(3, 1, 255);
    // Single opaque pixel in bottom-left cell (x: 0..1, y: 2..3)
    setAlpha(1, 2, 200);

    const opaque = detectOpaqueGridCells(rgba, 4, 4, 2, 0.05);
    assert.deepEqual(opaque, [1, 2]);
  });

  it('falls back to all cells when image is completely transparent', () => {
    const empty = new Uint8ClampedArray(4 * 4 * 4);
    assert.deepEqual(detectOpaqueGridCells(empty, 4, 4, 2), [0, 1, 2, 3]);
  });

  it('shows Easy character tiles immediately while Medium/Hard start pitch-black', () => {
    const easyStart = getProgressiveRevealedTileCount({
      totalTiles: 4,
      difficulty: 'easy',
      elapsedSec: 0,
      timeLimitSec: 20,
      revealed: false,
      isCharacterMode: true,
    });
    const medStart = getProgressiveRevealedTileCount({
      totalTiles: 16,
      difficulty: 'medium',
      elapsedSec: 0,
      timeLimitSec: 15,
      revealed: false,
      isCharacterMode: true,
    });
    const hardStart = getProgressiveRevealedTileCount({
      totalTiles: 36,
      difficulty: 'hard',
      elapsedSec: 0,
      timeLimitSec: 10,
      revealed: false,
      isCharacterMode: true,
    });
    assert.equal(easyStart, 1);
    assert.equal(medStart, 0);
    assert.equal(hardStart, 0);
  });

  it('produces deterministic unique tile indices bounded by totalTiles', () => {
    const a = getRevealedTileIndices(16, 'q1', 5);
    const b = getRevealedTileIndices(16, 'q1', 5);
    assert.deepEqual(a, b);
    assert.equal(a.length, 5);
    assert.equal(new Set(a).size, 5);
    assert.ok(a.every((i) => i >= 0 && i < 16));
  });

  it('reduces CG blur to 0 when revealed and increases blur on hard difficulty', () => {
    assert.ok(getCgBlurPx('hard', 0, 4, false) > getCgBlurPx('easy', 0, 2, false));
    assert.equal(getCgBlurPx('hard', 0, 4, true), 0);
    assert.equal(getCharacterRevealProgress(0, 3, true), 1);
    assert.equal(getCharacterRevealClipPath(0, 3, false), 'circle(0px at 50% 40%)');
  });
});

describe('Manual Hint & mode-specific fallback system', () => {
  it('supports optional hints[] array and parses multi-line admin input', () => {
    assert.deepEqual(parseHintsText('เผ่าจิ้งจอก\n  \nเผ่าจิ้งจอก\nบทบาทพระเอก'), [
      'เผ่าจิ้งจอก',
      'บทบาทพระเอก',
    ]);
    assert.deepEqual(getQuestionHintsList({ hints: ['A', 'B'], hintText: 'a' }), ['A', 'B']);
    assert.ok(getEffectiveHintText({ mode: 'audio', hintText: '' }).includes('หมวด:'));
  });

  it('character mode shows custom text first, then opens +2 tiles, then eliminates 1 wrong choice', () => {
    const q = { mode: 'character' as const, hints: ['สายพันธุ์หมาป่า'] };
    const h1 = resolveModeHintAction({
      question: q,
      textHintsShownCount: 0,
      canRevealMoreTiles: true,
      canEliminateChoice: true,
    });
    assert.equal(h1.type, 'text');
    assert.equal(h1.message, 'สายพันธุ์หมาป่า');

    const h2 = resolveModeHintAction({
      question: q,
      textHintsShownCount: 1,
      canRevealMoreTiles: true,
      canEliminateChoice: true,
    });
    assert.equal(h2.type, 'reveal_tiles');
    assert.equal(h2.revealTiles, 2);

    const h3 = resolveModeHintAction({
      question: q,
      textHintsShownCount: 1,
      canRevealMoreTiles: false,
      canEliminateChoice: true,
    });
    assert.equal(h3.type, 'eliminate_choice');
    assert.equal(h3.eliminateChoice, true);
  });

  it('audio mode extends snippet length by +2s and shows optional text', () => {
    const action = resolveModeHintAction({
      question: { mode: 'audio', hints: ['ทำนองเศร้า'] },
      textHintsShownCount: 0,
      canRevealMoreTiles: false,
      canEliminateChoice: true,
    });
    assert.equal(action.type, 'extend_audio');
    assert.equal(action.extendAudioSec, AUDIO_HINT_EXTEND_SEC);
    assert.ok(action.message.includes('ทำนองเศร้า'));
  });

  it('background & CG fallback immediately open +2 jigsaw tiles when hints[] is empty', () => {
    const bgAction = resolveModeHintAction({
      question: { mode: 'background', hints: [] },
      textHintsShownCount: 0,
      canRevealMoreTiles: true,
      canEliminateChoice: true,
    });
    assert.equal(bgAction.type, 'reveal_tiles');
    assert.equal(bgAction.revealTiles, 2);

    const cgAction = resolveModeHintAction({
      question: { mode: 'cg', hints: [] },
      textHintsShownCount: 0,
      canRevealMoreTiles: true,
      canEliminateChoice: true,
    });
    assert.equal(cgAction.type, 'reveal_tiles');
    assert.equal(cgAction.revealTiles, 2);
  });
});

describe('unified pool randomization, sanitization & leaderboard', () => {
  const sampleQ: QuizQuestion = {
    id: 'rand_1',
    mode: 'character',
    difficulty: 'medium',
    prompt: 'ใครเอ่ย?',
    mediaUrl: 'images/mascot.png',
    timeLimitSec: 15,
    baseScore: 100,
    choices: ['ผิด 1', 'ถูกแน่นอน', 'ผิด 2', 'ผิด 3'],
    correctIndex: 1,
    createdAt: 1,
  };

  it('shuffles choices while keeping correctIndex accurate and draws from shared pool', () => {
    const shuffled = shuffleQuestionChoices(sampleQ, () => 0.4);
    assert.equal(shuffled.choices[shuffled.correctIndex], 'ถูกแน่นอน');
    assert.equal(sampleQ.choices[sampleQ.correctIndex], 'ถูกแน่นอน');

    const pool: QuizQuestion[] = [
      { ...sampleQ, id: 'e1', difficulty: 'easy' },
      { ...sampleQ, id: 'h1', difficulty: 'hard' },
      { ...sampleQ, id: 'm1', difficulty: 'medium' },
      { ...sampleQ, id: 'e2', difficulty: 'easy' },
    ];
    let step = 0;
    const deck = buildRandomizedQuizDeck(pool, 'hard', 4, () => {
      step = (step + 0.37) % 1;
      return step;
    });
    assert.equal(deck.length, 4);
    assert.ok(deck.every((q) => q.choices[q.correctIndex] === 'ถูกแน่นอน'));
  });

  it('validates settings defaults, audio URLs, pool distractors, cloning, and leaderboard sorting', () => {
    assert.equal(DEFAULT_QUIZ_SETTINGS.enabled, false);
    assert.equal(DEFAULT_QUIZ_SETTINGS.hintPenaltyPoints, 15);
    assert.equal(sanitizeQuizSettings(null).hintPenaltyPoints, 15);
    assert.equal(sanitizeSafeAudioSrc('javascript:alert(1)'), '');
    assert.equal(sanitizeSafeAudioSrc('images/bgm1.mp3'), 'images/bgm1.mp3');
    assert.equal(getTickIntervalMs(12), 1000);
    assert.equal(getTickIntervalMs(5), 500);
    assert.equal(getTickIntervalMs(2), 250);

    const pool = parseAnswerPoolText('Echo\nArches\necho\n  Repeat  \nTavern of Spear\n');
    const resolved = resolveQuestionChoices(
      { ...sampleQ, useAnswerPool: true, correctAnswer: 'Echo', choices: ['Echo'], choiceCount: 4 },
      pool,
      () => 0.42
    );
    assert.equal(resolved.choices.length, 4);
    assert.equal(new Set(resolved.choices).size, 4);
    assert.equal(resolved.choices[resolved.correctIndex], 'Echo');

    const sanitized = sanitizeQuizQuestion({
      prompt: 'ทายฉาก',
      hints: ['คำใบ้ 1', 'คำใบ้ 2'],
      choices: ['A', 'B'],
    });
    assert.ok(sanitized);
    assert.deepEqual(sanitized.hints, ['คำใบ้ 1', 'คำใบ้ 2']);

    const cloned = cloneQuizQuestion(sampleQ);
    assert.notEqual(cloned.id, sampleQ.id);
    assert.ok(cloned.prompt.includes('(สำเนา)'));

    const sortedAll = sortQuizLeaderboard([
      { id: '1', uid: 'u1', name: 'Slow', difficulty: 'easy', totalScore: 100, totalTimeSec: 20, correctCount: 2, totalQuestions: 2, ts: 2 },
      { id: '2', uid: 'u2', name: 'Fast', difficulty: 'hard', totalScore: 100, totalTimeSec: 10, correctCount: 2, totalQuestions: 2, ts: 3 },
      { id: '3', uid: 'u3', name: 'Top', difficulty: 'hard', totalScore: 300, totalTimeSec: 15, correctCount: 3, totalQuestions: 3, ts: 1 },
    ]);
    assert.deepEqual(sortedAll.map((e) => e.id), ['3', '2', '1']);
  });
});
