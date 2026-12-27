import { sanitizeSafeHref, sanitizeSafeImageSrc } from './rules';

export const DISCORD_REQUEST_CHANNEL_ID = '1336047052114886808';
export const DISCORD_REQUESTS_CACHE_KEY = 'bgt_discord_requests_cache_v1';
export const DISCORD_REQUESTS_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const DISCORD_REQUESTS_TIMEOUT_MS = 12_000;

export type DiscordRequestTagCategory =
  | 'translated'
  | 'translating'
  | 'untranslated'
  | 'paused'
  | 'dropped'
  | 'engine'
  | 'nsfw'
  | 'other';

export interface DiscordRequestTag {
  id: string;
  name: string;
  emoji?: string;
  category: DiscordRequestTagCategory;
}

export interface DiscordRequestItem {
  id: string;
  title: string;
  authorName: string;
  authorAvatar: string;
  imageUrl: string;
  excerpt: string;
  reactionsCount: number;
  topReactions: { emoji: string; count: number }[];
  messageCount: number;
  tags: DiscordRequestTag[];
  isNsfw: boolean;
  threadUrl: string;
  createdAt: string;
}

export interface DiscordRequestsResult {
  ok: boolean;
  configured: boolean;
  channelId: string;
  fetchedAt: number;
  tags: DiscordRequestTag[];
  items: DiscordRequestItem[];
  fromCache: boolean;
  error?: string;
}

export function classifyDiscordTag(name: string): DiscordRequestTagCategory {
  const n = String(name || '').trim().toLowerCase();
  if (n.includes('nsfw') || n.includes('18+')) return 'nsfw';
  if (n.includes('ยกเลิก')) return 'dropped';
  if (n.includes('พักโปรเจกต์') || n.includes('พัก')) return 'paused';
  if (n.includes('กำลังแปล')) return 'translating';
  if (n.includes('ยังไม่ได้แปล') || n.includes('ยังไม่แปล')) return 'untranslated';
  if (n.includes('แปลแล้ว')) return 'translated';
  if (n.includes("ren'py") || n.includes('renpy') || n.includes('rpg maker') || n.includes('rpgm')) {
    return 'engine';
  }
  return 'other';
}

export function getDiscordTagBadgeClass(category: DiscordRequestTagCategory): string {
  switch (category) {
    case 'translated':
      return 'bg-emerald-500/15 border-emerald-500/35 text-emerald-700 dark:text-emerald-300';
    case 'translating':
      return 'bg-sky-500/15 border-sky-500/35 text-sky-700 dark:text-sky-300';
    case 'untranslated':
      return 'bg-slate-500/15 border-slate-400/35 text-slate-700 dark:text-slate-300';
    case 'paused':
      return 'bg-amber-500/15 border-amber-500/35 text-amber-800 dark:text-amber-300';
    case 'dropped':
      return 'bg-rose-500/15 border-rose-500/35 text-rose-700 dark:text-rose-300';
    case 'engine':
      return 'bg-indigo-500/15 border-indigo-500/35 text-indigo-700 dark:text-indigo-300';
    case 'nsfw':
      return 'bg-red-600/20 border-red-500/45 text-red-700 dark:text-red-300';
    default:
      return 'bg-slate-500/10 border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300';
  }
}

export function sanitizeDiscordRequestUrl(raw: unknown): string {
  const safe = sanitizeSafeHref(typeof raw === 'string' ? raw : '');
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    if (
      (host === 'discord.com' || host === 'discordapp.com' || host === 'ptb.discord.com' || host === 'canary.discord.com') &&
      parsed.pathname.startsWith('/channels/')
    ) {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

function normalizeTag(raw: unknown): DiscordRequestTag | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 60) : '';
  if (!id || !name) return null;
  return {
    id,
    name,
    emoji: typeof obj.emoji === 'string' ? obj.emoji.trim().slice(0, 16) : '',
    category: classifyDiscordTag(name),
  };
}

