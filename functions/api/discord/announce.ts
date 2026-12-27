import {
  DISCORD_API,
  EXPECTED_FIREBASE_PROJECT_ID,
  base64UrlDecodeBytes,
  isSameOriginRequest,
  jsonResponse,
  toArrayBuffer,
  type DiscordAuthEnv,
  type PagesFunctionContext,
} from '../auth/discord/_shared';

export interface DiscordAnnounceEnv extends DiscordAuthEnv {
  DISCORD_BOT_TOKEN?: string;
  DISCORD_ANNOUNCE_CHANNEL_ID?: string;
}

const DEFAULT_ANNOUNCE_CHANNEL_ID = '1334788612763680849';
const DEFAULT_BGT_PROJECTS_URL = 'https://bgt-duz.pages.dev/#/projects';
const FIREBASE_ADMIN_UID = 'fXaNRuM6y8gaIEmd37bm4oHxcSe2';
const SNOWFLAKE_RE = /^\d{15,22}$/;
const GOOGLE_SECURETOKEN_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const DISCORD_FETCH_TIMEOUT_MS = 10_000;
const JWK_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

type AnnounceType = 'next_project' | 'update';
type ProjectStatusKey =
  | 'translating'
  | 'qc'
  | 'testing'
  | 'updating'
  | 'paused'
  | 'completed'
  | 'released'
  | 'updated';

interface StatusEmbedMeta {
  label: string;
  color: number;
  barFill: string;
}

