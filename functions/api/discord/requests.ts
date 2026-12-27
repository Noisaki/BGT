import {
  DISCORD_API,
  DISCORD_GUILD_ID,
  getAllowedOriginAndRedirect,
  jsonResponse,
  type DiscordAuthEnv,
  type PagesFunctionContext,
} from '../auth/discord/_shared';

export interface DiscordRequestsEnv extends DiscordAuthEnv {
  DISCORD_BOT_TOKEN?: string;
  DISCORD_REQUEST_CHANNEL_ID?: string;
  DISCORD_GUILD_ID?: string;
}

const DEFAULT_REQUEST_CHANNEL_ID = '1336047052114886808';
const CACHE_TTL_SEC = 600; // 10 minutes (within 5-15 min window)
const CACHE_TTL_MS = CACHE_TTL_SEC * 1000;
const MAX_THREADS_WITH_MESSAGES = 30; // Keep total subrequests safely under CF limit (50)
const MESSAGE_FETCH_CONCURRENCY = 6;
const DISCORD_EPOCH_MS = 1420070400000;
const SNOWFLAKE_RE = /^\d{15,22}$/;

interface DiscordForumTag {
  id: string;
  name: string;
  emoji_name?: string | null;
}

interface DiscordChannelResponse {
  id?: string;
  available_tags?: DiscordForumTag[];
}

interface DiscordThread {
  id?: string;
  parent_id?: string | null;
  name?: string;
  owner_id?: string;
  applied_tags?: string[];
  message_count?: number;
  thread_metadata?: {
    create_timestamp?: string;
    archive_timestamp?: string;
    archived?: boolean;
  };
}

interface DiscordReaction {
  count?: number;
  emoji?: {
    id?: string | null;
    name?: string | null;
  };
}

interface DiscordAttachment {
  url?: string;
  proxy_url?: string;
  content_type?: string;
  filename?: string;
}

interface DiscordEmbed {
  image?: { url?: string };
  thumbnail?: { url?: string };
}

interface DiscordMessage {
  id?: string;
  content?: string;
  author?: {
    id?: string;
    username?: string;
    global_name?: string | null;
    avatar?: string | null;
  };
  member?: {
    nick?: string | null;
  };
  attachments?: DiscordAttachment[];
  embeds?: DiscordEmbed[];
  reactions?: DiscordReaction[];
}

type TagCategory =
  | 'translated'
  | 'translating'
  | 'untranslated'
  | 'paused'
  | 'dropped'
  | 'engine'
  | 'nsfw'
  | 'other';

interface NormalizedTag {
  id: string;
  name: string;
  emoji: string;
  category: TagCategory;
}

interface NormalizedRequestItem {
  id: string;
  title: string;
  authorName: string;
  authorAvatar: string;
  imageUrl: string;
  excerpt: string;
  reactionsCount: number;
  topReactions: { emoji: string; count: number }[];
  messageCount: number;
  tags: NormalizedTag[];
  isNsfw: boolean;
  threadUrl: string;
  createdAt: string;
}

interface ApiPayload {
  ok: boolean;
  configured: boolean;
  channelId: string;
  fetchedAt: number;
  tags: NormalizedTag[];
  items: NormalizedRequestItem[];
  error?: string;
  status?: number;
}

let memoryCache: { key: string; expiresAt: number; payload: ApiPayload } | null = null;

function classifyTagName(name: string): TagCategory {
  const n = name.trim().toLowerCase();
  if (n.includes('nsfw') || n.includes('18+')) return 'nsfw';
  if (n.includes('ยกเลิก')) return 'dropped';
  if (n.includes('พักโปรเจกต์') || n.includes('พัก')) return 'paused';
  if (n.includes('กำลังแปล')) return 'translating';
  if (n.includes('ยังไม่ได้แปล') || n.includes('ยังไม่แปล')) return 'untranslated';
  if (n.includes('แปลแล้ว')) return 'translated';
  if (n.includes('ren\'py') || n.includes('renpy') || n.includes('rpg maker') || n.includes('rpgm')) {
    return 'engine';
  }
  return 'other';
}

function safeHttpsUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1000) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function snowflakeToIso(id: string): string {
  if (!SNOWFLAKE_RE.test(id)) return new Date().toISOString();
  try {
    const ms = Number((BigInt(id) >> 22n) + BigInt(DISCORD_EPOCH_MS));
    if (!Number.isFinite(ms) || ms <= 0) return new Date().toISOString();
    return new Date(ms).toISOString();
  } catch {
    return new Date().toISOString();
  }
}

function buildAuthorAvatar(author?: DiscordMessage['author']): string {
  if (!author?.id || !author?.avatar || !SNOWFLAKE_RE.test(author.id)) return '';
  const hash = author.avatar.replace(/[^a-zA-Z0-9_]/g, '');
  if (!hash) return '';
  const ext = hash.startsWith('a_') ? 'gif' : 'png';
  return `https://cdn.discordapp.com/avatars/${author.id}/${hash}.${ext}?size=64`;
}

function extractFirstImageUrl(msg?: DiscordMessage | null): string {
  if (!msg) return '';
  const atts = Array.isArray(msg.attachments) ? msg.attachments : [];
  for (const att of atts) {
    const ct = typeof att?.content_type === 'string' ? att.content_type.toLowerCase() : '';
    const fn = typeof att?.filename === 'string' ? att.filename.toLowerCase() : '';
    const isImg =
      ct.startsWith('image/') ||
      /\.(png|jpe?g|webp|gif)$/i.test(fn);
    if (isImg) {
      const candidate = safeHttpsUrl(att.url || att.proxy_url);
      if (candidate) return candidate;
    }
  }
  const embeds = Array.isArray(msg.embeds) ? msg.embeds : [];
  for (const emb of embeds) {
    const candidate = safeHttpsUrl(emb?.image?.url || emb?.thumbnail?.url);
    if (candidate) return candidate;
  }
  return '';
}

