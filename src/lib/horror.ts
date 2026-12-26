export type ArchiveTriggerSource = 'search_666' | 'reload_burst' | 'logo_clicks' | 'admin';

export type ArchiveStage = 0 | 1 | 2 | 3 | 4;

export type ArchivePuzzleStep = 1 | 2 | 3 | 'sealing' | 'done';

export interface ArchiveScriptItem {
  id: string;
  label: string;
  desc: string;
  hijack: boolean;
}

export interface ArchivePersistedState {
  active: boolean;
  stage: ArchiveStage;
  triggeredBy: ArchiveTriggerSource;
  originUid: string | null;
  originName: string | null;
  lastSeenTs: number;
  tabSwitches: number;
  accountSwitched: boolean;
  accountSwitchNote: string | null;
  reopenedMidAnomaly: boolean;
  sealed: boolean;
  puzzleCode: string;
  reloadCount: number;
  updatedAt: number;
}

export const ARCHIVE_STORAGE_KEYS = {
  state: 'bgt_archive666_state_v1',
  reloads: 'bgt_archive666_reloads_v1',
} as const;

export const ARCHIVE_RELOAD_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
export const ARCHIVE_RELOAD_THRESHOLD = 5; // triggers on > 5 reloads (6th reload+)
export const ARCHIVE_REOPEN_GAP_MS = 4000;

export const ARCHIVE_CODE_POOL = ['0606', '0006', '6060', '0660'] as const;

/**
 * Optional custom audio filenames users can place in /images/ if desired.
 * By default, the engine uses gentle Web Audio API synthesis + existing
 * images/curse_bgm2.mp3 so there are zero missing-file 404 errors.
 */
export const ARCHIVE_OPTIONAL_AUDIO_FILES = {
  drone: 'images/horror_drone.mp3',
  static: 'images/horror_static.mp3',
  glitch: 'images/horror_glitch.mp3',
  whisper: 'images/horror_whisper.mp3',
  recover: 'images/horror_recover.mp3',
  existingAmbient: 'images/curse_bgm2.mp3',
  existingDeep: 'images/curse_bgm.mp3',
} as const;

export const ARCHIVE_SCRIPTS: ArchiveScriptItem[] = [
  {
    id: 'FONT_THAI',
    label: 'FONT_THAI.loader',
    desc: 'ตัวโหลดฟอนต์ภาษาไทยของหน้าเว็บปกติ',
    hijack: false,
  },
  {
    id: 'LOOP_ECHO',
    label: 'LOOP_ECHO.log',
    desc: 'วนซ้ำหน้าเดิมและเขียนทับข้อความระบบเมื่อมีการรีเฟรช',
    hijack: true,
  },
  {
    id: 'UI_THEME',
    label: 'UI_THEME.sync',
    desc: 'ซิงก์สีพื้นหลังโหมดมืดและสว่างของชุมชน BGT',
    hijack: false,
  },
  {
    id: 'HIDE_EXIT',
    label: 'HIDE_EXIT.mask',
    desc: 'ซ่อนปุ่มย้อนกลับและเปลี่ยนชื่อแท็บเบราว์เซอร์เมื่อคุณละสายตา',
    hijack: true,
  },
  {
    id: 'READ_VIEWER',
    label: 'READ_VIEWER.watch',
    desc: 'บันทึกการสลับแท็บ ปิด-เปิดใหม่ และการเปลี่ยนบัญชีบนเครื่องนี้',
    hijack: true,
  },
];

export const ARCHIVE_STAGE_META: Record<
  Exclude<ArchiveStage, 0>,
  {
    code: string;
    label: string;
    subtitle: string;
    tabTitles: string[];
  }
> = {
  1: {
    code: 'SIGNAL_DRIFT',
    label: 'สัญญาณเริ่มคลาดเคลื่อน',
    subtitle: 'มีบางบรรทัดในแคชเก่ากำลังถูกอ่านซ้ำโดยไม่มีใครเรียกใช้',
    tabTitles: ['Ben Translator — BGT', 'BGT // 000', 'Ben Tr█nslator'],
  },
  2: {
    code: 'LOG_BLEED',
    label: 'แฟ้ม #000 รั่วซึม',
    subtitle: 'ร่างแปลภาษาไทยฉบับแรกที่ถูกลบไป... ยังไม่เคยออกจากเซิร์ฟเวอร์นี้',
    tabTitles: ['ARCHIVE #000', 'อย่าปิดหน้านี้', 'USER_666 // ?'],
  },
  3: {
    code: 'SESSION_WATCH',
    label: 'ระบบกำลังจ้องการเชื่อมต่อนี้',
    subtitle: 'รีเฟรชไม่ได้ล้างแฟ้มนี้ มันแค่วางทับลงบนหน้าเว็บทีละชั้น',
    tabTitles: ['ยังคงอยู่...', 'อย่าเพิ่งรีเฟรช', '666 // NO_SIGNAL'],
  },
  4: {
    code: 'BREACH_OPEN',
    label: 'แฟ้ม #000 เปิดออกทั้งหมดแล้ว',
    subtitle: 'ไม่มีตัวละคร ไม่มีเสียงตะโกน มีแค่บันทึกที่รอให้คุณปิดผนึกให้จบ',
    tabTitles: ['ปิดผนึกแฟ้ม #000', '000 // WAITING', '∅ [666]'],
  },
};

