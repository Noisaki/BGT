import { SITE_HOST } from './constants';
import { getBangkokDateStr, sanitizeSafeHref, sanitizeSafeImageSrc } from './rules';
import {
  DEFAULT_CHARACTER_POOL,
  DEFAULT_GAME_POOL,
  QUIZ_ANSWER_TYPE_META,
  QUIZ_CHARACTER_TIER_META,
  formatCharLabel,
  formatGameLabel,
  getGameById,
  sanitizeQuizCharacterPool,
  sanitizeQuizGamePool,
  type QuizAnswerType,
  type QuizCharacterItem,
  type QuizCharacterTier,
  type QuizGameItem,
} from './quizDatabase';

export {
  DEFAULT_CHARACTER_POOL,
  DEFAULT_GAME_POOL,
  QUIZ_ANSWER_TYPE_META,
  QUIZ_CHARACTER_TIER_META,
  formatCharLabel,
  formatGameLabel,
  getGameById,
  sanitizeQuizCharacterPool,
  sanitizeQuizGamePool,
};
export type { QuizAnswerType, QuizCharacterItem, QuizCharacterTier, QuizGameItem };

export type ActiveQuizMode = 'character' | 'audio' | 'background';
export type QuizMode = ActiveQuizMode | 'cg';
export type QuizDifficulty = 'easy' | 'medium' | 'hard';
export type QuizChallengeMode = 'all_mix' | 'selected_games' | 'daily';
export type CgRevealStyle = 'blur' | 'grid';
export type CharacterSilhouetteMode = 'silhouette_full' | 'silhouette_partial' | 'hidden_box';
export type QuizReportReason = 'broken_image' | 'silent_audio' | 'wrong_answer' | 'other';

export const ACTIVE_QUIZ_MODES: ActiveQuizMode[] = ['character', 'audio', 'background'];

/** แปลงโหมดเก่า (เช่น cg) ให้มารวมอยู่ใน 3 โหมดหลักอัตโนมัติ */
export function normalizeQuizMode(mode?: QuizMode | string | null): ActiveQuizMode {
  if (mode === 'character') return 'character';
  if (mode === 'audio') return 'audio';
  return 'background';
}

export const HINT_MAX_CHARS = 80;
export const QUIZ_BASE_SCORE = 100;
export const QUIZ_MODE_BASE_SCORES: Record<ActiveQuizMode, number> = {
  character: 100,
  audio: 100,
  background: 100,
};

/** ฐานคะแนนกลางของระบบตามโหมด (แทนการกรอก baseScore รายข้อ) */
export function getCentralBaseScoreForMode(mode?: QuizMode | string | null): number {
  const norm = normalizeQuizMode(mode);
  return QUIZ_MODE_BASE_SCORES[norm] ?? QUIZ_BASE_SCORE;
}

/** ข้อความคำถามสำเร็จรูป (Quick-Select Presets) ตามแต่ละโหมด */
export const QUIZ_PROMPT_PRESETS: Record<ActiveQuizMode, readonly string[]> = {
  character: [
    'ตัวละครอะไร?',
    'ตัวละครนี้มาจากเกมอะไร?',
    'เงาดำนี้คือตัวละครใด?',
    'ภาพนี้คือตัวละครคนไหน?',
  ],
  audio: [
    'เสียงเพลงนี้มาจากเกมอะไร?',
    'ซาวด์เอฟเฟกต์นี้มาจากเกมอะไร?',
    'เพลงประกอบนี้เป็นธีมของเกมอะไร?',
    'เสียงนี้มาจากฉากหรือเกมใด?',
  ],
  background: [
    'ฉาก / พื้นหลังนี้มาจากเกมอะไร?',
    'ภาพเหตุการณ์ (CG) นี้มาจากเกมอะไร?',
    'สถานที่ในภาพนี้อยู่ในเกมอะไร?',
    'เปิดแผ่นป้ายแล้วทายว่ามาจากเกมอะไร?',
  ],
};

export const QUIZ_MIN_SCORE = 10;
export const QUIZ_MAX_LIVES = 3;
export const QUIZ_DAILY_CRYSTAL_CAP = 300;
export const QUIZ_ROUND_CRYSTAL_CAP = 150;
export const QUIZ_ENDLESS_CRYSTAL_CAP = 200;
export const QUIZ_DAILY_BONUS_CRYSTALS = 50;
export const QUIZ_PERFECT_ROUND_BONUS_CRYSTALS = 25;
export const DEFAULT_HINT_PENALTY = 15;
export const CHAR_ALPHA_MIN_RATIO = 0.05;
export const CHAR_INITIAL_DENSE_RATIO = 0.4;
export const CHAR_INITIAL_TOP_K = 5;
export const CHAR_MEDIUM_ZOOM_SCALE = 1.3;
export const AUDIO_HINT_EXTEND_SEC = 2.0;
export const CHALLENGE_MULTIPLIER_ALL_MIX = 1.3;
export const STREAK_START_COUNT = 3;
export const STREAK_BONUS_PER_LEVEL = 0.1;
export const STREAK_MAX_BONUS = 0.5;
export const DAILY_QUIZ_COUNT = 5;
export const QUIZ_ROUND_COUNT_OPTIONS = [5, 8, 10] as const;
export type QuizRoundCountOption = (typeof QUIZ_ROUND_COUNT_OPTIONS)[number];
export const DEFAULT_QUIZ_ROUND_COUNT: QuizRoundCountOption = 5;

export function shouldEnforceGameCooldown(mode: 'all' | ActiveQuizMode): boolean {
  return mode === 'audio' || mode === 'background' || mode === 'all';
}

function toStringArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => String(v ?? ''));
  if (value && typeof value === 'object') {
    return Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => {
        const na = Number(a);
        const nb = Number(b);
        if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
        return a.localeCompare(b);
      })
      .map(([, v]) => String(v ?? ''));
  }
  return [];
}

/** ลบคีย์ที่มีค่า undefined แบบ recursive เพื่อป้องกัน Firebase RTDB set() throw error */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = stripUndefinedDeep(v);
    }
    return out as T;
  }
  return value;
}

export type QuizPowerUpType = 'reveal' | 'cut' | 'freeze';
export type QuizPowerUpInventory = Record<QuizPowerUpType, number>;

export const ENDLESS_FLOOR_TIME_SEC = 5;
export const ENDLESS_ESCALATION_EVERY_CORRECT = 3;
export const ENDLESS_ESCALATION_DROP_SEC = 1;
export const POWERUP_MAX_STOCK = 2;
export const POWERUP_FREEZE_SEC = 4;
export const POWERUP_REVEAL_TILES = 2;
export const POWERUP_REVEAL_AUDIO_SEC = 2;

export const EMPTY_POWERUP_INVENTORY: QuizPowerUpInventory = {
  reveal: 0,
  cut: 0,
  freeze: 0,
};

export interface QuizPowerUpMeta {
  id: QuizPowerUpType;
  emoji: string;
  label: string;
  shortLabel: string;
  rarityLabel: string;
  dropEveryStreak: number;
  desc: string;
  btnCls: string;
  badgeCls: string;
}

export const QUIZ_POWERUP_ORDER: QuizPowerUpType[] = ['reveal', 'cut', 'freeze'];

export const QUIZ_POWERUP_META: Record<QuizPowerUpType, QuizPowerUpMeta> = {
  reveal: {
    id: 'reveal',
    emoji: '🟢',
    label: 'เปิดภาพเพิ่ม',
    shortLabel: 'เปิด +2',
    rarityLabel: 'หาง่าย',
    dropEveryStreak: 2,
    desc: 'เปิดช่องจิ๊กซอว์เพิ่ม +2 ช่อง (โหมดเสียง: เพิ่มความยาว +2 วิ) ไม่หักแต้ม',
    btnCls:
      'border-emerald-500/45 bg-emerald-500/12 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300',
    badgeCls: 'bg-emerald-600 text-white',
  },
  cut: {
    id: 'cut',
    emoji: '🟡',
    label: 'ตัดช้อยส์ผิด',
    shortLabel: 'ตัดช้อยส์',
    rarityLabel: 'หายาก',
    dropEveryStreak: 4,
    desc: 'ตัดตัวเลือกที่ผิดออก 1 ข้อ (หรือ 2 ข้อถ้าเหลือตัวเลือก 4 ข้อขึ้นไป) ไม่หักแต้ม',
    btnCls:
      'border-amber-500/45 bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300',
    badgeCls: 'bg-amber-500 text-slate-950',
  },
  freeze: {
    id: 'freeze',
    emoji: '🟣',
    label: 'แช่เวลา',
    shortLabel: 'แช่เวลา 4วิ',
    rarityLabel: 'หายากมาก',
    dropEveryStreak: 6,
    desc: 'หยุดเวลานับถอยหลังและการลดแต้ม 4 วินาที (ใช้ได้สูงสุด 1 ครั้ง/ข้อ) ไม่หักแต้ม',
    btnCls:
      'border-fuchsia-500/45 bg-fuchsia-500/12 hover:bg-fuchsia-500/20 text-fuchsia-700 dark:text-fuchsia-300',
    badgeCls: 'bg-fuchsia-600 text-white',
  },
};

export const QUIZ_REPORT_REASON_META: Record<QuizReportReason, string> = {
  broken_image: 'รูปภาพไม่ขึ้น / เสีย',
  silent_audio: 'ไฟล์เสียงไม่เล่น / ไม่มีเสียง',
  wrong_answer: 'เฉลยหรือคำถามไม่ถูกต้อง',
  other: 'ปัญหาอื่นๆ',
};

export interface QuizQuestion {
  id: string;
  mode: QuizMode;
  /** รหัสเกมที่โจทย์นี้อ้างอิง (จาก gamePool 11 เกม) */
  gameId?: string;
  /** ประเภทคำตอบ: ทายชื่อเกม (gamePool) หรือ ทายชื่อตัวละคร (characterPool) */
  answerType?: QuizAnswerType;
  /** ระดับความสำคัญของตัวละคร (ใช้กรองร่วมกับความยาก Easy/Medium/Hard) */
  characterTier?: QuizCharacterTier;
  /** ลิงก์หน้าดาวน์โหลดม็อดแปลไทยของเกม (แสดงหลังเฉลย) */
  modDownloadUrl?: string;
  /** แท็กอ้างอิงเดิม (ในการเล่นจริงระบบใช้คลังโจทย์ชุดเดียวร่วมกันทุกความยาก) */
  difficulty: QuizDifficulty;
  prompt: string;
  mediaUrl: string;
  /** ใช้เฉพาะโหมด cg: เบลอภาพ (blur) หรือ ตารางเปิดภาพ (grid) */
  revealStyle?: CgRevealStyle;
  /** คำใบ้ข้อความแบบ Optional หลายข้อเรียงตามลำดับการกด (hints[0], hints[1], ...) */
  hints?: string[];
  /** ฟิลด์คำใบ้เดิมเพื่อความเข้ากันได้ย้อนหลัง */
  hintText?: string;
  /** คำอธิบายเฉลยสั้นๆ หลังตอบ */
  answerNote?: string;
  /** ระยะเวลาในการตอบ (วินาที - อ้างอิงสำรอง) */
  timeLimitSec: number;
  /** คะแนนฐานของข้อนั้น (ค่าเริ่มต้น QUIZ_BASE_SCORE = 100) */
  baseScore: number;
  /** ตำแหน่งเริ่มตัดเล่นเสียงท่อนสั้น (วินาที) ใช้เฉพาะโหมดเสียง (Easy) */
  audioStartSec?: number;
  /** เปิดใช้การสุ่มตัวเลือกหลอกจากคลังคำตอบรวม/แยกคลัง (gamePool หรือ characterPool) */
  useAnswerPool?: boolean;
  /** คำตอบที่ถูกต้อง 1 ข้อ (ใช้ร่วมกับ useAnswerPool) */
  correctAnswer?: string;
  /** จำนวนตัวเลือกทั้งหมดเมื่อสุ่มจากคลัง (2-5) */
  choiceCount?: number;
  /** ตัวเลือก 2-5 ข้อ */
  choices: string[];
  /** index ของคำตอบที่ถูกต้อง (0-based) */
  correctIndex: number;
  createdAt: number;
  updatedAt?: number;
}

