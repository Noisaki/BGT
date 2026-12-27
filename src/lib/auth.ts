import {
  FacebookAuthProvider,
  GoogleAuthProvider,
  getRedirectResult,
  signInWithCustomToken,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  type User,
} from 'firebase/auth';
import {
  DISCORD_API,
  DISCORD_CLIENT_ID,
  DISCORD_GUILD_ID,
  DISCORD_REDIRECT_URI,
  DISCORD_SCOPE,
  ROLE_TIERS,
  STORAGE_KEYS,
  VOTE_ADMIN_ROLE_ID,
} from './constants';
import { auth } from './firebase';
import type { CurrentUser } from './types';

function makeRandomState(): string {
  try {
    const arr = new Uint8Array(16);
    crypto.getRandomValues(arr);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return `${Date.now()}_${Math.random().toString(36).slice(2)}`;
  }
}

function mapFirebaseUser(u: User, forcedProvider?: 'google' | 'facebook'): CurrentUser {
  const providerId = u.providerData?.[0]?.providerId || '';
  const isFb = forcedProvider === 'facebook' || (!forcedProvider && providerId.includes('facebook'));
  const rawFbId = isFb ? u.providerData?.[0]?.uid : '';
  const safeFbId = rawFbId && /^\d+$/.test(rawFbId) ? rawFbId : '';
  // Never append OAuth access tokens to public avatar URLs stored in Firebase RTDB
  const avatar = u.photoURL || (safeFbId ? `https://graph.facebook.com/${safeFbId}/picture?type=large` : '');
  return {
    id: `${isFb ? 'fb' : 'g'}_${u.uid}`,
    provider: isFb ? 'facebook' : 'google',
    name: u.displayName || (isFb ? 'สมาชิก Facebook' : 'สมาชิก Google'),
    avatar,
    roleTier: 0,
    roleName: '✨ สมาชิกชุมชน BGT',
    roleShort: 'สมาชิกชุมชน BGT',
    isVoteAdmin: false,
  };
}

export function formatFirebaseAuthErrorTH(err: unknown, providerLabel: string): string {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/unauthorized-domain':
      return `โดเมน "${host}" ยังไม่ได้อนุญาตใน Firebase Console — ไปที่ Authentication > Settings > Authorized domains แล้วเพิ่มโดเมนนี้ครับ`;
    case 'auth/operation-not-allowed':
      return `ยังไม่ได้เปิดใช้งานการล็อกอิน ${providerLabel} ใน Firebase Console (Authentication > Sign-in method)`;
    case 'auth/popup-closed-by-user':
      return `ปิดหน้าต่างล็อกอิน ${providerLabel} ก่อนเสร็จสิ้น กรุณาลองใหม่อีกครั้ง`;
    case 'auth/cancelled-popup-request':
      return `มีคำขอล็อกอิน ${providerLabel} ซ้อนกัน กรุณากดลองใหม่อีกครั้ง`;
    case 'auth/popup-blocked':
      return `เบราว์เซอร์บล็อกหน้าต่างป๊อปอัพของ ${providerLabel} กำลังเปลี่ยนไปใช้โหมดรีไดเรกต์แทน...`;
    case 'auth/account-exists-with-different-credential':
      return `อีเมลนี้เคยเข้าสู่ระบบด้วยช่องทางอื่นแล้ว กรุณาใช้ช่องทางเดิมที่เคยสมัครไว้ครับ`;
    case 'auth/network-request-failed':
      return `เชื่อมต่อเครือข่ายไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่`;
    case 'auth/internal-error':
    case 'auth/web-storage-unsupported':
      return `เบราว์เซอร์นี้บล็อกคุกกี้/ป๊อปอัพ (เช่น เปิดผ่านแอป Discord/LINE หรือโหมดไม่ระบุตัวตน) แนะนำเปิดผ่าน Chrome หรือ Safari โดยตรงครับ`;
    default: {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('unauthorized-domain')) {
        return `โดเมน "${host}" ยังไม่ได้อนุญาตใน Firebase Console — เพิ่มใน Authentication > Settings > Authorized domains ครับ`;
      }
      return msg ? `เข้าสู่ระบบ ${providerLabel} ไม่สำเร็จ: ${msg}` : `เข้าสู่ระบบ ${providerLabel} ไม่สำเร็จ`;
    }
  }
}

