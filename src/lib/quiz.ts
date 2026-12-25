import { sanitizeSafeImageSrc } from './rules';

export type QuizMode = 'character' | 'audio' | 'background' | 'cg';
export type QuizDifficulty = 'easy' | 'medium' | 'hard';
export type CgRevealStyle = 'blur' | 'grid';

export const HINT_MAX_CHARS = 80;

export interface QuizQuestion {
  id: string;
  mode: QuizMode;
  difficulty: QuizDifficulty;
  prompt: string;
  mediaUrl: string;
  /** ใช้เฉพาะโหมด cg: เบลอภาพ (blur) หรือ ตารางเปิดภาพ (grid) */
  revealStyle?: CgRevealStyle;
  /** คำใบ้สั้นกระชับ (จำกัด 80 ตัวอักษร ถ้าเว้นว่างจะใบ้หมวดหมู่อัตโนมัติ) */
  hintText?: string;
  /** คำอธิบายเฉลยสั้นๆ หลังตอบ */
  answerNote?: string;
  /** ระยะเวลาในการตอบ (วินาที) */
  timeLimitSec: number;
  /** คะแนนฐานของข้อนั้น */
  baseScore: number;
  /** ตำแหน่งเริ่มตัดเล่นเสียงท่อนสั้น (วินาที) ใช้เฉพาะโหมดเสียง */
  audioStartSec?: number;
  /** เปิดใช้การสุ่มตัวเลือกหลอกจากคลังคำตอบรวม (Master Answer Pool) */
  useAnswerPool?: boolean;
  /** คำตอบที่ถูกต้อง 1 ข้อ (ใช้ร่วมกับ useAnswerPool) */
  correctAnswer?: string;
  /** จำนวนตัวเลือกทั้งหมดเมื่อสุ่มจากคลัง (2-4) */
  choiceCount?: number;
  /** ตัวเลือก 2-4 ข้อ */
  choices: string[];
  /** index ของคำตอบที่ถูกต้อง (0-based) */
  correctIndex: number;
  createdAt: number;
  updatedAt?: number;
}

export interface QuizLeaderboardEntry {
  id: string;
  uid: string;
  name: string;
  avatar?: string;
  difficulty: QuizDifficulty | 'mixed';
  totalScore: number;
  totalTimeSec: number;
  correctCount: number;
  totalQuestions: number;
  ts: number;
}

export interface QuizSettings {
  enabled: boolean;
  closedMessage: string;
  maintenanceMode: boolean;
  maintenanceMessage: string;
  hintPenaltyPoints: number;
  answerPool: string[];
  updatedAt: number;
}

