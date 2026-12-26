import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ACTIVE_QUIZ_MODES,
  AUDIO_HINT_EXTEND_SEC,
  CHALLENGE_MULTIPLIER_ALL_MIX,
  DEFAULT_CHARACTER_POOL,
  DEFAULT_GAME_POOL,
  DEFAULT_HINT_PENALTY,
  DEFAULT_QUIZ_SETTINGS,
  EMPTY_POWERUP_INVENTORY,
  ENDLESS_FLOOR_TIME_SEC,
  POWERUP_MAX_STOCK,
  QUIZ_BASE_SCORE,
  QUIZ_DAILY_CRYSTAL_CAP,
  QUIZ_DIFFICULTY_META,
  QUIZ_MAX_LIVES,
  QUIZ_MIN_SCORE,
  QUIZ_PROMPT_PRESETS,
  analyzeOpaqueGridCells,
  buildDailyQuizDeck,
  buildQuizShareEmojiGrid,
  buildQuizShareText,
  buildRandomizedQuizDeck,
  buildRoundQuizDeck,
  calculateQuizCrystalReward,
  calculateQuizScore,
  calculateRoundBonusScore,
  cloneQuizQuestion,
  dedupeQuizLeaderboardBestPerUser,
  detectOpaqueGridCells,
  diagnoseQuizQuestion,
  formatCharLabel,
  getAllowedCharacterTiersForDifficulty,
  getCentralBaseScoreForMode,
  getCgBlurPx,
  getChallengeModeMultiplier,
  getCharacterRevealClipPath,
  getCharacterRevealProgress,
  getCutEliminationCount,
  getEffectiveHintText,
  getEndlessPressureTier,
  getEscalatedTimeLimitSec,
  getProgressiveRevealedTileCount,
  getQuestionHintsList,
  getQuizFanDecorationId,
  getQuizFanTitle,
  getQuizTop3RankMap,
  getRandomAudioStartSec,
  getRevealAllPenaltyPoints,
  getRevealedTileIndices,
  getStreakMultiplier,
  getTickIntervalMs,
  normalizeQuizMode,
  orderCharacterRevealPool,
  parseAnswerPoolText,
  parseHintsText,
  parseQuizBackupJson,
  resolveModeHintAction,
  resolveQuestionChoices,
  rollPowerUpDropsForStreak,
  sanitizeQuizQuestion,
  sanitizeQuizReport,
  sanitizeQuizSettings,
  sanitizeSafeAudioSrc,
  serializeQuizBackup,
  shouldEnforceGameCooldown,
  shuffleQuestionChoices,
  sortQuizLeaderboard,
  stripUndefinedDeep,
  type QuizQuestion,
} from './quiz';

describe('v4 difficulty config & unified pool rules', () => {
  it('matches exact Easy / Medium / Hard timers, grids, choice counts, audio snippets, hints, and character modes', () => {
    assert.equal(QUIZ_DIFFICULTY_META.easy.multiplier, 1.0);
    assert.equal(QUIZ_DIFFICULTY_META.easy.choiceCount, 3);
    assert.equal(QUIZ_DIFFICULTY_META.easy.choiceRangeLabel, 'A–C');
    assert.equal(QUIZ_DIFFICULTY_META.easy.defaultTimeSec, 18);
    assert.equal(QUIZ_DIFFICULTY_META.easy.gridSize, 2);
    assert.equal(QUIZ_DIFFICULTY_META.easy.tileCount, 4);
    assert.equal(QUIZ_DIFFICULTY_META.easy.audioSnippetSec, 5.0);
    assert.equal(QUIZ_DIFFICULTY_META.easy.recommendedQuestions, 5);
    assert.equal(QUIZ_DIFFICULTY_META.easy.maxHints, 3);
    assert.equal(QUIZ_DIFFICULTY_META.easy.charSilhouetteMode, 'silhouette_full');

    assert.equal(QUIZ_DIFFICULTY_META.medium.multiplier, 1.5);
    assert.equal(QUIZ_DIFFICULTY_META.medium.choiceCount, 4);
    assert.equal(QUIZ_DIFFICULTY_META.medium.choiceRangeLabel, 'A–D');
    assert.equal(QUIZ_DIFFICULTY_META.medium.defaultTimeSec, 14);
    assert.equal(QUIZ_DIFFICULTY_META.medium.gridSize, 4);
    assert.equal(QUIZ_DIFFICULTY_META.medium.tileCount, 16);
    assert.equal(QUIZ_DIFFICULTY_META.medium.audioSnippetSec, 3.5);
    assert.equal(QUIZ_DIFFICULTY_META.medium.recommendedQuestions, 8);
    assert.equal(QUIZ_DIFFICULTY_META.medium.maxHints, 2);
    assert.equal(QUIZ_DIFFICULTY_META.medium.charSilhouetteMode, 'silhouette_partial');

    assert.equal(QUIZ_DIFFICULTY_META.hard.multiplier, 2.0);
    assert.equal(QUIZ_DIFFICULTY_META.hard.choiceCount, 5);
    assert.equal(QUIZ_DIFFICULTY_META.hard.choiceRangeLabel, 'A–E');
    assert.equal(QUIZ_DIFFICULTY_META.hard.defaultTimeSec, 12);
    assert.equal(QUIZ_DIFFICULTY_META.hard.gridSize, 6);
    assert.equal(QUIZ_DIFFICULTY_META.hard.tileCount, 36);
    assert.equal(QUIZ_DIFFICULTY_META.hard.audioSnippetSec, 2.5);
    assert.equal(QUIZ_DIFFICULTY_META.hard.recommendedQuestions, 10);
    assert.equal(QUIZ_DIFFICULTY_META.hard.maxHints, 1);
    assert.equal(QUIZ_DIFFICULTY_META.hard.charSilhouetteMode, 'hidden_box');
  });

  it('allows every character tier across all difficulty levels and exposes prompt presets & central base scores', () => {
    assert.deepEqual(getAllowedCharacterTiersForDifficulty('easy'), ['main', 'supporting', 'minor']);
    assert.deepEqual(getAllowedCharacterTiersForDifficulty('medium'), ['main', 'supporting', 'minor']);
    assert.deepEqual(getAllowedCharacterTiersForDifficulty('hard'), ['main', 'supporting', 'minor']);

    assert.equal(getCentralBaseScoreForMode('character'), 100);
    assert.equal(getCentralBaseScoreForMode('audio'), 100);
    assert.equal(getCentralBaseScoreForMode('background'), 100);
    assert.equal(getCentralBaseScoreForMode('cg'), 100);

    assert.ok(QUIZ_PROMPT_PRESETS.character.includes('ตัวละครอะไร?'));
    assert.ok(QUIZ_PROMPT_PRESETS.audio.includes('เสียงเพลงนี้มาจากเกมอะไร?'));
    assert.ok(QUIZ_PROMPT_PRESETS.background.includes('ฉาก / พื้นหลังนี้มาจากเกมอะไร?'));
  });
});

