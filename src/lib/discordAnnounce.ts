import { auth } from './firebase';
import { getPostCategoryMeta, resolvePostCategory } from './communityPosts';
import type { ThaiModHubGame } from './thaiModHubCatalog';
import type { CommunityPost, ProjectStatus } from './types';
import type { DevlogEntry, GameUpdateRecord } from './updates';

export const DISCORD_GUILD_ID = '561512623116386304';
export const DISCORD_ANNOUNCE_CHANNEL_ID = '1334788612763680849';
export const DEFAULT_BGT_HOME_URL = 'https://bgt-duz.pages.dev/';
export const DEFAULT_BGT_PROJECTS_URL = 'https://bgt-duz.pages.dev/#/projects';
export const DEFAULT_BGT_LOGO_URL = 'https://bgt-duz.pages.dev/images/logo.png';
export const DISCORD_BRAND_NAME = 'BGT • Ben the Game Translator';
export const DISCORD_BOT_NAME = 'BGT-Core';

export type DiscordChannelPresetKey =
  | 'news'
  | 'webhub'
  | 'progress'
  | 'updates'
  | 'general';

export interface DiscordChannelPreset {
  key: DiscordChannelPresetKey;
  label: string;
  /** Fill real 17–20 digit Discord Channel IDs here */
  channelId: string;
  isPlaceholder?: boolean;
}

export const DISCORD_CHANNELS: readonly DiscordChannelPreset[] = [
  {
    key: 'news',
    label: '📣 ข่าวสารอัปเดต',
    channelId: '1334788612763680849',
    isPlaceholder: false,
  },
  {
    key: 'webhub',
    label: '🌐 เว็บฮับ',
    channelId: '1575130787643138149',
    isPlaceholder: true,
  },
  {
    key: 'progress',
    label: '📈 ความคืบหน้า',
    channelId: '1586804305690632333',
    isPlaceholder: false,
  },
  {
    key: 'updates',
    label: '🔄 เกมอัปเดตเรื่อยๆ',
    channelId: 'CHANNEL_ID_UPDATES',
    isPlaceholder: true,
  },
  {
    key: 'general',
    label: '💭 พูดคุยทั่วไป',
    channelId: 'CHANNEL_ID_GENERAL',
    isPlaceholder: true,
  },
];

export interface DiscordColorPreset {
  id: string;
  label: string;
  hex: string;
}

export const DISCORD_EMBED_COLORS: readonly DiscordColorPreset[] = [
  { id: 'champagne', label: 'ทองแชมเปญ', hex: '#D4AF37' },
  { id: 'xmas_red', label: 'แดงคริสต์มาส', hex: '#8B1E3F' },
  { id: 'pine_green', label: 'เขียวสน', hex: '#14532D' },
  { id: 'bgt_purple', label: 'ม่วง BGT', hex: '#7C3AED' },
  { id: 'ice_blue', label: 'ฟ้าน้ำแข็ง', hex: '#38BDF8' },
];

export type DiscordAnnounceType =
  | 'news'
  | 'next_project'
  | 'new_project'
  | 'progress_update'
  | 'version_update'
  | 'released';

export type DiscordAnnouncePing = 'none' | 'everyone' | 'here';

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
  news: {
    label: 'ข่าวสาร / โพสต์ทีมแปล',
    emoji: '📰',
    titlePrefix: '📰 ข่าวสาร',
    colorHex: '#10B981',
  },
  next_project: {
    label: 'โปรเจกต์ต่อไป',
    emoji: '🎯',
    titlePrefix: '🎯 โปรเจกต์ต่อไป',
    colorHex: '#7C3AED',
  },
  new_project: {
    label: 'เริ่มโปรเจกต์ใหม่',
    emoji: '🚀',
    titlePrefix: '🚀 เริ่มโปรเจกต์',
    colorHex: '#38BDF8',
  },
  progress_update: {
    label: 'อัปเดตความคืบหน้า',
    emoji: '📈',
    titlePrefix: '📈 อัปเดตความคืบหน้า',
    colorHex: '#D4AF37',
  },
  version_update: {
    label: 'อัปเดตเวอร์ชัน',
    emoji: '📢',
    titlePrefix: '📢 อัปเดตเวอร์ชัน',
    colorHex: '#7C3AED',
  },
  released: {
    label: 'พร้อมเล่น / จบแล้ว',
    emoji: '🎉',
    titlePrefix: '🎉 พร้อมเล่นแล้ว',
    colorHex: '#14532D',
  },
};

export interface DiscordAnnouncePayload {
  type: DiscordAnnounceType;
  channelId?: string;
  title: string;
  description?: string;
  color?: string;
  mention?: DiscordAnnouncePing;
  status: ProjectStatus;
  progress: number;
  note: string;
  coverUrl: string;
  imageUrl?: string;
  imageBase64?: string;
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
  messageUrl?: string;
  via?: 'bgt-core' | 'discord-api';
  error?: string;
}

export const DISCORD_EMBED_STATUS_META: Record<
  ProjectStatus,
  { label: string; colorHex: string }
