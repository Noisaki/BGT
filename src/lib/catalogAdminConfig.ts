import { get, onValue, ref, remove, set } from 'firebase/database';
import type { DiscordAnnounceCandidate } from '../components/DiscordAnnounceModal';
import type { DiscordAnnounceType } from './discordAnnounce';
import { auth, db } from './firebase';
import { isSafeDbKey, sanitizeSafeHref } from './rules';
import type { ThaiModHubGame } from './thaiModHubCatalog';
import type { ProjectStatus } from './types';

export interface CatalogAdminOverride {
  gameId: string;
  title: string;
  status: ProjectStatus;
  statusLabel: string;
  progress: number;
  isNewUpdate: boolean;
  includeInPoll: boolean;
  pollWishId: string;
  note: string;
  updatedAt: number;
}

export type CatalogOverrideMap = Record<string, CatalogAdminOverride>;

export const CATALOG_OVERRIDES_PATH = 'siteConfig/catalogOverrides';
export const DEFAULT_DISCORD_VOTE_CHANNEL = '1587326454327414935';

const VALID_STATUSES: readonly ProjectStatus[] = [
  'translating',
  'qc',
  'testing',
  'updating',
  'paused',
  'completed',
  'released',
  'updated',
];

export const CATALOG_STATUS_LABELS: Record<ProjectStatus, string> = {
  translating: 'กำลังแปล',
  updating: 'กำลังอัปเดตเวอร์ชัน',
  qc: 'กำลังตรวจทาน (QC)',
  testing: 'กำลังทดสอบบั๊ก',
  paused: 'พักชั่วคราว',
  completed: 'แปลเสร็จแล้ว',
  released: 'พร้อมเล่นแล้ว',
  updated: 'อัปเดตล่าสุดแล้ว',
};

export function toSafeCatalogKey(rawId: string): string {
  const cleaned = String(rawId || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 64);
  return cleaned || 'catalog_game';
}

function normalizeStatus(raw: unknown): ProjectStatus {
  if (typeof raw === 'string' && VALID_STATUSES.includes(raw as ProjectStatus)) {
    return raw as ProjectStatus;
  }
  return 'released';
}

function normalizeOverride(gameId: string, raw: unknown): CatalogAdminOverride | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const status = normalizeStatus(obj.status);
  const progressRaw = Number(obj.progress);
  const progress = Number.isFinite(progressRaw)
    ? Math.max(0, Math.min(100, Math.round(progressRaw)))
    : status === 'completed' || status === 'released' || status === 'updated'
      ? 100
      : 0;

  return {
    gameId: typeof obj.gameId === 'string' && obj.gameId.trim() ? obj.gameId.trim().slice(0, 80) : gameId,
    title: typeof obj.title === 'string' ? obj.title.trim().slice(0, 120) : '',
    status,
    statusLabel: typeof obj.statusLabel === 'string' ? obj.statusLabel.trim().slice(0, 48) : '',
    progress,
    isNewUpdate: obj.isNewUpdate === true,
    includeInPoll: obj.includeInPoll === true,
    pollWishId: typeof obj.pollWishId === 'string' ? obj.pollWishId.trim().slice(0, 80) : '',
    note: typeof obj.note === 'string' ? obj.note.trim().slice(0, 400) : '',
    updatedAt: typeof obj.updatedAt === 'number' && Number.isFinite(obj.updatedAt) ? obj.updatedAt : 0,
  };
}

export function subscribeCatalogOverrides(
  onUpdate: (overrides: CatalogOverrideMap) => void
): () => void {
  if (!db) {
    onUpdate({});
    return () => {};
  }
  try {
    const dbRef = ref(db, CATALOG_OVERRIDES_PATH);
    return onValue(
      dbRef,
      (snap) => {
        const val = snap.val();
        if (!val || typeof val !== 'object') {
          onUpdate({});
          return;
        }
        const map: CatalogOverrideMap = {};
        for (const [key, item] of Object.entries(val as Record<string, unknown>)) {
          const parsed = normalizeOverride(key, item);
          if (parsed) map[key] = parsed;
        }
        onUpdate(map);
      },
      () => {
        onUpdate({});
      }
    );
  } catch {
    onUpdate({});
    return () => {};
  }
}

export function inferInitialOverrideFromGame(game: ThaiModHubGame): CatalogAdminOverride {
  const statusType = String(game.statusType || '').toLowerCase();
  const statusText = String(game.status || '').toLowerCase();
  let status: ProjectStatus = 'released';
  if (statusType.includes('updat') || statusText.includes('อัปเดต')) {
    status = game.isNewUpdate ? 'updated' : 'updating';
  } else if (statusType.includes('pause') || statusText.includes('พัก')) {
    status = 'paused';
  } else if (statusType.includes('test') || statusText.includes('ทดสอบ')) {
    status = 'testing';
  } else if (statusType.includes('qc') || statusText.includes('ตรวจ')) {
    status = 'qc';
  } else if (statusType.includes('translat') || statusText.includes('กำลังแปล')) {
    status = 'translating';
  }

  return {
    gameId: game.id,
    title: game.name.slice(0, 120),
    status,
    statusLabel: (game.status || CATALOG_STATUS_LABELS[status]).slice(0, 48),
    progress: status === 'released' || status === 'updated' ? 100 : 0,
    isNewUpdate: Boolean(game.isNewUpdate),
    includeInPoll: false,
    pollWishId: '',
    note: (game.changelog || '').slice(0, 400),
    updatedAt: 0,
  };
}