const DISCORD_AUTH_API_BASE = '/api/auth/discord';

function stripQueryParams(keys: string[]): void {
  try {
    const url = new URL(window.location.href);
    let changed = false;
    for (const k of keys) {
      if (url.searchParams.has(k)) {
        url.searchParams.delete(k);
        changed = true;
      }
    }
    if (changed) {
      const next = url.pathname + (url.searchParams.toString() ? `?${url.searchParams.toString()}` : '') + url.hash;
      window.history.replaceState(null, '', next);
    }
  } catch {
    // ignore
  }
}

export function startDiscordOAuth(): void {
  // Always use server-side Cloudflare Pages Function Authorization Code flow
  // so Discord tokens are verified server-side and exchanged for a Firebase Custom Token.
  window.location.href = `${DISCORD_AUTH_API_BASE}/login`;
}

export function formatDiscordServerErrorTH(code: string): string {
  switch (code) {
    case 'access_denied':
      return 'ยกเลิกการเข้าสู่ระบบด้วย Discord แล้ว';
    case 'server_not_configured':
      return 'ยังไม่ได้ตั้งค่า Secret (DISCORD_CLIENT_SECRET หรือ FIREBASE_SERVICE_ACCOUNT) บน Cloudflare Pages';
    case 'invalid_state':
      return 'คำขอล็อกอิน Discord หมดอายุหรือไม่ถูกต้อง กรุณาลองใหม่อีกครั้ง';
    case 'token_exchange_failed':
      return 'เชื่อมต่อกับ Discord OAuth2 ไม่สำเร็จ กรุณาตรวจสอบ Redirect URI และ Secret บน Discord Developer Portal';
    case 'custom_token_failed':
      return 'สร้างบัตรผ่าน Firebase Custom Token ไม่สำเร็จ กรุณาตรวจสอบไฟล์ FIREBASE_SERVICE_ACCOUNT ของโปรเจกต์ bgt-temp';
    case 'profile_fetch_failed':
    case 'missing_access_token':
      return 'ดึงข้อมูลโปรไฟล์ Discord ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง';
    default:
      return `เข้าสู่ระบบด้วย Discord ไม่สำเร็จ (${code})`;
  }
}

export function extractDiscordErrorFromQuery(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const url = new URL(window.location.href);
    const err = url.searchParams.get('discord_error');
    if (err) {
      stripQueryParams(['discord_error']);
      return err;
    }
  } catch {
    // ignore
  }
  return null;
}

export function hasDiscordAuthCallbackFlag(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.get('discord_auth') === '1') {
      stripQueryParams(['discord_auth']);
      return true;
    }
  } catch {
    // ignore
  }
  return false;
}

interface DiscordServerAuthResponse {
  customToken?: string;
  profile?: CurrentUser;
  error?: string;
}

async function signInWithServerCustomToken(data: DiscordServerAuthResponse): Promise<CurrentUser | null> {
  if (!data?.profile?.id || !data?.customToken) return null;
  if (!auth) throw new Error('ยังไม่ได้เชื่อมต่อระบบ Firebase Auth ครับ');
  await signInWithCustomToken(auth, data.customToken);
  clearDiscordToken();
  return {
    ...data.profile,
    provider: 'discord',
  };
}

export async function consumeDiscordAuthCallback(): Promise<CurrentUser | null> {
  const res = await fetch(`${DISCORD_AUTH_API_BASE}/session`, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    return null;
  }
  const data = (await res.json()) as DiscordServerAuthResponse;
  return signInWithServerCustomToken(data);
}

export async function refreshDiscordSessionFromServer(): Promise<{
  user: CurrentUser | null;
  expired: boolean;
}> {
  try {
    const res = await fetch(`${DISCORD_AUTH_API_BASE}/refresh`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
    });
    if (res.status === 401 || res.status === 404 || res.status === 405) {
      return { user: null, expired: res.status === 401 };
    }
    if (!res.ok) {
      return { user: null, expired: false };
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { user: null, expired: false };
    }
    const data = (await res.json()) as DiscordServerAuthResponse;
    const user = await signInWithServerCustomToken(data);
    return { user, expired: !user };
  } catch {
    return { user: null, expired: false };
  }
}

