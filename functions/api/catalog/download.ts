import {
  getAllowedOriginAndRedirect,
  jsonResponse,
  type DiscordAuthEnv,
  type PagesFunctionContext,
} from '../auth/discord/_shared';

const GAMES_JSON_URL =
  'https://raw.githubusercontent.com/Noisaki/thai-mod-hub-assets/main/games.json';
const ALLOWED_DOWNLOAD_PREFIXES = [
  'https://github.com/Noisaki/thai-mod-hub-assets/releases/download/',
  'https://raw.githubusercontent.com/Noisaki/thai-mod-hub-assets/',
];
const SAFE_ID_RE = /^[a-zA-Z0-9_-]{1,80}$/;
const MAX_ZIP_BYTES = 250 * 1024 * 1024; // 250 MB safety cap

interface CatalogEntry {
  id?: unknown;
  drive_file_id?: unknown;
}

function isAllowedDownloadUrl(url: string): boolean {
  return ALLOWED_DOWNLOAD_PREFIXES.some((prefix) => url.startsWith(prefix));
}

export async function onRequestGet(context: PagesFunctionContext<DiscordAuthEnv>): Promise<Response> {
  const { request, env } = context;
  const { origin } = getAllowedOriginAndRedirect(request, env);

  // If browser sent Origin header, only permit same-origin requests
  const reqOrigin = request.headers.get('Origin');
  if (reqOrigin && reqOrigin !== origin) {
    return jsonResponse({ error: 'forbidden_origin' }, 403);
  }

  const reqUrl = new URL(request.url);
  const gameId = (reqUrl.searchParams.get('game') || '').trim();
  if (!SAFE_ID_RE.test(gameId)) {
    return jsonResponse({ error: 'invalid_game_id' }, 400);
  }

  let catalog: CatalogEntry[];
  try {
    const catRes = await fetch(GAMES_JSON_URL, {
      headers: { Accept: 'application/json' },
    });
    if (!catRes.ok) {
      return jsonResponse({ error: 'catalog_unavailable' }, 502);
    }
    const parsed = (await catRes.json()) as unknown;
    if (!Array.isArray(parsed)) {
      return jsonResponse({ error: 'catalog_invalid' }, 502);
    }
    catalog = parsed as CatalogEntry[];
  } catch {
    return jsonResponse({ error: 'catalog_fetch_failed' }, 502);
  }

  const game = catalog.find((item) => typeof item?.id === 'string' && item.id.trim() === gameId);
  if (!game || typeof game.drive_file_id !== 'string') {
    return jsonResponse({ error: 'game_not_found' }, 404);
  }

  const downloadUrl = game.drive_file_id.trim();
  if (!isAllowedDownloadUrl(downloadUrl)) {
    return jsonResponse({ error: 'unsupported_download_source' }, 400);
  }

  if (!downloadUrl.toLowerCase().split('?')[0].endsWith('.zip')) {
    return jsonResponse({ error: 'not_a_zip_archive' }, 415);
  }

  try {
    const assetRes = await fetch(downloadUrl, {
      redirect: 'follow',
    });
    if (!assetRes.ok || !assetRes.body) {
      return jsonResponse({ error: 'asset_download_failed' }, 502);
    }

    const lenHeader = assetRes.headers.get('Content-Length');
    const contentLength = lenHeader ? Number(lenHeader) : 0;
    if (contentLength > MAX_ZIP_BYTES) {
      return jsonResponse({ error: 'archive_too_large' }, 413);
    }

    const headers = new Headers({
      'Content-Type': 'application/zip',
      'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    });
    if (contentLength > 0) {
      headers.set('Content-Length', String(contentLength));
    }

    return new Response(assetRes.body, { status: 200, headers });
  } catch {
    return jsonResponse({ error: 'asset_proxy_error' }, 502);
  }
}