export interface QuizReportItem {
  id: string;
  questionId: string;
  prompt: string;
  reason: QuizReportReason;
  detail: string;
  reporterName: string;
  reporterUid?: string;
  ts: number;
}

export interface QuizLeaderboardEntry {
  id: string;
  uid: string;
  name: string;
  avatar?: string;
  difficulty: QuizDifficulty | 'mixed';
  challengeMode?: QuizChallengeMode;
  totalScore: number;
  totalTimeSec: number;
  correctCount: number;
  totalQuestions: number;
  maxStreak?: number;
  ts: number;
}

export interface QuizSettings {
  enabled: boolean;
  closedMessage: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  hintPenaltyPoints: number;
  answerPool: string[];
  gamePool: QuizGameItem[];
  characterPool: QuizCharacterItem[];
  updatedAt: number;
}

export const DEFAULT_QUIZ_SETTINGS: QuizSettings = {
  enabled: false,
  closedMessage: 'ยังไม่มีมินิเกมเปิดให้เล่นในขณะนี้ กรุณารอแอดมินเปิดใช้งานครับ',
  maintenanceMode: false,
  maintenanceMessage: 'ระบบมินิเกมกำลังปิดปรับปรุงเพื่ออัปเดตโจทย์ใหม่ กรุณากลับมาเล่นภายหลังครับ',
  hintPenaltyPoints: DEFAULT_HINT_PENALTY,
  answerPool: [],
  gamePool: DEFAULT_GAME_POOL.map((g) => ({ ...g })),
  characterPool: DEFAULT_CHARACTER_POOL.map((c) => ({ ...c })),
  updatedAt: 0,
};

/** แปลงข้อความหลายบรรทัดเป็นคลังคำตอบรวมแบบไม่ซ้ำ (บรรทัดละ 1 คำตอบ) */
export function parseAnswerPoolText(raw: string | undefined | null): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const line of String(raw || '').split(/\r?\n/)) {
    const clean = line.trim().slice(0, 120);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 500) break;
  }
  return out;
}

export function sanitizeQuizSettings(raw?: Partial<QuizSettings> | null): QuizSettings {
  if (!raw || typeof raw !== 'object') {
    return {
      ...DEFAULT_QUIZ_SETTINGS,
      answerPool: [],
      gamePool: DEFAULT_GAME_POOL.map((g) => ({ ...g })),
      characterPool: DEFAULT_CHARACTER_POOL.map((c) => ({ ...c })),
    };
  }
  const enabled = raw.enabled === true;
  const maintenanceMode = raw.maintenanceMode === true;
  const closedMessage =
    String(raw.closedMessage || '')
      .trim()
      .slice(0, 200) || DEFAULT_QUIZ_SETTINGS.closedMessage;
  const maintenanceMessage =
    String(raw.maintenanceMessage || '')
      .trim()
      .slice(0, 200) || DEFAULT_QUIZ_SETTINGS.maintenanceMessage;
  const rawPenalty = Number(raw.hintPenaltyPoints);
  const hintPenaltyPoints = Number.isFinite(rawPenalty)
    ? Math.min(500, Math.max(0, Math.round(rawPenalty)))
    : DEFAULT_QUIZ_SETTINGS.hintPenaltyPoints;
  const answerPool = Array.isArray(raw.answerPool)
    ? parseAnswerPoolText(raw.answerPool.join('\n'))
    : [];
  const gamePool = sanitizeQuizGamePool(raw.gamePool);
  const characterPool = sanitizeQuizCharacterPool(raw.characterPool);
  return {
    enabled,
    closedMessage,
    maintenanceMode,
    maintenanceMessage,
    hintPenaltyPoints,
    answerPool,
    gamePool,
    characterPool,
    updatedAt: Number(raw.updatedAt) || 0,
  };
}

export interface QuizModeMeta {
  id: QuizMode;
  label: string;
  shortLabel: string;
  desc: string;
  badgeCls: string;
}

export interface QuizDifficultyMeta {
  id: QuizDifficulty;
  label: string;
  choiceCount: number;
  choiceRangeLabel: string;
  gridSize: number;
  tileCount: number;
  multiplier: number;
  defaultTimeSec: number;
  audioSnippetSec: number;
  maxRevealFraction: number;
  defaultBaseScore: number;
  recommendedQuestions: number;
  maxHints: number;
  hintLevelLabel: string;
  charSilhouetteMode: CharacterSilhouetteMode;
  charBehaviorLabel: string;
  badgeCls: string;
}

export const QUIZ_MODE_META: Record<QuizMode, QuizModeMeta> = {
  character: {
    id: 'character',
    label: 'ทายภาพตัวละคร VN',
    shortLabel: 'ตัวละคร',
    desc: 'ง่าย: เงาดำเต็มตัวเปิดสี 2×2 • ปานกลาง: เงาดำบางส่วน+ซูม 4×4 • ยาก: ซ่อนเงาดำสนิทเปิดกล่องปริศนา 6×6',
    badgeCls: 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300 border-fuchsia-500/30',
  },
  audio: {
    id: 'audio',
    label: 'ทายเสียงเพลง / ซาวด์เอฟเฟกต์',
    shortLabel: 'เสียง/เพลง',
    desc: 'ตัดเล่นท่อนสั้นๆ (ง่าย 5 วิ / ปานกลาง 3 วิ / ยาก 1.8 วิ) สุ่มจากทุกเกมอัตโนมัติ กดคำใบ้เพิ่ม +2 วิได้',
    badgeCls: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
  },
  background: {
    id: 'background',
    label: 'ทายฉาก / พื้นหลังเกม',
    shortLabel: 'ฉาก/พื้นหลัง',
    desc: 'ทายฉาก Event CG หรือพื้นหลังเกมแบบเปิดจิ๊กซอว์ตามเวลาหรือเบลอภาพ สุ่มจากทุกเกมอัตโนมัติ กดคำใบ้เร่งเปิดเพิ่มได้',
    badgeCls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  },
  cg: {
    id: 'background',
    label: 'ทายฉาก / พื้นหลังเกม',
    shortLabel: 'ฉาก/พื้นหลัง',
    desc: 'ทายฉาก Event CG หรือพื้นหลังเกมแบบเปิดจิ๊กซอว์ตามเวลาหรือเบลอภาพ สุ่มจากทุกเกมอัตโนมัติ กดคำใบ้เร่งเปิดเพิ่มได้',
    badgeCls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  },
};

export const QUIZ_DIFFICULTY_META: Record<QuizDifficulty, QuizDifficultyMeta> = {
  easy: {
    id: 'easy',
    label: 'ง่าย (Easy)',
    choiceCount: 3,
    choiceRangeLabel: 'A–C',
    gridSize: 2,
    tileCount: 4,
    multiplier: 1.0,
    defaultTimeSec: 18,
    audioSnippetSec: 5.0,
    maxRevealFraction: 1.0,
    defaultBaseScore: QUIZ_BASE_SCORE,
    recommendedQuestions: 5,
    maxHints: 3,
    hintLevelLabel: 'เยอะ (3 ครั้ง)',
    charSilhouetteMode: 'silhouette_full',
    charBehaviorLabel: 'เงาดำเต็มตัว เปิดช่องสี 2×2',
    badgeCls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  },
  medium: {
    id: 'medium',
    label: 'ปานกลาง (Medium)',
    choiceCount: 4,
    choiceRangeLabel: 'A–D',
    gridSize: 4,
    tileCount: 16,
    multiplier: 1.5,
    defaultTimeSec: 14,
    audioSnippetSec: 3.5,
    maxRevealFraction: 0.75,
    defaultBaseScore: QUIZ_BASE_SCORE,
    recommendedQuestions: 8,
    maxHints: 2,
    hintLevelLabel: 'ปานกลาง (2 ครั้ง)',
    charSilhouetteMode: 'silhouette_partial',
    charBehaviorLabel: 'เงาดำบางส่วน & ซูมภาพ เปิดช่องสี 4×4',
    badgeCls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
  },
  hard: {
    id: 'hard',
    label: 'ยาก (Hard)',
    choiceCount: 5,
    choiceRangeLabel: 'A–E',
    gridSize: 6,
    tileCount: 36,
    multiplier: 2.0,
    defaultTimeSec: 12,
    audioSnippetSec: 2.5,
    maxRevealFraction: 0.5,
    defaultBaseScore: QUIZ_BASE_SCORE,
    recommendedQuestions: 10,
    maxHints: 1,
    hintLevelLabel: 'น้อย (1 ครั้ง)',
    charSilhouetteMode: 'hidden_box',
    charBehaviorLabel: 'ซ่อนเงาดำสนิท เปิดกล่องปริศนา 6×6',
    badgeCls: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30',
  },
};

/** ปลดล็อกทุกตัวละครในทุกระดับความยาก — ความต่างอยู่ที่จำนวนช้อยส์ ตัวช่วย และตัวคูณคะแนน */
export function getAllowedCharacterTiersForDifficulty(
  _difficulty: QuizDifficulty
): QuizCharacterTier[] {
  return ['main', 'supporting', 'minor'];
}

/** คำนวณตัวคูณโหมดท้าทาย (All-Mix Challenge ได้ ×1.3) */
export function getChallengeModeMultiplier(challengeMode?: QuizChallengeMode): number {
  return challengeMode === 'all_mix' ? CHALLENGE_MULTIPLIER_ALL_MIX : 1.0;
}

/**
 * คำนวณตัวคูณ Streak Bonus (เปิดใช้ในโหมด All-Mix Challenge):
 * - ตอบถูกต่อเนื่อง 0-2 ข้อ = ×1.0
 * - ตั้งแต่ข้อที่ 3 เพิ่ม +10% ต่อระดับ สูงสุด +50% (×1.5 ที่ streak 7+)
 */
export function getStreakMultiplier(
  streakCount: number,
  challengeMode: QuizChallengeMode = 'all_mix'
): number {
  if (challengeMode !== 'all_mix') return 1.0;
  const safeStreak = Math.max(0, Math.floor(Number(streakCount) || 0));
  if (safeStreak < STREAK_START_COUNT) return 1.0;
  const steps = safeStreak - STREAK_START_COUNT + 1;
  const bonus = Math.min(STREAK_MAX_BONUS, steps * STREAK_BONUS_PER_LEVEL);
  return +(1 + bonus).toFixed(2);
}

/**
 * คำนวณเวลาเต็มของข้อถัดไปในโหมด Endless (All-Mix Challenge):
 * - ทุกๆ 3 ข้อที่ตอบถูก เวลาเต็มจะลดลง 1 วินาที
 * - กำหนดเวลาต่ำสุด (Floor Time) ไว้ที่ 5 วินาทีเสมอ
 */
export function getEscalatedTimeLimitSec(baseTimeSec: number, correctCount: number): number {
  const safeBase = Math.max(ENDLESS_FLOOR_TIME_SEC, Math.round(Number(baseTimeSec) || 15));
  const safeCorrect = Math.max(0, Math.floor(Number(correctCount) || 0));
  const reduction = Math.floor(safeCorrect / ENDLESS_ESCALATION_EVERY_CORRECT) * ENDLESS_ESCALATION_DROP_SEC;
  return Math.max(ENDLESS_FLOOR_TIME_SEC, safeBase - reduction);
}