export async function logoutDiscordServerSession(): Promise<void> {
  try {
    await fetch(`${DISCORD_AUTH_API_BASE}/logout`, {
      method: 'POST',
      credentials: 'same-origin',
    });
  } catch {
    // ignore on static dev previews without Cloudflare Pages Functions
  }
}

export function extractDiscordTokenFromHash(): string | null {
  if (!window.location.hash || !window.location.hash.includes('access_token=')) {
    return null;
  }
  const params = new URLSearchParams(window.location.hash.slice(1));
  const token = params.get('access_token');
  const returnedState = params.get('state');
  let stateValid = false;
  try {
    const expectedState = sessionStorage.getItem(STORAGE_KEYS.discordState);
    sessionStorage.removeItem(STORAGE_KEYS.discordState);
    // Strict CSRF check: require both expectedState and matching returnedState
    stateValid = Boolean(expectedState && returnedState && expectedState === returnedState);
  } catch {
    stateValid = false;
  }
  try {
    window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/');
  } catch {
    // ignore
  }
  if (!stateValid || !token) {
    console.warn('[BGT Auth] Rejected Discord OAuth callback due to missing/mismatched state');
    return null;
  }
  try {
    localStorage.setItem(STORAGE_KEYS.discordToken, token);
  } catch {
    // ignore
  }
  return token;
}

export function getSavedDiscordToken(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEYS.discordToken);
  } catch {
    return null;
  }
}

export function clearDiscordToken(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.discordToken);
  } catch {
    // ignore
  }
}

interface DiscordMemberCache {
  roles: string[];
  nick?: string;
  ts: number;
}

// Never trust admin or elevated role IDs from editable localStorage cache.
function stripPrivilegedRolesFromCache(roles: string[]): string[] {
  const safeIds = new Set(ROLE_TIERS.filter((r) => r.tier <= 0 && r.id).map((r) => r.id));
  return roles.filter((rid) => typeof rid === 'string' && rid !== VOTE_ADMIN_ROLE_ID && safeIds.has(rid));
}

function getCachedDiscordMember(uid: string): DiscordMemberCache | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEYS.discordMemberCachePrefix}${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DiscordMemberCache;
    if (!Array.isArray(parsed?.roles)) return null;
    return {
      roles: stripPrivilegedRolesFromCache(parsed.roles),
      nick: typeof parsed.nick === 'string' ? parsed.nick.slice(0, 64) : '',
      ts: Number(parsed.ts) || 0,
    };
  } catch {
    return null;
  }
}

function saveCachedDiscordMember(uid: string, data: DiscordMemberCache): void {
  try {
    const safeCache: DiscordMemberCache = {
      roles: stripPrivilegedRolesFromCache(data.roles),
      nick: data.nick,
      ts: data.ts,
    };
    localStorage.setItem(`${STORAGE_KEYS.discordMemberCachePrefix}${uid}`, JSON.stringify(safeCache));
  } catch {
    // ignore
  }
}

