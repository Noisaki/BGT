import { sanitizeSafeImageSrc } from './rules';

export type QuizMode = 'character' | 'audio' | 'background' | 'cg';
export type QuizDifficulty = 'easy' | 'medium' | 'hard';
export type CgRevealStyle = 'blur' | 'grid';

export interface QuizQuestion {
  id: string;
  mode: QuizMode;
  difficulty: QuizDifficulty;
  prompt: string;
  mediaUrl: string;
  /** ใช้เฉพาะโหมด cg: เบลอภาพ (blur) หรือ ตารางเปิดภาพ (grid) */
  revealStyle?: CgRevealStyle;
  /** คำใบ้เสริม (optional) */
  hintText?: string;
  /** คำอธิบายเฉลยสั้นๆ หลังตอบ */
  answerNote?: string;
  /** ระยะเวลาในการตอบ (วินาที) */
  timeLimitSec: number;
  /** คะแนนฐานของข้อนั้น */
  baseScore: number;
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
  updatedAt: number;
}

export const DEFAULT_QUIZ_SETTINGS: QuizSettings = {
  enabled: false,
  closedMessage: 'ยังไม่มีมินิเกมเปิดให้เล่นในขณะนี้ กรุณารอแอดมินเปิดใช้งานครับ',
  updatedAt: 0,
};

export function sanitizeQuizSettings(raw?: Partial<QuizSettings> | null): QuizSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_QUIZ_SETTINGS };
  }
  const enabled = raw.enabled === true;
  const closedMessage =
    String(raw.closedMessage || '')
      .trim()
      .slice(0, 200) || DEFAULT_QUIZ_SETTINGS.closedMessage;
  return {
    enabled,
    closedMessage,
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
  defaultBaseScore: number;
  maxHints: number;
  badgeCls: string;
}

export const QUIZ_MODE_META: Record<QuizMode, QuizModeMeta> = {
  character: {
    id: 'character',
    label: 'ทายภาพตัวละคร VN',
    shortLabel: 'ตัวละคร',
    desc: 'แสดงภาพเงาดำสนิท (Silhouette) แล้วค่อยๆ เปิดเผยรายละเอียดทีละส่วน',
    badgeCls: 'bg-fuchsia-500/15 text-fuchsia-600 dark:text-fuchsia-300 border-fuchsia-500/30',
  },
  audio: {
    id: 'audio',
    label: 'ทายเสียงเพลง / ซาวด์เอฟเฟกต์',
    shortLabel: 'เสียง/เพลง',
    desc: 'ฟังไฟล์เสียง BGM หรือ SFX ของเกมแล้วเลือกคำตอบที่ถูกต้อง',
    badgeCls: 'bg-sky-500/15 text-sky-600 dark:text-sky-300 border-sky-500/30',
  },
  background: {
    id: 'background',
    label: 'ทายพื้นหลังเกม (Background)',
    shortLabel: 'พื้นหลัง',
    desc: 'ปิดบังภาพพื้นหลังด้วยแผ่นป้ายตารางแล้วค่อยๆ เปิดทีละช่อง',
    badgeCls: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 border-emerald-500/30',
  },
  cg: {
    id: 'cg',
    label: 'ทายฉากภาพ (Event CG)',
    shortLabel: 'Event CG',
    desc: 'ทายฉากสำคัญในเกมแบบเบลอภาพหรือเปิดแผ่นป้ายตาราง',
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
    defaultTimeSec: 25,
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
    defaultTimeSec: 30,
    defaultBaseScore: 200,
    maxHints: 3,
    badgeCls: 'bg-amber-500/15 text-amber-600 dark:text-amber-300 border-amber-500/30',
  },
  hard: {
    id: 'hard',
    label: 'ยาก (Hard)',
    gridSize: 6,
    tileCount: 36,
    multiplier: 2.0,
    defaultTimeSec: 35,
    defaultBaseScore: 300,
    maxHints: 4,
    badgeCls: 'bg-rose-500/15 text-rose-600 dark:text-rose-300 border-rose-500/30',
  },
};

/** คำนวณคะแนนตามความเร็วและจำนวนคำใบ้ที่ใช้ (pure function สำหรับ unit test) */
export function calculateQuizScore(params: {
  isCorrect: boolean;
  baseScore: number;
  difficulty: QuizDifficulty;
  timeLeftSec: number;
  timeLimitSec: number;
  hintsUsed: number;
  maxHints: number;
}): { total: number; basePart: number; speedBonus: number; multiplier: number; hintFactor: number } {
  const diff = QUIZ_DIFFICULTY_META[params.difficulty];
  if (!params.isCorrect) {
    return { total: 0, basePart: 0, speedBonus: 0, multiplier: diff.multiplier, hintFactor: 1 };
  }
  const safeLimit = Math.max(1, Number(params.timeLimitSec) || diff.defaultTimeSec);
  const safeLeft = Math.min(safeLimit, Math.max(0, Number(params.timeLeftSec) || 0));
  const safeBase = Math.max(10, Math.round(Number(params.baseScore) || diff.defaultBaseScore));
  const safeMaxHints = Math.max(1, Number(params.maxHints) || diff.maxHints);
  const safeHints = Math.min(safeMaxHints, Math.max(0, Math.floor(Number(params.hintsUsed) || 0)));

  const speedRatio = safeLeft / safeLimit;
  const speedBonus = Math.round(safeBase * 0.8 * speedRatio);
  const hintFactor = +(1 - (safeHints / safeMaxHints) * 0.45).toFixed(2);
  const total = Math.max(10, Math.round((safeBase + speedBonus) * diff.multiplier * hintFactor));
  return { total, basePart: safeBase, speedBonus, multiplier: diff.multiplier, hintFactor };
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

/** สร้างชุดคำถามแบบสุ่มทั้งลำดับข้อ (เน้นข้อระดับที่เลือกก่อน) และสุ่มตำแหน่งคำตอบทุกข้อ */
export function buildRandomizedQuizDeck(
  pool: readonly QuizQuestion[],
  difficulty: QuizDifficulty,
  maxCount = 8,
  rng: () => number = Math.random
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
    .map((q) => shuffleQuestionChoices(q, rng));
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

  const choices = Array.isArray(raw.choices)
    ? raw.choices.map((c) => String(c || '').trim().slice(0, 120)).filter(Boolean).slice(0, 4)
    : [];
  if (choices.length < 2) return null;

  const rawIdx = Math.floor(Number(raw.correctIndex));
  const correctIndex = Number.isFinite(rawIdx) && rawIdx >= 0 && rawIdx < choices.length ? rawIdx : 0;

  const mediaUrl = mode === 'audio' ? sanitizeSafeAudioSrc(raw.mediaUrl) : sanitizeSafeImageSrc(raw.mediaUrl);
  const revealStyle: CgRevealStyle = raw.revealStyle === 'grid' ? 'grid' : 'blur';
  const timeLimitSec = Math.min(180, Math.max(5, Math.round(Number(raw.timeLimitSec) || diffMeta.defaultTimeSec)));
  const baseScore = Math.min(10000, Math.max(10, Math.round(Number(raw.baseScore) || diffMeta.defaultBaseScore)));

  return {
    id: String(raw.id || `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`),
    mode,
    difficulty,
    prompt,
    mediaUrl,
    revealStyle: mode === 'cg' ? revealStyle : undefined,
    hintText: String(raw.hintText || '').trim().slice(0, 160),
    answerNote: String(raw.answerNote || '').trim().slice(0, 220),
    timeLimitSec,
    baseScore,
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
