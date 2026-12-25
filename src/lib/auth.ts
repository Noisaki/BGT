import {
  FacebookAuthProvider,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as fbSignOut,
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

export function startDiscordOAuth(): void {
  const state = makeRandomState();
  try {
    sessionStorage.setItem(STORAGE_KEYS.discordState, state);
  } catch {
    // ignore storage errors
  }
  const params = new URLSearchParams({
    client_id: DISCORD_CLIENT_ID,
    redirect_uri: DISCORD_REDIRECT_URI,
    response_type: 'token',
    scope: DISCORD_SCOPE,
    state,
    prompt: 'none',
  });
  window.location.href = `https://discord.com/oauth2/authorize?${params.toString()}`;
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
  if (user.avatar) {
    const ext = user.avatar.startsWith('a_') ? 'gif' : 'png';
    return `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.${ext}?size=256`;
  }
  const idx = (BigInt(user.id || '0') >> 22n) % 6n;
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

export async function signInWithGoogleBGT(): Promise<CurrentUser> {
  if (!auth) throw new Error('Firebase Auth is not initialized');
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  const u = result.user;
  return {
    id: `g_${u.uid}`,
    provider: 'google',
    name: u.displayName || 'สมาชิก Google',
    avatar: u.photoURL || '',
    roleTier: 0,
    roleName: '✨ สมาชิกชุมชน BGT',
    roleShort: 'สมาชิกชุมชน BGT',
    isVoteAdmin: false,
  };
}

export async function signInWithFacebookBGT(): Promise<CurrentUser> {
  if (!auth) throw new Error('Firebase Auth is not initialized');
  const provider = new FacebookAuthProvider();
  provider.addScope('public_profile');
  const result = await signInWithPopup(auth, provider);
  const u = result.user;
  const cred = FacebookAuthProvider.credentialFromResult(result);
  let avatar = u.photoURL || '';
  if (cred?.accessToken) {
    const fbId = u.providerData?.[0]?.uid;
    if (fbId) {
      avatar = `https://graph.facebook.com/${fbId}/picture?type=large&width=256&height=256&access_token=${encodeURIComponent(cred.accessToken)}`;
    }
  }
  return {
    id: `fb_${u.uid}`,
    provider: 'facebook',
    name: u.displayName || 'สมาชิก Facebook',
    avatar,
    roleTier: 0,
    roleName: '✨ สมาชิกชุมชน BGT',
    roleShort: 'สมาชิกชุมชน BGT',
    isVoteAdmin: false,
  };
}

export async function signOutAll(): Promise<void> {
  clearDiscordToken();
  if (auth) {
    try {
      await fbSignOut(auth);
    } catch {
      // ignore
    }
  }
}