function buildExcerpt(content: unknown): string {
  if (typeof content !== 'string') return '';
  const cleaned = content
    .replace(/<a?:\w+:\d+>/g, '')
    .replace(/<@!?\d+>/g, '')
    .replace(/<@&\d+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 160 ? `${cleaned.slice(0, 157)}…` : cleaned;
}

function summarizeReactions(reactions?: DiscordReaction[]): {
  reactionsCount: number;
  topReactions: { emoji: string; count: number }[];
} {
  if (!Array.isArray(reactions) || reactions.length === 0) {
    return { reactionsCount: 0, topReactions: [] };
  }
  const valid = reactions
    .map((r) => ({
      emoji: typeof r?.emoji?.name === 'string' && r.emoji.name.trim() ? r.emoji.name.trim().slice(0, 24) : '👍',
      count: Math.max(0, Math.floor(Number(r?.count) || 0)),
    }))
    .filter((r) => r.count > 0);
  const reactionsCount = valid.reduce((sum, r) => sum + r.count, 0);
  const topReactions = valid.sort((a, b) => b.count - a.count).slice(0, 4);
  return { reactionsCount, topReactions };
}

async function discordBotFetch<T>(
  path: string,
  token: string,
  timeoutMs = 8000
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${DISCORD_API}${path}`, {
      signal: controller.signal,
      headers: {
        Authorization: `Bot ${token}`,
        Accept: 'application/json',
        'User-Agent': 'BGT-Community-Site (https://bgt-duz.pages.dev, 1.0)',
      },
    });
    if (!res.ok) {
      return { ok: false, status: res.status, data: null };
    }
    const data = (await res.json()) as T;
    return { ok: true, status: res.status, data };
  } catch {
    return { ok: false, status: 502, data: null };
  } finally {
    clearTimeout(timer);
  }
}

function withCacheHeaders(res: Response, maxAgeSec: number, staleSec = 300): Response {
  const headers = new Headers(res.headers);
  headers.set('Cache-Control', `public, max-age=${maxAgeSec}, s-maxage=${maxAgeSec}, stale-while-revalidate=${staleSec}`);
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(res.body, { status: res.status, headers });
}

export async function onRequestGet(
  context: PagesFunctionContext<DiscordRequestsEnv>
): Promise<Response> {
  const { request, env } = context;
  const { origin } = getAllowedOriginAndRedirect(request, env);

  const reqOrigin = request.headers.get('Origin');
  if (reqOrigin && reqOrigin !== origin) {
    return jsonResponse({ ok: false, configured: false, error: 'forbidden_origin', items: [], tags: [] }, 403);
  }

  const rawChannelId = (env.DISCORD_REQUEST_CHANNEL_ID || DEFAULT_REQUEST_CHANNEL_ID).trim();
  const channelId = SNOWFLAKE_RE.test(rawChannelId) ? rawChannelId : DEFAULT_REQUEST_CHANNEL_ID;
  const rawGuildId = (env.DISCORD_GUILD_ID || DISCORD_GUILD_ID).trim();
  const guildId = SNOWFLAKE_RE.test(rawGuildId) ? rawGuildId : DISCORD_GUILD_ID;

  const botToken = (env.DISCORD_BOT_TOKEN || '').trim();
  if (!botToken) {
    return withCacheHeaders(
      jsonResponse(
        {
          ok: false,
          configured: false,
          channelId,
          fetchedAt: Date.now(),
          tags: [],
          items: [],
          error: 'missing_bot_token',
        } satisfies ApiPayload,
        503
      ),
      60,
      60
    );
  }

  const reqUrl = new URL(request.url);
  const wantRefresh = reqUrl.searchParams.get('refresh') === '1';
  const cacheKeyStr = `${guildId}:${channelId}`;
  const nowMs = Date.now();
  const isFreshCache = Boolean(memoryCache && memoryCache.key === cacheKeyStr && nowMs < memoryCache.expiresAt);
  const allowForceRefresh =
    wantRefresh && (!memoryCache || memoryCache.key !== cacheKeyStr || nowMs - memoryCache.payload.fetchedAt >= 60_000);
  const forceRefresh = allowForceRefresh;

  // 1) In-memory isolate cache
  if (!forceRefresh && isFreshCache && memoryCache) {
    return withCacheHeaders(jsonResponse(memoryCache.payload, 200), CACHE_TTL_SEC);
  }

  // 2) Cloudflare Edge Cache API
  const edgeCacheUrl = new URL('/api/discord/requests', origin);
  edgeCacheUrl.searchParams.set('c', channelId);
  const edgeCacheReq = new Request(edgeCacheUrl.toString(), { method: 'GET' });
  let cfCache: Cache | null = null;
  try {
    const cacheStorage = (globalThis as unknown as { caches?: { default?: Cache } }).caches;
    cfCache = cacheStorage?.default ?? null;
    if (!forceRefresh && cfCache) {
      const hit = await cfCache.match(edgeCacheReq);
      if (hit) return hit;
    }
  } catch {
    cfCache = null;
  }

  // Fetch forum channel metadata (tags), active threads, and archived public threads in parallel
  const [channelRes, activeRes, archivedRes] = await Promise.all([
    discordBotFetch<DiscordChannelResponse>(`/channels/${channelId}`, botToken),
    discordBotFetch<{ threads?: DiscordThread[] }>(`/guilds/${guildId}/threads/active`, botToken),
    discordBotFetch<{ threads?: DiscordThread[] }>(`/channels/${channelId}/threads/archived/public?limit=50`, botToken),
  ]);

  if (!channelRes.ok && !activeRes.ok && !archivedRes.ok) {
    const status = channelRes.status === 401 || channelRes.status === 403 ? channelRes.status : 502;
    return withCacheHeaders(
      jsonResponse(
        {
          ok: false,
          configured: true,
          channelId,
          fetchedAt: Date.now(),
          tags: [],
          items: [],
          status: channelRes.status,
          error: 'discord_api_error',
        } satisfies ApiPayload,
        status
      ),
      30,
      60
    );
  }

  const tagsMap = new Map<string, NormalizedTag>();
  const availableTags = Array.isArray(channelRes.data?.available_tags)
    ? channelRes.data!.available_tags!
    : [];
  const tagsList: NormalizedTag[] = [];
  for (const tag of availableTags) {
    if (!tag?.id || !tag?.name) continue;
    const normalized: NormalizedTag = {
      id: String(tag.id),
      name: String(tag.name).trim().slice(0, 60),
      emoji: typeof tag.emoji_name === 'string' ? tag.emoji_name.trim().slice(0, 16) : '',
      category: classifyTagName(tag.name),
    };
    tagsMap.set(normalized.id, normalized);
    tagsList.push(normalized);
  }

  // Merge active + archived threads belonging to this forum channel
  const threadMap = new Map<string, DiscordThread>();
  const activeThreads = Array.isArray(activeRes.data?.threads) ? activeRes.data!.threads! : [];
  for (const t of activeThreads) {
    if (t?.id && SNOWFLAKE_RE.test(t.id) && t.parent_id === channelId) {
      threadMap.set(t.id, t);
    }
  }
  const archivedThreads = Array.isArray(archivedRes.data?.threads) ? archivedRes.data!.threads! : [];
  for (const t of archivedThreads) {
    if (t?.id && SNOWFLAKE_RE.test(t.id) && (!t.parent_id || t.parent_id === channelId) && !threadMap.has(t.id)) {
      threadMap.set(t.id, t);
    }
  }

  // Sort newest first, cap to stay comfortably inside Cloudflare subrequest limits
  const threads = Array.from(threadMap.values())
    .sort((a, b) => {
      const ta = Date.parse(a.thread_metadata?.create_timestamp || '') || 0;
      const tb = Date.parse(b.thread_metadata?.create_timestamp || '') || 0;
      if (tb !== ta) return tb - ta;
      return String(b.id || '').localeCompare(String(a.id || ''));
    })
    .slice(0, MAX_THREADS_WITH_MESSAGES);

  // Fetch starter messages in controlled concurrent batches
  const starterMessages = new Map<string, DiscordMessage | null>();
  for (let i = 0; i < threads.length; i += MESSAGE_FETCH_CONCURRENCY) {
    const batch = threads.slice(i, i + MESSAGE_FETCH_CONCURRENCY);
    const results = await Promise.all(
      batch.map(async (thread) => {
        const id = thread.id!;
        const msgRes = await discordBotFetch<DiscordMessage>(`/channels/${id}/messages/${id}`, botToken, 6000);
        return { id, data: msgRes.ok ? msgRes.data : null };
      })
    );
    for (const r of results) {
      starterMessages.set(r.id, r.data);
    }
  }

  const items: NormalizedRequestItem[] = threads.map((thread) => {
    const id = thread.id!;
    const msg = starterMessages.get(id) ?? null;
    const authorName =
      msg?.member?.nick?.trim() ||
      msg?.author?.global_name?.trim() ||
      msg?.author?.username?.trim() ||
      'สมาชิก Discord';
    const appliedIds = Array.isArray(thread.applied_tags) ? thread.applied_tags : [];
    const resolvedTags = appliedIds
      .map((tagId) => tagsMap.get(String(tagId)))
      .filter((t): t is NormalizedTag => Boolean(t));
    const isNsfw = resolvedTags.some((t) => t.category === 'nsfw');
    const { reactionsCount, topReactions } = summarizeReactions(msg?.reactions);
    const createdAt = thread.thread_metadata?.create_timestamp || snowflakeToIso(id);

    return {
      id,
      title: String(thread.name || 'ไม่ระบุชื่อเกม').trim().slice(0, 120),
      authorName: authorName.slice(0, 60),
      authorAvatar: buildAuthorAvatar(msg?.author),
      imageUrl: extractFirstImageUrl(msg),
      excerpt: buildExcerpt(msg?.content),
      reactionsCount,
      topReactions,
      messageCount: Math.max(0, Math.floor(Number(thread.message_count) || 0)),
      tags: resolvedTags,
      isNsfw,
      threadUrl: `https://discord.com/channels/${guildId}/${id}`,
      createdAt,
    };
  });

  // Sort by reactions descending, then newest createdAt
  items.sort((a, b) => {
    if (b.reactionsCount !== a.reactionsCount) return b.reactionsCount - a.reactionsCount;
    return Date.parse(b.createdAt) - Date.parse(a.createdAt);
  });

  const payload: ApiPayload = {
    ok: true,
    configured: true,
    channelId,
    fetchedAt: Date.now(),
    tags: tagsList,
    items,
  };

  memoryCache = { key: cacheKeyStr, expiresAt: Date.now() + CACHE_TTL_MS, payload };

  const response = withCacheHeaders(jsonResponse(payload, 200), CACHE_TTL_SEC);
  if (cfCache) {
    try {
      await cfCache.put(edgeCacheReq, response.clone());
    } catch {
      // ignore cache API write failure
    }
  }
  return response;
}
