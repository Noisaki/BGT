import { sanitizeSafeHref, sanitizeSafeImageSrc } from './rules';

export const THAI_MOD_HUB_GAMES_JSON_URL =
  'https://raw.githubusercontent.com/Noisaki/thai-mod-hub-assets/main/games.json';
export const THAI_MOD_HUB_VERSION_JSON_URL =
  'https://raw.githubusercontent.com/Noisaki/thai-mod-hub-assets/main/version.json';
export const THAI_MOD_HUB_ANDROID_VERSION_JSON_URL =
  'https://raw.githubusercontent.com/Noisaki/thai-mod-hub-assets/main/android_version.json';

const TRUSTED_RELEASE_URL_PREFIX = 'https://github.com/Noisaki/thai-mod-hub-assets/releases/';

export const THAI_MOD_HUB_CACHE_KEY = 'bgt_tmh_catalog_cache_v1';
export const THAI_MOD_HUB_VERSION_CACHE_KEY = 'bgt_tmh_version_cache_v2';
export const THAI_MOD_HUB_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const THAI_MOD_HUB_FETCH_TIMEOUT_MS = 10_000;

export const THAI_MOD_HUB_FALLBACK_VERSION = 'v2.4.2';

export const THAI_MOD_HUB_FALLBACK_NOTES = [
  '• ระบบอัปเดตและดาวน์โหลดเปลี่ยนมาใช้ตัวปล่อยเวอร์ชันใหม่ (v2.4.2) แล้ว รองรับ Auto-Version ไม่เด้งอัปเดตวนลูป',
  '• เพิ่มหน้าต่างรายละเอียดเกม (บันทึกการอัปเดต, เครดิตผู้พัฒนา/ผู้แปล, ลิงก์ที่เกี่ยวข้อง และป้ายเตือน 18+)',
  '• นำธีมคริสต์มาส/หิมะออก กลับสู่หน้าตาปกติของโปรแกรม',
  '• แนะนำให้ผู้ใช้เวอร์ชันเก่าที่ยังเด้งอัปเดตวนลูป ดาวน์โหลดตัวติดตั้ง v2.4.2 ด้านบนไปติดตั้งทับได้เลย',
].join('\n');

export type ThaiModHubPlatform = 'windows' | 'android' | 'macos' | 'linux';

export const THAI_MOD_HUB_RELEASE_URLS: Record<ThaiModHubPlatform, string> = {
  windows:
    'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/v2.4.2/Thai_Mod_Hub.exe',
  macos:
    'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/v2.4.2/Thai_Mod_Hub_macOS.zip',
  linux:
    'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/v2.4.2/Thai_Mod_Hub_Linux',
  android:
    'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/v2.4.2/Thai_Mod_Hub_Android.apk',
};

export interface ThaiModHubPlatformDownload {
  id: ThaiModHubPlatform;
  label: string;
  extLabel: string;
  filename: string;
  url: string;
}

export const THAI_MOD_HUB_PLATFORM_DOWNLOADS: readonly ThaiModHubPlatformDownload[] = [
  {
    id: 'windows',
    label: 'Windows',
    extLabel: '.exe',
    filename: 'Thai_Mod_Hub.exe',
    url: THAI_MOD_HUB_RELEASE_URLS.windows,
  },
  {
    id: 'macos',
    label: 'macOS',
    extLabel: '.zip',
    filename: 'Thai_Mod_Hub_macOS.zip',
    url: THAI_MOD_HUB_RELEASE_URLS.macos,
  },
  {
    id: 'linux',
    label: 'Linux',
    extLabel: 'Linux',
    filename: 'Thai_Mod_Hub_Linux',
    url: THAI_MOD_HUB_RELEASE_URLS.linux,
  },
  {
    id: 'android',
    label: 'Android',
    extLabel: '.apk',
    filename: 'Thai_Mod_Hub_Android.apk',
    url: THAI_MOD_HUB_RELEASE_URLS.android,
  },
];

export interface ThaiModHubVersionInfo {
  version: string;
  exeUrl: string;
  linuxUrl: string;
  macUrl: string;
  androidVersion?: string;
  androidUrl?: string;
  androidChangelog?: string;
  notes: string;
  fetchedAt: number;
}