describe('v4 dynamic real-time score formula (rawScore floor, All-Mix ×1.3, Streak)', () => {
  it('returns 0 when answer is incorrect', () => {
    const res = calculateQuizScore({
      isCorrect: false,
      difficulty: 'hard',
      timeLeftSec: 9,
      timeLimitSec: 10,
      hintsUsed: 0,
      challengeMode: 'all_mix',
      streakCount: 5,
    });
    assert.equal(res.total, 0);
  });

  it('computes floor(10) on rawScore BEFORE applying diff × challenge × streak multipliers', () => {
    assert.equal(QUIZ_BASE_SCORE, 100);
    assert.equal(QUIZ_MIN_SCORE, 10);
    assert.equal(QUIZ_MAX_LIVES, 3);
    assert.equal(DEFAULT_HINT_PENALTY, 15);
    assert.equal(CHALLENGE_MULTIPLIER_ALL_MIX, 1.3);

    const medHalfTimeOneHint = calculateQuizScore({
      isCorrect: true,
      difficulty: 'medium',
      timeLeftSec: 7.5,
      timeLimitSec: 15,
      hintsUsed: 1,
      hintPenaltyPoints: 15,
      challengeMode: 'selected_games',
    });
    // raw = Math.max(10, 50 - 15) = 35 -> 35 * 1.5 = 52.5 -> 53
    assert.equal(medHalfTimeOneHint.rawScore, 35);
    assert.equal(medHalfTimeOneHint.total, 53);

    // Floor at 10 happens BEFORE multipliers (hard ×2.0, all_mix ×1.3, streak 4 ×1.2)
    const flooredBeforeMult = calculateQuizScore({
      isCorrect: true,
      difficulty: 'hard',
      timeLeftSec: 0.2,
      timeLimitSec: 12,
      hintsUsed: 2,
      hintPenaltyPoints: 15,
      challengeMode: 'all_mix',
      streakCount: 4,
    });
    assert.equal(flooredBeforeMult.rawScore, 10);
    assert.equal(flooredBeforeMult.challengeMultiplier, 1.3);
    assert.equal(flooredBeforeMult.streakMultiplier, 1.2);
    // 10 * 2.0 * 1.3 * 1.2 = 31.2 -> 31
    assert.equal(flooredBeforeMult.total, Math.round(10 * 2.0 * 1.3 * 1.2));

    // Easy floor with selected_games stays at 10
    const lastSecondEasy = calculateQuizScore({
      isCorrect: true,
      difficulty: 'easy',
      timeLeftSec: 0.1,
      timeLimitSec: 18,
      hintsUsed: 2,
      hintPenaltyPoints: 15,
      challengeMode: 'selected_games',
    });
    assert.equal(lastSecondEasy.total, 10);
  });

  it('applies exact streak curve only in all_mix mode and supports custom baseScore', () => {
    assert.equal(getChallengeModeMultiplier('all_mix'), 1.3);
    assert.equal(getChallengeModeMultiplier('selected_games'), 1.0);
    assert.equal(getChallengeModeMultiplier('daily'), 1.0);

    assert.equal(getStreakMultiplier(0, 'all_mix'), 1.0);
    assert.equal(getStreakMultiplier(2, 'all_mix'), 1.0);
    assert.equal(getStreakMultiplier(3, 'all_mix'), 1.1);
    assert.equal(getStreakMultiplier(4, 'all_mix'), 1.2);
    assert.equal(getStreakMultiplier(5, 'all_mix'), 1.3);
    assert.equal(getStreakMultiplier(6, 'all_mix'), 1.4);
    assert.equal(getStreakMultiplier(7, 'all_mix'), 1.5);
    assert.equal(getStreakMultiplier(12, 'all_mix'), 1.5);

    // Disabled in selected_games / daily
    assert.equal(getStreakMultiplier(8, 'selected_games'), 1.0);
    assert.equal(getStreakMultiplier(8, 'daily'), 1.0);

    const customBase = calculateQuizScore({
      isCorrect: true,
      baseScore: 200,
      difficulty: 'easy',
      timeLeftSec: 20,
      timeLimitSec: 20,
      hintsUsed: 1,
      hintPenaltyPoints: 35,
      challengeMode: 'selected_games',
    });
    assert.equal(customBase.hintPenaltyApplied, 35);
    assert.equal(customBase.total, 165);
  });
});

