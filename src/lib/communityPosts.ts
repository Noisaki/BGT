import type { CommunityPost, CommunityPostCategory } from './types';
import { pickLang, type SiteLang } from './i18n';

export type PostSortOrder = 'newest' | 'oldest';
export type PostCategoryFilter = 'all' | CommunityPostCategory;

export interface PostCategoryMeta {
  id: CommunityPostCategory;
  label: { th: string; en: string; ja: string; ko: string; zh: string };
  shortLabel: { th: string; en: string; ja: string; ko: string; zh: string };
  desc: { th: string; en: string };
  discordGenre: string;
  badgeClass: string;
  overlayBadgeClass: string;
  accentBarClass: string;
  activeTabClass: string;
  dotClass: string;
}

export const POST_CATEGORY_ORDER: readonly CommunityPostCategory[] = [
  'game',
  'app',
  'general',
];

export const POST_CATEGORY_META: Record<CommunityPostCategory, PostCategoryMeta> = {
  game: {
    id: 'game',
    label: {
      th: 'ตัวเกม / แพตช์แปล',
      en: 'Game / Patch',
      ja: 'ゲーム・パッチ',
      ko: '게임 / 패치',
      zh: '游戏 / 补丁',
    },
    shortLabel: {
      th: 'ตัวเกม',
      en: 'Game',
      ja: 'ゲーム',
      ko: '게임',
      zh: '游戏',
    },
    desc: {
      th: 'อัปเดตตัวเกม แพตช์ภาษาไทย ปล่อยเวอร์ชันใหม่',
      en: 'Game updates, Thai patches, and releases',
    },
    discordGenre: 'อัปเดตตัวเกม',
    badgeClass:
      'bg-sky-500/12 border-sky-400/40 text-sky-700 dark:text-sky-300',
    overlayBadgeClass:
      'bg-slate-950/80 border-sky-400/50 text-sky-200 backdrop-blur-sm',
    accentBarClass: 'bg-gradient-to-r from-sky-500 via-cyan-400 to-indigo-500',
    activeTabClass: 'bg-sky-500 text-white shadow-sm',
    dotClass: 'bg-sky-400',
  },
  app: {
    id: 'app',
    label: {
      th: 'แอป (APP)',
      en: 'APP / Launcher',
      ja: 'アプリ (APP)',
      ko: '앱 (APP)',
      zh: '应用 (APP)',
    },
    shortLabel: {
      th: 'แอป (APP)',
      en: 'APP',
      ja: 'APP',
      ko: 'APP',
      zh: 'APP',
    },
    desc: {
      th: 'Thai Mod Hub, ตัวติดตั้ง, เว็บไซต์ หรือฟีเจอร์ระบบ',
      en: 'Thai Mod Hub, installer, website, or system features',
    },
    discordGenre: 'อัปเดตแอป (APP)',
    badgeClass:
      'bg-emerald-500/12 border-emerald-400/40 text-emerald-700 dark:text-emerald-300',
    overlayBadgeClass:
      'bg-slate-950/80 border-emerald-400/50 text-emerald-200 backdrop-blur-sm',
    accentBarClass: 'bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400',
    activeTabClass: 'bg-emerald-500 text-slate-950 shadow-sm',
    dotClass: 'bg-emerald-400',
  },
  general: {
    id: 'general',
    label: {
      th: 'ประกาศทั่วไป',
      en: 'General Notice',
      ja: '一般のお知らせ',
      ko: '일반 공지',
      zh: '综合公告',
    },
    shortLabel: {
      th: 'ทั่วไป',
      en: 'General',
      ja: '一般',
      ko: '일반',
      zh: '综合',
    },
    desc: {
      th: 'ข่าวสารทีมแปล กิจกรรม ประกาศชุมชน',
      en: 'Team news, events, and community announcements',
    },
    discordGenre: 'ข่าวสารทีมแปล',
    badgeClass:
      'bg-amber-500/12 border-amber-400/40 text-amber-700 dark:text-amber-300',
    overlayBadgeClass:
      'bg-slate-950/80 border-amber-400/50 text-amber-200 backdrop-blur-sm',
    accentBarClass: 'bg-gradient-to-r from-amber-500 via-orange-400 to-rose-400',
    activeTabClass: 'bg-amber-500 text-slate-950 shadow-sm',
    dotClass: 'bg-amber-400',
  },
};

export function isValidPostCategory(raw: unknown): raw is CommunityPostCategory {
  return raw === 'app' || raw === 'game' || raw === 'general';
}

const APP_KEYWORDS_RE =
  /\b(thai[\s-]?mod[\s-]?hub|tmh|launcher|installer|desktop\s?app|web\s?app|android\s?app|apk|exe|dmg|website|ui|ระบบเว็บ|หน้าเว็บ|ตัวโหลด|ตัวติดตั้ง|แอป|แอพ|แอปพลิเคชัน|โปรแกรม)\b/i;

const GAME_KEYWORDS_RE =
  /\b(visual\s?novel|vn|rpg|patch|thai\s?ver|mod|demo|beta|alpha|build|steam|itch\.io|itch|version|ver\.?|v\d+\.\d+|แปลไทย|แพตช์|แพทช์|ตัวเกม|เกมแปล|อัปเดตเกม|ปล่อยเกม|แก้บั๊กเกม|บทแปล|ภาษาไทย)\b/i;

/**
 * Infers a category for legacy posts saved before the `category` field existed.
 */
export function inferPostCategory(
  post: Pick<CommunityPost, 'title' | 'body' | 'linkUrl'>
): CommunityPostCategory {
  const haystack = `${post.title || ''} ${post.body || ''} ${post.linkUrl || ''}`;
  if (APP_KEYWORDS_RE.test(haystack)) return 'app';
  if (GAME_KEYWORDS_RE.test(haystack)) return 'game';
  return 'general';
}

