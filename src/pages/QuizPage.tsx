import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  FlaskConical,
  Grid,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  Lock,
  Medal,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trophy,
  Unlock,
  UserCircle2,
  Volume2,
  VolumeX,
  Wrench,
  XCircle,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { audioEngine } from '../lib/audio';
import {
  CHAR_ALPHA_MIN_RATIO,
  QUIZ_DIFFICULTY_META,
  QUIZ_MIN_SCORE,
  QUIZ_MODE_META,
  buildRandomizedQuizDeck,
  calculateQuizScore,
  detectOpaqueGridCells,
  getCgBlurPx,
  getProgressiveRevealedTileCount,
  getRevealedTileIndices,
  getTickIntervalMs,
  resolveModeHintAction,
  shuffleArray,
  sortQuizLeaderboard,
  type QuizDifficulty,
  type QuizMode,
  type QuizQuestion,
} from '../lib/quiz';
import { isVerifiedVoteAdmin, sanitizeSafeImageSrc } from '../lib/rules';
import { AvatarFrame } from '../components/AvatarFrame';

type ViewMode = 'lobby' | 'playing' | 'summary' | 'leaderboard';

interface RoundRecord {
  question: QuizQuestion;
  selectedIndex: number | null;
  isCorrect: boolean;
  timeUsedSec: number;
  hintsUsed: number;
  hintPenaltyApplied: number;
  scoreEarned: number;
}

const MODE_ORDER: QuizMode[] = ['character', 'audio', 'background', 'cg'];
const DIFF_ORDER: QuizDifficulty[] = ['easy', 'medium', 'hard'];

function ModeIcon({ mode, className = 'w-4 h-4' }: { mode: QuizMode; className?: string }) {
  switch (mode) {
    case 'character':
      return <UserCircle2 className={className} />;
    case 'audio':
      return <Volume2 className={className} />;
    case 'background':
      return <Grid className={className} />;
    case 'cg':
      return <ImageIcon className={className} />;
  }
}