describe('v4 11-game database & separate answer pools with cross-game fallback', () => {
  it('ships exact 11 BGT games and expected character tier distributions', () => {
    assert.equal(DEFAULT_GAME_POOL.length, 11);
    const ids = DEFAULT_GAME_POOL.map((g) => g.id);
    assert.equal(new Set(ids).size, 11);
    for (const req of [
      'flaming_flagon',
      'after_class',
      'the_smoke_room',
      'tavern_of_spear',
      'arches',
      'echo',
      'two_hours',
      'promises_to_keep',
      'temptations_ballad',
      'repeat',
      'do_not_kill_me_jacob',
    ]) {
      assert.ok(ids.includes(req), `missing game ${req}`);
    }

    // Games with no minor tier characters
    for (const gameId of ['two_hours', 'promises_to_keep', 'do_not_kill_me_jacob']) {
      const minors = DEFAULT_CHARACTER_POOL.filter((c) => c.gameId === gameId && c.tier === 'minor');
      assert.equal(minors.length, 0, `${gameId} should have no minor tier characters`);
    }

    // Every character maps to a valid gameId in DEFAULT_GAME_POOL
    const gameSet = new Set(ids);
    assert.ok(DEFAULT_CHARACTER_POOL.every((c) => gameSet.has(c.gameId)));
    assert.equal(
      DEFAULT_CHARACTER_POOL.filter((c) => c.gameId === 'two_hours').length,
      2
    );
  });

  it('sizes choices to 3/4/5 by difficulty with cross-game character distractors when needed', () => {
    const jordan = DEFAULT_CHARACTER_POOL.find((c) => c.gameId === 'two_hours' && c.en === 'Jordan')!;
    const correctLabel = formatCharLabel(jordan);
    const q: QuizQuestion = {
      id: 'char_two_hours',
      mode: 'character',
      gameId: 'two_hours',
      answerType: 'character',
      characterTier: 'main',
      difficulty: 'easy',
      prompt: 'ตัวละครอะไร?',
      mediaUrl: 'images/mascot.png',
      timeLimitSec: 20,
      baseScore: 100,
      useAnswerPool: true,
      correctAnswer: correctLabel,
      choiceCount: 4,
      choices: [correctLabel],
      correctIndex: 0,
      createdAt: 1,
    };

    const easyResolved = resolveQuestionChoices(q, [], () => 0.31, {
      gamePool: DEFAULT_GAME_POOL,
      characterPool: DEFAULT_CHARACTER_POOL,
      difficulty: 'easy',
    });
    assert.equal(easyResolved.choices.length, 3);
    assert.equal(new Set(easyResolved.choices).size, 3);
    assert.equal(easyResolved.choices[easyResolved.correctIndex], correctLabel);

    const medResolved = resolveQuestionChoices(q, [], () => 0.31, {
      gamePool: DEFAULT_GAME_POOL,
      characterPool: DEFAULT_CHARACTER_POOL,
      difficulty: 'medium',
    });
    assert.equal(medResolved.choices.length, 4);
    assert.equal(new Set(medResolved.choices).size, 4);
    assert.equal(medResolved.choices[medResolved.correctIndex], correctLabel);

    const hardResolved = resolveQuestionChoices(q, [], () => 0.31, {
      gamePool: DEFAULT_GAME_POOL,
      characterPool: DEFAULT_CHARACTER_POOL,
      difficulty: 'hard',
    });
    assert.equal(hardResolved.choices.length, 5);
    assert.equal(new Set(hardResolved.choices).size, 5);
    assert.equal(hardResolved.choices[hardResolved.correctIndex], correctLabel);
  });

  it('draws distractors from gamePool when answerType is game', () => {
    const q: QuizQuestion = {
      id: 'game_echo',
      mode: 'cg',
      gameId: 'echo',
      answerType: 'game',
      difficulty: 'medium',
      prompt: 'ฉากนี้มาจากเกมใด?',
      mediaUrl: 'images/echo.jpg',
      timeLimitSec: 15,
      baseScore: 100,
      useAnswerPool: true,
      correctAnswer: 'Echo',
      choiceCount: 4,
      choices: ['Echo'],
      correctIndex: 0,
      createdAt: 1,
    };

    const resolved = resolveQuestionChoices(q, [], () => 0.17, {
      gamePool: DEFAULT_GAME_POOL,
      characterPool: DEFAULT_CHARACTER_POOL,
      difficulty: 'medium',
    });

    const validNames = new Set(DEFAULT_GAME_POOL.map((g) => g.en));
    assert.equal(resolved.choices.length, 4);
    assert.equal(new Set(resolved.choices).size, 4);
    assert.equal(resolved.choices[resolved.correctIndex], 'Echo');
    assert.ok(resolved.choices.every((c) => validNames.has(c)));
  });
});

describe('v4 random audio start timestamp, Daily Quiz, Share Card & Reports', () => {
  it('keeps easy audio at explicit start and randomizes medium/hard strictly within 10%-80%', () => {
    assert.equal(getRandomAudioStartSec(120, 'easy', 12, () => 0.9), 12);
    assert.equal(getRandomAudioStartSec(10, 'easy', 15, () => 0.9), 0);

    const lowMed = getRandomAudioStartSec(100, 'medium', 0, () => 0);
    const highMed = getRandomAudioStartSec(100, 'medium', 0, () => 0.999);
    assert.ok(lowMed >= 10 && lowMed <= 80, `unexpected medium low start ${lowMed}`);
    assert.ok(highMed >= 10 && highMed <= 80, `unexpected medium high start ${highMed}`);

    const highHard = getRandomAudioStartSec(10, 'hard', 0, () => 0.999);
    assert.ok(highHard >= 1 && highHard <= 10 - QUIZ_DIFFICULTY_META.hard.audioSnippetSec);
  });

  it('builds deterministic Daily Quiz decks by dateKey', () => {
    const samplePool: QuizQuestion[] = DEFAULT_GAME_POOL.slice(0, 7).map((g, idx) => ({
      id: `q_daily_${idx}`,
      mode: idx % 2 === 0 ? 'background' : 'cg',
      gameId: g.id,
      answerType: 'game',
      difficulty: 'medium',
      prompt: `โจทย์เกม ${g.en}`,
      mediaUrl: 'images/tavern.jpg',
      timeLimitSec: 15,
      baseScore: 100,
      useAnswerPool: true,
      correctAnswer: g.en,
      choiceCount: 4,
      choices: [g.en],
      correctIndex: 0,
      createdAt: idx + 1,
    }));

    const dayA1 = buildDailyQuizDeck(samplePool, '2026-12-25', 5);
    const dayA2 = buildDailyQuizDeck(samplePool, '2026-12-25', 5);
    const dayB = buildDailyQuizDeck(samplePool, '2026-12-26', 5);

    assert.equal(dayA1.length, 5);
    assert.deepEqual(dayA1.map((q) => q.id), dayA2.map((q) => q.id));
    assert.deepEqual(dayA1.map((q) => q.choices), dayA2.map((q) => q.choices));
    assert.notDeepEqual(dayA1.map((q) => q.id), dayB.map((q) => q.id));
  });

  it('formats share emoji grid & summary text accurately', () => {
    const records = [
      { isCorrect: true },
      { isCorrect: false, skipped: true },
      { isCorrect: false },
      { isCorrect: true },
    ];
    assert.equal(buildQuizShareEmojiGrid(records), '🟩⏭️🟥🟩');

    const text = buildQuizShareText({
      records,
      totalScore: 420,
      difficulty: 'hard',
      challengeMode: 'all_mix',
      maxStreak: 4,
    });
    assert.ok(text.includes('All-Mix Challenge (×1.3)'));
    assert.ok(text.includes('420'));
    assert.ok(text.includes('🟩⏭️🟥🟩'));
    assert.ok(text.includes('ข้าม 1'));
    assert.ok(text.includes('Streak สูงสุด: 4'));
  });

  it('sanitizes quiz reports and preserves v4 question metadata fields', () => {
    assert.equal(sanitizeQuizReport({ questionId: '', prompt: 'x' }), null);
    const rep = sanitizeQuizReport({
      questionId: 'q1',
      prompt: 'ทายชื่อเกม',
      reason: 'broken_image',
      detail: 'ภาพโหลดไม่ขึ้น',
      reporterName: 'TestUser',
    });
    assert.ok(rep);
    assert.equal(rep.reason, 'broken_image');
    assert.equal(rep.reporterName, 'TestUser');

    const q = sanitizeQuizQuestion({
      prompt: 'ทายตัวละคร',
      mode: 'character',
      gameId: 'echo',
      answerType: 'character',
      characterTier: 'supporting',
      modDownloadUrl: 'https://ben-the-game-translator.itch.io/echo',
      choices: ['A', 'B'],
    });
    assert.ok(q);
    assert.equal(q.gameId, 'echo');
    assert.equal(q.answerType, 'character');
    assert.equal(q.characterTier, 'supporting');
    assert.equal(q.modDownloadUrl, 'https://ben-the-game-translator.itch.io/echo');

    const badUrl = sanitizeQuizQuestion({
      prompt: 'unsafe link',
      modDownloadUrl: 'javascript:alert(1)',
      choices: ['A', 'B'],
    });
    assert.ok(badUrl);
    assert.equal(badUrl.modDownloadUrl, undefined);
  });
});