export async function saveCatalogOverride(
  gameId: string,
  override: CatalogAdminOverride
): Promise<{ ok: boolean; error?: string }> {
  if (!db) {
    return { ok: false, error: 'ยังไม่ได้เชื่อมต่อฐานข้อมูล Firebase' };
  }
  const safeKey = toSafeCatalogKey(gameId);
  if (!isSafeDbKey(safeKey)) {
    return { ok: false, error: 'รหัสเกมไม่ถูกต้องสำหรับการบันทึกข้อมูล' };
  }
  try {
    const payload: CatalogAdminOverride = {
      gameId: String(override.gameId || gameId).trim().slice(0, 80),
      title: String(override.title || '').trim().slice(0, 120),
      status: normalizeStatus(override.status),
      statusLabel: String(override.statusLabel || '').trim().slice(0, 48),
      progress: Math.max(0, Math.min(100, Math.round(Number(override.progress) || 0))),
      isNewUpdate: Boolean(override.isNewUpdate),
      includeInPoll: Boolean(override.includeInPoll),
      pollWishId: String(override.pollWishId || '').trim().slice(0, 80),
      note: String(override.note || '').trim().slice(0, 400),
      updatedAt: Date.now(),
    };
    await set(ref(db, `${CATALOG_OVERRIDES_PATH}/${safeKey}`), payload);
    return { ok: true };
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    return {
      ok: false,
      error:
        code === 'PERMISSION_DENIED'
          ? 'ไม่มีสิทธิ์บันทึกสถานะเกม กรุณาเข้าสู่ระบบด้วยบัญชีแอดมิน'
          : 'บันทึกสถานะไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    };
  }
}

export async function clearCatalogOverride(
  gameId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อฐานข้อมูล Firebase' };
  const safeKey = toSafeCatalogKey(gameId);
  if (!isSafeDbKey(safeKey)) return { ok: false, error: 'รหัสเกมไม่ถูกต้อง' };
  try {
    await remove(ref(db, `${CATALOG_OVERRIDES_PATH}/${safeKey}`));
    return { ok: true };
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    return {
      ok: false,
      error:
        code === 'PERMISSION_DENIED'
          ? 'ไม่มีสิทธิ์ล้างค่าสถานะเกม กรุณาเข้าสู่ระบบด้วยบัญชีแอดมิน'
          : 'ล้างค่าไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    };
  }
}

export async function upsertCatalogGameToPoll(
  game: ThaiModHubGame,
  override: CatalogAdminOverride
): Promise<{ ok: boolean; wishId?: string; error?: string }> {
  if (!db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อฐานข้อมูล Firebase' };
  const safeKey = toSafeCatalogKey(game.id);
  const candidateId =
    override.pollWishId && isSafeDbKey(override.pollWishId)
      ? override.pollWishId
      : `cat_${safeKey}`;

  if (!isSafeDbKey(candidateId)) {
    return { ok: false, error: 'รหัสรายการโพลไม่ถูกต้อง' };
  }

  try {
    const itemRef = ref(db, `game_requests/${candidateId}`);
    const existingSnap = await get(itemRef);
    const existing = existingSnap.exists() ? (existingSnap.val() as Record<string, unknown>) : null;
    const preservedVotes =
      existing && typeof existing.votes === 'number' && Number.isFinite(existing.votes)
        ? Math.max(0, Math.floor(existing.votes))
        : 0;

    const safeUrl = sanitizeSafeHref(game.legacyItchUrl || game.storeUrl || '');
    const safeCover = sanitizeSafeHref(game.bannerUrl || game.iconUrl || '');
    const rawNote =
      override.note.trim() ||
      `อัปเดตสถานะจาก Catalog: ${override.statusLabel || CATALOG_STATUS_LABELS[override.status]}`;

    const record: Record<string, unknown> = {
      id: candidateId,
      title: String(override.title || game.name).trim().slice(0, 120),
      note: rawNote.slice(0, 400),
      genre: String(game.category || 'VN').trim().slice(0, 40),
      url: safeUrl.slice(0, 500),
      cover: safeCover.slice(0, 2000),
      votes: preservedVotes,
      source: 'catalog',
      byUid: auth?.currentUser?.uid || (typeof existing?.byUid === 'string' ? existing.byUid : 'admin'),
      byName: 'BGT Admin (Catalog)',
      createdAt:
        existing && typeof existing.createdAt === 'number' ? existing.createdAt : Date.now(),
      updatedAt: Date.now(),
    };

    await set(itemRef, record);
    return { ok: true, wishId: candidateId };
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    return {
      ok: false,
      error:
        code === 'PERMISSION_DENIED'
          ? 'ไม่มีสิทธิ์เพิ่มเกมเข้าโพล กรุณาเข้าสู่ระบบด้วยบัญชีแอดมิน'
          : 'เพิ่มเกมเข้าโพลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    };
  }
}

export async function removeCatalogGameFromPoll(
  wishId: string
): Promise<{ ok: boolean; error?: string }> {
  if (!db) return { ok: false, error: 'ยังไม่ได้เชื่อมต่อฐานข้อมูล Firebase' };
  const cleanId = String(wishId || '').trim();
  if (!cleanId || !isSafeDbKey(cleanId)) {
    return { ok: false, error: 'ไม่พบรหัสรายการโพลที่ต้องการนำออก' };
  }
  try {
    await remove(ref(db, `game_requests/${cleanId}`));
    return { ok: true };
  } catch (err) {
    const code = (err as { code?: string } | null)?.code;
    return {
      ok: false,
      error:
        code === 'PERMISSION_DENIED'
          ? 'ไม่มีสิทธิ์นำเกมออกจากโพล กรุณาเข้าสู่ระบบด้วยบัญชีแอดมิน'
          : 'นำเกมออกจากโพลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    };
  }
}

export async function triggerDiscordVoteBoardSync(opts?: {
  channelId?: string;
  forceNew?: boolean;
}): Promise<{ ok: boolean; message?: string; mode?: string; messageId?: string; error?: string }> {
  const params = new URLSearchParams();
  if (opts?.channelId && /^\d{15,22}$/.test(opts.channelId.trim())) {
    params.set('channelId', opts.channelId.trim());
  }
  if (opts?.forceNew) {
    params.set('new', '1');
  }
  const query = params.toString();
  const endpoint = `/api/discord/vote-board${query ? `?${query}` : ''}`;

  const currentUser = auth?.currentUser;
  if (!currentUser) {
    return {
      ok: false,
      error: 'กรุณาเข้าสู่ระบบด้วยบัญชีแอดมินก่อนซิงก์บอร์ดโหวต Discord',
    };
  }

  let idToken = '';
  try {
    idToken = await currentUser.getIdToken(false);
  } catch {
    return {
      ok: false,
      error: 'ไม่สามารถยืนยันตัวตนบัญชีแอดมินได้ กรุณาเข้าสู่ระบบใหม่อีกครั้ง',
    };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 16_000);
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
      signal: controller.signal,
    });
    let json: Record<string, unknown> | null = null;
    try {
      json = (await res.json()) as Record<string, unknown>;
    } catch {
      json = null;
    }

    if (!res.ok || !json?.ok) {
      return {
        ok: false,
        error:
          (typeof json?.error === 'string' && json.error) ||
          'ซิงก์บอร์ดโหวต Discord ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
      };
    }

    return {
      ok: true,
      mode: typeof json.mode === 'string' ? json.mode : undefined,
      messageId: typeof json.messageId === 'string' ? json.messageId : undefined,
      message:
        typeof json.message === 'string'
          ? json.message
          : 'ซิงก์บอร์ดโหวต Discord สำเร็จแล้ว!',
    };
  } catch (err) {
    const isAbort = err instanceof Error && err.name === 'AbortError';
    return {
      ok: false,
      error: isAbort
        ? 'การเชื่อมต่อระบบซิงก์บอร์ดโหวตหมดเวลา กรุณาลองใหม่อีกครั้ง'
        : 'เชื่อมต่อระบบซิงก์บอร์ดโหวต Discord ไม่สำเร็จ (ใช้งานได้บนเว็บที่เผยแพร่แล้ว)',
    };
  } finally {
    window.clearTimeout(timer);
  }
}

export function buildCatalogAnnounceCandidate(
  game: ThaiModHubGame,
  override?: CatalogAdminOverride | null,
  defaultAnnounceType?: DiscordAnnounceType
): DiscordAnnounceCandidate {
  const effectiveStatus = override?.status || inferInitialOverrideFromGame(game).status;
  const effectiveProgress =
    override?.progress ??
    (effectiveStatus === 'completed' || effectiveStatus === 'released' || effectiveStatus === 'updated'
      ? 100
      : 0);
  const versionTag = game.version ? ` (${game.version})` : '';
  const statusLine = override?.statusLabel
    ? `สถานะ: ${override.statusLabel}`
    : '';
  const rawNote = (override?.note || game.changelog || '').trim();
  const noteParts = [statusLine, rawNote].filter(Boolean);

  return {
    title: `${game.name}${versionTag}`,
    status: effectiveStatus,
    progress: effectiveProgress,
    note: noteParts.join('\n\n'),
    coverUrl: game.bannerUrl || game.iconUrl || '',
    linkUrl: game.legacyItchUrl || game.storeUrl || '',
    genre: game.category || 'Visual Novel',
    defaultAnnounceType,
  };
}