const STATUS_META: Record<ProjectStatusKey, StatusEmbedMeta> = {
  translating: { label: 'กำลังแปล', color: 0x38bdf8, barFill: '🟦' },
  qc: { label: 'กำลังตรวจทาน (QC)', color: 0xf59e0b, barFill: '🟨' },
  testing: { label: 'กำลังทดสอบบั๊ก', color: 0xf59e0b, barFill: '🟨' },
  updating: { label: 'กำลังอัปเดตเวอร์ชัน', color: 0xa855f7, barFill: '🟪' },
  paused: { label: 'พักโปรเจกต์ชั่วคราว', color: 0x64748b, barFill: '⬜' },
  completed: { label: 'แปลเสร็จแล้ว', color: 0x10b981, barFill: '🟩' },
  released: { label: 'ปล่อยดาวน์โหลดแล้ว', color: 0x10b981, barFill: '🟩' },
  updated: { label: 'อัปเดตเสร็จแล้ว', color: 0x10b981, barFill: '🟩' },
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

function safeHttpsUrl(raw: unknown, maxLen = 500): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim().slice(0, maxLen);
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return '';
    if (parsed.username || parsed.password) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

function buildProgressBar(progress: number, fillChar: string): string {
  const clamped = Math.max(0, Math.min(100, Math.round(progress)));
  const filledCount = Math.round(clamped / 10);
  return `${fillChar.repeat(filledCount)}${'⬛'.repeat(10 - filledCount)}`;
}

async function getGoogleSecureTokenKeys(): Promise<Map<string, CryptoKey>> {
  if (cachedJwks && Date.now() < cachedJwks.expiresAt && cachedJwks.keys.size > 0) {
    return cachedJwks.keys;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(GOOGLE_SECURETOKEN_JWK_URL, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`JWK fetch failed: ${res.status}`);
    }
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
  [key: string]: unknown;
}

async function verifyFirebaseAdminBearer(authHeader: string | null): Promise<{
  ok: boolean;
  status: number;
  error?: string;
  uid?: string;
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
    // Key may have rotated; force-refresh cache once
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

  return { ok: true, status: 200, uid: payload.sub };
}

export async function onRequestPost(
  context: PagesFunctionContext<DiscordAnnounceEnv>
): Promise<Response> {
  const { request, env } = context;

  // Same-origin CSRF protection
  if (!isSameOriginRequest(request, env)) {
    return jsonResponse({ ok: false, error: 'ไม่อนุญาตให้ส่งคำขอจากเว็บไซต์ภายนอก' }, 403);
  }

  // Verify admin identity cryptographically via Firebase ID Token
  const authCheck = await verifyFirebaseAdminBearer(request.headers.get('Authorization'));
  if (!authCheck.ok) {
    return jsonResponse({ ok: false, error: authCheck.error || 'ไม่มีสิทธิ์ใช้งาน' }, authCheck.status);
  }

  const botToken = (env.DISCORD_BOT_TOKEN || '').trim();
  if (!botToken) {
    return jsonResponse(
      {
        ok: false,
        error: 'ยังไม่ได้ตั้งค่า DISCORD_BOT_TOKEN บน Cloudflare Pages กรุณาเพิ่ม Secret ก่อนส่งประกาศ',
      },
      503
    );
  }

  const channelId = (env.DISCORD_ANNOUNCE_CHANNEL_ID || DEFAULT_ANNOUNCE_CHANNEL_ID).trim();
  if (!SNOWFLAKE_RE.test(channelId)) {
    return jsonResponse(
      { ok: false, error: 'ค่า DISCORD_ANNOUNCE_CHANNEL_ID ไม่ถูกต้อง' },
      500
    );
  }

  const rawBodyText = await request.text();
  if (!rawBodyText || rawBodyText.length > 16_384) {
    return jsonResponse({ ok: false, error: 'ข้อมูลคำขอไม่ถูกต้องหรือมีขนาดใหญ่เกินไป' }, 400);
  }

  let body: Record<string, unknown>;
  try {
    const parsed = JSON.parse(rawBodyText);
    if (!parsed || typeof parsed !== 'object') {
      throw new Error('Invalid JSON');
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return jsonResponse({ ok: false, error: 'รูปแบบข้อมูล JSON ไม่ถูกต้อง' }, 400);
  }

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
  if (!title) {
    return jsonResponse({ ok: false, error: 'กรุณาระบุชื่อโปรเจกต์ก่อนส่งประกาศ' }, 400);
  }

  const announceType: AnnounceType =
    body.type === 'update' ? 'update' : 'next_project';
  const rawStatus = typeof body.status === 'string' ? body.status.trim() : 'translating';
  const statusKey: ProjectStatusKey =
    rawStatus in STATUS_META ? (rawStatus as ProjectStatusKey) : 'translating';
  const statusMeta = STATUS_META[statusKey];

  const rawProgress = Number(body.progress);
  const progress = Number.isFinite(rawProgress)
    ? Math.max(0, Math.min(100, Math.round(rawProgress)))
    : 0;

  const note = typeof body.note === 'string' ? body.note.trim().slice(0, 1000) : '';
  const rawCover = typeof body.coverUrl === 'string' ? body.coverUrl.trim() : '';
  const safeCoverUrl = safeHttpsUrl(rawCover, 800);
  if (rawCover && !safeCoverUrl) {
    return jsonResponse(
      {
        ok: false,
        error: 'รูปปกสำหรับ Discord Embed ต้องเป็นลิงก์ https:// สาธารณะเท่านั้น (ไม่รองรับ data: หรือ path ในเครื่อง)',
      },
      400
    );
  }

  const rawLink = typeof body.linkUrl === 'string' ? body.linkUrl.trim() : '';
  const safeLinkUrl = safeHttpsUrl(rawLink, 500);
  if (rawLink && !safeLinkUrl) {
    return jsonResponse(
      { ok: false, error: 'ลิงก์หน้าเกม/ดาวน์โหลดต้องขึ้นต้นด้วย https:// เท่านั้น' },
      400
    );
  }

  const safeBgtUrl = safeHttpsUrl(body.bgtUrl, 500) || DEFAULT_BGT_PROJECTS_URL;
  const embedTitle =
    announceType === 'update'
      ? `📢 อัปเดตม็อดภาษาไทย: ${title}`
      : `🚀 โปรเจกต์ต่อไป: ${title}`;

  const progressBar = buildProgressBar(progress, statusMeta.barFill);
  const descriptionParts: string[] = [];
  if (note) {
    descriptionParts.push(note);
  }
  descriptionParts.push(`**ความคืบหน้า**\n${progressBar} **${progress}%**`);

  const linkItems: string[] = [`[🌐 เปิดหน้าเว็บ BGT](${safeBgtUrl})`];
  if (safeLinkUrl && safeLinkUrl !== safeBgtUrl) {
    const isItch = (() => {
      try {
        const h = new URL(safeLinkUrl).hostname.toLowerCase();
        return h === 'itch.io' || h.endsWith('.itch.io');
      } catch {
        return false;
      }
    })();
    linkItems.push(
      isItch
        ? `[🎮 หน้าเกมบน itch.io](${safeLinkUrl})`
        : `[📥 ลิงก์เกม / ดาวน์โหลด](${safeLinkUrl})`
    );
  }

  const embed: Record<string, unknown> = {
    title: embedTitle.slice(0, 256),
    description: descriptionParts.join('\n\n').slice(0, 4096),
    color: statusMeta.color,
    url: safeLinkUrl || safeBgtUrl,
    fields: [
      { name: '📌 สถานะ', value: statusMeta.label, inline: true },
      { name: '📊 ความคืบหน้า', value: `${progress}%`, inline: true },
      { name: '🔗 ลิงก์ที่เกี่ยวข้อง', value: linkItems.join(' • '), inline: false },
    ],
    footer: { text: 'BGT • Ben the Game Translator' },
    timestamp: new Date().toISOString(),
  };

  if (safeCoverUrl) {
    embed.image = { url: safeCoverUrl };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), DISCORD_FETCH_TIMEOUT_MS);
  try {
    const discordRes = await fetch(`${DISCORD_API}/channels/${channelId}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${botToken}`,
        'Content-Type': 'application/json',
        'User-Agent': 'BGT-Announcer/1.0 (+https://bgt-duz.pages.dev)',
      },
      body: JSON.stringify({
        embeds: [embed],
        allowed_mentions: { parse: [] },
      }),
      signal: controller.signal,
    });

    if (!discordRes.ok) {
      if (discordRes.status === 401) {
        return jsonResponse(
          { ok: false, error: 'DISCORD_BOT_TOKEN ไม่ถูกต้องหรือหมดอายุ กรุณาตรวจสอบบน Cloudflare Pages' },
          502
        );
      }
      if (discordRes.status === 403) {
        return jsonResponse(
          { ok: false, error: 'บอท BGT ไม่มีสิทธิ์ส่งข้อความหรือแนบ Embed ในห้องประกาศนี้ (กรุณาเช็กสิทธิ์ Send Messages & Embed Links)' },
          502
        );
      }
      if (discordRes.status === 404) {
        return jsonResponse(
          { ok: false, error: `ไม่พบห้องประกาศ Discord (ID: ${channelId}) กรุณาตรวจสอบว่าบอทอยู่ในเซิร์ฟเวอร์` },
          502
        );
      }
      if (discordRes.status === 429) {
        return jsonResponse(
          { ok: false, error: 'ส่งประกาศถี่เกินไป (Discord Rate Limit) กรุณารอสักครู่แล้วลองใหม่อีกครั้ง' },
          429
        );
      }
      return jsonResponse(
        { ok: false, error: `ส่งประกาศลง Discord ไม่สำเร็จ (HTTP ${discordRes.status})` },
        502
      );
    }

    const created = (await discordRes.json()) as { id?: string };
    return jsonResponse({
      ok: true,
      messageId: created.id || '',
      channelId,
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
