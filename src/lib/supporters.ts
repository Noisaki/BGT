import { useEffect, useState } from 'react';
import { get, ref, remove, set } from 'firebase/database';
import { db } from './firebase';
import type { SiteLang } from './i18n';
import { isSafeDbKey } from './rules';

export const DISCORD_DONATION_WEBHOOK_STORAGE_KEY = 'bgt_discord_donation_webhook_url';

export type SupporterTierId = 'supporter' | 'chronicle' | 'guardian' | 'special';

export interface SupporterTierOption {
  id: SupporterTierId;
  emoji: string;
  color: number;
  label: Record<SiteLang, string>;
  badgeClass: string;
}

export const SUPPORTER_TIERS: readonly SupporterTierOption[] = [
  {
    id: 'supporter',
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

export interface SupporterEntry {
  id: string;
  name: string;
  tier: string;
  note: string;
  hideAmount: boolean;
  amount?: number;
  createdAt: number;
}

export interface SaveSupporterInput {
  name: string;
  tier: SupporterTierId;
  amount?: number | null;
  hideAmount: boolean;
  note?: string;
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

function normalizeSupporterRecord(id: string, raw: Record<string, unknown>): SupporterEntry | null {
  const name = String(raw.name || '').trim().slice(0, 80);
  if (!name) return null;
  const tier = String(raw.tier || 'supporter').trim().slice(0, 80);
  const note = String(raw.note || '').trim().slice(0, 300);
  const hideAmount = raw.hideAmount === true;
  const rawAmt = typeof raw.amount === 'number' ? raw.amount : Number(raw.amount);
  const hasValidAmt = !hideAmount && Number.isFinite(rawAmt) && rawAmt > 0;
  const createdAt = Number(raw.createdAt) || 0;

  return {
    id,
    name,
    tier,
    note,
    hideAmount,
    ...(hasValidAmt ? { amount: rawAmt } : {}),
    createdAt,
  };
}

let cachedSupporters: SupporterEntry[] = [];
let hasFetchedSupporters = false;
let inflightSupporters: Promise<SupporterEntry[]> | null = null;
const supportersListeners = new Set<(next: SupporterEntry[]) => void>();

function publishSupporters(next: SupporterEntry[]): void {
  cachedSupporters = next;
  hasFetchedSupporters = true;
  for (const fn of supportersListeners) {
    fn(next);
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
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      publishSupporters(list);
      return list;
    } catch {
      return cachedSupporters;
    } finally {
      inflightSupporters = null;
    }
  })();

  inflightSupporters = task;
  return task;
}

export function useRecentSupporters(limit = 5): {
  supporters: SupporterEntry[];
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

  return {
    supporters: list.slice(0, Math.max(0, limit)),
    loading,
    refresh: () => fetchRecentSupporters({ force: true }),
  };
}

export async function saveSupporterToFirebase(
  input: SaveSupporterInput
): Promise<{ ok: boolean; entry?: SupporterEntry; error?: string }> {
  if (!db) {
    return { ok: false, error: 'ยังไม่ได้เชื่อมต่อ Firebase' };
  }
  const name = input.name.trim().slice(0, 80);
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

  const id = `sup_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  if (!isSafeDbKey(id)) {
    return { ok: false, error: 'รหัสผู้สนับสนุนไม่ถูกต้อง' };
  }

  const createdAt = Date.now();
  // Privacy: omit `amount` completely from the public Firebase node when hideAmount is true.
  const payload: SupporterEntry = {
    id,
    name,
    tier: tierMeta.id,
    note,
    hideAmount,
    ...(parsedAmount !== undefined && !hideAmount ? { amount: parsedAmount } : {}),
    createdAt,
  };

  try {
    await set(ref(db, `supporters/${id}`), payload);
    const next = [payload, ...cachedSupporters.filter((s) => s.id !== id)].sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    );
    publishSupporters(next);
    return {
      ok: true,
      // Return full amount info separately for optional Discord message only when not hidden.
      entry: payload,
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

export async function deleteSupporterFromFirebase(
  id: string
): Promise<{ ok: boolean; error?: string }> {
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