/**
 * Always returns a concrete category, honoring an explicit stored value first.
 */
export function resolvePostCategory(
  post: Pick<Partial<CommunityPost>, 'category' | 'title' | 'body' | 'linkUrl'>
): CommunityPostCategory {
  if (isValidPostCategory(post.category)) return post.category;
  return inferPostCategory({
    title: post.title || '',
    body: post.body || '',
    linkUrl: post.linkUrl,
  });
}

export function getPostCategoryMeta(category: CommunityPostCategory): PostCategoryMeta {
  return POST_CATEGORY_META[category] || POST_CATEGORY_META.general;
}

/**
 * Canonical posting timestamp used for chronological ordering (newest vs oldest).
 * Uses `createdAt` first so typo edits (`updatedAt`) do not scramble post history.
 */
export function getPostTimestamp(post: Pick<CommunityPost, 'createdAt' | 'updatedAt'>): number {
  const created = Number(post.createdAt) || 0;
  if (created > 0) return created;
  return Number(post.updatedAt) || 0;
}

export function isPostMeaningfullyEdited(post: Pick<CommunityPost, 'createdAt' | 'updatedAt'>): boolean {
  const created = Number(post.createdAt) || 0;
  const updated = Number(post.updatedAt) || 0;
  return created > 0 && updated > created + 5 * 60 * 1000;
}

export function sortCommunityPosts(
  list: readonly CommunityPost[],
  order: PostSortOrder = 'newest'
): CommunityPost[] {
  const copy = [...list];
  copy.sort((a, b) => {
    const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
    if (pinDiff !== 0) return pinDiff;
    const diff = getPostTimestamp(a) - getPostTimestamp(b);
    if (diff !== 0) return order === 'newest' ? -diff : diff;
    return a.id.localeCompare(b.id);
  });
  return copy;
}

function getLocaleForLang(lang: string): string {
  switch (lang) {
    case 'th':
      return 'th-TH';
    case 'ja':
      return 'ja-JP';
    case 'ko':
      return 'ko-KR';
    case 'zh':
      return 'zh-CN';
    default:
      return 'en-US';
  }
}

export function formatPostDateTime(ts: number | undefined, lang: string): string {
  const value = Number(ts) || 0;
  if (value <= 0) return '';
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(getLocaleForLang(lang), {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return '';
  }
}

export function formatPostRelative(ts: number | undefined, lang: SiteLang, nowMs = Date.now()): string {
  const value = Number(ts) || 0;
  if (value <= 0) return '';
  const diffSec = Math.round((nowMs - value) / 1000);
  if (diffSec < 60) {
    return pickLang(lang, {
      th: 'เมื่อสักครู่',
      en: 'just now',
      ja: 'たった今',
      ko: '방금 전',
      zh: '刚刚',
    });
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return pickLang(lang, {
      th: `${diffMin} นาทีที่แล้ว`,
      en: `${diffMin}m ago`,
      ja: `${diffMin}分前`,
      ko: `${diffMin}분 전`,
      zh: `${diffMin}分钟前`,
    });
  }
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) {
    return pickLang(lang, {
      th: `${diffHour} ชม. ที่แล้ว`,
      en: `${diffHour}h ago`,
      ja: `${diffHour}時間前`,
      ko: `${diffHour}시간 전`,
      zh: `${diffHour}小时前`,
    });
  }
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 30) {
    return pickLang(lang, {
      th: `${diffDay} วันที่แล้ว`,
      en: `${diffDay}d ago`,
      ja: `${diffDay}日前`,
      ko: `${diffDay}일 전`,
      zh: `${diffDay}天前`,
    });
  }
  return '';
}

/**
 * Strips raw Markdown formatting symbols (**, __, `, >, •, list markers, etc.)
 * so compact card excerpts read as clean plain text.
 * Full post view continues to render the original body text.
 */
export function stripPostMarkdownPreview(raw: string | undefined): string {
  const input = String(raw || '').trim();
  if (!input) return '';
  return input
    // Replace markdown links [label](url) with just label
    .replace(/\[([^\]]+)\]\((?:https?:\/\/|\/)[^)\s]+\)/g, '$1')
    // Remove fenced code block markers
    .replace(/```[^\n]*\n?/g, ' ')
    // Strip heading, blockquote, and bullet prefixes per line
    .replace(/^[ \t]*(?:#{1,6}\s+|>\s*|[-*+•‣◦▪▸]\s+|\d+[.)]\s+)/gm, '')
    // Strip horizontal rules
    .replace(/^[ \t]*[-*_]{3,}[ \t]*$/gm, ' ')
    // Strip inline code backticks
    .replace(/`+([^`]+)`+/g, '$1')
    .replace(/`/g, '')
    // Strip bold / underline / strikethrough markers (**text**, __text__, ~~text~~)
    .replace(/\*\*([\s\S]*?)\*\*/g, '$1')
    .replace(/__([\s\S]*?)__/g, '$1')
    .replace(/~~([\s\S]*?)~~/g, '$1')
    // Strip any stray unpaired markers (**, __, ~~) and inline bullets
    .replace(/\*\*|__|~~/g, '')
    .replace(/[•‣◦▪▸]/g, ' ')
    // Strip single italic *...* or >
    .replace(/(^|\s)\*([^*\n]+)\*(?=\s|$|[.,!?])/g, '$1$2')
    .replace(/^\s*>\s*/gm, '')
    .replace(/>/g, '')
    // Collapse newlines & repeated spaces into a clean single-paragraph excerpt
    .replace(/\s*\n+\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
