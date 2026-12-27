import { sanitizeSafeHref, sanitizeSafeImageSrc } from './rules';

export const THAI_MOD_HUB_GAMES_JSON_URL =
  'https://raw.githubusercontent.com/Noisaki/thai-mod-hub-assets/main/games.json';

export const THAI_MOD_HUB_CACHE_KEY = 'bgt_tmh_catalog_cache_v1';
export const THAI_MOD_HUB_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes
export const THAI_MOD_HUB_FETCH_TIMEOUT_MS = 10_000;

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
  deepLink: string;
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
    deepLink: buildThaiModHubDeepLink(id),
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
    // Re-validate cached URLs & deep links on read for safety
    const games = parsed.games.filter(
      (g): g is ThaiModHubGame =>
        Boolean(g && typeof g === 'object' && isValidThaiModHubGameId(String(g.id || '')) && g.name)
    );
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
      throw new Error(`HTTP ${res.status}`);
    }
    const raw = (await res.json()) as unknown;
    if (!Array.isArray(raw)) {
      throw new Error('Invalid catalog format');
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
        : err instanceof Error
          ? err.message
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
