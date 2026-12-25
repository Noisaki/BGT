import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_QUIZ_SETTINGS,
  QUIZ_DIFFICULTY_META,
  buildRandomizedQuizDeck,
  calculateQuizScore,
  cloneQuizQuestion,
  getCgBlurPx,
  getCharacterRevealClipPath,
  getCharacterRevealProgress,
  getEffectiveHintText,
  getProgressiveRevealedTileCount,
  getRevealedTileIndices,
  getTickIntervalMs,
  parseAnswerPoolText,
  resolveQuestionChoices,
  sanitizeQuizQuestion,
  sanitizeQuizSettings,
  sanitizeSafeAudioSrc,
  shuffleQuestionChoices,
  sortQuizLeaderboard,
  type QuizQuestion,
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
    assert.equal(getCharacterRevealProgress(0, 3, false), 0);
    assert.equal(getCharacterRevealClipPath(0, 3, false), 'circle(0px at 50% 40%)');
    assert.ok(getCharacterRevealClipPath(1, 3, false).includes('px at 50%'));
    assert.equal(getCharacterRevealClipPath(0, 3, true), 'none');
  });
});

describe('quizSettings availability lock', () => {
  it('defaults to closed until admin explicitly enables it', () => {
    assert.equal(DEFAULT_QUIZ_SETTINGS.enabled, false);
    assert.equal(sanitizeQuizSettings(null).enabled, false);
    assert.equal(sanitizeQuizSettings({ enabled: 'true' as unknown as boolean }).enabled, false);
    assert.equal(sanitizeQuizSettings({ enabled: true, closedMessage: 'ทดสอบ' }).enabled, true);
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

describe('randomization helpers', () => {
  const sampleQ: QuizQuestion = {
    id: 'rand_1',
    mode: 'character',
    difficulty: 'medium',
    prompt: 'ใครเอ่ย?',
    mediaUrl: 'images/mascot.png',
    timeLimitSec: 30,
    baseScore: 200,
    choices: ['ผิด 1', 'ถูกแน่นอน', 'ผิด 2', 'ผิด 3'],
    correctIndex: 1,
    createdAt: 1,
  };

  it('shuffles choices while keeping correctIndex pointing to the exact right answer', () => {
    const seq = [0.9, 0.1, 0.4, 0.2];
    let k = 0;
    const rng = () => seq[k++ % seq.length];
    const shuffled = shuffleQuestionChoices(sampleQ, rng);
    assert.equal(shuffled.choices[shuffled.correctIndex], 'ถูกแน่นอน');
    assert.equal(shuffled.choices.length, 4);
    assert.deepEqual([...shuffled.choices].sort(), [...sampleQ.choices].sort());
    // Original question must stay unmutated
    assert.equal(sampleQ.choices[sampleQ.correctIndex], 'ถูกแน่นอน');
    assert.equal(sampleQ.correctIndex, 1);
  });

  it('tracks correct answer accurately even when choice strings contain duplicates', () => {
    const dupQ: QuizQuestion = {
      ...sampleQ,
      choices: ['ซ้ำ', 'ซ้ำ', 'ซ้ำ', 'ซ้ำ'],
      correctIndex: 2,
    };
    const shuffled = shuffleQuestionChoices(dupQ, () => 0.3);
    assert.ok(shuffled.correctIndex >= 0 && shuffled.correctIndex < 4);
    assert.equal(shuffled.choices[shuffled.correctIndex], 'ซ้ำ');
  });

  it('builds randomized deck prioritizing matching difficulty and capping at maxCount', () => {
    const pool: QuizQuestion[] = [
      { ...sampleQ, id: 'e1', difficulty: 'easy' },
      { ...sampleQ, id: 'h1', difficulty: 'hard' },
      { ...sampleQ, id: 'm1', difficulty: 'medium' },
      { ...sampleQ, id: 'm2', difficulty: 'medium' },
      { ...sampleQ, id: 'e2', difficulty: 'easy' },
    ];
    let step = 0;
    const deck = buildRandomizedQuizDeck(pool, 'medium', 4, () => {
      step = (step + 0.37) % 1;
      return step;
    });
    assert.equal(deck.length, 4);
    assert.equal(deck[0].difficulty, 'medium');
    assert.equal(deck[1].difficulty, 'medium');
    assert.ok(deck.every((q) => q.choices[q.correctIndex] === 'ถูกแน่นอน'));
  });
});

describe('v2 upgrade: timers, snippets, jigsaw reveal, answer pool, duplicate & hint penalty', () => {
  it('scales timer downward and audio snippet shorter from easy to hard', () => {
    assert.equal(QUIZ_DIFFICULTY_META.easy.defaultTimeSec, 20);
    assert.equal(QUIZ_DIFFICULTY_META.medium.defaultTimeSec, 10);
    assert.equal(QUIZ_DIFFICULTY_META.hard.defaultTimeSec, 5);
    assert.ok(QUIZ_DIFFICULTY_META.easy.audioSnippetSec > QUIZ_DIFFICULTY_META.medium.audioSnippetSec);
    assert.ok(QUIZ_DIFFICULTY_META.medium.audioSnippetSec > QUIZ_DIFFICULTY_META.hard.audioSnippetSec);
  });

  it('accelerates tick-tock interval during the last 5 seconds and last 3 seconds', () => {
    assert.equal(getTickIntervalMs(12), 1000);
    assert.equal(getTickIntervalMs(5), 500);
    assert.equal(getTickIntervalMs(2.4), 250);
  });

  it('progressively opens jigsaw tiles over time while keeping character silhouette pitch-black at start', () => {
    assert.equal(
      getProgressiveRevealedTileCount({
        totalTiles: 16,
        difficulty: 'medium',
        elapsedSec: 0,
        timeLimitSec: 10,
        hintsUsed: 0,
        maxHints: 2,
        revealed: false,
        isCharacterMode: true,
      }),
      0
    );
    const midEasy = getProgressiveRevealedTileCount({
      totalTiles: 36,
      difficulty: 'easy',
      elapsedSec: 10,
      timeLimitSec: 20,
      hintsUsed: 0,
      maxHints: 2,
      revealed: false,
    });
    const midHard = getProgressiveRevealedTileCount({
      totalTiles: 36,
      difficulty: 'hard',
      elapsedSec: 2.5,
      timeLimitSec: 5,
      hintsUsed: 0,
      maxHints: 1,
      revealed: false,
    });
    assert.ok(midEasy > midHard);
  });

  it('parses deduplicated Master Answer Pool and mixes unique auto-distractors', () => {
    const pool = parseAnswerPoolText('Echo\nArches\necho\n  Repeat  \nTavern of Spear\n');
    assert.deepEqual(pool, ['Echo', 'Arches', 'Repeat', 'Tavern of Spear']);
    const q: QuizQuestion = {
      id: 'pool_1',
      mode: 'background',
      difficulty: 'medium',
      prompt: 'เกมอะไร?',
      mediaUrl: 'images/quiz/bg/bg_01.webp',
      timeLimitSec: 10,
      baseScore: 200,
      useAnswerPool: true,
      correctAnswer: 'Echo',
      choiceCount: 4,
      choices: ['Echo'],
      correctIndex: 0,
      createdAt: 1,
    };
    const resolved = resolveQuestionChoices(q, pool, () => 0.42);
    assert.equal(resolved.choices.length, 4);
    assert.equal(new Set(resolved.choices).size, 4);
    assert.equal(resolved.choices[resolved.correctIndex], 'Echo');
  });

  it('deducts configured flat hint penalty, falls back to category hint, and clones cleanly', () => {
    const noHint = calculateQuizScore({
      isCorrect: true,
      baseScore: 200,
      difficulty: 'medium',
      timeLeftSec: 8,
      timeLimitSec: 10,
      hintsUsed: 0,
      maxHints: 2,
      hintPenaltyPoints: 35,
    });
    const oneHint = calculateQuizScore({
      isCorrect: true,
      baseScore: 200,
      difficulty: 'medium',
      timeLeftSec: 8,
      timeLimitSec: 10,
      hintsUsed: 1,
      maxHints: 2,
      hintPenaltyPoints: 35,
    });
    assert.equal(oneHint.hintPenaltyApplied, 35);
    assert.equal(noHint.total - oneHint.total, 35);
    assert.ok(getEffectiveHintText({ mode: 'audio', hintText: '' }).includes('หมวด:'));

    const cloned = cloneQuizQuestion({
      id: 'orig_1',
      mode: 'cg',
      difficulty: 'hard',
      prompt: 'ฉากนี้คือเกมอะไร',
      mediaUrl: 'images/quiz/cg/cg_01.webp',
      timeLimitSec: 5,
      baseScore: 300,
      choices: ['A', 'B'],
      correctIndex: 0,
      createdAt: 1,
    });
    assert.notEqual(cloned.id, 'orig_1');
    assert.ok(cloned.prompt.includes('(สำเนา)'));
  });
});
