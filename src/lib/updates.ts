import { useCallback, useEffect, useState } from 'react';
import { sanitizeSafeHref } from './rules';

export const STATIC_UPDATES_URL = './updates.json';
const UPDATES_FETCH_TIMEOUT_MS = 10_000;

export interface RawDevlogEntry {
  id?: unknown;
  title?: unknown;
  date?: unknown;
  link?: unknown;
  text?: unknown;
}

export interface RawGameUpdateRecord {
  name?: unknown;
  dev?: unknown;
  url?: unknown;
  files?: unknown;
  devlogs?: unknown;
}

export interface DevlogEntry {
  id: string;
  title: string;
  date: string;
  link: string;
  text: string;
}

export interface GameUpdateRecord {
  slug: string;
  name: string;
  dev: string;
  url: string;
  files: string[];
  devlogs: DevlogEntry[];
}

export type UpdatesLoadStatus = 'idle' | 'loading' | 'ready' | 'empty' | 'missing' | 'error';

export interface UpdatesState {
  status: UpdatesLoadStatus;
  items: GameUpdateRecord[];
  bySlug: Record<string, GameUpdateRecord>;
  error: string | null;
  fetchedAt: number | null;
}

function cleanText(raw: unknown, maxLen = 4000): string {
  if (typeof raw !== 'string') return '';
  return raw.replace(/\r\n/g, '\n').trim().slice(0, maxLen);
}

export function normalizeSlug(raw: string | undefined | null): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function extractItchSlug(rawUrl: string | undefined | null): string {
  const safe = sanitizeSafeHref(rawUrl);
  if (!safe) return '';
  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    if (host === 'itch.io' || host.endsWith('.itch.io')) {
      const segs = parsed.pathname.split('/').filter(Boolean);
      if (segs.length > 0) {
        return normalizeSlug(segs[0]);
      }
    }
  } catch {
    return '';
  }
  return '';
}

function parseDateMs(raw: string): number | null {
  if (!raw) return null;
  const ts = Date.parse(raw);
  return Number.isFinite(ts) ? ts : null;
}

function sortDevlogsNewestFirst(entries: DevlogEntry[]): DevlogEntry[] {
  return entries
    .map((entry, idx) => ({ entry, idx, ts: parseDateMs(entry.date) }))
    .sort((a, b) => {
      if (a.ts !== null && b.ts !== null && a.ts !== b.ts) {
        return b.ts - a.ts;
      }
      if (a.ts !== null && b.ts === null) return -1;
      if (a.ts === null && b.ts !== null) return 1;
      return a.idx - b.idx;
    })
    .map((x) => x.entry);
}

function normalizeUpdatesPayload(raw: unknown): GameUpdateRecord[] {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Invalid updates.json format');
  }

  const recordMap = raw as Record<string, unknown>;
  const out: GameUpdateRecord[] = [];

  for (const [rawSlug, rawValue] of Object.entries(recordMap)) {
    const slug = String(rawSlug || '').trim();
    if (!slug || !rawValue || typeof rawValue !== 'object' || Array.isArray(rawValue)) {
      continue;
    }

    const v = rawValue as RawGameUpdateRecord;
    const name = cleanText(v.name, 160) || slug;
    const dev = cleanText(v.dev, 120);
    const url = sanitizeSafeHref(typeof v.url === 'string' ? v.url : '');
    const files = Array.isArray(v.files)
      ? v.files
          .map((f) => cleanText(f, 200))
          .filter(Boolean)
          .slice(0, 30)
      : [];

    const rawLogs = Array.isArray(v.devlogs) ? v.devlogs : [];
    const normalizedLogs: DevlogEntry[] = [];
    for (let i = 0; i < rawLogs.length; i++) {
      const item = rawLogs[i] as RawDevlogEntry | null | undefined;
      if (!item || typeof item !== 'object') continue;
      const title = cleanText(item.title, 260);
      const text = cleanText(item.text, 5000);
      const link = sanitizeSafeHref(typeof item.link === 'string' ? item.link : '');
      const date = cleanText(item.date, 100);
      const id = cleanText(item.id, 180) || `${slug}-${i}-${title.slice(0, 24)}`;
      if (!title && !text) continue;
      normalizedLogs.push({
        id,
        title: title || slug,
        date,
        link,
        text,
      });
    }

    out.push({
      slug,
      name,
      dev,
      url,
      files,
      devlogs: sortDevlogsNewestFirst(normalizedLogs),
    });
  }

  return out;
}

export function findUpdateForGame(
  bySlug: Record<string, GameUpdateRecord>,
  game: { id?: string; title?: string; name?: string; url?: string; storeUrl?: string; legacyItchUrl?: string }
): GameUpdateRecord | null {
  const keys = Object.keys(bySlug);
  if (keys.length === 0) return null;

  const candidates = new Set<string>();
  const addCandidate = (val?: string | null) => {
    const n = normalizeSlug(val);
    if (n) candidates.add(n);
  };

  addCandidate(game.id);
  addCandidate(game.title);
  addCandidate(game.name);
  addCandidate(extractItchSlug(game.url));
  addCandidate(extractItchSlug(game.storeUrl));
  addCandidate(extractItchSlug(game.legacyItchUrl));

  // Direct exact key lookup first
  if (game.id && bySlug[game.id]) return bySlug[game.id];

  // Normalized key / url slug / name match
  for (const slug of keys) {
    const rec = bySlug[slug];
    if (
      candidates.has(normalizeSlug(slug)) ||
      candidates.has(normalizeSlug(rec.name)) ||
      (rec.url && candidates.has(extractItchSlug(rec.url)))
    ) {
      return rec;
    }
  }

  return null;
}

