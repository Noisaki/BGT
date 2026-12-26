import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crown,
  Eye,
  Filter,
  Flag,
  Flame,
  FlaskConical,
  Gem,
  Grid,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  Lock,
  Music,
  Play,
  RotateCcw,
  Scissors,
  Search,
  ShieldCheck,
  SkipForward,
  Snowflake,
  Sparkles,
  Trophy,
  Unlock,
  UserCircle2,
  Volume2,
  VolumeX,
  Wrench,
  XCircle,
  Zap,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { audioEngine } from '../lib/audio';
import { POINT_UNIT } from '../lib/constants';
import {
  getLocalizedTitleByThai,
  getQuizDifficultyLabel,
  getQuizPowerUpText,
  pickLang,
  type SiteLang,
} from '../lib/i18n';
import { MINIGAME_BGM_SRC } from '../lib/musicConfig';
import {
  ACTIVE_QUIZ_MODES,
  CHALLENGE_MULTIPLIER_ALL_MIX,
  CHAR_ALPHA_MIN_RATIO,
  CHAR_MEDIUM_ZOOM_SCALE,
  DAILY_QUIZ_COUNT,
  EMPTY_POWERUP_INVENTORY,
  ENDLESS_ESCALATION_EVERY_CORRECT,
  ENDLESS_FLOOR_TIME_SEC,
  POWERUP_FREEZE_SEC,
  POWERUP_MAX_STOCK,
  POWERUP_REVEAL_AUDIO_SEC,
  POWERUP_REVEAL_TILES,
  QUIZ_DAILY_CRYSTAL_CAP,
  QUIZ_DIFFICULTY_META,
  QUIZ_MAX_LIVES,
  QUIZ_MIN_SCORE,
  QUIZ_MODE_META,
  QUIZ_POWERUP_META,
  QUIZ_ROUND_COUNT_OPTIONS,
  STREAK_START_COUNT,
  analyzeOpaqueGridCells,
  buildDailyQuizDeck,
  buildRoundQuizDeck,
  calculateQuizCrystalReward,
  calculateQuizScore,
  calculateRoundBonusScore,
  dedupeQuizLeaderboardBestPerUser,
  formatGameLabel,
  getBangkokDateKey,
  getCentralBaseScoreForMode,
  getCgBlurPx,
  getCutEliminationCount,
  getEndlessPressureTier,
  getEscalatedTimeLimitSec,
  getProgressiveRevealedTileCount,
  getQuizFanDecorationId,
  getQuizFanTitle,
  getRandomAudioStartSec,
  getRevealAllPenaltyPoints,
  getRevealedTileIndices,
  getStreakMultiplier,
  getTickIntervalMs,
  normalizeQuizMode,
  orderCharacterRevealPool,
  rollPowerUpDropsForStreak,
  sanitizeSafeAudioSrc,
  shouldEnforceGameCooldown,
  shuffleArray,
  type ActiveQuizMode,
  type OpaqueCellInfo,
  type QuizChallengeMode,
  type QuizCrystalRewardResult,
  type QuizDifficulty,
  type QuizMode,
  type QuizPowerUpInventory,
  type QuizPowerUpType,
  type QuizRoundCountOption,
  type QuizQuestion,
} from '../lib/quiz';
import {
  isVerifiedVoteAdmin,
  resolveEffectiveQuizCosmetics,
  sanitizeSafeImageSrc,
} from '../lib/rules';
import { AvatarFrame } from '../components/AvatarFrame';
import { QuizConfettiCanvas } from '../components/QuizConfettiCanvas';
import { TitleBadge } from '../components/TitleBadge';
import { QuizReportModal } from '../components/QuizReportModal';
import { QuizShareCard } from '../components/QuizShareCard';
import {
  buildQuizPerfProfile,
  getQuizTimerZone,
  loadQuizPerfPreference,
  readBrowserPerfCapabilities,
  saveQuizPerfPreference,
  type QuizPerfPreference,
  type QuizPerfProfile,
} from '../lib/quizPerf';

type ViewMode = 'lobby' | 'playing' | 'summary' | 'leaderboard';

interface RoundRecord {
  question: QuizQuestion;
  selectedIndex: number | null;
  isCorrect: boolean;
  skipped?: boolean;
  timeUsedSec: number;
  hintsUsed: number;
  hintPenaltyApplied: number;
  scoreEarned: number;
}

const DIFF_ORDER: QuizDifficulty[] = ['easy', 'medium', 'hard'];

function getModeText(mode: ActiveQuizMode, lang: SiteLang): { label: string; shortLabel: string; desc: string } {
  const base = QUIZ_MODE_META[mode];
  if (lang === 'th') return { label: base.label, shortLabel: base.shortLabel, desc: base.desc };
  const map: Record<ActiveQuizMode, { labelEn: string; shortEn: string; descEn: string; labelJa: string; shortJa: string; descJa: string }> = {
    character: {
      labelEn: 'Guess VN Character',
      shortEn: 'Character',
      descEn: 'Identify characters from silhouettes, zooms, or mystery boxes',
      labelJa: 'キャラ当てクイズ',
      shortJa: 'キャラ',
      descJa: 'シルエット・ズーム・ミステリー枠からキャラを当てよう',
    },
    audio: {
      labelEn: 'Guess Audio / BGM',
      shortEn: 'Audio / BGM',
      descEn: 'Listen to a short clip of BGM or SFX and guess the game',
      labelJa: 'BGM・効果音クイズ',
      shortJa: 'サウンド',
      descJa: '短いBGMやSEのクリップを聴いて作品を当てよう',
    },
    background: {
      labelEn: 'Guess Scene / CG',
      shortEn: 'Scene / CG',
      descEn: 'Identify the game from blurred or jigsaw-masked scenes & CGs',
      labelJa: '背景・CGクイズ',
      shortJa: '背景 / CG',
      descJa: 'ぼかしやパネルで隠れた背景・イベントCGから作品を当てよう',
    },
  };
  const m = map[mode];
  return lang === 'en'
    ? { label: m.labelEn, shortLabel: m.shortEn, desc: m.descEn }
    : { label: m.labelJa, shortLabel: m.shortJa, desc: m.descJa };
}

function getDiffRangeText(diff: QuizDifficulty, lang: SiteLang): { choiceRange: string; hintLevel: string } {
  const base = QUIZ_DIFFICULTY_META[diff];
  if (lang === 'th') return { choiceRange: base.choiceRangeLabel, hintLevel: base.hintLevelLabel };
  const map: Record<QuizDifficulty, { rangeEn: string; hintEn: string; rangeJa: string; hintJa: string }> = {
    easy: { rangeEn: 'A–C', hintEn: 'High (3×)', rangeJa: 'A〜C (3択)', hintJa: '多め (3回)' },
    medium: { rangeEn: 'A–D', hintEn: 'Balanced (2×)', rangeJa: 'A〜D (4択)', hintJa: '標準 (2回)' },
    hard: { rangeEn: 'A–E', hintEn: 'Strict (1×)', rangeJa: 'A〜E (5択)', hintJa: '少なめ (1回)' },
  };
  const m = map[diff];
  return lang === 'en'
    ? { choiceRange: m.rangeEn, hintLevel: m.hintEn }
    : { choiceRange: m.rangeJa, hintLevel: m.hintJa };
}

function ModeIcon({ mode, className = 'w-4 h-4' }: { mode: QuizMode; className?: string }) {
  switch (normalizeQuizMode(mode)) {
    case 'character':
      return <UserCircle2 className={className} />;
    case 'audio':
      return <Volume2 className={className} />;
    case 'background':
      return <ImageIcon className={className} />;
  }
}

