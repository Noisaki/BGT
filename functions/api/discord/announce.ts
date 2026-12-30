import {
  DISCORD_API,
  DISCORD_GUILD_ID,
  EXPECTED_FIREBASE_PROJECT_ID,
  base64UrlDecodeBytes,
  isSameOriginRequest,
  jsonResponse,
  toArrayBuffer,
  type DiscordAuthEnv,
  type PagesFunctionContext,
} from '../auth/discord/_shared';

export interface DiscordAnnounceEnv extends DiscordAuthEnv {
  BGT_CORE_API_URL?: string;
  WEB_API_SECRET?: string;
  DISCORD_BOT_TOKEN?: string;
  DISCORD_ANNOUNCE_CHANNEL_ID?: string;
  DISCORD_GUILD_ID?: string;
}

const DEFAULT_ANNOUNCE_CHANNEL_ID = '1334788612763680849';
const DEFAULT_BGT_PROJECTS_URL = 'https://bgt-duz.pages.dev/#/projects';
const DEFAULT_BGT_LOGO_URL = 'https://bgt-duz.pages.dev/images/logo.png';
const DISCORD_BRAND_NAME = 'BGT • Ben the Game Translator';
const FIREBASE_ADMIN_UID = 'fXaNRuM6y8gaIEmd37bm4oHxcSe2';
const SNOWFLAKE_RE = /^\d{15,22}$/;
const HEX_COLOR_RE = /^#?([0-9a-f]{6})$/i;
const IMAGE_DATA_URI_RE = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=\s]+)$/i;
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // 4 MB decoded limit
const MAX_BODY_CHARS = 6_000_000; // Allow base64-encoded PNG up to ~4 MB
const GOOGLE_SECURETOKEN_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const DISCORD_FETCH_TIMEOUT_MS = 14_000;
const JWK_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

type AnnounceType =
  | 'news'
  | 'next_project'
  | 'new_project'
  | 'progress_update'
  | 'version_update'
  | 'released';

type MentionMode = 'none' | 'everyone' | 'here';

type ProjectStatusKey =
  | 'translating'
  | 'qc'
  | 'testing'
  | 'updating'
  | 'paused'
  | 'completed'
  | 'released'
  | 'updated';

const ANNOUNCE_TYPE_META: Record<
  AnnounceType,
  { titlePrefix: string; color: number }
> = {
  news: { titlePrefix: '📰 ข่าวสาร', color: 0x10b981 },
  next_project: { titlePrefix: '🎯 โปรเจกต์ต่อไป', color: 0x7c3aed },
  new_project: { titlePrefix: '🚀 เริ่มโปรเจกต์', color: 0x38bdf8 },
  progress_update: { titlePrefix: '📈 อัปเดตความคืบหน้า', color: 0xd4af37 },
  version_update: { titlePrefix: '📢 อัปเดตเวอร์ชัน', color: 0x7c3aed },
  released: { titlePrefix: '🎉 พร้อมเล่นแล้ว', color: 0x14532d },
};

const STATUS_META: Record<ProjectStatusKey, { label: string }> = {
  translating: { label: 'กำลังแปล' },
  qc: { label: 'กำลังตรวจทาน (QC)' },
  testing: { label: 'กำลังทดสอบบั๊ก' },
  updating: { label: 'กำลังอัปเดตเวอร์ชัน' },
  paused: { label: 'พักโปรเจกต์ชั่วคราว' },
  completed: { label: 'แปลเสร็จแล้ว' },
  released: { label: 'ปล่อยดาวน์โหลดแล้ว' },
  updated: { label: 'อัปเดตเสร็จแล้ว' },
};

interface JwkEntry {
  kid?: string;
  kty?: string;
  alg?: string;
  n?: string;
  e?: string;
}

let cachedJwks: { expiresAt: number; keys: Map<string, CryptoKey> } | null = null;
const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

function resolveAnnounceType(raw: unknown): AnnounceType {
  if (raw === 'news') return 'news';
  if (raw === 'next_project') return 'next_project';
  if (raw === 'new_project') return 'new_project';
  if (raw === 'progress_update') return 'progress_update';
  if (raw === 'version_update' || raw === 'update') return 'version_update';
  if (raw === 'released') return 'released';
  return 'new_project';
}