function sanitizeTrustedReleaseUrl(raw: unknown): string {
  const safe = sanitizeSafeHref(cleanStr(raw, 500));
  if (!safe || !safe.startsWith(TRUSTED_RELEASE_URL_PREFIX)) return '';
  return safe;
}

/** Prefer trusted GitHub Release URL from version.json / android_version.json, falling back to v2.4.2 release URLs */
export function resolvePlatformDownloadUrl(
  platform: ThaiModHubPlatform,
  versionInfo?: Pick<ThaiModHubVersionInfo, 'exeUrl' | 'linuxUrl' | 'macUrl' | 'androidUrl'> | null
): string {
  const candidate =
    platform === 'windows'
      ? versionInfo?.exeUrl
      : platform === 'macos'
        ? versionInfo?.macUrl
        : platform === 'linux'
          ? versionInfo?.linuxUrl
          : versionInfo?.androidUrl;
  return sanitizeTrustedReleaseUrl(candidate) || THAI_MOD_HUB_RELEASE_URLS[platform];
}

export interface RawThaiModHubGame {
  id?: unknown;
  name?: unknown;
  developer?: unknown;
  translator?: unknown;
  category?: unknown;
  version?: unknown;
  supported_game_version?: unknown;
  patch_rev?: unknown;
  size?: unknown;
  size_en?: unknown;
  status?: unknown;
  status_en?: unknown;
  statusType?: unknown;
  is_new_update?: unknown;
  tags?: unknown;
  tags_en?: unknown;
  changelog?: unknown;
  changelog_en?: unknown;
  drive_file_id?: unknown;
  banner_drive_id?: unknown;
  icon_drive_id?: unknown;
  store_url?: unknown;
  patreon_url?: unknown;
  itch_url?: unknown;
  legacy_itch_url?: unknown;
  exe_check?: unknown;
  target_rpa?: unknown;
  platforms?: unknown;
  platform?: unknown;
  os?: unknown;
}

export interface ThaiModHubGame {
  id: string;
  name: string;
  developer: string;
  translator: string;
  category: string;
  version: string;
  supportedGameVersion: string;
  patchRev: number;
  size: string;
  sizeEn: string;
  status: string;
  statusEn: string;
  statusType: string;
  isNewUpdate: boolean;
  tags: string[];
  tagsEn: string[];
  changelog: string;
  changelogEn: string;
  downloadUrl: string;
  bannerUrl: string;
  iconUrl: string;
  storeUrl: string;
  patreonUrl: string;
  legacyItchUrl: string;
  deepLink: string;
  platforms: ThaiModHubPlatform[];
}

export interface ThaiModHubCatalogResult {
  games: ThaiModHubGame[];
  fromCache: boolean;
  stale: boolean;
  cachedAt: number | null;
  error: string | null;
}

const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const DRIVE_FILE_ID_RE = /^[a-zA-Z0-9_-]{15,80}$/;

function cleanStr(val: unknown, maxLen = 200): string {
  return typeof val === 'string' ? val.trim().slice(0, maxLen) : '';
}