function AudioQuizPlayer({
  src,
  autoPauseKey,
  snippetSec,
  difficulty,
  startOffsetSec = 0,
  revealAllAudio = false,
  paused = false,
}: {
  src: string;
  autoPauseKey: string;
  snippetSec: number;
  difficulty: QuizDifficulty;
  startOffsetSec?: number;
  revealAllAudio?: boolean;
  paused?: boolean;
}) {
  const { siteLang } = useApp();
  const t = (th: string, en: string, ja: string) => pickLang(siteLang, { th, en, ja });
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const snippetTimerRef = useRef<number | null>(null);
  const actualStartRef = useRef(0);
  const lockedRandomStartRef = useRef<number | null>(null);
  const autoPlayedKeyRef = useRef<string>('');
  const prevRevealAllRef = useRef(false);
  const snippetSecRef = useRef(snippetSec);
  const [lockedStartDisplay, setLockedStartDisplay] = useState<number>(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [audioErr, setAudioErr] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);

  useEffect(() => {
    snippetSecRef.current = snippetSec;
  }, [snippetSec]);

  const clearSnippetTimer = () => {
    if (snippetTimerRef.current !== null) {
      window.clearTimeout(snippetTimerRef.current);
      snippetTimerRef.current = null;
    }
  };

  const stopSnippet = (markComplete = false) => {
    clearSnippetTimer();
    const el = audioRef.current;
    if (el) el.pause();
    setPlaying(false);
    if (markComplete) setProgress(100);
  };

  const ensureLockedStart = (el: HTMLAudioElement): number => {
    if (lockedRandomStartRef.current !== null) {
      actualStartRef.current = lockedRandomStartRef.current;
      return lockedRandomStartRef.current;
    }
    const hasFiniteDuration = Number.isFinite(el.duration) && el.duration > 0;
    const chosen = hasFiniteDuration
      ? getRandomAudioStartSec(el.duration, difficulty, startOffsetSec || 0)
      : difficulty === 'easy'
        ? Math.max(0, startOffsetSec || 0)
        : 0;
    if (hasFiniteDuration) {
      lockedRandomStartRef.current = chosen;
      setLockedStartDisplay(chosen);
    }
    actualStartRef.current = chosen;
    return chosen;
  };

  const playSnippet = (restart: boolean, overrideStart?: number, overrideSnippetSec?: number) => {
    const el = audioRef.current;
    if (!el || !src) return;
    clearSnippetTimer();
    // Prevent overlapping with website BGM while listening to quiz audio snippet
    audioEngine.stopBgm();

    const safeSnippet = Math.max(0.5, overrideSnippetSec ?? snippetSecRef.current);
    if (overrideSnippetSec !== undefined) {
      snippetSecRef.current = safeSnippet;
    }
    const validStart = overrideStart !== undefined ? overrideStart : ensureLockedStart(el);
    actualStartRef.current = validStart;

    if (
      restart ||
      el.currentTime < validStart ||
      el.currentTime >= validStart + safeSnippet - 0.08
    ) {
      try {
        el.currentTime = validStart;
      } catch {
        // Ignore seek error before metadata loads
      }
      setProgress(0);
    }

    el.play()
      .then(() => {
        setPlaying(true);
        setAudioErr(false);
        setAutoplayBlocked(false);
        const elapsed = Math.max(0, el.currentTime - validStart);
        const remainingMs = Math.max(120, (safeSnippet - elapsed) * 1000);
        snippetTimerRef.current = window.setTimeout(() => {
          stopSnippet(true);
        }, remainingMs);
      })
      .catch((err) => {
        setPlaying(false);
        const name = err instanceof DOMException ? err.name : '';
        if (name === 'NotAllowedError') {
          setAutoplayBlocked(true);
          setAudioErr(false);
        } else if (name !== 'AbortError') {
          setAudioErr(true);
        }
      });
  };

  // Reset state & auto-play immediately when moving to a new question/track
  useEffect(() => {
    lockedRandomStartRef.current = null;
    prevRevealAllRef.current = false;
    autoPlayedKeyRef.current = '';
    setLockedStartDisplay(difficulty === 'easy' ? Math.max(0, startOffsetSec || 0) : 0);
    actualStartRef.current = difficulty === 'easy' ? Math.max(0, startOffsetSec || 0) : 0;
    clearSnippetTimer();
    setPlaying(false);
    setProgress(0);
    setAudioErr(false);
    setAutoplayBlocked(false);

    if (!src) return;
    const el = audioRef.current;
    // Play immediately when metadata is already loaded to preserve user-gesture context and exact random start offset
    if (el && el.readyState >= 1 && Number.isFinite(el.duration) && el.duration > 0) {
      autoPlayedKeyRef.current = autoPauseKey;
      playSnippet(true);
      return;
    }
    // Wait for onLoadedMetadata for accurate duration/random start; fall back only if metadata stalls
    const fallbackTimer = window.setTimeout(() => {
      if (autoPlayedKeyRef.current === autoPauseKey) return;
      autoPlayedKeyRef.current = autoPauseKey;
      playSnippet(true);
    }, 1200);

    return () => {
      window.clearTimeout(fallbackTimer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPauseKey, src, difficulty, startOffsetSec]);

  // Immediately replay extended clip when "เปิดหมด" is triggered in audio mode
  useEffect(() => {
    if (revealAllAudio && !prevRevealAllRef.current && src) {
      prevRevealAllRef.current = true;
      lockedRandomStartRef.current = 0;
      setLockedStartDisplay(0);
      playSnippet(true, 0, Math.max(snippetSec, 12));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revealAllAudio, src, snippetSec]);

  useEffect(() => {
    if (paused) {
      stopSnippet(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);

  useEffect(() => {
    return () => {
      clearSnippetTimer();
      audioRef.current?.pause();
    };
  }, []);

  const replay = () => {
    playSnippet(true);
  };

  return (
    <div className="w-full h-[176px] sm:h-[268px] flex flex-col items-center justify-center p-3 sm:p-5 bg-gradient-to-br from-slate-900 via-sky-950/80 to-indigo-950 text-white rounded-2xl border border-sky-500/30 relative overflow-hidden">
      <audio
        ref={audioRef}
        src={src}
        preload="auto"
        onLoadedMetadata={(e) => {
          ensureLockedStart(e.currentTarget);
          if (autoPlayedKeyRef.current !== autoPauseKey) {
            autoPlayedKeyRef.current = autoPauseKey;
            playSnippet(true);
          }
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          const safeSnippet = Math.max(0.5, snippetSecRef.current);
          const elapsed = Math.max(0, el.currentTime - actualStartRef.current);
          setProgress(Math.min(100, (elapsed / safeSnippet) * 100));
          if (playing && elapsed >= safeSnippet) {
            stopSnippet(true);
          }
        }}
        onEnded={() => stopSnippet(true)}
        onError={() => {
          clearSnippetTimer();
          setPlaying(false);
          setAudioErr(true);
        }}
      />

      {/* Snippet length badge */}
      <div className="mb-3 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-sky-500/20 border border-sky-400/35 text-sky-200 text-[11px] font-semibold font-num">
        <span>
          {revealAllAudio
            ? t('เปิดฟังยาวเต็มท่อน', 'Full Clip Unlocked', 'フル再生解放済み')
            : t(`ตัดเล่นท่อนสั้น ${snippetSec.toFixed(1)} วินาที`, `Short Clip ${snippetSec.toFixed(1)}s`, `ショート再生 ${snippetSec.toFixed(1)}秒`)}
        </span>
        {!revealAllAudio && difficulty !== 'easy' ? (
          <span>
            • {t(
              `สุ่มช่วง ${lockedStartDisplay > 0 ? `${lockedStartDisplay.toFixed(1)}s` : '10%–80%'}`,
              `Random start ${lockedStartDisplay > 0 ? `${lockedStartDisplay.toFixed(1)}s` : '10%–80%'}`,
              `ランダム開始 ${lockedStartDisplay > 0 ? `${lockedStartDisplay.toFixed(1)}秒` : '10%〜80%'}`
            )}
          </span>
        ) : (
          !revealAllAudio && lockedStartDisplay > 0 && (
            <span>• {t(`เริ่ม ${lockedStartDisplay.toFixed(1)}s`, `Start ${lockedStartDisplay.toFixed(1)}s`, `開始 ${lockedStartDisplay.toFixed(1)}秒`)}</span>
          )
        )}
      </div>

      {/* Equalizer visual */}
      <div className="flex items-end gap-1 sm:gap-1.5 h-9 sm:h-14 mb-2 sm:mb-4" aria-hidden="true">
        {[20, 36, 24, 42, 30, 38, 20, 34, 18].map((h, idx) => (
          <span
            key={idx}
            className={`w-2 sm:w-2.5 rounded-full transition-all duration-300 ${
              playing ? 'bg-sky-400 animate-pulse' : 'bg-sky-500/35'
            }`}
            style={{
              height: playing ? `${h}px` : '10px',
              animationDelay: `${idx * 90}ms`,
            }}
          />
        ))}
      </div>

      <div className="text-xs sm:text-sm font-semibold mb-1 text-center line-clamp-1">
        {!src
          ? t('ข้อนี้ยังไม่ได้ใส่ไฟล์เสียง', 'No audio file attached to this question', 'この問題には音声ファイルがありません')
          : playing
            ? t('กำลังเล่นเสียงโจทย์... ฟังแล้วทายเลย!', 'Playing clip... listen and guess!', '再生中…聴いて当てよう！')
            : autoplayBlocked
              ? t('แตะ "ฟังซ้ำ" เพื่อเริ่มเสียง', 'Tap "Replay" to play audio', '「もう一度聴く」を押して再生')
              : t('ฟังเสียงแล้วทายได้เลย!', 'Listen and guess!', '聴いて当てよう！')}
      </div>
      <div className="hidden sm:block text-[11px] text-sky-200/75 mb-3 text-center">
        {t(
          'ระบบเล่นเสียงให้อัตโนมัติทันทีที่เริ่มข้อ (หยุดเพลงพื้นหลังชั่วคราว)',
          'Audio plays automatically at the start of each question (background music paused)',
          '開始時に自動再生されます（背景BGMは一時停止）'
        )}
      </div>

      {src && (
        <>
          <div className="w-full max-w-xs h-2 rounded-full bg-white/15 overflow-hidden mb-3.5">
            <div
              className="h-full bg-sky-400 transition-all duration-100"
              style={{ width: `${Math.min(100, progress)}%` }}
            />
          </div>
          <button
            type="button"
            id="btnAudioQuizReplay"
            onClick={replay}
            className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-6 py-2.5 rounded-xl active:scale-95 text-white font-bold text-sm cursor-pointer transition-transform shadow-lg ${
              autoplayBlocked
                ? 'bg-amber-500 hover:bg-amber-400 shadow-amber-500/35 ring-2 ring-amber-200/80 animate-pulse'
                : 'bg-sky-500 hover:bg-sky-400 shadow-sky-500/25'
            }`}
          >
            <RotateCcw className="w-4 h-4" />
            <span>{t('ฟังซ้ำ', 'Replay', 'もう一度聴く')}</span>
          </button>
        </>
      )}

      {audioErr && (
        <div className="mt-2.5 text-[11px] text-amber-300 text-center max-w-sm">
          {t(
            'ยังไม่พบไฟล์เสียงนี้ในหน้าทดสอบปัจจุบัน (บนเว็บจริงที่มีไฟล์ใน images/ จะเล่นเสียงได้ทันที)',
            'Audio file not found in this preview (on the live site with images/, playback works immediately).',
            'プレビュー環境では音声が見つかりません（本番環境の images/ にファイルがあれば再生されます）。'
          )}
        </div>
      )}
    </div>
  );
}

/**
 * สแกนพิกเซล HTML5 Canvas (object-contain ตรงกับ SVG viewBox 100×100)
 * เพื่อคืนเฉพาะช่องตารางที่มีเนื้อภาพตัวละครจริงพร้อมค่าความหนาแน่น (opaqueRatio)
 */
function scanCharacterOpaqueCells(
  src: string,
  gridSize: number,
  zoomScale = 1
): Promise<OpaqueCellInfo[]> {
  const totalCells = gridSize * gridSize;
  const fallback: OpaqueCellInfo[] = Array.from({ length: totalCells }, (_, i) => ({
    index: i,
    opaqueRatio: 1,
  }));
  if (!src || typeof document === 'undefined') return Promise.resolve(fallback);

  return new Promise((resolve) => {
    const img = new Image();
    // Set crossOrigin only for remote URLs so data: URIs and same-origin files always scan cleanly
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    let settled = false;
    const finish = (cells: OpaqueCellInfo[]) => {
      if (settled) return;
      settled = true;
      resolve(cells.length > 0 ? cells : fallback);
    };
    const timer = window.setTimeout(() => finish(fallback), 2500);

    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const size = 120;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx || !img.naturalWidth || !img.naturalHeight) {
          finish(fallback);
          return;
        }
        ctx.clearRect(0, 0, size, size);
        // Center image using the exact same aspect-fit + zoom math as SVG viewBox 100×100
        const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight) * zoomScale;
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        const dx = (size - dw) / 2;
        const dy = (size - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
        const imageData = ctx.getImageData(0, 0, size, size);
        finish(analyzeOpaqueGridCells(imageData.data, size, size, gridSize, CHAR_ALPHA_MIN_RATIO));
      } catch {
        // CORS-tainted canvas gracefully falls back to all grid cells
        finish(fallback);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish(fallback);
    };
    img.src = src;
  });
}

function QuizVisualStage({
  question,
  difficulty,
  hintsUsed,
  bonusTilesFromHint,
  audioBonusSec,
  opaqueCells,
  cellsReady,
  revealed,
  revealAllUsed = false,
  impactEffect = 'none',
  roundSeed,
  questionKey,
  elapsedSec,
  timeLimitSec,
  perfProfile,
  paused = false,
}: {
  question: QuizQuestion;
  difficulty: QuizDifficulty;
  hintsUsed: number;
  bonusTilesFromHint: number;
  audioBonusSec: number;
  opaqueCells: OpaqueCellInfo[];
  cellsReady: boolean;
  revealed: boolean;
  revealAllUsed?: boolean;
  impactEffect?: 'none' | 'wrong' | 'timeout' | 'reveal_all';
  roundSeed: number;
  questionKey: string;
  elapsedSec: number;
  timeLimitSec: number;
  perfProfile: QuizPerfProfile;
  paused?: boolean;
}) {
  const { siteLang } = useApp();
  const t = (th: string, en: string, ja: string) => pickLang(siteLang, { th, en, ja });
  const diffMeta = QUIZ_DIFFICULTY_META[difficulty];
  const effectiveRevealed = revealed || revealAllUsed;
  const [imgFailed, setImgFailed] = useState(false);
  const prevRevealedCountRef = useRef<number>(0);

  useEffect(() => {
    setImgFailed(false);
    prevRevealedCountRef.current = 0;
  }, [question.id, question.mediaUrl, questionKey]);

  const isAudioMode = question.mode === 'audio';
  const safeSrc = sanitizeSafeImageSrc(question.mediaUrl);
  const isCharMode = question.mode === 'character';
  const charMode = diffMeta.charSilhouetteMode;
  const isEasyCharFull = isCharMode && charMode === 'silhouette_full';
  const isMediumCharPartial = isCharMode && charMode === 'silhouette_partial';
  const isHardCharHidden = isCharMode && charMode === 'hidden_box';
  const normalizedMode = normalizeQuizMode(question.mode);
  const isBlurScene = normalizedMode === 'background' && question.revealStyle === 'blur';
  const useGridMask = normalizedMode === 'background' && !isBlurScene;
  const showJigsawCount = isCharMode || useGridMask;
  const gridSize = diffMeta.gridSize;
  const totalGridCells = diffMeta.tileCount;

  // All hooks MUST run unconditionally before any early return (fixes black-screen React Error #310)
  const orderedPool = useMemo(() => {
    if (isAudioMode) return [];
    const seedKey = `${question.id}_${roundSeed}_${difficulty}`;
    if (isCharMode && opaqueCells.length > 0) {
      return orderCharacterRevealPool(opaqueCells, seedKey);
    }
    return getRevealedTileIndices(totalGridCells, seedKey, totalGridCells);
  }, [isAudioMode, isCharMode, opaqueCells, totalGridCells, question.id, roundSeed, difficulty]);

  const activePool = orderedPool;
  const revealableCount = activePool.length;
  const skippedTransparentCount = Math.max(0, totalGridCells - revealableCount);

  // Auto-reveal starts immediately at 1 tile (1/N) on all visual modes & difficulties
  const rawRevealedTileCount = isAudioMode
    ? 0
    : getProgressiveRevealedTileCount({
        totalTiles: revealableCount,
        difficulty,
        elapsedSec,
        timeLimitSec,
        hintsUsed,
        bonusTilesFromHint,
        maxHints: diffMeta.maxHints,
        revealed: effectiveRevealed,
        isCharacterMode: isCharMode,
      });

  // Avoid flashing an arbitrary corner tile during the brief (~15ms) pixel density scan on character mode
  const revealedTileCount = isCharMode && !effectiveRevealed && !cellsReady ? 0 : rawRevealedTileCount;

  // Play soft card-flip SFX when a new jigsaw tile reveals during active play
  useEffect(() => {
    if (isAudioMode || revealed) {
      prevRevealedCountRef.current = revealedTileCount;
      return;
    }
    if (revealedTileCount > prevRevealedCountRef.current && prevRevealedCountRef.current > 0) {
      audioEngine.playQuizTileFlip();
    }
    prevRevealedCountRef.current = revealedTileCount;
  }, [isAudioMode, revealed, revealedTileCount]);

  const revealedSet = useMemo(
    () => (isAudioMode ? new Set<number>() : new Set(activePool.slice(0, revealedTileCount))),
    [isAudioMode, activePool, revealedTileCount]
  );

  const revealOrderMap = useMemo(() => {
    const map = new Map<number, number>();
    activePool.forEach((cellIdx, orderIdx) => map.set(cellIdx, orderIdx));
    return map;
  }, [activePool]);

  const mediumHiddenSilhouetteSet = useMemo(() => {
    if (isAudioMode || !isMediumCharPartial) return new Set<number>();
    const hiddenCount = Math.ceil(totalGridCells * 0.5);
    return new Set(
      getRevealedTileIndices(
        totalGridCells,
        `med_hide_${question.id}_${roundSeed}`,
        hiddenCount
      )
    );
  }, [isAudioMode, isMediumCharPartial, totalGridCells, question.id, roundSeed]);

  if (isAudioMode) {
    return (
      <div className={`relative rounded-2xl ${perfProfile.enableGlow ? 'quiz-stage-glow-high' : 'quiz-stage-lite'}`}>
        <AudioQuizPlayer
          src={sanitizeSafeAudioSrc(question.mediaUrl)}
          autoPauseKey={questionKey}
          snippetSec={+(diffMeta.audioSnippetSec + audioBonusSec).toFixed(1)}
          difficulty={difficulty}
          startOffsetSec={question.audioStartSec || 0}
          revealAllAudio={revealAllUsed}
          paused={paused}
        />
        {impactEffect === 'wrong' && (
          <div className="pointer-events-none absolute inset-0 rounded-2xl flex items-center justify-center overflow-hidden z-20">
            <div className="absolute inset-0 bg-rose-600/30 border-2 border-rose-500 rounded-2xl quiz-flash-fade" />
            <div className="relative quiz-stamp-pop px-5 py-2.5 rounded-2xl bg-rose-600/95 text-white font-display font-extrabold text-xl sm:text-2xl shadow-2xl border-2 border-rose-200 flex items-center gap-2">
              <XCircle className="w-7 h-7" />
              <span>{t('ตอบผิด!', 'Wrong!', '不正解！')}</span>
            </div>
          </div>
        )}
        {impactEffect === 'timeout' && (
          <div className="pointer-events-none absolute inset-0 rounded-2xl flex items-center justify-center overflow-hidden z-20">
            <div className="absolute inset-0 bg-amber-600/30 border-2 border-amber-400 rounded-2xl quiz-flash-fade" />
            <div className="relative quiz-stamp-pop px-5 py-2.5 rounded-2xl bg-amber-600/95 text-white font-display font-extrabold text-xl sm:text-2xl shadow-2xl border-2 border-amber-200 flex items-center gap-2">
              <Clock className="w-7 h-7" />
              <span>{t('หมดเวลา!', "Time's Up!", '時間切れ！')}</span>
            </div>
          </div>
        )}
        {impactEffect === 'reveal_all' && (
          <div className="pointer-events-none absolute inset-0 rounded-2xl overflow-hidden z-20">
            <div className="absolute inset-0 bg-gradient-to-br from-emerald-400/25 via-amber-300/25 to-sky-400/25 border-2 border-amber-300 rounded-2xl quiz-reveal-burst" />
          </div>
        )}
      </div>
    );
  }

  const charZoomTransform =
    !effectiveRevealed && isMediumCharPartial
      ? `translate(50 50) scale(${CHAR_MEDIUM_ZOOM_SCALE}) translate(-50 -50)`
      : undefined;

  const rawBlurPx = isBlurScene
    ? getCgBlurPx(difficulty, 0, diffMeta.maxHints, effectiveRevealed)
    : 0;
  // Cap live blur filter intensity on Lite/mobile devices to avoid GPU overheating & frame drops
  const blurPx = perfProfile.enableHeavyBlurFilter ? rawBlurPx : Math.min(rawBlurPx, 8);

  const maskId = `quiz_char_mask_${question.id.replace(/[^a-zA-Z0-9_-]/g, '')}_${roundSeed}`;
  const cellSize = 100 / gridSize;
  const maxStaggerMs = 420;
  const badgeSurfaceCls =
    'bg-slate-100 dark:bg-slate-800/90 border border-slate-200 dark:border-slate-700/80';

  return (
    <div className="space-y-2">
      {/* Compact status strip ABOVE the visual stage so badges never cover the character or tiles */}
      <div className="flex flex-wrap items-center gap-1.5 px-0.5">
        <span className={`px-2 py-0.5 rounded-lg ${badgeSurfaceCls} text-slate-700 dark:text-slate-100 text-[10.5px] sm:text-[11px] font-semibold inline-flex items-center gap-1`}>
          <ModeIcon mode={question.mode} className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          <span>{getModeText(normalizedMode, siteLang).shortLabel}</span>
        </span>
        {revealAllUsed && !revealed && (
          <span className="px-2 py-0.5 rounded-lg bg-amber-500/90 text-slate-950 text-[10.5px] sm:text-[11px] font-bold inline-flex items-center gap-1">
            <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            <span>{t('เปิดทุกช่องแล้ว', 'All Tiles Revealed', '全パネル公開済み')}</span>
          </span>
        )}
        {showJigsawCount && !effectiveRevealed && (
          <span className={`px-2 py-0.5 rounded-lg ${badgeSurfaceCls} text-emerald-700 dark:text-emerald-300 text-[10.5px] sm:text-[11px] font-num font-semibold`}>
            {gridSize}×{gridSize} • {t('เปิด', 'Open', '公開')} {revealedTileCount}/{revealableCount}
            {isCharMode && !isHardCharHidden && skippedTransparentCount > 0 ? (
              <span className="hidden sm:inline">
                {t(
                  ` (ข้ามช่องใส ${skippedTransparentCount})`,
                  ` (skipped ${skippedTransparentCount} blank)`,
                  ` (透過 ${skippedTransparentCount} 省略)`
                )}
              </span>
            ) : null}
          </span>
        )}
        {isCharMode && !effectiveRevealed && (
          <span className={`px-2 py-0.5 rounded-lg ${badgeSurfaceCls} text-fuchsia-700 dark:text-fuchsia-300 text-[10.5px] sm:text-[11px] font-semibold`}>
            {isEasyCharFull
              ? t('เงาดำเต็มตัว', 'Full Silhouette', 'フルシルエット')
              : isMediumCharPartial
                ? t('เงาดำบางส่วน • ซูม', 'Partial • Zoom', '一部影・ズーム')
                : t('กล่องปริศนา (ซ่อนเงา)', 'Mystery Box', 'ミステリー枠')}
          </span>
        )}
        {isBlurScene && !effectiveRevealed && (
          <span className={`px-2 py-0.5 rounded-lg ${badgeSurfaceCls} text-amber-700 dark:text-amber-300 text-[10.5px] sm:text-[11px] font-semibold`}>
            {t(`เบลอ ${blurPx}px`, `Blur ${blurPx}px`, `ぼかし ${blurPx}px`)}
          </span>
        )}
      </div>

      <div
        className={`relative w-full h-[210px] sm:h-[268px] rounded-2xl overflow-hidden border flex items-center justify-center ${
          perfProfile.enableGlow ? 'quiz-stage-glow-high border-emerald-400/35' : 'quiz-stage-lite border-slate-200 dark:border-slate-700'
        } ${
          isCharMode && !effectiveRevealed
            ? isHardCharHidden
              ? 'bg-slate-950'
              : 'bg-slate-200'
            : 'bg-slate-900'
        }`}
      >
      {perfProfile.enableAmbientMotion && (
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 quiz-stage-ambient-layer z-0" />
      )}
      {!safeSrc || imgFailed ? (
        <div
          className="w-full h-full flex flex-col items-center justify-center text-slate-300/90 p-6 text-center gap-2.5 bg-slate-900"
          style={{
            backgroundImage:
              'radial-gradient(circle at 50% 42%, rgba(16,185,129,0.14), transparent 62%), linear-gradient(to right, rgba(148,163,184,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(148,163,184,0.08) 1px, transparent 1px)',
            backgroundSize: '100% 100%, 36px 36px, 36px 36px',
          }}
        >
          <HelpCircle className="w-9 h-9 text-emerald-400/70" />
          <div className="text-xs max-w-md leading-relaxed">
            {safeSrc
              ? 'ยังไม่พบภาพโจทย์นี้ในหน้าทดสอบ (บนเว็บจริงจะดึงจากโฟลเดอร์ images/ อัตโนมัติ)'
              : 'ข้อนี้ยังไม่ได้ใส่รูปภาพ'}
          </div>
        </div>
      ) : isCharMode ? (
        <>
          {/* Hidden image loader to trigger fallback gracefully if asset fails */}
          <img
            key={`preload_${question.id}`}
            src={safeSrc}
            alt=""
            className="hidden"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
          />
          {/* Pixel-aligned SVG Character Stage:
              - Easy (silhouette_full): full-body black silhouette background + progressive 2×2 color tiles
              - Medium (silhouette_partial): zoomed partial black silhouette + mystery tiles + progressive 4×4 color tiles
              - Hard (hidden_box): 100% hidden mystery boxes (ZERO silhouette outline) + progressive 6×6 character tiles */}
          <svg
            key={question.id}
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full p-2 sm:p-4 select-none overflow-hidden"
            role="img"
            aria-label="Quiz character challenge"
          >
            <defs>
              <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
                <rect x="0" y="0" width="100" height="100" fill="black" />
                {effectiveRevealed && <rect x="0" y="0" width="100" height="100" fill="white" />}
                {!effectiveRevealed &&
                  Array.from({ length: totalGridCells }, (_, idx) => {
                    if (!revealedSet.has(idx)) return null;
                    const row = Math.floor(idx / gridSize);
                    const col = idx % gridSize;
                    return (
                      <rect
                        key={idx}
                        x={col * cellSize}
                        y={row * cellSize}
                        width={cellSize + 0.15}
                        height={cellSize + 0.15}
                        fill="white"
                      />
                    );
                  })}
              </mask>
            </defs>

            {effectiveRevealed ? (
              <image
                href={safeSrc}
                x="0"
                y="0"
                width="100"
                height="100"
                preserveAspectRatio="xMidYMid meet"
              />
            ) : isHardCharHidden ? (
              <>
                {/* Hard mode: light backdrop drawn ONLY inside opened cells so transparent edges stay crisp */}
                {revealedTileCount > 0 &&
                  Array.from({ length: totalGridCells }, (_, idx) => {
                    if (!revealedSet.has(idx)) return null;
                    const row = Math.floor(idx / gridSize);
                    const col = idx % gridSize;
                    return (
                      <rect
                        key={`bg_open_${idx}`}
                        x={col * cellSize}
                        y={row * cellSize}
                        width={cellSize + 0.15}
                        height={cellSize + 0.15}
                        fill="#e2e8f0"
                      />
                    );
                  })}

                {/* Hard mode: NEVER render silhouette or unmasked image — only render inside opened mask cells */}
                {revealedTileCount > 0 && (
                  <g mask={`url(#${maskId})`}>
                    <image
                      href={safeSrc}
                      x="0"
                      y="0"
                      width="100"
                      height="100"
                      preserveAspectRatio="xMidYMid meet"
                    />
                  </g>
                )}

                {/* Hard mode: identical solid opaque mystery boxes over EVERY closed cell (no outline leak) */}
                <g>
                  {Array.from({ length: totalGridCells }, (_, idx) => {
                    if (revealedSet.has(idx)) return null;
                    const row = Math.floor(idx / gridSize);
                    const col = idx % gridSize;
                    return (
                      <g key={`box_${idx}`}>
                        <rect
                          x={col * cellSize}
                          y={row * cellSize}
                          width={cellSize + 0.15}
                          height={cellSize + 0.15}
                          fill="#0f172a"
                        />
                        <text
                          x={col * cellSize + cellSize / 2}
                          y={row * cellSize + cellSize / 2}
                          textAnchor="middle"
                          dominantBaseline="central"
                          fill="rgba(148,163,184,0.34)"
                          fontSize="5.2"
                          fontWeight="700"
                          className="select-none pointer-events-none"
                        >
                          ?
                        </text>
                      </g>
                    );
                  })}
                </g>
              </>
            ) : (
              <>
                {/* Easy (full silhouette) & Medium (zoomed partial silhouette): base pure black silhouette */}
                <g transform={charZoomTransform}>
                  <image
                    href={safeSrc}
                    x="0"
                    y="0"
                    width="100"
                    height="100"
                    preserveAspectRatio="xMidYMid meet"
                    style={{ filter: 'brightness(0) saturate(0)' }}
                  />
                </g>

                {/* Medium mode: cover ~50% of closed cells with opaque mystery boxes so silhouette is partial */}
                {isMediumCharPartial && (
                  <g>
                    {Array.from({ length: totalGridCells }, (_, idx) => {
                      if (revealedSet.has(idx) || !mediumHiddenSilhouetteSet.has(idx)) return null;
                      const row = Math.floor(idx / gridSize);
                      const col = idx % gridSize;
                      return (
                        <g key={`med_box_${idx}`}>
                          <rect
                            x={col * cellSize}
                            y={row * cellSize}
                            width={cellSize + 0.15}
                            height={cellSize + 0.15}
                            fill="#0f172a"
                          />
                          <text
                            x={col * cellSize + cellSize / 2}
                            y={row * cellSize + cellSize / 2}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill="rgba(148,163,184,0.36)"
                            fontSize="6.5"
                            fontWeight="700"
                            className="select-none pointer-events-none"
                          >
                            ?
                          </text>
                        </g>
                      );
                    })}
                  </g>
                )}

                {/* Full-color sprite revealed strictly inside opened jigsaw cells (mask stays in 0..100 grid coords) */}
                {revealedTileCount > 0 && (
                  <g mask={`url(#${maskId})`}>
                    <g transform={charZoomTransform}>
                      <image
                        href={safeSrc}
                        x="0"
                        y="0"
                        width="100"
                        height="100"
                        preserveAspectRatio="xMidYMid meet"
                      />
                    </g>
                  </g>
                )}
              </>
            )}

            {/* Grid borders: completely uniform on closed cells in Medium/Hard so empty vs active cells NEVER leak shape */}
            {!effectiveRevealed && (
              <g pointerEvents="none">
                {Array.from({ length: totalGridCells }, (_, idx) => {
                  const row = Math.floor(idx / gridSize);
                  const col = idx % gridSize;
                  const isActive = activePool.includes(idx);
                  const isOpen = revealedSet.has(idx);
                  const strokeColor = isOpen
                    ? 'rgba(16,185,129,0.75)'
                    : isHardCharHidden
                      ? 'rgba(71,85,105,0.45)'
                      : isMediumCharPartial
                        ? 'rgba(100,116,139,0.32)'
                        : isActive
                          ? 'rgba(100,116,139,0.36)'
                          : 'rgba(148,163,184,0.16)';
                  return (
                    <rect
                      key={`g_${idx}`}
                      x={col * cellSize}
                      y={row * cellSize}
                      width={cellSize}
                      height={cellSize}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isOpen ? '0.65' : '0.35'}
                    />
                  );
                })}
              </g>
            )}
          </svg>
          {/* Subtle tile reveal glint / domino wave overlay (GPU transform/opacity only) */}
          {!perfProfile.reducedMotion && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 p-2 sm:p-4 grid"
              style={{
                gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: totalGridCells }, (_, idx) => {
                const isOpen = revealedSet.has(idx) || effectiveRevealed;
                if (!isOpen) return <div key={`glint_c_${idx}`} />;
                const order = revealOrderMap.get(idx) ?? idx;
                const delay = revealAllUsed && !revealed
                  ? Math.min(maxStaggerMs, order * perfProfile.dominoStaggerMs)
                  : 0;
                return (
                  <div
                    key={`glint_open_${questionKey}_${idx}_${revealAllUsed ? 'all' : 'step'}`}
                    className="bg-emerald-200/45 dark:bg-emerald-300/35 quiz-tile-glint"
                    style={delay > 0 ? { animationDelay: `${delay}ms` } : undefined}
                  />
                );
              })}
            </div>
          )}
        </>
      ) : (
        <>
          <img
            key={question.id}
            src={safeSrc}
            alt="Quiz challenge"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover select-none transition-[transform,opacity] duration-500"
            style={
              isBlurScene
                ? {
                    filter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
                    transform: blurPx > 0 ? 'scale(1.08)' : 'scale(1)',
                  }
                : undefined
            }
          />

          {/* Progressive Jigsaw Grid Cover Mask for Background & Event CG (Grid mode, domino flip on reveal-all) */}
          {useGridMask && (!effectiveRevealed || (revealAllUsed && !revealed && !perfProfile.reducedMotion)) && (
            <div
              className={`absolute inset-0 grid ${effectiveRevealed ? 'pointer-events-none' : ''}`}
              style={{
                gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: totalGridCells }, (_, idx) => {
                const isOpen = revealedSet.has(idx) || effectiveRevealed;
                const order = revealOrderMap.get(idx) ?? idx;
                const dominoDelay = revealAllUsed && !revealed
                  ? Math.min(maxStaggerMs, order * perfProfile.dominoStaggerMs)
                  : 0;
                return (
                  <div
                    key={`bg_tile_${idx}_${revealAllUsed ? 'all' : 'step'}`}
                    className={`border border-slate-700/45 flex items-center justify-center relative overflow-hidden ${
                      isOpen
                        ? revealAllUsed && !revealed && !perfProfile.reducedMotion
                          ? 'bg-slate-950/90 text-emerald-300 quiz-domino-flip pointer-events-none'
                          : perfProfile.reducedMotion
                            ? 'opacity-0 pointer-events-none'
                            : 'bg-emerald-300/35 quiz-tile-glint pointer-events-none'
                        : 'bg-slate-950/95 text-slate-500'
                    }`}
                    style={dominoDelay > 0 ? { animationDelay: `${dominoDelay}ms` } : undefined}
                  >
                    {!isOpen && gridSize <= 4 && (
                      <span className="font-num text-[11px] font-bold opacity-50">?</span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Impact Overlays: Wrong Answer / Time Out / Reveal All Burst */}
      {impactEffect === 'wrong' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden z-20">
          <div className="absolute inset-0 bg-rose-600/35 border-4 border-rose-500 rounded-2xl quiz-flash-fade" />
          <div className="relative quiz-stamp-pop px-5 py-2.5 rounded-2xl bg-rose-600/95 text-white font-display font-extrabold text-xl sm:text-2xl shadow-2xl border-2 border-rose-200 flex items-center gap-2">
            <XCircle className="w-7 h-7" />
            <span>{t('ตอบผิด!', 'Wrong!', '不正解！')}</span>
          </div>
        </div>
      )}
      {impactEffect === 'timeout' && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden z-20">
          <div className="absolute inset-0 bg-amber-600/35 border-4 border-amber-400 rounded-2xl quiz-flash-fade" />
          <div className="relative quiz-stamp-pop px-5 py-2.5 rounded-2xl bg-amber-600/95 text-white font-display font-extrabold text-xl sm:text-2xl shadow-2xl border-2 border-amber-200 flex items-center gap-2">
            <Clock className="w-7 h-7" />
            <span>{t('หมดเวลา!', "Time's Up!", '時間切れ！')}</span>
          </div>
        </div>
      )}
      {impactEffect === 'reveal_all' && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-400/30 via-amber-300/30 to-sky-400/25 border-2 border-amber-300 rounded-2xl quiz-reveal-burst" />
        </div>
      )}

      </div>
    </div>
  );
}

export function QuizPage() {
  const {
    currentUser,
    myUserRecord,
    quizQuestions,
    quizLeaderboard,
    quizTop3Map,
    myQuizRank,
    quizCrystalToday,
    quizSettings,
    dailyQuizDoneDate,
    markDailyQuizCompleted,
    quizTestMode,
    setQuizTestMode,
    submitQuizScore,
    claimQuizCrystalReward,
    submitQuizReport,
    adminSaveQuizSettings,
    openAdminEditor,
    openLoginInfo,
    openLoginGate,
    showToast,
    soundOn,
    bgmVolume,
    siteLang,
  } = useApp();

  const t = (th: string, en: string, ja: string) => pickLang(siteLang, { th, en, ja });

  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const isMaintenance = quizSettings.maintenanceMode;
  const isTestActive = isAdmin && quizTestMode;
  const quizOpen = quizSettings.enabled && !isMaintenance;
  const todayKey = getBangkokDateKey();
  const isDailyDoneToday = !isTestActive && dailyQuizDoneDate === todayKey;

  const myEndlessBest = useMemo(() => {
    if (!currentUser?.id) return null;
    const runs = quizLeaderboard.filter(
      (e) => e.uid === currentUser.id && e.challengeMode === 'all_mix'
    );
    if (runs.length === 0) return null;
    const bestScore = Math.max(...runs.map((r) => r.totalScore));
    const bestCorrect = Math.max(...runs.map((r) => r.correctCount));
    return { bestScore, bestCorrect };
  }, [currentUser?.id, quizLeaderboard]);

  const [view, setView] = useState<ViewMode>('lobby');

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
    return () => window.cancelAnimationFrame(raf);
  }, [view]);
  const [selectedGameIds, setSelectedGameIds] = useState<string[]>([]);
  const [selectedMode, setSelectedMode] = useState<'all' | ActiveQuizMode>('all');
  const [selectedDiff, setSelectedDiff] = useState<QuizDifficulty>('medium');
  const [roundCount, setRoundCount] = useState<QuizRoundCountOption>(
    QUIZ_DIFFICULTY_META.medium.recommendedQuestions as QuizRoundCountOption
  );
  const [lbSearch, setLbSearch] = useState('');
  const [tickSfxEnabled, setTickSfxEnabled] = useState(true);
  const [minigameBgmEnabled, setMinigameBgmEnabled] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);
  const [perfPref, setPerfPref] = useState<QuizPerfPreference>(() => loadQuizPerfPreference());
  const [perfCaps, setPerfCaps] = useState(() => readBrowserPerfCapabilities());
  const [pageHidden, setPageHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [confettiKey, setConfettiKey] = useState(0);
  const [floatingScore, setFloatingScore] = useState<{ key: number; text: string } | null>(null);
  const floatScoreTimerRef = useRef<number | null>(null);
  const wasGlobalBgmOnRef = useRef(false);
  const soundOnRef = useRef(soundOn);

  const perfProfile = useMemo(
    () => buildQuizPerfProfile(perfPref, perfCaps),
    [perfPref, perfCaps]
  );

  const cyclePerfPref = () => {
    audioEngine.playQuizSelect();
    const next: QuizPerfPreference = perfPref === 'auto' ? 'lite' : perfPref === 'lite' ? 'high' : 'auto';
    setPerfPref(next);
    saveQuizPerfPreference(next);
    const label =
      next === 'auto'
        ? t(
            `อัตโนมัติ (${buildQuizPerfProfile('auto', perfCaps).label})`,
            `Auto (${buildQuizPerfProfile('auto', perfCaps).label})`,
            `自動 (${buildQuizPerfProfile('auto', perfCaps).label})`
          )
        : next === 'lite'
          ? t('โหมดเบา (Lite / ประหยัดแบต)', 'Lite Mode (Battery Saver)', '軽量モード (省電力)')
          : t('โหมดจัดเต็ม (High)', 'High Mode (Full FX)', '高画質モード (Full FX)');
    showToast(t(`ปรับโหมดเอฟเฟกต์เป็น: ${label}`, `Effects mode set to: ${label}`, `演出モードを変更: ${label}`));
  };

  // Active game state
  const [activeChallengeMode, setActiveChallengeMode] = useState<QuizChallengeMode>('all_mix');
  const [deck, setDeck] = useState<QuizQuestion[]>([]);
  const [roundSeed, setRoundSeed] = useState(0);
  const [qIdx, setQIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUIZ_DIFFICULTY_META.medium.defaultTimeSec);
  const [roundTimeLimit, setRoundTimeLimit] = useState(QUIZ_DIFFICULTY_META.medium.defaultTimeSec);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [hintMessages, setHintMessages] = useState<string[]>([]);
  const [bonusTilesFromHint, setBonusTilesFromHint] = useState(0);
  const [audioBonusSec, setAudioBonusSec] = useState(0);
  const [eliminatedChoices, setEliminatedChoices] = useState<number[]>([]);
  const [recentlyEliminatedIdx, setRecentlyEliminatedIdx] = useState<number | null>(null);
  const [revealAllUsed, setRevealAllUsed] = useState(false);
  const [impactEffect, setImpactEffect] = useState<'none' | 'wrong' | 'timeout' | 'reveal_all'>('none');
  const impactTimerRef = useRef<number | null>(null);
  const elimAnimTimerRef = useRef<number | null>(null);
  const [opaqueScan, setOpaqueScan] = useState<{ key: string; cells: OpaqueCellInfo[] }>({
    key: '',
    cells: [],
  });
  const [streakCount, setStreakCount] = useState(0);
  const [maxStreak, setMaxStreak] = useState(0);
  const [livesRemaining, setLivesRemaining] = useState(QUIZ_MAX_LIVES);
  const [answered, setAnswered] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [lastSkipped, setLastSkipped] = useState(false);
  const [lastScoreInfo, setLastScoreInfo] = useState<ReturnType<typeof calculateQuizScore> | null>(null);
  const [records, setRecords] = useState<RoundRecord[]>([]);
  const [powerUps, setPowerUps] = useState<QuizPowerUpInventory>({ ...EMPTY_POWERUP_INVENTORY });
  const [freezeLeftSec, setFreezeLeftSec] = useState(0);
  const [freezeUsedThisQuestion, setFreezeUsedThisQuestion] = useState(false);
  const [lastDroppedPowerUps, setLastDroppedPowerUps] = useState<QuizPowerUpType[]>([]);
  const [powerUpPopup, setPowerUpPopup] = useState<QuizPowerUpType[]>([]);
  const [powerUpFeedback, setPowerUpFeedback] = useState('');
  const [autoSaveStatus, setAutoSaveStatus] = useState<
    | { kind: 'idle' }
    | { kind: 'saved_new_best'; prevBest: number; score: number }
    | { kind: 'saved_first'; score: number }
    | { kind: 'not_best'; best: number; score: number }
    | { kind: 'no_correct' }
    | { kind: 'guest_prompt'; score: number }
    | { kind: 'practice_mode' }
  >({ kind: 'idle' });
  const [roundCrystalReward, setRoundCrystalReward] = useState<QuizCrystalRewardResult | null>(null);
  const crystalClaimedForRoundRef = useRef(false);
  const autoSavedForRoundRef = useRef(false);
  const roundStartEndlessBestRef = useRef(0);
  const dailyWasFirstClearRef = useRef(false);
  const roundFinishedNaturallyRef = useRef(false);

  const timeLeftRef = useRef(timeLeft);
  const freezeLeftRef = useRef(0);
  const popupTimerRef = useRef<number | null>(null);
  const minigameBgmRef = useRef<HTMLAudioElement | null>(null);
  const tickBeatRef = useRef(true);
  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);
  useEffect(() => {
    freezeLeftRef.current = freezeLeftSec;
  }, [freezeLeftSec]);
  useEffect(() => {
    if (typeof window === 'undefined') return;
    let resizeTimer: number | null = null;
    const syncCaps = () => setPerfCaps(readBrowserPerfCapabilities());
    const onResize = () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(syncCaps, 180);
    };
    let reducedMq: MediaQueryList | null = null;
    try {
      reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');
      reducedMq.addEventListener?.('change', syncCaps);
    } catch {
      // ignore
    }
    const onVisibility = () => {
      const hidden = document.hidden;
      setPageHidden(hidden);
      if (hidden) {
        audioEngine.suspend();
        if (minigameBgmRef.current) {
          try {
            minigameBgmRef.current.pause();
          } catch {
            // ignore
          }
        }
      } else {
        audioEngine.resume();
      }
    };
    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      if (resizeTimer !== null) window.clearTimeout(resizeTimer);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
      try {
        reducedMq?.removeEventListener?.('change', syncCaps);
      } catch {
        // ignore
      }
    };
  }, []);

  useEffect(() => {
    soundOnRef.current = soundOn;
  }, [soundOn]);

  useEffect(() => {
    return () => {
      if (popupTimerRef.current !== null) window.clearTimeout(popupTimerRef.current);
      if (impactTimerRef.current !== null) window.clearTimeout(impactTimerRef.current);
      if (elimAnimTimerRef.current !== null) window.clearTimeout(elimAnimTimerRef.current);
      if (floatScoreTimerRef.current !== null) window.clearTimeout(floatScoreTimerRef.current);
      if (minigameBgmRef.current) {
        minigameBgmRef.current.pause();
        minigameBgmRef.current = null;
      }
      if (wasGlobalBgmOnRef.current && soundOnRef.current) {
        wasGlobalBgmOnRef.current = false;
        audioEngine.playBgm();
      }
    };
  }, []);

  const currentQuestion = deck[qIdx] || null;
  const diffMeta = QUIZ_DIFFICULTY_META[selectedDiff];

  // Count how many questions belong to each normalized active mode (legacy cg -> background)
  const modeCounts = useMemo(() => {
    const map: Record<ActiveQuizMode, number> = {
      character: 0,
      audio: 0,
      background: 0,
    };
    for (const q of quizQuestions) {
      map[normalizeQuizMode(q.mode)] += 1;
    }
    return map;
  }, [quizQuestions]);

  // Game filter counts apply strictly to VN Character mode
  const charGameCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const q of quizQuestions) {
      if (normalizeQuizMode(q.mode) !== 'character' || !q.gameId) continue;
      map[q.gameId] = (map[q.gameId] || 0) + 1;
    }
    return map;
  }, [quizQuestions]);

  // Effective challenge mode: 'all' = All-Mix Endless (×1.3), single mode = standard finite deck (×1.0)
  const effectiveChallengeMode: QuizChallengeMode =
    selectedMode === 'all' ? 'all_mix' : 'selected_games';

  const availablePool = useMemo(() => {
    if (selectedMode === 'all') return quizQuestions;
    const byMode = quizQuestions.filter((q) => normalizeQuizMode(q.mode) === selectedMode);
    if (selectedMode === 'character' && selectedGameIds.length > 0) {
      return byMode.filter((q) => q.gameId && selectedGameIds.includes(q.gameId));
    }
    return byMode;
  }, [quizQuestions, selectedMode, selectedGameIds]);

  const toggleGameSelection = (gameId: string) => {
    audioEngine.playClick();
    setSelectedGameIds((prev) =>
      prev.includes(gameId) ? prev.filter((id) => id !== gameId) : [...prev, gameId]
    );
  };

  const currentScanKey =
    currentQuestion && currentQuestion.mode === 'character'
      ? `${currentQuestion.id}_${currentQuestion.mediaUrl}_${diffMeta.gridSize}_${diffMeta.charSilhouetteMode}`
      : '';
  const opaqueCells = opaqueScan.key === currentScanKey ? opaqueScan.cells : [];
  const cellsReady = Boolean(currentScanKey) && opaqueScan.key === currentScanKey;

  // Scan transparent PNG/WebP character pixels via offscreen HTML5 Canvas to rank opaque density
  useEffect(() => {
    if (!currentQuestion || currentQuestion.mode !== 'character' || !currentScanKey) {
      return;
    }
    const safeSrc = sanitizeSafeImageSrc(currentQuestion.mediaUrl);
    let cancelled = false;
    const allCells: OpaqueCellInfo[] = Array.from({ length: diffMeta.tileCount }, (_, i) => ({
      index: i,
      opaqueRatio: 1,
    }));
    const charZoomScale = diffMeta.charSilhouetteMode === 'silhouette_partial' ? CHAR_MEDIUM_ZOOM_SCALE : 1;
    if (!safeSrc) {
      setOpaqueScan({ key: currentScanKey, cells: allCells });
      return;
    }
    scanCharacterOpaqueCells(safeSrc, diffMeta.gridSize, charZoomScale).then((cells) => {
      if (!cancelled) setOpaqueScan({ key: currentScanKey, cells });
    });
    return () => {
      cancelled = true;
    };
  }, [currentScanKey, currentQuestion?.mode, currentQuestion?.mediaUrl, diffMeta.gridSize, diffMeta.tileCount, diffMeta.charSilhouetteMode]);

  const triggerImpact = (effect: 'wrong' | 'timeout' | 'reveal_all', durationMs = 1150) => {
    if (impactTimerRef.current !== null) window.clearTimeout(impactTimerRef.current);
    setImpactEffect(effect);
    impactTimerRef.current = window.setTimeout(() => {
      setImpactEffect('none');
      impactTimerRef.current = null;
    }, durationMs);
  };

  const resetPerQuestionHelpers = () => {
    setHintsUsed(0);
    setHintMessages([]);
    setBonusTilesFromHint(0);
    setAudioBonusSec(0);
    setEliminatedChoices([]);
    setRecentlyEliminatedIdx(null);
    setRevealAllUsed(false);
    setImpactEffect('none');
    if (impactTimerRef.current !== null) {
      window.clearTimeout(impactTimerRef.current);
      impactTimerRef.current = null;
    }
    if (elimAnimTimerRef.current !== null) {
      window.clearTimeout(elimAnimTimerRef.current);
      elimAnimTimerRef.current = null;
    }
    setLastSkipped(false);
    freezeLeftRef.current = 0;
    setFreezeLeftSec(0);
    setFreezeUsedThisQuestion(false);
    setLastDroppedPowerUps([]);
    setPowerUpFeedback('');
    setConfettiKey(0);
    setFloatingScore(null);
    if (floatScoreTimerRef.current !== null) {
      window.clearTimeout(floatScoreTimerRef.current);
      floatScoreTimerRef.current = null;
    }
  };

  const canStart = (quizOpen || isTestActive) && availablePool.length > 0;

  const launchRound = (orderedDeck: QuizQuestion[], modeToRun: QuizChallengeMode, runDiff: QuizDifficulty) => {
    if (orderedDeck.length === 0) {
      showToast(t('ยังไม่มีโจทย์พร้อมเล่นในหมวดที่เลือกครับ', 'No questions available in this category yet.', 'このカテゴリにはまだ問題がありません。'));
      return;
    }
    const limitSec = QUIZ_DIFFICULTY_META[runDiff].defaultTimeSec;
    if (popupTimerRef.current !== null) {
      window.clearTimeout(popupTimerRef.current);
      popupTimerRef.current = null;
    }
    setSelectedDiff(runDiff);
    setActiveChallengeMode(modeToRun);
    setRoundSeed(Date.now());
    setDeck(orderedDeck);
    setQIdx(0);
    setPowerUps({ ...EMPTY_POWERUP_INVENTORY });
    setPowerUpPopup([]);
    resetPerQuestionHelpers();
    setStreakCount(0);
    setMaxStreak(0);
    setLivesRemaining(QUIZ_MAX_LIVES);
    setAnswered(false);
    setSelectedChoice(null);
    setLastScoreInfo(null);
    setRecords([]);
    setAutoSaveStatus({ kind: 'idle' });
    setRoundCrystalReward(null);
    crystalClaimedForRoundRef.current = false;
    autoSavedForRoundRef.current = false;
    roundStartEndlessBestRef.current = myEndlessBest?.bestScore ?? 0;
    dailyWasFirstClearRef.current = modeToRun === 'daily' && !isDailyDoneToday;
    roundFinishedNaturallyRef.current = false;
    setReportOpen(false);
    setRoundTimeLimit(limitSec);
    setTimeLeft(limitSec);
    tickBeatRef.current = true;
    wasGlobalBgmOnRef.current = wasGlobalBgmOnRef.current || audioEngine.bgmEnabled;
    setView('playing');
  };

  const startGame = () => {
    if (!isTestActive) {
      if (isMaintenance) {
        showToast(quizSettings.maintenanceMessage || t('มินิเกมปิดปรับปรุงชั่วคราวครับ', 'Quiz is temporarily under maintenance.', 'ミニゲームは現在メンテナンス中です。'));
        return;
      }
      if (!quizSettings.enabled) {
        showToast(quizSettings.closedMessage || t('มินิเกมยังไม่เปิดให้เล่นครับ', 'Quiz is currently closed.', 'ミニゲームは現在準備中です。'));
        return;
      }
    }
    if (availablePool.length === 0) {
      showToast(t('ยังไม่มีโจทย์ในหมวดนี้ครับ', 'No questions available in this mode yet.', 'このモードにはまだ問題がありません。'));
      return;
    }
    audioEngine.unlock();
    audioEngine.playClick();
    const isAllMix = selectedMode === 'all';
    const deckCount = isAllMix ? Math.max(availablePool.length, 10) : roundCount;
    const allowedGames =
      selectedMode === 'character' && selectedGameIds.length > 0
        ? selectedGameIds
        : undefined;
    const ordered = buildRoundQuizDeck(
      availablePool,
      selectedDiff,
      deckCount,
      Math.random,
      quizSettings.answerPool,
      {
        gamePool: quizSettings.gamePool,
        characterPool: quizSettings.characterPool,
        allowedGameIds: allowedGames,
        allowRepeat: !isAllMix,
        enforceGameCooldown: shouldEnforceGameCooldown(selectedMode),
      }
    );
    launchRound(ordered, effectiveChallengeMode, selectedDiff);
  };

  const startDailyQuiz = () => {
    if (!isTestActive) {
      if (isMaintenance) {
        showToast(quizSettings.maintenanceMessage || t('มินิเกมปิดปรับปรุงชั่วคราวครับ', 'Quiz is temporarily under maintenance.', 'ミニゲームは現在メンテナンス中です。'));
        return;
      }
      if (!quizSettings.enabled) {
        showToast(quizSettings.closedMessage || t('มินิเกมยังไม่เปิดให้เล่นครับ', 'Quiz is currently closed.', 'ミニゲームは現在準備中です。'));
        return;
      }
      if (isDailyDoneToday) {
        showToast(t(
          'วันนี้คุณเล่น Daily Quiz ไปแล้ว กลับมาเล่นใหม่พรุ่งนี้นะครับ!',
          "You've already completed today's Daily Quiz. Come back tomorrow!",
          '本日のデイリークイズはプレイ済みです。また明日挑戦してください！'
        ));
        return;
      }
    }
    if (quizQuestions.length === 0) {
      showToast(t('ยังไม่มีโจทย์สำหรับ Daily Quiz ครับ', 'No questions available for Daily Quiz.', 'デイリークイズ用の問題がありません。'));
      return;
    }
    audioEngine.unlock();
    audioEngine.playClick();
    const dailyDeck = buildDailyQuizDeck(
      quizQuestions,
      todayKey,
      Math.min(DAILY_QUIZ_COUNT, Math.max(3, quizQuestions.length)),
      quizSettings.answerPool,
      quizSettings.gamePool,
      quizSettings.characterPool
    );
    launchRound(dailyDeck, 'daily', 'medium');
  };

  // Countdown timer while question is active (pauses cleanly during Freeze power-up & hidden tab)
  useEffect(() => {
    if (view !== 'playing' || answered || !currentQuestion || pageHidden) return;
    const timer = setInterval(() => {
      if (freezeLeftRef.current > 0) {
        const nextFreeze =
          freezeLeftRef.current <= 0.15 ? 0 : +(freezeLeftRef.current - 0.1).toFixed(1);
        freezeLeftRef.current = nextFreeze;
        setFreezeLeftSec(nextFreeze);
        return;
      }
      setTimeLeft((prev) => {
        if (prev <= 0.15) {
          clearInterval(timer);
          return 0;
        }
        return Math.max(0, +(prev - 0.1).toFixed(1));
      });
    }, 100);
    return () => clearInterval(timer);
  }, [view, answered, currentQuestion, pageHidden]);

  // Minigame background music (images/minigame_bgm.mp3) — pauses automatically on audio questions & hidden tab
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const shouldPlay =
      view === 'playing' &&
      !pageHidden &&
      minigameBgmEnabled &&
      soundOn &&
      currentQuestion !== null &&
      currentQuestion.mode !== 'audio';

    if (!shouldPlay) {
      if (minigameBgmRef.current) {
        try {
          minigameBgmRef.current.pause();
        } catch {
          // ignore
        }
      }
      // Restore global BGM smoothly when leaving active gameplay
      if (view !== 'playing' && wasGlobalBgmOnRef.current && soundOn && !pageHidden) {
        wasGlobalBgmOnRef.current = false;
        audioEngine.playBgm();
      }
      return;
    }

    audioEngine.stopBgm();
    if (!minigameBgmRef.current) {
      const el = new Audio(MINIGAME_BGM_SRC);
      el.loop = true;
      el.preload = 'auto';
      minigameBgmRef.current = el;
    }
    const el = minigameBgmRef.current;
    el.volume = Math.min(1, Math.max(0.05, bgmVolume));
    if (el.paused) {
      el.play().catch(() => {
        // Ignore missing file or browser autoplay block gracefully
      });
    }
  }, [view, pageHidden, minigameBgmEnabled, soundOn, bgmVolume, currentQuestion]);

  // Web Audio API Tick-Tock countdown SFX (pauses during Freeze & hidden tab, accelerates in final 5s and 3s)
  useEffect(() => {
    if (view !== 'playing' || answered || !tickSfxEnabled || !currentQuestion || pageHidden) return;
    let cancelled = false;
    let timeoutId: number | null = null;

    const scheduleTick = () => {
      if (cancelled) return;
      if (freezeLeftRef.current > 0) {
        timeoutId = window.setTimeout(scheduleTick, 200);
        return;
      }
      const t = timeLeftRef.current;
      if (t <= 0) return;
      audioEngine.playQuizTick(tickBeatRef.current, t <= 5, t <= 3);
      tickBeatRef.current = !tickBeatRef.current;
      timeoutId = window.setTimeout(scheduleTick, getTickIntervalMs(t));
    };

    scheduleTick();
    return () => {
      cancelled = true;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
    };
  }, [view, answered, tickSfxEnabled, currentQuestion?.id, pageHidden]);

  // Auto-submit when time hits 0
  useEffect(() => {
    if (view === 'playing' && !answered && currentQuestion && timeLeft === 0) {
      handleAnswer(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, view, answered, currentQuestion]);

  const handleAnswer = (choiceIdx: number | null, skipped = false) => {
    if (answered || !currentQuestion) return;
    const isCorrect = !skipped && choiceIdx !== null && choiceIdx === currentQuestion.correctIndex;
    const isTimeout = !skipped && choiceIdx === null;
    const nextStreak = isCorrect ? streakCount + 1 : 0;
    const limit = roundTimeLimit;
    const timeUsed = Math.max(0.1, +(limit - timeLeft).toFixed(1));
    const centralBaseScore = getCentralBaseScoreForMode(currentQuestion.mode);
    const revealAllPenalty = revealAllUsed
      ? getRevealAllPenaltyPoints(centralBaseScore, quizSettings.hintPenaltyPoints)
      : 0;
    const scoreInfo = calculateQuizScore({
      isCorrect,
      baseScore: centralBaseScore,
      difficulty: selectedDiff,
      timeLeftSec: timeLeft,
      timeLimitSec: limit,
      hintsUsed,
      maxHints: diffMeta.maxHints,
      hintPenaltyPoints: quizSettings.hintPenaltyPoints,
      extraPenaltyPoints: revealAllPenalty,
      challengeMode: activeChallengeMode,
      streakCount: isCorrect ? nextStreak : 0,
    });

    freezeLeftRef.current = 0;
    setFreezeLeftSec(0);
    setStreakCount(nextStreak);
    if (nextStreak > maxStreak) setMaxStreak(nextStreak);
    if (!isCorrect) {
      setLivesRemaining((prev) => Math.max(0, prev - 1));
    }
    setLastSkipped(skipped);
    setAnswered(true);
    setSelectedChoice(skipped ? null : choiceIdx);
    setLastScoreInfo(scoreInfo);

    if (isCorrect && activeChallengeMode === 'all_mix') {
      const { nextInventory, dropped } = rollPowerUpDropsForStreak(nextStreak, powerUps);
      if (dropped.length > 0) {
        setPowerUps(nextInventory);
        setLastDroppedPowerUps(dropped);
        setPowerUpPopup(dropped);
        if (popupTimerRef.current !== null) window.clearTimeout(popupTimerRef.current);
        popupTimerRef.current = window.setTimeout(() => {
          setPowerUpPopup([]);
          popupTimerRef.current = null;
        }, 3000);
      } else {
        setLastDroppedPowerUps([]);
      }
    } else {
      setLastDroppedPowerUps([]);
    }

    setRecords((prev) => [
      ...prev,
      {
        question: currentQuestion,
        selectedIndex: skipped ? null : choiceIdx,
        isCorrect,
        skipped,
        timeUsedSec: timeUsed,
        hintsUsed: hintsUsed + (revealAllUsed ? 1 : 0),
        hintPenaltyApplied: scoreInfo.hintPenaltyApplied,
        scoreEarned: scoreInfo.total,
      },
    ]);

    if (isCorrect) {
      audioEngine.playQuizCorrect(nextStreak);
      setConfettiKey((k) => k + 1);
      const floatKey = Date.now();
      setFloatingScore({
        key: floatKey,
        text: t(`+${scoreInfo.total.toLocaleString()} แต้ม!`, `+${scoreInfo.total.toLocaleString()} pts!`, `+${scoreInfo.total.toLocaleString()} 点！`),
      });
      if (floatScoreTimerRef.current !== null) window.clearTimeout(floatScoreTimerRef.current);
      floatScoreTimerRef.current = window.setTimeout(() => {
        setFloatingScore(null);
        floatScoreTimerRef.current = null;
      }, 1200);
    } else if (isTimeout) {
      audioEngine.playQuizTimeout();
      triggerImpact('timeout', 1200);
    } else if (!skipped) {
      audioEngine.playQuizWrong();
      triggerImpact('wrong', 1200);
    } else {
      audioEngine.playQuizSelect();
    }
  };

  const handleSkipQuestion = () => {
    if (answered || !currentQuestion) return;
    handleAnswer(null, true);
  };

  const wrongCandidatesForHint = currentQuestion
    ? currentQuestion.choices
        .map((_, i) => i)
        .filter((i) => i !== currentQuestion.correctIndex && !eliminatedChoices.includes(i))
    : [];
  const hintsSpent = hintsUsed + (revealAllUsed ? 1 : 0);
  const hintsRemaining = Math.max(0, diffMeta.maxHints - hintsSpent);
  const remainingLockSlots = Math.max(0, wrongCandidatesForHint.length - 1);
  const remainingLockHints = Math.min(hintsRemaining, remainingLockSlots);
  const canLockWrongChoice =
    !answered && Boolean(currentQuestion) && hintsRemaining > 0 && remainingLockSlots > 0;
  const activeCentralBaseScore = currentQuestion
    ? getCentralBaseScoreForMode(currentQuestion.mode)
    : 100;
  const revealAllPenaltyPoints = currentQuestion
    ? getRevealAllPenaltyPoints(activeCentralBaseScore, quizSettings.hintPenaltyPoints)
    : 50;
  const canRevealAllHint =
    !answered && Boolean(currentQuestion) && !revealAllUsed && hintsRemaining > 0;

  const handleLockWrongChoice = () => {
    if (!canLockWrongChoice || !currentQuestion) return;
    const dropIdx = shuffleArray(wrongCandidatesForHint)[0];
    const droppedLabel = String.fromCharCode(65 + dropIdx);
    audioEngine.playQuizEliminate();
    setEliminatedChoices((prev) => [...prev, dropIdx]);
    setRecentlyEliminatedIdx(dropIdx);
    if (elimAnimTimerRef.current !== null) window.clearTimeout(elimAnimTimerRef.current);
    elimAnimTimerRef.current = window.setTimeout(() => {
      setRecentlyEliminatedIdx(null);
      elimAnimTimerRef.current = null;
    }, 650);
    setHintsUsed((h) => h + 1);
    setHintMessages((prev) => [
      ...prev,
      t(
        `ล็อคตัดตัวเลือกผิดข้อ ${droppedLabel} ออกแล้ว (-${quizSettings.hintPenaltyPoints} แต้ม)`,
        `Locked out wrong choice ${droppedLabel} (-${quizSettings.hintPenaltyPoints} pts)`,
        `不正解の選択肢 ${droppedLabel} を除外しました (-${quizSettings.hintPenaltyPoints} 点)`
      ),
    ]);
  };

  const handleRevealAllHint = () => {
    if (!canRevealAllHint || !currentQuestion) return;
    audioEngine.playQuizRevealAll();
    setRevealAllUsed(true);
    triggerImpact('reveal_all', 750);
    if (currentQuestion.mode === 'audio') {
      setAudioBonusSec((s) => Math.max(s, 12));
      setHintMessages((prev) => [
        ...prev,
        t(
          `เปิดฟังเสียงยาวเต็มท่อนแล้ว (-${revealAllPenaltyPoints} แต้ม)`,
          `Full audio clip unlocked (-${revealAllPenaltyPoints} pts)`,
          `フル音声再生を解放しました (-${revealAllPenaltyPoints} 点)`
        ),
      ]);
    } else {
      setHintMessages((prev) => [
        ...prev,
        t(
          `เปิดทุกช่องให้ดูทั้งหมดแล้ว! (-${revealAllPenaltyPoints} แต้ม)`,
          `All tiles revealed! (-${revealAllPenaltyPoints} pts)`,
          `すべてのパネルを公開しました！ (-${revealAllPenaltyPoints} 点)`
        ),
      ]);
    }
  };

  // Power-ups (Endless mode only — zero score penalty!)
  const activePoolLenForPowerUp =
    currentQuestion && currentQuestion.mode === 'character' && opaqueCells.length > 0
      ? opaqueCells.length
      : diffMeta.tileCount;
  const elapsedForPowerUp = Math.max(0, +(roundTimeLimit - timeLeft).toFixed(2));
  const currentOpenForPowerUp = currentQuestion
    ? getProgressiveRevealedTileCount({
        totalTiles: activePoolLenForPowerUp,
        difficulty: selectedDiff,
        elapsedSec: elapsedForPowerUp,
        timeLimitSec: roundTimeLimit,
        hintsUsed,
        bonusTilesFromHint,
        maxHints: diffMeta.maxHints,
        revealed: false,
        isCharacterMode: currentQuestion.mode === 'character',
      })
    : 0;
  const wrongChoicesRemaining = currentQuestion
    ? currentQuestion.choices
        .map((_, i) => i)
        .filter((i) => i !== currentQuestion.correctIndex && !eliminatedChoices.includes(i))
    : [];
  const visibleChoicesCount = currentQuestion
    ? currentQuestion.choices.length - eliminatedChoices.length
    : 0;
  const cutCountAvailable = getCutEliminationCount(visibleChoicesCount);
  const canUseRevealPowerUp =
    Boolean(currentQuestion) &&
    !answered &&
    powerUps.reveal > 0 &&
    (currentQuestion?.mode === 'audio' ||
      (!(
        normalizeQuizMode(currentQuestion?.mode) === 'background' &&
        currentQuestion?.revealStyle === 'blur'
      ) &&
        currentOpenForPowerUp < activePoolLenForPowerUp));
  const canUseCutPowerUp =
    Boolean(currentQuestion) &&
    !answered &&
    powerUps.cut > 0 &&
    cutCountAvailable > 0 &&
    wrongChoicesRemaining.length > 0;
  const canUseFreezePowerUp =
    Boolean(currentQuestion) &&
    !answered &&
    powerUps.freeze > 0 &&
    !freezeUsedThisQuestion &&
    freezeLeftSec <= 0;

  const handleUseRevealPowerUp = () => {
    if (!canUseRevealPowerUp || !currentQuestion) return;
    audioEngine.playQuizPowerUpReveal();
    setPowerUps((prev) => ({ ...prev, reveal: Math.max(0, prev.reveal - 1) }));
    if (currentQuestion.mode === 'audio') {
      setAudioBonusSec((s) => +(s + POWERUP_REVEAL_AUDIO_SEC).toFixed(1));
      setPowerUpFeedback(
        t(
          `🟢 ใช้เปิดภาพเพิ่ม: เพิ่มความยาวเสียง +${POWERUP_REVEAL_AUDIO_SEC} วิ (ไม่หักแต้ม)`,
          `🟢 Extra Reveal used: Audio +${POWERUP_REVEAL_AUDIO_SEC}s (no penalty)`,
          `🟢 追加オープン使用：音声 +${POWERUP_REVEAL_AUDIO_SEC}秒（減点なし）`
        )
      );
    } else {
      setBonusTilesFromHint((b) => b + POWERUP_REVEAL_TILES);
      setPowerUpFeedback(
        t(
          `🟢 ใช้เปิดภาพเพิ่ม: เปิดช่องจิ๊กซอว์เพิ่ม +${POWERUP_REVEAL_TILES} ช่อง (ไม่หักแต้ม)`,
          `🟢 Extra Reveal used: +${POWERUP_REVEAL_TILES} tiles opened (no penalty)`,
          `🟢 追加オープン使用：パネル +${POWERUP_REVEAL_TILES} 枚公開（減点なし）`
        )
      );
    }
  };

  const handleUseCutPowerUp = () => {
    if (!canUseCutPowerUp || !currentQuestion) return;
    const toDrop = Math.min(cutCountAvailable, wrongChoicesRemaining.length);
    if (toDrop <= 0) return;
    audioEngine.playQuizPowerUpCut();
    const picked = shuffleArray(wrongChoicesRemaining).slice(0, toDrop);
    setPowerUps((prev) => ({ ...prev, cut: Math.max(0, prev.cut - 1) }));
    setEliminatedChoices((prev) => [...prev, ...picked]);
    setPowerUpFeedback(
      t(
        `🟡 ใช้ตัดช้อยส์ผิด: ตัดตัวเลือกหลอกออก ${toDrop} ข้อ (ไม่หักแต้ม)`,
        `🟡 Cut Wrong used: Removed ${toDrop} wrong choice(s) (no penalty)`,
        `🟡 不正解カット使用：${toDrop}択除外（減点なし）`
      )
    );
  };

  const handleUseFreezePowerUp = () => {
    if (!canUseFreezePowerUp || !currentQuestion) return;
    audioEngine.playQuizPowerUpFreeze();
    setPowerUps((prev) => ({ ...prev, freeze: Math.max(0, prev.freeze - 1) }));
    setFreezeUsedThisQuestion(true);
    freezeLeftRef.current = POWERUP_FREEZE_SEC;
    setFreezeLeftSec(POWERUP_FREEZE_SEC);
    setPowerUpFeedback(
      t(
        `🟣 ใช้แช่เวลา: หยุดเวลาและการลดแต้ม ${POWERUP_FREEZE_SEC} วินาที!`,
        `🟣 Time Freeze used: Timer & decay paused for ${POWERUP_FREEZE_SEC}s!`,
        `🟣 時間停止使用：${POWERUP_FREEZE_SEC}秒間タイマーと減点を停止！`
      )
    );
  };

  const handleNext = () => {
    audioEngine.unlock();
    audioEngine.playClick();
    const outOfLives = livesRemaining <= 0;

    if (outOfLives) {
      setPowerUpPopup([]);
      roundFinishedNaturallyRef.current = true;
      if (activeChallengeMode === 'daily' && !isTestActive) {
        markDailyQuizCompleted(todayKey);
      }
      setView('summary');
      return;
    }

    if (activeChallengeMode === 'all_mix') {
      const nextTimeLimit = getEscalatedTimeLimitSec(diffMeta.defaultTimeSec, correctCount);
      const nextIdx = qIdx + 1;

      if (nextIdx >= deck.length) {
        const refillSource = availablePool.length > 0 ? availablePool : quizQuestions;
        const freshCycle = buildRoundQuizDeck(
          refillSource,
          selectedDiff,
          Math.max(1, refillSource.length),
          Math.random,
          quizSettings.answerPool,
          {
            gamePool: quizSettings.gamePool,
            characterPool: quizSettings.characterPool,
            allowRepeat: false,
            enforceGameCooldown: true,
            previousQuestionId: currentQuestion?.id,
            previousGameId: currentQuestion?.gameId,
          }
        );
        setDeck((prev) => [...prev, ...freshCycle]);
      }

      setQIdx(nextIdx);
      resetPerQuestionHelpers();
      setAnswered(false);
      setSelectedChoice(null);
      setLastScoreInfo(null);
      setRoundTimeLimit(nextTimeLimit);
      setTimeLeft(nextTimeLimit);
      tickBeatRef.current = true;
      return;
    }

    if (qIdx + 1 < deck.length) {
      const nextIdx = qIdx + 1;
      const limitSec = diffMeta.defaultTimeSec;
      setQIdx(nextIdx);
      resetPerQuestionHelpers();
      setAnswered(false);
      setSelectedChoice(null);
      setLastScoreInfo(null);
      setRoundTimeLimit(limitSec);
      setTimeLeft(limitSec);
      tickBeatRef.current = true;
    } else {
      roundFinishedNaturallyRef.current = true;
      if (activeChallengeMode === 'daily' && !isTestActive) {
        markDailyQuizCompleted(todayKey);
      }
      setView('summary');
    }
  };

  const baseTotalScore = records.reduce((s, r) => s + r.scoreEarned, 0);
  const totalTimeSec = +records.reduce((s, r) => s + r.timeUsedSec, 0).toFixed(1);
  const correctCount = records.filter((r) => r.isCorrect).length;
  const skippedCount = records.filter((r) => r.skipped).length;
  const mistakesCount = records.filter((r) => !r.isCorrect).length;
  const finishedAllFinite =
    activeChallengeMode !== 'all_mix' && deck.length > 0 && records.length >= deck.length;
  const roundScoreBonus = calculateRoundBonusScore({
    difficulty: selectedDiff,
    challengeMode: activeChallengeMode,
    correctCount,
    totalQuestions: deck.length,
    finishedAllQuestions: finishedAllFinite,
  });
  const totalScore = baseTotalScore + roundScoreBonus.totalBonus;
  const activePlayerName =
    myUserRecord.customName || currentUser?.name || t('ผู้เล่น BGT', 'BGT Player', 'BGTプレイヤー');

  // Auto-calculate & award BGT Crystals once when entering Summary
  useEffect(() => {
    if (view !== 'summary' || records.length === 0 || crystalClaimedForRoundRef.current) return;
    crystalClaimedForRoundRef.current = true;
    const totalQs = activeChallengeMode === 'all_mix' ? Math.max(1, records.length) : deck.length || 1;
    const preview = calculateQuizCrystalReward({
      difficulty: selectedDiff,
      challengeMode: activeChallengeMode,
      correctCount,
      totalQuestions: totalQs,
      finishedAllOrOutOfLives: roundFinishedNaturallyRef.current,
      farmedToday: quizCrystalToday,
      isDailyFirstClear: dailyWasFirstClearRef.current,
      isGuest: !currentUser,
      isTestMode: isTestActive,
    });
    setRoundCrystalReward(preview);
    if (currentUser && !isTestActive) {
      claimQuizCrystalReward({
        difficulty: selectedDiff,
        challengeMode: activeChallengeMode,
        correctCount,
        totalQuestions: totalQs,
        finishedAllOrOutOfLives: roundFinishedNaturallyRef.current,
        totalScore,
        isDailyFirstClear: dailyWasFirstClearRef.current,
        isTestMode: isTestActive,
      }).then((res) => {
        setRoundCrystalReward(res);
      });
    }
  }, [
    view,
    records.length,
    activeChallengeMode,
    deck.length,
    selectedDiff,
    correctCount,
    quizCrystalToday,
    currentUser,
    isTestActive,
    claimQuizCrystalReward,
    totalScore,
  ]);

  // Auto-Save to Leaderboard ONLY when finishing an All-Mix Endless round with a new personal best
  useEffect(() => {
    if (view !== 'summary' || records.length === 0 || autoSavedForRoundRef.current) return;
    autoSavedForRoundRef.current = true;
    if (isTestActive) return;

    if (activeChallengeMode !== 'all_mix') {
      setAutoSaveStatus({ kind: 'practice_mode' });
      return;
    }

    if (correctCount <= 0 || totalScore <= 0) {
      setAutoSaveStatus({ kind: 'no_correct' });
      return;
    }

    if (!currentUser) {
      setAutoSaveStatus({ kind: 'guest_prompt', score: totalScore });
      return;
    }

    const prevBest = roundStartEndlessBestRef.current;
    if (totalScore > prevBest) {
      const playerAvatar = myUserRecord.customAvatar || currentUser.avatar || '';
      void submitQuizScore({
        uid: currentUser.id,
        name: activePlayerName,
        avatar: playerAvatar,
        difficulty: selectedDiff,
        challengeMode: 'all_mix',
        totalScore,
        totalTimeSec,
        correctCount,
        totalQuestions: Math.max(1, records.length),
        maxStreak,
      });
      setAutoSaveStatus(
        prevBest > 0
          ? { kind: 'saved_new_best', prevBest, score: totalScore }
          : { kind: 'saved_first', score: totalScore }
      );
    } else {
      setAutoSaveStatus({ kind: 'not_best', best: prevBest, score: totalScore });
    }
  }, [
    view,
    records.length,
    isTestActive,
    activeChallengeMode,
    correctCount,
    totalScore,
    currentUser,
    myUserRecord.customAvatar,
    activePlayerName,
    selectedDiff,
    totalTimeSec,
    maxStreak,
    submitQuizScore,
  ]);

  // Single unified Hall of Fame (deduplicated best run per unique player!)
  const dedupedBoard = useMemo(
    () => dedupeQuizLeaderboardBestPerUser(quizLeaderboard, 'all'),
    [quizLeaderboard]
  );

  const normalizedLbSearch = lbSearch.trim().toLowerCase();
  const indexedBoard = useMemo(
    () => dedupedBoard.map((entry, idx) => ({ entry, rank: idx + 1 })),
    [dedupedBoard]
  );
  const podiumTop3 = indexedBoard.slice(0, 3);
  const searchMatchedRows = useMemo(() => {
    if (!normalizedLbSearch) return indexedBoard.slice(3);
    return indexedBoard.filter(({ entry }) =>
      entry.name.toLowerCase().includes(normalizedLbSearch)
    );
  }, [indexedBoard, normalizedLbSearch]);

  const myBoardStanding = useMemo(() => {
    if (!currentUser) return null;
    const idx = dedupedBoard.findIndex((e) => e.uid === currentUser.id);
    if (idx < 0) return null;
    return { entry: dedupedBoard[idx], rank: idx + 1 };
  }, [currentUser, dedupedBoard]);

  const thirdPlaceScore = dedupedBoard[2]?.totalScore ?? 0;
  const globalBestBoard = useMemo(
    () => dedupeQuizLeaderboardBestPerUser(quizLeaderboard, 'all'),
    [quizLeaderboard]
  );

  // Live preview of what score the player gets if they answer RIGHT NOW (reflecting All-Mix & next streak)
  const potentialScore = currentQuestion
    ? calculateQuizScore({
        isCorrect: true,
        baseScore: activeCentralBaseScore,
        difficulty: selectedDiff,
        timeLeftSec: timeLeft,
        timeLimitSec: roundTimeLimit,
        hintsUsed,
        maxHints: diffMeta.maxHints,
        hintPenaltyPoints: quizSettings.hintPenaltyPoints,
        extraPenaltyPoints: revealAllUsed ? revealAllPenaltyPoints : 0,
        challengeMode: activeChallengeMode,
        streakCount: streakCount + 1,
      })
    : null;

  const activeStreakMult = getStreakMultiplier(streakCount, activeChallengeMode);

  const elapsedSec = Math.max(0, +(roundTimeLimit - timeLeft).toFixed(2));
  const timerZone = getQuizTimerZone(timeLeft, roundTimeLimit, freezeLeftSec > 0);
  const timerRatio = Math.min(1, Math.max(0, timeLeft / Math.max(0.1, roundTimeLimit)));

  return (
    <div
      className={`space-y-3 sm:space-y-4 ${view === 'lobby' ? 'pb-24 sm:pb-10' : 'pb-10'} ${perfProfile.isLite ? 'quiz-lite' : ''} ${pageHidden ? 'quiz-paused' : ''}`}
    >
      {/* Sticky Admin Test Mode Banner */}
      {isTestActive && (
        <div className="sticky top-2 z-30 rounded-2xl border border-sky-500/50 bg-sky-500/15 backdrop-blur-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900 dark:text-sky-100 shadow-sm">
          <div className="flex items-center gap-2 font-semibold">
            <FlaskConical className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
            <span>
              {t(
                'โหมดทดสอบ (Test Mode) — เล่นทดสอบได้แม้ปิดปรับปรุง และไม่บันทึกลงตารางคะแนนจริง',
                'Test Mode — Playable even during maintenance; scores are not saved to the leaderboard',
                'テストモード — メンテナンス中でもプレイ可能（ランキングには記録されません）'
              )}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              audioEngine.playClick();
              setQuizTestMode(false);
              if (view === 'playing' || view === 'summary') setView('lobby');
            }}
            className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white font-bold text-[11px] cursor-pointer shrink-0"
          >
            {t('ออกจากการทดสอบ', 'Exit Test Mode', 'テスト終了')}
          </button>
        </div>
      )}

      {/* Header Banner (hidden on mobile during active gameplay so image + answers fit on 1 screen) */}
      <section className={`relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 sm:p-5 xmas-snow-cap ${view === 'playing' ? 'hidden sm:block' : ''}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold tracking-wide mb-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>VISUAL NOVEL / GAME QUIZ</span>
            </div>
            <h1 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
              {t('มินิเกมทายปริศนาเกม', 'BGT Game Quiz Minigame', 'BGT ゲームクイズ')}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              {t(
                'ทายภาพเงาตัวละคร, เสียงเพลง/SFX, พื้นหลัง และฉาก Event CG — ยิ่งตอบไวและใช้คำใบ้น้อย ยิ่งได้คะแนนสูง!',
                'Guess characters from silhouettes, BGM/SFX clips, backgrounds & Event CGs — answer fast with fewer hints for higher scores!',
                'キャラのシルエット・BGM/SE・背景・イベントCGを当てよう！素早く少ヒントで高スコアを狙え！'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              id="btnToggleQuizPerfMode"
              onClick={cyclePerfPref}
              title={
                perfPref === 'auto'
                  ? t(
                      `เอฟเฟกต์อัตโนมัติ: ${perfProfile.label} (แตะเพื่อสลับ Auto / Lite / High)`,
                      `Auto FX: ${perfProfile.label} (tap to cycle Auto / Lite / High)`,
                      `自動演出: ${perfProfile.label} (タップで切替)`
                    )
                  : perfPref === 'lite'
                    ? t('โหมดเบา Lite (ประหยัดแบต/ลื่นบนมือถือ) — แตะเพื่อสลับ', 'Lite mode (battery saver / smooth mobile) — tap to cycle', '軽量モード (省電力/モバイル快適) — タップで切替')
                    : t('โหมดจัดเต็ม High — แตะเพื่อสลับ', 'High FX mode — tap to cycle', '高演出モード — タップで切替')
              }
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer active:scale-95 transition-[transform,background-color,border-color] ${
                perfProfile.isLite
                  ? 'border-sky-500/45 bg-sky-500/12 text-sky-700 dark:text-sky-300'
                  : 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              <Zap className="w-4 h-4 shrink-0" />
              <span>{perfPref === 'auto' ? `Auto: ${perfProfile.label}` : perfProfile.label}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                audioEngine.playQuizSelect();
                setView(view === 'leaderboard' ? 'lobby' : 'leaderboard');
              }}
              className={`inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold cursor-pointer active:scale-95 transition-[transform,background-color,border-color] ${
                view === 'leaderboard'
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>{view === 'leaderboard' ? t('กลับไปหน้าเลือกโหมด', 'Back to Lobby', 'ロビーへ戻る') : t('ตารางคะแนน', 'Leaderboard', 'ランキング')}</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => openAdminEditor('quiz')}
                className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2 rounded-xl border border-amber-500/45 bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer active:scale-95 transition-[transform,background-color,border-color]"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{t('จัดการโจทย์', 'Manage Quiz', '問題管理')}</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* LOBBY VIEW */}
      {view === 'lobby' && (
        <div className="space-y-4">
          {/* Maintenance Mode Banner */}
          {isMaintenance && (
            <section className="rounded-3xl border border-orange-500/45 bg-orange-500/12 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-orange-500/20 border border-orange-500/35 flex items-center justify-center shrink-0">
                  <Wrench className="w-5 h-5 text-orange-600 dark:text-orange-300" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                    {t('กำลังปิดปรับปรุงระบบมินิเกม (Maintenance Mode)', 'Quiz Under Maintenance', 'ミニゲームはメンテナンス中です')}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                    {quizSettings.maintenanceMessage}
                  </p>
                </div>
              </div>
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!isTestActive && (
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        setQuizTestMode(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                    >
                      <FlaskConical className="w-3.5 h-3.5" />
                      <span>{t('เข้าสู่โหมดทดสอบ', 'Enter Test Mode', 'テストモード開始')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => adminSaveQuizSettings({ maintenanceMode: false })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>{t('ปิดโหมดปรับปรุง', 'End Maintenance', 'メンテナンス解除')}</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Closed / Waiting for Admin Banner */}
          {!isMaintenance && (!quizSettings.enabled || quizQuestions.length === 0) && (
            <section className="rounded-3xl border border-amber-500/40 bg-amber-500/10 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/20 border border-amber-500/35 flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5 text-amber-600 dark:text-amber-300" />
                </div>
                <div className="space-y-1">
                  <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                    {!quizSettings.enabled
                      ? t('มินิเกมยังไม่เปิดให้เล่นในขณะนี้', 'Quiz is currently closed', 'ミニゲームは現在クローズ中です')
                      : t('ยังไม่มีโจทย์มินิเกมพร้อมเล่น', 'No quiz questions ready yet', 'まだ問題が準備されていません')}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    {!quizSettings.enabled
                      ? quizSettings.closedMessage
                      : t('แอดมินกำลังเตรียมชุดโจทย์ใหม่ กรุณากลับมาลองเล่นภายหลังครับ', 'Admins are preparing new questions. Please check back soon!', '管理者が新しい問題を準備中です。しばらくお待ちください！')}
                  </p>
                </div>
              </div>
              {isAdmin && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!isTestActive && quizQuestions.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        audioEngine.playClick();
                        setQuizTestMode(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                    >
                      <FlaskConical className="w-3.5 h-3.5" />
                      <span>{t('โหมดทดสอบ', 'Test Mode', 'テストモード')}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => adminSaveQuizSettings({ enabled: !quizSettings.enabled })}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer ${
                      quizSettings.enabled
                        ? 'bg-rose-600 hover:bg-rose-500 text-white'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    {quizSettings.enabled ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    <span>{quizSettings.enabled ? t('ปิดชั่วคราว', 'Close Quiz', '一時停止') : t('เปิดให้เล่นเลย', 'Open Quiz', '公開する')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAdminEditor('quiz')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-500/45 bg-white/70 dark:bg-slate-900/70 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>{t('จัดการโจทย์', 'Manage Quiz', '問題管理')}</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {/* Simple 3-Step Flow Strip so mobile users always know what to tap next */}
          <div className="flex items-center justify-between gap-1 px-3 py-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-[#0F172A]/90 text-[11px] sm:text-xs font-bold">
            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 min-w-0 truncate">
              <span className="w-4.5 h-4.5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center text-[10px] shrink-0">1</span>
              <span className="truncate">{t('เลือกโหมด', 'Mode', 'モード')}</span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-400 min-w-0 truncate">
              <span className="w-4.5 h-4.5 rounded-full bg-sky-600 text-white inline-flex items-center justify-center text-[10px] shrink-0">2</span>
              <span className="truncate">{t('ความยาก', 'Difficulty', '難易度')}</span>
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 min-w-0 truncate">
              <span className="w-4.5 h-4.5 rounded-full bg-amber-500 text-slate-950 inline-flex items-center justify-center text-[10px] shrink-0">3</span>
              <span className="truncate">{t('กดเริ่ม!', 'Start!', '開始！')}</span>
            </span>
          </div>

          {/* STEP 1: Select Play Mode (3 core modes + All-Mix Endless) + One-Tap Daily Quiz */}
          <section className={`rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-3.5 sm:p-5 space-y-3.5 ${!quizOpen && !isTestActive ? 'opacity-70' : ''}`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  <Layers className="w-4.5 h-4.5 text-emerald-500 shrink-0" />
                  <span>{t('ขั้นที่ 1 — แตะเลือกโหมดที่อยากเล่น', 'Step 1 — Tap a Mode to Play', 'ステップ1 — 遊びたいモードを選択')}</span>
                </h2>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 sm:hidden">
                  {t('เลือกการ์ดด้านล่าง 1 แบบ แล้วกดปุ่มสีเขียว “เริ่มเล่นเลย” ด้านล่างสุด', 'Pick 1 card below, then tap the green “Start” bar at the bottom.', '下のカードを1つ選び、画面下の緑ボタンを押して開始！')}
                </p>
              </div>
              <button
                type="button"
                id="btnStartDailyQuiz"
                disabled={(!quizOpen && !isTestActive) || isDailyDoneToday || quizQuestions.length === 0}
                onClick={startDailyQuiz}
                className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-3.5 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors disabled:opacity-55 disabled:cursor-not-allowed shrink-0 ${
                  isDailyDoneToday
                    ? 'border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-500'
                    : 'border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 shadow-sm'
                }`}
              >
                <Calendar className="w-4 h-4 shrink-0" />
                <span>
                  {isDailyDoneToday
                    ? t(`Daily วันนี้เล่นแล้ว`, `Daily Done (${todayKey})`, `本日完了`)
                    : t(
                        `Daily รายวัน (${Math.min(DAILY_QUIZ_COUNT, Math.max(0, quizQuestions.length))} ข้อ) · เล่นทันที!`,
                        `Daily Quiz (${Math.min(DAILY_QUIZ_COUNT, Math.max(0, quizQuestions.length))} Qs) · Play Now!`,
                        `デイリー (${Math.min(DAILY_QUIZ_COUNT, Math.max(0, quizQuestions.length))}問) · 即プレイ！`
                      )}
                </span>
              </button>
            </div>

            {/* Featured Standalone All-Mix Endless Banner */}
            <div className="space-y-2.5">
              <button
                type="button"
                id="btnModeAllMix"
                onClick={() => {
                  audioEngine.playClick();
                  setSelectedMode('all');
                }}
                className={`w-full text-left p-3.5 sm:p-5 rounded-2xl border-2 transition-all cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                  selectedMode === 'all'
                    ? 'border-orange-500 bg-gradient-to-r from-orange-500/15 via-amber-500/10 to-emerald-500/15 ring-2 ring-orange-500/25 shadow-md shadow-orange-500/10'
                    : 'border-orange-500/40 bg-gradient-to-r from-orange-500/8 via-amber-500/5 to-emerald-500/8 hover:border-orange-500/80'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-gradient-to-r from-orange-500 to-emerald-600 text-white font-num text-[10.5px] font-bold shrink-0">
                      <Flame className="w-3 h-3" />
                      <span>×{CHALLENGE_MULTIPLIER_ALL_MIX.toFixed(1)} · Endless</span>
                    </span>
                    <span className="font-num text-[11px] font-bold text-orange-600 dark:text-orange-400">
                      {t(`${quizQuestions.length} ข้อรวม`, `${quizQuestions.length} Qs`, `${quizQuestions.length}問`)}
                    </span>
                    {myEndlessBest && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-700 dark:text-amber-300 font-num text-[10px] font-bold">
                        <Trophy className="w-3 h-3" />
                        <span>{myEndlessBest.bestScore.toLocaleString()}</span>
                      </span>
                    )}
                    {selectedMode === 'all' && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-bold sm:hidden">
                        <Check className="w-3 h-3" />
                        {t('เลือกอยู่', 'Active', '選択中')}
                      </span>
                    )}
                  </div>
                  <div className="font-display font-bold text-sm sm:text-lg text-slate-900 dark:text-white">
                    {t('🔥 โหมดท้าทายมัดรวม (All-Mix Endless)', '🔥 All-Mix Endless Challenge', '🔥 オールミックス・エンドレス')}
                  </div>
                  <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 leading-snug">
                    {t(
                      `สุ่มทุกโหมดเล่นยาวไม่จำกัดข้อ พลาดได้ ${QUIZ_MAX_LIVES} ครั้ง · ยิ่งถูกต่อเนื่องยิ่งได้ไอเทมและตัวคูณ!`,
                      `Endless mix across all modes (${QUIZ_MAX_LIVES} lives). Build streaks for power-ups & multipliers!`,
                      `全モードから無限出題（ライフ${QUIZ_MAX_LIVES}つ）。連続正解でアイテムと倍率アップ！`
                    )}
                  </p>
                  <div className="hidden sm:block text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
                    {t(
                      `🟢 เปิดภาพ • 🟡 ตัดช้อยส์ • 🟣 แช่เวลา ${POWERUP_FREEZE_SEC} วิ • ทุก ${ENDLESS_ESCALATION_EVERY_CORRECT} ข้อถูกเวลาลด 1 วิ (ต่ำสุด ${ENDLESS_FLOOR_TIME_SEC} วิ)`,
                      `🟢 Extra Reveal • 🟡 Cut Choice • 🟣 Freeze ${POWERUP_FREEZE_SEC}s • Timer drops 1s every ${ENDLESS_ESCALATION_EVERY_CORRECT} right (min ${ENDLESS_FLOOR_TIME_SEC}s)`,
                      `🟢 追加オープン • 🟡 不正解カット • 🟣 時間停止 ${POWERUP_FREEZE_SEC}秒 • ${ENDLESS_ESCALATION_EVERY_CORRECT}問ごとに1秒短縮`
                    )}
                  </div>
                </div>
                <div className="hidden sm:block shrink-0 sm:text-right">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold border ${
                      selectedMode === 'all'
                        ? 'bg-orange-500 border-orange-500 text-white'
                        : 'bg-white/80 dark:bg-slate-900/70 border-orange-500/40 text-orange-600 dark:text-orange-300'
                    }`}
                  >
                    {selectedMode === 'all' ? <Check className="w-3.5 h-3.5" /> : <Flame className="w-3.5 h-3.5" />}
                    <span>{selectedMode === 'all' ? t('เลือกโหมดนี้อยู่', 'Selected', '選択中') : t('เลือกโหมดท้าทาย', 'Choose Endless', 'このモードを選ぶ')}</span>
                  </span>
                </div>
              </button>

              {selectedMode === 'all' && (
                <div className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-orange-500/25 bg-orange-500/8 text-[11px] font-medium text-orange-700 dark:text-orange-300">
                  <Zap className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {t(
                      'เลือกระดับความยากเริ่มต้นได้ที่ “ขั้นที่ 2” ด้านล่าง (คำนวณตัวคูณ ×1.3 รวมให้แล้ว)',
                      'Pick your starting difficulty in Step 2 below (×1.3 multiplier already applied).',
                      '開始難易度は下の「ステップ2」で選べます（×1.3倍率は自動反映済み）。'
                    )}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
              {ACTIVE_QUIZ_MODES.map((modeId) => {
                const meta = QUIZ_MODE_META[modeId];
                const modeTxt = getModeText(modeId, siteLang);
                const count = modeCounts[modeId];
                const active = selectedMode === modeId;
                return (
                  <button
                    key={modeId}
                    type="button"
                    id={`btnMode_${modeId}`}
                    onClick={() => {
                      audioEngine.playClick();
                      setSelectedMode(modeId);
                    }}
                    className={`text-left p-3 sm:p-4 rounded-2xl border-2 transition-all cursor-pointer space-y-1.5 ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/12 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 bg-slate-50/70 dark:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border text-xs font-bold ${meta.badgeCls}`}>
                        <ModeIcon mode={modeId} className="w-3.5 h-3.5" />
                        <span>{modeTxt.shortLabel}</span>
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="font-num text-[11px] font-semibold text-slate-500">
                          {t(`${count} ข้อ`, `${count} Qs`, `${count}問`)}
                        </span>
                        {active && (
                          <span className="w-5 h-5 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center">
                            <Check className="w-3 h-3" />
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      {modeTxt.label}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                      {modeTxt.desc}
                    </p>
                    <div className="hidden sm:block text-[10.5px] font-semibold text-slate-500 dark:text-slate-400 pt-0.5">
                      {modeId === 'character'
                        ? t('✓ เลือกกรองเฉพาะเกมได้ในขั้นถัดไป', '✓ Filter by specific games in next step', '✓ 次のステップで作品絞り込み可能')
                        : t('🎲 สุ่มจากทุกเกม (เลี่ยงเกมซ้ำติดกัน)', '🎲 Random across all games', '🎲 全作品からランダム出題')}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* STEP 2: Optional Game Filter — SHOWN ONLY WHEN VN CHARACTER MODE IS SELECTED */}
          {selectedMode === 'character' && (
            <section
              id="characterGameFilterSection"
              className={`rounded-3xl border border-sky-500/35 bg-sky-500/5 p-4 sm:p-5 space-y-3 ${!quizOpen && !isTestActive ? 'opacity-70' : ''}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                  <Filter className="w-5 h-5 text-sky-500" />
                  <span>
                    {t('ขั้นที่ 2 — เลือกเฉพาะเกม (เฉพาะโหมดทายตัวละคร VN)', 'Step 2 — Filter Games (Character Mode Only)', 'ステップ2 — 作品を絞り込み（キャラモードのみ）')}
                  </span>
                </h2>
                <div className="flex items-center gap-2 text-xs">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedGameIds(
                        quizSettings.gamePool.filter((g) => (charGameCounts[g.id] || 0) > 0).map((g) => g.id)
                      )
                    }
                    className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline cursor-pointer"
                  >
                    {t('เลือกทั้งหมดที่มีโจทย์', 'Select All Available', 'すべて選択')}
                  </button>
                  {selectedGameIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedGameIds([])}
                      className="text-[11px] font-semibold text-slate-500 hover:text-rose-500 hover:underline cursor-pointer"
                    >
                      {t('สุ่มทุกเกม (ล้างที่เลือก)', 'Clear Filter (All Games)', 'クリア（全作品）')}
                    </button>
                  )}
                </div>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {selectedGameIds.length === 0
                  ? t(
                      'ไม่ได้ติ๊กเลือกเกมใดไว้ — ระบบจะสุ่มโจทย์ตัวละครจากทุกเกมที่มีอยู่ในระบบให้อัตโนมัติ (หรือกดติ๊กเฉพาะเกมที่อยากเล่นได้ครับ)',
                      'No games filtered — characters will be sampled from all available games.',
                      '作品未選択 — 全作品のキャラクターからランダム出題されます。'
                    )
                  : t(
                      `เลือกกรองไว้ ${selectedGameIds.length} เกม — จะสุ่มเฉพาะตัวละครจากเกมที่เลือกไว้เท่านั้น`,
                      `Filtered to ${selectedGameIds.length} game(s) — only characters from selected titles will appear.`,
                      `${selectedGameIds.length}作品で絞り込み中 — 選択した作品のキャラのみ出題されます。`
                    )}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {quizSettings.gamePool.map((g) => {
                  const count = charGameCounts[g.id] || 0;
                  const disabled = count === 0;
                  const checked = selectedGameIds.includes(g.id);
                  return (
                    <button
                      key={g.id}
                      type="button"
                      disabled={disabled}
                      aria-pressed={checked}
                      onClick={() => toggleGameSelection(g.id)}
                      className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border text-left text-xs transition-colors ${
                        disabled
                          ? 'border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/40 text-slate-400 cursor-not-allowed opacity-60'
                          : checked
                            ? 'border-sky-500 bg-sky-500/15 text-sky-900 dark:text-sky-100 font-semibold cursor-pointer'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 hover:border-sky-400 cursor-pointer'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                            checked
                              ? 'border-sky-500 bg-sky-500 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {checked && <Check className="w-3 h-3" />}
                        </span>
                        <span className="truncate">{formatGameLabel(g)}</span>
                      </span>
                      <span className="font-num text-[11px] shrink-0 opacity-80">{t(`${count} ข้อ`, `${count} Qs`, `${count}問`)}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* DIFFICULTY SECTION (Step 3 when character filter is shown, Step 2 otherwise) */}
          <section className={`rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 sm:p-5 space-y-3 ${!quizOpen && !isTestActive ? 'opacity-70' : ''}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-start gap-2 leading-snug">
                <Grid className="w-5 h-5 text-sky-500 shrink-0 mt-0.5" />
                <span>
                  {t(
                    `ขั้นที่ ${selectedMode === 'character' ? 3 : 2} — เลือกระดับความยาก`,
                    `Step ${selectedMode === 'character' ? 3 : 2} — Select Difficulty`,
                    `ステップ${selectedMode === 'character' ? 3 : 2} — 難易度を選択`
                  )}
                  <span className="hidden sm:inline">
                    {t(' (สุ่มเจอได้ครบทุกตัวละคร)', '', '')}
                  </span>
                </span>
              </h2>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {t(
                  `ฐาน 100 แต้ม • ขั้นต่ำ ${QUIZ_MIN_SCORE} • ผิดได้ ${QUIZ_MAX_LIVES} ครั้ง • รับสูงสุด ${QUIZ_DAILY_CRYSTAL_CAP} ${POINT_UNIT}/วัน`,
                  `Base 100 • Min ${QUIZ_MIN_SCORE} • ${QUIZ_MAX_LIVES} Lives • Up to ${QUIZ_DAILY_CRYSTAL_CAP} ${POINT_UNIT}/day`,
                  `基準 100 • 最低 ${QUIZ_MIN_SCORE} • ライフ ${QUIZ_MAX_LIVES} • 最大 ${QUIZ_DAILY_CRYSTAL_CAP} ${POINT_UNIT}/日`
                )}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {DIFF_ORDER.map((diffId) => {
                const d = QUIZ_DIFFICULTY_META[diffId];
                const dRange = getDiffRangeText(diffId, siteLang);
                const active = selectedDiff === diffId;
                const roleTag =
                  diffId === 'easy'
                    ? t('สายชิล · มือใหม่', 'Casual / Warmup', '初心者向け')
                    : diffId === 'medium'
                      ? t('แนะนำ · สมดุล', 'Recommended', 'おすすめ')
                      : selectedMode === 'all'
                        ? t('สายโหด · สูงสุด', 'Pro · Max Score', '上級者向け')
                        : t('สายโหด · คูณ 2', 'Pro · High Risk', '上級者向け');
                const maxRoundBonus =
                  diffId === 'easy' ? 150 : diffId === 'medium' ? 400 : 800;
                const effectiveMult =
                  selectedMode === 'all'
                    ? +(d.multiplier * CHALLENGE_MULTIPLIER_ALL_MIX).toFixed(2)
                    : d.multiplier;
                const multText =
                  selectedMode === 'all'
                    ? `×${effectiveMult.toFixed(2).replace(/0$/, '').replace(/\.0$/, '')}`
                    : `×${d.multiplier.toFixed(1)}`;
                return (
                  <button
                    key={diffId}
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setSelectedDiff(diffId);
                      setRoundCount(d.recommendedQuestions as QuizRoundCountOption);
                    }}
                    className={`text-left p-4 min-h-[44px] rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                      active
                        ? selectedMode === 'all'
                          ? 'border-orange-500 bg-orange-500/10 ring-2 ring-orange-500/20'
                          : 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 bg-slate-50/70 dark:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                        <span className={`px-2.5 py-0.5 rounded-lg border text-xs font-bold ${d.badgeCls}`}>
                          {getQuizDifficultyLabel(diffId, siteLang)}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-slate-200/70 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">
                          {roleTag}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <span
                          className={`font-num font-bold text-sm ${
                            selectedMode === 'all'
                              ? 'text-orange-600 dark:text-orange-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }`}
                        >
                          {multText}
                        </span>
                        {selectedMode === 'all' && (
                          <div className="text-[9.5px] font-num text-slate-400 leading-none">
                            ×{d.multiplier.toFixed(1)} × {CHALLENGE_MULTIPLIER_ALL_MIX.toFixed(1)}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="text-xs text-slate-700 dark:text-slate-200 pt-1">
                      <strong>{t(`${d.choiceCount} ช้อยส์ (${dRange.choiceRange})`, `${d.choiceCount} choices (${dRange.choiceRange})`, `${dRange.choiceRange}`)}</strong> • {t('ตัวช่วย', 'Hints', 'ヒント')} <strong>{dRange.hintLevel}</strong>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {selectedMode === 'all'
                        ? t(
                            `ไม่จำกัดข้อ • เวลาเริ่มต้น ${d.defaultTimeSec} วิ • ตาราง ${d.gridSize}×${d.gridSize} • เสียง ${d.audioSnippetSec} วิ`,
                            `Unlimited Qs • Starts ${d.defaultTimeSec}s • Grid ${d.gridSize}×${d.gridSize} • Audio ${d.audioSnippetSec}s`,
                            `無制限 • 開始${d.defaultTimeSec}秒 • グリッド ${d.gridSize}×${d.gridSize} • 音声 ${d.audioSnippetSec}秒`
                          )
                        : t(
                            `แนะนำ ${d.recommendedQuestions} ข้อ • เวลา ${d.defaultTimeSec} วิ • ตาราง ${d.gridSize}×${d.gridSize} • เสียง ${d.audioSnippetSec} วิ`,
                            `Rec. ${d.recommendedQuestions} Qs • ${d.defaultTimeSec}s • Grid ${d.gridSize}×${d.gridSize} • Audio ${d.audioSnippetSec}s`,
                            `推奨 ${d.recommendedQuestions}問 • ${d.defaultTimeSec}秒 • グリッド ${d.gridSize}×${d.gridSize} • 音声 ${d.audioSnippetSec}秒`
                          )}
                    </div>
                    {selectedMode !== 'all' && (
                      <div className="text-[10.5px] font-semibold font-num text-amber-600 dark:text-amber-400 pt-0.5">
                        {t(
                          `🏆 โบนัสจบครบ/เพอร์เฟกต์สูงสุด +${maxRoundBonus} แต้ม`,
                          `🏆 Max Clear/Perfect bonus +${maxRoundBonus} pts`,
                          `🏆 完走＆全問正解ボーナス 最大 +${maxRoundBonus} pt`
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {selectedMode !== 'all' && (
              <div className="pt-1 flex flex-wrap items-center gap-2.5">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {t('จำนวนข้อต่อรอบ:', 'Questions per round:', '1ラウンドの問題数：')}
                </span>
                <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-900/70 p-0.5">
                  {QUIZ_ROUND_COUNT_OPTIONS.map((cnt) => {
                    const active = roundCount === cnt;
                    return (
                      <button
                        key={cnt}
                        type="button"
                        id={`btnRoundCount_${cnt}`}
                        onClick={() => {
                          audioEngine.playClick();
                          setRoundCount(cnt);
                        }}
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold font-num cursor-pointer transition-colors ${
                          active
                            ? 'bg-emerald-600 text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        {t(`${cnt} ข้อ`, `${cnt} Qs`, `${cnt}問`)}
                      </button>
                    );
                  })}
                </div>
                {availablePool.length > 0 && availablePool.length < roundCount && (
                  <span className="text-[11px] text-amber-600 dark:text-amber-400">
                    {t(
                      `คลังจริงมี ${availablePool.length} ข้อ — ระบบจะสุ่มวนไม่ซ้ำติดกัน${selectedMode === 'audio' ? ' และสุ่มจุดเริ่มเสียงใหม่' : ''}`,
                      `Pool has ${availablePool.length} Qs — cycling without immediate repeats${selectedMode === 'audio' ? ' & fresh audio offsets' : ''}`,
                      `出題数は${availablePool.length}問 — 連続重複なしでループ出題します`
                    )}
                  </span>
                )}
              </div>
            )}

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-5">
              <button
                type="button"
                id="btnStartQuiz"
                onClick={startGame}
                disabled={!canStart}
                className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-400 dark:disabled:bg-slate-700 disabled:text-slate-200 disabled:cursor-not-allowed disabled:shadow-none text-white font-display font-bold text-sm shadow-lg shadow-emerald-600/20 cursor-pointer transition-colors shrink-0"
              >
                {canStart ? (
                  <>
                    <Play className="w-4 h-4 fill-current" />
                    <span>
                      {isTestActive
                        ? t('เริ่มทดสอบโจทย์!', 'Start Test Run!', 'テスト開始！')
                        : selectedMode === 'all'
                          ? t('เริ่ม Endless (×1.3)!', 'Start Endless (×1.3)!', 'エンドレス開始 (×1.3)！')
                          : t(
                              `เริ่มโหมด${getModeText(selectedMode, siteLang).shortLabel} (${roundCount} ข้อ)!`,
                              `Start ${getModeText(selectedMode, siteLang).shortLabel} (${roundCount} Qs)!`,
                              `${getModeText(selectedMode, siteLang).shortLabel}開始 (${roundCount}問)！`
                            )}
                    </span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>
                      {isMaintenance
                        ? t('กำลังปิดปรับปรุง', 'Under Maintenance', 'メンテナンス中')
                        : !quizSettings.enabled
                          ? t('รอแอดมินเปิดให้เล่น', 'Waiting for Admin', '公開待ち')
                          : t('ยังไม่มีโจทย์ในโหมดนี้', 'No Questions Available', '問題がありません')}
                    </span>
                  </>
                )}
              </button>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {quizOpen || isTestActive ? (
                  <>
                    {selectedMode === 'all' ? (
                      <>
                        {t('รูปแบบ:', 'Format:', '形式：')}{' '}
                        <strong className="text-slate-900 dark:text-white">
                          {t(`Endless ไม่จำกัดข้อ (คลัง ${availablePool.length} ข้อ)`, `Endless (${availablePool.length} Q pool)`, `エンドレス（全${availablePool.length}問）`)}
                        </strong>{' '}
                        • {t(
                          `เร่งเวลาทุก ${ENDLESS_ESCALATION_EVERY_CORRECT} ข้อถูก (ต่ำสุด ${ENDLESS_FLOOR_TIME_SEC} วิ)`,
                          `Faster every ${ENDLESS_ESCALATION_EVERY_CORRECT} correct (min ${ENDLESS_FLOOR_TIME_SEC}s)`,
                          `${ENDLESS_ESCALATION_EVERY_CORRECT}問正解ごとに短縮（最短${ENDLESS_FLOOR_TIME_SEC}秒）`
                        )}
                      </>
                    ) : (
                      <>
                        {t('พร้อมสุ่มเล่น:', 'Round size:', '出題数：')}{' '}
                        <strong className="text-slate-900 dark:text-white font-num">
                          {t(`${roundCount} ข้อ`, `${roundCount} Qs`, `${roundCount}問`)}
                        </strong>
                        {availablePool.length < roundCount
                          ? t(` (วนจากคลัง ${availablePool.length} ข้อ ไม่ซ้ำติดกัน)`, ` (cycling ${availablePool.length} Qs)`, ` (${availablePool.length}問から重複なしループ)`)
                          : selectedMode !== 'character'
                            ? t(' (สุ่มจากทุกเกม เลี่ยงเกมซ้ำติดกัน)', ' (all games, no back-to-back)', ' (全作品ランダム)')
                            : ''}
                      </>
                    )}{' '}
                    • {t('ตัวคูณรวมเริ่มต้น', 'Base multiplier', '基本倍率')}{' '}
                    <strong className="text-emerald-600 dark:text-emerald-400 font-num">
                      ×{(diffMeta.multiplier * (selectedMode === 'all' ? CHALLENGE_MULTIPLIER_ALL_MIX : 1)).toFixed(2)}
                    </strong>
                  </>
                ) : (
                  t('สามารถดูตารางคะแนนด้านบนได้ระหว่างรอแอดมินเปิดให้เล่นครับ', 'You can browse the leaderboard above while waiting for the quiz to open.', '公開をお待ちの間、上のランキングをご覧いただけます。')
                )}
              </div>
            </div>
          </section>

          {/* Sticky Mobile Lobby Start Bar — always visible by thumb on phones */}
          <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-md px-3.5 py-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] flex items-center justify-between gap-2.5 shadow-[0_-6px_24px_rgba(0,0,0,0.18)]">
            <div className="min-w-0">
              <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                {t('พร้อมเล่นแล้ว:', 'Ready to play:', '選択中:')}
              </div>
              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                {selectedMode === 'all' ? t('Endless มัดรวม', 'All-Mix Endless', 'エンドレス') : getModeText(selectedMode, siteLang).shortLabel} · {getQuizDifficultyLabel(selectedDiff, siteLang)}
                {selectedMode !== 'all' ? ` (${roundCount})` : ''}
              </div>
            </div>
            <button
              type="button"
              onClick={startGame}
              disabled={!canStart}
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:bg-slate-400 dark:disabled:bg-slate-700 text-white font-display font-bold text-sm shadow-lg shadow-emerald-600/25 cursor-pointer shrink-0 active:scale-95 transition-transform"
            >
              {canStart ? <Play className="w-4 h-4 fill-current" /> : <Lock className="w-4 h-4" />}
              <span>{canStart ? t('เริ่มเล่นเลย!', 'Start!', '開始！') : t('ยังไม่เปิด', 'Locked', '準備中')}</span>
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE GAMEPLAY VIEW */}
      {view === 'playing' && currentQuestion && (
        <section
          className={`relative overflow-hidden rounded-2xl sm:rounded-3xl border bg-white dark:bg-[#0F172A] p-3 sm:p-5 space-y-2 sm:space-y-3.5 transition-colors ${
            impactEffect === 'wrong'
              ? 'border-rose-500 quiz-wrong-shake shadow-lg shadow-rose-500/20'
              : impactEffect === 'timeout'
                ? 'border-amber-500 quiz-wrong-shake shadow-lg shadow-amber-500/20'
                : !answered && timerZone === 'danger'
                  ? 'border-rose-500/80 quiz-urgent-ring'
                  : 'border-slate-200 dark:border-slate-800'
          }`}
        >
          {/* Self-cleaning lightweight Canvas Confetti Burst on correct answer */}
          <QuizConfettiCanvas
            burstKey={confettiKey}
            particleCount={perfProfile.particleCount}
            durationMs={perfProfile.confettiDurationMs}
            paused={pageHidden}
          />
          {/* Floating Score Popup (+64 แต้ม!) */}
          {floatingScore && !perfProfile.reducedMotion && (
            <div
              key={floatingScore.key}
              aria-live="polite"
              className="pointer-events-none fixed sm:absolute left-1/2 top-1/3 z-30 px-4 py-1.5 rounded-2xl bg-emerald-500 text-white font-display font-extrabold text-xl sm:text-2xl shadow-xl border border-emerald-200/80 quiz-score-float whitespace-nowrap"
            >
              {floatingScore.text}
            </div>
          )}
          {/* Compact Single-Row Mobile HUD Bar + Rich Desktop HUD */}
          <div className="space-y-1.5 sm:space-y-0 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3">
            <div className="flex items-center justify-between gap-1.5 sm:justify-start sm:flex-wrap sm:gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => setView('lobby')}
                  aria-label={t('กลับหน้าเลือกโหมด', 'Back to Lobby', 'ロビーへ戻る')}
                  className="sm:hidden inline-flex items-center justify-center w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-200 cursor-pointer shrink-0 active:scale-95"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <span className="px-2 sm:px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 font-num font-bold text-[11px] sm:text-xs whitespace-nowrap">
                  {activeChallengeMode === 'all_mix'
                    ? t(`#${qIdx + 1}`, `#${qIdx + 1}`, `#${qIdx + 1}`)
                    : `${qIdx + 1}/${deck.length}`}
                </span>
                <span
                  id="quizLivesIndicator"
                  aria-label={t(`ชีวิตคงเหลือ ${livesRemaining} จาก ${QUIZ_MAX_LIVES}`, `${livesRemaining} of ${QUIZ_MAX_LIVES} lives left`, `残りライフ ${livesRemaining}/${QUIZ_MAX_LIVES}`)}
                  className={`inline-flex items-center gap-0.5 px-2 sm:px-2.5 py-1 rounded-xl border text-xs font-bold transition-colors shrink-0 ${
                    livesRemaining <= 1
                      ? 'border-rose-500/60 bg-rose-500/15 text-rose-600 dark:text-rose-300 animate-pulse'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-500 dark:text-rose-300'
                  }`}
                >
                  {Array.from({ length: QUIZ_MAX_LIVES }).map((_, i) => (
                    <Heart
                      key={i}
                      className={`w-3 h-3 sm:w-3.5 sm:h-3.5 transition-all ${
                        i < livesRemaining
                          ? 'fill-rose-500 text-rose-500 scale-100'
                          : 'text-slate-300 dark:text-slate-600 scale-90 opacity-60'
                      }`}
                    />
                  ))}
                  <span className="hidden sm:inline font-num ml-1 text-[11px]">{livesRemaining}/{QUIZ_MAX_LIVES}</span>
                </span>
                <span className={`hidden sm:inline-flex px-2.5 py-1 rounded-xl border text-xs font-bold ${diffMeta.badgeCls}`}>
                  {getQuizDifficultyLabel(selectedDiff, siteLang)}
                </span>
                {activeChallengeMode === 'all_mix' && (
                  <span className="hidden sm:inline-flex px-2.5 py-1 rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-num text-xs font-bold">
                    Endless ×{CHALLENGE_MULTIPLIER_ALL_MIX.toFixed(1)}
                  </span>
                )}
                {activeChallengeMode === 'daily' && (
                  <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-amber-500/40 bg-amber-500/12 text-amber-700 dark:text-amber-300 text-xs font-bold">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Daily Quiz</span>
                  </span>
                )}
              </div>

              {/* Mobile-only right side of Row 1: Score + Timer */}
              <div className="flex sm:hidden items-center gap-1.5 shrink-0">
                <div className="inline-flex items-center gap-1 font-num font-bold text-xs text-slate-700 dark:text-slate-200 px-1">
                  <Trophy className="w-3.5 h-3.5 text-amber-500" />
                  <span>{totalScore.toLocaleString()}</span>
                </div>
                <div
                  className={`inline-flex items-center gap-1 h-9 px-2.5 rounded-xl font-num font-bold text-xs border transition-colors ${
                    timerZone === 'frozen'
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-700 dark:text-cyan-100'
                      : timerZone === 'danger'
                        ? 'border-rose-500/60 bg-rose-500/15 text-rose-600 dark:text-rose-300'
                        : timerZone === 'warn'
                          ? 'border-amber-500/55 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                          : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {freezeLeftSec > 0 ? <Snowflake className="w-3 h-3" /> : <Clock className="w-3 h-3" />}
                  <span>{timeLeft.toFixed(1)}s</span>
                </div>
              </div>
            </div>

            {/* Desktop badges & Audio/FX controls */}
            <div className="flex items-center justify-between sm:justify-end gap-1.5 sm:gap-2 text-xs">
              <div className="flex items-center gap-1 flex-wrap">
                {activeChallengeMode === 'all_mix' && roundTimeLimit < diffMeta.defaultTimeSec && (
                  <span
                    className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl border border-amber-500/45 bg-amber-500/12 text-amber-700 dark:text-amber-300 font-num text-[10px] sm:text-xs font-bold"
                  >
                    ⚡ {roundTimeLimit}s
                  </span>
                )}
                {activeChallengeMode === 'all_mix' && (() => {
                  const pTier = getEndlessPressureTier(streakCount);
                  return (
                    <span
                      id="activeEndlessTierBadge"
                      className={`inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl border text-[10px] sm:text-[11px] font-black font-num tracking-wide ${pTier.badgeCls}`}
                    >
                      <Zap className="w-3 h-3" />
                      <span>{t(pTier.labelTh, pTier.labelEn, pTier.labelJa)}</span>
                    </span>
                  );
                })()}
                {activeChallengeMode === 'all_mix' && streakCount > 0 && (
                  <span
                    id="activeStreakBadge"
                    className={`inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl border text-[10px] sm:text-xs font-bold font-num ${
                      streakCount >= STREAK_START_COUNT
                        ? 'border-orange-500/50 bg-orange-500/15 text-orange-600 dark:text-orange-300'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Flame className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    <span>
                      {streakCount}
                      {activeStreakMult > 1 ? ` (+${Math.round((activeStreakMult - 1) * 100)}%)` : ''}
                    </span>
                  </span>
                )}
                {!answered && potentialScore && (
                  <span className="sm:hidden font-num font-bold text-[10.5px] text-emerald-600 dark:text-emerald-400">
                    +{potentialScore.total}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={cyclePerfPref}
                  aria-label={t('สลับโหมดประสิทธิภาพเอฟเฟกต์', 'Toggle effects performance mode', '演出モードを切替')}
                  className={`inline-flex items-center justify-center w-8 h-8 sm:min-w-[44px] sm:min-h-[44px] rounded-xl border cursor-pointer active:scale-95 transition-transform ${
                    perfProfile.isLite
                      ? 'border-sky-500/40 bg-sky-500/12 text-sky-600 dark:text-sky-300'
                      : 'border-emerald-500/40 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300'
                  }`}
                >
                  <Zap className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                {currentQuestion.mode !== 'audio' && (
                  <button
                    type="button"
                    id="btnToggleMinigameBgm"
                    onClick={() => setMinigameBgmEnabled((v) => !v)}
                    aria-label={minigameBgmEnabled ? t('ปิดเพลงมินิเกม', 'Mute quiz BGM', 'クイズBGMオフ') : t('เปิดเพลงมินิเกม', 'Enable quiz BGM', 'クイズBGMオン')}
                    className={`inline-flex items-center justify-center w-8 h-8 sm:min-w-[44px] sm:min-h-[44px] rounded-xl border cursor-pointer active:scale-95 transition-transform ${
                      minigameBgmEnabled && soundOn
                        ? 'border-emerald-500/45 bg-emerald-500/12 text-emerald-600 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-400'
                    }`}
                  >
                    <Music className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTickSfxEnabled((v) => !v)}
                  aria-label={tickSfxEnabled ? t('ปิดเสียงเอฟเฟกต์นับเวลา', 'Mute countdown ticks', 'カウント音をオフ') : t('เปิดเสียงเอฟเฟกต์นับเวลา', 'Enable countdown ticks', 'カウント音をオン')}
                  className={`inline-flex items-center justify-center w-8 h-8 sm:min-w-[44px] sm:min-h-[44px] rounded-xl border cursor-pointer active:scale-95 transition-transform ${
                    tickSfxEnabled
                      ? 'border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300'
                      : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-400'
                  }`}
                >
                  {tickSfxEnabled ? <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                </button>
                {!answered && potentialScore && (
                  <div
                    id="livePotentialScore"
                    className={`hidden sm:inline-flex items-center gap-1 min-h-[44px] px-2.5 rounded-xl border font-num font-bold transition-colors ${
                      freezeLeftSec > 0
                        ? 'border-cyan-400/70 bg-cyan-500/15 text-cyan-700 dark:text-cyan-200'
                        : 'border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    }`}
                    title={t('คะแนนสุทธิที่จะได้รับหากตอบถูกตอนนี้ (ลดลงตามเวลาและคำใบ้)', 'Points earned if answered correctly right now', '今正解した場合の獲得スコア')}
                  >
                    {freezeLeftSec > 0 ? <Snowflake className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>{t(`+${potentialScore.total} แต้ม`, `+${potentialScore.total} pts`, `+${potentialScore.total} 点`)}</span>
                  </div>
                )}
                <div className="hidden sm:inline-flex items-center gap-1.5 font-num font-bold text-slate-700 dark:text-slate-200 px-1">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span>{totalScore.toLocaleString()}</span>
                </div>
                <div
                  id="quizTimerBadge"
                  className={`hidden sm:inline-flex items-center gap-1 min-h-[44px] px-3 rounded-xl font-num font-bold border transition-colors ${
                    timerZone === 'frozen'
                      ? 'border-cyan-400 bg-cyan-500/20 text-cyan-700 dark:text-cyan-100 ring-2 ring-cyan-400/40'
                      : timerZone === 'danger'
                        ? `border-rose-500/60 bg-rose-500/15 text-rose-600 dark:text-rose-300 ${!answered && timeLeft < 5 && !perfProfile.reducedMotion ? 'quiz-timer-bounce' : ''}`
                        : timerZone === 'warn'
                          ? `border-amber-500/55 bg-amber-500/15 text-amber-700 dark:text-amber-300 ${!answered && timeLeft < 5 && !perfProfile.reducedMotion ? 'quiz-timer-bounce' : ''}`
                          : 'border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  }`}
                >
                  {freezeLeftSec > 0 ? (
                    <>
                      <Snowflake className="w-3.5 h-3.5" />
                      <span>
                        {t(`แช่เวลา ${freezeLeftSec.toFixed(1)}วิ • ${timeLeft.toFixed(1)}`, `Frozen ${freezeLeftSec.toFixed(1)}s • ${timeLeft.toFixed(1)}`, `停止 ${freezeLeftSec.toFixed(1)}秒 • ${timeLeft.toFixed(1)}`)}
                      </span>
                    </>
                  ) : (
                    <>
                      <Clock className="w-3.5 h-3.5" />
                      <span>{t(`${timeLeft.toFixed(1)} วิ`, `${timeLeft.toFixed(1)}s`, `${timeLeft.toFixed(1)}秒`)}</span>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Dynamic GPU-accelerated Timer Bar */}
          <div
            className={`h-2 sm:h-3 w-full rounded-full overflow-hidden transition-colors ${
              timerZone === 'frozen'
                ? 'bg-cyan-950/30 dark:bg-cyan-950/80 ring-1 ring-cyan-400/70'
                : 'bg-slate-200 dark:bg-slate-800'
            }`}
          >
            <div
              className={`h-full w-full origin-left transition-transform duration-100 ease-linear ${
                timerZone === 'frozen'
                  ? 'bg-gradient-to-r from-sky-300 via-cyan-400 to-blue-400'
                  : timerZone === 'danger'
                    ? 'bg-gradient-to-r from-rose-500 to-red-500 quiz-timer-bar-pulse'
                    : timerZone === 'warn'
                      ? 'bg-gradient-to-r from-amber-400 to-orange-500'
                      : 'bg-gradient-to-r from-emerald-400 to-teal-500'
              }`}
              style={{
                transform: `scaleX(${timerRatio})`,
                willChange: 'transform',
              }}
            />
          </div>

          {/* Power-up Drop Popup Banner */}
          {powerUpPopup.length > 0 && (
            <div
              id="powerUpDropBanner"
              role="status"
              className="rounded-2xl border border-fuchsia-400/50 bg-gradient-to-r from-emerald-500/15 via-amber-500/15 to-fuchsia-500/20 px-4 py-2.5 flex items-center justify-center gap-2 text-xs sm:text-sm font-bold text-slate-900 dark:text-white shadow-sm animate-pulse"
            >
              <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
              <span>
                {t('ได้รับไอเทม:', 'Power-up received:', 'アイテム獲得：')}{' '}
                {powerUpPopup
                  .map((p) => `${QUIZ_POWERUP_META[p].emoji} ${getQuizPowerUpText(p, QUIZ_POWERUP_META[p].label, QUIZ_POWERUP_META[p].desc, siteLang).name} x1`)
                  .join(' • ')}
                !
              </span>
            </div>
          )}

          {/* Visual / Audio Stage */}
          <QuizVisualStage
            question={currentQuestion}
            difficulty={selectedDiff}
            hintsUsed={hintsUsed}
            bonusTilesFromHint={bonusTilesFromHint}
            audioBonusSec={audioBonusSec}
            opaqueCells={opaqueCells}
            cellsReady={cellsReady}
            revealed={answered}
            revealAllUsed={revealAllUsed}
            impactEffect={impactEffect}
            roundSeed={roundSeed}
            questionKey={`${currentQuestion.id}_q${qIdx}_${roundSeed}`}
            elapsedSec={elapsedSec}
            timeLimitSec={roundTimeLimit}
            perfProfile={perfProfile}
            paused={pageHidden}
          />

          {/* Prompt right above Answers on mobile so Image + Question + ALL Choices fit on 1 screen */}
          <div className="space-y-1">
            <h2 className="font-display font-bold text-sm sm:text-xl text-slate-900 dark:text-white leading-snug">
              {currentQuestion.prompt}
            </h2>
            {hintMessages.length > 0 && (
              <div className="flex flex-col gap-0.5">
                {hintMessages.map((msg, i) => (
                  <div
                    key={i}
                    className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-amber-600 dark:text-amber-300 font-medium"
                  >
                    <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {t(`คำใบ้ #${i + 1}:`, `Hint #${i + 1}:`, `ヒント #${i + 1}:`)} {msg}
                    </span>
                  </div>
                ))}
              </div>
            )}
            {powerUpFeedback && !answered && (
              <div className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs text-cyan-700 dark:text-cyan-300 font-semibold">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>{powerUpFeedback}</span>
              </div>
            )}
          </div>

          {/* Multiple Choice Options — single full-width column on mobile so long names stay readable, 2 columns on tablet/desktop */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
            {currentQuestion.choices.map((choice, idx) => {
              const isCorrectChoice = idx === currentQuestion.correctIndex;
              const isPicked = idx === selectedChoice;
              const isEliminated = !answered && eliminatedChoices.includes(idx);
              const isJustEliminated = idx === recentlyEliminatedIdx;
              const isWrongPicked = answered && isPicked && !isCorrectChoice;
              let btnCls =
                'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-emerald-500 hover:bg-emerald-500/10 text-slate-900 dark:text-slate-100';
              if (answered) {
                if (isCorrectChoice) {
                  btnCls = `border-emerald-500 bg-emerald-500/18 text-emerald-700 dark:text-emerald-200 ${
                    perfProfile.enableGlow ? 'quiz-choice-glow' : ''
                  } ${isPicked && !perfProfile.reducedMotion ? 'quiz-correct-pop' : ''}`;
                } else if (isPicked) {
                  btnCls =
                    'border-rose-500 bg-rose-500/20 text-rose-700 dark:text-rose-200 shadow-md shadow-rose-500/20 quiz-choice-shake';
                } else {
                  btnCls =
                    'border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/40 text-slate-400 opacity-65';
                }
              } else if (isEliminated) {
                btnCls = `border-rose-500/35 bg-rose-950/15 dark:bg-rose-950/25 text-slate-400 dark:text-slate-500 line-through decoration-2 decoration-rose-500/70 opacity-60 quiz-eliminate-fold ${
                  isJustEliminated ? 'quiz-eliminate-pop ring-2 ring-rose-500/60' : ''
                }`;
              }

              const isSpanFull =
                (currentQuestion.choices.length === 5 && idx === 4) ||
                (currentQuestion.choices.length === 3 && idx === 2);
              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered || isEliminated}
                  onMouseEnter={() => {
                    if (!answered && !isEliminated && !perfProfile.isLite) {
                      audioEngine.playQuizHover();
                    }
                  }}
                  onClick={() => handleAnswer(idx)}
                  className={`relative overflow-hidden w-full min-h-[46px] sm:min-h-[54px] text-left px-3 sm:px-4 py-2.5 sm:py-3.5 rounded-xl sm:rounded-2xl border font-semibold text-[13px] sm:text-sm flex items-center gap-2.5 sm:gap-3 active:scale-[0.98] transition-[transform,opacity,background-color,border-color] duration-150 cursor-pointer disabled:cursor-default disabled:active:scale-100 ${isSpanFull ? 'sm:col-span-2' : ''} ${btnCls}`}
                >
                  {isJustEliminated && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-rose-400/55 to-transparent quiz-slash-sweep"
                    />
                  )}
                  <span
                    className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg border flex items-center justify-center font-num text-[11px] sm:text-xs font-bold shrink-0 ${
                      isEliminated
                        ? 'bg-rose-500/20 border-rose-500/40 text-rose-500'
                        : 'bg-white/80 dark:bg-slate-950/60 border-current/15'
                    }`}
                  >
                    {isEliminated ? <Lock className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> : String.fromCharCode(65 + idx)}
                  </span>
                  <span className="flex-1 min-w-0 leading-tight break-words">{choice}</span>
                  {isEliminated && (
                    <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-500/15 border border-rose-500/30 text-[10px] font-bold text-rose-500 dark:text-rose-300 shrink-0 no-underline">
                      <Lock className="w-2.5 h-2.5" />
                      <span>{t('ล็อคออก', 'Locked', '除外')}</span>
                    </span>
                  )}
                  {answered && isCorrectChoice && (
                    <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-500 shrink-0" />
                  )}
                  {isWrongPicked && (
                    <XCircle className="w-4 h-4 sm:w-5 sm:h-5 text-rose-500 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Compact Hint & Utility Row */}
          {!answered && (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5">
              <span className="inline-flex items-center justify-center gap-1 min-h-[38px] sm:min-h-[42px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/70 text-[11px] font-bold text-slate-600 dark:text-slate-300 font-num shrink-0">
                <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
                <span>{hintsRemaining}/{diffMeta.maxHints}</span>
              </span>
              <button
                type="button"
                id="btnHintLockWrong"
                onClick={handleLockWrongChoice}
                disabled={!canLockWrongChoice}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3.5 rounded-xl border border-rose-500/45 bg-rose-500/10 hover:bg-rose-500/20 disabled:opacity-40 disabled:cursor-not-allowed text-rose-700 dark:text-rose-300 text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer active:scale-[0.97] transition-transform"
              >
                <Scissors className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t(`ตัดผิด (${remainingLockHints})`, `Cut (${remainingLockHints})`, `除外 (${remainingLockHints})`)}
                  {quizSettings.hintPenaltyPoints > 0 ? ` -${quizSettings.hintPenaltyPoints}` : ''}
                </span>
              </button>
              <button
                type="button"
                id="btnHintRevealAll"
                onClick={handleRevealAllHint}
                disabled={!canRevealAllHint}
                className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 min-h-[38px] sm:min-h-[42px] px-2.5 sm:px-3.5 rounded-xl border border-amber-500/50 bg-amber-500/12 hover:bg-amber-500/25 disabled:opacity-40 disabled:cursor-not-allowed text-amber-700 dark:text-amber-300 text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer active:scale-[0.97] transition-transform"
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {revealAllUsed
                    ? t('เปิดแล้ว', 'Opened', '公開済')
                    : hintsRemaining <= 0
                      ? t('หมดสิทธิ์', 'No Hints', '終了')
                      : currentQuestion.mode === 'audio'
                        ? t(`ฟังยาว -${revealAllPenaltyPoints}`, `Full -${revealAllPenaltyPoints}`, `フル -${revealAllPenaltyPoints}`)
                        : t(`เปิดหมด -${revealAllPenaltyPoints}`, `All -${revealAllPenaltyPoints}`, `全公開 -${revealAllPenaltyPoints}`)}
                </span>
              </button>
              <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto sm:ml-auto">
                <button
                  type="button"
                  id="btnSkipQuestion"
                  onClick={handleSkipQuestion}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[42px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-[11px] sm:text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform"
                >
                  <SkipForward className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('ข้าม', 'Skip', 'スキップ')}</span>
                </button>
                <button
                  type="button"
                  id="btnReportQuestion"
                  onClick={() => {
                    if (!currentUser) {
                      openLoginInfo(
                        t(
                          '🔐 กรุณาเข้าสู่ระบบก่อนส่งรายงานปัญหาโจทย์ให้แอดมินครับ',
                          '🔐 Please sign in before reporting a question issue to admins.',
                          '🔐 問題の報告を送信するには先にログインしてください。'
                        )
                      );
                      return;
                    }
                    setReportOpen(true);
                  }}
                  aria-label={t('แจ้งปัญหาโจทย์ข้อนี้', 'Report this question', 'この問題を報告')}
                  className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 min-h-[38px] sm:min-h-[42px] px-3 rounded-xl border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 text-[11px] sm:text-xs font-semibold cursor-pointer active:scale-[0.97] transition-transform"
                >
                  <Flag className="w-3.5 h-3.5 shrink-0" />
                  <span>{t('แจ้งปัญหา', 'Report', '報告')}</span>
                </button>
              </div>
            </div>
          )}

          {/* Endless Power-up Bar (compact right below hints on mobile) */}
          {activeChallengeMode === 'all_mix' && !answered && (
            <div
              id="quizPowerUpBar"
              className="rounded-xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 px-2.5 sm:px-3 py-2 flex flex-wrap items-center justify-between gap-1.5 sm:gap-2"
            >
              <span className="hidden sm:inline text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {t(`ไอเทมตัวช่วย (ไม่หักแต้ม • สูงสุด ${POWERUP_MAX_STOCK}/ชิ้น)`, `Power-ups (No Penalty • Max ${POWERUP_MAX_STOCK})`, `アイテム（減点なし • 最大${POWERUP_MAX_STOCK}）`)}
              </span>
              <div className="flex items-center gap-1.5 sm:gap-2 w-full sm:w-auto justify-between sm:justify-end">
                <button
                  type="button"
                  id="btnPowerUpReveal"
                  disabled={!canUseRevealPowerUp}
                  onClick={handleUseRevealPowerUp}
                  className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 min-h-[38px] px-2 sm:px-3 rounded-xl border text-[11px] sm:text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${QUIZ_POWERUP_META.reveal.btnCls}`}
                >
                  <span>{QUIZ_POWERUP_META.reveal.emoji}</span>
                  <span>
                    {currentQuestion.mode === 'audio' ? `+${POWERUP_REVEAL_AUDIO_SEC}s` : `+${POWERUP_REVEAL_TILES}`}
                  </span>
                  <span className={`px-1 py-0.5 rounded font-num text-[10px] ${QUIZ_POWERUP_META.reveal.badgeCls}`}>
                    x{powerUps.reveal}
                  </span>
                </button>
                <button
                  type="button"
                  id="btnPowerUpCut"
                  disabled={!canUseCutPowerUp}
                  onClick={handleUseCutPowerUp}
                  className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 min-h-[38px] px-2 sm:px-3 rounded-xl border text-[11px] sm:text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${QUIZ_POWERUP_META.cut.btnCls}`}
                >
                  <span>{QUIZ_POWERUP_META.cut.emoji}</span>
                  <span>{t('ตัด', 'Cut', '除外')}{cutCountAvailable > 0 ? `-${cutCountAvailable}` : ''}</span>
                  <span className={`px-1 py-0.5 rounded font-num text-[10px] ${QUIZ_POWERUP_META.cut.badgeCls}`}>
                    x{powerUps.cut}
                  </span>
                </button>
                <button
                  type="button"
                  id="btnPowerUpFreeze"
                  disabled={!canUseFreezePowerUp}
                  onClick={handleUseFreezePowerUp}
                  className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-1 min-h-[38px] px-2 sm:px-3 rounded-xl border text-[11px] sm:text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${QUIZ_POWERUP_META.freeze.btnCls}`}
                >
                  <span>{QUIZ_POWERUP_META.freeze.emoji}</span>
                  <span>
                    {freezeLeftSec > 0 ? `${freezeLeftSec.toFixed(0)}s` : `${POWERUP_FREEZE_SEC}s`}
                  </span>
                  <span className={`px-1 py-0.5 rounded font-num text-[10px] ${QUIZ_POWERUP_META.freeze.badgeCls}`}>
                    x{powerUps.freeze}
                  </span>
                </button>
              </div>
            </div>
          )}

          {/* Live Potential Dynamic Score / Answer Feedback */}
          {!answered && potentialScore && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 border-t border-slate-100 dark:border-slate-800">
              <span>
                {t('คะแนนสุทธิตอนนี้:', 'Potential score:', '現在の獲得予定：')}{' '}
                <strong className="text-emerald-600 dark:text-emerald-400 font-num">
                  {t(`+${potentialScore.total.toLocaleString()} แต้ม`, `+${potentialScore.total.toLocaleString()} pts`, `+${potentialScore.total.toLocaleString()} 点`)}
                </strong>{' '}
                ({t(`ฐานขั้นต่ำ ${potentialScore.rawScore}`, `Base ${potentialScore.rawScore}`, `基礎 ${potentialScore.rawScore}`)} × {potentialScore.multiplier.toFixed(1)}
                {potentialScore.challengeMultiplier > 1 ? ` × ${potentialScore.challengeMultiplier.toFixed(1)}` : ''}
                {potentialScore.streakMultiplier > 1 ? ` × ${potentialScore.streakMultiplier.toFixed(1)}` : ''})
              </span>
              <button
                type="button"
                onClick={() => setView('lobby')}
                className="text-slate-400 hover:text-rose-500 underline-offset-2 hover:underline cursor-pointer"
              >
                {t('ออกจากการเล่น', 'Quit Round', '中断する')}
              </button>
            </div>
          )}

          {answered && lastScoreInfo && (
            <div
              className={`sticky bottom-2 z-20 sm:static rounded-2xl border p-3 sm:p-4 shadow-lg sm:shadow-none backdrop-blur-md sm:backdrop-blur-none flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3 ${
                selectedChoice === currentQuestion.correctIndex
                  ? 'border-emerald-500/50 bg-emerald-50/95 dark:bg-emerald-950/90 sm:bg-emerald-500/10'
                  : lastSkipped
                    ? 'border-slate-400/50 bg-slate-100/95 dark:bg-slate-900/90 sm:bg-slate-500/10'
                    : 'border-rose-500/50 bg-rose-50/95 dark:bg-rose-950/90 sm:bg-rose-500/10'
              }`}
            >
              <div className="space-y-1.5 text-xs min-w-0">
                <div className="font-bold text-sm text-slate-900 dark:text-white">
                  {selectedChoice === currentQuestion.correctIndex
                    ? t(
                        `ถูกต้อง! +${lastScoreInfo.total.toLocaleString()} แต้ม (×${lastScoreInfo.multiplier.toFixed(1)}${lastScoreInfo.challengeMultiplier > 1 ? ` ×${lastScoreInfo.challengeMultiplier.toFixed(1)}` : ''}${lastScoreInfo.streakMultiplier > 1 ? ` ×${lastScoreInfo.streakMultiplier.toFixed(1)}` : ''}${lastScoreInfo.hintPenaltyApplied > 0 ? ` • หักคำใบ้ -${lastScoreInfo.hintPenaltyApplied}` : ''})`,
                        `Correct! +${lastScoreInfo.total.toLocaleString()} pts (×${lastScoreInfo.multiplier.toFixed(1)}${lastScoreInfo.challengeMultiplier > 1 ? ` ×${lastScoreInfo.challengeMultiplier.toFixed(1)}` : ''}${lastScoreInfo.streakMultiplier > 1 ? ` ×${lastScoreInfo.streakMultiplier.toFixed(1)}` : ''}${lastScoreInfo.hintPenaltyApplied > 0 ? ` • hint -${lastScoreInfo.hintPenaltyApplied}` : ''})`,
                        `正解！+${lastScoreInfo.total.toLocaleString()} 点 (×${lastScoreInfo.multiplier.toFixed(1)}${lastScoreInfo.challengeMultiplier > 1 ? ` ×${lastScoreInfo.challengeMultiplier.toFixed(1)}` : ''}${lastScoreInfo.streakMultiplier > 1 ? ` ×${lastScoreInfo.streakMultiplier.toFixed(1)}` : ''}${lastScoreInfo.hintPenaltyApplied > 0 ? ` • ヒント -${lastScoreInfo.hintPenaltyApplied}` : ''})`
                      )
                    : lastSkipped
                      ? t(
                          `ข้ามข้อนี้ (0 แต้ม, รีเซ็ต Streak) • เฉลยคือ "${currentQuestion.choices[currentQuestion.correctIndex]}"`,
                          `Skipped (0 pts, streak reset) • Answer: "${currentQuestion.choices[currentQuestion.correctIndex]}"`,
                          `スキップ（0点・連続リセット）• 正解：「${currentQuestion.choices[currentQuestion.correctIndex]}」`
                        )
                      : selectedChoice === null
                        ? t(
                            `หมดเวลา! คำตอบคือ "${currentQuestion.choices[currentQuestion.correctIndex]}"`,
                            `Time's up! Answer: "${currentQuestion.choices[currentQuestion.correctIndex]}"`,
                            `時間切れ！正解：「${currentQuestion.choices[currentQuestion.correctIndex]}」`
                          )
                        : t(
                            `เสียดาย! คำตอบที่ถูกคือ "${currentQuestion.choices[currentQuestion.correctIndex]}"`,
                            `Wrong! Correct answer: "${currentQuestion.choices[currentQuestion.correctIndex]}"`,
                            `残念！正解：「${currentQuestion.choices[currentQuestion.correctIndex]}」`
                          )}
                </div>
                {currentQuestion.answerNote && (
                  <div className="text-slate-600 dark:text-slate-300">{currentQuestion.answerNote}</div>
                )}
                {lastDroppedPowerUps.length > 0 && (
                  <div className="inline-flex flex-wrap items-center gap-1.5 px-2.5 py-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 font-bold text-[11px]">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {t('ได้รับไอเทม:', 'Power-up received:', 'アイテム獲得：')}{' '}
                      {lastDroppedPowerUps
                        .map((p) => `${QUIZ_POWERUP_META[p].emoji} ${getQuizPowerUpText(p, QUIZ_POWERUP_META[p].label, QUIZ_POWERUP_META[p].desc, siteLang).name} x1`)
                        .join(' • ')}
                      !
                    </span>
                  </div>
                )}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentUser) {
                        openLoginInfo(
                          t(
                            '🔐 กรุณาเข้าสู่ระบบก่อนส่งรายงานปัญหาโจทย์ให้แอดมินครับ',
                            '🔐 Please sign in before reporting a question issue to admins.',
                            '🔐 問題の報告を送信するには先にログインしてください。'
                          )
                        );
                        return;
                      }
                      setReportOpen(true);
                    }}
                    className="inline-flex items-center gap-1 min-h-[36px] px-3 py-1.5 rounded-xl border border-rose-500/35 text-rose-600 dark:text-rose-300 hover:bg-rose-500/10 text-[11px] font-semibold cursor-pointer"
                  >
                    <Flag className="w-3 h-3" />
                    <span>{t('แจ้งปัญหาข้อนี้', 'Report Question', 'この問題を報告')}</span>
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="shrink-0 min-h-[44px] px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
              >
                {livesRemaining <= 0
                  ? t('หมดโอกาส — ดูสรุปคะแนน', 'Out of Lives — Results', 'ライフ切れ・結果へ')
                  : activeChallengeMode === 'all_mix'
                    ? t('ข้อถัดไป →', 'Next →', '次の問題 →')
                    : qIdx + 1 < deck.length
                      ? t('ข้อถัดไป →', 'Next →', '次の問題 →')
                      : t('ดูสรุปคะแนน', 'View Results', '結果を見る')}
              </button>
            </div>
          )}
        </section>
      )}

      {/* SUMMARY VIEW */}
      {view === 'summary' && (
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-6 sm:p-8 space-y-6">
          <div className="text-center space-y-2">
            <Trophy className="w-12 h-12 text-amber-500 mx-auto" />
            <h2 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
              {activeChallengeMode === 'all_mix'
                ? t(
                    `จบโหมด Endless! คะแนนรวม ${totalScore.toLocaleString()} แต้ม`,
                    `Endless Over! Final Score: ${totalScore.toLocaleString()} pts`,
                    `エンドレス終了！合計 ${totalScore.toLocaleString()} 点`
                  )
                : t(
                    `จบเกมแล้ว! คะแนนรวม ${totalScore.toLocaleString()} แต้ม`,
                    `Game Complete! Final Score: ${totalScore.toLocaleString()} pts`,
                    `クイズ完了！合計 ${totalScore.toLocaleString()} 点`
                  )}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {activeChallengeMode === 'all_mix'
                ? t(`ตอบถูก ${correctCount} ข้อ • ผ่านไป ${records.length} ข้อ`, `${correctCount} correct • ${records.length} played`, `正解 ${correctCount}問 • 挑戦 ${records.length}問`)
                : t(`ตอบถูก ${correctCount}/${deck.length} ข้อ`, `${correctCount}/${deck.length} correct`, `正解 ${correctCount}/${deck.length}問`)}
              {skippedCount > 0 ? t(` • ข้าม ${skippedCount}`, ` • ${skippedCount} skipped`, ` • スキップ ${skippedCount}`) : ''} • {t(`ผิด ${mistakesCount}/${QUIZ_MAX_LIVES}`, `Mistakes ${mistakesCount}/${QUIZ_MAX_LIVES}`, `ミス ${mistakesCount}/${QUIZ_MAX_LIVES}`)} • {t(`ใช้เวลารวม ${totalTimeSec.toFixed(1)} วินาที`, `Total time ${totalTimeSec.toFixed(1)}s`, `合計時間 ${totalTimeSec.toFixed(1)}秒`)} • {t('ระดับ', 'Difficulty', '難易度')}{' '}
              {getQuizDifficultyLabel(selectedDiff, siteLang)}
              {activeChallengeMode === 'all_mix' && maxStreak >= STREAK_START_COUNT
                ? t(` • 🔥 Streak สูงสุด ${maxStreak}`, ` • 🔥 Best Streak ${maxStreak}`, ` • 🔥 最高連続 ${maxStreak}`)
                : ''}
            </p>
            {roundScoreBonus.totalBonus > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1 text-[11px] font-bold">
                <span className="px-2.5 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 font-num">
                  {t(`โบนัสจบครบ +${roundScoreBonus.completionBonus}`, `Clear Bonus +${roundScoreBonus.completionBonus}`, `完走ボーナス +${roundScoreBonus.completionBonus}`)}
                </span>
                {roundScoreBonus.perfectBonus > 0 && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-700 dark:text-amber-300 font-num">
                    {t(`โบนัสเพอร์เฟกต์ +${roundScoreBonus.perfectBonus}`, `Perfect Bonus +${roundScoreBonus.perfectBonus}`, `全問正解ボーナス +${roundScoreBonus.perfectBonus}`)}
                  </span>
                )}
              </div>
            )}
          </div>

          {/* BGT Crystal Reward Card (Anti-Farm Daily Cap) */}
          {roundCrystalReward && !isTestActive && (
            <div className="max-w-lg mx-auto rounded-2xl border border-sky-500/35 bg-gradient-to-br from-sky-500/10 via-indigo-500/10 to-emerald-500/10 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 font-display font-bold text-sm text-sky-700 dark:text-sky-200">
                  <Gem className="w-4 h-4 text-sky-500 shrink-0" />
                  <span>{t('รางวัลผลึก BGT จากรอบนี้', 'BGT Crystal Reward', 'BGTクリスタル報酬')}</span>
                </div>
                {currentUser ? (
                  <span className="px-3 py-1 rounded-xl bg-sky-600 text-white font-num font-extrabold text-sm shadow-sm">
                    {roundCrystalReward.finalEarned > 0
                      ? `+${roundCrystalReward.finalEarned.toLocaleString()} ${POINT_UNIT}`
                      : roundCrystalReward.cappedOut
                        ? t('ครบโควต้าวันนี้แล้ว', 'Daily Cap Hit', '本日の上限到達')
                        : `0 ${POINT_UNIT}`}
                  </span>
                ) : (
                  <span className="px-2.5 py-1 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-700 dark:text-amber-200 font-num font-bold text-xs">
                    {t(
                      `ล็อกอินเพื่อรับ +${roundCrystalReward.previewEarned} ${POINT_UNIT}`,
                      `Sign in for +${roundCrystalReward.previewEarned} ${POINT_UNIT}`,
                      `ログインで+${roundCrystalReward.previewEarned} ${POINT_UNIT}`
                    )}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5 text-[11px] font-medium">
                {roundCrystalReward.correctBonus > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-num">
                    {t(`ตอบถูก +${roundCrystalReward.correctBonus}`, `Correct +${roundCrystalReward.correctBonus}`, `正解 +${roundCrystalReward.correctBonus}`)}
                  </span>
                )}
                {roundCrystalReward.endlessBonus > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300 font-num">
                    {t(`Endless +${roundCrystalReward.endlessBonus}`, `Endless +${roundCrystalReward.endlessBonus}`, `エンドレス +${roundCrystalReward.endlessBonus}`)}
                  </span>
                )}
                {roundCrystalReward.completionBonus > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-white/70 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-num">
                    {t(`จบเกม +${roundCrystalReward.completionBonus}`, `Clear +${roundCrystalReward.completionBonus}`, `クリア +${roundCrystalReward.completionBonus}`)}
                  </span>
                )}
                {roundCrystalReward.perfectBonus > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-700 dark:text-amber-300 font-num">
                    {t(`เพอร์เฟกต์ +${roundCrystalReward.perfectBonus}`, `Perfect +${roundCrystalReward.perfectBonus}`, `全問正解 +${roundCrystalReward.perfectBonus}`)}
                  </span>
                )}
                {roundCrystalReward.dailyBonus > 0 && (
                  <span className="px-2 py-0.5 rounded-lg bg-fuchsia-500/20 border border-fuchsia-500/40 text-fuchsia-700 dark:text-fuchsia-300 font-num">
                    {t(`Daily +${roundCrystalReward.dailyBonus}`, `Daily +${roundCrystalReward.dailyBonus}`, `デイリー +${roundCrystalReward.dailyBonus}`)}
                  </span>
                )}
                {currentUser && (
                  <span className="px-2 py-0.5 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-700 dark:text-sky-300 font-num">
                    {t(`เรตวันนี้ ${roundCrystalReward.rateLabel}`, `Daily rate ${roundCrystalReward.rateLabel}`, `本日レート ${roundCrystalReward.rateLabel}`)}
                  </span>
                )}
              </div>

              {currentUser ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] text-slate-500 dark:text-slate-400 font-num">
                    <span>{t('โควต้าผลึก Quiz วันนี้ (รีเซ็ต 00:00 น. เวลาไทย)', 'Daily Quiz Crystal Cap (resets midnight BKK)', '本日のクイズクリスタル上限')}</span>
                    <span className="font-bold text-slate-700 dark:text-slate-200">
                      {roundCrystalReward.dailyAfter}/{QUIZ_DAILY_CRYSTAL_CAP} {POINT_UNIT}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-sky-500 via-indigo-500 to-emerald-500 transition-all duration-500"
                      style={{
                        width: `${Math.min(100, Math.round((roundCrystalReward.dailyAfter / QUIZ_DAILY_CRYSTAL_CAP) * 100))}%`,
                      }}
                    />
                  </div>
                </div>
              ) : roundCrystalReward.previewEarned > 0 ? (
                <div className="flex items-center justify-between gap-2 text-[11px] text-amber-800 dark:text-amber-200">
                  <span>{t('สมัครหรือเข้าสู่ระบบฟรีเพื่อเก็บผลึก BGT และสะสมกรอบแฟนตัวยง Top 3!', 'Sign in free to collect BGT Crystals and compete for Top 3 frames!', '無料ログインでBGTクリスタルとTop3フレームを獲得しよう！')}</span>
                  <button
                    type="button"
                    onClick={openLoginGate}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-bold shrink-0 cursor-pointer"
                  >
                    {t('เข้าสู่ระบบ', 'Sign In', 'ログイン')}
                  </button>
                </div>
              ) : null}
            </div>
          )}

          {/* Share Result Card (Copy Emoji Summary + Download Canvas PNG) */}
          <QuizShareCard
            playerName={activePlayerName}
            records={records}
            totalScore={totalScore}
            totalTimeSec={totalTimeSec}
            difficulty={selectedDiff}
            challengeMode={activeChallengeMode}
            maxStreak={maxStreak}
            onNotify={showToast}
          />

          {/* Auto-Save Status Card (no manual Save Score button needed) */}
          {isTestActive ? (
            <div className="max-w-md mx-auto rounded-2xl border border-sky-500/40 bg-sky-500/10 p-4 text-center space-y-3">
              <div className="flex items-center justify-center gap-2 text-sky-700 dark:text-sky-200 text-xs font-bold">
                <FlaskConical className="w-4 h-4" />
                <span>{t('ผลรอบนี้เป็นโหมดทดสอบ — ไม่บันทึกลงตารางคะแนนจริง', 'Test mode run — not saved to the real leaderboard', 'テストモードのためランキングには記録されません')}</span>
              </div>
              <div className="flex flex-wrap gap-2 justify-center">
                <button
                  type="button"
                  onClick={() => setView('lobby')}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  {t('ทดสอบอีกครั้ง', 'Test Again', 'もう一度テスト')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuizTestMode(false);
                    setView('lobby');
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  {t('ออกจากการทดสอบ', 'Exit Test Mode', 'テスト終了')}
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-md mx-auto rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-3 text-center">
              {(autoSaveStatus.kind === 'saved_new_best' || autoSaveStatus.kind === 'saved_first') && (
                <div className="rounded-xl border border-amber-400/60 bg-amber-500/15 px-3.5 py-2.5 text-xs font-bold text-amber-800 dark:text-amber-200 flex items-center justify-center gap-2">
                  <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>
                    {autoSaveStatus.kind === 'saved_new_best'
                      ? t(
                          `สถิติใหม่! บันทึกอัตโนมัติแล้ว (+${(autoSaveStatus.score - autoSaveStatus.prevBest).toLocaleString()} แต้มจากสถิติเดิม)`,
                          `New Personal Best! Auto-saved (+${(autoSaveStatus.score - autoSaveStatus.prevBest).toLocaleString()} pts)`,
                          `自己ベスト更新！自動保存しました（+${(autoSaveStatus.score - autoSaveStatus.prevBest).toLocaleString()} 点）`
                        )
                      : t(
                          `บันทึกสถิติแรกของคุณ ${autoSaveStatus.score.toLocaleString()} แต้มลงตารางอันดับอัตโนมัติแล้ว!`,
                          `First Endless score (${autoSaveStatus.score.toLocaleString()} pts) auto-saved to the leaderboard!`,
                          `初記録（${autoSaveStatus.score.toLocaleString()} 点）をランキングに自動保存しました！`
                        )}
                  </span>
                </div>
              )}

              {autoSaveStatus.kind === 'not_best' && (
                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t(
                    `สถิติสูงสุดของคุณยังอยู่ที่ ${autoSaveStatus.best.toLocaleString()} แต้ม (ระบบบันทึกอัตโนมัติเฉพาะตอนทำลายสถิติใหม่)`,
                    `Your best Endless score stays at ${autoSaveStatus.best.toLocaleString()} pts (auto-saves only on a new personal best).`,
                    `自己ベストは ${autoSaveStatus.best.toLocaleString()} 点のままです（記録更新時のみ自動保存されます）。`
                  )}
                </div>
              )}

              {autoSaveStatus.kind === 'no_correct' && (
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {t(
                    'ต้องตอบถูกอย่างน้อย 1 ข้อเพื่อบันทึกสถิติลงตารางอันดับ',
                    'Answer at least 1 question correctly to record a leaderboard score.',
                    'ランキング記録には1問以上の正解が必要です。'
                  )}
                </div>
              )}

              {autoSaveStatus.kind === 'practice_mode' && (
                <div className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {t(
                    'โหมดฝึกมือ / สะสมผลึก BGT — อันดับ Top 3 แฟนตัวยงแข่งกันที่โหมด All-Mix Endless (บันทึกอัตโนมัติเมื่อทำสถิติใหม่)',
                    'Practice & Crystal mode — Top 3 leaderboard ranks are competed in All-Mix Endless (auto-saved on new best).',
                    '練習＆クリスタル獲得モード — Top3ランキングはオールミックス・エンドレスで競います（記録更新時に自動保存）。'
                  )}
                </div>
              )}

              {autoSaveStatus.kind === 'guest_prompt' && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200 text-left">
                  <span>
                    {t(
                      `ทำได้ ${autoSaveStatus.score.toLocaleString()} แต้ม! เข้าสู่ระบบเพื่อให้ระบบบันทึกสถิติอัตโนมัติขึ้นตารางอันดับออนไลน์`,
                      `You scored ${autoSaveStatus.score.toLocaleString()} pts! Sign in to auto-save scores to the online leaderboard.`,
                      `${autoSaveStatus.score.toLocaleString()} 点獲得！ログインするとランキングに自動保存されます。`
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={openLoginGate}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-semibold shrink-0 cursor-pointer"
                  >
                    {t('เข้าสู่ระบบ', 'Sign In', 'ログイン')}
                  </button>
                </div>
              )}

              <div className="flex flex-wrap gap-2 justify-center">
                {autoSaveStatus.kind === 'practice_mode' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMode('all');
                      setView('lobby');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-gradient-to-r from-orange-500 to-emerald-600 hover:opacity-95 text-white font-bold text-xs cursor-pointer"
                  >
                    <Flame className="w-3.5 h-3.5" />
                    <span>{t('ลองโหมด Endless ชิงอันดับ', 'Play Endless Ranked', 'エンドレスに挑戦')}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setView('leaderboard')}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:border-emerald-500/50 text-xs font-semibold cursor-pointer"
                >
                  {t('ดูตารางคะแนน', 'View Leaderboard', 'ランキングを見る')}
                </button>
                <button
                  type="button"
                  onClick={() => setView('lobby')}
                  className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                >
                  {t('เล่นอีกครั้ง', 'Play Again', 'もう一度遊ぶ')}
                </button>
              </div>
            </div>
          )}

          {/* Breakdown per question */}
          <div className="space-y-2">
            <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-200">
              {t('สรุปคำตอบรายข้อ', 'Question Breakdown', '問題別リザルト')}
            </h3>
            <div className="space-y-2 max-h-72 overflow-y-auto bgt-scroll pr-1">
              {records.map((r, i) => (
                <div
                  key={r.question.id + i}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="font-semibold truncate text-slate-900 dark:text-white">
                      {i + 1}. {r.question.prompt}
                    </div>
                    <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-2">
                      <span>{t('เฉลย:', 'Answer:', '正解：')} {r.question.choices[r.question.correctIndex]}</span>
                      <span>• {r.skipped ? t('ข้ามข้อ', 'Skipped', 'スキップ') : t(`ใช้เวลา ${r.timeUsedSec} วิ`, `${r.timeUsedSec}s`, `${r.timeUsedSec}秒`)}</span>
                      <span>• {t(`คำใบ้ ${r.hintsUsed}`, `Hints ${r.hintsUsed}`, `ヒント ${r.hintsUsed}`)}{r.hintPenaltyApplied > 0 ? ` (-${r.hintPenaltyApplied})` : ''}</span>
                    </div>
                  </div>
                  <div
                    className={`shrink-0 font-num font-bold ${
                      r.isCorrect
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : r.skipped
                          ? 'text-slate-400'
                          : 'text-rose-500'
                    }`}
                  >
                    {r.isCorrect ? `+${r.scoreEarned}` : r.skipped ? t('ข้าม', 'Skip', 'Skip') : '0'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* LEADERBOARD VIEW */}
      {view === 'leaderboard' && (
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 sm:p-6 space-y-5">
          {/* Header (Single Unified Hall of Fame) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="space-y-0.5">
              <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white flex items-center gap-2">
                <Crown className="w-6 h-6 text-amber-400" />
                <span>{t('ทำเนียบแฟนตัวยง Quiz', 'Quiz Hall of Fame', 'クイズ殿堂ランキング')}</span>
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400">
                {t(
                  'เก็บสถิติสูงสุดรอบเดียวต่อคน (Best Run) • ระบบบันทึกอัตโนมัติเมื่อทำลายสถิติในโหมด All-Mix Endless • Top 3 รับกรอบและฉายาพิเศษ (โดนแซงคืนอัตโนมัติ)',
                  'Best single run per player • Auto-saved when you set a new personal best in All-Mix Endless • Top 3 earn exclusive frames & titles (auto-revoked if overtaken)',
                  '1人1記録（自己ベスト）• オールミックス・エンドレスの記録更新時に自動保存 • Top3に専用フレーム＆称号（抜かれると自動回収）'
                )}
              </p>
            </div>
            <span className="inline-flex items-center self-start sm:self-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/12 border border-amber-500/35 text-amber-700 dark:text-amber-300 text-xs font-bold shrink-0">
              <Trophy className="w-3.5 h-3.5" />
              <span>{t('สถิติสูงสุด (Auto-Save)', 'Best Run (Auto-Save)', '自己ベスト（自動保存）')}</span>
            </span>
          </div>

          {/* Superfan Top 3 Rewards Showcase */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {([1, 2, 3] as const).map((rank) => {
              const decoId = getQuizFanDecorationId(rank) || 'none';
              const rawTitle = getQuizFanTitle(rank) || '';
              const localizedTitle = getLocalizedTitleByThai(rawTitle, 1, siteLang);
              const holder = globalBestBoard[rank - 1];
              const isMine = myQuizRank === rank;
              const styleCls =
                rank === 1
                  ? 'border-amber-400/65 bg-gradient-to-br from-amber-500/18 via-yellow-500/8 to-transparent fan-card-glow-1'
                  : rank === 2
                    ? 'border-sky-300/60 bg-gradient-to-br from-sky-400/15 via-slate-400/8 to-transparent fan-card-glow-2'
                    : 'border-orange-400/55 bg-gradient-to-br from-orange-500/15 via-amber-800/8 to-transparent fan-card-glow-3';
              return (
                <div
                  key={rank}
                  className={`rounded-2xl border p-2.5 flex items-center gap-3 ${styleCls} ${isMine ? 'ring-2 ring-emerald-500/50' : ''}`}
                >
                  <AvatarFrame src={holder?.avatar} name={holder?.name || String(rank)} decorationId={decoId} size="sm" />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="min-w-0">
                      <TitleBadge
                        rawTitle={rawTitle}
                        rank={rank}
                        lang={siteLang}
                        size="xs"
                        fallback={localizedTitle}
                      />
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {holder
                        ? t(`ผู้ครองปัจจุบัน: ${holder.name}`, `Holder: ${holder.name}`, `保持者: ${holder.name}`)
                        : t('ตำแหน่งว่าง — รอคุณมาครอง!', 'Open slot — claim it!', '空席 — 挑戦しよう！')}
                    </div>
                  </div>
                  {isMine && (
                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[9px] font-bold shrink-0">
                      {t('ของคุณ', 'You', 'あなた')}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* Search Bar + Total Players Count */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={lbSearch}
                onChange={(e) => setLbSearch(e.target.value)}
                placeholder={t('ค้นหาชื่อผู้เล่น...', 'Search player name...', 'プレイヤー名で検索...')}
                className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80 text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400"
              />
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 font-num shrink-0 px-1">
              {t(`ผู้เล่นทั้งหมด ${dedupedBoard.length} คน`, `${dedupedBoard.length} unique players`, `参加者 ${dedupedBoard.length}人`)}
            </div>
          </div>

          {/* Pinned "Your Rank" Bar */}
          <div className="rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-3 flex flex-wrap items-center justify-between gap-3">
            {currentUser ? (
              myBoardStanding ? (
                <>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="px-2.5 py-1 rounded-xl bg-emerald-600 text-white font-num font-extrabold text-xs shrink-0">
                      #{myBoardStanding.rank}
                    </span>
                    <AvatarFrame
                      src={myUserRecord.customAvatar || currentUser.avatar}
                      name={activePlayerName}
                      decorationId={
                        resolveEffectiveQuizCosmetics(
                          myUserRecord.decoration,
                          myUserRecord.equippedTitle,
                          myQuizRank
                        ).decoration
                      }
                      size="xs"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                        {t('อันดับของคุณ:', 'Your Rank:', 'あなたの順位：')} {activePlayerName}
                      </div>
                      <div className="text-[11px] text-emerald-800 dark:text-emerald-200 font-num">
                        {myBoardStanding.rank <= 3
                          ? t('🎉 คุณกำลังครองยศแฟนตัวยง Top 3!', '🎉 You hold a Top 3 Superfan rank!', '🎉 Top3ガチ勢ランク保持中！')
                          : thirdPlaceScore > myBoardStanding.entry.totalScore
                            ? t(
                                `อีก ${(thirdPlaceScore - myBoardStanding.entry.totalScore + 1).toLocaleString()} แต้มจะติด Top 3!`,
                                `${(thirdPlaceScore - myBoardStanding.entry.totalScore + 1).toLocaleString()} pts away from Top 3!`,
                                `Top3まであと ${(thirdPlaceScore - myBoardStanding.entry.totalScore + 1).toLocaleString()} 点！`
                              )
                            : t('เล่นเพิ่มเพื่อทำลายสถิติของคุณ!', 'Play again to beat your personal best!', '自己ベスト更新を目指そう！')}
                      </div>
                    </div>
                  </div>
                  <div className="text-right font-num shrink-0">
                    <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300">
                      {myBoardStanding.entry.totalScore.toLocaleString()} {t('แต้ม', 'pts', '点')}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">
                      {myBoardStanding.entry.totalTimeSec.toFixed(1)}s • {myBoardStanding.entry.correctCount}/{myBoardStanding.entry.totalQuestions}
                    </div>
                  </div>
                </>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-2 w-full text-xs">
                  <span className="text-emerald-900 dark:text-emerald-100 font-medium">
                    {t(
                      'คุณยังไม่มีสถิติบนทำเนียบ — เริ่มเล่นเพื่อขึ้นแท่นและลุ้นกรอบแฟนตัวยง Top 3!',
                      'No record on the leaderboard yet — play now to claim a Top 3 Superfan frame!',
                      'まだ記録がありません。プレイしてTop3フレームを目指そう！'
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setView('lobby')}
                    className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer shrink-0"
                  >
                    {t('ไปเล่นเลย', 'Play Now', 'プレイする')}
                  </button>
                </div>
              )
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 w-full text-xs">
                <span className="text-slate-700 dark:text-slate-200 font-medium">
                  {t(
                    'เข้าสู่ระบบเพื่อบันทึกอันดับออนไลน์ สะสมผลึก BGT และชิงกรอบแฟนตัวยง Top 3!',
                    'Sign in to save your online rank, earn BGT Crystals, and claim Top 3 frames!',
                    'ログインしてランキング登録・クリスタル獲得・Top3フレームに挑戦しよう！'
                  )}
                </span>
                <button
                  type="button"
                  onClick={openLoginGate}
                  className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer shrink-0"
                >
                  {t('เข้าสู่ระบบ', 'Sign In', 'ログイン')}
                </button>
              </div>
            )}
          </div>

          {dedupedBoard.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 py-12 px-4 text-center space-y-2">
              <Trophy className="w-10 h-10 text-amber-400/70 mx-auto" />
              <div className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                {t(
                  'ยังไม่มีสถิติในทำเนียบ มาเป็นคนแรกที่ขึ้นแท่นอันดับ 1 กันเลย!',
                  'No records yet. Be the first to take #1 on the podium!',
                  'まだ記録がありません。最初の1位を目指そう！'
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Elevated Top 3 Podium (visible even on 360px mobile) */}
              {!normalizedLbSearch && podiumTop3.length > 0 && (
                <div className="grid grid-cols-3 gap-2 sm:gap-3 items-end pt-3">
                  {([1, 0, 2] as const).map((slotIdx) => {
                    const item = podiumTop3[slotIdx];
                    if (!item) {
                      return (
                        <div
                          key={`empty_${slotIdx}`}
                          className={`rounded-2xl border border-dashed border-slate-300/70 dark:border-slate-700/80 bg-slate-50/40 dark:bg-slate-900/30 p-3 flex flex-col items-center justify-center text-center text-[10px] text-slate-400 ${
                            slotIdx === 0 ? 'min-h-[168px]' : 'min-h-[138px]'
                          }`}
                        >
                          <span className="font-num font-bold text-xs opacity-60">#{slotIdx + 1}</span>
                          <span>{t('ว่าง', 'Open', '空席')}</span>
                        </div>
                      );
                    }
                    const { entry, rank } = item;
                    const decoId = getQuizFanDecorationId(rank as 1 | 2 | 3) || 'none';
                    const isGold = rank === 1;
                    const isSilver = rank === 2;
                    const cardCls = isGold
                      ? 'min-h-[184px] sm:min-h-[200px] border-amber-400/75 bg-gradient-to-b from-amber-500/22 via-amber-500/10 to-slate-900/45 fan-card-glow-1'
                      : isSilver
                        ? 'min-h-[154px] sm:min-h-[170px] border-sky-300/65 bg-gradient-to-b from-sky-400/18 via-slate-400/10 to-slate-900/35 fan-card-glow-2'
                        : 'min-h-[146px] sm:min-h-[162px] border-orange-400/60 bg-gradient-to-b from-orange-500/18 via-amber-800/10 to-slate-900/35 fan-card-glow-3';
                    const badgeCls = isGold
                      ? 'bg-amber-400 text-amber-950'
                      : isSilver
                        ? 'bg-slate-200 text-slate-900'
                        : 'bg-orange-400 text-orange-950';
                    return (
                      <div
                        key={entry.id}
                        className={`rounded-2xl border p-2 sm:p-3 flex flex-col items-center justify-end text-center gap-1.5 relative transition-transform hover:-translate-y-0.5 ${cardCls}`}
                      >
                        {isGold && (
                          <Crown className="w-5 h-5 text-amber-400 absolute -top-3 drop-shadow" />
                        )}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-num font-black ${badgeCls}`}>
                          #{rank}
                        </span>
                        <AvatarFrame
                          src={entry.avatar}
                          name={entry.name}
                          decorationId={decoId}
                          size={isGold ? 'md' : 'sm'}
                        />
                        <div className="font-display font-bold text-[11px] sm:text-sm text-slate-900 dark:text-white w-full truncate">
                          {entry.name}
                        </div>
                        <div className={`font-num font-extrabold text-xs sm:text-base ${isGold ? 'text-amber-500 dark:text-amber-300' : isSilver ? 'text-sky-600 dark:text-sky-300' : 'text-orange-600 dark:text-orange-300'}`}>
                          {entry.totalScore.toLocaleString()}
                        </div>
                        <span className="px-1.5 py-0.5 rounded-md bg-slate-900/60 border border-white/10 text-[9px] font-semibold text-slate-200">
                          {entry.challengeMode === 'all_mix'
                            ? 'Endless'
                            : entry.challengeMode === 'daily'
                              ? 'Daily'
                              : entry.difficulty === 'mixed'
                                ? t('รวม', 'Mixed', '混合')
                                : getQuizDifficultyLabel(entry.difficulty, siteLang)}
                        </span>
                        <div className="text-[9px] sm:text-[10px] text-slate-500 dark:text-slate-400 font-num leading-tight">
                          {entry.totalTimeSec.toFixed(1)}s • {entry.correctCount}/{entry.totalQuestions}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Capped Scrollable List for Ranks #4+ (or search results) */}
              {searchMatchedRows.length > 0 ? (
                <div className="space-y-2 max-h-[420px] overflow-y-auto bgt-scroll pr-1">
                  {searchMatchedRows.map(({ entry, rank }) => {
                    const isMe = Boolean(currentUser && entry.uid === currentUser.id);
                    const decoId = rank <= 3 ? getQuizFanDecorationId(rank as 1 | 2 | 3) || 'none' : 'none';
                    return (
                      <div
                        key={entry.id}
                        className={`rounded-2xl border p-3 flex items-center justify-between gap-3 ${
                          isMe
                            ? 'border-emerald-500/60 bg-emerald-500/10'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                          <span className="w-8 text-center font-num font-bold text-xs sm:text-sm text-slate-600 dark:text-slate-300 shrink-0">
                            #{rank}
                          </span>
                          <AvatarFrame src={entry.avatar} name={entry.name} decorationId={decoId} size="xs" />
                          <div className="min-w-0">
                            <div className="font-semibold text-xs sm:text-sm truncate text-slate-900 dark:text-white flex items-center gap-1.5">
                              <span className="truncate">{entry.name}</span>
                              {isMe && (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-600 text-white text-[9px] font-bold shrink-0">
                                  {t('คุณ', 'You', 'あなた')}
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] sm:text-[11px] text-slate-500 flex flex-wrap items-center gap-x-1.5">
                              <span className="px-1.5 py-0.5 rounded bg-slate-200/70 dark:bg-slate-800 text-[9px] sm:text-[10px] font-semibold text-slate-700 dark:text-slate-200">
                                {entry.challengeMode === 'all_mix'
                                  ? 'Endless'
                                  : entry.challengeMode === 'daily'
                                    ? 'Daily'
                                    : entry.difficulty === 'mixed'
                                      ? t('รวม', 'Mixed', '混合')
                                      : getQuizDifficultyLabel(entry.difficulty, siteLang)}
                              </span>
                              <span>•</span>
                              <span>{t(`ถูก ${entry.correctCount}/${entry.totalQuestions}`, `${entry.correctCount}/${entry.totalQuestions}`, `${entry.correctCount}/${entry.totalQuestions}`)}</span>
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-num font-bold text-xs sm:text-sm text-emerald-600 dark:text-emerald-400">
                            {entry.totalScore.toLocaleString()} {t('แต้ม', 'pts', '点')}
                          </div>
                          <div className="font-num text-[10px] sm:text-[11px] text-slate-500">
                            {entry.totalTimeSec.toFixed(1)}s
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : normalizedLbSearch ? (
                <div className="text-center py-8 text-xs text-slate-400">
                  {t(`ไม่พบผู้เล่นชื่อ "${lbSearch}"`, `No players matching "${lbSearch}"`, `「${lbSearch}」に一致するプレイヤーが見つかりません`)}
                </div>
              ) : null}
            </div>
          )}
        </section>
      )}

      {/* Full-viewport edge vignette flash on Wrong Answer / Timeout */}
      {impactEffect === 'wrong' && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 quiz-vignette-wrong" />
      )}
      {impactEffect === 'timeout' && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 quiz-vignette-timeout" />
      )}

      {/* Report Question Modal */}
      <QuizReportModal
        open={reportOpen}
        question={currentQuestion}
        reporterName={activePlayerName}
        reporterUid={currentUser?.id}
        onClose={() => setReportOpen(false)}
        onSubmit={submitQuizReport}
      />
    </div>
  );
}
