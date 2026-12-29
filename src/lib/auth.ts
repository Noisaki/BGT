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
import { STORAGE_KEYS } from './constants';
import { auth } from './firebase';
import { sanitizeSafeImageSrc } from './rules';
import type { CurrentUser } from './types';

export function getInAppBrowserName(): string | null {
  if (typeof navigator === 'undefined') return null;
  const ua = navigator.userAgent || '';
  if (/\bLine\//i.test(ua)) return 'LINE';
  if (/\bDiscord\b/i.test(ua)) return 'Discord';
  if (/\bInstagram\b/i.test(ua)) return 'Instagram';
  if (/\bMessenger\b/i.test(ua)) return 'Messenger';
  if (/\bFBAN|FBAV\b/i.test(ua)) return 'Facebook';
  if (/\bTwitter\b/i.test(ua)) return 'X (Twitter)';
  if (/\bBytedanceWebview|TikTok\b/i.test(ua)) return 'TikTok';
  if (/\bKAKAOTALK\b/i.test(ua)) return 'KakaoTalk';
  return null;
}

export function isInAppBrowser(): boolean {
  return getInAppBrowserName() !== null;
}

function mapFirebaseUser(u: User, forcedProvider?: 'google' | 'facebook'): CurrentUser {
  const providerId = u.providerData?.[0]?.providerId || '';
  const isFb = forcedProvider === 'facebook' || (!forcedProvider && providerId.includes('facebook'));
  const rawFbId = isFb ? u.providerData?.[0]?.uid : '';
  const safeFbId = rawFbId && /^\d+$/.test(rawFbId) ? rawFbId : '';
  // Never append OAuth access tokens to public avatar URLs stored in Firebase RTDB
  const rawAvatar =
    u.photoURL || (safeFbId ? `https://graph.facebook.com/${safeFbId}/picture?type=large` : '');
  const avatar = sanitizeSafeImageSrc(rawAvatar);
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
  const inAppName = getInAppBrowserName();

  switch (code) {
    case 'auth/unauthorized-domain':
    case 'auth/unauthorized-continue-uri':
      return `โดเมน "${host}" ยังไม่ได้อนุญาตใน Firebase Console — ไปที่ Authentication > Settings > Authorized domains แล้วเพิ่มโดเมนนี้ครับ`;
    case 'auth/operation-not-allowed':
      return `ยังไม่ได้เปิดใช้งานการล็อกอิน ${providerLabel} ใน Firebase Console (Authentication > Sign-in method)`;
    case 'auth/popup-closed-by-user':
      return `ปิดหน้าต่างล็อกอิน ${providerLabel} ก่อนเสร็จสิ้น กรุณาลองใหม่อีกครั้ง`;
    case 'auth/cancelled-popup-request':
      return `มีคำขอล็อกอิน ${providerLabel} ซ้อนกัน กรุณากดลองใหม่อีกครั้ง`;
    case 'auth/popup-blocked':
      return inAppName
        ? `เบราว์เซอร์ภายในแอป ${inAppName} บล็อกหน้าต่างล็อกอิน กรุณากดปุ่ม ⋮ / ⋯ แล้วเลือก "เปิดในเบราว์เซอร์" (Chrome / Safari) ครับ`
        : `เบราว์เซอร์บล็อกหน้าต่างป๊อปอัพของ ${providerLabel} กรุณาอนุญาตป๊อปอัพหรือเปิดใน Chrome / Safari โดยตรงครับ`;
    case 'auth/account-exists-with-different-credential':
      return `อีเมลนี้เคยเข้าสู่ระบบด้วยช่องทางอื่นแล้ว กรุณาใช้ช่องทางเดิมที่เคยสมัครไว้ครับ`;
    case 'auth/invalid-credential':
      return `ข้อมูลยืนยันตัวตนจาก ${providerLabel} ไม่ถูกต้องหรือหมดอายุ กรุณากดเข้าสู่ระบบใหม่อีกครั้ง`;
    case 'auth/user-disabled':
      return `บัญชีนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อแอดมิน BGT`;
    case 'auth/too-many-requests':
      return `มีการพยายามเข้าสู่ระบบบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่อีกครั้ง`;
    case 'auth/missing-initial-state':
      return `เบราว์เซอร์บล็อกข้อมูลชั่วคราวระหว่างเปลี่ยนหน้าล็อกอิน กรุณาเปิดเว็บไซต์ใน Chrome หรือ Safari โดยตรง (หลีกเลี่ยงโหมดไม่ระบุตัวตนหรือแอป LINE / Discord / Messenger) ครับ`;
    case 'auth/network-request-failed':
      return `เชื่อมต่อเครือข่ายไม่ได้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองใหม่`;
    case 'auth/internal-error':
    case 'auth/web-storage-unsupported':
      return inAppName
        ? `แอป ${inAppName} บล็อกคุกกี้/ป๊อปอัพที่จำเป็นสำหรับการล็อกอิน กรุณากด "เปิดในเบราว์เซอร์" (Chrome / Safari) โดยตรงครับ`
        : `เบราว์เซอร์นี้บล็อกคุกกี้/ป๊อปอัพ (เช่น โหมดไม่ระบุตัวตนหรือเปิดผ่านแอปอื่น) แนะนำเปิดผ่าน Chrome หรือ Safari โดยตรงครับ`;
    default: {
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('unauthorized-domain')) {
        return `โดเมน "${host}" ยังไม่ได้อนุญาตใน Firebase Console — เพิ่มใน Authentication > Settings > Authorized domains ครับ`;
      }
      if (msg.includes('missing-initial-state')) {
        return `เบราว์เซอร์บล็อกข้อมูลชั่วคราวระหว่างเปลี่ยนหน้าล็อกอิน กรุณาเปิดผ่าน Chrome หรือ Safari โดยตรงครับ`;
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
      const next =
        url.pathname + (url.searchParams.toString() ? `?${url.searchParams.toString()}` : '') + url.hash;
      window.history.replaceState(null, '', next);
    }
  } catch {
    // ignore
  }
}

/**
 * Checks whether the Cloudflare Pages Function backend for Discord OAuth is available
 * on the current host (so static preview environments show a clear message instead of
 * reloading the SPA via fallback HTML).
 */
export async function probeDiscordAuthAvailable(): Promise<boolean> {
  try {
    const res = await fetch(`${DISCORD_AUTH_API_BASE}/session`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
    });
    if (res.status === 404 || res.status === 405) return false;
    const contentType = res.headers.get('content-type') || '';
    if (contentType.includes('text/html')) return false;
    return true;
  } catch {
    return false;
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
    avatar: sanitizeSafeImageSrc(data.profile.avatar || ''),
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
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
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

/** Removes any stale legacy Discord token stored in localStorage from older app versions. */
export function clearDiscordToken(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.discordToken);
    sessionStorage.removeItem(STORAGE_KEYS.discordState);
  } catch {
    // ignore
  }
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
    if (shouldFallbackToRedirect(err) && !isInAppBrowser()) {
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
    if (shouldFallbackToRedirect(err) && !isInAppBrowser()) {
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