/**
 * ตรวจสอบการดรอปไอเทมตัวช่วย (Power-ups) จาก Streak การตอบถูกติดกันในโหมด Endless:
 * - Streak หาร 2 ลงตัว: เปิดภาพเพิ่ม (reveal)
 * - Streak หาร 4 ลงตัว: ตัดช้อยส์ผิด (cut)
 * - Streak หาร 6 ลงตัว: แช่เวลา (freeze)
 * จำกัดสต็อกสูงสุดชนิดละ POWERUP_MAX_STOCK (2 ชิ้น)
 */
export function rollPowerUpDropsForStreak(
  streak: number,
  currentInv: QuizPowerUpInventory
): { nextInventory: QuizPowerUpInventory; dropped: QuizPowerUpType[] } {
  const nextInventory: QuizPowerUpInventory = {
    reveal: Math.min(POWERUP_MAX_STOCK, Math.max(0, Math.floor(Number(currentInv?.reveal) || 0))),
    cut: Math.min(POWERUP_MAX_STOCK, Math.max(0, Math.floor(Number(currentInv?.cut) || 0))),
    freeze: Math.min(POWERUP_MAX_STOCK, Math.max(0, Math.floor(Number(currentInv?.freeze) || 0))),
  };
  const dropped: QuizPowerUpType[] = [];
  const safeStreak = Math.max(0, Math.floor(Number(streak) || 0));
  if (safeStreak <= 0) return { nextInventory, dropped };

  for (const type of QUIZ_POWERUP_ORDER) {
    const every = QUIZ_POWERUP_META[type].dropEveryStreak;
    if (safeStreak % every === 0 && nextInventory[type] < POWERUP_MAX_STOCK) {
      nextInventory[type] += 1;
      dropped.push(type);
    }
  }
  return { nextInventory, dropped };
}

/**
 * จำนวนตัวเลือกที่ผิดที่ไอเทม "ตัดช้อยส์ผิด" สามารถตัดออกได้:
 * - หากมีตัวเลือกที่ยังเหลืออยู่ >= 4 ข้อ -> ตัดออก 2 ข้อ
 * - หากเหลือ 3 ข้อ -> ตัดออก 1 ข้อ
 * - หากเหลือ <= 2 ข้อ -> ตัดออกไม่ได้ (0)
 */
export function getCutEliminationCount(remainingVisibleCount: number): number {
  const safe = Math.floor(Number(remainingVisibleCount) || 0);
  if (safe >= 4) return 2;
  if (safe === 3) return 1;
  return 0;
}

/**
 * คำนวณแต้มที่หักเมื่อกดใช้ "เปิดหมด" (Reveal All) ตามความเหมาะสมกับฐานคะแนนและค่าหักคำใบ้:
 * - ประมาณ 50%–65% ของฐานคะแนน (เช่น ฐาน 100, หักคำใบ้ 15 -> -50; ฐาน 100, หักคำใบ้ 30 -> -60)
 */
export function getRevealAllPenaltyPoints(baseScore?: number, hintPenaltyPoints?: number): number {
  const safeBase =
    baseScore !== undefined && Number.isFinite(Number(baseScore)) && Number(baseScore) > 0
      ? Math.min(10000, Math.max(QUIZ_MIN_SCORE, Number(baseScore)))
      : QUIZ_BASE_SCORE;
  const safeHint =
    hintPenaltyPoints !== undefined && Number.isFinite(Number(hintPenaltyPoints))
      ? Math.max(0, Math.round(Number(hintPenaltyPoints)))
      : DEFAULT_HINT_PENALTY;
  return Math.min(
    Math.round(safeBase * 0.75),
    Math.max(Math.round(safeBase * 0.55), safeHint * 2, 35)
  );
}

/**
 * สูตรคำนวณคะแนนสุทธิ v5 แบบเรียลไทม์ (Dynamic Score + Challenge Bonus + Streak Bonus):
 * rawScore = Math.max(10, (baseScore * (timeLeft / maxTime)) - (hintsUsed * hintPenalty) - extraPenaltyPoints)
 * finalScore = Math.round(rawScore * difficultyMultiplier * challengeModeMultiplier * streakMultiplier)
 */
export function calculateQuizScore(params: {
  isCorrect: boolean;
  baseScore?: number;
  difficulty: QuizDifficulty;
  timeLeftSec: number;
  timeLimitSec: number;
  hintsUsed: number;
  maxHints?: number;
  hintPenaltyPoints?: number;
  extraPenaltyPoints?: number;
  challengeMode?: QuizChallengeMode;
  streakCount?: number;
}): {
  total: number;
  basePart: number;
  rawScore: number;
  timeRatio: number;
  speedBonus: number;
  multiplier: number;
  challengeMultiplier: number;
  streakMultiplier: number;
  hintFactor: number;
  hintPenaltyApplied: number;
} {
  const diff = QUIZ_DIFFICULTY_META[params.difficulty];
  const challengeMode = params.challengeMode || 'selected_games';
  const challengeMultiplier = getChallengeModeMultiplier(challengeMode);
  const streakMultiplier = getStreakMultiplier(params.streakCount || 0, challengeMode);

  if (!params.isCorrect) {
    return {
      total: 0,
      basePart: 0,
      rawScore: 0,
      timeRatio: 0,
      speedBonus: 0,
      multiplier: diff.multiplier,
      challengeMultiplier,
      streakMultiplier,
      hintFactor: 1,
      hintPenaltyApplied: 0,
    };
  }
  const safeLimit = Math.max(1, Number(params.timeLimitSec) || diff.defaultTimeSec);
  const safeLeft = Math.min(safeLimit, Math.max(0, Number(params.timeLeftSec) || 0));
  const safeBase =
    params.baseScore !== undefined && Number.isFinite(Number(params.baseScore)) && Number(params.baseScore) > 0
      ? Math.min(10000, Math.max(QUIZ_MIN_SCORE, Number(params.baseScore)))
      : QUIZ_BASE_SCORE;
  const safeMaxHints = Math.max(1, Number(params.maxHints) || diff.maxHints);
  const safeHints = Math.min(safeMaxHints, Math.max(0, Math.floor(Number(params.hintsUsed) || 0)));
  const penaltyPerHint =
    params.hintPenaltyPoints !== undefined && Number.isFinite(Number(params.hintPenaltyPoints))
      ? Math.max(0, Math.round(Number(params.hintPenaltyPoints)))
      : DEFAULT_HINT_PENALTY;
  const extraPenalty =
    params.extraPenaltyPoints !== undefined && Number.isFinite(Number(params.extraPenaltyPoints))
      ? Math.max(0, Math.round(Number(params.extraPenaltyPoints)))
      : 0;

  const timeRatio = safeLeft / safeLimit;
  const scaledBase = safeBase * timeRatio;
  const hintPenaltyApplied = safeHints * penaltyPerHint + extraPenalty;
  const rawScore = Math.max(QUIZ_MIN_SCORE, scaledBase - hintPenaltyApplied);
  const total = Math.round(rawScore * diff.multiplier * challengeMultiplier * streakMultiplier);

  return {
    total,
    basePart: Math.round(scaledBase),
    rawScore: Math.round(rawScore),
    timeRatio: +timeRatio.toFixed(3),
    speedBonus: 0,
    multiplier: diff.multiplier,
    challengeMultiplier,
    streakMultiplier,
    hintFactor: 1,
    hintPenaltyApplied,
  };
}

export interface QuizRoundBonusResult {
  completionBonus: number;
  perfectBonus: number;
  totalBonus: number;
}

/**
 * โบนัสคะแนนจบรอบและเพอร์เฟกต์สำหรับโหมดจำกัดข้อ (ง่าย/กลาง/ยาก/Daily):
 * - ช่วยให้สายแม่นยำในโหมดยากแข่งขันกับสาย Endless บนแท่นคะแนนรวมแท่นเดียวได้ยุติธรรม
 * - โหมด Endless (all_mix) ได้ตัวคูณ ×1.3 และ Streak สูงสุด ×1.5 อยู่แล้วจึงไม่รับโบนัสนี้
 */
export function calculateRoundBonusScore(params: {
  difficulty: QuizDifficulty;
  challengeMode?: QuizChallengeMode;
  correctCount: number;
  totalQuestions: number;
  finishedAllQuestions: boolean;
}): QuizRoundBonusResult {
  const mode = params.challengeMode || 'selected_games';
  const safeCorrect = Math.max(0, Math.floor(Number(params.correctCount) || 0));
  const safeTotal = Math.max(0, Math.floor(Number(params.totalQuestions) || 0));
  if (mode === 'all_mix' || !params.finishedAllQuestions || safeTotal <= 0 || safeCorrect <= 0) {
    return { completionBonus: 0, perfectBonus: 0, totalBonus: 0 };
  }
  const completionMap: Record<QuizDifficulty, number> = {
    easy: 50,
    medium: 150,
    hard: 300,
  };
  const perfectMap: Record<QuizDifficulty, number> = {
    easy: 100,
    medium: 250,
    hard: 500,
  };
  const completionBonus = completionMap[params.difficulty];
  const perfectBonus = safeCorrect === safeTotal ? perfectMap[params.difficulty] : 0;
  return {
    completionBonus,
    perfectBonus,
    totalBonus: completionBonus + perfectBonus,
  };
}

export interface EndlessPressureTier {
  id: 'warmup' | 'heat' | 'blaze' | 'inferno';
  tier: 1 | 2 | 3 | 4;
  labelTh: string;
  labelEn: string;
  labelJa: string;
  badgeCls: string;
}

/** ระดับความกดดันแบบอาร์เคดสำหรับโหมด Endless ตามจำนวนตอบถูกต่อเนื่อง (Streak) */
export function getEndlessPressureTier(streakCount: number): EndlessPressureTier {
  const s = Math.max(0, Math.floor(Number(streakCount) || 0));
  if (s >= 15) {
    return {
      id: 'inferno',
      tier: 4,
      labelTh: 'INFERNO',
      labelEn: 'INFERNO',
      labelJa: 'INFERNO',
      badgeCls: 'border-rose-500/65 bg-gradient-to-r from-rose-500/25 via-orange-500/20 to-amber-500/20 text-rose-600 dark:text-rose-200 shadow-sm shadow-rose-500/25',
    };
  }
  if (s >= 10) {
    return {
      id: 'blaze',
      tier: 3,
      labelTh: 'BLAZE',
      labelEn: 'BLAZE',
      labelJa: 'BLAZE',
      badgeCls: 'border-orange-500/60 bg-orange-500/20 text-orange-600 dark:text-orange-200 shadow-sm shadow-orange-500/20',
    };
  }
  if (s >= 5) {
    return {
      id: 'heat',
      tier: 2,
      labelTh: 'HEAT',
      labelEn: 'HEAT',
      labelJa: 'HEAT',
      badgeCls: 'border-amber-500/55 bg-amber-500/18 text-amber-700 dark:text-amber-300',
    };
  }
  return {
    id: 'warmup',
    tier: 1,
    labelTh: 'WARMUP',
    labelEn: 'WARMUP',
    labelJa: 'WARMUP',
    badgeCls: 'border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
  };
}

/**
 * คำนวณวินาทีเริ่มต้นตัดเล่นเสียงเพลง/SFX:
 * - Easy: เริ่มต้นที่ 0 วิ หรือตามที่แอดมินกำหนด (audioStartSec)
 * - Medium/Hard: สุ่มช่วง 10% - 80% ของความยาวไฟล์เสียง (เลี่ยงท่อน intro เงียบและ outro)
 */
export function getRandomAudioStartSec(
  durationSec: number,
  difficulty: QuizDifficulty,
  explicitStartSec = 0,
  rng: () => number = Math.random
): number {
  const safeDur = Math.max(0, Number(durationSec) || 0);
  const snippetSec = QUIZ_DIFFICULTY_META[difficulty].audioSnippetSec;
  if (difficulty === 'easy') {
    const start = Math.max(0, Number(explicitStartSec) || 0);
    if (safeDur > 0 && start >= Math.max(0, safeDur - snippetSec)) {
      return 0;
    }
    return +start.toFixed(2);
  }
  if (safeDur <= snippetSec + 0.5) return 0;
  const minStart = safeDur * 0.1;
  const maxByPct = safeDur * 0.8;
  const maxBySnippet = Math.max(minStart, safeDur - snippetSec - 0.25);
  const maxStart = Math.min(maxByPct, maxBySnippet);
  if (maxStart <= minStart) return +minStart.toFixed(2);
  const r = Math.max(0, Math.min(0.9999999, rng()));
  return +(minStart + r * (maxStart - minStart)).toFixed(2);
}

