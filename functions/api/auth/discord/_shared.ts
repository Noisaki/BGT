export interface DiscordAuthEnv {
  DISCORD_CLIENT_SECRET?: string;
  FIREBASE_SERVICE_ACCOUNT?: string;
  DISCORD_CLIENT_ID?: string;
  SITE_URL?: string;
}

export interface PagesFunctionContext<Env = DiscordAuthEnv> {
  request: Request;
  env: Env;
}

export interface DiscordResolvedProfile {
  id: string;
  provider: 'discord';
  name: string;
  username: string;
  avatar: string;
  roles: string[];
  roleTier: number;
  roleName: string;
  roleShort: string;
  isVoteAdmin: boolean;
}

export interface ServiceAccountJson {
  type?: string;
  project_id: string;
  private_key: string;
  client_email: string;
}

export interface HandoffPayload {
  customToken: string;
  profile: DiscordResolvedProfile;
  exp: number;
}

export interface SessionCookiePayload {
  uid: string;
  accessToken: string;
  refreshToken?: string;
  expiresAt: number;
}

export const DEFAULT_SITE_ORIGIN = 'https://bgt-duz.pages.dev';
export const DEFAULT_DISCORD_CLIENT_ID = '1333105049286606950';
export const DISCORD_GUILD_ID = '561512623116386304';
export const DISCORD_SCOPE = 'identify guilds.members.read';
export const DISCORD_API = 'https://discord.com/api/v10';
export const VOTE_ADMIN_ROLE_ID = '1388417035842748506';
export const EXPECTED_FIREBASE_PROJECT_ID = 'bgt-temp';

export const COOKIE_OAUTH_STATE = 'bgt_dc_oauth_state';
export const COOKIE_HANDOFF = 'bgt_dc_handoff';
export const COOKIE_SESSION = 'bgt_dc_session';
export const COOKIE_PATH = '/api/auth/discord';

const ROLE_TIERS: { tier: number; id: string; name: string; short: string }[] = [
  { tier: 99, id: VOTE_ADMIN_ROLE_ID, name: '🌌👑 แอดมิน / ผู้แปล BGT', short: 'แอดมิน / ผู้แปล' },
  { tier: 4, id: '1548678245992628315', name: '👑 ผู้สนับสนุน VIP', short: 'ผู้สนับสนุน VIP' },
  { tier: 3, id: '1418677630202286253', name: '💖 ผู้สนับสนุน VIP', short: 'ผู้สนับสนุน VIP' },
  { tier: 2, id: '1484865657467043941', name: '📜 ผู้สนับสนุน VIP', short: 'ผู้สนับสนุน VIP' },
  { tier: 1, id: '1388418421959561220', name: '🦴 ผู้สนับสนุน VIP', short: 'ผู้สนับสนุน VIP' },
  { tier: -1, id: '1388418227524079841', name: '✨ สมาชิก BGT', short: 'สมาชิก BGT' },
  { tier: 0, id: '', name: '✨ สมาชิก BGT', short: 'สมาชิก BGT' },
];

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

export function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
}

export function base64UrlEncodeBytes(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlEncodeJson(obj: unknown): string {
  return base64UrlEncodeBytes(textEncoder.encode(JSON.stringify(obj)));
}

export function base64UrlDecodeBytes(input: string): Uint8Array {
  const normalized = input.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function generateRandomHex(byteLength = 32): string {
  const buf = new Uint8Array(byteLength);
  crypto.getRandomValues(buf);
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function timingSafeEqualStr(a: string, b: string): boolean {
  const ab = textEncoder.encode(a);
  const bb = textEncoder.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i += 1) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

export function parseCookies(cookieHeader: string | null): Record<string, string> {
  const map: Record<string, string> = {};
  if (!cookieHeader) return map;
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const rawVal = part.slice(idx + 1).trim();
    try {
      map[key] = decodeURIComponent(rawVal);
    } catch {
      map[key] = rawVal;
    }
  }
  return map;
}

export function buildCookie(
  name: string,
  value: string,
  opts: { maxAge: number; secure: boolean; path?: string; sameSite?: 'Lax' | 'Strict' | 'None' }
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    `Path=${opts.path || COOKIE_PATH}`,
    `Max-Age=${Math.max(0, Math.floor(opts.maxAge))}`,
    'HttpOnly',
    `SameSite=${opts.sameSite || 'Lax'}`,
  ];
  if (opts.secure) parts.push('Secure');
  return parts.join('; ');
}

export function clearCookie(name: string, secure: boolean, path: string = COOKIE_PATH): string {
  return buildCookie(name, '', { maxAge: 0, secure, path });
}

export function getAllowedOriginAndRedirect(request: Request, env: DiscordAuthEnv): {
  origin: string;
  redirectUri: string;
  isSecure: boolean;
} {
  let reqUrl: URL;
  try {
    reqUrl = new URL(request.url);
  } catch {
    return {
      origin: DEFAULT_SITE_ORIGIN,
      redirectUri: `${DEFAULT_SITE_ORIGIN}/api/auth/discord/callback`,
      isSecure: true,
    };
  }

  const configuredOrigin = (() => {
    if (!env.SITE_URL) return '';
    try {
      return new URL(env.SITE_URL).origin;
    } catch {
      return '';
    }
  })();

  const host = reqUrl.hostname.toLowerCase();
  const isLocalDev = host === 'localhost' || host === '127.0.0.1';
  const isOfficialPages = host === 'bgt-duz.pages.dev' || host.endsWith('.bgt-duz.pages.dev');
  const isConfiguredOrigin = Boolean(configuredOrigin && reqUrl.origin === configuredOrigin);

  const origin =
    isLocalDev || isOfficialPages || isConfiguredOrigin
      ? reqUrl.origin
      : configuredOrigin || DEFAULT_SITE_ORIGIN;

  return {
    origin,
    redirectUri: `${origin}/api/auth/discord/callback`,
    isSecure: origin.startsWith('https://'),
  };
}

export function isSameOriginRequest(request: Request, env: DiscordAuthEnv): boolean {
  const originHeader = request.headers.get('Origin');
  if (!originHeader) return false;
  const { origin } = getAllowedOriginAndRedirect(request, env);
  return originHeader === origin;
}

export function getDiscordClientId(env: DiscordAuthEnv): string {
  return (env.DISCORD_CLIENT_ID || DEFAULT_DISCORD_CLIENT_ID).trim();
}

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders?: HeadersInit
): Response {
  const headers = new Headers(extraHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(body), { status, headers });
}