> = {
  translating: { label: 'กำลังแปล', colorHex: '#38BDF8' },
  qc: { label: 'กำลังตรวจทาน (QC)', colorHex: '#D4AF37' },
  testing: { label: 'กำลังทดสอบบั๊ก', colorHex: '#D4AF37' },
  updating: { label: 'กำลังอัปเดตเวอร์ชัน', colorHex: '#7C3AED' },
  paused: { label: 'พักโปรเจกต์ชั่วคราว', colorHex: '#64748B' },
  completed: { label: 'แปลเสร็จแล้ว', colorHex: '#14532D' },
  released: { label: 'ปล่อยดาวน์โหลดแล้ว', colorHex: '#14532D' },
  updated: { label: 'อัปเดตเสร็จแล้ว', colorHex: '#14532D' },
};

const HEX_COLOR_RE = /^#?([0-9a-f]{6})$/i;
const SNOWFLAKE_RE = /^\d{15,22}$/;

export function normalizeHexColor(raw: string | undefined | null, fallback = '#38BDF8'): string {
  const s = String(raw || '').trim();
  const match = s.match(HEX_COLOR_RE);
  if (match) return `#${match[1].toUpperCase()}`;
  return fallback.toUpperCase();
}

export function hexColorToInt(raw: string | undefined | null, fallback = 0x38bdf8): number {
  const hex = normalizeHexColor(raw, '');
  if (!hex || !HEX_COLOR_RE.test(hex)) return fallback;
  return parseInt(hex.slice(1), 16);
}

export function isSnowflakeChannelId(raw: string | undefined | null): boolean {
  return SNOWFLAKE_RE.test(String(raw || '').trim());
}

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

export function buildDefaultDiscordDescription(opts: {
  title: string;
  note?: string;
  progress: number;
  statusLabel: string;
  linkUrl?: string;
  bgtUrl?: string;
}): string {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(opts.progress) || 0)));
  const progressBar = buildDiscordProgressBar(clamped);
  const cleanedNote = cleanDiscordNote(opts.note || '');
  const parts: string[] = [];

  if (cleanedNote) {
    parts.push(cleanedNote);
  } else if (opts.title.trim()) {
    parts.push(`อัปเดตความคืบหน้าการแปลเกม **${opts.title.trim()}**`);
  }

  parts.push(`**สถานะ:** ${opts.statusLabel}\n**ความคืบหน้า:** \`${progressBar}\` **${clamped}%**`);

  const targetLink = isPublicHttpsUrl(opts.bgtUrl || '')
    ? String(opts.bgtUrl).trim()
    : DEFAULT_BGT_PROJECTS_URL;
  parts.push(`🌐 ติดตามและดาวน์โหลดได้ที่: ${targetLink}`);

  if (isPublicHttpsUrl(opts.linkUrl || '') && opts.linkUrl !== targetLink) {
    parts.push(`📥 ลิงก์เกม / ดาวน์โหลด: ${String(opts.linkUrl).trim()}`);
  }

  return parts.join('\n\n').slice(0, 3800);
}

export function buildNewsDiscordDescription(opts: {
  title: string;
  note?: string;
  linkUrl?: string;
  bgtUrl?: string;
}): string {
  const cleanedNote = cleanDiscordNote(opts.note || '');
  const parts: string[] = [];

  if (cleanedNote) {
    parts.push(cleanedNote);
  } else if (opts.title.trim()) {
    parts.push(`ข่าวสารและอัปเดตล่าสุดจากทีมแปล BGT: **${opts.title.trim()}**`);
  }

  const targetLink = isPublicHttpsUrl(opts.bgtUrl || '')
    ? String(opts.bgtUrl).trim()
    : DEFAULT_BGT_HOME_URL;
  parts.push(`🌐 อ่านรายละเอียดและติดตามข่าวสารได้ที่: ${targetLink}`);

  if (isPublicHttpsUrl(opts.linkUrl || '') && String(opts.linkUrl).trim() !== targetLink) {
    parts.push(`🔗 ลิงก์ที่เกี่ยวข้อง: ${String(opts.linkUrl).trim()}`);
  }

  return parts.join('\n\n').slice(0, 3800);
}

const PLATFORM_DISPLAY_LABELS: Record<string, string> = {
  windows: 'Windows',
  android: 'Android',
  macos: 'macOS',
  linux: 'Linux',
};

export interface BuiltDiscordCandidate {
  title: string;
  status: ProjectStatus;
  progress: number;
  note: string;
  coverUrl: string;
  linkUrl: string;
  bgtUrl?: string;
  genre?: string;
  version?: string;
  defaultChannelKey?: DiscordChannelPresetKey;
  defaultAnnounceType?: DiscordAnnounceType;
}

/**
 * Build a Discord announcement candidate from a ready-to-install Thai Mod Hub catalog game,
 * highlighting version info, platforms, patch size, changelog, and latest matched devlog.
 */