/** จังหวะเสียงนาฬิกานับถอยหลัง (Tick-Tock) ยิ่งใกล้หมดเวลายิ่งเร่งเร็วขึ้น */
export function getTickIntervalMs(timeLeftSec: number): number {
  if (timeLeftSec <= 3) return 250;
  if (timeLeftSec <= 5) return 500;
  return 1000;
}

export interface OpaqueCellInfo {
  index: number;
  opaqueRatio: number;
}

/**
 * สแกนสัดส่วนพิกเซลทึบ (Alpha > 0) ของแต่ละช่องตารางที่เกิน minOpaqueRatio
 * คืนรายการพร้อมค่า opaqueRatio เพื่อให้เลือกช่องแรกที่มีเนื้อภาพหนาแน่นที่สุดได้
 */
export function analyzeOpaqueGridCells(
  rgbaData: ArrayLike<number>,
  width: number,
  height: number,
  gridSize: number,
  minOpaqueRatio = CHAR_ALPHA_MIN_RATIO
): OpaqueCellInfo[] {
  const safeW = Math.max(1, Math.floor(width));
  const safeH = Math.max(1, Math.floor(height));
  const safeGrid = Math.max(1, Math.floor(gridSize));
  const totalCells = safeGrid * safeGrid;
  const opaqueCells: OpaqueCellInfo[] = [];

  for (let row = 0; row < safeGrid; row++) {
    const y0 = Math.floor((row * safeH) / safeGrid);
    const y1 = Math.max(y0 + 1, Math.floor(((row + 1) * safeH) / safeGrid));
    for (let col = 0; col < safeGrid; col++) {
      const x0 = Math.floor((col * safeW) / safeGrid);
      const x1 = Math.max(x0 + 1, Math.floor(((col + 1) * safeW) / safeGrid));

      let totalPx = 0;
      let opaquePx = 0;
      for (let y = y0; y < y1 && y < safeH; y++) {
        const rowOffset = y * safeW;
        for (let x = x0; x < x1 && x < safeW; x++) {
          const alphaIdx = (rowOffset + x) * 4 + 3;
          if (alphaIdx < rgbaData.length) {
            totalPx++;
            if (rgbaData[alphaIdx] > 0) opaquePx++;
          }
        }
      }

      const ratio = totalPx > 0 ? opaquePx / totalPx : 0;
      if (ratio > minOpaqueRatio) {
        opaqueCells.push({ index: row * safeGrid + col, opaqueRatio: ratio });
      }
    }
  }

  // Fallback safely if image happens to be fully transparent or tiny
  return opaqueCells.length > 0
    ? opaqueCells
    : Array.from({ length: totalCells }, (_, i) => ({ index: i, opaqueRatio: 1 }));
}

/**
 * ฟังก์ชันบริสุทธิ์สำหรับสแกนพิกเซลของแต่ละช่องตาราง (Alpha > 0 เกิน minOpaqueRatio ของช่อง)
 * ใช้ร่วมกับ HTML5 Canvas getImageData เพื่อข้ามช่องพื้นหลังโปร่งใสในโหมดตัวละคร VN
 */
export function detectOpaqueGridCells(
  rgbaData: ArrayLike<number>,
  width: number,
  height: number,
  gridSize: number,
  minOpaqueRatio = CHAR_ALPHA_MIN_RATIO
): number[] {
  return analyzeOpaqueGridCells(rgbaData, width, height, gridSize, minOpaqueRatio).map(
    (c) => c.index
  );
}

/**
 * จัดลำดับการเปิดช่องสำหรับโหมดตัวละคร VN:
 * - ช่องแรก (index 0) เลือกสุ่มแบบคงที่จากช่องที่มีเนื้อภาพหนาแน่น (>= 40% หรือ Top 5 ที่หนาแน่นที่สุด)
 *   เพื่อหลีกเลี่ยงการเปิดโดนปลายขอบที่แทบมองไม่เห็นอะไร
 * - ช่องที่เหลือทั้งหมดต่อท้ายตามลำดับสุ่มแบบคงที่เพื่อทยอยเปิดตามเวลา
 */
export function orderCharacterRevealPool(
  cells: readonly OpaqueCellInfo[],
  seedStr: string,
  minDenseRatio = CHAR_INITIAL_DENSE_RATIO,
  topK = CHAR_INITIAL_TOP_K
): number[] {
  if (cells.length === 0) return [];
  if (cells.length === 1) return [cells[0].index];

  const sorted = [...cells].sort((a, b) =>
    b.opaqueRatio !== a.opaqueRatio ? b.opaqueRatio - a.opaqueRatio : a.index - b.index
  );
  const densePool = sorted.filter((c) => c.opaqueRatio >= minDenseRatio);
  const safeTopK = Math.max(1, Math.floor(topK));
  const candidates = densePool.length > 0 ? densePool.slice(0, safeTopK) : sorted.slice(0, safeTopK);

  const pickedFirstPos = getRevealedTileIndices(candidates.length, `${seedStr}_init`, 1)[0] ?? 0;
  const firstIndex = candidates[pickedFirstPos].index;

  const rest = cells.map((c) => c.index).filter((idx) => idx !== firstIndex);
  const restOrder = getRevealedTileIndices(rest.length, `${seedStr}_rest`, rest.length);
  return [firstIndex, ...restOrder.map((pos) => rest[pos])];
}

/**
 * คำนวณจำนวนช่องจิ๊กซอว์ที่เปิดโดยอัตโนมัติตามสัดส่วนเวลาที่เหลือ
 * - ทุกโหมดภาพ (ตัวละคร VN / พื้นหลัง / Event CG) และทุกระดับ (Easy / Medium / Hard)
 *   เริ่มต้นเปิดทันที 1 ช่อง (1/N) ตั้งแต่วินาทีแรก แล้วค่อยทยอยเปิดช่องที่เหลือตามเวลา
 */
export function getProgressiveRevealedTileCount(params: {
  totalTiles: number;
  difficulty: QuizDifficulty;
  elapsedSec: number;
  timeLimitSec: number;
  hintsUsed?: number;
  bonusTilesFromHint?: number;
  maxHints?: number;
  revealed: boolean;
  isCharacterMode?: boolean;
}): number {
  const safeTotal = Math.max(1, Math.floor(params.totalTiles));
  if (params.revealed) return safeTotal;

  const diff = QUIZ_DIFFICULTY_META[params.difficulty];
  const safeLimit = Math.max(1, params.timeLimitSec || diff.defaultTimeSec);
  const progress = Math.min(1, Math.max(0, params.elapsedSec / safeLimit));
  const extraFromHint = Math.max(0, Math.floor(Number(params.bonusTilesFromHint) || 0));

  if (params.isCharacterMode) {
    const maxAutoCount = Math.max(1, Math.floor(safeTotal * diff.maxRevealFraction));
    const remainingAuto = Math.max(0, maxAutoCount - 1);
    const extraAuto = remainingAuto > 0 ? Math.floor(progress * remainingAuto) : 0;
    const autoCount = 1 + extraAuto;
    return Math.min(safeTotal, Math.max(1, autoCount + extraFromHint));
  }

  // Background & Event CG (Grid mode): start immediately at 1 tile and reveal progressively over time
  const maxAutoCount = Math.max(1, Math.ceil(safeTotal * diff.maxRevealFraction));
  const remainingAuto = Math.max(0, maxAutoCount - 1);
  const extraAuto = remainingAuto > 0 ? Math.floor(progress * remainingAuto) : 0;
  const autoCount = 1 + extraAuto;
  const maxBeforeReveal = Math.max(1, safeTotal - 1);
  return Math.min(maxBeforeReveal, Math.max(1, autoCount + extraFromHint));
}

/** รวมและทำความสะอาดรายการคำใบ้ของโจทย์ (รองรับทั้ง hints[] และ hintText เดิม) */
export function getQuestionHintsList(
  question: Pick<QuizQuestion, 'hints' | 'hintText'>
): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const pushClean = (raw?: string) => {
    const clean = String(raw || '').trim().slice(0, HINT_MAX_CHARS);
    if (!clean) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    out.push(clean);
  };
  const hintItems = toStringArray(question.hints);
  for (const h of hintItems) pushClean(h);
  pushClean(question.hintText);
  return out;
}

/** แปลงข้อความคำใบ้หลายบรรทัดเป็น string[] สำหรับฟอร์มแอดมิน */
export function parseHintsText(raw: string | undefined | null): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const line of String(raw || '').split(/\r?\n/)) {
    const clean = line.trim().slice(0, HINT_MAX_CHARS);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= 6) break;
  }
  return out;
}

export interface ModeHintAction {
  type: 'text' | 'reveal_tiles' | 'eliminate_choice' | 'extend_audio';
  message: string;
  revealTiles: number;
  extendAudioSec: number;
  eliminateChoice: boolean;
}

/**
 * ตัดสินใจผลลัพธ์ของปุ่มคำใบ้แบบกดเอง (Manual Hint) แยกตามโหมดทั้ง 4 ประเภท
 * พร้อม Fallback อัตโนมัติเพื่อไม่ให้ปุ่มคำใบ้พังแม้แอดมินไม่ได้กรอกข้อความคำใบ้
 */
export function resolveModeHintAction(params: {
  question: Pick<QuizQuestion, 'mode' | 'hints' | 'hintText'>;
  textHintsShownCount: number;
  canRevealMoreTiles: boolean;
  canEliminateChoice: boolean;
  currentAudioBonusSec?: number;
}): ModeHintAction {
  const hintsList = getQuestionHintsList(params.question);
  const nextText = hintsList[params.textHintsShownCount];
  const mode = params.question.mode;

  if (mode === 'audio') {
    if (nextText && params.textHintsShownCount === 0 && (params.currentAudioBonusSec || 0) >= AUDIO_HINT_EXTEND_SEC) {
      return {
        type: 'text',
        message: nextText,
        revealTiles: 0,
        extendAudioSec: 0,
        eliminateChoice: false,
      };
    }
    // Always prioritize extending audio snippet by +2s on first audio hint (or show text alongside)
    return {
      type: 'extend_audio',
      message: nextText
        ? `เพิ่มความยาวเสียง +${AUDIO_HINT_EXTEND_SEC} วิ • ${nextText}`
        : `เพิ่มความยาวเสียงที่ฟังได้อีก +${AUDIO_HINT_EXTEND_SEC} วินาที!`,
      revealTiles: 0,
      extendAudioSec: AUDIO_HINT_EXTEND_SEC,
      eliminateChoice: false,
    };
  }

  // Character, Background, Event CG: show next custom hint text first if available
  if (nextText) {
    return {
      type: 'text',
      message: nextText,
      revealTiles: 0,
      extendAudioSec: 0,
      eliminateChoice: false,
    };
  }

  // Automatic fallback per mode when custom hints are empty or already exhausted
  if (mode === 'character') {
    if (params.canRevealMoreTiles) {
      return {
        type: 'reveal_tiles',
        message: 'เร่งเปิดช่องที่มีตัวละครเพิ่มทันที +2 ช่อง!',
        revealTiles: 2,
        extendAudioSec: 0,
        eliminateChoice: false,
      };
    }
    if (params.canEliminateChoice) {
      return {
        type: 'eliminate_choice',
        message: 'ตัดตัวเลือกที่ผิดออกให้แล้ว 1 ข้อ!',
        revealTiles: 0,
        extendAudioSec: 0,
        eliminateChoice: true,
      };
    }
  } else if (mode === 'background') {
    if (params.canRevealMoreTiles) {
      return {
        type: 'reveal_tiles',
        message: 'เร่งเปิดช่องพื้นหลังเพิ่มทันที +2 ช่อง!',
        revealTiles: 2,
        extendAudioSec: 0,
        eliminateChoice: false,
      };
    }
    if (params.canEliminateChoice) {
      return {
        type: 'eliminate_choice',
        message: 'ตัดตัวเลือกที่ผิดออกให้แล้ว 1 ข้อ!',
        revealTiles: 0,
        extendAudioSec: 0,
        eliminateChoice: true,
      };
    }
  } else if (mode === 'cg') {
    if (params.canRevealMoreTiles) {
      return {
        type: 'reveal_tiles',
        message: 'เร่งเปิดช่องภาพฉาก Event CG เพิ่มทันที +2 ช่อง!',
        revealTiles: 2,
        extendAudioSec: 0,
        eliminateChoice: false,
      };
    }
    if (params.canEliminateChoice) {
      return {
        type: 'eliminate_choice',
        message: 'ตัดตัวเลือกที่ผิดออกให้แล้ว 1 ข้อ!',
        revealTiles: 0,
        extendAudioSec: 0,
        eliminateChoice: true,
      };
    }
  }

  return {
    type: 'text',
    message: `หมวด: ${QUIZ_MODE_META[mode].label}`,
    revealTiles: 0,
    extendAudioSec: 0,
    eliminateChoice: false,
  };
}

