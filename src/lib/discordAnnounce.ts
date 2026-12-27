import { auth } from './firebase';
import type { ProjectStatus } from './types';

export const DISCORD_ANNOUNCE_CHANNEL_ID = '1334788612763680849';
export const DEFAULT_BGT_PROJECTS_URL = 'https://bgt-duz.pages.dev/#/projects';

export type DiscordAnnounceType = 'next_project' | 'update';

export interface DiscordAnnouncePayload {
  type: DiscordAnnounceType;
  title: string;
  status: ProjectStatus;
  progress: number;
  note: string;
  coverUrl: string;
  linkUrl: string;
  bgtUrl?: string;
}

export interface DiscordAnnounceResponse {
  ok: boolean;
  message?: string;
  messageId?: string;
  channelId?: string;
  error?: string;
}

export const DISCORD_EMBED_STATUS_META: Record<
  ProjectStatus,
  { label: string; colorHex: string; barFill: string }
> = {
  translating: { label: 'กำลังแปล', colorHex: '#38bdf8', barFill: '🟦' },
  qc: { label: 'กำลังตรวจทาน (QC)', colorHex: '#f59e0b', barFill: '🟨' },
  testing: { label: 'กำลังทดสอบบั๊ก', colorHex: '#f59e0b', barFill: '🟨' },
  updating: { label: 'กำลังอัปเดตเวอร์ชัน', colorHex: '#a855f7', barFill: '🟪' },
  paused: { label: 'พักโปรเจกต์ชั่วคราว', colorHex: '#64748b', barFill: '⬜' },
  completed: { label: 'แปลเสร็จแล้ว', colorHex: '#10b981', barFill: '🟩' },
  released: { label: 'ปล่อยดาวน์โหลดแล้ว', colorHex: '#10b981', barFill: '🟩' },
  updated: { label: 'อัปเดตเสร็จแล้ว', colorHex: '#10b981', barFill: '🟩' },
};

export function buildDiscordProgressBar(progress: number, status: ProjectStatus): string {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
  const fillChar = DISCORD_EMBED_STATUS_META[status]?.barFill || '🟦';
  const filledCount = Math.round(clamped / 10);
  return `${fillChar.repeat(filledCount)}${'⬛'.repeat(10 - filledCount)}`;
}

export function isPublicHttpsUrl(raw: string): boolean {
  const s = String(raw || '').trim();
  if (!s) return false;
  try {
    const parsed = new URL(s);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
  } catch {
    return false;
  }
}

export async function sendDiscordAnnouncement(
  payload: DiscordAnnouncePayload
): Promise<DiscordAnnounceResponse> {
  const user = auth?.currentUser;
  if (!user) {
    return {
      ok: false,
      error: 'กรุณาเชื่อมบัญชีแอดมิน Firebase (เข้าสู่ระบบแอดมินอีกครั้ง) ก่อนส่งประกาศลง Discord',
    };
  }

  let idToken = '';
  try {
    idToken = await user.getIdToken(false);
  } catch {
    return {
      ok: false,
      error: 'ไม่สามารถสร้างโทเค็นยืนยันตัวตนได้ กรุณาลองออกจากระบบแล้วเข้าใหม่',
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 14_000);
  try {
    const res = await fetch('/api/discord/announce', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    let data: DiscordAnnounceResponse | null = null;
    try {
      data = (await res.json()) as DiscordAnnounceResponse;
    } catch {
      data = null;
    }

    if (!res.ok || !data?.ok) {
      return {
        ok: false,
        error:
          data?.error ||
          `ส่งประกาศไม่สำเร็จ (HTTP ${res.status}) — ตรวจสอบว่าเซิร์ฟเวอร์มี API /api/discord/announce พร้อมใช้งาน`,
      };
    }

    return data;
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      error: isAbort
        ? 'การเชื่อมต่อหมดเวลา กรุณาลองใหม่อีกครั้ง'
        : 'เชื่อมต่อเซิร์ฟเวอร์ประกาศ Discord ไม่สำเร็จ (กรุณาใช้งานบนเว็บไซต์ที่ deploy บน Cloudflare Pages)',
    };
  } finally {
    window.clearTimeout(timer);
  }
}
