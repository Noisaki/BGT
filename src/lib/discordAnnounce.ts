import { auth } from './firebase';
import type { ProjectStatus } from './types';

export const DISCORD_ANNOUNCE_CHANNEL_ID = '1334788612763680849';
export const DEFAULT_BGT_PROJECTS_URL = 'https://bgt-duz.pages.dev/#/projects';
export const DEFAULT_BGT_LOGO_URL = 'https://bgt-duz.pages.dev/images/logo.png';
export const DISCORD_BRAND_NAME = 'BGT • Ben the Game Translator';
export const DISCORD_BOT_NAME = 'BGT-Core';

export type DiscordAnnounceType =
  | 'new_project'
  | 'progress_update'
  | 'version_update'
  | 'released';

export type DiscordAnnouncePing = 'none' | 'everyone';

export interface DiscordAnnounceTypeMeta {
  label: string;
  emoji: string;
  titlePrefix: string;
  colorHex: string;
}

export const DISCORD_ANNOUNCE_TYPE_META: Record<
  DiscordAnnounceType,
  DiscordAnnounceTypeMeta
> = {
  new_project: {
    label: 'เริ่มโปรเจกต์ใหม่',
    emoji: '🚀',
    titlePrefix: '🚀 เริ่มโปรเจกต์',
    colorHex: '#38bdf8',
  },
  progress_update: {
    label: 'อัปเดตความคืบหน้า',
    emoji: '📈',
    titlePrefix: '📈 อัปเดตความคืบหน้า',
    colorHex: '#facc15',
  },
  version_update: {
    label: 'อัปเดตเวอร์ชัน',
    emoji: '📢',
    titlePrefix: '📢 อัปเดตเวอร์ชัน',
    colorHex: '#a855f7',
  },
  released: {
    label: 'พร้อมเล่น / จบแล้ว',
    emoji: '🎉',
    titlePrefix: '🎉 พร้อมเล่นแล้ว',
    colorHex: '#22c55e',
  },
};

export interface DiscordAnnouncePayload {
  type: DiscordAnnounceType;
  title: string;
  status: ProjectStatus;
  progress: number;
  note: string;
  coverUrl: string;
  linkUrl: string;
  bgtUrl?: string;
  genre?: string;
  version?: string;
  ping?: DiscordAnnouncePing;
}

export interface DiscordAnnounceResponse {
  ok: boolean;
  message?: string;
  messageId?: string;
  channelId?: string;
  error?: string;
}

export const DISCORD_EMBED_STATUS_META: Record<
  ProjectStatus,
  { label: string; colorHex: string }
> = {
  translating: { label: 'กำลังแปล', colorHex: '#38bdf8' },
  qc: { label: 'กำลังตรวจทาน (QC)', colorHex: '#facc15' },
  testing: { label: 'กำลังทดสอบบั๊ก', colorHex: '#facc15' },
  updating: { label: 'กำลังอัปเดตเวอร์ชัน', colorHex: '#a855f7' },
  paused: { label: 'พักโปรเจกต์ชั่วคราว', colorHex: '#64748b' },
  completed: { label: 'แปลเสร็จแล้ว', colorHex: '#22c55e' },
  released: { label: 'ปล่อยดาวน์โหลดแล้ว', colorHex: '#22c55e' },
  updated: { label: 'อัปเดตเสร็จแล้ว', colorHex: '#22c55e' },
};

export function formatDiscordEmbedTitle(
  announceType: DiscordAnnounceType,
  rawTitle: string,
  rawVersion?: string
): string {
  const meta =
    DISCORD_ANNOUNCE_TYPE_META[announceType] || DISCORD_ANNOUNCE_TYPE_META.new_project;
  const cleanTitle = String(rawTitle || '').trim() || 'ชื่อโปรเจกต์';
  const cleanVersion = String(rawVersion || '').trim().slice(0, 32);
  const full = cleanVersion
    ? `${meta.titlePrefix}: ${cleanTitle} (${cleanVersion})`
    : `${meta.titlePrefix}: ${cleanTitle}`;
  return full.slice(0, 256);
}

export function buildDiscordProgressBar(progress: number): string {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
  const filledCount = Math.round(clamped / 10);
  return `${'▰'.repeat(filledCount)}${'▱'.repeat(10 - filledCount)}`;
}

export function resolveDiscordProjectCategory(
  rawGenre: string | undefined,
  announceType: DiscordAnnounceType
): string {
  const cleaned = String(rawGenre || '').trim().slice(0, 60);
  if (cleaned) return cleaned;
  return announceType === 'version_update' ? 'ประกาศโปรเจกต์' : 'Visual Novel';
}

const MIGRATION_PREFIX_RE =
  /^\s*(?:ย้าย(?:มา)?จาก|ดึง(?:มา)?จาก|นำเข้า(?:มา)?จาก|มาจาก|จาก|imported\s+from|migrated\s+from)\s+discord\s*[:：\-–—•|]?\s*/i;
const MIGRATION_BRACKET_RE =
  /[\(\[]\s*(?:ย้าย(?:มา)?จาก|ดึง(?:มา)?จาก|นำเข้า(?:มา)?จาก|imported\s+from|migrated\s+from)\s+discord[^\)\]]*[\)\]]/gi;