describe('Canvas alpha pixel scanner & progressive auto-reveal', () => {
  it('detectOpaqueGridCells skips transparent background cells with <= 5% alpha coverage', () => {
    const rgba = new Uint8ClampedArray(4 * 4 * 4);
    const setAlpha = (x: number, y: number, a: number) => {
      rgba[(y * 4 + x) * 4 + 3] = a;
    };
    setAlpha(2, 0, 255);
    setAlpha(3, 0, 255);
    setAlpha(2, 1, 255);
    setAlpha(3, 1, 255);
    setAlpha(1, 2, 200);

    const opaque = detectOpaqueGridCells(rgba, 4, 4, 2, 0.05);
    assert.deepEqual(opaque, [1, 2]);
  });

  it('falls back to all cells when image is completely transparent', () => {
    const empty = new Uint8ClampedArray(4 * 4 * 4);
    assert.deepEqual(detectOpaqueGridCells(empty, 4, 4, 2), [0, 1, 2, 3]);
  });

  it('starts all visual modes and difficulties immediately with 1 revealed tile (1/N)', () => {
    for (const isCharacterMode of [true, false]) {
      assert.equal(
        getProgressiveRevealedTileCount({
          totalTiles: 4,
          difficulty: 'easy',
          elapsedSec: 0,
          timeLimitSec: 20,
          revealed: false,
          isCharacterMode,
        }),
        1
      );
      assert.equal(
        getProgressiveRevealedTileCount({
          totalTiles: 16,
          difficulty: 'medium',
          elapsedSec: 0,
          timeLimitSec: 15,
          revealed: false,
          isCharacterMode,
        }),
        1
      );
      assert.equal(
        getProgressiveRevealedTileCount({
          totalTiles: 36,
          difficulty: 'hard',
          elapsedSec: 0,
          timeLimitSec: 10,
          revealed: false,
          isCharacterMode,
        }),
        1
      );
    }

    // Progressive reveal still grows after start
    assert.ok(
      getProgressiveRevealedTileCount({
        totalTiles: 16,
        difficulty: 'hard',
        elapsedSec: 5,
        timeLimitSec: 10,
        revealed: false,
        isCharacterMode: true,
      }) > 1
    );
  });

  it('picks initial VN character tile from dense cells (>= 40% opaque or Top 5 densest)', () => {
    const rgba = new Uint8ClampedArray(4 * 4 * 4);
    const setAlpha = (x: number, y: number, a: number) => {
      rgba[(y * 4 + x) * 4 + 3] = a;
    };
    setAlpha(2, 0, 255);
    setAlpha(3, 0, 255);
    setAlpha(2, 1, 255);
    setAlpha(3, 1, 255);
    setAlpha(1, 2, 200);

    const analyzed = analyzeOpaqueGridCells(rgba, 4, 4, 2, 0.05);
    assert.deepEqual(analyzed, [
      { index: 1, opaqueRatio: 1 },
      { index: 2, opaqueRatio: 0.25 },
    ]);

    const denseOrder = orderCharacterRevealPool(analyzed, 'seed_a');
    assert.equal(denseOrder[0], 1);
    assert.deepEqual(denseOrder, [1, 2]);

    // When no cell reaches 40%, falls back to Top 5 densest cells
    const sparse = [
      { index: 0, opaqueRatio: 0.06 },
      { index: 1, opaqueRatio: 0.32 },
      { index: 2, opaqueRatio: 0.28 },
      { index: 3, opaqueRatio: 0.25 },
      { index: 4, opaqueRatio: 0.21 },
      { index: 5, opaqueRatio: 0.19 },
      { index: 6, opaqueRatio: 0.08 },
    ];
    const sparseOrder = orderCharacterRevealPool(sparse, 'seed_b');
    assert.ok([1, 2, 3, 4, 5].includes(sparseOrder[0]));
    assert.equal(sparseOrder.length, sparse.length);
    assert.equal(new Set(sparseOrder).size, sparse.length);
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

describe('unified pool randomization, filtering, sanitization & leaderboard', () => {
  const sampleQ: QuizQuestion = {
    id: 'rand_1',
    mode: 'character',
    gameId: 'echo',
    answerType: 'character',
    characterTier: 'main',
    difficulty: 'medium',
    prompt: 'ใครเอ่ย?',
    mediaUrl: 'images/mascot.png',
    timeLimitSec: 15,
    baseScore: 100,
    choices: ['ผิด 1', 'ถูกแน่นอน', 'ผิด 2', 'ผิด 3'],
    correctIndex: 1,
    createdAt: 1,
  };

  it('shuffles choices, filters by allowedGameIds without tier locking, and adapts choice count by difficulty', () => {
    const shuffled = shuffleQuestionChoices(sampleQ, () => 0.4);
    assert.equal(shuffled.choices[shuffled.correctIndex], 'ถูกแน่นอน');
    assert.equal(sampleQ.choices[sampleQ.correctIndex], 'ถูกแน่นอน');

    const pool: QuizQuestion[] = [
      { ...sampleQ, id: 'echo_minor', gameId: 'echo', characterTier: 'minor' },
      { ...sampleQ, id: 'echo_main', gameId: 'echo', characterTier: 'main' },
      { ...sampleQ, id: 'arches_main', gameId: 'arches', characterTier: 'main' },
    ];
    const easyDeck = buildRandomizedQuizDeck(pool, 'easy', 2, () => 0.2, [], {
      allowedGameIds: ['echo'],
    });
    assert.equal(easyDeck.length, 2);
    assert.deepEqual(new Set(easyDeck.map((q) => q.id)), new Set(['echo_minor', 'echo_main']));
    assert.ok(easyDeck.every((q) => q.choices.length === 3));
    assert.ok(easyDeck.every((q) => q.choices[q.correctIndex] === 'ถูกแน่นอน'));

    const hardDeck = buildRandomizedQuizDeck([sampleQ], 'hard', 1, () => 0.2, [], {
      characterPool: DEFAULT_CHARACTER_POOL,
      gamePool: DEFAULT_GAME_POOL,
    });
    assert.equal(hardDeck.length, 1);
    assert.equal(hardDeck[0].choices.length, 5);
    assert.equal(hardDeck[0].choices[hardDeck[0].correctIndex], 'ถูกแน่นอน');
  });

  it('validates settings defaults, audio URLs, pool distractors, cloning, and leaderboard sorting', () => {
    assert.equal(DEFAULT_QUIZ_SETTINGS.enabled, false);
    assert.equal(DEFAULT_QUIZ_SETTINGS.hintPenaltyPoints, 15);
    const fallbackSettings = sanitizeQuizSettings(null);
    assert.equal(fallbackSettings.hintPenaltyPoints, 15);
    assert.equal(fallbackSettings.gamePool.length, 11);
    assert.ok(fallbackSettings.characterPool.length > 100);
    assert.equal(sanitizeSafeAudioSrc('javascript:alert(1)'), '');
    assert.equal(sanitizeSafeAudioSrc('images/bgm1.mp3'), 'images/bgm1.mp3');
    assert.equal(getTickIntervalMs(12), 1000);
    assert.equal(getTickIntervalMs(5), 500);
    assert.equal(getTickIntervalMs(2), 250);

    const pool = parseAnswerPoolText('Echo\nArches\necho\n  Repeat  \nTavern of Spear\n');
    const resolved = resolveQuestionChoices(
      { ...sampleQ, answerType: undefined, useAnswerPool: true, correctAnswer: 'Echo', choices: ['Echo'], choiceCount: 4 },
      pool,
      () => 0.42
    );
    assert.equal(resolved.choices.length, 4);
    assert.equal(new Set(resolved.choices).size, 4);
    assert.equal(resolved.choices[resolved.correctIndex], 'Echo');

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

describe('Endless Challenge speed escalation & Power-ups', () => {
  it('reduces full time limit by 1s every 3 correct answers and floors strictly at 5s', () => {
    assert.equal(ENDLESS_FLOOR_TIME_SEC, 5);
    assert.equal(getEscalatedTimeLimitSec(15, 0), 15);
    assert.equal(getEscalatedTimeLimitSec(15, 2), 15);
    assert.equal(getEscalatedTimeLimitSec(15, 3), 14);
    assert.equal(getEscalatedTimeLimitSec(15, 6), 13);
    assert.equal(getEscalatedTimeLimitSec(15, 9), 12);
    assert.equal(getEscalatedTimeLimitSec(10, 15), 5);
    assert.equal(getEscalatedTimeLimitSec(10, 99), 5);
    assert.equal(getEscalatedTimeLimitSec(20, 45), 5);
    assert.equal(getEscalatedTimeLimitSec(20, 60), 5);
    assert.equal(getEscalatedTimeLimitSec(3, 0), 5);
  });

  it('drops Reveal@2, Cut@4, Freeze@6 independently and caps stock at 2 per item', () => {
    assert.equal(POWERUP_MAX_STOCK, 2);
    // Streak 1 -> no drop
    const s1 = rollPowerUpDropsForStreak(1, EMPTY_POWERUP_INVENTORY);
    assert.deepEqual(s1.dropped, []);
    assert.deepEqual(s1.nextInventory, { reveal: 0, cut: 0, freeze: 0 });

    // Streak 2 -> Reveal
    const s2 = rollPowerUpDropsForStreak(2, s1.nextInventory);
    assert.deepEqual(s2.dropped, ['reveal']);
    assert.deepEqual(s2.nextInventory, { reveal: 1, cut: 0, freeze: 0 });

    // Streak 4 -> Reveal & Cut
    const s4 = rollPowerUpDropsForStreak(4, s2.nextInventory);
    assert.deepEqual(s4.dropped, ['reveal', 'cut']);
    assert.deepEqual(s4.nextInventory, { reveal: 2, cut: 1, freeze: 0 });

    // Streak 6 -> Reveal capped at 2, so only Freeze drops
    const s6 = rollPowerUpDropsForStreak(6, s4.nextInventory);
    assert.deepEqual(s6.dropped, ['freeze']);
    assert.deepEqual(s6.nextInventory, { reveal: 2, cut: 1, freeze: 1 });

    // Streak 12 on empty inventory -> drops all three milestones simultaneously
    const s12 = rollPowerUpDropsForStreak(12, EMPTY_POWERUP_INVENTORY);
    assert.deepEqual(s12.dropped, ['reveal', 'cut', 'freeze']);
    assert.deepEqual(s12.nextInventory, { reveal: 1, cut: 1, freeze: 1 });

    // All items already capped at 2 -> no drops
    const capped = rollPowerUpDropsForStreak(12, { reveal: 2, cut: 2, freeze: 2 });
    assert.deepEqual(capped.dropped, []);
    assert.deepEqual(capped.nextInventory, { reveal: 2, cut: 2, freeze: 2 });
  });

  it('calculates Cut wrong-choice elimination count accurately', () => {
    assert.equal(getCutEliminationCount(4), 2);
    assert.equal(getCutEliminationCount(5), 2);
    assert.equal(getCutEliminationCount(3), 1);
    assert.equal(getCutEliminationCount(2), 0);
    assert.equal(getCutEliminationCount(1), 0);
  });

  it('merges legacy cg mode into background (3 active core modes) and preserves revealStyle', () => {
    assert.deepEqual(ACTIVE_QUIZ_MODES, ['character', 'audio', 'background']);
    assert.equal(normalizeQuizMode('cg'), 'background');
    assert.equal(normalizeQuizMode('background'), 'background');
    assert.equal(normalizeQuizMode('character'), 'character');
    assert.equal(normalizeQuizMode('audio'), 'audio');

    const legacyCg = sanitizeQuizQuestion({
      prompt: 'ฉากเก่าแบบเบลอ',
      mode: 'cg',
      revealStyle: 'blur',
      choices: ['Echo', 'Arches'],
      correctIndex: 0,
    });
    assert.ok(legacyCg);
    assert.equal(legacyCg.mode, 'background');
    assert.equal(legacyCg.revealStyle, 'blur');
  });

  it('recovers Firebase object-map choices/hints and reports accurate skip reasons', () => {
    const objectMapRaw = {
      id: 'legacy_fb_1',
      mode: 'scene',
      question: 'ฉากเก่าจาก Firebase Object Map',
      choices: { '0': 'After Class', '1': 'Echo', '2': 'Arches' },
      hints: { '0': 'เมืองเรียนมัธยม', '1': 'มีตัวละครหมาป่า' },
      correctIndex: 1,
    } as unknown as Partial<QuizQuestion>;

    const diagOk = diagnoseQuizQuestion(objectMapRaw);
    assert.ok(diagOk.question);
    assert.equal(diagOk.question.prompt, 'ฉากเก่าจาก Firebase Object Map');
    assert.equal(diagOk.question.mode, 'background');
    assert.deepEqual(diagOk.question.choices, ['After Class', 'Echo', 'Arches']);
    assert.deepEqual(diagOk.question.hints, ['เมืองเรียนมัธยม', 'มีตัวละครหมาป่า']);
    assert.equal(diagOk.question.correctIndex, 1);

    const legacyPoolOnlyAnswer = diagnoseQuizQuestion({
      id: 'legacy_pool_1',
      prompt: 'ตัวละครนี้คือใคร?',
      correctAnswer: 'Echo',
      choices: ['Echo'],
    });
    assert.ok(legacyPoolOnlyAnswer.question);
    assert.equal(legacyPoolOnlyAnswer.question.useAnswerPool, true);

    const badPrompt = diagnoseQuizQuestion({ id: 'bad_1', choices: ['A', 'B'] });
    assert.equal(badPrompt.question, null);
    assert.ok(badPrompt.reason?.includes('prompt'));
  });

  it('builds 5 and 10 question decks with wrap-around, zero back-to-back id repeats, and game cooldown', () => {
    assert.equal(shouldEnforceGameCooldown('audio'), true);
    assert.equal(shouldEnforceGameCooldown('background'), true);
    assert.equal(shouldEnforceGameCooldown('all'), true);
    assert.equal(shouldEnforceGameCooldown('character'), false);

    const audioPool: QuizQuestion[] = [
      {
        id: 'a1',
        mode: 'audio',
        gameId: 'after_class',
        difficulty: 'medium',
        prompt: 'Audio 1',
        mediaUrl: 'images/bgm1.mp3',
        timeLimitSec: 15,
        baseScore: 100,
        choices: ['After Class', 'Echo', 'Arches', 'Repeat'],
        correctIndex: 0,
        createdAt: 1,
      },
      {
        id: 'a2',
        mode: 'audio',
        gameId: 'flaming_flagon',
        difficulty: 'medium',
        prompt: 'Audio 2',
        mediaUrl: 'images/loykrathong.mp3',
        timeLimitSec: 15,
        baseScore: 100,
        choices: ['Flaming Flagon', 'Echo', 'Arches', 'Repeat'],
        correctIndex: 0,
        createdAt: 2,
      },
      {
        id: 'a3',
        mode: 'audio',
        gameId: 'echo',
        difficulty: 'medium',
        prompt: 'Audio 3',
        mediaUrl: 'images/bgm1.mp3',
        timeLimitSec: 15,
        baseScore: 100,
        choices: ['Echo', 'Flaming Flagon', 'Arches', 'Repeat'],
        correctIndex: 0,
        createdAt: 3,
      },
    ];

    let seed = 1;
    const rng = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };

    const deck5 = buildRoundQuizDeck(audioPool, 'medium', 5, rng, [], {
      allowRepeat: true,
      enforceGameCooldown: true,
    });
    assert.equal(deck5.length, 5);
    for (let i = 1; i < deck5.length; i++) {
      assert.notEqual(deck5[i].id, deck5[i - 1].id);
      assert.notEqual(deck5[i].gameId, deck5[i - 1].gameId);
    }

    const deck10 = buildRoundQuizDeck(audioPool, 'medium', 10, rng, [], {
      allowRepeat: true,
      enforceGameCooldown: true,
    });
    assert.equal(deck10.length, 10);
    for (let i = 1; i < deck10.length; i++) {
      assert.notEqual(deck10[i].id, deck10[i - 1].id);
      assert.notEqual(deck10[i].gameId, deck10[i - 1].gameId);
    }
  });

  it('serializes and parses quiz JSON backups across wrapped, array, and Firebase map formats', () => {
    const sample: QuizQuestion[] = [
      {
        id: 'bk_1',
        mode: 'background',
        gameId: 'after_class',
        difficulty: 'easy',
        prompt: 'ภาพฉาก After Class',
        mediaUrl: 'images/afterclass.jpg',
        timeLimitSec: 20,
        baseScore: 100,
        choices: ['After Class', 'Echo'],
        correctIndex: 0,
        createdAt: 10,
      },
    ];

    const wrappedText = serializeQuizBackup(sample, 1735000000000);
    const parsedWrapped = parseQuizBackupJson(wrappedText);
    assert.equal(parsedWrapped.error, undefined);
    assert.equal(parsedWrapped.valid.length, 1);
    assert.equal(parsedWrapped.skippedCount, 0);
    assert.equal(parsedWrapped.valid[0].id, 'bk_1');

    const parsedArray = parseQuizBackupJson(
      JSON.stringify([...sample, { id: 'bad', choices: ['only_one'] }])
    );
    assert.equal(parsedArray.valid.length, 1);
    assert.equal(parsedArray.skippedCount, 1);

    const parsedMap = parseQuizBackupJson(
      JSON.stringify({
        map_q1: {
          mode: 'character',
          prompt: 'Map Question',
          choices: { '0': 'A', '1': 'B' },
          correctIndex: 0,
        },
      })
    );
    assert.equal(parsedMap.valid.length, 1);
    assert.equal(parsedMap.valid[0].id, 'map_q1');

    const parsedInvalid = parseQuizBackupJson('{not valid json');
    assert.ok(parsedInvalid.error);
  });

  it('never emits undefined own-properties so Firebase RTDB set() cannot throw', () => {
    const assertNoUndefined = (obj: Record<string, unknown>, label: string) => {
      for (const [k, v] of Object.entries(obj)) {
        assert.notEqual(v, undefined, `${label}.${k} must not be undefined`);
      }
    };

    const charQ = sanitizeQuizQuestion({
      mode: 'character',
      gameId: 'after_class',
      answerType: 'character',
      characterTier: 'main',
      prompt: 'ตัวละคร After Class?',
      mediaUrl: 'images/mascot.png',
      useAnswerPool: true,
      correctAnswer: 'Riku',
      choices: ['Riku'],
    });
    assert.ok(charQ);
    assertNoUndefined(charQ as unknown as Record<string, unknown>, 'character');
    assert.equal('revealStyle' in charQ, false);
    assert.equal('audioStartSec' in charQ, false);

    const bgQ = sanitizeQuizQuestion({
      mode: 'background',
      prompt: 'ฉาก?',
      choices: ['A', 'B'],
      correctIndex: 0,
    });
    assert.ok(bgQ);
    assertNoUndefined(bgQ as unknown as Record<string, unknown>, 'background');
    assert.equal('audioStartSec' in bgQ, false);

    const audioQ = sanitizeQuizQuestion({
      mode: 'audio',
      prompt: 'เสียง?',
      mediaUrl: 'images/bgm1.mp3',
      choices: ['A', 'B'],
      correctIndex: 0,
    });
    assert.ok(audioQ);
    assertNoUndefined(audioQ as unknown as Record<string, unknown>, 'audio');
    assert.equal('revealStyle' in audioQ, false);

    const cloned = cloneQuizQuestion({
      ...charQ,
      revealStyle: undefined,
      audioStartSec: undefined,
    });
    assertNoUndefined(cloned as unknown as Record<string, unknown>, 'cloned');

    const report = sanitizeQuizReport({
      questionId: 'q1',
      prompt: 'test',
      reason: 'other',
      detail: 'note',
      reporterUid: undefined,
    });
    assert.ok(report);
    assertNoUndefined(report as unknown as Record<string, unknown>, 'report');

    const stripped = stripUndefinedDeep({
      a: 0,
      b: false,
      c: '',
      d: undefined,
      nested: { keep: 'ok', drop: undefined },
    });
    assert.deepEqual(stripped, { a: 0, b: false, c: '', nested: { keep: 'ok' } });
  });
});

describe('v5 Top 3 Superfan deduplication, reveal-all penalty, & BGT crystal rewards', () => {
  it('deduplicates leaderboard entries per player UID so one account cannot hog Top 3', () => {
    const entries = [
      { id: '1', uid: 'alice', name: 'Alice', difficulty: 'hard' as const, challengeMode: 'all_mix' as const, totalScore: 1000, totalTimeSec: 10, correctCount: 5, totalQuestions: 5, ts: 1 },
      { id: '2', uid: 'alice', name: 'Alice', difficulty: 'hard' as const, challengeMode: 'all_mix' as const, totalScore: 950, totalTimeSec: 11, correctCount: 5, totalQuestions: 5, ts: 2 },
      { id: '3', uid: 'guest', name: 'Guest', difficulty: 'easy' as const, totalScore: 9999, totalTimeSec: 1, correctCount: 5, totalQuestions: 5, ts: 3 },
      { id: '4', uid: 'bob', name: 'Bob', difficulty: 'medium' as const, totalScore: 800, totalTimeSec: 12, correctCount: 5, totalQuestions: 5, ts: 4 },
      { id: '5', uid: 'carol', name: 'Carol', difficulty: 'easy' as const, totalScore: 600, totalTimeSec: 15, correctCount: 5, totalQuestions: 5, ts: 5 },
      { id: '6', uid: 'dave', name: 'Dave', difficulty: 'easy' as const, totalScore: 0, totalTimeSec: 5, correctCount: 0, totalQuestions: 5, ts: 6 },
    ];

    const deduped = dedupeQuizLeaderboardBestPerUser(entries, 'all');
    assert.equal(deduped.some((e) => e.totalScore === 0), false);
    assert.equal(deduped.filter((e) => e.uid === 'alice').length, 1);

    const endlessOnly = dedupeQuizLeaderboardBestPerUser(entries, 'endless');
    assert.equal(endlessOnly.length, 1);
    assert.equal(endlessOnly[0].uid, 'alice');

    const top3Map = getQuizTop3RankMap(entries);
    assert.deepEqual(top3Map, { alice: 1, bob: 2, carol: 3 });
    assert.equal(getQuizFanDecorationId(1), 'quiz_fan_1');
    assert.equal(getQuizFanDecorationId(2), 'quiz_fan_2');
    assert.equal(getQuizFanDecorationId(3), 'quiz_fan_3');
    assert.equal(getQuizFanDecorationId(null), null);
    assert.ok(getQuizFanTitle(1)?.includes('1'));
  });

  it('penalizes reveal-all fairly relative to baseScore and hint penalty', () => {
    assert.equal(getRevealAllPenaltyPoints(100, 15), 55);
    assert.equal(getRevealAllPenaltyPoints(100, 30), 60);
    assert.equal(getRevealAllPenaltyPoints(100, 80), 75);
  });

  it('calculates anti-farm BGT crystal rewards with daily diminishing returns and caps', () => {
    // Guest gets 0 actual but valid preview
    const guestRes = calculateQuizCrystalReward({
      difficulty: 'medium',
      challengeMode: 'selected_games',
      correctCount: 5,
      totalQuestions: 8,
      finishedAllOrOutOfLives: true,
      farmedToday: 0,
      isGuest: true,
    });
    assert.equal(guestRes.finalEarned, 0);
    assert.ok(guestRes.previewEarned > 0);

    // Test mode or 0 correct gives 0
    const zeroRes = calculateQuizCrystalReward({
      difficulty: 'hard',
      correctCount: 0,
      totalQuestions: 10,
      finishedAllOrOutOfLives: true,
      farmedToday: 0,
    });
    assert.equal(zeroRes.finalEarned, 0);
    assert.equal(zeroRes.previewEarned, 0);

    // Daily Quiz first clear includes +50 bonus, capped at round cap 150
    const dailyRes = calculateQuizCrystalReward({
      difficulty: 'medium',
      challengeMode: 'daily',
      correctCount: 5,
      totalQuestions: 5,
      finishedAllOrOutOfLives: true,
      farmedToday: 0,
      isDailyFirstClear: true,
    });
    assert.equal(dailyRes.dailyBonus, 50);
    assert.equal(dailyRes.perfectBonus, 25);
    assert.equal(dailyRes.finalEarned, 145); // 50 + 20 + 25 + 50

    // Diminishing returns at 150 (50%) and 250 (25%), capped at 300 (0%)
    const halfRate = calculateQuizCrystalReward({
      difficulty: 'medium',
      correctCount: 5,
      totalQuestions: 8,
      finishedAllOrOutOfLives: true,
      farmedToday: 160,
    });
    assert.equal(halfRate.rate, 0.5);
    assert.equal(halfRate.finalEarned, 35); // (50+20) * 0.5 = 35

    const quarterRate = calculateQuizCrystalReward({
      difficulty: 'hard',
      correctCount: 6,
      totalQuestions: 10,
      finishedAllOrOutOfLives: true,
      farmedToday: 260,
    });
    assert.equal(quarterRate.rate, 0.25);
    assert.ok(quarterRate.dailyAfter <= QUIZ_DAILY_CRYSTAL_CAP);

    const capped = calculateQuizCrystalReward({
      difficulty: 'hard',
      correctCount: 10,
      totalQuestions: 10,
      finishedAllOrOutOfLives: true,
      farmedToday: QUIZ_DAILY_CRYSTAL_CAP,
    });
    assert.equal(capped.cappedOut, true);
    assert.equal(capped.finalEarned, 0);
  });

  it('awards fair completion and perfect bonuses only to finite modes', () => {
    // Endless mode (all_mix) never receives finite completion/perfect bonus
    assert.deepEqual(
      calculateRoundBonusScore({
        challengeMode: 'all_mix',
        difficulty: 'hard',
        correctCount: 10,
        totalQuestions: 10,
        finishedAllQuestions: true,
      }),
      { completionBonus: 0, perfectBonus: 0, totalBonus: 0 }
    );

    // Did not finish all questions -> 0 bonus
    assert.deepEqual(
      calculateRoundBonusScore({
        challengeMode: 'selected_games',
        difficulty: 'medium',
        correctCount: 5,
        totalQuestions: 8,
        finishedAllQuestions: false,
      }),
      { completionBonus: 0, perfectBonus: 0, totalBonus: 0 }
    );

    // Zero correct -> 0 bonus
    assert.deepEqual(
      calculateRoundBonusScore({
        challengeMode: 'selected_games',
        difficulty: 'easy',
        correctCount: 0,
        totalQuestions: 5,
        finishedAllQuestions: true,
      }),
      { completionBonus: 0, perfectBonus: 0, totalBonus: 0 }
    );

    // Easy 5/5 perfect -> 50 + 100 = 150
    assert.deepEqual(
      calculateRoundBonusScore({
        challengeMode: 'selected_games',
        difficulty: 'easy',
        correctCount: 5,
        totalQuestions: 5,
        finishedAllQuestions: true,
      }),
      { completionBonus: 50, perfectBonus: 100, totalBonus: 150 }
    );

    // Medium 7/8 finished -> 150 + 0 = 150; 8/8 perfect -> 150 + 250 = 400
    assert.deepEqual(
      calculateRoundBonusScore({
        challengeMode: 'selected_games',
        difficulty: 'medium',
        correctCount: 7,
        totalQuestions: 8,
        finishedAllQuestions: true,
      }),
      { completionBonus: 150, perfectBonus: 0, totalBonus: 150 }
    );
    assert.deepEqual(
      calculateRoundBonusScore({
        challengeMode: 'selected_games',
        difficulty: 'medium',
        correctCount: 8,
        totalQuestions: 8,
        finishedAllQuestions: true,
      }),
      { completionBonus: 150, perfectBonus: 250, totalBonus: 400 }
    );

    // Hard 10/10 perfect -> 300 + 500 = 800
    assert.deepEqual(
      calculateRoundBonusScore({
        challengeMode: 'daily',
        difficulty: 'hard',
        correctCount: 10,
        totalQuestions: 10,
        finishedAllQuestions: true,
      }),
      { completionBonus: 300, perfectBonus: 500, totalBonus: 800 }
    );
  });

  it('maps Endless streak counts into escalating arcade pressure tiers', () => {
    assert.equal(getEndlessPressureTier(0).id, 'warmup');
    assert.equal(getEndlessPressureTier(4).id, 'warmup');
    assert.equal(getEndlessPressureTier(5).id, 'heat');
    assert.equal(getEndlessPressureTier(9).id, 'heat');
    assert.equal(getEndlessPressureTier(10).id, 'blaze');
    assert.equal(getEndlessPressureTier(14).id, 'blaze');
    assert.equal(getEndlessPressureTier(15).id, 'inferno');
    assert.equal(getEndlessPressureTier(25).tier, 4);
  });
});