function AudioQuizPlayer({
  src,
  autoPauseKey,
  snippetSec,
  startOffsetSec = 0,
}: {
  src: string;
  autoPauseKey: string;
  snippetSec: number;
  startOffsetSec?: number;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const snippetTimerRef = useRef<number | null>(null);
  const actualStartRef = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [audioErr, setAudioErr] = useState(false);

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

  useEffect(() => {
    clearSnippetTimer();
    setPlaying(false);
    setProgress(0);
    setAudioErr(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [autoPauseKey, src, snippetSec, startOffsetSec]);

  useEffect(() => {
    return () => {
      clearSnippetTimer();
      audioRef.current?.pause();
    };
  }, []);

  const playSnippet = (restart: boolean) => {
    const el = audioRef.current;
    if (!el || !src) return;
    clearSnippetTimer();
    // Prevent overlapping with website BGM while listening to quiz audio snippet
    audioEngine.stopBgm();

    const safeSnippet = Math.max(0.5, snippetSec);
    const desiredStart = Math.max(0, startOffsetSec || 0);
    const validStart =
      el.duration > 0 && desiredStart >= el.duration - 0.5 ? 0 : desiredStart;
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
        const elapsed = Math.max(0, el.currentTime - validStart);
        const remainingMs = Math.max(120, (safeSnippet - elapsed) * 1000);
        snippetTimerRef.current = window.setTimeout(() => {
          stopSnippet(true);
        }, remainingMs);
      })
      .catch(() => {
        setPlaying(false);
        setAudioErr(true);
      });
  };

  const togglePlay = () => {
    if (playing) {
      stopSnippet(false);
    } else {
      playSnippet(false);
    }
  };

  const replay = () => {
    playSnippet(true);
  };

  return (
    <div className="w-full h-[240px] sm:h-[272px] flex flex-col items-center justify-center p-5 bg-gradient-to-br from-slate-900 via-sky-950/80 to-indigo-950 text-white rounded-2xl border border-sky-500/30">
      <audio
        ref={audioRef}
        src={src}
        preload="auto"
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          const safeSnippet = Math.max(0.5, snippetSec);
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
        <span>ตัดเล่นท่อนสั้น {snippetSec.toFixed(1)} วินาที</span>
        {startOffsetSec > 0 && <span>• เริ่ม {startOffsetSec}s</span>}
      </div>

      {/* Equalizer visual */}
      <div className="flex items-end gap-1.5 h-14 mb-4" aria-hidden="true">
        {[24, 48, 32, 54, 40, 52, 26, 44, 22].map((h, idx) => (
          <span
            key={idx}
            className={`w-2.5 rounded-full transition-all duration-300 ${
              playing ? 'bg-sky-400 animate-pulse' : 'bg-sky-500/35'
            }`}
            style={{
              height: playing ? `${h}px` : '12px',
              animationDelay: `${idx * 90}ms`,
            }}
          />
        ))}
      </div>

      <div className="text-sm font-semibold mb-1">
        {src ? 'ฟังท่อนสั้นๆ ของเพลง / ซาวด์เอฟเฟกต์แล้วทายเลย!' : 'ข้อนี้ยังไม่ได้ใส่ไฟล์เสียง'}
      </div>
      <div className="text-[11px] text-sky-200/75 mb-3">
        ระบบหยุดเพลงพื้นหลังเว็บชั่วคราวขณะเล่นเสียงโจทย์เพื่อไม่ให้เสียงซ้อน
      </div>

      {src && (
        <>
          <div className="w-full max-w-xs h-2 rounded-full bg-white/15 overflow-hidden mb-3.5">
            <div
              className="h-full bg-sky-400 transition-all duration-100"
              style={{ width: `${Math.min(100, progress)}%` }}
            />
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={togglePlay}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-white font-bold text-sm cursor-pointer transition-colors"
            >
              {playing ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{playing ? 'หยุดชั่วคราว' : 'เล่นท่อนเสียง'}</span>
            </button>
            <button
              type="button"
              onClick={replay}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-400/40 bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>ฟังซ้ำ</span>
            </button>
          </div>
        </>
      )}

      {audioErr && (
        <div className="mt-2.5 text-[11px] text-amber-300 text-center max-w-sm">
          ยังไม่พบไฟล์เสียงนี้ในหน้าทดสอบปัจจุบัน (บนเว็บจริงที่มีไฟล์ใน <span className="font-mono">images/</span> จะเล่นเสียงได้ทันที)
        </div>
      )}
    </div>
  );
}

/**
 * สแกนพิกเซล HTML5 Canvas (object-contain ตรงกับ SVG viewBox 100×100)
 * เพื่อคืนเฉพาะช่องตารางที่มีเนื้อภาพตัวละครจริง (Alpha > 0 เกิน 5% ของช่อง)
 */
function scanCharacterOpaqueCells(src: string, gridSize: number): Promise<number[]> {
  const totalCells = gridSize * gridSize;
  const fallback = Array.from({ length: totalCells }, (_, i) => i);
  if (!src || typeof document === 'undefined') return Promise.resolve(fallback);

  return new Promise((resolve) => {
    const img = new Image();
    // Set crossOrigin only for remote URLs so data: URIs and same-origin files always scan cleanly
    if (/^https?:\/\//i.test(src)) {
      img.crossOrigin = 'anonymous';
    }
    let settled = false;
    const finish = (cells: number[]) => {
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
        // Center image using the exact same aspect-fit math as SVG preserveAspectRatio="xMidYMid meet"
        const scale = Math.min(size / img.naturalWidth, size / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        const dx = (size - dw) / 2;
        const dy = (size - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
        const imageData = ctx.getImageData(0, 0, size, size);
        finish(detectOpaqueGridCells(imageData.data, size, size, gridSize, CHAR_ALPHA_MIN_RATIO));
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
  revealed,
  roundSeed,
  elapsedSec,
  timeLimitSec,
}: {
  question: QuizQuestion;
  difficulty: QuizDifficulty;
  hintsUsed: number;
  bonusTilesFromHint: number;
  audioBonusSec: number;
  opaqueCells: number[];
  revealed: boolean;
  roundSeed: number;
  elapsedSec: number;
  timeLimitSec: number;
}) {
  const diffMeta = QUIZ_DIFFICULTY_META[difficulty];
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [question.id, question.mediaUrl]);

  if (question.mode === 'audio') {
    return (
      <AudioQuizPlayer
        src={question.mediaUrl}
        autoPauseKey={question.id}
        snippetSec={+(diffMeta.audioSnippetSec + audioBonusSec).toFixed(1)}
        startOffsetSec={question.audioStartSec || 0}
      />
    );
  }

  const safeSrc = sanitizeSafeImageSrc(question.mediaUrl);
  const isCharMode = question.mode === 'character';
  const charMode = diffMeta.charSilhouetteMode;
  const isEasyCharColor = isCharMode && charMode === 'color';
  const useGridMask =
    question.mode === 'background' || (question.mode === 'cg' && question.revealStyle !== 'blur');
  const showJigsawCount = isCharMode || useGridMask;
  const gridSize = diffMeta.gridSize;
  const totalGridCells = diffMeta.tileCount;

  // For character mode, ONLY reveal cells that actually contain opaque sprite pixels (Alpha > 0 > 5%)
  const activePool = useMemo(() => {
    if (isCharMode && opaqueCells.length > 0) return opaqueCells;
    return Array.from({ length: totalGridCells }, (_, i) => i);
  }, [isCharMode, opaqueCells, totalGridCells]);

  const revealableCount = activePool.length;
  const skippedTransparentCount = Math.max(0, totalGridCells - revealableCount);

  // Auto-reveal jigsaw cells by elapsed time ratio + manual hint bonus tiles
  const revealedTileCount = getProgressiveRevealedTileCount({
    totalTiles: revealableCount,
    difficulty,
    elapsedSec,
    timeLimitSec,
    hintsUsed,
    bonusTilesFromHint,
    maxHints: diffMeta.maxHints,
    revealed,
    isCharacterMode: isCharMode,
  });

  const revealedSet = useMemo(() => {
    const pickedPositions = getRevealedTileIndices(
      revealableCount,
      `${question.id}_${roundSeed}_${difficulty}`,
      revealedTileCount
    );
    return new Set(pickedPositions.map((pos) => activePool[pos]));
  }, [revealableCount, activePool, question.id, roundSeed, difficulty, revealedTileCount]);

  const blurPx =
    question.mode === 'cg' && question.revealStyle === 'blur'
      ? getCgBlurPx(difficulty, hintsUsed, diffMeta.maxHints, revealed)
      : 0;

  const maskId = `quiz_char_mask_${question.id.replace(/[^a-zA-Z0-9_-]/g, '')}_${roundSeed}`;
  const cellSize = 100 / gridSize;

  return (
    <div
      className={`relative w-full h-[240px] sm:h-[272px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 flex items-center justify-center ${
        isCharMode && !revealed ? 'bg-slate-200' : 'bg-slate-900'
      }`}
    >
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
              - Easy: real color behind dark cover tiles (never black silhouette)
              - Medium/Hard: 100% solid #000000 silhouette with color revealed ONLY in opened opaque cells */}
          <svg
            key={question.id}
            viewBox="0 0 100 100"
            preserveAspectRatio="xMidYMid meet"
            className="w-full h-full p-4 select-none"
            role="img"
            aria-label="Quiz character challenge"
          >
            <defs>
              <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
                <rect x="0" y="0" width="100" height="100" fill="black" />
                {revealed && <rect x="0" y="0" width="100" height="100" fill="white" />}
                {!revealed &&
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

            {isEasyCharColor ? (
              <>
                {/* Easy mode: full real color right from start, unrevealed opaque tiles covered cleanly */}
                <image
                  href={safeSrc}
                  x="0"
                  y="0"
                  width="100"
                  height="100"
                  preserveAspectRatio="xMidYMid meet"
                />
                {!revealed &&
                  activePool.map((idx) => {
                    if (revealedSet.has(idx)) return null;
                    const row = Math.floor(idx / gridSize);
                    const col = idx % gridSize;
                    return (
                      <rect
                        key={`cov_${idx}`}
                        x={col * cellSize}
                        y={row * cellSize}
                        width={cellSize}
                        height={cellSize}
                        fill="#0f172a"
                      />
                    );
                  })}
              </>
            ) : (
              <>
                {/* Medium/Hard: base pure pitch-black (#000000) silhouette */}
                <image
                  href={safeSrc}
                  x="0"
                  y="0"
                  width="100"
                  height="100"
                  preserveAspectRatio="xMidYMid meet"
                  style={{ filter: revealed ? 'none' : 'brightness(0) saturate(0)' }}
                />

                {/* Full-color sprite revealed strictly inside opened opaque jigsaw cells */}
                {!revealed && revealedTileCount > 0 && (
                  <image
                    href={safeSrc}
                    x="0"
                    y="0"
                    width="100"
                    height="100"
                    preserveAspectRatio="xMidYMid meet"
                    mask={`url(#${maskId})`}
                  />
                )}
              </>
            )}

            {/* Subtle jigsaw grid lines (highlighting skipped transparent cells faintly vs active character cells) */}
            {!revealed && (
              <g pointerEvents="none">
                {Array.from({ length: totalGridCells }, (_, idx) => {
                  const row = Math.floor(idx / gridSize);
                  const col = idx % gridSize;
                  const isActive = activePool.includes(idx);
                  const isOpen = revealedSet.has(idx);
                  return (
                    <rect
                      key={`g_${idx}`}
                      x={col * cellSize}
                      y={row * cellSize}
                      width={cellSize}
                      height={cellSize}
                      fill="none"
                      stroke={
                        isOpen
                          ? 'rgba(16,185,129,0.65)'
                          : isActive
                            ? 'rgba(100,116,139,0.34)'
                            : 'rgba(148,163,184,0.12)'
                      }
                      strokeWidth={isOpen ? '0.6' : '0.35'}
                    />
                  );
                })}
              </g>
            )}
          </svg>
        </>
      ) : (
        <>
          <img
            key={question.id}
            src={safeSrc}
            alt="Quiz challenge"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover select-none transition-all duration-500"
            style={
              question.mode === 'cg' && question.revealStyle === 'blur'
                ? {
                    filter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
                    transform: blurPx > 0 ? 'scale(1.08)' : 'scale(1)',
                  }
                : undefined
            }
          />

          {/* Progressive Jigsaw Grid Cover Mask for Background & Event CG (Grid mode) */}
          {useGridMask && !revealed && (
            <div
              className="absolute inset-0 grid"
              style={{
                gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: totalGridCells }, (_, idx) => {
                const isOpen = revealedSet.has(idx);
                return (
                  <div
                    key={idx}
                    className={`border border-slate-700/45 flex items-center justify-center transition-all duration-300 ${
                      isOpen
                        ? 'opacity-0 pointer-events-none scale-95'
                        : 'bg-slate-950/95 text-slate-600'
                    }`}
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

      {/* Corner badge showing active mask / reveal info */}
      <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
        <span className="px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur-sm border border-white/15 text-white text-[11px] font-semibold inline-flex items-center gap-1">
          <ModeIcon mode={question.mode} className="w-3.5 h-3.5" />
          <span>{QUIZ_MODE_META[question.mode].shortLabel}</span>
        </span>
        {showJigsawCount && !revealed && (
          <span className="px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur-sm border border-white/15 text-emerald-300 text-[11px] font-num font-semibold">
            {gridSize}×{gridSize} • เปิด {revealedTileCount}/{revealableCount}
            {isCharMode && skippedTransparentCount > 0 ? ` (ข้ามช่องใส ${skippedTransparentCount})` : ''}
          </span>
        )}
        {isCharMode && !revealed && (
          <span className="px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur-sm border border-white/15 text-fuchsia-300 text-[11px] font-semibold">
            {isEasyCharColor ? 'เห็นสีจริง' : 'เงาดำ Silhouette'}
          </span>
        )}
        {question.mode === 'cg' && question.revealStyle === 'blur' && !revealed && (
          <span className="px-2.5 py-1 rounded-lg bg-slate-950/80 backdrop-blur-sm border border-white/15 text-amber-300 text-[11px] font-semibold">
            เบลอ {blurPx}px
          </span>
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
    quizSettings,
    quizTestMode,
    setQuizTestMode,
    submitQuizScore,
    adminSaveQuizSettings,
    openAdminEditor,
    showToast,
  } = useApp();

  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const isMaintenance = quizSettings.maintenanceMode;
  const isTestActive = isAdmin && quizTestMode;
  const quizOpen = quizSettings.enabled && !isMaintenance;

  const [view, setView] = useState<ViewMode>('lobby');
  const [selectedMode, setSelectedMode] = useState<'all' | QuizMode>('all');
  const [selectedDiff, setSelectedDiff] = useState<QuizDifficulty>('medium');
  const [lbFilter, setLbFilter] = useState<'all' | QuizDifficulty>('all');
  const [tickSfxEnabled, setTickSfxEnabled] = useState(true);

  // Active game state
  const [deck, setDeck] = useState<QuizQuestion[]>([]);
  const [roundSeed, setRoundSeed] = useState(0);
  const [qIdx, setQIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(QUIZ_DIFFICULTY_META.medium.defaultTimeSec);
  const [roundTimeLimit, setRoundTimeLimit] = useState(QUIZ_DIFFICULTY_META.medium.defaultTimeSec);
  const [hintsUsed, setHintsUsed] = useState(0);
  const [textHintsShown, setTextHintsShown] = useState(0);
  const [hintMessages, setHintMessages] = useState<string[]>([]);
  const [bonusTilesFromHint, setBonusTilesFromHint] = useState(0);
  const [audioBonusSec, setAudioBonusSec] = useState(0);
  const [eliminatedChoices, setEliminatedChoices] = useState<number[]>([]);
  const [opaqueCells, setOpaqueCells] = useState<number[]>([]);
  const [answered, setAnswered] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<number | null>(null);
  const [lastScoreInfo, setLastScoreInfo] = useState<ReturnType<typeof calculateQuizScore> | null>(null);
  const [records, setRecords] = useState<RoundRecord[]>([]);
  const [guestName, setGuestName] = useState('');
  const [scoreSaved, setScoreSaved] = useState(false);

  const timeLeftRef = useRef(timeLeft);
  const tickBeatRef = useRef(true);
  useEffect(() => {
    timeLeftRef.current = timeLeft;
  }, [timeLeft]);

  const currentQuestion = deck[qIdx] || null;
  const diffMeta = QUIZ_DIFFICULTY_META[selectedDiff];

  // Scan transparent PNG/WebP character pixels via offscreen HTML5 Canvas to skip empty cells
  useEffect(() => {
    if (!currentQuestion || currentQuestion.mode !== 'character') {
      setOpaqueCells([]);
      return;
    }
    const safeSrc = sanitizeSafeImageSrc(currentQuestion.mediaUrl);
    let cancelled = false;
    const allCells = Array.from({ length: diffMeta.tileCount }, (_, i) => i);
    setOpaqueCells(allCells);
    if (safeSrc) {
      scanCharacterOpaqueCells(safeSrc, diffMeta.gridSize).then((cells) => {
        if (!cancelled) setOpaqueCells(cells);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [currentQuestion?.id, currentQuestion?.mode, currentQuestion?.mediaUrl, diffMeta.gridSize, diffMeta.tileCount]);

  const resetPerQuestionHelpers = () => {
    setHintsUsed(0);
    setTextHintsShown(0);
    setHintMessages([]);
    setBonusTilesFromHint(0);
    setAudioBonusSec(0);
    setEliminatedChoices([]);
  };

  const availablePool = useMemo(() => {
    const byMode =
      selectedMode === 'all'
        ? quizQuestions
        : quizQuestions.filter((q) => q.mode === selectedMode);
    return byMode;
  }, [quizQuestions, selectedMode]);

  const canStart = (quizOpen || isTestActive) && availablePool.length > 0;

  const startGame = () => {
    if (!isTestActive) {
      if (isMaintenance) {
        showToast(quizSettings.maintenanceMessage || 'มินิเกมปิดปรับปรุงชั่วคราวครับ');
        return;
      }
      if (!quizSettings.enabled) {
        showToast(quizSettings.closedMessage || 'มินิเกมยังไม่เปิดให้เล่นครับ');
        return;
      }
    }
    if (availablePool.length === 0) {
      showToast('ยังไม่มีโจทย์ในหมวดนี้ครับ');
      return;
    }
    audioEngine.playClick();
    // Draw from unified shared pool across all difficulties & shuffle A/B/C/D positions
    const ordered = buildRandomizedQuizDeck(
      availablePool,
      selectedDiff,
      8,
      Math.random,
      quizSettings.answerPool
    );
    const limitSec = diffMeta.defaultTimeSec;
    setRoundSeed(Date.now());
    setDeck(ordered);
    setQIdx(0);
    resetPerQuestionHelpers();
    setAnswered(false);
    setSelectedChoice(null);
    setLastScoreInfo(null);
    setRecords([]);
    setScoreSaved(false);
    setRoundTimeLimit(limitSec);
    setTimeLeft(limitSec);
    tickBeatRef.current = true;
    setView('playing');
  };

  // Countdown timer while question is active
  useEffect(() => {
    if (view !== 'playing' || answered || !currentQuestion) return;
    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 0.15) {
          clearInterval(timer);
          return 0;
        }
        return Math.max(0, +(prev - 0.1).toFixed(1));
      });
    }, 100);
    return () => clearInterval(timer);
  }, [view, answered, currentQuestion]);

  // Web Audio API Tick-Tock countdown SFX (accelerates in final 5s and 3s)
  useEffect(() => {
    if (view !== 'playing' || answered || !tickSfxEnabled || !currentQuestion) return;
    let cancelled = false;
    let timeoutId: number | null = null;

    const scheduleTick = () => {
      if (cancelled) return;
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
  }, [view, answered, tickSfxEnabled, currentQuestion?.id]);

  // Auto-submit when time hits 0
  useEffect(() => {
    if (view === 'playing' && !answered && currentQuestion && timeLeft === 0) {
      handleAnswer(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timeLeft, view, answered, currentQuestion]);

  const handleAnswer = (choiceIdx: number | null) => {
    if (answered || !currentQuestion) return;
    const isCorrect = choiceIdx !== null && choiceIdx === currentQuestion.correctIndex;
    const limit = roundTimeLimit;
    const timeUsed = Math.max(0.1, +(limit - timeLeft).toFixed(1));
    const scoreInfo = calculateQuizScore({
      isCorrect,
      baseScore: currentQuestion.baseScore,
      difficulty: selectedDiff,
      timeLeftSec: timeLeft,
      timeLimitSec: limit,
      hintsUsed,
      maxHints: diffMeta.maxHints,
      hintPenaltyPoints: quizSettings.hintPenaltyPoints,
    });

    setAnswered(true);
    setSelectedChoice(choiceIdx);
    setLastScoreInfo(scoreInfo);
    setRecords((prev) => [
      ...prev,
      {
        question: currentQuestion,
        selectedIndex: choiceIdx,
        isCorrect,
        timeUsedSec: timeUsed,
        hintsUsed,
        hintPenaltyApplied: scoreInfo.hintPenaltyApplied,
        scoreEarned: scoreInfo.total,
      },
    ]);

    if (isCorrect) {
      audioEngine.playCoin();
    } else {
      audioEngine.playClick();
    }
  };

  const handleRevealHint = () => {
    if (answered || !currentQuestion || hintsUsed >= diffMeta.maxHints) return;
    audioEngine.playClick();

    const activePoolLen =
      currentQuestion.mode === 'character' && opaqueCells.length > 0
        ? opaqueCells.length
        : diffMeta.tileCount;
    const elapsedNow = Math.max(0, +(roundTimeLimit - timeLeft).toFixed(2));
    const currentOpen = getProgressiveRevealedTileCount({
      totalTiles: activePoolLen,
      difficulty: selectedDiff,
      elapsedSec: elapsedNow,
      timeLimitSec: roundTimeLimit,
      hintsUsed,
      bonusTilesFromHint,
      maxHints: diffMeta.maxHints,
      revealed: false,
      isCharacterMode: currentQuestion.mode === 'character',
    });

    const wrongCandidates = currentQuestion.choices
      .map((_, i) => i)
      .filter((i) => i !== currentQuestion.correctIndex && !eliminatedChoices.includes(i));

    const canRevealMoreTiles =
      currentQuestion.mode !== 'audio' &&
      !(currentQuestion.mode === 'cg' && currentQuestion.revealStyle === 'blur') &&
      currentOpen < activePoolLen;

    const action = resolveModeHintAction({
      question: currentQuestion,
      textHintsShownCount: textHintsShown,
      canRevealMoreTiles,
      canEliminateChoice: wrongCandidates.length >= 2,
      currentAudioBonusSec: audioBonusSec,
    });

    setHintsUsed((h) => h + 1);
    setHintMessages((prev) => [...prev, action.message]);

    if (action.type === 'text') {
      setTextHintsShown((n) => n + 1);
    } else if (action.type === 'reveal_tiles') {
      setBonusTilesFromHint((b) => b + action.revealTiles);
    } else if (action.type === 'extend_audio') {
      setAudioBonusSec((s) => +(s + action.extendAudioSec).toFixed(1));
      if (action.message.includes('•')) {
        setTextHintsShown((n) => n + 1);
      }
    } else if (action.type === 'eliminate_choice' && wrongCandidates.length > 0) {
      const dropIdx = shuffleArray(wrongCandidates)[0];
      setEliminatedChoices((prev) => [...prev, dropIdx]);
    }
  };

  const handleNext = () => {
    audioEngine.playClick();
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
      setView('summary');
    }
  };

  const totalScore = records.reduce((s, r) => s + r.scoreEarned, 0);
  const totalTimeSec = +records.reduce((s, r) => s + r.timeUsedSec, 0).toFixed(1);
  const correctCount = records.filter((r) => r.isCorrect).length;

  const handleSaveScore = async () => {
    if (scoreSaved || isTestActive) return;
    const playerName =
      myUserRecord.customName || currentUser?.name || guestName.trim() || 'ผู้เยี่ยมชม BGT';
    const playerAvatar = myUserRecord.customAvatar || currentUser?.avatar || '';
    await submitQuizScore({
      uid: currentUser?.id || 'guest',
      name: playerName,
      avatar: playerAvatar,
      difficulty: selectedDiff,
      totalScore,
      totalTimeSec,
      correctCount,
      totalQuestions: deck.length || 1,
    });
    setScoreSaved(true);
  };

  const filteredBoard = useMemo(
    () => sortQuizLeaderboard(quizLeaderboard, lbFilter),
    [quizLeaderboard, lbFilter]
  );

  // Live preview of what score the player gets if they answer RIGHT NOW
  const potentialScore = currentQuestion
    ? calculateQuizScore({
        isCorrect: true,
        baseScore: currentQuestion.baseScore,
        difficulty: selectedDiff,
        timeLeftSec: timeLeft,
        timeLimitSec: roundTimeLimit,
        hintsUsed,
        maxHints: diffMeta.maxHints,
        hintPenaltyPoints: quizSettings.hintPenaltyPoints,
      })
    : null;

  const elapsedSec = Math.max(0, +(roundTimeLimit - timeLeft).toFixed(2));

  return (
    <div className="space-y-4 pb-20 sm:pb-10">
      {/* Sticky Admin Test Mode Banner */}
      {isTestActive && (
        <div className="sticky top-2 z-30 rounded-2xl border border-sky-500/50 bg-sky-500/15 backdrop-blur-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-900 dark:text-sky-100 shadow-sm">
          <div className="flex items-center gap-2 font-semibold">
            <FlaskConical className="w-4 h-4 text-sky-600 dark:text-sky-300 shrink-0" />
            <span>โหมดทดสอบ (Test Mode) — เล่นทดสอบได้แม้ปิดปรับปรุง และไม่บันทึกลงตารางคะแนนจริง</span>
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
            ออกจากการทดสอบ
          </button>
        </div>
      )}

      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 sm:p-5 xmas-snow-cap">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/25 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold tracking-wide mb-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>VISUAL NOVEL / GAME QUIZ</span>
            </div>
            <h1 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
              มินิเกมทายปริศนาเกม
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              ทายภาพเงาตัวละคร, เสียงเพลง/SFX, พื้นหลัง และฉาก Event CG — ยิ่งตอบไวและใช้คำใบ้น้อย ยิ่งได้คะแนนสูง!
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setView(view === 'leaderboard' ? 'lobby' : 'leaderboard');
              }}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                view === 'leaderboard'
                  ? 'bg-emerald-600 text-white'
                  : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
              }`}
            >
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>{view === 'leaderboard' ? 'กลับไปหน้าเลือกโหมด' : 'ตารางคะแนน'}</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => openAdminEditor('quiz')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-500/45 bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>จัดการโจทย์</span>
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
                    กำลังปิดปรับปรุงระบบมินิเกม (Maintenance Mode)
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
                      <span>เข้าสู่โหมดทดสอบ</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => adminSaveQuizSettings({ maintenanceMode: false })}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    <Unlock className="w-3.5 h-3.5" />
                    <span>ปิดโหมดปรับปรุง</span>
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
                      ? 'มินิเกมยังไม่เปิดให้เล่นในขณะนี้'
                      : 'ยังไม่มีโจทย์มินิเกมพร้อมเล่น'}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                    {!quizSettings.enabled
                      ? quizSettings.closedMessage
                      : 'แอดมินกำลังเตรียมชุดโจทย์ใหม่ กรุณากลับมาลองเล่นภายหลังครับ'}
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
                      <span>โหมดทดสอบ</span>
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
                    <span>{quizSettings.enabled ? 'ปิดชั่วคราว' : 'เปิดให้เล่นเลย'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openAdminEditor('quiz')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-500/45 bg-white/70 dark:bg-slate-900/70 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>จัดการโจทย์</span>
                  </button>
                </div>
              )}
            </section>
          )}

          {/* 1. Select Play Mode (4 types + All) */}
          <section className={`rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 sm:p-5 space-y-3 ${!quizOpen && !isTestActive ? 'opacity-70' : ''}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <Layers className="w-5 h-5 text-emerald-500" />
                <span>1. เลือกโหมดการเล่น (4 ประเภท)</span>
              </h2>
              <button
                type="button"
                onClick={() => setSelectedMode('all')}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                  selectedMode === 'all'
                    ? 'border-emerald-500 bg-emerald-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                รวมทุกโหมด ({quizQuestions.length} ข้อ)
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {MODE_ORDER.map((modeId) => {
                const meta = QUIZ_MODE_META[modeId];
                const count = quizQuestions.filter((q) => q.mode === modeId).length;
                const active = selectedMode === modeId;
                return (
                  <button
                    key={modeId}
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setSelectedMode(modeId);
                    }}
                    className={`text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-2 ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 bg-slate-50/70 dark:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold ${meta.badgeCls}`}>
                        <ModeIcon mode={modeId} className="w-3.5 h-3.5" />
                        <span>{meta.shortLabel}</span>
                      </span>
                      <span className="font-num text-[11px] font-semibold text-slate-500">
                        {count} ข้อ
                      </span>
                    </div>
                    <div className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      {meta.label}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                      {meta.desc}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Select Difficulty (shared pool across all difficulties) */}
          <section className={`rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 sm:p-5 space-y-3 ${!quizOpen && !isTestActive ? 'opacity-70' : ''}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
                <Grid className="w-5 h-5 text-sky-500" />
                <span>2. เลือกระดับความยาก (ใช้คลังโจทย์ชุดเดียวร่วมกัน)</span>
              </h2>
              <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                ฐาน 100 แต้ม • ขั้นต่ำ {QUIZ_MIN_SCORE} แต้ม • หักคำใบ้ -{quizSettings.hintPenaltyPoints}/ครั้ง
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {DIFF_ORDER.map((diffId) => {
                const d = QUIZ_DIFFICULTY_META[diffId];
                const active = selectedDiff === diffId;
                return (
                  <button
                    key={diffId}
                    type="button"
                    onClick={() => {
                      audioEngine.playClick();
                      setSelectedDiff(diffId);
                    }}
                    className={`text-left p-4 rounded-2xl border transition-all cursor-pointer space-y-1.5 ${
                      active
                        ? 'border-emerald-500 bg-emerald-500/10 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 bg-slate-50/70 dark:bg-slate-900/50'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className={`px-2.5 py-0.5 rounded-lg border text-xs font-bold ${d.badgeCls}`}>
                        {d.label}
                      </span>
                      <span className="font-num font-bold text-sm text-emerald-600 dark:text-emerald-400">
                        ×{d.multiplier.toFixed(1)}
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                      เวลา <strong>{d.defaultTimeSec} วิ</strong> • ตาราง <strong>{d.gridSize}×{d.gridSize}</strong> • เสียง <strong>{d.audioSnippetSec} วิ</strong>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {d.charBehaviorLabel} • คำใบ้สูงสุด {d.maxHints} ครั้ง
                    </div>
                  </button>
                );
              })}
            </div>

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
                    <span>{isTestActive ? 'เริ่มทดสอบโจทย์!' : 'เริ่มเล่นทายปริศนา!'}</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>
                      {isMaintenance
                        ? 'กำลังปิดปรับปรุง'
                        : !quizSettings.enabled
                          ? 'รอแอดมินเปิดให้เล่น'
                          : 'ยังไม่มีโจทย์ในโหมดนี้'}
                    </span>
                  </>
                )}
              </button>
              <div className="text-xs text-slate-500 dark:text-slate-400">
                {quizOpen || isTestActive ? (
                  <>
                    จำนวนโจทย์ที่พร้อมเล่นในโหมดนี้:{' '}
                    <strong className="text-slate-900 dark:text-white font-num">
                      {Math.min(8, availablePool.length)} ข้อ
                    </strong>{' '}
                    (สุ่มข้อ + สุ่มตำแหน่งตัวเลือกใหม่ทุกรอบ!)
                  </>
                ) : (
                  'สามารถดูตารางคะแนนด้านบนได้ระหว่างรอแอดมินเปิดให้เล่นครับ'
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ACTIVE GAMEPLAY VIEW */}
      {view === 'playing' && currentQuestion && (
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-4 sm:p-5 space-y-3.5">
          {/* HUD Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 font-num font-bold text-xs">
                ข้อ {qIdx + 1} / {deck.length}
              </span>
              <span className={`px-2.5 py-1 rounded-xl border text-xs font-bold ${diffMeta.badgeCls}`}>
                {diffMeta.label}
              </span>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setTickSfxEnabled((v) => !v)}
                title={tickSfxEnabled ? 'ปิดเสียงนาฬิกานับถอยหลัง' : 'เปิดเสียงนาฬิกานับถอยหลัง'}
                className={`inline-flex items-center justify-center w-8 h-8 rounded-xl border cursor-pointer transition-colors ${
                  tickSfxEnabled
                    ? 'border-sky-500/40 bg-sky-500/10 text-sky-600 dark:text-sky-300'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-400'
                }`}
              >
                {tickSfxEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
              </button>
              {!answered && potentialScore && (
                <div
                  id="livePotentialScore"
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 font-num font-bold"
                  title="คะแนนสุทธิที่จะได้รับหากตอบถูกตอนนี้ (ลดลงตามเวลาและคำใบ้)"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>+{potentialScore.total} แต้ม</span>
                </div>
              )}
              <div className="inline-flex items-center gap-1.5 font-num font-bold text-slate-700 dark:text-slate-200">
                <Trophy className="w-4 h-4 text-amber-500" />
                <span>{totalScore.toLocaleString()}</span>
              </div>
              <div
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl font-num font-bold border ${
                  timeLeft <= 5
                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-600 dark:text-rose-300 animate-pulse'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{timeLeft.toFixed(1)} วิ</span>
              </div>
            </div>
          </div>

          {/* Timer Bar */}
          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-100 ${
                timeLeft <= 5 ? 'bg-rose-500' : 'bg-emerald-500'
              }`}
              style={{
                width: `${Math.min(100, (timeLeft / Math.max(1, roundTimeLimit)) * 100)}%`,
              }}
            />
          </div>

          {/* Visual / Audio Stage */}
          <QuizVisualStage
            question={currentQuestion}
            difficulty={selectedDiff}
            hintsUsed={hintsUsed}
            bonusTilesFromHint={bonusTilesFromHint}
            audioBonusSec={audioBonusSec}
            opaqueCells={opaqueCells}
            revealed={answered}
            roundSeed={roundSeed}
            elapsedSec={elapsedSec}
            timeLimitSec={roundTimeLimit}
          />

          {/* Prompt + Hint Controls */}
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <h2 className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white">
                {currentQuestion.prompt}
              </h2>
              {hintMessages.length > 0 && (
                <div className="flex flex-col gap-0.5">
                  {hintMessages.map((msg, i) => (
                    <div
                      key={i}
                      className="inline-flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-300 font-medium"
                    >
                      <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        คำใบ้ #{i + 1}: {msg}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {!answered && (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleRevealHint}
                  disabled={hintsUsed >= diffMeta.maxHints}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 disabled:opacity-45 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>
                    ขอคำใบ้ ({hintsUsed}/{diffMeta.maxHints})
                    {quizSettings.hintPenaltyPoints > 0
                      ? ` • -${quizSettings.hintPenaltyPoints} แต้ม`
                      : ''}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Multiple Choice Options */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {currentQuestion.choices.map((choice, idx) => {
              const isCorrectChoice = idx === currentQuestion.correctIndex;
              const isPicked = idx === selectedChoice;
              const isEliminated = !answered && eliminatedChoices.includes(idx);
              let btnCls =
                'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-emerald-500 hover:bg-emerald-500/10 text-slate-900 dark:text-slate-100';
              if (answered) {
                if (isCorrectChoice) {
                  btnCls =
                    'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200';
                } else if (isPicked) {
                  btnCls = 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-200';
                } else {
                  btnCls =
                    'border-slate-200 dark:border-slate-800 bg-slate-100/50 dark:bg-slate-900/40 text-slate-400 opacity-70';
                }
              } else if (isEliminated) {
                btnCls =
                  'border-slate-200 dark:border-slate-800 bg-slate-100/40 dark:bg-slate-900/30 text-slate-400 line-through opacity-45';
              }

              return (
                <button
                  key={idx}
                  type="button"
                  disabled={answered || isEliminated}
                  onClick={() => handleAnswer(idx)}
                  className={`w-full text-left px-4 py-3.5 rounded-2xl border font-semibold text-sm flex items-center gap-3 transition-all cursor-pointer disabled:cursor-default ${btnCls}`}
                >
                  <span className="w-7 h-7 rounded-lg bg-white/80 dark:bg-slate-950/60 border border-current/15 flex items-center justify-center font-num text-xs font-bold shrink-0">
                    {String.fromCharCode(65 + idx)}
                  </span>
                  <span className="flex-1 break-words">{choice}</span>
                  {isEliminated && (
                    <span className="text-[10px] font-semibold text-slate-400 shrink-0">ตัดออก</span>
                  )}
                  {answered && isCorrectChoice && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                  )}
                  {answered && isPicked && !isCorrectChoice && (
                    <XCircle className="w-5 h-5 text-rose-500 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Live Potential Dynamic Score / Answer Feedback */}
          {!answered && potentialScore && (
            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-4 gap-y-1 pt-1 border-t border-slate-100 dark:border-slate-800">
              <span>
                คะแนนสุทธิตอนนี้:{' '}
                <strong className="text-emerald-600 dark:text-emerald-400 font-num">
                  +{potentialScore.total.toLocaleString()} แต้ม
                </strong>{' '}
                (100 × {Math.round(potentialScore.timeRatio * 100)}%
                {potentialScore.hintPenaltyApplied > 0 ? ` − คำใบ้ ${potentialScore.hintPenaltyApplied}` : ''}
                ) × {potentialScore.multiplier.toFixed(1)} • ขั้นต่ำ {QUIZ_MIN_SCORE}
              </span>
              <button
                type="button"
                onClick={() => setView('lobby')}
                className="text-slate-400 hover:text-rose-500 underline-offset-2 hover:underline cursor-pointer"
              >
                ออกจากการเล่น
              </button>
            </div>
          )}

          {answered && lastScoreInfo && (
            <div
              className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                selectedChoice === currentQuestion.correctIndex
                  ? 'border-emerald-500/40 bg-emerald-500/10'
                  : 'border-rose-500/40 bg-rose-500/10'
              }`}
            >
              <div className="space-y-0.5 text-xs">
                <div className="font-bold text-sm text-slate-900 dark:text-white">
                  {selectedChoice === currentQuestion.correctIndex
                    ? `ถูกต้อง! +${lastScoreInfo.total.toLocaleString()} แต้ม (คูณ ×${lastScoreInfo.multiplier.toFixed(1)}${
                        lastScoreInfo.hintPenaltyApplied > 0
                          ? ` • หักคำใบ้ -${lastScoreInfo.hintPenaltyApplied} แต้ม`
                          : ''
                      })`
                    : selectedChoice === null
                      ? `หมดเวลา! คำตอบคือ "${currentQuestion.choices[currentQuestion.correctIndex]}"`
                      : `เสียดาย! คำตอบที่ถูกคือ "${currentQuestion.choices[currentQuestion.correctIndex]}"`}
                </div>
                {currentQuestion.answerNote && (
                  <div className="text-slate-600 dark:text-slate-300">{currentQuestion.answerNote}</div>
                )}
              </div>
              <button
                type="button"
                onClick={handleNext}
                className="shrink-0 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs cursor-pointer"
              >
                {qIdx + 1 < deck.length ? 'ข้อถัดไป →' : 'ดูสรุปคะแนน'}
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
              จบเกมแล้ว! คะแนนรวม {totalScore.toLocaleString()} แต้ม
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              ตอบถูก {correctCount}/{deck.length} ข้อ • ใช้เวลารวม {totalTimeSec.toFixed(1)} วินาที • ระดับ{' '}
              {diffMeta.label}
            </p>
          </div>

          {/* Save to Leaderboard (disabled during Admin Test Mode) */}
          {isTestActive ? (
            <div className="max-w-md mx-auto rounded-2xl border border-sky-500/40 bg-sky-500/10 p-4 text-center space-y-3">
              <div className="flex items-center justify-center gap-2 text-sky-700 dark:text-sky-200 text-xs font-bold">
                <FlaskConical className="w-4 h-4" />
                <span>ผลรอบนี้เป็นโหมดทดสอบ — ไม่บันทึกลงตารางคะแนนจริง</span>
              </div>
              <div className="flex flex-wrap gap-2 justify-center">
                <button
                  type="button"
                  onClick={() => setView('lobby')}
                  className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                >
                  ทดสอบอีกครั้ง
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQuizTestMode(false);
                    setView('lobby');
                  }}
                  className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  ออกจากการทดสอบ
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-md mx-auto rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-4 space-y-3">
              {!currentUser && !scoreSaved && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                    ชื่อที่แสดงบนตารางคะแนน
                  </label>
                  <input
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="กรอกชื่อเล่นของคุณ..."
                    maxLength={40}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
              )}
              <div className="flex flex-wrap gap-2 justify-center">
                <button
                  type="button"
                  disabled={scoreSaved}
                  onClick={handleSaveScore}
                  className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-xs cursor-pointer"
                >
                  {scoreSaved ? 'บันทึกอันดับเรียบร้อยแล้ว ✓' : 'บันทึกคะแนนลงตารางอันดับ'}
                </button>
                <button
                  type="button"
                  onClick={() => setView('leaderboard')}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  ดูตารางคะแนน
                </button>
                <button
                  type="button"
                  onClick={() => setView('lobby')}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                >
                  เล่นอีกครั้ง
                </button>
              </div>
            </div>
          )}

          {/* Breakdown per question */}
          <div className="space-y-2">
            <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-200">
              สรุปคำตอบรายข้อ
            </h3>
            <div className="space-y-2 max-h-72 overflow-y-auto bgt-scroll pr-1">
              {records.map((r, i) => (
                <div
                  key={r.question.id + i}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-semibold truncate text-slate-900 dark:text-white">
                      {i + 1}. {r.question.prompt}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      เฉลย: {r.question.choices[r.question.correctIndex]} • ใช้เวลา {r.timeUsedSec} วิ • คำใบ้ {r.hintsUsed}
                      {r.hintPenaltyApplied > 0 ? ` (-${r.hintPenaltyApplied} แต้ม)` : ''}
                    </div>
                  </div>
                  <div className={`shrink-0 font-num font-bold ${r.isCorrect ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-500'}`}>
                    {r.isCorrect ? `+${r.scoreEarned}` : '0'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* LEADERBOARD VIEW */}
      {view === 'leaderboard' && (
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white flex items-center gap-2">
              <Medal className="w-5 h-5 text-amber-500" />
              <span>ตารางคะแนน (Leaderboard)</span>
            </h2>
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'easy', 'medium', 'hard'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setLbFilter(f)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                    lbFilter === f
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {f === 'all' ? 'คะแนนรวมทั้งหมด' : QUIZ_DIFFICULTY_META[f].label}
                </button>
              ))}
            </div>
          </div>

          {filteredBoard.length === 0 ? (
            <div className="text-center py-12 text-sm text-slate-400">
              ยังไม่มีสถิติในระดับนี้ มาเป็นคนแรกที่ขึ้นอันดับ 1 กันเลย!
            </div>
          ) : (
            <div className="space-y-2">
              {filteredBoard.map((entry, idx) => (
                <div
                  key={entry.id}
                  className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
                    idx === 0
                      ? 'border-amber-500/50 bg-amber-500/10'
                      : idx === 1
                        ? 'border-slate-400/50 bg-slate-500/5'
                        : idx === 2
                          ? 'border-orange-500/40 bg-orange-500/5'
                          : 'border-slate-200 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-7 text-center font-num font-bold text-sm text-slate-700 dark:text-slate-200 shrink-0">
                      #{idx + 1}
                    </span>
                    <AvatarFrame src={entry.avatar} name={entry.name} size="sm" />
                    <div className="min-w-0">
                      <div className="font-semibold text-sm truncate text-slate-900 dark:text-white">
                        {entry.name}
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-2">
                        <span>
                          {entry.difficulty === 'mixed'
                            ? 'รวม'
                            : QUIZ_DIFFICULTY_META[entry.difficulty].label}
                        </span>
                        <span>•</span>
                        <span>ถูก {entry.correctCount}/{entry.totalQuestions} ข้อ</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-num font-bold text-sm text-emerald-600 dark:text-emerald-400">
                      {entry.totalScore.toLocaleString()} แต้ม
                    </div>
                    <div className="font-num text-[11px] text-slate-500">
                      {entry.totalTimeSec.toFixed(1)} วิ
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