export function buildCatalogGameAnnounceCandidate(
  game: ThaiModHubGame,
  matchedUpdate?: GameUpdateRecord | null
): BuiltDiscordCandidate {
  const lines: string[] = [];
  const metaBits: string[] = [];
  if (game.developer) metaBits.push(`**ผู้พัฒนา:** ${game.developer}`);
  if (game.supportedGameVersion) {
    metaBits.push(`**รองรับเวอร์ชัน:** ${game.supportedGameVersion}`);
  }
  if (game.size) metaBits.push(`**ขนาดแพตช์:** ${game.size}`);
  if (game.platforms && game.platforms.length > 0) {
    const platNames = game.platforms.map((p) => PLATFORM_DISPLAY_LABELS[p] || p).join(', ');
    metaBits.push(`**แพลตฟอร์ม:** ${platNames}`);
  }
  if (metaBits.length > 0) {
    lines.push(metaBits.join('\n'));
  }

  const changelogText = (game.changelog || '').trim();
  if (changelogText) {
    lines.push(`**📝 มีอะไรอัปเดตบ้าง:**\n${changelogText}`);
  } else if (game.tags && game.tags.length > 0) {
    lines.push(`**✨ จุดเด่นแพตช์:** ${game.tags.join(' • ')}`);
  }

  const latestDevlog = matchedUpdate?.devlogs?.[0];
  if (latestDevlog && latestDevlog.title) {
    const snippet = (latestDevlog.text || '').trim().replace(/\s+/g, ' ').slice(0, 220);
    lines.push(
      snippet
        ? `**📰 อัปเดตจากผู้พัฒนา:** ${latestDevlog.title}\n${snippet}${latestDevlog.text.length > 220 ? '...' : ''}`
        : `**📰 อัปเดตจากผู้พัฒนา:** ${latestDevlog.title}`
    );
  }

  lines.push('🚀 ติดตั้งและอัปเดตแพตช์ภาษาไทยได้ทันทีผ่าน **Thai Mod Hub**');

  const safeCover = isPublicHttpsUrl(game.bannerUrl) ? game.bannerUrl : '';
  const rawLink = game.storeUrl || game.legacyItchUrl || '';
  const safeLink = isPublicHttpsUrl(rawLink) ? rawLink : '';

  return {
    title: game.name,
    status: game.isNewUpdate ? 'updated' : 'released',
    progress: 100,
    note: lines.join('\n\n'),
    coverUrl: safeCover,
    linkUrl: safeLink,
    bgtUrl: DEFAULT_BGT_PROJECTS_URL,
    genre: game.category || 'เกมแปลไทย',
    version: game.version || undefined,
    defaultChannelKey: 'news',
    defaultAnnounceType: game.isNewUpdate ? 'version_update' : 'released',
  };
}

/**
 * Build a Discord announcement candidate from a team news / update post ("ข่าวสาร & โพสต์อัปเดตจากทีมแปล").
 */
export function buildTeamPostAnnounceCandidate(post: CommunityPost): BuiltDiscordCandidate {
  const safeCover = isPublicHttpsUrl(post.image || '') ? String(post.image).trim() : '';
  const safeLink = isPublicHttpsUrl(post.linkUrl || '') ? String(post.linkUrl).trim() : '';
  const categoryMeta = getPostCategoryMeta(resolvePostCategory(post));
  return {
    title: post.title.trim() || 'ข่าวสารจากทีมแปล BGT',
    status: 'released',
    progress: 100,
    note: (post.body || '').trim(),
    coverUrl: safeCover,
    linkUrl: safeLink,
    bgtUrl: DEFAULT_BGT_HOME_URL,
    genre: categoryMeta.discordGenre,
    defaultChannelKey: 'news',
    defaultAnnounceType: 'news',
  };
}

/**
 * Build a Discord announcement candidate from a game devlog entry (itch.io updates.json).
 */
export function buildDevlogAnnounceCandidate(
  record: GameUpdateRecord,
  entry: DevlogEntry
): BuiltDiscordCandidate {
  const parts: string[] = [];
  if (entry.text && entry.text.trim()) {
    const trimmed = entry.text.trim();
    parts.push(trimmed.length > 1500 ? `${trimmed.slice(0, 1500)}...` : trimmed);
  }
  const safeCover = isPublicHttpsUrl(entry.image || '') ? String(entry.image).trim() : '';
  const rawLink = entry.link || record.url || '';
  const safeLink = isPublicHttpsUrl(rawLink) ? rawLink : '';
  return {
    title: `${record.name} — ${entry.title}`,
    status: 'updated',
    progress: 100,
    note: parts.join('\n\n'),
    coverUrl: safeCover,
    linkUrl: safeLink,
    bgtUrl: 'https://bgt-duz.pages.dev/#/updates',
    genre: 'อัปเดตผู้พัฒนา',
    defaultChannelKey: 'news',
    defaultAnnounceType: 'news',
  };
}

export function resolveDiscordProjectCategory(
  rawGenre: string | undefined,
  announceType: DiscordAnnounceType
): string {
  const cleaned = String(rawGenre || '').trim().slice(0, 60);
  if (cleaned) return cleaned;
  if (announceType === 'news') return 'ข่าวสารทีมแปล';
  if (announceType === 'next_project') return 'โปรเจกต์ต่อไป';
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
  const timer = window.setTimeout(() => controller.abort(), 20_000);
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