/** ดึงข้อความคำใบ้แบบกระชับ (ถ้าแอดมินไม่ได้กรอก จะใบ้หมวดหมู่ให้อัตโนมัติ) */
export function getEffectiveHintText(question: Pick<QuizQuestion, 'hintText' | 'hints' | 'mode'>): string {
  const list = getQuestionHintsList(question);
  if (list.length > 0) return list[0];
  return `หมวด: ${QUIZ_MODE_META[question.mode].label}`;
}

/** สร้างลำดับการเปิดช่องตารางแบบคงที่ (Deterministic shuffle) เพื่อไม่ให้ภาพกระพริบเวลา re-render */
export function getRevealedTileIndices(totalTiles: number, seedStr: string, count: number): number[] {
  const safeTotal = Math.max(1, Math.floor(totalTiles));
  const indices = Array.from({ length: safeTotal }, (_, i) => i);
  let seed = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    seed ^= seedStr.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  for (let i = safeTotal - 1; i > 0; i--) {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    const j = Math.abs(seed) % (i + 1);
    const tmp = indices[i];
    indices[i] = indices[j];
    indices[j] = tmp;
  }
  return indices.slice(0, Math.min(safeTotal, Math.max(0, Math.floor(count))));
}

/** สุ่มลำดับอาร์เรย์แบบ Fisher-Yates (pure function ไม่แก้ค่าต้นฉบับ) */
export function shuffleArray<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.max(0, Math.min(0.9999999, rng())) * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}

/** สลับตำแหน่งตัวเลือก A/B/C/D โดยย้าย correctIndex ตามคำตอบที่ถูกต้องเสมอ */
export function shuffleQuestionChoices(
  question: QuizQuestion,
  rng: () => number = Math.random
): QuizQuestion {
  const tagged = question.choices.map((text, idx) => ({
    text,
    isCorrect: idx === question.correctIndex,
  }));
  const shuffled = shuffleArray(tagged, rng);
  const newCorrectIdx = shuffled.findIndex((item) => item.isCorrect);
  return {
    ...question,
    choices: shuffled.map((item) => item.text),
    correctIndex: newCorrectIdx >= 0 ? newCorrectIdx : 0,
  };
}

function dedupeCandidateStrings(
  items: readonly string[],
  excludeLower: string,
  alreadyPickedLower: Set<string>
): string[] {
  const out: string[] = [];
  for (const raw of items) {
    const clean = String(raw || '').trim();
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (key === excludeLower || alreadyPickedLower.has(key)) continue;
    alreadyPickedLower.add(key);
    out.push(clean);
  }
  return out;
}

/**
 * ผสมคำตอบที่ถูกต้องกับตัวเลือกหลอกตามระดับความยาก (ง่าย 3 / กลาง 4 / ยาก 5 ช้อยส์):
 * - หาก answerType === 'game': ดึงตัวเลือกหลอกจาก gamePool
 * - หาก answerType === 'character': ดึงตัวละครจากเกมเดียวกันทุก tier ก่อน
 *   หากไม่พอจะขยายไปดึงตัวละครข้ามเกมใน characterPool อัตโนมัติ (Cross-Game Fallback)
 * - หากเป็นโจทย์กรอกเอง (useAnswerPool = false): ตัดลดเหลือ 3 ข้อในโหมดง่าย หรือเติมจากคลังเพิ่มเป็น 5 ข้อในโหมดยาก
 * - สลับตำแหน่ง A–E ทุกครั้ง
 */
export function resolveQuestionChoices(
  question: QuizQuestion,
  answerPool: readonly string[] = [],
  rng: () => number = Math.random,
  options?: {
    gamePool?: readonly QuizGameItem[];
    characterPool?: readonly QuizCharacterItem[];
    difficulty?: QuizDifficulty;
  }
): { choices: string[]; correctIndex: number } {
  const desiredCount = options?.difficulty
    ? QUIZ_DIFFICULTY_META[options.difficulty].choiceCount
    : Math.min(5, Math.max(2, Math.floor(Number(question.choiceCount) || 4)));
  const canonicalCorrect = String(
    question.correctAnswer || question.choices[question.correctIndex] || ''
  ).trim();

  if (canonicalCorrect && (question.useAnswerPool || options?.difficulty)) {
    const excludeKey = canonicalCorrect.toLowerCase();
    const seenLower = new Set<string>();
    const distractors: string[] = [];
    const need = desiredCount - 1;

    const pushFrom = (candidates: readonly string[]) => {
      if (distractors.length >= need) return;
      const fresh = dedupeCandidateStrings(candidates, excludeKey, seenLower);
      for (const pick of shuffleArray(fresh, rng)) {
        distractors.push(pick);
        if (distractors.length >= need) break;
      }
    };

    const gPool = options?.gamePool && options.gamePool.length > 0 ? options.gamePool : DEFAULT_GAME_POOL;
    const cPool =
      options?.characterPool && options.characterPool.length > 0
        ? options.characterPool
        : DEFAULT_CHARACTER_POOL;

    // For manual questions during gameplay, prioritize the admin's custom wrong choices first
    if (!question.useAnswerPool) {
      pushFrom(question.choices);
    }

    if (question.answerType === 'character') {
      // 1) Same game across all tiers (no difficulty tier lock)
      if (question.gameId) {
        pushFrom(cPool.filter((c) => c.gameId === question.gameId).map((c) => formatCharLabel(c)));
      }
      // 2) Cross-game fallback: any other character from characterPool
      pushFrom(cPool.filter((c) => c.gameId !== question.gameId).map((c) => formatCharLabel(c)));
      // 3) Legacy answerPool / manual fallback
      pushFrom(answerPool);
      pushFrom(question.choices);
    } else if (question.answerType === 'game') {
      // Prefer matching exact EN/TH format against canonicalCorrect
      const matchesPlainEn = gPool.some((g) => g.en.toLowerCase() === excludeKey);
      const gameLabels = gPool.map((g) => (matchesPlainEn ? g.en : formatGameLabel(g)));
      pushFrom(gameLabels);
      pushFrom(answerPool);
      pushFrom(question.choices);
    } else {
      // Legacy Master Answer Pool or manual question fallback
      pushFrom(answerPool);
      pushFrom(question.choices);
      // If a manual question without answerType needs extra distractors (e.g. Hard 5 choices), leave as-is unless answerPool has more
    }

    const tagged = [
      { text: canonicalCorrect, isCorrect: true },
      ...distractors.map((text) => ({ text, isCorrect: false })),
    ];
    const shuffled = shuffleArray(tagged, rng);
    const newCorrectIdx = shuffled.findIndex((i) => i.isCorrect);
    return {
      choices: shuffled.map((i) => i.text),
      correctIndex: newCorrectIdx >= 0 ? newCorrectIdx : 0,
    };
  }

  const shuffledQ = shuffleQuestionChoices(question, rng);
  return { choices: shuffledQ.choices, correctIndex: shuffledQ.correctIndex };
}

export interface RoundDeckOptions {
  gamePool?: readonly QuizGameItem[];
  characterPool?: readonly QuizCharacterItem[];
  allowedGameIds?: readonly string[];
  allowRepeat?: boolean;
  enforceGameCooldown?: boolean;
  previousQuestionId?: string;
  previousGameId?: string;
}

/**
 * เรียงชุดคำถาม 1 รอบแบบสุ่มโดยหลีกเลี่ยง:
 * 1) คำถาม id เดิมซ้ำติดกัน (เมื่อมีมากกว่า 1 ข้อ)
 * 2) เกม gameId เดิมซ้ำติดกันเมื่อ enforceGameCooldown = true (เมื่อมีมากกว่า 1 เกม)
 */
export function orderQuestionsWithAntiRepeat(
  questions: readonly QuizQuestion[],
  rng: () => number = Math.random,
  options?: {
    enforceGameCooldown?: boolean;
    previousQuestionId?: string;
    previousGameId?: string;
  }
): QuizQuestion[] {
  if (questions.length <= 1) return [...questions];
  const enforceCooldown = Boolean(options?.enforceGameCooldown);
  const remaining = shuffleArray(questions, rng);
  const out: QuizQuestion[] = [];
  let lastId = options?.previousQuestionId;
  let lastGameId = options?.previousGameId;

  while (remaining.length > 0) {
    let pickIdx = -1;

    // Strict pass: different question id AND different gameId (if cooldown active & lastGameId known)
    if (enforceCooldown && lastGameId) {
      pickIdx = remaining.findIndex(
        (q) => q.id !== lastId && (!q.gameId || q.gameId !== lastGameId)
      );
    }

    // Fallback pass 1: different question id
    if (pickIdx < 0 && lastId) {
      pickIdx = remaining.findIndex((q) => q.id !== lastId);
    }

    // Fallback pass 2: different gameId (if somehow only same id remained)
    if (pickIdx < 0 && enforceCooldown && lastGameId) {
      pickIdx = remaining.findIndex((q) => !q.gameId || q.gameId !== lastGameId);
    }

    if (pickIdx < 0) pickIdx = 0;
    const [picked] = remaining.splice(pickIdx, 1);
    out.push(picked);
    lastId = picked.id;
    lastGameId = picked.gameId;
  }

  return out;
}

/**
 * สร้างชุดคำถามสำหรับ 1 รอบเล่น (รองรับ 5–10 ข้อ พร้อมสุ่มวนเมื่อคลังจริงมีน้อยกว่าจำนวนข้อที่เลือก)
 * - ไม่ให้ข้อเดิมซ้ำติดกัน (when pool > 1)
 * - Game Cooldown: สำหรับโหมด audio / background / all_mix เลี่ยงไม่ให้เกมเดียวกันออกติดกัน (when distinct games > 1)
 * - ทุกรอบที่วนซ้ำจะสลับลำดับใหม่และสุ่มช้อยส์ใหม่ทั้งหมด
 */