function resolveMentionMode(rawMention: unknown, rawPing: unknown): MentionMode {
  const val = rawMention ?? rawPing;
  if (val === 'everyone' || val === '@everyone') return 'everyone';
  if (val === 'here' || val === '@here') return 'here';
  return 'none';
}

function parseColorInt(raw: unknown, fallback: number): number {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const n = Math.floor(raw);
    if (n >= 0 && n <= 0xffffff) return n;
  }
  if (typeof raw === 'string') {
    const m = raw.trim().match(HEX_COLOR_RE);
    if (m) return parseInt(m[1], 16);
  }
  return fallback;
}

function isBlockedPrivateHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === 'localhost' ||
    h === '127.0.0.1' ||
    h === '0.0.0.0' ||
    h === '::1' ||
    h === '169.254.169.254' ||
    h.endsWith('.local') ||
    h.endsWith('.internal')
  ) {
    return true;
  }
  if (/^10\./.test(h) || /^192\.168\./.test(h) || /^172\.(1[6-9]|2\d|3[01])\./.test(h)) {
    return true;
  }
  return false;
}

function safeHttpsUrl(raw: unknown, maxLen = 800): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    if (isBlockedPrivateHost(parsed.hostname)) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function parseImageDataUri(raw: unknown): {
  bytes: Uint8Array;
  mime: string;
  ext: string;
  dataUri: string;
} | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  const match = trimmed.match(IMAGE_DATA_URI_RE);
  if (!match) return null;
  const sub = match[1].toLowerCase() === 'jpg' ? 'jpeg' : match[1].toLowerCase();
  const b64 = match[2].replace(/\s+/g, '');
  try {
    const binary = atob(b64);
    if (binary.length === 0 || binary.length > MAX_IMAGE_BYTES) return null;
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return {
      bytes,
      mime: `image/${sub}`,
      ext: sub === 'jpeg' ? 'jpg' : sub,
      dataUri: `data:image/${sub};base64,${b64}`,
    };
  } catch {
    return null;
  }
}

function buildProgressBar(progress: number): string {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const filledCount = Math.round(clamped / 10);
  return `${'▰'.repeat(filledCount)}${'▱'.repeat(10 - filledCount)}`;
}