function buildDiscordAvatarUrl(user: { id: string; avatar?: string | null; discriminator?: string }): string {
  const safeDigits = /^\d+$/.test(user.id || '') ? user.id : '0';
  if (user.avatar && /^[a-zA-Z0-9_]+$/.test(user.avatar) && safeDigits !== '0') {
    const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${safeDigits}/${user.avatar}.${ext}?size=256`;
  }
  const idx = (BigInt(safeDigits) >> 22n) % 6n;
  return `https://cdn.discordapp.com/embed/avatars/${idx.toString()}.png`;
}

function resolveRoleFromDiscordRoles(roles: string[], fromVerifiedApi: boolean) {
  const isVoteAdmin = fromVerifiedApi && roles.includes(VOTE_ADMIN_ROLE_ID);
  for (const r of ROLE_TIERS) {
    if (!fromVerifiedApi && r.tier > 0) continue;
    if (r.id && roles.includes(r.id)) {
      return { roleTier: r.tier, roleName: r.name, roleShort: r.short, isVoteAdmin };
    }
  }
  return {
    roleTier: 0,
    roleName: '✨ สมาชิกชุมชน BGT',
    roleShort: 'สมาชิกชุมชน BGT',
    isVoteAdmin,
  };
}

export async function fetchDiscordProfile(token: string): Promise<CurrentUser | null> {
  const headers = { Authorization: `Bearer ${token}` };
  const userRes = await fetch(`${DISCORD_API}/users/@me`, { headers });
  if (userRes.status === 401) {
    clearDiscordToken();
    return null;
  }
  if (!userRes.ok) {
    throw new Error(`Discord profile error: ${userRes.status}`);
  }
  const user = (await userRes.json()) as {
    id: string;
    username: string;
    global_name?: string;
    avatar?: string | null;
    discriminator?: string;
  };

  let roles: string[] = [];
  let nick = '';
  let fromVerifiedApi = false;

  try {
    const memRes = await fetch(`${DISCORD_API}/users/@me/guilds/${DISCORD_GUILD_ID}/member`, { headers });
    if (memRes.ok) {
      const mem = (await memRes.json()) as { roles?: string[]; nick?: string };
      roles = Array.isArray(mem.roles) ? mem.roles : [];
      nick = mem.nick || '';
      fromVerifiedApi = true;
      saveCachedDiscordMember(user.id, { roles, nick, ts: Date.now() });
    } else if (memRes.status === 429) {
      const cached = getCachedDiscordMember(user.id);
      if (cached) {
        roles = cached.roles || [];
        nick = cached.nick || '';
      }
    }
  } catch {
    const cached = getCachedDiscordMember(user.id);
    if (cached) {
      roles = cached.roles || [];
      nick = cached.nick || '';
    }
  }

  const resolved = resolveRoleFromDiscordRoles(roles, fromVerifiedApi);
  return {
    id: user.id,
    provider: 'discord',
    name: nick || user.global_name || user.username,
    username: user.username,
    avatar: buildDiscordAvatarUrl(user),
    roles: fromVerifiedApi ? roles : stripPrivilegedRolesFromCache(roles),
    ...resolved,
  };
}

/** Completes Google/Facebook redirect sign-in when returning on mobile or popup-blocked browsers */
export async function consumeFirebaseRedirectResult(): Promise<CurrentUser | null> {
  if (!auth) return null;
  const result = await getRedirectResult(auth);
  if (!result?.user) return null;
  return mapFirebaseUser(result.user);
}

function shouldFallbackToRedirect(err: unknown): boolean {
  const code =
    err && typeof err === 'object' && 'code' in err && typeof (err as { code: unknown }).code === 'string'
      ? (err as { code: string }).code
      : '';
  return code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment';
}

export async function signInWithGoogleBGT(): Promise<CurrentUser | null> {
  if (!auth) throw new Error('ยังไม่ได้เชื่อมต่อระบบ Firebase Auth ครับ');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  try {
    const result = await signInWithPopup(auth, provider);
    return mapFirebaseUser(result.user, 'google');
  } catch (err) {
    if (shouldFallbackToRedirect(err)) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  }
}

export async function signInWithFacebookBGT(): Promise<CurrentUser | null> {
  if (!auth) throw new Error('ยังไม่ได้เชื่อมต่อระบบ Firebase Auth ครับ');
  const provider = new FacebookAuthProvider();
  try {
    const result = await signInWithPopup(auth, provider);
    return mapFirebaseUser(result.user, 'facebook');
  } catch (err) {
    if (shouldFallbackToRedirect(err)) {
      await signInWithRedirect(auth, provider);
      return null;
    }
    throw err;
  }
}

export interface FirebaseLinkedAdmin {
  uid: string;
  email: string;
  displayName: string;
}

/**
 * Signs in with Google via Firebase Auth solely to attach a Firebase Auth session
 * for Realtime Database rules without replacing the app's Discord admin session.
 */
export async function linkGoogleForFirebaseSync(): Promise<FirebaseLinkedAdmin> {
  if (!auth) throw new Error('ยังไม่ได้เชื่อมต่อระบบ Firebase Auth ครับ');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return {
    uid: result.user.uid,
    email: result.user.email || '',
    displayName: result.user.displayName || result.user.email || 'Google Admin',
  };
}

/** Signs out only Firebase Auth (used when switching the linked Google sync account). */
export async function unlinkFirebaseAuthOnly(): Promise<void> {
  if (!auth) return;
  try {
    await fbSignOut(auth);
  } catch {
    // ignore
  }
}

export async function signOutAll(): Promise<void> {
  clearDiscordToken();
  await Promise.all([logoutDiscordServerSession(), unlinkFirebaseAuthOnly()]);
}
