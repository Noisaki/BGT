import { useEffect, useMemo, useState } from 'react';
import { get, ref, remove, set } from 'firebase/database';
import { db } from './firebase';
import type { SiteLang } from './i18n';
import { isSafeDbKey } from './rules';

export const DISCORD_DONATION_WEBHOOK_STORAGE_KEY = 'bgt_discord_donation_webhook_url';

export type SupporterTierId = 'supporter' | 'chronicle' | 'guardian' | 'special';

export interface SupporterTierOption {
  id: SupporterTierId;
  rankOrder: number;
  minAmount: number;
  emoji: string;
  color: number;
  label: Record<SiteLang, string>;
  badgeClass: string;
}

export const SUPPORTER_TIERS: readonly SupporterTierOption[] = [
  {
    id: 'supporter',
    rankOrder: 1,
    minAmount: 0,
    emoji: '🦴',
    color: 0x10b981,
    label: {
      th: 'ผู้สนับสนุนทั่วไป',
      en: 'Community Supporter',
      ja: 'サポーター',
      ko: '커뮤니티 서포터',
      zh: '社区支持者',
    },
    badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30',
  },
  {
    id: 'chronicle',
    rankOrder: 2,
    minAmount: 300,
    emoji: '📜',
    color: 0x38bdf8,
    label: {
      th: 'ผู้ร่วมจารึก',
      en: 'Chronicle Supporter',
      ja: '記録支援者',
      ko: '크로니클 서포터',
      zh: '铭记支持者',
    },
    badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30',
  },
  {
    id: 'guardian',
    rankOrder: 3,
    minAmount: 500,
    emoji: '💖',
    color: 0xf472b6,
    label: {
      th: 'ผู้พิทักษ์หัวใจ',
      en: 'Heart Guardian',
      ja: 'ハートガーディアン',
      ko: '하트 가디언',
      zh: '爱心守护者',
    },
    badgeClass: 'bg-pink-500/15 text-pink-700 dark:text-pink-300 border-pink-500/30',
  },
  {
    id: 'special',
    rankOrder: 4,
    minAmount: 1000,
    emoji: '👑',
    color: 0xfbbf24,
    label: {
      th: 'ผู้สนับสนุนพิเศษ',
      en: 'Special Supporter',
      ja: '特別サポーター',
      ko: '특별 서포터',
      zh: '特别支持者',
    },
    badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  },
];

export function resolveSupporterTier(rawTier: string | undefined | null): SupporterTierOption {
  const key = String(rawTier || '').trim();
  const byId = SUPPORTER_TIERS.find((t) => t.id === key);
  if (byId) return byId;
  const byThai = SUPPORTER_TIERS.find((t) => t.label.th === key);
  if (byThai) return byThai;
  return SUPPORTER_TIERS[0];
}

/**
 * Automatically derives the recommended supporter tier from a total donation amount (THB).
 */
export function calculateSupporterTierFromAmount(totalAmount: number): SupporterTierId {
  const amount = Number(totalAmount) || 0;
  if (amount >= 1000) return 'special';
  if (amount >= 500) return 'guardian';
  if (amount >= 300) return 'chronicle';
  return 'supporter';
}

export function pickHigherSupporterTier(
  a: string | undefined | null,
  b: string | undefined | null
): SupporterTierId {
  const tierA = resolveSupporterTier(a);
  const tierB = resolveSupporterTier(b);
  return tierA.rankOrder >= tierB.rankOrder ? tierA.id : tierB.id;
}

/**
 * Normalizes a supporter name for case-insensitive, whitespace-trimmed matching
 * so repeated donations under the same name aggregate cleanly.
 */