export const DEFAULT_QUIZ_SETTINGS: QuizSettings = {
  enabled: false,
  closedMessage: 'ยังไม่มีมินิเกมเปิดให้เล่นในขณะนี้ กรุณารอแอดมินเปิดใช้งานครับ',
  maintenanceMode: false,
  maintenanceMessage: 'ระบบมินิเกมกำลังปิดปรับปรุงเพื่ออัปเดตโจทย์ใหม่ กรุณากลับมาเล่นภายหลังครับ',
  hintPenaltyPoints: 30,
  answerPool: [],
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
    return { ...DEFAULT_QUIZ_SETTINGS, answerPool: [] };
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
  return {
    enabled,
    closedMessage,
    maintenanceMode,
    maintenanceMessage,
    hintPenaltyPoints,
    answerPool,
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
  gridSize: number;
  tileCount: number;
  multiplier: number;
  defaultTimeSec: number;
  audioSnippetSec: number;
  maxRevealFraction: number;
  defaultBaseScore: number;
  maxHints: number;
  badgeCls: string;
}

export const QUIZ_MODE_META: Record<QuizMode, QuizModeMeta> = {
  character: {
    id: 'character',
    label: 'ทายภาพตัวละคร VN',
    shortLabel: 'ตัวละคร',
    desc: 'เงาดำสนิท (Silhouette) ค่อยๆ สุ่มเปิดช่องตารางจิ๊กซอว์ตามเวลาที่เหลือ',
    badgeCls: 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300 border-fuchsia-500/30',
  },
  audio: {
    id: 'audio',
    label: 'ทายเสียงเพลง / ซาวด์เอฟเฟกต์',
    shortLabel: 'เสียง/เพลง',
    desc: 'ตัดเล่นเฉพาะท่อนสั้นๆ (ง่าย 5 วิ / ปานกลาง 3 วิ / ยาก 1.8 วิ)',
    badgeCls: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
  },
  background: {
    id: 'background',
    label: 'ทายพื้นหลังเกม (Background)',
    shortLabel: 'พื้นหลัง',
    desc: 'แบ่งตารางปิดภาพพื้นหลังแล้วค่อยๆ เปิดทีละช่องสัมพันธ์กับเวลาที่เหลือ',
    badgeCls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  },
  cg: {
    id: 'cg',
    label: 'ทายฉากภาพ (Event CG)',
    shortLabel: 'Event CG',
    desc: 'ทายฉากสำคัญแบบเปิดตารางจิ๊กซอว์ตามเวลาหรือเบลอภาพ',
    badgeCls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
  },
};

export const QUIZ_DIFFICULTY_META: Record<QuizDifficulty, QuizDifficultyMeta> = {
  easy: {
    id: 'easy',
    label: 'ง่าย (Easy)',
    gridSize: 2,
    tileCount: 4,
    multiplier: 1.0,
    defaultTimeSec: 20,
    audioSnippetSec: 5.0,
    maxRevealFraction: 0.78,
    defaultBaseScore: 100,
    maxHints: 2,
    badgeCls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  },
  medium: {
    id: 'medium',
    label: 'ปานกลาง (Medium)',
    gridSize: 4,
    tileCount: 16,
    multiplier: 1.5,
    defaultTimeSec: 10,
    audioSnippetSec: 3.0,
    maxRevealFraction: 0.52,
    defaultBaseScore: 200,
    maxHints: 2,
    badgeCls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
  },
  hard: {
    id: 'hard',
    label: 'ยาก (Hard)',
    gridSize: 6,
    tileCount: 36,
    multiplier: 2.0,
    defaultTimeSec: 5,
    audioSnippetSec: 1.8,
    maxRevealFraction: 0.28,
    defaultBaseScore: 300,
    maxHints: 1,
    badgeCls: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30',
  },
};

/** คำนวณคะแนนตามความเร็วและหักคะแนนตามจำนวนคำใบ้ที่ใช้ */
export function calculateQuizScore(params: {
  isCorrect: boolean;
  baseScore: number;
  difficulty: QuizDifficulty;
  timeLeftSec: number;
  timeLimitSec: number;
  hintsUsed: number;
  maxHints: number;
  hintPenaltyPoints?: number;
}): {
  total: number;
  basePart: number;
  speedBonus: number;
  multiplier: number;
  hintFactor: number;
  hintPenaltyApplied: number;
} {
  const diff = QUIZ_DIFFICULTY_META[params.difficulty];
  if (!params.isCorrect) {
    return {
      total: 0,
      basePart: 0,
      speedBonus: 0,
      multiplier: diff.multiplier,
      hintFactor: 1,
      hintPenaltyApplied: 0,
    };
  }
  const safeLimit = Math.max(1, Number(params.timeLimitSec) || diff.defaultTimeSec);
  const safeLeft = Math.min(safeLimit, Math.max(0, Number(params.timeLeftSec) || 0));
  const safeBase = Math.max(10, Math.round(Number(params.baseScore) || diff.defaultBaseScore));
  const safeMaxHints = Math.max(1, Number(params.maxHints) || diff.maxHints);
  const safeHints = Math.min(safeMaxHints, Math.max(0, Math.floor(Number(params.hintsUsed) || 0)));
  const flatPerHint = Math.max(0, Math.round(Number(params.hintPenaltyPoints) || 0));

  const speedRatio = safeLeft / safeLimit;
  const speedBonus = Math.round(safeBase * 0.8 * speedRatio);
  const hintFactor =
    flatPerHint > 0 ? 1 : +(1 - (safeHints / safeMaxHints) * 0.45).toFixed(2);
  const hintPenaltyApplied = flatPerHint > 0 ? safeHints * flatPerHint : 0;
  const rawTotal = Math.round((safeBase + speedBonus) * diff.multiplier * hintFactor) - hintPenaltyApplied;
  const total = Math.max(10, rawTotal);
  return { total, basePart: safeBase, speedBonus, multiplier: diff.multiplier, hintFactor, hintPenaltyApplied };
}

/** จังหวะเสียงนาฬิกานับถอยหลัง (Tick-Tock) ยิ่งใกล้หมดเวลายิ่งเร่งเร็วขึ้น */
export function getTickIntervalMs(timeLeftSec: number): number {
  if (timeLeftSec <= 3) return 250;
  if (timeLeftSec <= 5) return 500;
  return 1000;
}

/** คำนวณจำนวนช่องจิ๊กซอว์ที่เปิดตามเวลาที่ผ่านไป + ระดับความยาก + คำใบ้ */
export function getProgressiveRevealedTileCount(params: {
  totalTiles: number;
  difficulty: QuizDifficulty;
  elapsedSec: number;
  timeLimitSec: number;
  hintsUsed: number;
  maxHints: number;
  revealed: boolean;
  isCharacterMode?: boolean;
}): number {
  const safeTotal = Math.max(1, Math.floor(params.totalTiles));
  if (params.revealed) return safeTotal;
  const diff = QUIZ_DIFFICULTY_META[params.difficulty];
  const safeLimit = Math.max(1, params.timeLimitSec || diff.defaultTimeSec);
  const progress = Math.min(1, Math.max(0, params.elapsedSec / safeLimit));
  // Character silhouette starts strictly at 0 revealed tiles (100% solid pitch black #000000)
  if (params.isCharacterMode && progress < 0.08 && params.hintsUsed === 0) {
    return 0;
  }
  const maxAllowed = Math.max(1, safeTotal - 1);
  const maxByTime = Math.max(
    params.isCharacterMode ? 0 : 1,
    Math.floor(safeTotal * diff.maxRevealFraction)
  );
  const starter = params.isCharacterMode ? 0 : 1;
  const fromTime =
    params.isCharacterMode && progress < 0.08
      ? 0
      : Math.round(starter + (maxByTime - starter) * progress);
  const bonusPerHint = Math.max(1, Math.floor(safeTotal * 0.08));
  const fromHints = Math.max(0, params.hintsUsed) * bonusPerHint;
  return Math.min(maxAllowed, Math.max(0, fromTime + fromHints));
}

/** ดึงข้อความคำใบ้แบบกระชับ (ถ้าแอดมินไม่ได้กรอก จะใบ้หมวดหมู่ให้อัตโนมัติ) */
export function getEffectiveHintText(question: Pick<QuizQuestion, 'hintText' | 'mode'>): string {
  const raw = String(question.hintText || '').trim().slice(0, HINT_MAX_CHARS);
  if (raw) return raw;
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

/** ผสมคำตอบที่ถูกต้องกับตัวเลือกหลอกจากคลังคำตอบรวม (ไม่ซ้ำกัน) และสลับตำแหน่ง */
export function resolveQuestionChoices(
  question: QuizQuestion,
  answerPool: readonly string[] = [],
  rng: () => number = Math.random
): { choices: string[]; correctIndex: number } {
  const desiredCount = Math.min(4, Math.max(2, Math.floor(Number(question.choiceCount) || 4)));
  const canonicalCorrect = String(
    question.correctAnswer || question.choices[question.correctIndex] || ''
  ).trim();

  if (question.useAnswerPool && canonicalCorrect) {
    const distractors = shuffleArray(
      answerPool.filter((ans) => ans.trim().toLowerCase() !== canonicalCorrect.toLowerCase()),
      rng
    ).slice(0, desiredCount - 1);

    // Fallback to any extra manual choices if Master Answer Pool doesn't have enough unique items yet
    if (distractors.length < desiredCount - 1) {
      for (const fallback of shuffleArray(question.choices, rng)) {
        const clean = fallback.trim();
        if (!clean) continue;
        if (clean.toLowerCase() === canonicalCorrect.toLowerCase()) continue;
        if (distractors.some((d) => d.toLowerCase() === clean.toLowerCase())) continue;
        distractors.push(clean);
        if (distractors.length >= desiredCount - 1) break;
      }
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

/** สร้างชุดคำถามแบบสุ่มทั้งลำดับข้อ (เน้นข้อระดับที่เลือกก่อน) และสุ่มตำแหน่งคำตอบ/ดึงตัวเลือกหลอกจากคลังรวม */
export function buildRandomizedQuizDeck(
  pool: readonly QuizQuestion[],
  difficulty: QuizDifficulty,
  maxCount = 8,
  rng: () => number = Math.random,
  answerPool: readonly string[] = []
): QuizQuestion[] {
  const exactDiff = shuffleArray(
    pool.filter((q) => q.difficulty === difficulty),
    rng
  );
  const others = shuffleArray(
    pool.filter((q) => q.difficulty !== difficulty),
    rng
  );
  return [...exactDiff, ...others]
    .slice(0, Math.max(1, maxCount))
    .map((q) => {
      const resolved = resolveQuestionChoices(q, answerPool, rng);
      return {
        ...q,
        choices: resolved.choices,
        correctIndex: resolved.correctIndex,
      };
    });
}

/** โคลน/คัดลอกคำถามเดิมเพื่อแก้ไขสร้างข้อใหม่ได้อย่างรวดเร็ว */
export function cloneQuizQuestion(question: QuizQuestion): QuizQuestion {
  const basePrompt = question.prompt.replace(/\s*\(สำเนา\)\s*$/, '').trim();
  const nextPrompt = `${basePrompt} (สำเนา)`.slice(0, 220);
  return {
    ...question,
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    prompt: nextPrompt,
    choices: [...question.choices],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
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

export function sanitizeQuizQuestion(raw: Partial<QuizQuestion> & { id?: string }): QuizQuestion | null {
  const modes: QuizMode[] = ['character', 'audio', 'background', 'cg'];
  const diffs: QuizDifficulty[] = ['easy', 'medium', 'hard'];
  const mode: QuizMode = modes.includes(raw.mode as QuizMode) ? (raw.mode as QuizMode) : 'background';
  const difficulty: QuizDifficulty = diffs.includes(raw.difficulty as QuizDifficulty)
    ? (raw.difficulty as QuizDifficulty)
    : 'medium';
  const diffMeta = QUIZ_DIFFICULTY_META[difficulty];

  const prompt = String(raw.prompt || '').trim().slice(0, 220);
  if (!prompt) return null;

  const useAnswerPool = raw.useAnswerPool === true;
  const choiceCount = Math.min(4, Math.max(2, Math.floor(Number(raw.choiceCount) || 4)));
  const choicesRaw = Array.isArray(raw.choices)
    ? raw.choices.map((c) => String(c || '').trim().slice(0, 120)).filter(Boolean).slice(0, 4)
    : [];
  const correctAnswer = String(
    raw.correctAnswer || choicesRaw[Math.max(0, Math.floor(Number(raw.correctIndex) || 0))] || ''
  )
    .trim()
    .slice(0, 120);

  let choices = choicesRaw;
  let correctIndex = 0;

  if (useAnswerPool) {
    if (!correctAnswer) return null;
    if (choices.length === 0) choices = [correctAnswer];
    if (!choices.some((c) => c.toLowerCase() === correctAnswer.toLowerCase())) {
      choices = [correctAnswer, ...choices].slice(0, 4);
    }
    const foundIdx = choices.findIndex((c) => c.toLowerCase() === correctAnswer.toLowerCase());
    correctIndex = foundIdx >= 0 ? foundIdx : 0;
  } else {
    if (choices.length < 2) return null;
    const rawIdx = Math.floor(Number(raw.correctIndex));
    correctIndex = Number.isFinite(rawIdx) && rawIdx >= 0 && rawIdx < choices.length ? rawIdx : 0;
  }

  const mediaUrl = mode === 'audio' ? sanitizeSafeAudioSrc(raw.mediaUrl) : sanitizeSafeImageSrc(raw.mediaUrl);
  const revealStyle: CgRevealStyle = raw.revealStyle === 'blur' ? 'blur' : 'grid';
  const timeLimitSec = Math.min(180, Math.max(3, Math.round(Number(raw.timeLimitSec) || diffMeta.defaultTimeSec)));
  const baseScore = Math.min(10000, Math.max(10, Math.round(Number(raw.baseScore) || diffMeta.defaultBaseScore)));
  const audioStartSec = Math.max(0, Math.min(300, Number(raw.audioStartSec) || 0));

  return {
    id: String(raw.id || `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
    mode,
    difficulty,
    prompt,
    mediaUrl,
    revealStyle: mode === 'cg' ? revealStyle : undefined,
    hintText: String(raw.hintText || '').trim().slice(0, HINT_MAX_CHARS),
    answerNote: String(raw.answerNote || '').trim().slice(0, 220),
    timeLimitSec,
    baseScore,
    audioStartSec: mode === 'audio' ? audioStartSec : undefined,
    useAnswerPool,
    correctAnswer: correctAnswer || choices[correctIndex],
    choiceCount,
    choices,
    correctIndex,
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Date.now(),
  };
}

export function sortQuizLeaderboard(
  entries: QuizLeaderboardEntry[],
  filter: 'all' | QuizDifficulty = 'all'
): QuizLeaderboardEntry[] {
  const filtered =
    filter === 'all' ? entries : entries.filter((e) => e.difficulty === filter);
  return [...filtered].sort((a, b) => {
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    if (a.totalTimeSec !== b.totalTimeSec) return a.totalTimeSec - b.totalTimeSec;
    return (a.ts || 0) - (b.ts || 0);
  });
}

/** ชุดโจทย์เริ่มต้นจากไฟล์จริงที่อยู่ในโฟลเดอร์ images/ ของโปรเจกต์ (แอดมินเพิ่ม/แก้ไข/ลบเองได้ทั้งหมด) */
export const DEFAULT_QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: 'starter_char_1',
    mode: 'character',
    difficulty: 'easy',
    prompt: 'เงาดำนี้คือตัวละครประจำเว็บ BGT ตัวใด?',
    mediaUrl: 'images/mascot.png',
    hintText: 'เป็นมาสคอตจิ้งจอกส้มหน้าล็อกอิน',
    answerNote: 'มาสคอตจิ้งจอก BGT (Mascot)',
    timeLimitSec: 25,
    baseScore: 100,
    choices: ['จิ้งจอกมาสคอต BGT', 'หุ่นยนต์ PROTO-AI', 'ราชาคำสาป .EXE', 'เอลฟ์โรงงานของขวัญ'],
    correctIndex: 0,
    createdAt: 1735000000001,
  },
  {
    id: 'starter_char_2',
    mode: 'character',
    difficulty: 'medium',
    prompt: 'ตัวละครผู้ช่วยหุ่นยนต์ตัวนี้มีชื่อว่าอะไร?',
    mediaUrl: 'images/proto_idle.png',
    hintText: 'คอยแนะนำหน้าเว็บอยู่มุมขวาล่าง',
    answerNote: 'PROTO-AI ผู้ช่วยประจำชุมชน BGT',
    timeLimitSec: 30,
    baseScore: 200,
    choices: ['BGT-BOT', 'PROTO-AI', 'FOX-CORE', 'CYBER-BEN'],
    correctIndex: 1,
    createdAt: 1735000000002,
  },
  {
    id: 'starter_audio_1',
    mode: 'audio',
    difficulty: 'easy',
    prompt: 'ฟังเพลงประกอบนี้แล้วทายว่าเป็นเพลงประจำเทศกาลใด?',
    mediaUrl: 'images/bgm1.mp3',
    hintText: 'เปิดช่วงเดือนธันวาคมพร้อมหิมะตก',
    answerNote: 'เพลงคริสต์มาส BGT (images/bgm1.mp3)',
    timeLimitSec: 25,
    baseScore: 120,
    choices: ['เพลงเทศกาลคริสต์มาส', 'เพลงเทศกาลลอยกระทง', 'เพลงโหมดคำสาป .EXE', 'เพลงเทศกาลสงกรานต์'],
    correctIndex: 0,
    createdAt: 1735000000003,
  },
  {
    id: 'starter_audio_2',
    mode: 'audio',
    difficulty: 'medium',
    prompt: 'เสียงเพลงประกอบนี้มาจากไฟล์ธีมใดของเว็บ BGT?',
    mediaUrl: 'images/loykrathong.mp3',
    hintText: 'ธีมเทศกาลย้อนหลังริมน้ำ',
    answerNote: 'เพลงเทศกาลลอยกระทง (images/loykrathong.mp3)',
    timeLimitSec: 30,
    baseScore: 200,
    choices: ['เพลงหลักหน้า Home', 'เพลงเทศกาลลอยกระทง', 'เสียงจั้มสแกร์ .EXE', 'เพลงโรงงานของขวัญ'],
    correctIndex: 1,
    createdAt: 1735000000004,
  },
  {
    id: 'starter_bg_1',
    mode: 'background',
    difficulty: 'easy',
    prompt: 'เปิดแผ่นป้ายดูภาพนี้แล้วทายว่ามาจากเกม Visual Novel เรื่องใด?',
    mediaUrl: 'images/tavern.jpg',
    hintText: 'แนวแฟนตาซี RPG / VN ที่แปลไทยบนเว็บ BGT',
    answerNote: 'Tavern of Spear (Thai Ver.)',
    timeLimitSec: 25,
    baseScore: 120,
    choices: ['Tavern of Spear', 'Echo 1.01', 'Promises to Keep', '2 Hours'],
    correctIndex: 0,
    createdAt: 1735000000005,
  },
  {
    id: 'starter_bg_2',
    mode: 'background',
    difficulty: 'hard',
    prompt: 'ทายชื่อเกมจากภาพพื้นหลังที่มีตาราง 6×6 ปิดบัง!',
    mediaUrl: 'images/smoke.jpg',
    hintText: 'เรื่องราวลึกลับในเมืองเหมืองเก่า',
    answerNote: 'The Smoke Room (Thai Ver.)',
    timeLimitSec: 35,
    baseScore: 300,
    choices: ['After Class', 'The Smoke Room', 'Repeat', 'Arches'],
    correctIndex: 1,
    createdAt: 1735000000006,
  },
  {
    id: 'starter_cg_1',
    mode: 'cg',
    difficulty: 'medium',
    prompt: 'ฉากภาพสำคัญ (Event CG) แบบเบลอนี้มาจากเกมใด?',
    mediaUrl: 'images/echo.jpg',
    revealStyle: 'blur',
    hintText: 'ชื่อเกมมีความหมายว่าเสียงสะท้อน',
    answerNote: 'Echo 1.01 (Thai Ver.)',
    timeLimitSec: 30,
    baseScore: 220,
    choices: ['Echo', 'Flaming Flagon', 'GROVE', 'Do Not Kill Me Jacob'],
    correctIndex: 0,
    createdAt: 1735000000007,
  },
  {
    id: 'starter_cg_2',
    mode: 'cg',
    difficulty: 'hard',
    prompt: 'ทายฉากภาพ Event CG ที่เปิดเผยแบบตารางนี้ว่าเป็นเกมอะไร?',
    mediaUrl: 'images/arches.jpg',
    revealStyle: 'grid',
    hintText: 'ภาคต่อเรื่องราวในทะเลทรายจากจักรวาลเดียวกัน',
    answerNote: 'Arches (Thai Ver.)',
    timeLimitSec: 35,
    baseScore: 320,
    choices: ['2 Hours', 'Promises to Keep', 'Arches', "Temptation's Ballad"],
    correctIndex: 2,
    createdAt: 1735000000008,
  },
];