export function redirectWithError(
  origin: string,
  errorCode: string,
  clearCookies: string[] = []
): Response {
  const safeCode = errorCode.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48) || 'auth_failed';
  const headers = new Headers({
    Location: `${origin}/?discord_error=${encodeURIComponent(safeCode)}`,
    'Cache-Control': 'no-store',
  });
  for (const c of clearCookies) {
    headers.append('Set-Cookie', c);
  }
  return new Response(null, { status: 302, headers });
}

async function deriveAesKey(secret: string, purpose: string): Promise<CryptoKey> {
  const material = textEncoder.encode(`${secret}:bgt-discord:${purpose}:v1`);
  const digest = await crypto.subtle.digest('SHA-256', toArrayBuffer(material));
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export async function encryptJsonCookie<T>(
  payload: T,
  secret: string,
  purpose: string
): Promise<string> {
  const key = await deriveAesKey(secret, purpose);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(iv);
  const plain = textEncoder.encode(JSON.stringify(payload));
  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: toArrayBuffer(iv) },
    key,
    toArrayBuffer(plain)
  );
  return `${base64UrlEncodeBytes(iv)}.${base64UrlEncodeBytes(new Uint8Array(cipherBuf))}`;
}

export async function decryptJsonCookie<T>(
  cookieVal: string | undefined,
  secret: string,
  purpose: string
): Promise<T | null> {
  if (!cookieVal) return null;
  const parts = cookieVal.split('.');
  if (parts.length !== 2) return null;
  try {
    const iv = base64UrlDecodeBytes(parts[0]);
    const cipher = base64UrlDecodeBytes(parts[1]);
    if (iv.length !== 12 || cipher.length === 0) return null;
    const key = await deriveAesKey(secret, purpose);
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: toArrayBuffer(iv) },
      key,
      toArrayBuffer(cipher)
    );
    return JSON.parse(textDecoder.decode(new Uint8Array(plainBuf))) as T;
  } catch {
    return null;
  }
}

export function parseServiceAccount(raw: string | undefined): ServiceAccountJson {
  if (!raw || !raw.trim()) {
    throw new Error('Missing FIREBASE_SERVICE_ACCOUNT');
  }
  const parsed = JSON.parse(raw) as Partial<ServiceAccountJson>;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid FIREBASE_SERVICE_ACCOUNT JSON');
  }
  if (!parsed.client_email || typeof parsed.client_email !== 'string') {
    throw new Error('Missing client_email in FIREBASE_SERVICE_ACCOUNT');
  }
  if (!parsed.private_key || typeof parsed.private_key !== 'string') {
    throw new Error('Missing private_key in FIREBASE_SERVICE_ACCOUNT');
  }
  if (!parsed.project_id || parsed.project_id !== EXPECTED_FIREBASE_PROJECT_ID) {
    throw new Error(`FIREBASE_SERVICE_ACCOUNT project_id mismatch (expected ${EXPECTED_FIREBASE_PROJECT_ID})`);
  }
  return {
    type: parsed.type,
    project_id: parsed.project_id,
    client_email: parsed.client_email,
    private_key: parsed.private_key.replace(/\\n/g, '\n'),
  };
}