export function normalizeSupporterNameKey(rawName: string | undefined | null): string {
  return String(rawName || '')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export interface SupporterEntry {
  id: string;
  name: string;
  tier: string;
  note: string;
  hideAmount: boolean;
  amount?: number;
  userId?: string;
  slipId?: string;
  createdAt: number;
  updatedAt?: number;
}

export interface AggregatedSupporter {
  key: string;
  name: string;
  tier: SupporterTierId;
  totalAmount: number;
  hasVisibleAmount: boolean;
  donationCount: number;
  hiddenCount: number;
  latestAt: number;
  latestNote: string;
  userId?: string;
  history: SupporterEntry[];
  rank: number;
}

export interface SaveSupporterInput {
  name: string;
  tier: SupporterTierId;
  amount?: number | null;
  hideAmount: boolean;
  note?: string;
  /** Optional linked account UID (preserved on update if omitted). */
  userId?: string | null;
  /** Optional originating donation slip ID. */
  slipId?: string | null;
  /** Optional epoch ms timestamp (defaults to now on create, preserved on update). */
  createdAt?: number | null;
}

export interface SupporterAdminGuard {
  /** Must be explicitly true (verified Discord admin) before any write/update/delete. */
  isAdmin: boolean;
}

export function isValidDiscordWebhookUrl(raw: string): boolean {
  const cleaned = (raw || '').trim();
  if (!cleaned) return false;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    const allowedHosts = new Set([
      'discord.com',
      'discordapp.com',
      'canary.discord.com',
      'ptb.discord.com',
    ]);
    if (!allowedHosts.has(host)) return false;
    return /^\/api\/(?:v\d+\/)?webhooks\/\d+\/[A-Za-z0-9._-]+$/.test(parsed.pathname);
  } catch {
    return false;
  }
}