const MARKDOWN_LINK_RE = /\[([^\]]*)\]\((?:https?:\/\/|www\.)[^)\s]+\)/gi;
const RAW_URL_RE = /(?:https?:\/\/|www\.)[^\s<>()]+/gi;
const LINK_LABEL_RE = /(?:^|[\s\-–—•|:,/(\[])(?:\blinks?\b|ลิง[ก์ค์]+)\s*[:：]\s*/gi;
const BRACKETED_LINK_WORD_RE = /[\(\[]\s*(?:links?|ลิง[ก์ค์]+)\s*[\)\]]/gi;
const TRAILING_LINK_WORD_RE = /[\s\-–—•|:,/]*(?:\blinks?\b|ลิง[ก์ค์]+)\s*[\])>]*\s*$/i;
const LEADING_DANGLING_SEP_RE = /^[\s\-–—•|:,/]+/;
const TRAILING_DANGLING_SEP_RE = /[\s\-–—•|:,/]+$/;

export function cleanDiscordNote(raw: string): string {
  const normalized = String(raw || '').replace(/\r\n/g, '\n');
  if (!normalized.trim()) return '';

  const lines = normalized.split('\n').map((origLine) => {
    let line = origLine;
    let modified = false;

    const afterPrefix = line.replace(MIGRATION_PREFIX_RE, '');
    if (afterPrefix !== line) {
      line = afterPrefix;
      modified = true;
    }

    const afterBracket = line.replace(MIGRATION_BRACKET_RE, ' ');
    if (afterBracket !== line) {
      line = afterBracket;
      modified = true;
    }

    const afterMd = line.replace(MARKDOWN_LINK_RE, (_m, label: string) => {
      const cleanLabel = String(label || '').trim();
      if (!cleanLabel || /^(?:links?|ลิง[ก์ค์]+)$/i.test(cleanLabel)) {
        return ' ';
      }
      return cleanLabel;
    });
    if (afterMd !== line) {
      line = afterMd;
      modified = true;
    }

    const afterUrl = line.replace(RAW_URL_RE, ' ');
    if (afterUrl !== line) {
      line = afterUrl;
      modified = true;
    }

    const afterBracketWord = line.replace(BRACKETED_LINK_WORD_RE, ' ');
    if (afterBracketWord !== line) {
      line = afterBracketWord;
      modified = true;
    }

    const afterLabel = line.replace(LINK_LABEL_RE, ' ');
    if (afterLabel !== line) {
      line = afterLabel;
      modified = true;
    }

    let prev = '';
    while (prev !== line) {
      prev = line;
      const trimmedTail = line.replace(TRAILING_LINK_WORD_RE, '');
      if (trimmedTail !== line) {
        line = trimmedTail;
        modified = true;
      }
    }

    line = line.replace(/[ \t]{2,}/g, ' ').trim();
    if (modified) {
      line = line.replace(LEADING_DANGLING_SEP_RE, '').replace(TRAILING_DANGLING_SEP_RE, '').trim();
    }
    if (/^(?:links?|ลิง[ก์ค์]+|[\-–—•|:,/()]+)$/i.test(line)) {
      return '';
    }
    return line;
  });

  return lines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function isPublicHttpsUrl(raw: string): boolean {
  const s = String(raw || '').trim();
  if (!s) return false;
  try {
    const parsed = new URL(s);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export async function sendDiscordAnnouncement(
  payload: DiscordAnnouncePayload
): Promise<DiscordAnnounceResponse> {
  const user = auth?.currentUser;
  if (!user) {
    return {
      ok: false,
      error: 'กรุณาเชื่อมบัญชีแอดมิน Firebase (เข้าสู่ระบบแอดมินอีกครั้ง) ก่อนส่งประกาศลง Discord',
    };
  }

  let idToken = '';
  try {
    idToken = await user.getIdToken(false);
  } catch {
    return {
      ok: false,
      error: 'ไม่สามารถสร้างโทเค็นยืนยันตัวตนได้ กรุณาลองออกจากระบบแล้วเข้าใหม่',
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 14_000);
  try {
    const res = await fetch('/api/discord/announce', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let data: DiscordAnnounceResponse | null = null;
    try {
      data = (await res.json()) as DiscordAnnounceResponse;
    } catch {
      data = null;
    }

    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error:
          data?.error ||
          `ส่งประกาศไม่สำเร็จ (HTTP ${res.status}) — ตรวจสอบว่าเซิร์ฟเวอร์มี API /api/discord/announce พร้อมใช้งาน`,
      };
    }

    return data;
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      error: isAbort
        ? 'การเชื่อมต่อหมดเวลา กรุณาลองใหม่อีกครั้ง'
        : 'เชื่อมต่อเซิร์ฟเวอร์ประกาศ Discord ไม่สำเร็จ (กรุณาใช้งานบนเว็บไซต์ที่ deploy บน Cloudflare Pages)',
    };
  } finally {
    window.clearTimeout(timer);
  }
}