function normalizeItem(raw: unknown): DiscordRequestItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === 'string' ? obj.id.trim() : '';
  const title = typeof obj.title === 'string' ? obj.title.trim().slice(0, 120) : '';
  if (!id || !title) return null;
  const tags = Array.isArray(obj.tags)
    ? obj.tags.map(normalizeTag).filter((t): t is DiscordRequestTag => t !== null)
    : [];
  const topReactions = Array.isArray(obj.topReactions)
    ? obj.topReactions
        .map((r) => {
          if (!r || typeof r !== 'object') return null;
          const ro = r as Record<string, unknown>;
          const emoji = typeof ro.emoji === 'string' ? ro.emoji.trim().slice(0, 24) : '';
          const count = Math.max(0, Math.floor(Number(ro.count) || 0));
          return emoji && count > 0 ? { emoji, count } : null;
        })
        .filter((r): r is { emoji: string; count: number } => r !== null)
        .slice(0, 4)
    : [];
  return {
    id,
    title,
    authorName: typeof obj.authorName === 'string' && obj.authorName.trim() ? obj.authorName.trim().slice(0, 60) : 'สมาชิก Discord',
    authorAvatar: sanitizeSafeImageSrc(typeof obj.authorAvatar === 'string' ? obj.authorAvatar : ''),
    imageUrl: sanitizeSafeImageSrc(typeof obj.imageUrl === 'string' ? obj.imageUrl : ''),
    excerpt: typeof obj.excerpt === 'string' ? obj.excerpt.trim().slice(0, 180) : '',
    reactionsCount: Math.max(0, Math.floor(Number(obj.reactionsCount) || 0)),
    topReactions,
    messageCount: Math.max(0, Math.floor(Number(obj.messageCount) || 0)),
    tags,
    isNsfw: Boolean(obj.isNsfw) || tags.some((t) => t.category === 'nsfw'),
    threadUrl: sanitizeDiscordRequestUrl(obj.threadUrl),
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : '',
  };
}

function readCache(): DiscordRequestsResult | null {
  try {
    const raw = localStorage.getItem(DISCORD_REQUESTS_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DiscordRequestsResult>;
    if (!parsed || !parsed.ok || typeof parsed.fetchedAt !== 'number' || !Array.isArray(parsed.items)) {
      return null;
    }
    return {
      ok: true,
      configured: true,
      channelId: String(parsed.channelId || DISCORD_REQUEST_CHANNEL_ID),
      fetchedAt: parsed.fetchedAt,
      tags: Array.isArray(parsed.tags)
        ? parsed.tags.map(normalizeTag).filter((t): t is DiscordRequestTag => t !== null)
        : [],
      items: parsed.items.map(normalizeItem).filter((it): it is DiscordRequestItem => it !== null),
      fromCache: true,
    };
  } catch {
    return null;
  }
}

function writeCache(result: DiscordRequestsResult): void {
  try {
    localStorage.setItem(DISCORD_REQUESTS_CACHE_KEY, JSON.stringify(result));
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export async function fetchDiscordRequests(opts?: {
  forceRefresh?: boolean;
}): Promise<DiscordRequestsResult> {
  const force = Boolean(opts?.forceRefresh);
  const cached = readCache();
  const now = Date.now();

  if (!force && cached && now - cached.fetchedAt < DISCORD_REQUESTS_CACHE_TTL_MS) {
    return cached;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DISCORD_REQUESTS_TIMEOUT_MS);

  try {
    const url = force ? '/api/discord/requests?refresh=1' : '/api/discord/requests';
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: force ? 'no-store' : 'default',
    });
    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok || !data || data.ok !== true) {
      return {
        ok: false,
        configured: data?.configured === true,
        channelId: String(data?.channelId || DISCORD_REQUEST_CHANNEL_ID),
        fetchedAt: now,
        tags: [],
        items: cached?.items || [],
        fromCache: Boolean(cached?.items?.length),
        error: typeof data?.error === 'string' ? data.error : `http_${res.status}`,
      };
    }

    const result: DiscordRequestsResult = {
      ok: true,
      configured: true,
      channelId: String(data.channelId || DISCORD_REQUEST_CHANNEL_ID),
      fetchedAt: typeof data.fetchedAt === 'number' ? data.fetchedAt : now,
      tags: Array.isArray(data.tags)
        ? data.tags.map(normalizeTag).filter((t): t is DiscordRequestTag => t !== null)
        : [],
      items: Array.isArray(data.items)
        ? data.items.map(normalizeItem).filter((it): it is DiscordRequestItem => it !== null)
        : [],
      fromCache: false,
    };
    writeCache(result);
    return result;
  } catch {
    if (cached) {
      return { ...cached, error: 'network_error' };
    }
    return {
      ok: false,
      configured: true,
      channelId: DISCORD_REQUEST_CHANNEL_ID,
      fetchedAt: now,
      tags: [],
      items: [],
      fromCache: false,
      error: 'network_error',
    };
  } finally {
    clearTimeout(timer);
  }
}