export function buildRoundQuizDeck(
  pool: readonly QuizQuestion[],
  difficulty: QuizDifficulty,
  targetCount: number = DEFAULT_QUIZ_ROUND_COUNT,
  rng: () => number = Math.random,
  answerPool: readonly string[] = [],
  options?: RoundDeckOptions
): QuizQuestion[] {
  if (pool.length === 0) return [];
  const gameFiltered =
    options?.allowedGameIds && options.allowedGameIds.length > 0
      ? pool.filter((q) => q.gameId && options.allowedGameIds!.includes(q.gameId))
      : [...pool];

  const sourcePool = gameFiltered.length > 0 ? gameFiltered : [...pool];
  const safeTarget = Math.max(1, Math.floor(targetCount));
  const allowRepeat = Boolean(options?.allowRepeat);
  const enforceCooldown = Boolean(options?.enforceGameCooldown);

  const selected: QuizQuestion[] = [];
  let lastId = options?.previousQuestionId;
  let lastGameId = options?.previousGameId;

  const pushCycle = (cycleSource: readonly QuizQuestion[]) => {
    const ordered = orderQuestionsWithAntiRepeat(cycleSource, rng, {
      enforceGameCooldown: enforceCooldown,
      previousQuestionId: lastId,
      previousGameId: lastGameId,
    });
    for (const q of ordered) {
      if (selected.length >= safeTarget) break;
      selected.push(q);
      lastId = q.id;
      lastGameId = q.gameId;
    }
  };

  if (!allowRepeat) {
    pushCycle(sourcePool);
  } else {
    // Allow repeating cycles until reaching safeTarget while preserving anti-repeat & game cooldown
    while (selected.length < safeTarget) {
      pushCycle(sourcePool);
    }
  }

  return selected.map((q) => {
    const resolved = resolveQuestionChoices(q, answerPool, rng, {
      gamePool: options?.gamePool,
      characterPool: options?.characterPool,
      difficulty,
    });
    return {
      ...q,
      choices: resolved.choices,
      correctIndex: resolved.correctIndex,
    };
  });
}

/**
 * สร้างชุดคำถามแบบสุ่มจากคลังโจทย์ชุดเดียวร่วมกันทุกความยาก
 * - ทุกระดับความยากสุ่มเจอตัวละครและโจทย์ได้ครบทุกตัวเหมือนกัน (ไม่ล็อก tier)
 * - รองรับกรองเกม (allowedGameIds)
 * - สุ่มตำแหน่งคำตอบและจำนวนช้อยส์ตามระดับความยาก (ง่าย 3 / กลาง 4 / ยาก 5)
 */
export function buildRandomizedQuizDeck(
  pool: readonly QuizQuestion[],
  difficulty: QuizDifficulty,
  maxCount = 8,
  rng: () => number = Math.random,
  answerPool: readonly string[] = [],
  options?: RoundDeckOptions
): QuizQuestion[] {
  return buildRoundQuizDeck(pool, difficulty, maxCount, rng, answerPool, {
    ...options,
    allowRepeat: options?.allowRepeat ?? false,
  });
}

/** สร้าง PRNG แบบคงที่จากสตริง (สำหรับ Daily Quiz ให้ทุกคนเจอชุดโจทย์เหมือนกันทั้งเว็บ) */
export function createSeededRng(seedStr: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** คืนวันที่ปัจจุบันตามเขตเวลาไทย (YYYY-MM-DD) สำหรับ Daily Quiz */
export function getBangkokDateKey(nowMs = Date.now()): string {
  return getBangkokDateStr(0, nowMs);
}

/** สร้างชุดโจทย์ Daily Quiz ประจำวัน (3-5 ข้อ เหมือนกันทั้งเว็บในวันนั้น) */
export function buildDailyQuizDeck(
  allQuestions: readonly QuizQuestion[],
  dateKey: string,
  count = DAILY_QUIZ_COUNT,
  answerPool: readonly string[] = [],
  gamePool: readonly QuizGameItem[] = DEFAULT_GAME_POOL,
  characterPool: readonly QuizCharacterItem[] = DEFAULT_CHARACTER_POOL
): QuizQuestion[] {
  if (allQuestions.length === 0) return [];
  const safeCount = Math.min(allQuestions.length, Math.max(1, Math.min(5, Math.floor(count))));
  const seededRng = createSeededRng(`bgt_daily_quiz_${dateKey}`);
  const sortedStable = [...allQuestions].sort((a, b) => a.id.localeCompare(b.id));
  return buildRandomizedQuizDeck(sortedStable, 'medium', safeCount, seededRng, answerPool, {
    gamePool,
    characterPool,
  });
}

/** สร้างแถวอีโมจิสรุปผลรอบเล่นสำหรับแชร์ (🟩 ถูก, 🟥 ผิด/หมดเวลา, ⏭️ ข้าม) */
export function buildQuizShareEmojiGrid(
  records: readonly { isCorrect: boolean; skipped?: boolean }[]
): string {
  return records
    .map((r) => (r.skipped ? '⏭️' : r.isCorrect ? '🟩' : '🟥'))
    .join('');
}

/** สร้างข้อความสรุปผลสำหรับปุ่ม Share Result Card */
export function buildQuizShareText(params: {
  records: readonly { isCorrect: boolean; skipped?: boolean }[];
  totalScore: number;
  difficulty: QuizDifficulty;
  challengeMode: QuizChallengeMode;
  maxStreak?: number;
  dateKey?: string;
}): string {
  const emojis = buildQuizShareEmojiGrid(params.records);
  const correct = params.records.filter((r) => r.isCorrect).length;
  const skipped = params.records.filter((r) => r.skipped).length;
  const modeLabel =
    params.challengeMode === 'daily'
      ? `Daily Quiz (${params.dateKey || getBangkokDateKey()})`
      : params.challengeMode === 'all_mix'
        ? 'All-Mix Challenge (×1.3)'
        : 'โหมดเลือกเฉพาะเกม';
  const diffLabel = QUIZ_DIFFICULTY_META[params.difficulty].label;
  const streakPart =
    params.challengeMode === 'all_mix' && (params.maxStreak || 0) >= STREAK_START_COUNT
      ? `\n🔥 Streak สูงสุด: ${params.maxStreak} ข้อติด`
      : '';
  const skipPart = skipped > 0 ? ` (ข้าม ${skipped})` : '';
  return [
    `🎮 BGT Quiz — ${modeLabel}`,
    `ระดับ: ${diffLabel} | ถูก ${correct}/${params.records.length}${skipPart}`,
    `คะแนนรวม: ${params.totalScore.toLocaleString()} แต้ม${streakPart}`,
    emojis,
    `มาลองเล่นกันได้ที่ ${SITE_HOST}/#/quiz`,
  ].join('\n');
}

/** ทำความสะอาดข้อมูลการแจ้งปัญหาโจทย์ (Report) */
export function sanitizeQuizReport(raw: Partial<QuizReportItem> & { id?: string }): QuizReportItem | null {
  const validReasons: QuizReportReason[] = ['broken_image', 'silent_audio', 'wrong_answer', 'other'];
  const questionId = String(raw.questionId || '').trim().slice(0, 80);
  const prompt = String(raw.prompt || '').trim().slice(0, 220);
  if (!questionId || !prompt) return null;
  const reason: QuizReportReason = validReasons.includes(raw.reason as QuizReportReason)
    ? (raw.reason as QuizReportReason)
    : 'other';
  const reporterUid = raw.reporterUid ? String(raw.reporterUid).slice(0, 80) : '';
  return {
    id: String(raw.id || `rep_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`).slice(0, 80),
    questionId,
    prompt,
    reason,
    detail: String(raw.detail || '').trim().slice(0, 300),
    reporterName: String(raw.reporterName || 'ผู้เล่น').trim().slice(0, 60) || 'ผู้เล่น',
    ...(reporterUid ? { reporterUid } : {}),
    ts: Number(raw.ts) || Date.now(),
  };
}

/** โคลน/คัดลอกคำถามเดิมเพื่อแก้ไขสร้างข้อใหม่ได้อย่างรวดเร็ว */
export function cloneQuizQuestion(question: QuizQuestion): QuizQuestion {
  const basePrompt = question.prompt.replace(/\s*\(สำเนา\)\s*$/, '').trim();
  const nextPrompt = `${basePrompt} (สำเนา)`.slice(0, 220);
  return stripUndefinedDeep({
    ...question,
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    prompt: nextPrompt,
    choices: [...question.choices],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  });
}

/** คำนวณค่าความเบลอของโหมด Event CG ตามระดับความยากและคำใบ้ที่ใช้ */
export function getCgBlurPx(difficulty: QuizDifficulty, hintsUsed: number, maxHints: number, revealed: boolean): number {
  if (revealed) return 0;
  const initialBlur = difficulty === 'hard' ? 28 : difficulty === 'medium' ? 18 : 11;
  const ratio = Math.min(1, Math.max(0, hintsUsed / Math.max(1, maxHints)));
  return Math.max(2, Math.round(initialBlur * (1 - ratio * 0.72)));
}

/** คำนวณความสว่าง/คอนทราสต์ของโหมดเงาดำตัวละคร (Silhouette) */
export function getCharacterRevealProgress(hintsUsed: number, maxHints: number, revealed: boolean): number {
  if (revealed) return 1;
  if (hintsUsed <= 0) return 0;
  const safeMax = Math.max(1, maxHints);
  return Math.min(0.85, Math.max(0, hintsUsed / safeMax));
}

/**
 * สร้าง clip-path สำหรับเปิดเผยรายละเอียดเฉพาะส่วนบนเงาดำสนิท (Silhouette #000000)
 * - ตอนยังไม่ใช้คำใบ้ (hintsUsed === 0) จะปิดสนิท 0% เพื่อไม่ให้เห็นรายละเอียดลางๆ
 * - เมื่อกดเปิดคำใบ้ จะค่อยๆ เปิดช่องวงกลมให้เห็นบางส่วน โดยส่วนที่เหลือยังดำสนิท 100%
 */
export function getCharacterRevealClipPath(
  hintsUsed: number,
  maxHints: number,
  revealed: boolean
): string {
  if (revealed) return 'none';
  if (hintsUsed <= 0) return 'circle(0px at 50% 40%)';
  const safeMax = Math.max(1, maxHints);
  const ratio = Math.min(1, hintsUsed / safeMax);
  // Fixed px radius prevents wide 16:9 containers from scaling % radius past the whole sprite
  const radiusPx = Math.round(14 + ratio * 52);
  const cyPct = hintsUsed === 1 ? 52 : hintsUsed === 2 ? 44 : 40;
  return `circle(${radiusPx}px at 50% ${cyPct}%)`;
}

export function sanitizeSafeAudioSrc(raw: string | undefined | null): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^data:audio\/(mpeg|mp3|wav|ogg|webm|mp4|x-m4a|aac);base64,[a-zA-Z0-9+/=]+$/i.test(s)) {
    return s;
  }
  if (/^images\/[a-zA-Z0-9_.\-/]+$/i.test(s) && !s.includes('..')) {
    return s;
  }
  try {
    const parsed = new URL(s);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return '';
    if (parsed.username || parsed.password) return '';
    return parsed.toString();
  } catch {
    return '';
  }
}

export function validateAudioUploadFile(file: File | null | undefined): { ok: boolean; reason?: string } {
  if (!file) return { ok: false, reason: 'ไม่พบไฟล์เสียง' };
  const allowed = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/mp4', 'audio/x-m4a', 'audio/aac'];
  const extOk = /\.(mp3|wav|ogg|m4a|aac|webm)$/i.test(file.name);
  if (!allowed.includes(file.type) && !extOk) {
    return { ok: false, reason: 'รองรับเฉพาะไฟล์ .mp3, .wav, .ogg, .m4a หรือ .webm เท่านั้น' };
  }
  if (file.size > 4 * 1024 * 1024) {
    return { ok: false, reason: 'ไฟล์เสียงต้องมีขนาดไม่เกิน 4 MB' };
  }
  return { ok: true };
}

export interface QuizDiagnoseResult {
  question: QuizQuestion | null;
  reason?: string;
}

/**
 * ตรวจสอบและแปลงข้อมูลโจทย์จาก Firebase / localStorage / JSON โดยไม่ลบข้อมูลต้นทาง
 * - รองรับกรณี Firebase แปลง choices / hints เป็น object-map ({ "0": "...", "1": "..." })
 * - รองรับฟิลด์คำถามเก่า (question, title, text) และโหมดเก่า (cg, scene)
 */
