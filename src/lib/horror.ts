import type { SiteLang } from './i18n';

export type ArchiveTriggerSource = 'search_666' | 'reload_burst' | 'logo_clicks' | 'admin';

export type ArchiveHorrorPath = 'search' | 'reload';

export type ArchiveStage = 0 | 1 | 2 | 3 | 4;

export type ArchivePuzzleStep = 1 | 2 | 3 | 'sealing' | 'done';

export interface LocalizedText {
  th: string;
  en: string;
  ja: string;
}

export interface ArchiveScriptItem {
  id: string;
  label: string;
  desc: LocalizedText;
  hijack: boolean;
}

export interface ArchivePersistedState {
  active: boolean;
  stage: ArchiveStage;
  triggeredBy: ArchiveTriggerSource;
  path: ArchiveHorrorPath;
  lastQuery: string;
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
 * Exact optional audio filenames users can drop into /images/.
 * Automatically detected at build/dev time via vite.config.ts (__BGT_AVAILABLE_IMAGES__).
 */
export const ARCHIVE_OPTIONAL_AUDIO_FILES = {
  droneSearch: 'images/horror_drone_search.mp3',
  droneReload: 'images/horror_drone_reload.mp3',
  heartbeat: 'images/horror_heartbeat.mp3',
  static: 'images/horror_static.mp3',
  glitch: 'images/horror_glitch.mp3',
  whisper: 'images/horror_whisper.mp3',
  recover: 'images/horror_recover.mp3',
  existingAmbient: 'images/curse_bgm2.mp3',
  existingDeep: 'images/curse_bgm.mp3',
} as const;

export function resolveHorrorPath(reason?: string): ArchiveHorrorPath {
  return reason === 'reload_burst' ? 'reload' : 'search';
}

export function sanitizeEchoQuery(raw: string): string {
  return String(raw || '')
    .replace(/[\r\n\t]/g, ' ')
    .trim()
    .slice(0, 24);
}

export const ARCHIVE_SCRIPTS: ArchiveScriptItem[] = [
  {
    id: 'FONT_THAI',
    label: 'FONT_THAI.loader',
    desc: {
      th: 'ตัวโหลดฟอนต์ภาษาไทยของหน้าเว็บปกติ',
      en: 'Normal site font loader',
      ja: '通常のサイトフォント読み込み',
    },
    hijack: false,
  },
  {
    id: 'LOOP_ECHO',
    label: 'LOOP_ECHO.log',
    desc: {
      th: 'วนซ้ำหน้าเดิมและเขียนทับข้อความระบบเมื่อมีการรีเฟรช',
      en: 'Replays the same draft and overwrites UI text on reload',
      ja: 'リロードのたびに同じ記録を上書きして繰り返す',
    },
    hijack: true,
  },
  {
    id: 'UI_THEME',
    label: 'UI_THEME.sync',
    desc: {
      th: 'ซิงก์สีพื้นหลังโหมดมืดและสว่างของชุมชน BGT',
      en: 'Normal dark/light theme sync for BGT',
      ja: 'BGTのダーク/ライトテーマ同期',
    },
    hijack: false,
  },
  {
    id: 'HIDE_EXIT',
    label: 'HIDE_EXIT.mask',
    desc: {
      th: 'ซ่อนทางกลับและเปลี่ยนชื่อแท็บเบราว์เซอร์เมื่อคุณละสายตา',
      en: 'Masks navigation and alters browser tab title when unfocused',
      ja: '視線を外すとタブ名を変更して出口を覆い隠す',
    },
    hijack: true,
  },
  {
    id: 'READ_VIEWER',
    label: 'READ_VIEWER.watch',
    desc: {
      th: 'บันทึกการสลับแท็บ ปิด-เปิดใหม่ และการเปลี่ยนบัญชีบนเครื่องนี้',
      en: 'Tracks tab switches, reopens, and account changes on this device',
      ja: 'タブ切替・再読み込み・アカウント変更を記録する',
    },
    hijack: true,
  },
];

export interface StageMetaCopy {
  code: string;
  label: LocalizedText;
  subtitle: LocalizedText;
  tabTitles: Record<SiteLang, string[]>;
  flashWords: Record<SiteLang, string[]>;
  edgeGhosts: Record<SiteLang, string[]>;
}

/**
 * Path A: SEARCH 666 / 000 / Logo clicks
 * Vibe: Cold clinical surveillance, deleted account #000 calmly noticing you opened it.
 */
export const SEARCH_PATH_STAGE_META: Record<Exclude<ArchiveStage, 0>, StageMetaCopy> = {
  1: {
    code: 'QUERY_MATCH_000',
    label: {
      th: 'พบบันทึกที่ถูกลบไปแล้ว',
      en: 'Deleted record matched',
      ja: '削除済みの記録が一致しました',
    },
    subtitle: {
      th: 'คุณพิมพ์หาแฟ้มนี้เองนะ... ไม่มีใครบังคับคุณเลย',
      en: 'You searched for this file yourself. Nobody forced you.',
      ja: 'あなた自身が検索しました…誰にも強制されていません',
    },
    tabTitles: {
      th: ['Ben Translator — BGT', 'BGT // 000', 'บันทึกที่ถูกลบ'],
      en: ['Ben Translator — BGT', 'BGT // 000', 'DELETED RECORD'],
      ja: ['Ben Translator — BGT', 'BGT // 000', '削除された記録'],
    },
    flashWords: {
      th: ['ARCHIVE #000', 'พบแล้ว', '∅ [666]'],
      en: ['ARCHIVE #000', 'FOUND YOU', '∅ [666]'],
      ja: ['ARCHIVE #000', '見つけた', '∅ [666]'],
    },
    edgeGhosts: {
      th: ['REC ● 00:00', 'ผู้ชม: 1'],
      en: ['REC ● 00:00', 'VIEWER: 1'],
      ja: ['REC ● 00:00', '閲覧者: 1'],
    },
  },
  2: {
    code: 'SURVEILLANCE_LOCK',
    label: {
      th: 'แฟ้ม #000 กำลังอ่านหน้าจอนี้',
      en: 'Archive #000 is reading this session',
      ja: 'アーカイブ #000 が閲覧中です',
    },
    subtitle: {
      th: 'หน้านี้ไม่ได้ถูกโหลดจากเซิร์ฟเวอร์แล้ว มันกำลังดึงจากแคชที่ไม่ควรมีอยู่',
      en: 'This page is no longer loading from the server. It is reading a dead cache.',
      ja: 'このページはもうサーバーから読まれていません。消えたキャッシュが開いています',
    },
    tabTitles: {
      th: ['อย่าสลับแท็บ', 'ผู้ชม: 1', 'USER_666 // REC'],
      en: ['DO NOT LOOK AWAY', 'VIEWER: 1', 'USER_666 // REC'],
      ja: ['タブを閉じるな', '閲覧者: 1', 'USER_666 // REC'],
    },
    flashWords: {
      th: ['อย่ามองข้างหลัง', 'กำลังบันทึก', 'QUERY=666'],
      en: ['DON’T LOOK BACK', 'RECORDING', 'QUERY=666'],
      ja: ['後ろを見るな', '記録中', 'QUERY=666'],
    },
    edgeGhosts: {
      th: ['REC ● LIVE', 'ผู้ชม: 1', 'DELETED_USER_666'],
      en: ['REC ● LIVE', 'VIEWER: 1', 'DELETED_USER_666'],
      ja: ['REC ● LIVE', '閲覧者: 1', 'DELETED_USER_666'],
    },
  },
  3: {
    code: 'SESSION_MIRROR',
    label: {
      th: 'เราจำได้แล้วว่าคุณอยู่ที่นี่',
      en: 'It remembers that you are here',
      ja: 'あなたがここにいると記録されました',
    },
    subtitle: {
      th: 'เปลี่ยนหน้า ล็อกเอาต์ หรือสลับบัญชีก็ยังเห็นอยู่ดี... เหมือนกระจกที่ไม่ยอมปิด',
      en: 'Switching pages or accounts won’t hide this session from the log.',
      ja: 'ページもアカウントも変えても…この記録は残ったままです',
    },
    tabTitles: {
      th: ['กำลังเฝ้าดู...', 'ARCHIVE #000', 'อย่าปิดตอนนี้'],
      en: ['WATCHING...', 'ARCHIVE #000', 'DON’T CLOSE'],
      ja: ['監視中…', 'ARCHIVE #000', 'まだ閉じるな'],
    },
    flashWords: {
      th: ['ยังอยู่ที่เดิม', 'คุณเปิดมันเอง', 'NO_ESCAPE'],
      en: ['STILL HERE', 'YOU OPENED IT', 'NO_ESCAPE'],
      ja: ['まだここにいる', 'あなたが呼んだ', 'NO_ESCAPE'],
    },
    edgeGhosts: {
      th: ['REC ● 06:06', 'ผู้ชม: 1 (คุณ)', 'คุณพิมพ์คำนั้นเอง', 'CACHE_BLEED'],
      en: ['REC ● 06:06', 'VIEWER: 1 (YOU)', 'YOU TYPED IT', 'CACHE_BLEED'],
      ja: ['REC ● 06:06', '閲覧者: 1 (あなた)', '自分で検索した', 'CACHE_BLEED'],
    },
  },
  4: {
    code: 'ARCHIVE_BREACH',
    label: {
      th: 'แฟ้ม #000 เปิดออกจนสุดแล้ว',
      en: 'Archive #000 is fully exposed',
      ja: 'アーカイブ #000 が完全に開かれました',
    },
    subtitle: {
      th: 'ความเงียบนี้จะไม่หยุด จนกว่าคุณจะเข้าไปอ่านรหัสและปิดผนึกมันด้วยตัวเอง',
      en: 'This silence will not stop until you read the fault code and seal it yourself.',
      ja: '自分でコードを読んで封印するまで、この静寂は終わりません',
    },
    tabTitles: {
      th: ['ปิดผนึกแฟ้ม #000', '000 // WAITING', '∅ [666]'],
      en: ['SEAL ARCHIVE #000', '000 // WAITING', '∅ [666]'],
      ja: ['封印せよ #000', '000 // 待機中', '∅ [666]'],
    },
    flashWords: {
      th: ['ปิดผนึกมันซะ', '000', 'อย่ารอช้า'],
      en: ['SEAL IT NOW', '000', 'DON’T WAIT'],
      ja: ['封印しろ', '000', '急げ'],
    },
    edgeGhosts: {
      th: ['REC ● 99:99', 'ผู้ชม: 1 (คุณ)', '∅ [666]', 'ไม่มีใครช่วยได้'],
      en: ['REC ● 99:99', 'VIEWER: 1 (YOU)', '∅ [666]', 'NOBODY ELSE HERE'],
      ja: ['REC ● 99:99', '閲覧者: 1 (あなた)', '∅ [666]', '他には誰もいない'],
    },
  },
};

/**
 * Path B: RELOAD > 5 TIMES (Username 666 classic tape rot)
 * Vibe: Oppressive decaying crimson VHS, heartbeat accelerates, site physically breaks down.
 */
export const RELOAD_PATH_STAGE_META: Record<Exclude<ArchiveStage, 0>, StageMetaCopy> = {
  1: {
    code: 'TAPE_DRIFT_6',
    label: {
      th: 'อย่าโหลดซ้ำหน้านี้เลย',
      en: 'Stop reloading this page',
      ja: 'もう更新しないで',
    },
    subtitle: {
      th: 'ทุกครั้งที่คุณกดรีเฟรช สีเดิมของเว็บจะหลุดออกไปทีละชั้น',
      en: 'Every reload strips another layer of the normal website away.',
      ja: '更新を押すたび、このサイトの皮が剥がれていく',
    },
    tabTitles: {
      th: ['อย่าโหลดซ้ำ', '666 // RELOAD', 'ยังเหมือนเดิมไหม?'],
      en: ['STOP RELOADING', '666 // RELOAD', 'STILL THE SAME?'],
      ja: ['更新するな', '666 // 再読込', 'まだ同じだと思う？'],
    },
    flashWords: {
      th: ['อย่ากดซ้ำ', 'NO SIGNAL', '6'],
      en: ['STOP', 'NO SIGNAL', '6'],
      ja: ['やめろ', 'NO SIGNAL', '6'],
    },
    edgeGhosts: {
      th: ['TAPE_SP ●', 'อย่าโหลดซ้ำ'],
      en: ['TAPE_SP ●', 'STOP RELOADING'],
      ja: ['TAPE_SP ●', '更新するな'],
    },
  },
  2: {
    code: 'COLOR_BLEED_7',
    label: {
      th: 'สัญญาณภาพกำลังเน่าเสีย',
      en: 'The video feed is decaying',
      ja: '映像信号が腐敗しています',
    },
    subtitle: {
      th: 'คุณยังลองรีเฟรชต่อเหรอ... ดูมุมจอสิ มันไม่ได้กลับไปเหมือนเดิมแล้วนะ',
      en: 'Still refreshing? Look at the edges. It didn’t go back to normal.',
      ja: 'まだ更新するのか…画面の端を見ろ。もう戻っていない',
    },
    tabTitles: {
      th: ['มันแดงขึ้นแล้ว', 'STOP RELOADING', 'NO SIGNAL // 666'],
      en: ['IT’S TURNING RED', 'STOP RELOADING', 'NO SIGNAL // 666'],
      ja: ['赤くなってきた', 'STOP RELOADING', 'NO SIGNAL // 666'],
    },
    flashWords: {
      th: ['มันไม่หายไป', 'เลือดเทป', '666'],
      en: ['WON’T GO AWAY', 'TAPE ROT', '666'],
      ja: ['消えない', 'テープ腐敗', '666'],
    },
    edgeGhosts: {
      th: ['อย่าโหลดซ้ำ', 'NO SIGNAL', 'CH-000'],
      en: ['STOP RELOADING', 'NO SIGNAL', 'CH-000'],
      ja: ['更新するな', 'NO SIGNAL', 'CH-000'],
    },
  },
  3: {
    code: 'HEARTBEAT_ERR',
    label: {
      th: 'ได้ยินเสียงเต้นเบาๆ ไหม...',
      en: 'Do you hear the low pulse?',
      ja: '低い鼓動が聞こえるか…',
    },
    subtitle: {
      th: 'หน้าเว็บเริ่มบิดเอียงและหายใจตามจังหวะแล้ว ยิ่งรีเฟรชยิ่งจมลึกลง',
      en: 'The viewport is tilting and breathing now. Every reload drags you deeper.',
      ja: '画面が傾いて呼吸している。更新するたび深く沈む',
    },
    tabTitles: {
      th: ['อย่ากดอีกแล้ว', 'กำลังจม...', '666 // 666 // 666'],
      en: ['STOP PRESSING F5', 'SINKING...', '666 // 666 // 666'],
      ja: ['もうF5を押すな', '沈んでいく…', '666 // 666 // 666'],
    },
    flashWords: {
      th: ['อย่ากด F5', 'มันสายไปแล้ว', '666'],
      en: ['DON’T PRESS F5', 'TOO LATE', '666'],
      ja: ['F5を押すな', 'もう遅い', '666'],
    },
    edgeGhosts: {
      th: ['อย่าโหลดซ้ำ', 'อย่าโหลดซ้ำ', 'TAPE_CORRUPT', '666'],
      en: ['STOP RELOADING', 'STOP RELOADING', 'TAPE_CORRUPT', '666'],
      ja: ['更新するな', '更新するな', 'TAPE_CORRUPT', '666'],
    },
  },
  4: {
    code: 'TRUE_NO_SIGNAL',
    label: {
      th: 'เว็บนี้ไม่ใช่ BGT ที่คุณรู้จักแล้ว',
      en: 'This isn’t the BGT you know anymore',
      ja: 'ここはもうあなたの知るBGTではない',
    },
    subtitle: {
      th: 'ไม่มีอะไรเหลือให้โหลดซ้ำแล้ว... เปิดแฟ้ม #000 เพื่อปิดผนึกเทปนี้ก่อนมันลามต่อ',
      en: 'There is nothing left to refresh. Open Archive #000 and seal the tape.',
      ja: 'もう更新する価値はない。アーカイブ #000 を開いて封印しろ',
    },
    tabTitles: {
      th: ['NO SIGNAL', '666 666 666', 'ปิดผนึกเดี๋ยวนี้'],
      en: ['NO SIGNAL', '666 666 666', 'SEAL IT NOW'],
      ja: ['NO SIGNAL', '666 666 666', '今すぐ封印しろ'],
    },
    flashWords: {
      th: ['NO SIGNAL', '666', 'จบสักที'],
      en: ['NO SIGNAL', '666', 'END IT'],
      ja: ['NO SIGNAL', '666', '終わらせろ'],
    },
    edgeGhosts: {
      th: ['NO SIGNAL', 'อย่าโหลดซ้ำ', '666 // 000', 'สายเกินไปแล้ว'],
      en: ['NO SIGNAL', 'STOP RELOADING', '666 // 000', 'TOO LATE'],
      ja: ['NO SIGNAL', '更新するな', '666 // 000', '手遅れだ'],
    },
  },
};

export function getStageMeta(path: ArchiveHorrorPath, stage: Exclude<ArchiveStage, 0>): StageMetaCopy {
  const table = path === 'reload' ? RELOAD_PATH_STAGE_META : SEARCH_PATH_STAGE_META;
  return table[stage] || table[1];
}

export const ARCHIVE_HIDDEN_TAB_TITLES: Record<SiteLang, string[]> = {
  th: ['กลับมาสิ...', 'ยังเปิดอยู่ข้างหลังนะ', 'อย่าสลับหนีเลย', 'ARCHIVE #000 [PAUSED]'],
  en: ['come back...', 'still open behind you', 'don’t switch away', 'ARCHIVE #000 [PAUSED]'],
  ja: ['戻ってこい…', '後ろでまだ開いてるぞ', '逃げるな', 'ARCHIVE #000 [停止中]'],
};

export function matchesArchive666Query(raw: string): boolean {
  const q = String(raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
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
    path: 'search',
    lastQuery: '',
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
    if (typeof localStorage === 'undefined') return createDefaultArchiveState();
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEYS.state);
    if (!raw) return createDefaultArchiveState();
    const parsed = JSON.parse(raw) as Partial<ArchivePersistedState> | null;
    if (!parsed || typeof parsed !== 'object') return createDefaultArchiveState();
    const stageNum = Number(parsed.stage);
    const stage: ArchiveStage =
      stageNum >= 1 && stageNum <= 4 ? (stageNum as ArchiveStage) : 0;
    const path: ArchiveHorrorPath = parsed.path === 'reload' ? 'reload' : 'search';
    return {
      ...createDefaultArchiveState(),
      ...parsed,
      stage,
      path,
      lastQuery: sanitizeEchoQuery(String(parsed.lastQuery || '')),
      tabSwitches: Math.max(0, Number(parsed.tabSwitches) || 0),
      reloadCount: Math.max(0, Number(parsed.reloadCount) || 0),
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
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(
      ARCHIVE_STORAGE_KEYS.state,
      JSON.stringify({ ...next, updatedAt: Date.now() })
    );
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function recordPageReloadBurst(now = Date.now()): {
  count: number;
  triggered: boolean;
  stageFromReloads: ArchiveStage;
} {
  try {
    if (typeof localStorage === 'undefined') {
      return { count: 1, triggered: false, stageFromReloads: 0 };
    }
    const raw = localStorage.getItem(ARCHIVE_STORAGE_KEYS.reloads);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    const prev: number[] = Array.isArray(parsed)
      ? parsed.map(Number).filter((n) => Number.isFinite(n) && n > 0)
      : [];
    const pruned = prev.filter((ts) => now - ts >= 0 && now - ts <= ARCHIVE_RELOAD_WINDOW_MS);
    pruned.push(now);
    const trimmed = pruned.slice(-24);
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
    if (typeof localStorage === 'undefined') return;
    localStorage.removeItem(ARCHIVE_STORAGE_KEYS.reloads);
  } catch {
    // ignore
  }
}

export function getArchiveLogLines(
  code: string,
  reloadCount: number,
  path: ArchiveHorrorPath,
  lastQuery: string,
  lang: SiteLang
): string[] {
  const c1 = code.slice(0, 2);
  const c2 = code.slice(2, 4);
  const safeQuery = sanitizeEchoQuery(lastQuery) || (path === 'reload' ? 'F5_LOOP' : '666');

  if (lang === 'en') {
    return [
      `[00:00:00] mount /legacy/draft_000.txt ... OK`,
      `[00:00:12] author: <deleted_user_666>  // removed before launch`,
      path === 'reload'
        ? `[00:00:59] trigger: RELOAD_BURST (x${Math.max(1, reloadCount)}) // tape rot active`
        : `[00:00:59] trigger: QUERY="${safeQuery}" // direct archive access`,
      `[${c1}:${c2}:00] checksum_fault >> CODE=${code} << (enter this 4-digit code)`,
      `[00:06:66] reload_counter = ${Math.max(1, reloadCount)} // refreshing cannot erase it`,
      `[99:99:99] status: WAITING_FOR_SEAL (disable all 3 hijacking scripts)`,
    ];
  }
  if (lang === 'ja') {
    return [
      `[00:00:00] mount /legacy/draft_000.txt ... OK`,
      `[00:00:12] author: <deleted_user_666>  // 公開前に削除された草稿`,
      path === 'reload'
        ? `[00:00:59] trigger: RELOAD_BURST (x${Math.max(1, reloadCount)}) // テープ腐敗中`
        : `[00:00:59] trigger: QUERY="${safeQuery}" // アーカイブ直接参照`,
      `[${c1}:${c2}:00] checksum_fault >> CODE=${code} << (この4桁を入力)`,
      `[00:06:66] reload_counter = ${Math.max(1, reloadCount)} // 更新しても消えません`,
      `[99:99:99] status: WAITING_FOR_SEAL (3つの割り込みを停止)`,
    ];
  }
  return [
    `[00:00:00] mount /legacy/draft_000.txt ... OK`,
    `[00:00:12] author: <deleted_user_666>  // ไฟล์นี้ถูกถอดออกตั้งแต่เวอร์ชันแรก`,
    path === 'reload'
      ? `[00:00:59] trigger: RELOAD_BURST (x${Math.max(1, reloadCount)}) // สัญญาณเทปกำลังเน่า`
      : `[00:00:59] trigger: QUERY="${safeQuery}" // คุณพิมพ์เปิดแฟ้มนี้เอง`,
    `[${c1}:${c2}:00] checksum_fault >> CODE=${code} << (จดรหัส 4 หลักนี้ไว้)`,
    `[00:06:66] reload_counter = ${Math.max(1, reloadCount)} // การโหลดซ้ำไม่ได้ลบแฟ้มนี้`,
    `[99:99:99] status: WAITING_FOR_SEAL (ปิดสคริปต์แทรกแซงทั้ง 3 ตัว)`,
  ];
}