async function getGoogleSecureTokenKeys(): Promise<Map<string, CryptoKey>> {
  if (cachedJwks && Date.now() < cachedJwks.expiresAt && cachedJwks.keys.size > 0) {
    return cachedJwks.keys;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(GOOGLE_SECURETOKEN_JWK_URL, { signal: controller.signal });
    if (!res.ok) throw new Error(`JWK fetch failed: ${res.status}`);
    const data = (await res.json()) as { keys?: JwkEntry[] };
    const map = new Map<string, CryptoKey>();
    for (const jwk of data.keys || []) {
      if (!jwk.kid || jwk.kty !== 'RSA' || !jwk.n || !jwk.e) continue;
      const cryptoKey = await crypto.subtle.importKey(
        'jwk',
        { kty: 'RSA', n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
        { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
        false,
        ['verify']
      );
      map.set(jwk.kid, cryptoKey);
    }
    if (map.size > 0) {
      cachedJwks = { expiresAt: Date.now() + JWK_CACHE_TTL_MS, keys: map };
    }
    return map;
  } finally {
    clearTimeout(timer);
  }
}

interface VerifiedTokenPayload {
  sub?: string;
  iss?: string;
  aud?: string;
  exp?: number;
  iat?: number;
  admin?: unknown;
  voteAdmin?: unknown;
}

async function verifyFirebaseAdminBearer(authHeader: string | null): Promise<{
  ok: boolean;
  status: number;
  error?: string;
}> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'กรุณาเข้าสู่ระบบด้วยบัญชีแอดมินก่อนส่งประกาศลง Discord',
    };
  }
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 3 || token.length > 8192) {
    return { ok: false, status: 401, error: 'โทเค็นยืนยันตัวตนไม่ถูกต้อง' };
  }

  let header: { alg?: string; kid?: string };
  let payload: VerifiedTokenPayload;
  try {
    header = JSON.parse(textDecoder.decode(base64UrlDecodeBytes(parts[0]))) as typeof header;
    payload = JSON.parse(textDecoder.decode(base64UrlDecodeBytes(parts[1]))) as VerifiedTokenPayload;
  } catch {
    return { ok: false, status: 401, error: 'รูปแบบโทเค็นไม่ถูกต้อง' };
  }

  if (header.alg !== 'RS256' || !header.kid || typeof header.kid !== 'string') {
    return { ok: false, status: 401, error: 'ลายเซ็นโทเค็นไม่รองรับ' };
  }

  let jwkMap: Map<string, CryptoKey>;
  try {
    jwkMap = await getGoogleSecureTokenKeys();
  } catch {
    return {
      ok: false,
      status: 503,
      error: 'ไม่สามารถตรวจสอบสิทธิ์กับระบบยืนยันตัวตนได้ชั่วคราว กรุณาลองใหม่อีกครั้ง',
    };
  }

  let key = jwkMap.get(header.kid);
  if (!key) {
    cachedJwks = null;
    try {
      jwkMap = await getGoogleSecureTokenKeys();
      key = jwkMap.get(header.kid);
    } catch {
      key = undefined;
    }
  }
  if (!key) {
    return { ok: false, status: 401, error: 'ไม่พบคีย์ตรวจสอบโทเค็น กรุณาออกจากระบบแล้วเข้าใหม่' };
  }

  let sigValid = false;
  try {
    const signingInput = textEncoder.encode(`${parts[0]}.${parts[1]}`);
    const signature = base64UrlDecodeBytes(parts[2]);
    sigValid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      toArrayBuffer(signature),
      toArrayBuffer(signingInput)
    );
  } catch {
    sigValid = false;
  }
  if (!sigValid) {
    return { ok: false, status: 401, error: 'โทเค็นยืนยันตัวตนไม่ถูกต้องหรือถูกแก้ไข' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIss = `https://securetoken.google.com/${EXPECTED_FIREBASE_PROJECT_ID}`;
  if (
    payload.iss !== expectedIss ||
    payload.aud !== EXPECTED_FIREBASE_PROJECT_ID ||
    typeof payload.sub !== 'string' ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 120
  ) {
    return { ok: false, status: 401, error: 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่อีกครั้ง' };
  }

  const isAdmin =
    payload.admin === true ||
    payload.voteAdmin === true ||
    payload.sub === FIREBASE_ADMIN_UID;
  if (!isAdmin) {
    return { ok: false, status: 403, error: 'บัญชีนี้ไม่มีสิทธิ์แอดมินสำหรับส่งประกาศลง Discord' };
  }

  return { ok: true, status: 200 };
}

export async function onRequestPost(
  context: PagesFunctionContext<DiscordAnnounceEnv>
): Promise<Response> {
  const { request, env } = context;

  // Same-origin CSRF check
  if (!isSameOriginRequest(request, env)) {
    return jsonResponse({ ok: false, error: 'ไม่อนุญาตให้ส่งคำขอจากเว็บไซต์ภายนอก' }, 403);
  }

  // Verify Firebase Admin Bearer token cryptographically
  const authCheck = await verifyFirebaseAdminBearer(request.headers.get('Authorization'));
  if (!authCheck.ok) {
    return jsonResponse({ ok: false, error: authCheck.error || 'ไม่มีสิทธิ์ใช้งาน' }, authCheck.status);
  }

  const rawBodyText = await request.text();
  if (!rawBodyText || rawBodyText.length > MAX_BODY_CHARS) {
    return jsonResponse({ ok: false, error: 'ข้อมูลคำขอไม่ถูกต้องหรือมีขนาดใหญ่เกินไป' }, 400);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBodyText);
    if (!parsed || typeof parsed !== 'object') throw new Error('Invalid JSON');
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'รูปแบบข้อมูล JSON ไม่ถูกต้อง' }, 400);
  }

  const requestedChannel =
    typeof body.channelId === 'string' && body.channelId.trim()
      ? body.channelId.trim()
      : (env.DISCORD_ANNOUNCE_CHANNEL_ID || DEFAULT_ANNOUNCE_CHANNEL_ID).trim();

  if (!SNOWFLAKE_RE.test(requestedChannel)) {
    return jsonResponse(
      { ok: false, error: 'กรุณาเลือกห้อง Discord ที่มี Channel ID ถูกต้อง (ตัวเลข 15–22 หลัก)' },
      400
    );
  }

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 256) : '';
  if (!title) {
    return jsonResponse({ ok: false, error: 'กรุณาระบุหัวข้อประกาศก่อนส่งครับ' }, 400);
  }

  const announceType = resolveAnnounceType(body.type);
  const typeMeta = ANNOUNCE_TYPE_META[announceType];
  const colorInt = parseColorInt(body.color, typeMeta.color);
  const mentionMode = resolveMentionMode(body.mention, body.ping);

  const rawStatus = typeof body.status === 'string' ? body.status.trim() : 'translating';
  const statusKey: ProjectStatusKey =
    rawStatus in STATUS_META ? (rawStatus as ProjectStatusKey) : 'translating';
  const statusMeta = STATUS_META[statusKey];

  const rawProgress = Number(body.progress);
  const progress = Number.isFinite(rawProgress)
    ? Math.max(0, Math.min(100, Math.round(rawProgress)))
    : 0;

  const customDesc =
    typeof body.description === 'string' ? body.description.trim().slice(0, 4000) : '';
  const fallbackNote = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) : '';
  const rawVersion = typeof body.version === 'string' ? body.version.trim().slice(0, 32) : '';
  const progressBar = buildProgressBar(progress);
  const finalDescription =
    customDesc ||
    (announceType === 'news'
      ? (fallbackNote || `ข่าวสารและอัปเดตล่าสุดจากทีมแปล BGT: **${title}**`).slice(0, 4096)
      : [fallbackNote, `**ความคืบหน้า**\n\`${progressBar}\` **${progress}%**`]
          .filter(Boolean)
          .join('\n\n')
          .slice(0, 4096));

  const rawCover = typeof body.imageUrl === 'string' && body.imageUrl.trim()
    ? body.imageUrl.trim()
    : typeof body.coverUrl === 'string'
      ? body.coverUrl.trim()
      : '';
  const safeImageUrl = safeHttpsUrl(rawCover, 800);
  if (rawCover && !safeImageUrl) {
    return jsonResponse(
      { ok: false, error: 'ลิงก์รูปภาพสำหรับ Discord ต้องขึ้นต้นด้วย https:// เท่านั้น' },
      400
    );
  }

  const parsedImageData = body.imageBase64 ? parseImageDataUri(body.imageBase64) : null;
  if (body.imageBase64 && !parsedImageData) {
    return jsonResponse(
      { ok: false, error: 'ไฟล์ภาพแนบไม่ถูกต้องหรือมีขนาดเกิน 4 MB (รองรับ PNG / JPEG / WebP)' },
      400
    );
  }

  const safeLinkUrl = safeHttpsUrl(body.linkUrl, 500);
  const safeBgtUrl = safeHttpsUrl(body.bgtUrl, 500) || DEFAULT_BGT_PROJECTS_URL;
  const guildId = (env.DISCORD_GUILD_ID || DISCORD_GUILD_ID).trim();

  // Preferred path: forward server-to-server to BGT-Core bot on Wispbyte (WEB_API_SECRET stays server-side)
  const bgtCoreUrl = safeHttpsUrl(env.BGT_CORE_API_URL, 300).replace(/\/+$/, '');
  const webApiSecret = (env.WEB_API_SECRET || '').trim();
  if (bgtCoreUrl && webApiSecret) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), DISCORD_FETCH_TIMEOUT_MS);
    try {
      const botRes = await fetch(`${bgtCoreUrl}/api/post-discord`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': webApiSecret,
        },
        body: JSON.stringify({
          type: announceType,
          channelId: requestedChannel,
          title,
          description: finalDescription,
          color: `#${colorInt.toString(16).padStart(6, '0').toUpperCase()}`,
          mention: mentionMode,
          imageUrl: parsedImageData ? '' : safeImageUrl,
          imageBase64: parsedImageData ? parsedImageData.dataUri : '',
          linkUrl: safeLinkUrl,
          bgtUrl: safeBgtUrl,
        }),
        signal: controller.signal,
      });

      interface BgtCorePostResponse {
        ok?: boolean;
        messageId?: string;
        channelId?: string;
        messageUrl?: string;
        error?: string;
      }
      let botJson: BgtCorePostResponse | null = null;
      try {
        botJson = (await botRes.json()) as BgtCorePostResponse;
      } catch {
        botJson = null;
      }

      if (!botRes.ok || !botJson?.ok) {
        return jsonResponse(
          {
            ok: false,
            error: botJson?.error || `BGT-Core ปฏิเสธคำขอ (HTTP ${botRes.status})`,
          },
          502
        );
      }

      const msgId = botJson.messageId || '';
      const msgUrl =
        safeHttpsUrl(botJson.messageUrl, 300) ||
        (msgId ? `https://discord.com/channels/${guildId}/${requestedChannel}/${msgId}` : '');

      return jsonResponse({
        ok: true,
        via: 'bgt-core',
        channelId: requestedChannel,
        messageId: msgId,
        messageUrl: msgUrl,
        message: 'โพสต์ลง Discord ผ่านบอท BGT-Core สำเร็จแล้ว!',
      });
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return jsonResponse(
        {
          ok: false,
          error: isAbort
            ? 'เชื่อมต่อบอท BGT-Core หมดเวลา กรุณาลองอีกครั้ง'
            : 'ไม่สามารถเชื่อมต่อบอท BGT-Core ได้ (ตรวจสอบ BGT_CORE_API_URL)',
        },
        504
      );
    } finally {
      clearTimeout(timer);
    }
  }

  // Fallback path: post directly via Discord REST API when DISCORD_BOT_TOKEN is configured
  const botToken = (env.DISCORD_BOT_TOKEN || '').trim();
  if (!botToken) {
    return jsonResponse(
      {
        ok: false,
        error:
          'ยังไม่ได้ตั้งค่า BGT_CORE_API_URL + WEB_API_SECRET หรือ DISCORD_BOT_TOKEN บน Cloudflare Pages',
      },
      503
    );
  }

  const rawGenre = typeof body.genre === 'string' ? body.genre.trim().slice(0, 60) : '';
  const categoryLabel =
    rawGenre ||
    (announceType === 'news'
      ? 'ข่าวสารทีมแปล'
      : announceType === 'next_project'
        ? 'โปรเจกต์ต่อไป'
        : announceType === 'version_update'
          ? 'ประกาศโปรเจกต์'
          : 'Visual Novel');

  const safeFooterIconUrl = safeHttpsUrl(DEFAULT_BGT_LOGO_URL, 500);
  const footer: Record<string, string> = { text: DISCORD_BRAND_NAME };
  if (safeFooterIconUrl) footer.icon_url = safeFooterIconUrl;

  const embedFields: Record<string, unknown>[] =
    announceType === 'news'
      ? [{ name: '🏷️ หมวดหมู่', value: categoryLabel, inline: true }]
      : [
          { name: '📌 สถานะ', value: statusMeta.label, inline: true },
          { name: '🏷️ ประเภท', value: categoryLabel, inline: true },
          ...(rawVersion ? [{ name: '🧩 เวอร์ชัน', value: rawVersion, inline: true }] : []),
        ];

  const embed: Record<string, unknown> = {
    author: { name: DISCORD_BRAND_NAME },
    title: title.slice(0, 256),
    description: finalDescription,
    color: colorInt,
    url: safeLinkUrl || safeBgtUrl,
    fields: embedFields,
    footer,
    timestamp: new Date().toISOString(),
  };

  if (parsedImageData) {
    embed.image = { url: `attachment://bgt-progress.${parsedImageData.ext}` };
  } else if (safeImageUrl) {
    embed.image = { url: safeImageUrl };
  }

  const linkButtons: Record<string, unknown>[] = [
    {
      type: 2,
      style: 5,
      label: 'เปิดหน้าเว็บ BGT',
      emoji: { name: '🌐' },
      url: safeBgtUrl,
    },
  ];
  if (safeLinkUrl && safeLinkUrl !== safeBgtUrl) {
    linkButtons.push({
      type: 2,
      style: 5,
      label: 'หน้าเกม / ดาวน์โหลด',
      emoji: { name: '📥' },
      url: safeLinkUrl,
    });
  }

  const messagePayload: Record<string, unknown> = {
    embeds: [embed],
    components: [{ type: 1, components: linkButtons }],
    allowed_mentions: {
      parse: mentionMode === 'everyone' || mentionMode === 'here' ? ['everyone'] : [],
    },
  };
  if (mentionMode === 'everyone') messagePayload.content = '@everyone';
  if (mentionMode === 'here') messagePayload.content = '@here';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DISCORD_FETCH_TIMEOUT_MS);
  try {
    let fetchInit: RequestInit;
    if (parsedImageData) {
      const form = new FormData();
      form.append('payload_json', JSON.stringify(messagePayload));
      form.append(
        'files[0]',
        new Blob([toArrayBuffer(parsedImageData.bytes)], { type: parsedImageData.mime }),
        `bgt-progress.${parsedImageData.ext}`
      );
      fetchInit = {
        method: 'POST',
        headers: {
          Authorization: `Bot ${botToken}`,
          'User-Agent': 'BGT-Announcer/1.0 (+https://bgt-duz.pages.dev)',
        },
        body: form,
        signal: controller.signal,
      };
    } else {
      fetchInit = {
        method: 'POST',
        headers: {
          Authorization: `Bot ${botToken}`,
          'Content-Type': 'application/json',
          'User-Agent': 'BGT-Announcer/1.0 (+https://bgt-duz.pages.dev)',
        },
        body: JSON.stringify(messagePayload),
        signal: controller.signal,
      };
    }

    const discordRes = await fetch(`${DISCORD_API}/channels/${requestedChannel}/messages`, fetchInit);
    if (!discordRes.ok) {
      if (discordRes.status === 401) {
        return jsonResponse({ ok: false, error: 'DISCORD_BOT_TOKEN ไม่ถูกต้องหรือหมดอายุ' }, 502);
      }
      if (discordRes.status === 403) {
        return jsonResponse(
          { ok: false, error: 'บอท BGT-Core ไม่มีสิทธิ์ส่งข้อความ/แนบไฟล์ในห้องนี้' },
          502
        );
      }
      if (discordRes.status === 404) {
        return jsonResponse(
          { ok: false, error: `ไม่พบห้อง Discord (ID: ${requestedChannel})` },
          502
        );
      }
      if (discordRes.status === 429) {
        return jsonResponse({ ok: false, error: 'ส่งข้อความถี่เกินไป (Rate Limit) กรุณารอสักครู่' }, 429);
      }
      return jsonResponse(
        { ok: false, error: `ส่งประกาศลง Discord ไม่สำเร็จ (HTTP ${discordRes.status})` },
        502
      );
    }

    const created = (await discordRes.json()) as { id?: string };
    const messageId = created.id || '';
    const messageUrl = messageId
      ? `https://discord.com/channels/${guildId}/${requestedChannel}/${messageId}`
      : '';

    return jsonResponse({
      ok: true,
      via: 'discord-api',
      messageId,
      channelId: requestedChannel,
      messageUrl,
      message: 'ประกาศลง Discord สำเร็จแล้ว!',
    });
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return jsonResponse(
      {
        ok: false,
        error: isAbort
          ? 'เชื่อมต่อ Discord หมดเวลา กรุณาลองกดส่งใหม่อีกครั้ง'
          : 'เกิดข้อผิดพลาดระหว่างเชื่อมต่อ Discord API',
      },
      504
    );
  } finally {
    clearTimeout(timer);
  }
}

export async function onRequestGet(): Promise<Response> {
  return jsonResponse({ ok: false, error: 'รองรับเฉพาะคำขอแบบ POST เท่านั้น' }, 405);
}