export function diagnoseQuizQuestion(
  rawInput: (Partial<QuizQuestion> & { id?: string }) | null | undefined
): QuizDiagnoseResult {
  if (!rawInput || typeof rawInput !== 'object') {
    return { question: null, reason: 'ข้อมูลโจทย์ว่างหรือไม่ใช่อ็อบเจ็กต์' };
  }
  const raw = rawInput as Partial<QuizQuestion> & Record<string, unknown>;
  const diffs: QuizDifficulty[] = ['easy', 'medium', 'hard'];
  // Automatically map legacy 'cg' / 'scene' questions into unified 'background' mode
  const mode: ActiveQuizMode = normalizeQuizMode(raw.mode as string | undefined);
  const difficulty: QuizDifficulty = diffs.includes(raw.difficulty as QuizDifficulty)
    ? (raw.difficulty as QuizDifficulty)
    : 'medium';
  const diffMeta = QUIZ_DIFFICULTY_META[difficulty];

  const promptCandidate = raw.prompt ?? raw.question ?? raw.title ?? raw.text ?? '';
  const prompt = String(promptCandidate).trim().slice(0, 220);
  if (!prompt) {
    return { question: null, reason: 'ไม่มีข้อความคำถาม (prompt)' };
  }

  const choiceCount = Math.min(5, Math.max(2, Math.floor(Number(raw.choiceCount) || 4)));
  const choicesRaw = toStringArray(raw.choices)
    .map((c) => c.trim().slice(0, 120))
    .filter(Boolean)
    .slice(0, 5);

  const rawIdxForFallback = Math.max(0, Math.floor(Number(raw.correctIndex) || 0));
  const correctAnswer = String(
    raw.correctAnswer ?? raw.answer ?? choicesRaw[rawIdxForFallback] ?? ''
  )
    .trim()
    .slice(0, 120);

  // Treat legacy pool-style items with 1 valid answer (and explicit useAnswerPool !== false) safely
  const useAnswerPool =
    raw.useAnswerPool === true ||
    (raw.useAnswerPool !== false && choicesRaw.length < 2 && Boolean(correctAnswer));

  let choices = choicesRaw;
  let correctIndex = 0;

  if (useAnswerPool) {
    if (!correctAnswer) {
      return { question: null, reason: 'โหมดสุ่มคำตอบไม่มีค่า correctAnswer' };
    }
    if (choices.length === 0) choices = [correctAnswer];
    if (!choices.some((c) => c.toLowerCase() === correctAnswer.toLowerCase())) {
      choices = [correctAnswer, ...choices].slice(0, 5);
    }
    const foundIdx = choices.findIndex((c) => c.toLowerCase() === correctAnswer.toLowerCase());
    correctIndex = foundIdx >= 0 ? foundIdx : 0;
  } else {
    if (choices.length < 2) {
      return { question: null, reason: `ตัวเลือกน้อยกว่า 2 ข้อ (พบ ${choices.length} ข้อ)` };
    }
    const rawIdx = Math.floor(Number(raw.correctIndex));
    correctIndex = Number.isFinite(rawIdx) && rawIdx >= 0 && rawIdx < choices.length ? rawIdx : 0;
  }

  const mediaUrl = mode === 'audio' ? sanitizeSafeAudioSrc(raw.mediaUrl) : sanitizeSafeImageSrc(raw.mediaUrl);
  const revealStyle: CgRevealStyle = raw.revealStyle === 'blur' ? 'blur' : 'grid';
  const timeLimitSec = Math.min(180, Math.max(3, Math.round(Number(raw.timeLimitSec) || diffMeta.defaultTimeSec)));
  const baseScore = Math.min(10000, Math.max(10, Math.round(Number(raw.baseScore) || diffMeta.defaultBaseScore)));
  const audioStartSec = Math.max(0, Math.min(300, Number(raw.audioStartSec) || 0));

  const hintsList = getQuestionHintsList({ hints: raw.hints, hintText: raw.hintText });
  const validAnswerTypes: QuizAnswerType[] = ['game', 'character'];
  const validTiers: QuizCharacterTier[] = ['main', 'supporting', 'minor'];
  const gameId = raw.gameId ? String(raw.gameId).trim().slice(0, 60) : undefined;
  const answerType: QuizAnswerType | undefined = validAnswerTypes.includes(raw.answerType as QuizAnswerType)
    ? (raw.answerType as QuizAnswerType)
    : undefined;
  const characterTier: QuizCharacterTier | undefined = validTiers.includes(raw.characterTier as QuizCharacterTier)
    ? (raw.characterTier as QuizCharacterTier)
    : undefined;
  const modDownloadUrl = sanitizeSafeHref(raw.modDownloadUrl) || undefined;

  return {
    question: {
      id: String(raw.id || `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
      mode,
      ...(gameId ? { gameId } : {}),
      ...(answerType ? { answerType } : {}),
      ...(characterTier ? { characterTier } : {}),
      ...(modDownloadUrl ? { modDownloadUrl } : {}),
      difficulty,
      prompt,
      mediaUrl,
      ...(mode === 'background' ? { revealStyle } : {}),
      hints: hintsList,
      hintText: hintsList[0] || '',
      answerNote: String(raw.answerNote || '').trim().slice(0, 220),
      timeLimitSec,
      baseScore,
      ...(mode === 'audio' ? { audioStartSec } : {}),
      useAnswerPool,
      correctAnswer: correctAnswer || choices[correctIndex],
      choiceCount,
      choices,
      correctIndex,
      createdAt: Number(raw.createdAt) || Date.now(),
      updatedAt: Number(raw.updatedAt) || Date.now(),
    },
  };
}

export function sanitizeQuizQuestion(raw: Partial<QuizQuestion> & { id?: string }): QuizQuestion | null {
  return diagnoseQuizQuestion(raw).question;
}

export interface QuizBackupPayload {
  version: number;
  exportedAt: string;
  count: number;
  questions: QuizQuestion[];
}

export function serializeQuizBackup(
  questions: readonly QuizQuestion[],
  nowMs = Date.now()
): string {
  const payload: QuizBackupPayload = {
    version: 1,
    exportedAt: new Date(nowMs).toISOString(),
    count: questions.length,
    questions: [...questions],
  };
  return JSON.stringify(payload, null, 2);
}

export function parseQuizBackupJson(rawText: string): {
  valid: QuizQuestion[];
  skippedCount: number;
  error?: string;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { valid: [], skippedCount: 0, error: 'ไฟล์ JSON ไม่ถูกต้อง (อ่านโครงสร้างไม่สำเร็จ)' };
  }

  let rawList: (Partial<QuizQuestion> & { id?: string })[] = [];
  if (Array.isArray(parsed)) {
    rawList = parsed as (Partial<QuizQuestion> & { id?: string })[];
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.questions)) {
      rawList = obj.questions as (Partial<QuizQuestion> & { id?: string })[];
    } else if (obj.quizQuestions && typeof obj.quizQuestions === 'object') {
      const inner = obj.quizQuestions;
      rawList = Array.isArray(inner)
        ? (inner as (Partial<QuizQuestion> & { id?: string })[])
        : Object.entries(inner as Record<string, Record<string, unknown>>).map(([id, v]) => ({
            ...(v && typeof v === 'object' ? v : {}),
            id: String((v && typeof v === 'object' && v.id) || id),
          }));
    } else {
      // Allow importing a direct Firebase node map { [id]: { ... } }
      const entries = Object.entries(obj);
      if (entries.length > 0 && entries.every(([, v]) => v && typeof v === 'object')) {
        rawList = entries.map(([id, v]) => ({
          ...(v as Record<string, unknown>),
          id: String((v as Record<string, unknown>).id || id),
        }));
      } else {
        return {
          valid: [],
          skippedCount: 0,
          error: 'ไม่พบรายการโจทย์ในไฟล์ JSON (ต้องเป็น Array หรือ { questions: [...] })',
        };
      }
    }
  } else {
    return { valid: [], skippedCount: 0, error: 'รูปแบบไฟล์ JSON ไม่รองรับ' };
  }

  const valid: QuizQuestion[] = [];
  let skippedCount = 0;
  for (const item of rawList) {
    const clean = sanitizeQuizQuestion(item);
    if (clean) valid.push(clean);
    else skippedCount += 1;
  }

  return { valid, skippedCount };
}

export type QuizLeaderboardFilter = 'all' | 'endless' | QuizDifficulty;

export function getQuizFanDecorationId(rank: 1 | 2 | 3 | null | undefined): string | null {
  if (rank === 1) return 'quiz_fan_1';
  if (rank === 2) return 'quiz_fan_2';
  if (rank === 3) return 'quiz_fan_3';
  return null;
}

export function getQuizFanTitle(rank: 1 | 2 | 3 | null | undefined): string | null {
  if (rank === 1) return '🏆 แฟนตัวยงอันดับ 1 BGT';
  if (rank === 2) return '🥈 แฟนตัวยงอันดับ 2 BGT';
  if (rank === 3) return '🥉 แฟนตัวยงอันดับ 3 BGT';
  return null;
}

export function sortQuizLeaderboard(
  entries: readonly QuizLeaderboardEntry[],
  filter: QuizLeaderboardFilter = 'all'
): QuizLeaderboardEntry[] {
  const filtered = entries.filter((e) => {
    if (!e || (Number(e.totalScore) || 0) <= 0) return false;
    if (filter === 'all') return true;
    if (filter === 'endless') return e.challengeMode === 'all_mix';
    return e.difficulty === filter;
  });
  return [...filtered].sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (a.totalTimeSec !== b.totalTimeSec) return a.totalTimeSec - b.totalTimeSec;
    return (a.ts || 0) - (b.ts || 0);
  });
}

/** คัดเหลือสถิติที่ดีที่สุด 1 รายการต่อ 1 ผู้เล่น (uid) ป้องกันการปั้มยึด Top 3 คนเดียว */
export function dedupeQuizLeaderboardBestPerUser(
  entries: readonly QuizLeaderboardEntry[],
  filter: QuizLeaderboardFilter = 'all'
): QuizLeaderboardEntry[] {
  const sorted = sortQuizLeaderboard(entries, filter);
  const seen = new Set<string>();
  const out: QuizLeaderboardEntry[] = [];
  for (const entry of sorted) {
    const uid = String(entry.uid || '').trim();
    const key =
      uid && uid !== 'guest' && uid !== 'anonymous'
        ? `uid:${uid}`
        : `entry:${entry.id || `${entry.name}_${entry.ts}`}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(entry);
  }
  return out;
}

/** คืนแผนที่ Top 3 แฟนตัวยงจากคะแนนสูงสุดรวม (เฉพาะสมาชิกที่มี uid จริงและคะแนน > 0) */
export function getQuizTop3RankMap(
  entries: readonly QuizLeaderboardEntry[]
): Record<string, 1 | 2 | 3> {
  const bestUnique = dedupeQuizLeaderboardBestPerUser(entries, 'all').filter((e) => {
    const uid = String(e.uid || '').trim();
    return Boolean(uid && uid !== 'guest' && uid !== 'anonymous' && e.totalScore > 0);
  });
  const map: Record<string, 1 | 2 | 3> = {};
  bestUnique.slice(0, 3).forEach((entry, idx) => {
    map[entry.uid] = (idx + 1) as 1 | 2 | 3;
  });
  return map;
}

export interface QuizCrystalRewardResult {
  rawEarned: number;
  previewEarned: number;
  finalEarned: number;
  correctBonus: number;
  completionBonus: number;
  perfectBonus: number;
  dailyBonus: number;
  endlessBonus: number;
  roundCap: number;
  dailyCap: number;
  rate: number;
  rateLabel: string;
  cappedOut: boolean;
  dailyBefore: number;
  dailyAfter: number;
  remainingToday: number;
}

/**
 * คำนวณรางวัลผลึก BGT จากการเล่น Quiz แบบป้องกันการปั้ม:
 * - ต้องตอบถูกอย่างน้อย 1 ข้อ และไม่ใช่โหมดทดสอบแอดมิน
 * - อัตราลดหลั่นรายวัน (เวลาไทย): <150 = 100%, 150-249 = 50%, 250-299 = 25%, >=300 = 0%
 * - จำกัดต่อรอบ: ปกติ/Daily 150 💠, Endless 200 💠 | จำกัดต่อวัน: 300 💠
 */
export function calculateQuizCrystalReward(params: {
  difficulty: QuizDifficulty;
  challengeMode?: QuizChallengeMode;
  correctCount: number;
  totalQuestions: number;
  finishedAllOrOutOfLives: boolean;
  farmedToday: number;
  isDailyFirstClear?: boolean;
  isGuest?: boolean;
  isTestMode?: boolean;
}): QuizCrystalRewardResult {
  const safeCorrect = Math.max(0, Math.floor(Number(params.correctCount) || 0));
  const safeTotal = Math.max(safeCorrect, Math.floor(Number(params.totalQuestions) || 0));
  const dailyBefore = Math.max(0, Math.floor(Number(params.farmedToday) || 0));
  const challengeMode = params.challengeMode || 'selected_games';
  const roundCap =
    challengeMode === 'all_mix' ? QUIZ_ENDLESS_CRYSTAL_CAP : QUIZ_ROUND_CRYSTAL_CAP;

  let rate = 1;
  let rateLabel = '100%';
  if (dailyBefore >= QUIZ_DAILY_CRYSTAL_CAP) {
    rate = 0;
    rateLabel = '0%';
  } else if (dailyBefore >= 250) {
    rate = 0.25;
    rateLabel = '25%';
  } else if (dailyBefore >= 150) {
    rate = 0.5;
    rateLabel = '50%';
  }

  const remainingToday = Math.max(0, QUIZ_DAILY_CRYSTAL_CAP - dailyBefore);
  if (params.isTestMode || safeCorrect < 1) {
    return {
      rawEarned: 0,
      previewEarned: 0,
      finalEarned: 0,
      correctBonus: 0,
      completionBonus: 0,
      perfectBonus: 0,
      dailyBonus: 0,
      endlessBonus: 0,
      roundCap,
      dailyCap: QUIZ_DAILY_CRYSTAL_CAP,
      rate,
      rateLabel,
      cappedOut: dailyBefore >= QUIZ_DAILY_CRYSTAL_CAP,
      dailyBefore,
      dailyAfter: dailyBefore,
      remainingToday,
    };
  }

  const perCorrect =
    params.difficulty === 'hard' ? 15 : params.difficulty === 'medium' ? 10 : 6;
  const correctBonus = safeCorrect * perCorrect;
  const endlessBonus =
    challengeMode === 'all_mix' && safeCorrect > 5 ? (safeCorrect - 5) * 2 : 0;

  const accuracy = safeTotal > 0 ? safeCorrect / safeTotal : 0;
  const completionBase =
    params.difficulty === 'hard' ? 35 : params.difficulty === 'medium' ? 20 : 10;
  const completionBonus =
    params.finishedAllOrOutOfLives && (safeCorrect >= 3 || accuracy >= 0.5)
      ? completionBase
      : 0;

  const perfectBonus =
    params.finishedAllOrOutOfLives && safeTotal >= 5 && safeCorrect === safeTotal
      ? QUIZ_PERFECT_ROUND_BONUS_CRYSTALS
      : 0;

  const dailyBonus =
    challengeMode === 'daily' && params.isDailyFirstClear && safeCorrect >= 1
      ? QUIZ_DAILY_BONUS_CRYSTALS
      : 0;

  const rawEarned = Math.min(
    roundCap,
    correctBonus + endlessBonus + completionBonus + perfectBonus + dailyBonus
  );
  const previewEarned = Math.min(roundCap, rawEarned);

  if (params.isGuest || rate === 0 || remainingToday <= 0) {
    return {
      rawEarned,
      previewEarned,
      finalEarned: 0,
      correctBonus,
      completionBonus,
      perfectBonus,
      dailyBonus,
      endlessBonus,
      roundCap,
      dailyCap: QUIZ_DAILY_CRYSTAL_CAP,
      rate,
      rateLabel,
      cappedOut: !params.isGuest && remainingToday <= 0,
      dailyBefore,
      dailyAfter: dailyBefore,
      remainingToday,
    };
  }

  const scaled = Math.max(1, Math.round(rawEarned * rate));
  const finalEarned = Math.min(remainingToday, scaled);
  const dailyAfter = Math.min(QUIZ_DAILY_CRYSTAL_CAP, dailyBefore + finalEarned);
  return {
    rawEarned,
    previewEarned,
    finalEarned,
    correctBonus,
    completionBonus,
    perfectBonus,
    dailyBonus,
    endlessBonus,
    roundCap,
    dailyCap: QUIZ_DAILY_CRYSTAL_CAP,
    rate,
    rateLabel,
    cappedOut: false,
    dailyBefore,
    dailyAfter,
    remainingToday: Math.max(0, QUIZ_DAILY_CRYSTAL_CAP - dailyAfter),
  };
}

/** ชุดโจทย์เริ่มต้นจากไฟล์จริงที่อยู่ในโฟลเดอร์ images/ ของโปรเจกต์ (แอดมินเพิ่ม/แก้ไข/ลบเองได้ทั้งหมด) */
export const DEFAULT_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'starter_char_1',
    mode: 'character',
    answerType: 'character',
    characterTier: 'main',
    difficulty: 'easy',
    prompt: 'เงาดำนี้คือตัวละครประจำเว็บ BGT ตัวใด?',
    mediaUrl: 'images/mascot.png',
    hintText: 'เป็นมาสคอตจิ้งจอกส้มหน้าล็อกอิน',
    answerNote: 'มาสคอตจิ้งจอก BGT (Mascot)',
    timeLimitSec: 20,
    baseScore: 100,
    choices: ['จิ้งจอกมาสคอต BGT', 'หุ่นยนต์ PROTO-AI', 'ราชาคำสาป .EXE', 'เอลฟ์โรงงานของขวัญ'],
    correctIndex: 0,
    createdAt: 1735000000001,
  },
  {
    id: 'starter_char_2',
    mode: 'character',
    answerType: 'character',
    characterTier: 'supporting',
    difficulty: 'medium',
    prompt: 'ตัวละครผู้ช่วยหุ่นยนต์ตัวนี้มีชื่อว่าอะไร?',
    mediaUrl: 'images/proto_idle.png',
    hintText: 'คอยแนะนำหน้าเว็บอยู่มุมขวาล่าง',
    answerNote: 'PROTO-AI ผู้ช่วยประจำชุมชน BGT',
    timeLimitSec: 15,
    baseScore: 100,
    choices: ['BGT-BOT', 'PROTO-AI', 'FOX-CORE', 'CYBER-BEN'],
    correctIndex: 1,
    createdAt: 1735000000002,
  },
  {
    id: 'starter_audio_1',
    mode: 'audio',
    answerType: 'game',
    difficulty: 'easy',
    prompt: 'ฟังเพลงประกอบนี้แล้วทายว่าเป็นเพลงประจำเทศกาลใด?',
    mediaUrl: 'images/bgm1.mp3',
    hintText: 'เปิดช่วงเดือนธันวาคมพร้อมหิมะตก',
    answerNote: 'เพลงคริสต์มาส BGT (images/bgm1.mp3)',
    timeLimitSec: 20,
    baseScore: 100,
    choices: ['เพลงเทศกาลคริสต์มาส', 'เพลงเทศกาลลอยกระทง', 'เพลงโหมดคำสาป .EXE', 'เพลงเทศกาลสงกรานต์'],
    correctIndex: 0,
    createdAt: 1735000000003,
  },
  {
    id: 'starter_audio_2',
    mode: 'audio',
    answerType: 'game',
    difficulty: 'medium',
    prompt: 'เสียงเพลงประกอบนี้มาจากไฟล์ธีมใดของเว็บ BGT?',
    mediaUrl: 'images/loykrathong.mp3',
    hintText: 'ธีมเทศกาลย้อนหลังริมน้ำ',
    answerNote: 'เพลงเทศกาลลอยกระทง (images/loykrathong.mp3)',
    timeLimitSec: 15,
    baseScore: 100,
    choices: ['เพลงหลักหน้า Home', 'เพลงเทศกาลลอยกระทง', 'เสียงจั้มสแกร์ .EXE', 'เพลงโรงงานของขวัญ'],
    correctIndex: 1,
    createdAt: 1735000000004,
  },
  {
    id: 'starter_bg_1',
    mode: 'background',
    gameId: 'tavern_of_spear',
    answerType: 'game',
    modDownloadUrl: 'https://ben-the-game-translator.itch.io/',
    difficulty: 'easy',
    prompt: 'เปิดแผ่นป้ายดูภาพนี้แล้วทายว่ามาจากเกม Visual Novel เรื่องใด?',
    mediaUrl: 'images/tavern.jpg',
    hintText: 'แนวแฟนตาซี RPG / VN ที่แปลไทยบนเว็บ BGT',
    answerNote: 'Tavern of Spear (Thai Ver.)',
    timeLimitSec: 20,
    baseScore: 100,
    choices: ['Tavern of Spear', 'Echo', 'Promises to Keep', '2 Hours'],
    correctIndex: 0,
    createdAt: 1735000000005,
  },
  {
    id: 'starter_bg_2',
    mode: 'background',
    gameId: 'the_smoke_room',
    answerType: 'game',
    modDownloadUrl: 'https://ben-the-game-translator.itch.io/',
    difficulty: 'hard',
    prompt: 'ทายชื่อเกมจากภาพพื้นหลังที่มีตาราง 6×6 ปิดบัง!',
    mediaUrl: 'images/smoke.jpg',
    hintText: 'เรื่องราวลึกลับในเมืองเหมืองเก่า',
    answerNote: 'The Smoke Room (Thai Ver.)',
    timeLimitSec: 10,
    baseScore: 100,
    choices: ['After Class', 'The Smoke Room', 'Repeat', 'Arches'],
    correctIndex: 1,
    createdAt: 1735000000006,
  },
  {
    id: 'starter_cg_1',
    mode: 'background',
    gameId: 'echo',
    answerType: 'game',
    modDownloadUrl: 'https://ben-the-game-translator.itch.io/',
    difficulty: 'medium',
    prompt: 'ฉากภาพสำคัญ (Event CG) แบบเบลอนี้มาจากเกมใด?',
    mediaUrl: 'images/echo.jpg',
    revealStyle: 'blur',
    hintText: 'ชื่อเกมมีความหมายว่าเสียงสะท้อน',
    answerNote: 'Echo (Thai Ver.)',
    timeLimitSec: 15,
    baseScore: 100,
    choices: ['Echo', 'Flaming Flagon', 'Repeat', 'Do Not Kill Me Jacob!! Extra'],
    correctIndex: 0,
    createdAt: 1735000000007,
  },
  {
    id: 'starter_cg_2',
    mode: 'background',
    gameId: 'arches',
    answerType: 'game',
    modDownloadUrl: 'https://ben-the-game-translator.itch.io/',
    difficulty: 'hard',
    prompt: 'ทายฉากภาพ Event CG ที่เปิดเผยแบบตารางนี้ว่าเป็นเกมอะไร?',
    mediaUrl: 'images/arches.jpg',
    revealStyle: 'grid',
    hintText: 'ภาคต่อเรื่องราวในทะเลทรายจากจักรวาลเดียวกัน',
    answerNote: 'Arches (Thai Ver.)',
    timeLimitSec: 10,
    baseScore: 100,
    choices: ['2 Hours', 'Promises to Keep', 'Arches', "Temptation's Ballad"],
    correctIndex: 2,
    createdAt: 1735000000008,
  },
];