function pemToDerBytes(pem: string): Uint8Array {
  const cleaned = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, '')
    .replace(/-----END PRIVATE KEY-----/g, '')
    .replace(/\s+/g, '');
  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function mintFirebaseCustomToken(
  serviceAccount: ServiceAccountJson,
  uid: string,
  claims: Record<string, unknown>
): Promise<string> {
  if (!uid || uid.length > 128) {
    throw new Error('Invalid Firebase UID');
  }
  const nowSec = Math.floor(Date.now() / 1000);
  const header = { alg: 'RS256', typ: 'JWT' };
  const payload = {
    iss: serviceAccount.client_email,
    sub: serviceAccount.client_email,
    aud: 'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit',
    iat: nowSec,
    exp: nowSec + 3600,
    uid,
    claims,
  };

  const signingInput = `${base64UrlEncodeJson(header)}.${base64UrlEncodeJson(payload)}`;
  const keyBytes = pemToDerBytes(serviceAccount.private_key);
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    toArrayBuffer(keyBytes),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );

  const signature = await crypto.subtle.sign(
    'RSASSA-PKCS1-v1_5',
    cryptoKey,
    toArrayBuffer(textEncoder.encode(signingInput))
  );

  return `${signingInput}.${base64UrlEncodeBytes(new Uint8Array(signature))}`;
}

function buildDiscordAvatarUrl(user: { id: string; avatar?: string | null }): string {
  const safeDigits = /^\d+$/.test(user.id || '') ? user.id : '0';
  if (user.avatar && /^[a-zA-Z0-9_]+$/.test(user.avatar) && safeDigits !== '0') {
    const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${safeDigits}/${user.avatar}.${ext}?size=256`;
  }
  const idx = (BigInt(safeDigits) >> 22n) % 6n;
  return `https://cdn.discordapp.com/embed/avatars/${idx.toString()}.png`;
}

function resolveRoleFromDiscordRoles(roles: string[]): {
  roleTier: number;
  roleName: string;
  roleShort: string;
  isVoteAdmin: boolean;
} {
  const isVoteAdmin = roles.includes(VOTE_ADMIN_ROLE_ID);
  for (const r of ROLE_TIERS) {
    if (r.id && roles.includes(r.id)) {
      return { roleTier: r.tier, roleName: r.name, roleShort: r.short, isVoteAdmin };
    }
  }
  return {
    roleTier: 0,
    roleName: '✨ สมาชิก BGT',
    roleShort: 'สมาชิก BGT',
    isVoteAdmin,
  };
}

export async function fetchDiscordUserAndRoles(accessToken: string): Promise<{
  profile: DiscordResolvedProfile | null;
  status: number;
}> {
  const headers = { Authorization: `Bearer ${accessToken}` };
  const userRes = await fetch(`${DISCORD_API}/users/@me`, { headers });
  if (userRes.status === 401) {
    return { profile: null, status: 401 };
  }
  if (!userRes.ok) {
    return { profile: null, status: userRes.status };
  }

  const user = (await userRes.json()) as {
    id?: string;
    username?: string;
    global_name?: string | null;
    avatar?: string | null;
  };
  if (!user.id || !/^\d{5,32}$/.test(user.id)) {
    return { profile: null, status: 500 };
  }

  let roles: string[] = [];
  let nick = '';
  try {
    const memRes = await fetch(`${DISCORD_API}/users/@me/guilds/${DISCORD_GUILD_ID}/member`, {
      headers,
    });
    if (memRes.ok) {
      const mem = (await memRes.json()) as { roles?: unknown; nick?: string | null };
      if (Array.isArray(mem.roles)) {
        roles = mem.roles.filter((r): r is string => typeof r === 'string' && /^\d+$/.test(r));
      }
      if (typeof mem.nick === 'string') {
        nick = mem.nick.slice(0, 64);
      }
    }
  } catch {
    // User may not be in guild yet or Discord rate-limited member lookup; default to tier 0
  }

  const resolved = resolveRoleFromDiscordRoles(roles);
  return {
    status: 200,
    profile: {
      id: user.id,
      provider: 'discord',
      name: nick || user.global_name || user.username || 'สมาชิก Discord',
      username: user.username || user.id,
      avatar: buildDiscordAvatarUrl({ id: user.id, avatar: user.avatar }),
      roles,
      ...resolved,
    },
  };
}

export const FIREBASE_ADMIN_UID = 'fXaNRuM6y8gaIEmd37bm4oHxcSe2';
const GOOGLE_SECURETOKEN_JWK_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
const JWK_CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

interface JwkEntry {
  kid?: string;
  kty?: string;
  alg?: string;
  n?: string;
  e?: string;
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

let cachedJwks: { expiresAt: number; keys: Map<string, CryptoKey> } | null = null;

async function getGoogleSecureTokenKeys(): Promise<Map<string, CryptoKey>> {
  if (cachedJwks && Date.now() < cachedJwks.expiresAt && cachedJwks.keys.size > 0) {
    return cachedJwks.keys;
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    const res = await fetch(GOOGLE_SECURETOKEN_JWK_URL, { signal: controller.signal });
    if (!res.ok) throw new Error('jwk_fetch_failed');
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

export async function verifyFirebaseAdminBearer(authHeader: string | null): Promise<{
  ok: boolean;
  status: number;
  error?: string;
}> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      ok: false,
      status: 401,
      error: 'กรุณาเข้าสู่ระบบด้วยบัญชีแอดมินก่อนดำเนินการ',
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
    return { ok: false, status: 403, error: 'บัญชีนี้ไม่มีสิทธิ์แอดมินสำหรับดำเนินการนี้' };
  }

  return { ok: true, status: 200 };
}