export function readDonationWebhookUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    return (window.localStorage.getItem(DISCORD_DONATION_WEBHOOK_STORAGE_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function writeDonationWebhookUrl(url: string): void {
  if (typeof window === 'undefined') return;
  try {
    const cleaned = url.trim();
    if (!cleaned) {
      window.localStorage.removeItem(DISCORD_DONATION_WEBHOOK_STORAGE_KEY);
    } else {
      window.localStorage.setItem(DISCORD_DONATION_WEBHOOK_STORAGE_KEY, cleaned);
    }
  } catch {
    // ignore storage errors
  }
}

function getLocaleForLang(lang: SiteLang): string {
  switch (lang) {
    case 'th':
      return 'th-TH';
    case 'ja':
      return 'ja-JP';
    case 'ko':
      return 'ko-KR';
    case 'zh':
      return 'zh-CN';
    default:
      return 'en-US';
  }
}

/**
 * Formats a donation timestamp cleanly (e.g. "2 ม.ค. 2570 • 00:35").
 * Returns "-" for legacy records that lack a valid timestamp.
 */
export function formatSupporterDateTime(
  ts: number | undefined | null,
  lang: SiteLang = 'th'
): string {
  const value = Number(ts) || 0;
  if (!Number.isFinite(value) || value <= 0) return '-';
  try {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return '-';
    const locale = getLocaleForLang(lang);
    const datePart = new Intl.DateTimeFormat(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    }).format(d);
    const timePart = new Intl.DateTimeFormat(locale, {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(d);
    return `${datePart} • ${timePart}`;
  } catch {
    return '-';
  }
}

/**
 * Converts epoch ms into a value compatible with `<input type="datetime-local">`.
 */
export function toDatetimeLocalValue(ts: number | undefined | null): string {
  const value = Number(ts);
  const d = Number.isFinite(value) && value > 0 ? new Date(value) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Parses a `<input type="datetime-local">` string back into epoch ms.
 */
export function fromDatetimeLocalValue(raw: string): number | null {
  const cleaned = String(raw || '').trim();
  if (!cleaned) return null;
  const parsed = new Date(cleaned).getTime();
  if (!Number.isFinite(parsed) || parsed <= 0) return null;
  return parsed;
}

function normalizeSupporterRecord(id: string, raw: Record<string, unknown>): SupporterEntry | null {
  const safeId = String(id || '').trim() || `legacy_${Math.random().toString(36).slice(2, 8)}`;
  const name = String(raw.name || '').trim().slice(0, 80);
  if (!name) return null;
  const tier = String(raw.tier || 'supporter').trim().slice(0, 80);
  const note = String(raw.note || '').trim().slice(0, 300);
  const hideAmount = raw.hideAmount === true;
  const rawAmt = typeof raw.amount === 'number' ? raw.amount : Number(raw.amount);
  const hasValidAmt = !hideAmount && Number.isFinite(rawAmt) && rawAmt > 0;
  const rawCreated = Number(raw.createdAt);
  const createdAt = Number.isFinite(rawCreated) && rawCreated > 0 ? rawCreated : 0;
  const rawUpdated = Number(raw.updatedAt);
  const updatedAt = Number.isFinite(rawUpdated) && rawUpdated > 0 ? rawUpdated : undefined;
  const rawUserId = String(raw.userId || raw.uid || '').trim().slice(0, 128);
  const userId = rawUserId && isSafeDbKey(rawUserId) ? rawUserId : undefined;
  const rawSlipId = String(raw.slipId || '').trim().slice(0, 128);
  const slipId = rawSlipId && isSafeDbKey(rawSlipId) ? rawSlipId : undefined;

  return {
    id: safeId,
    name,
    tier,
    note,
    hideAmount,
    ...(hasValidAmt ? { amount: rawAmt } : {}),
    ...(userId ? { userId } : {}),
    ...(slipId ? { slipId } : {}),
    createdAt,
    ...(updatedAt ? { updatedAt } : {}),
  };
}

export function sortSupportersByRecent(entries: readonly SupporterEntry[]): SupporterEntry[] {
  return [...entries].sort((a, b) => {
    const diff = (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
    if (diff !== 0) return diff;
    return String(b.id || '').localeCompare(String(a.id || ''));
  });
}

/**
 * Aggregates individual donation records by normalized supporter name (case-insensitive & trimmed).
 * Preserves full individual donation history and computes total donated + highest/auto tier.
 */
export function aggregateSupporters(entries: readonly SupporterEntry[]): AggregatedSupporter[] {
  const map = new Map<
    string,
    {
      key: string;
      name: string;
      totalAmount: number;
      hasVisibleAmount: boolean;
      donationCount: number;
      hiddenCount: number;
      latestAt: number;
      latestNote: string;
      userId?: string;
      highestManualTier: SupporterTierId;
      history: SupporterEntry[];
    }
  >();

  // Process newest first so display name casing, latestNote, and linked userId come from the newest record.
  const ordered = sortSupportersByRecent(entries);

  for (const entry of ordered) {
    const key = normalizeSupporterNameKey(entry.name);
    if (!key) continue;

    const visibleAmt =
      !entry.hideAmount && typeof entry.amount === 'number' && Number.isFinite(entry.amount) && entry.amount > 0
        ? entry.amount
        : 0;
    const validUserId = entry.userId && isSafeDbKey(entry.userId) ? entry.userId : undefined;

    const existing = map.get(key);
    if (!existing) {
      map.set(key, {
        key,
        name: entry.name.trim(),
        totalAmount: visibleAmt,
        hasVisibleAmount: visibleAmt > 0,
        donationCount: 1,
        hiddenCount: entry.hideAmount ? 1 : 0,
        latestAt: Number(entry.createdAt) || 0,
        latestNote: entry.note || '',
        userId: validUserId,
        highestManualTier: resolveSupporterTier(entry.tier).id,
        history: [entry],
      });
    } else {
      existing.totalAmount += visibleAmt;
      if (visibleAmt > 0) existing.hasVisibleAmount = true;
      existing.donationCount += 1;
      if (entry.hideAmount) existing.hiddenCount += 1;
      if ((Number(entry.createdAt) || 0) > existing.latestAt) {
        existing.latestAt = Number(entry.createdAt) || 0;
        existing.name = entry.name.trim();
      }
      if (!existing.latestNote && entry.note) {
        existing.latestNote = entry.note;
      }
      if (!existing.userId && validUserId) {
        existing.userId = validUserId;
      }
      existing.highestManualTier = pickHigherSupporterTier(existing.highestManualTier, entry.tier);
      existing.history.push(entry);
    }
  }

  const aggregated = Array.from(map.values()).map((g) => {
    const autoTier = g.hasVisibleAmount
      ? calculateSupporterTierFromAmount(g.totalAmount)
      : 'supporter';
    const finalTier = pickHigherSupporterTier(g.highestManualTier, autoTier);
    const roundedTotal = Math.round(g.totalAmount * 100) / 100;
    return {
      key: g.key,
      name: g.name,
      tier: finalTier,
      totalAmount: roundedTotal,
      hasVisibleAmount: g.hasVisibleAmount,
      donationCount: g.donationCount,
      hiddenCount: g.hiddenCount,
      latestAt: g.latestAt,
      latestNote: g.latestNote,
      ...(g.userId ? { userId: g.userId } : {}),
      history: g.history,
      rank: 0,
    };
  });

  aggregated.sort((a, b) => {
    if (a.hasVisibleAmount !== b.hasVisibleAmount) {
      return a.hasVisibleAmount ? -1 : 1;
    }
    if (b.totalAmount !== a.totalAmount) {
      return b.totalAmount - a.totalAmount;
    }
    if (b.latestAt !== a.latestAt) {
      return b.latestAt - a.latestAt;
    }
    return a.name.localeCompare(b.name);
  });

  return aggregated.map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}

let cachedSupporters: SupporterEntry[] = [];
let hasFetchedSupporters = false;
let inflightSupporters: Promise<SupporterEntry[]> | null = null;
const supportersListeners = new Set<(next: SupporterEntry[]) => void>();

function publishSupporters(next: SupporterEntry[]): void {
  cachedSupporters = sortSupportersByRecent(next);
  hasFetchedSupporters = true;
  for (const fn of supportersListeners) {
    fn(cachedSupporters);
  }
}

export async function fetchRecentSupporters(opts?: { force?: boolean }): Promise<SupporterEntry[]> {
  if (!db) return [];
  const force = Boolean(opts?.force);
  if (!force && hasFetchedSupporters) {
    return cachedSupporters;
  }
  if (!force && inflightSupporters) {
    return inflightSupporters;
  }

  const task = (async () => {
    try {
      const snap = await get(ref(db, 'supporters'));
      const raw = (snap.val() as Record<string, Record<string, unknown>> | null) || {};
      const list: SupporterEntry[] = [];
      for (const [id, val] of Object.entries(raw)) {
        if (!val || typeof val !== 'object') continue;
        const normalized = normalizeSupporterRecord(id, val);
        if (normalized) list.push(normalized);
      }
      const sorted = sortSupportersByRecent(list);
      publishSupporters(sorted);
      return sorted;
    } catch {
      return cachedSupporters;
    } finally {
      inflightSupporters = null;
    }
  })();

  inflightSupporters = task;
  return task;
}

/**
 * Full supporters & donation log hook (does NOT truncate older records).
 */
export function useSupporters(): {
  entries: SupporterEntry[];
  topSupporters: AggregatedSupporter[];
  uniqueNames: string[];
  totalVisibleAmount: number;
  loading: boolean;
  refresh: () => Promise<SupporterEntry[]>;
} {
  const [list, setList] = useState<SupporterEntry[]>(cachedSupporters);
  const [loading, setLoading] = useState<boolean>(!hasFetchedSupporters);

  useEffect(() => {
    supportersListeners.add(setList);
    let mounted = true;
    if (!hasFetchedSupporters) {
      setLoading(true);
      void fetchRecentSupporters().finally(() => {
        if (mounted) setLoading(false);
      });
    } else {
      setList(cachedSupporters);
      setLoading(false);
    }
    return () => {
      mounted = false;
      supportersListeners.delete(setList);
    };
  }, []);

  const topSupporters = useMemo(() => aggregateSupporters(list), [list]);

  const uniqueNames = useMemo(
    () => topSupporters.map((s) => s.name).sort((a, b) => a.localeCompare(b, 'th')),
    [topSupporters]
  );

  const totalVisibleAmount = useMemo(
    () =>
      Math.round(
        topSupporters.reduce((sum, s) => sum + (s.hasVisibleAmount ? s.totalAmount : 0), 0) * 100
      ) / 100,
    [topSupporters]
  );

  return {
    entries: list,
    topSupporters,
    uniqueNames,
    totalVisibleAmount,
    loading,
    refresh: () => fetchRecentSupporters({ force: true }),
  };
}

export function useRecentSupporters(limit = 5): {
  supporters: SupporterEntry[];
  loading: boolean;
  refresh: () => Promise<SupporterEntry[]>;
} {
  const { entries, loading, refresh } = useSupporters();
  return {
    supporters: entries.slice(0, Math.max(0, limit)),
    loading,
    refresh,
  };
}

export function generateSupporterId(): string {
  return `sup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Adds/replaces a supporter record inside the live in-memory cache so Top & Recent
 * views reflect atomic multi-path writes (such as slip approvals) immediately.
 */
export function registerSupporterInCache(entry: SupporterEntry): void {
  publishSupporters([entry, ...cachedSupporters.filter((s) => s.id !== entry.id)]);
}

/**
 * Computes a user's public supporter summary from aggregated/live supporter records.
 */
export function getSupporterSummaryForUser(
  uid: string | undefined | null,
  entries: readonly SupporterEntry[] = cachedSupporters
): {
  totalVisibleAmount: number;
  hasVisibleAmount: boolean;
  hasAnyHidden: boolean;
  donationCount: number;
  highestTier: SupporterTierId | null;
} {
  if (!uid || !isSafeDbKey(uid)) {
    return {
      totalVisibleAmount: 0,
      hasVisibleAmount: false,
      hasAnyHidden: false,
      donationCount: 0,
      highestTier: null,
    };
  }
  const matching = entries.filter((e) => e.userId === uid);
  const aggregatedGroups = aggregateSupporters(entries).filter((g) => g.userId === uid);
  if (matching.length === 0 && aggregatedGroups.length === 0) {
    return {
      totalVisibleAmount: 0,
      hasVisibleAmount: false,
      hasAnyHidden: false,
      donationCount: 0,
      highestTier: null,
    };
  }
  let total = 0;
  let hasVisible = false;
  let hasHidden = false;
  let highest: SupporterTierId = 'supporter';
  let donationCount = 0;
  for (const g of aggregatedGroups) {
    if (g.hasVisibleAmount) {
      total += g.totalAmount;
      hasVisible = true;
    }
    if (g.hiddenCount > 0) {
      hasHidden = true;
    }
    donationCount += g.donationCount;
    highest = pickHigherSupporterTier(highest, g.tier);
  }
  if (aggregatedGroups.length === 0) {
    for (const e of matching) {
      if (e.hideAmount) {
        hasHidden = true;
      } else if (typeof e.amount === 'number' && Number.isFinite(e.amount) && e.amount > 0) {
        total += e.amount;
        hasVisible = true;
      }
      donationCount += 1;
      highest = pickHigherSupporterTier(highest, e.tier);
    }
  }
  const roundedTotal = Math.round(total * 100) / 100;
  if (hasVisible) {
    highest = pickHigherSupporterTier(highest, calculateSupporterTierFromAmount(roundedTotal));
  }
  return {
    totalVisibleAmount: roundedTotal,
    hasVisibleAmount: hasVisible,
    hasAnyHidden: hasHidden,
    donationCount,
    highestTier: highest,
  };
}

export function buildSupporterPayload(
  id: string,
  input: SaveSupporterInput,
  fallbackCreatedAt: number,
  updatedAt?: number,
  fallbackUserId?: string,
  fallbackSlipId?: string
): { ok: true; payload: SupporterEntry } | { ok: false; error: string } {
  const name = input.name.trim().replace(/\s+/g, ' ').slice(0, 80);
  if (!name) {
    return { ok: false, error: 'กรุณากรอกชื่อผู้สนับสนุน' };
  }
  const tierMeta = resolveSupporterTier(input.tier);
  const note = (input.note || '').trim().slice(0, 300);
  const hideAmount = Boolean(input.hideAmount);
  const parsedAmount =
    typeof input.amount === 'number' && Number.isFinite(input.amount) && input.amount > 0
      ? Math.min(1_000_000, Math.round(input.amount * 100) / 100)
      : undefined;

  const createdAt =
    typeof input.createdAt === 'number' && Number.isFinite(input.createdAt) && input.createdAt > 0
      ? Math.round(input.createdAt)
      : fallbackCreatedAt;

  const rawUserId =
    input.userId !== undefined
      ? String(input.userId || '').trim().slice(0, 128)
      : String(fallbackUserId || '').trim().slice(0, 128);
  const userId = rawUserId && isSafeDbKey(rawUserId) ? rawUserId : undefined;

  const rawSlipId =
    input.slipId !== undefined
      ? String(input.slipId || '').trim().slice(0, 128)
      : String(fallbackSlipId || '').trim().slice(0, 128);
  const slipId = rawSlipId && isSafeDbKey(rawSlipId) ? rawSlipId : undefined;

  // Privacy: omit `amount` completely from the public Firebase node when hideAmount is true.
  const payload: SupporterEntry = {
    id,
    name,
    tier: tierMeta.id,
    note,
    hideAmount,
    ...(parsedAmount !== undefined && !hideAmount ? { amount: parsedAmount } : {}),
    ...(userId ? { userId } : {}),
    ...(slipId ? { slipId } : {}),
    createdAt,
    ...(updatedAt ? { updatedAt } : {}),
  };

  return { ok: true, payload };
}

export async function saveSupporterToFirebase(
  input: SaveSupporterInput,
  guard?: SupporterAdminGuard
): Promise<{ ok: boolean; entry?: SupporterEntry; error?: string }> {
  if (!guard?.isAdmin) {
    return { ok: false, error: '⛔ เฉพาะแอดมินเท่านั้นที่สามารถบันทึกรายการบริจาคได้' };
  }
  if (!db) {
    return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  }

  const id = generateSupporterId();
  if (!isSafeDbKey(id)) {
    return { ok: false, error: 'รหัสผู้สนับสนุนไม่ถูกต้อง' };
  }

  const built = buildSupporterPayload(id, input, Date.now());
  if (!built.ok) {
    return { ok: false, error: built.error };
  }

  try {
    await set(ref(db, `supporters/${id}`), built.payload);
    publishSupporters([built.payload, ...cachedSupporters.filter((s) => s.id !== id)]);
    return {
      ok: true,
      entry: built.payload,
    };
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    return {
      ok: false,
      error:
        code === 'PERMISSION_DENIED'
          ? 'ไม่มีสิทธิ์บันทึกข้อมูลผู้สนับสนุน กรุณาตรวจสอบสิทธิ์แอดมิน'
          : 'บันทึกข้อมูลผู้สนับสนุนไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    };
  }
}

export async function updateSupporterInFirebase(
  id: string,
  input: SaveSupporterInput,
  guard?: SupporterAdminGuard
): Promise<{ ok: boolean; entry?: SupporterEntry; error?: string }> {
  if (!guard?.isAdmin) {
    return { ok: false, error: '⛔ เฉพาะแอดมินเท่านั้นที่สามารถแก้ไขรายการบริจาคได้' };
  }
  if (!db || !isSafeDbKey(id)) {
    return { ok: false, error: 'ไม่สามารถแก้ไขรายการนี้ได้' };
  }

  const existing = cachedSupporters.find((s) => s.id === id);
  const built = buildSupporterPayload(
    id,
    input,
    existing?.createdAt || 0,
    Date.now(),
    existing?.userId,
    existing?.slipId
  );
  if (!built.ok) {
    return { ok: false, error: built.error };
  }

  try {
    await set(ref(db, `supporters/${id}`), built.payload);
    publishSupporters([built.payload, ...cachedSupporters.filter((s) => s.id !== id)]);
    return {
      ok: true,
      entry: built.payload,
    };
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    return {
      ok: false,
      error:
        code === 'PERMISSION_DENIED'
          ? 'ไม่มีสิทธิ์แก้ไขข้อมูลผู้สนับสนุน กรุณาตรวจสอบสิทธิ์แอดมิน'
          : 'แก้ไขข้อมูลผู้สนับสนุนไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    };
  }
}

export async function deleteSupporterFromFirebase(
  id: string,
  guard?: SupporterAdminGuard
): Promise<{ ok: boolean; error?: string }> {
  if (!guard?.isAdmin) {
    return { ok: false, error: '⛔ เฉพาะแอดมินเท่านั้นที่สามารถลบรายการบริจาคได้' };
  }
  if (!db || !isSafeDbKey(id)) {
    return { ok: false, error: 'ไม่สามารถลบรายการได้' };
  }
  try {
    await remove(ref(db, `supporters/${id}`));
    publishSupporters(cachedSupporters.filter((s) => s.id !== id));
    return { ok: true };
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    return {
      ok: false,
      error:
        code === 'PERMISSION_DENIED'
          ? 'ไม่มีสิทธิ์ลบข้อมูลผู้สนับสนุน กรุณาตรวจสอบสิทธิ์แอดมิน'
          : 'ลบข้อมูลผู้สนับสนุนไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    };
  }
}

export async function sendDonationThankYouWebhook(
  webhookUrl: string,
  entry: SupporterEntry
): Promise<{ ok: boolean; error?: string }> {
  const cleanedUrl = webhookUrl.trim();
  if (!isValidDiscordWebhookUrl(cleanedUrl)) {
    return { ok: false, error: 'รูปแบบ Discord Webhook URL ไม่ถูกต้อง' };
  }

  const tierMeta = resolveSupporterTier(entry.tier);
  const fields: { name: string; value: string; inline: boolean }[] = [
    {
      name: 'ระดับยศ',
      value: `${tierMeta.emoji} ${tierMeta.label.th}`,
      inline: true,
    },
  ];

  // Respect hideAmount toggle: never include amount in Discord embed when hidden.
  if (!entry.hideAmount && typeof entry.amount === 'number' && entry.amount > 0) {
    fields.push({
      name: 'จำนวนเงิน',
      value: `${entry.amount.toLocaleString('en-US')} บาท`,
      inline: true,
    });
  }

  const embed = {
    title: `💝 ขอบคุณผู้สนับสนุน: ${entry.name}`.slice(0, 256),
    description: (
      entry.note ||
      'ขอบคุณมากที่ร่วมสนับสนุนทีมแปล Ben the Game Translator เพื่อให้โปรเจกต์เกมแปลไทยเดินหน้าต่อไปได้ครับ!'
    ).slice(0, 1000),
    color: tierMeta.color,
    fields,
    footer: { text: 'BGT • Ben the Game Translator' },
    timestamp: new Date(entry.createdAt || Date.now()).toISOString(),
  };

  try {
    const res = await fetch(cleanedUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        allowed_mentions: { parse: [] },
        embeds: [embed],
      }),
    });
    if (!res.ok) {
      return { ok: false, error: 'ส่งข้อความขอบคุณไปยัง Discord ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'เชื่อมต่อ Discord ไม่สำเร็จ' };
  }
}