export const ARCHIVE_HIDDEN_TAB_TITLES = [
  'กลับมาสิ...',
  'ยังเปิดอยู่ข้างหลังนะ',
  'อย่าสลับหนีเลย',
  'ARCHIVE #000 [PAUSED]',
];

export function matchesArchive666Query(raw: string): boolean {
  const q = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  if (!q) return false;
  return (
    q === '666' ||
    q === '000' ||
    q === '#000' ||
    q === 'username 666' ||
    q === 'username666' ||
    q === 'user 666' ||
    q === 'user666' ||
    q === 'archive 000' ||
    q === 'archive000' ||
    q === 'แฟ้ม 000' ||
    q === 'แฟ้ม000'
  );
}

export function pickSessionArchiveCode(): string {
  const idx = Math.floor(Math.random() * ARCHIVE_CODE_POOL.length);
  return ARCHIVE_CODE_POOL[idx] || '0606';
}

export function createDefaultArchiveState(): ArchivePersistedState {
  return {
    active: false,
    stage: 0,
    triggeredBy: 'search_666',
    originUid: null,
    originName: null,
    lastSeenTs: Date.now(),
    tabSwitches: 0,
    accountSwitched: false,
    accountSwitchNote: null,
    reopenedMidAnomaly: false,
    sealed: false,
    puzzleCode: pickSessionArchiveCode(),
    reloadCount: 0,
    updatedAt: Date.now(),
  };
}

export function readArchiveState(): ArchivePersistedState {
  try {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEYS.state);
    if (!raw) return createDefaultArchiveState();
    const parsed = JSON.parse(raw) as Partial<ArchivePersistedState>;
    const stageNum = Number(parsed.stage);
    const stage: ArchiveStage =
      stageNum >= 1 && stageNum <= 4 ? (stageNum as ArchiveStage) : 0;
    return {
      ...createDefaultArchiveState(),
      ...parsed,
      stage,
      puzzleCode:
        typeof parsed.puzzleCode === 'string' && /^\d{4}$/.test(parsed.puzzleCode)
          ? parsed.puzzleCode
          : '0606',
    };
  } catch {
    return createDefaultArchiveState();
  }
}

export function writeArchiveState(next: ArchivePersistedState): void {
  try {
    localStorage.setItem(
      ARCHIVE_STORAGE_KEYS.state,
      JSON.stringify({ ...next, updatedAt: Date.now() })
    );
  } catch {
    // ignore storage quota errors
  }
}

export function recordPageReloadBurst(now = Date.now()): {
  count: number;
  triggered: boolean;
  stageFromReloads: ArchiveStage;
} {
  try {
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEYS.reloads);
    const prev: number[] = raw ? (JSON.parse(raw) as unknown[]).map(Number).filter(Number.isFinite) : [];
    const pruned = prev.filter((ts) => now - ts >= 0 && now - ts <= ARCHIVE_RELOAD_WINDOW_MS);
    pruned.push(now);
    const trimmed = pruned.slice(-20);
    localStorage.setItem(ARCHIVE_STORAGE_KEYS.reloads, JSON.stringify(trimmed));

    const count = trimmed.length;
    const triggered = count > ARCHIVE_RELOAD_THRESHOLD;
    let stageFromReloads: ArchiveStage = 0;
    if (count >= 9) stageFromReloads = 4;
    else if (count === 8) stageFromReloads = 3;
    else if (count === 7) stageFromReloads = 2;
    else if (count >= 6) stageFromReloads = 1;

    return { count, triggered, stageFromReloads };
  } catch {
    return { count: 1, triggered: false, stageFromReloads: 0 };
  }
}

export function clearReloadBurst(): void {
  try {
    localStorage.removeItem(ARCHIVE_STORAGE_KEYS.reloads);
  } catch {
    // ignore
  }
}

export function getArchiveLogLines(code: string, reloadCount: number): string[] {
  const c1 = code.slice(0, 2);
  const c2 = code.slice(2, 4);
  return [
    `[00:00:00] mount /legacy/draft_000.txt ... OK`,
    `[00:00:12] author: <deleted_user_666>  // ไฟล์นี้ถูกถอดออกตั้งแต่เวอร์ชันแรก`,
    `[00:01:44] note: "แปลเสร็จแล้ว แต่ไม่มีใครกล้ากดเผยแพร่..."`,
    `[${c1}:${c2}:00] checksum_fault >> CODE=${code} << (จดรหัส 4 หลักนี้ไว้)`,
    `[00:06:66] reload_counter = ${Math.max(1, reloadCount)} // การโหลดซ้ำไม่ได้ลบแฟ้มนี้`,
    `[99:99:99] status: WAITING_FOR_SEAL (ปิดสคริปต์แทรกแซงทั้ง 3 ตัว)`,
  ];
}