function cleanStrList(val: unknown, maxItems = 6, maxLen = 48): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .map((item) => cleanStr(item, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

export function isValidThaiModHubGameId(id: string): boolean {
  return SAFE_ID_RE.test(id);
}

/**
 * Builds the strict deep link for launching Thai Mod Hub directly to a game.
 * Only allows alphanumeric, underscore, and hyphen IDs to prevent URI injection.
 */
export function buildThaiModHubDeepLink(gameId: string): string {
  const id = cleanStr(gameId, 80);
  if (!isValidThaiModHubGameId(id)) return '';
  return `thaimodhub://install?game=${encodeURIComponent(id)}`;
}

/**
 * Resolves either a full https URL or a raw Google Drive file ID into a safe image URL.
 */
export function resolveThaiModHubImageUrl(raw: unknown, width = 1200): string {
  const str = cleanStr(raw, 1000);
  if (!str) return '';
  if (/^https?:\/\//i.test(str)) {
    return sanitizeSafeImageSrc(str);
  }
  if (DRIVE_FILE_ID_RE.test(str)) {
    const safeW = Math.min(1600, Math.max(128, Math.round(width)));
    return `https://drive.google.com/thumbnail?id=${encodeURIComponent(str)}&sz=w${safeW}`;
  }
  return '';
}

/**
 * Resolves either a full https download URL or a raw Google Drive file ID into a safe download href.
 */
export function resolveThaiModHubDownloadUrl(raw: unknown): string {
  const str = cleanStr(raw, 1000);
  if (!str) return '';
  if (/^https?:\/\//i.test(str)) {
    return sanitizeSafeHref(str);
  }
  if (DRIVE_FILE_ID_RE.test(str)) {
    return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(str)}`;
  }
  return '';
}

/**
 * Strictly validates legacy itch.io links (allows itch.io and *.itch.io such as ben-the-game-translator.itch.io).
 */
export function resolveLegacyItchUrl(raw: unknown): string {
  const safe = sanitizeSafeHref(cleanStr(raw, 500));
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    if (host === 'itch.io' || host.endsWith('.itch.io')) {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

function resolvePlatforms(raw: RawThaiModHubGame): ThaiModHubPlatform[] {
  const candidates: string[] = [];
  const collect = (val: unknown) => {
    if (Array.isArray(val)) {
      for (const item of val) {
        if (typeof item === 'string') candidates.push(item.trim().toLowerCase());
      }
    } else if (typeof val === 'string') {
      candidates.push(...val.split(/[,;/\s]+/).map((s) => s.trim().toLowerCase()));
    }
  };
  collect(raw.platforms);
  collect(raw.platform);
  collect(raw.os);

  const out = new Set<ThaiModHubPlatform>();
  for (const c of candidates) {
    if (!c) continue;
    if (c.includes('win') || c === 'pc') out.add('windows');
    if (c.includes('android') || c.includes('mobile') || c.includes('joiplay')) out.add('android');
    if (c.includes('mac') || c.includes('osx') || c.includes('darwin')) out.add('macos');
    if (c.includes('linux')) out.add('linux');
  }
  if (out.size > 0) return Array.from(out);

  // Smart default when games.json omits explicit platforms:
  // Ren'Py packs with target_rpa run on Windows, Android (JoiPlay), and macOS.
  const exeCheck = cleanStr(raw.exe_check, 120).toLowerCase();
  const targetRpa = cleanStr(raw.target_rpa, 120).toLowerCase();
  if (targetRpa.endsWith('.rpa')) {
    return ['windows', 'android', 'macos'];
  }
  if (exeCheck.endsWith('.exe')) {
    return ['windows'];
  }
  return ['windows'];
}

export function normalizeThaiModHubGame(raw: RawThaiModHubGame): ThaiModHubGame | null {
  if (!raw || typeof raw !== 'object') return null;
  const id = cleanStr(raw.id, 80);
  const name = cleanStr(raw.name, 120);
  if (!id || !name || !isValidThaiModHubGameId(id)) return null;

  const size = cleanStr(raw.size, 40);
  const sizeEn = cleanStr(raw.size_en, 40) || size;
  const status = cleanStr(raw.status, 60) || 'พร้อมติดตั้ง';
  const statusEn = cleanStr(raw.status_en, 60) || 'Ready';
  const bannerUrl = resolveThaiModHubImageUrl(raw.banner_drive_id, 1200);
  const iconUrl = resolveThaiModHubImageUrl(raw.icon_drive_id, 256);

  return {
    id,
    name,
    developer: cleanStr(raw.developer, 100),
    translator: cleanStr(raw.translator, 100) || 'Ben the Game Translator',
    category: cleanStr(raw.category, 60) || 'Visual Novel',
    version: cleanStr(raw.version, 60),
    supportedGameVersion: cleanStr(raw.supported_game_version, 60) || cleanStr(raw.version, 60),
    patchRev: Math.max(0, Math.floor(Number(raw.patch_rev) || 0)),
    size,
    sizeEn,
    status,
    statusEn,
    statusType: cleanStr(raw.statusType, 32) || 'ready',
    isNewUpdate: Boolean(raw.is_new_update),
    tags: cleanStrList(raw.tags),
    tagsEn: cleanStrList(raw.tags_en),
    changelog: cleanStr(raw.changelog, 2000),
    changelogEn: cleanStr(raw.changelog_en, 2000),
    downloadUrl: resolveThaiModHubDownloadUrl(raw.drive_file_id),
    bannerUrl: bannerUrl || iconUrl,
    iconUrl: iconUrl || bannerUrl,
    storeUrl: sanitizeSafeHref(cleanStr(raw.store_url, 500)),
    patreonUrl: sanitizeSafeHref(cleanStr(raw.patreon_url, 500)),
    legacyItchUrl: resolveLegacyItchUrl(raw.legacy_itch_url ?? raw.itch_url),
    deepLink: buildThaiModHubDeepLink(id),
    platforms: resolvePlatforms(raw),
  };
}

interface StoredCatalogCache {
  cachedAt: number;
  games: ThaiModHubGame[];
}

function readCatalogCache(): StoredCatalogCache | null {
  try {
    const raw = localStorage.getItem(THAI_MOD_HUB_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredCatalogCache>;
    if (!parsed || typeof parsed.cachedAt !== 'number' || !Array.isArray(parsed.games)) {
      return null;
    }
    const games = parsed.games
      .filter(
        (g): g is ThaiModHubGame =>
          Boolean(g && typeof g === 'object' && isValidThaiModHubGameId(String(g.id || '')) && g.name)
      )
      .map((g) => ({
        ...g,
        legacyItchUrl: resolveLegacyItchUrl(g.legacyItchUrl),
        platforms:
          Array.isArray(g.platforms) && g.platforms.length > 0
            ? g.platforms
            : (['windows', 'android', 'macos'] as ThaiModHubPlatform[]),
      }));
    return { cachedAt: parsed.cachedAt, games };
  } catch {
    return null;
  }
}

function writeCatalogCache(games: ThaiModHubGame[], cachedAt: number): void {
  try {
    const payload: StoredCatalogCache = { cachedAt, games };
    localStorage.setItem(THAI_MOD_HUB_CACHE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

export async function fetchThaiModHubCatalog(opts?: {
  forceRefresh?: boolean;
}): Promise<ThaiModHubCatalogResult> {
  const force = Boolean(opts?.forceRefresh);
  const cached = readCatalogCache();
  const now = Date.now();

  if (!force && cached && cached.games.length > 0 && now - cached.cachedAt < THAI_MOD_HUB_CACHE_TTL_MS) {
    return {
      games: cached.games,
      fromCache: true,
      stale: false,
      cachedAt: cached.cachedAt,
      error: null,
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), THAI_MOD_HUB_FETCH_TIMEOUT_MS);

  try {
    const res = await fetch(THAI_MOD_HUB_GAMES_JSON_URL, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
      cache: force ? 'no-store' : 'default',
    });
    if (!res.ok) {
      throw new Error('http_error');
    }
    const raw = (await res.json()) as unknown;
    if (!Array.isArray(raw)) {
      throw new Error('invalid_format');
    }
    const games = raw
      .map((item) => normalizeThaiModHubGame(item as RawThaiModHubGame))
      .filter((g): g is ThaiModHubGame => g !== null);

    writeCatalogCache(games, now);
    return {
      games,
      fromCache: false,
      stale: false,
      cachedAt: now,
      error: null,
    };
  } catch (err) {
    const reason =
      err instanceof Error && err.name === 'AbortError'
        ? 'timeout'
        : err instanceof Error && err.message === 'http_error'
          ? 'http_error'
          : err instanceof Error && err.message === 'invalid_format'
            ? 'invalid_format'
            : 'network_error';

    if (cached && cached.games.length > 0) {
      return {
        games: cached.games,
        fromCache: true,
        stale: true,
        cachedAt: cached.cachedAt,
        error: reason,
      };
    }

    return {
      games: [],
      fromCache: false,
      stale: false,
      cachedAt: null,
      error: reason,
    };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Detects when the BGT site is opened inside the Thai Mod Hub desktop/mobile app
 * (via custom User-Agent token or explicit query/hash parameter).
 */
export function detectIsInThaiModHubApp(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const ua = navigator.userAgent || '';
    if (/thaimodhub|thai-mod-hub/i.test(ua)) return true;

    const searchParams = new URLSearchParams(window.location.search || '');
    const appParam = (searchParams.get('app') || '').toLowerCase();
    const sourceParam = (searchParams.get('source') || '').toLowerCase();
    if (
      searchParams.get('inApp') === '1' ||
      searchParams.get('tmh') === '1' ||
      appParam === 'thaimodhub' ||
      sourceParam === 'thaimodhub'
    ) {
      return true;
    }

    const hash = window.location.hash || '';
    const qIdx = hash.indexOf('?');
    if (qIdx >= 0) {
      const hp = new URLSearchParams(hash.slice(qIdx + 1));
      if (
        hp.get('inApp') === '1' ||
        hp.get('tmh') === '1' ||
        (hp.get('app') || '').toLowerCase() === 'thaimodhub'
      ) {
        return true;
      }
    }
  } catch {
    // ignore
  }
  return false;
}

function formatVersionLabel(raw: unknown): string {
  const s = cleanStr(raw, 40).replace(/[^a-zA-Z0-9._-]/g, '');
  if (!s) return '';
  return s.toLowerCase().startsWith('v') ? s : `v${s}`;
}

export async function fetchThaiModHubVersion(opts?: {
  forceRefresh?: boolean;
}): Promise<ThaiModHubVersionInfo | null> {
  const force = Boolean(opts?.forceRefresh);
  const now = Date.now();

  if (!force) {
    try {
      const cachedRaw = localStorage.getItem(THAI_MOD_HUB_VERSION_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw) as ThaiModHubVersionInfo;
        if (
          cached &&
          cached.version &&
          typeof cached.fetchedAt === 'number' &&
          now - cached.fetchedAt < THAI_MOD_HUB_CACHE_TTL_MS
        ) {
          return cached;
        }
      }
    } catch {
      // ignore
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), THAI_MOD_HUB_FETCH_TIMEOUT_MS);

  try {
    const [pcRes, androidRes] = await Promise.allSettled([
      fetch(THAI_MOD_HUB_VERSION_JSON_URL, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: force ? 'no-store' : 'default',
      }),
      fetch(THAI_MOD_HUB_ANDROID_VERSION_JSON_URL, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: force ? 'no-store' : 'default',
      }),
    ]);

    let version = '';
    let exeUrl = '';
    let linuxUrl = '';
    let macUrl = '';
    let notes = '';

    if (pcRes.status === 'fulfilled' && pcRes.value.ok) {
      try {
        const raw = (await pcRes.value.json()) as {
          version?: unknown;
          exe_url?: unknown;
          linux_url?: unknown;
          mac_url?: unknown;
          notes?: unknown;
        };
        version = formatVersionLabel(raw?.version);
        exeUrl = sanitizeTrustedReleaseUrl(raw?.exe_url);
        linuxUrl = sanitizeTrustedReleaseUrl(raw?.linux_url);
        macUrl = sanitizeTrustedReleaseUrl(raw?.mac_url);
        notes = cleanStr(raw?.notes, 1500);
      } catch {
        // Fall back to v2.4.2 metadata if PC JSON fails to parse
      }
    }

    let androidVersion = '';
    let androidUrl = '';
    let androidChangelog = '';
    if (androidRes.status === 'fulfilled' && androidRes.value.ok) {
      try {
        const androidRaw = (await androidRes.value.json()) as {
          version_name?: unknown;
          version?: unknown;
          apk_url?: unknown;
          changelog?: unknown;
        };
        androidVersion = formatVersionLabel(androidRaw?.version_name ?? androidRaw?.version);
        androidUrl = sanitizeTrustedReleaseUrl(androidRaw?.apk_url);
        androidChangelog = cleanStr(androidRaw?.changelog, 1000);
      } catch {
        // Keep PC version info even if Android metadata fails to parse
      }
    }

    // If neither feed responded with valid data, return null so caller keeps previous state/fallback
    if (!version && !androidUrl) return null;

    const info: ThaiModHubVersionInfo = {
      version: version || THAI_MOD_HUB_FALLBACK_VERSION,
      exeUrl: exeUrl || THAI_MOD_HUB_RELEASE_URLS.windows,
      linuxUrl: linuxUrl || THAI_MOD_HUB_RELEASE_URLS.linux,
      macUrl: macUrl || THAI_MOD_HUB_RELEASE_URLS.macos,
      androidVersion: androidVersion || undefined,
      androidUrl: androidUrl || THAI_MOD_HUB_RELEASE_URLS.android,
      androidChangelog: androidChangelog || undefined,
      notes: notes || THAI_MOD_HUB_FALLBACK_NOTES,
      fetchedAt: now,
    };

    try {
      localStorage.setItem(THAI_MOD_HUB_VERSION_CACHE_KEY, JSON.stringify(info));
    } catch {
      // ignore
    }
    return info;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
