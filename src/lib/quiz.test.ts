import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  QUIZ_DIFFICULTY_META,
  calculateQuizScore,
  getCgBlurPx,
  getCharacterRevealProgress,
  getRevealedTileIndices,
  sanitizeQuizQuestion,
  sanitizeSafeAudioSrc,
  sortQuizLeaderboard,
} from './quiz';

describe('quiz difficulty & grid scaling', () => {
  it('increases grid tile count and multiplier from easy to hard', () => {
    assert.equal(QUIZ_DIFFICULTY_META.easy.tileCount, 4);
    assert.equal(QUIZ_DIFFICULTY_META.medium.tileCount, 16);
    assert.equal(QUIZ_DIFFICULTY_META.hard.tileCount, 36);
    assert.ok(QUIZ_DIFFICULTY_META.easy.multiplier < QUIZ_DIFFICULTY_META.medium.multiplier);
    assert.ok(QUIZ_DIFFICULTY_META.medium.multiplier < QUIZ_DIFFICULTY_META.hard.multiplier);
  });
});

describe('calculateQuizScore', () => {
  it('returns 0 when answer is incorrect', () => {
    const res = calculateQuizScore({
      isCorrect: false,
      baseScore: 200,
      difficulty: 'hard',
      timeLeftSec: 25,
      timeLimitSec: 30,
      hintsUsed: 0,
      maxHints: 4,
    });
    assert.equal(res.total, 0);
  });

  it('rewards faster answers and fewer hints with higher score', () => {
    const fast = calculateQuizScore({
      isCorrect: true,
      baseScore: 200,
      difficulty: 'medium',
      timeLeftSec: 28,
      timeLimitSec: 30,
      hintsUsed: 0,
      maxHints: 3,
    });
    const slow = calculateQuizScore({
      isCorrect: true,
      baseScore: 200,
      difficulty: 'medium',
      timeLeftSec: 5,
      timeLimitSec: 30,
      hintsUsed: 2,
      maxHints: 3,
    });
    assert.ok(fast.total > slow.total);
    assert.ok(fast.speedBonus > slow.speedBonus);
    assert.ok(fast.hintFactor > slow.hintFactor);
  });
});

describe('reveal helpers', () => {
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
    assert.ok(getCgBlurPx('hard', 2, 4, false) < getCgBlurPx('hard', 0, 4, false));
    assert.equal(getCgBlurPx('hard', 0, 4, true), 0);
    assert.equal(getCharacterRevealProgress(0, 3, true), 1);
  });
});

describe('sanitization & leaderboard sorting', () => {
  it('blocks unsafe audio URLs and accepts safe mp3/data audio URLs', () => {
    assert.equal(sanitizeSafeAudioSrc('javascript:alert(1)'), '');
    assert.equal(sanitizeSafeAudioSrc('images/../secret.mp3'), '');
    assert.equal(sanitizeSafeAudioSrc('images/bgm1.mp3'), 'images/bgm1.mp3');
    assert.equal(sanitizeSafeAudioSrc('https://example.com/song.mp3'), 'https://example.com/song.mp3');
  });

  it('sanitizes admin quiz question bounds and rejects invalid questions', () => {
    assert.equal(sanitizeQuizQuestion({ prompt: '', choices: ['A', 'B'] }), null);
    assert.equal(sanitizeQuizQuestion({ prompt: 'Q?', choices: ['OnlyOne'] }), null);
    const q = sanitizeQuizQuestion({
      mode: 'cg',
      difficulty: 'hard',
      revealStyle: 'grid',
      prompt: 'ทายฉาก',
      mediaUrl: 'https://example.com/cg.jpg',
      timeLimitSec: 999,
      baseScore: 500,
      choices: ['A', 'B', 'C', 'D'],
      correctIndex: 99,
    });
    assert.ok(q);
    assert.equal(q.timeLimitSec, 180);
    assert.equal(q.correctIndex, 0);
    assert.equal(q.revealStyle, 'grid');
  });

  it('sorts leaderboard by score DESC then totalTimeSec ASC and filters by difficulty', () => {
    const sortedAll = sortQuizLeaderboard([
      { id: '1', uid: 'u1', name: 'Slow', difficulty: 'easy', totalScore: 500, totalTimeSec: 20, correctCount: 2, totalQuestions: 2, ts: 2 },
      { id: '2', uid: 'u2', name: 'Fast', difficulty: 'hard', totalScore: 500, totalTimeSec: 10, correctCount: 2, totalQuestions: 2, ts: 3 },
      { id: '3', uid: 'u3', name: 'Top', difficulty: 'hard', totalScore: 900, totalTimeSec: 15, correctCount: 3, totalQuestions: 3, ts: 1 },
    ]);
    assert.deepEqual(sortedAll.map((e) => e.id), ['3', '2', '1']);
    const hardOnly = sortQuizLeaderboard(sortedAll, 'hard');
    assert.deepEqual(hardOnly.map((e) => e.id), ['3', '2']);
  });
});