// Module-level shared cache so navigating between pages never re-fetches updates.json unnecessarily.
let cachedState: UpdatesState = {
  status: 'idle',
  items: [],
  bySlug: {},
  error: null,
  fetchedAt: null,
};
let inflightPromise: Promise<UpdatesState> | null = null;
const subscribers = new Set<(next: UpdatesState) => void>();

function publishState(next: UpdatesState): void {
  cachedState = next;
  for (const fn of subscribers) {
    fn(next);
  }
}

export async function fetchGameUpdates(opts?: { force?: boolean }): Promise<UpdatesState> {
  const force = Boolean(opts?.force);
  if (!force && (cachedState.status === 'ready' || cachedState.status === 'empty')) {
    return cachedState;
  }
  if (!force && inflightPromise) {
    return inflightPromise;
  }

  publishState({
    ...cachedState,
    status: 'loading',
    error: null,
  });

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), UPDATES_FETCH_TIMEOUT_MS);

  const task = (async (): Promise<UpdatesState> => {
    try {
      const res = await fetch(STATIC_UPDATES_URL, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        cache: force ? 'no-store' : 'default',
      });

      if (res.status === 404) {
        const next: UpdatesState = {
          status: 'missing',
          items: [],
          bySlug: {},
          error: 'updates.json (HTTP 404)',
          fetchedAt: Date.now(),
        };
        publishState(next);
        return next;
      }

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const rawText = await res.text();
      const trimmed = rawText.trim();

      // Static SPA fallback returns index.html with 200 when updates.json does not exist yet.
      if (
        contentType.includes('text/html') ||
        trimmed.startsWith('<!doctype') ||
        trimmed.startsWith('<html')
      ) {
        const next: UpdatesState = {
          status: 'missing',
          items: [],
          bySlug: {},
          error: 'updates.json not found',
          fetchedAt: Date.now(),
        };
        publishState(next);
        return next;
      }

      if (!trimmed) {
        const next: UpdatesState = {
          status: 'empty',
          items: [],
          bySlug: {},
          error: null,
          fetchedAt: Date.now(),
        };
        publishState(next);
        return next;
      }

      const parsed = JSON.parse(trimmed) as unknown;
      const items = normalizeUpdatesPayload(parsed);
      const bySlug: Record<string, GameUpdateRecord> = {};
      for (const item of items) {
        bySlug[item.slug] = item;
      }

      const next: UpdatesState = {
        status: items.length > 0 ? 'ready' : 'empty',
        items,
        bySlug,
        error: null,
        fetchedAt: Date.now(),
      };
      publishState(next);
      return next;
    } catch (err) {
      const reason =
        err instanceof Error && err.name === 'AbortError'
          ? 'timeout'
          : err instanceof Error
            ? err.message
            : 'network_error';
      const next: UpdatesState = {
        status: 'error',
        items: cachedState.items,
        bySlug: cachedState.bySlug,
        error: reason,
        fetchedAt: Date.now(),
      };
      publishState(next);
      return next;
    } finally {
      window.clearTimeout(timer);
      inflightPromise = null;
    }
  })();

  inflightPromise = task;
  return task;
}

export function useGameUpdates(): UpdatesState & { refresh: (force?: boolean) => Promise<UpdatesState> } {
  const [state, setState] = useState<UpdatesState>(cachedState);

  useEffect(() => {
    subscribers.add(setState);
    if (cachedState.status === 'idle') {
      void fetchGameUpdates();
    } else {
      setState(cachedState);
    }
    return () => {
      subscribers.delete(setState);
    };
  }, []);

  const refresh = useCallback((force = true) => fetchGameUpdates({ force }), []);

  return {
    ...state,
    refresh,
  };
}

// Lightweight cross-page selection helper so "Details -> See all devlogs" jumps straight to the matching game filter.
let pendingSelectedSlug: string | null = null;

export function setPendingUpdatesSlug(slug: string | null): void {
  pendingSelectedSlug = slug;
}

export function consumePendingUpdatesSlug(): string | null {
  const val = pendingSelectedSlug;
  pendingSelectedSlug = null;
  if (val) return val;
  if (typeof window === 'undefined') return null;
  try {
    const hash = window.location.hash || '';
    const qIdx = hash.indexOf('?');
    if (qIdx >= 0) {
      const params = new URLSearchParams(hash.slice(qIdx + 1));
      const gameParam = params.get('game');
      if (gameParam) return gameParam;
    }
  } catch {
    // ignore
  }
  return null;
}

export function formatDevlogDate(raw: string, lang: string): string {
  if (!raw) return '';
  const ts = parseDateMs(raw);
  if (ts === null) return raw;
  try {
    const locale =
      lang === 'th'
        ? 'th-TH'
        : lang === 'ja'
          ? 'ja-JP'
          : lang === 'ko'
            ? 'ko-KR'
            : lang === 'zh'
              ? 'zh-CN'
              : 'en-US';
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(new Date(ts));
  } catch {
    return raw;
  }
}
