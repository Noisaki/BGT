import { unzipSync } from 'fflate';
import { isValidThaiModHubGameId, type ThaiModHubGame } from './thaiModHubCatalog';

const MAX_ARCHIVE_BYTES = 250 * 1024 * 1024; // 250 MB compressed
const MAX_EXTRACTED_BYTES = 500 * 1024 * 1024; // 500 MB extracted
const MAX_FILES = 10_000;
const BLOCKED_EXTENSIONS = new Set([
  '.exe',
  '.dll',
  '.bat',
  '.cmd',
  '.ps1',
  '.vbs',
  '.scr',
  '.msi',
  '.com',
  '.reg',
]);

export type InstallStage =
  | 'idle'
  | 'picking'
  | 'downloading'
  | 'extracting'
  | 'writing'
  | 'done'
  | 'error';

export interface InstallProgress {
  stage: InstallStage;
  percent: number;
  message: string;
  installedFiles?: number;
  totalFiles?: number;
  skippedFiles?: number;
}

interface FsWritable {
  write: (data: BufferSource) => Promise<void>;
  close: () => Promise<void>;
}

interface FsFileHandle {
  createWritable: () => Promise<FsWritable>;
}

interface FsDirectoryHandle {
  name: string;
  getDirectoryHandle: (name: string, options?: { create?: boolean }) => Promise<FsDirectoryHandle>;
  getFileHandle: (name: string, options?: { create?: boolean }) => Promise<FsFileHandle>;
}

type DirectoryPickerWindow = Window & {
  showDirectoryPicker?: (options?: { mode?: 'read' | 'readwrite'; id?: string }) => Promise<FsDirectoryHandle>;
};

export function isFileSystemAccessSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return typeof (window as DirectoryPickerWindow).showDirectoryPicker === 'function';
}

export function isZipArchiveUrl(url: string): boolean {
  if (!url) return false;
  return url.toLowerCase().split('?')[0].endsWith('.zip');
}

function sanitizeZipPath(rawPath: string): string[] | null {
  if (!rawPath || rawPath.includes('\0') || rawPath.includes('\\')) return null;
  if (rawPath.startsWith('/') || /^[a-zA-Z]:/.test(rawPath)) return null;
  const parts = rawPath.split('/').filter((seg) => seg.length > 0 && seg !== '.');
  if (parts.length === 0 || parts.length > 12) return null;
  if (parts.some((seg) => seg === '..' || seg.includes(':'))) return null;
  return parts;
}

function isBlockedExecutable(filename: string): boolean {
  const lower = filename.toLowerCase();
  for (const ext of BLOCKED_EXTENSIONS) {
    if (lower.endsWith(ext)) return true;
  }
  return false;
}

async function readResponseWithProgress(
  res: Response,
  onProgress: (loaded: number, total: number) => void
): Promise<Uint8Array> {
  const total = Number(res.headers.get('Content-Length')) || 0;
  if (total > MAX_ARCHIVE_BYTES) {
    throw new Error('ไฟล์แพตช์มีขนาดใหญ่เกินขีดจำกัดสำหรับติดตั้งผ่านเบราว์เซอร์');
  }
  if (!res.body) {
    const buf = new Uint8Array(await res.arrayBuffer());
    if (buf.byteLength > MAX_ARCHIVE_BYTES) {
      throw new Error('ไฟล์แพตช์มีขนาดใหญ่เกินขีดจำกัดสำหรับติดตั้งผ่านเบราว์เซอร์');
    }
    onProgress(buf.byteLength, buf.byteLength);
    return buf;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let loaded = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) {
      loaded += value.byteLength;
      if (loaded > MAX_ARCHIVE_BYTES) {
        await reader.cancel();
        throw new Error('ไฟล์แพตช์มีขนาดใหญ่เกินขีดจำกัดสำหรับติดตั้งผ่านเบราว์เซอร์');
      }
      chunks.push(value);
      onProgress(loaded, total);
    }
  }

  const out = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

async function fetchModZipBytes(
  game: ThaiModHubGame,
  onProgress: (loaded: number, total: number) => void
): Promise<Uint8Array> {
  // 1) Preferred same-origin Cloudflare Pages Function proxy (bypasses GitHub Releases CORS)
  if (isValidThaiModHubGameId(game.id)) {
    try {
      const proxyRes = await fetch(`/api/catalog/download?game=${encodeURIComponent(game.id)}`, {
        method: 'GET',
        credentials: 'same-origin',
      });
      const ct = (proxyRes.headers.get('Content-Type') || '').toLowerCase();
      if (proxyRes.ok && (ct.includes('zip') || ct.includes('octet-stream'))) {
        return readResponseWithProgress(proxyRes, onProgress);
      }
      if (proxyRes.status === 415) {
        throw new Error('UNSUPPORTED_NON_ZIP');
      }
      if (proxyRes.status === 413) {
        throw new Error('ไฟล์แพตช์มีขนาดใหญ่เกินกว่าจะติดตั้งผ่านเบราว์เซอร์ กรุณาใช้แอป Thai Mod Hub แทนครับ');
      }
    } catch (err) {
      if (err instanceof Error && err.message === 'UNSUPPORTED_NON_ZIP') {
        throw err;
      }
      // Fall through to direct fetch when running in a static preview without /api/catalog/download
    }
  }

  // 2) Direct fetch fallback (succeeds only when host permits CORS)
  if (!game.downloadUrl) {
    throw new Error('ไม่พบไฟล์แพตช์สำหรับเกมนี้ กรุณาติดตั้งผ่านแอป Thai Mod Hub');
  }
  try {
    const directRes = await fetch(game.downloadUrl, { method: 'GET' });
    if (!directRes.ok) {
      throw new Error('DIRECT_DOWNLOAD_FAILED');
    }
    return readResponseWithProgress(directRes, onProgress);
  } catch {
    throw new Error(
      'เบราว์เซอร์ถูกจำกัดสิทธิ์การดึงไฟล์ข้ามโดเมน (CORS) กรุณาเปิดและติดตั้งผ่านแอป Thai Mod Hub แทนครับ'
    );
  }
}

export async function installModViaBrowser(
  game: ThaiModHubGame,
  onProgress: (progress: InstallProgress) => void
): Promise<InstallProgress> {
  if (!isFileSystemAccessSupported()) {
    const res: InstallProgress = {
      stage: 'error',
      percent: 0,
      message: 'เบราว์เซอร์นี้ยังไม่รองรับการเขียนโฟลเดอร์เกมโดยตรง แนะนำใช้ Chrome/Edge บนคอม หรือเปิดผ่านแอป Thai Mod Hub แทนครับ',
    };
    onProgress(res);
    return res;
  }

  if (!isZipArchiveUrl(game.downloadUrl)) {
    const res: InstallProgress = {
      stage: 'error',
      percent: 0,
      message: 'แพตช์ของเกมนี้ไม่ใช่ไฟล์ ZIP (เช่น .vcdiff) จึงต้องติดตั้งผ่านแอป Thai Mod Hub ครับ',
    };
    onProgress(res);
    return res;
  }

  let rootDir: FsDirectoryHandle;
  try {
    onProgress({
      stage: 'picking',
      percent: 5,
      message: 'กรุณาเลือกโฟลเดอร์หลักของตัวเกม...',
    });
    const picker = (window as DirectoryPickerWindow).showDirectoryPicker!;
    rootDir = await picker({ mode: 'readwrite', id: 'bgt-game-folder' });
  } catch (err) {
    const aborted = err instanceof DOMException && err.name === 'AbortError';
    const res: InstallProgress = {
      stage: aborted ? 'idle' : 'error',
      percent: 0,
      message: aborted
        ? 'ยกเลิกการเลือกโฟลเดอร์แล้ว'
        : 'ไม่สามารถเข้าถึงโฟลเดอร์เกมที่เลือกได้ กรุณาลองใหม่อีกครั้ง',
    };
    onProgress(res);
    return res;
  }

  let zipBytes: Uint8Array;
  try {
    onProgress({
      stage: 'downloading',
      percent: 10,
      message: 'กำลังดาวน์โหลดแพตช์ภาษาไทย...',
    });
    zipBytes = await fetchModZipBytes(game, (loaded, total) => {
      const pct = total > 0 ? Math.min(60, 10 + Math.round((loaded / total) * 50)) : 35;
      const mbLoaded = (loaded / (1024 * 1024)).toFixed(1);
      const mbTotal = total > 0 ? ` / ${(total / (1024 * 1024)).toFixed(1)} MB` : ' MB';
      onProgress({
        stage: 'downloading',
        percent: pct,
        message: `กำลังดาวน์โหลดแพตช์... ${mbLoaded}${mbTotal}`,
      });
    });
  } catch (err) {
    const safeKnownMessages = new Set([
      'ไฟล์แพตช์มีขนาดใหญ่เกินกว่าจะติดตั้งผ่านเบราว์เซอร์ กรุณาใช้แอป Thai Mod Hub แทนครับ',
      'ไม่พบไฟล์แพตช์สำหรับเกมนี้ กรุณาติดตั้งผ่านแอป Thai Mod Hub',
      'เบราว์เซอร์ถูกจำกัดสิทธิ์การดึงไฟล์ข้ามโดเมน (CORS) กรุณาเปิดและติดตั้งผ่านแอป Thai Mod Hub แทนครับ',
    ]);
    const msg =
      err instanceof Error && err.message === 'UNSUPPORTED_NON_ZIP'
        ? 'แพตช์ของเกมนี้ไม่ใช่ไฟล์ ZIP จึงต้องติดตั้งผ่านแอป Thai Mod Hub ครับ'
        : err instanceof Error && safeKnownMessages.has(err.message)
          ? err.message
          : 'ดาวน์โหลดแพตช์ไม่สำเร็จ กรุณาลองใหม่หรือใช้แอป Thai Mod Hub';
    const res: InstallProgress = { stage: 'error', percent: 0, message: msg };
    onProgress(res);
    return res;
  }

  let files: Record<string, Uint8Array>;
  try {
    onProgress({
      stage: 'extracting',
      percent: 65,
      message: 'กำลังตรวจสอบและแตกไฟล์ ZIP...',
    });
    files = unzipSync(zipBytes);
  } catch {
    const res: InstallProgress = {
      stage: 'error',
      percent: 0,
      message: 'ไม่สามารถแตกไฟล์ ZIP ได้ ไฟล์อาจเสียหายหรือต้องใช้แอป Thai Mod Hub แทน',
    };
    onProgress(res);
    return res;
  }

  const entries: { parts: string[]; data: Uint8Array }[] = [];
  let totalBytes = 0;
  let skippedFiles = 0;

  for (const [rawName, data] of Object.entries(files)) {
    if (rawName.endsWith('/')) continue;
    const parts = sanitizeZipPath(rawName);
    if (!parts) {
      skippedFiles += 1;
      continue;
    }
    const fileName = parts[parts.length - 1];
    if (isBlockedExecutable(fileName)) {
      skippedFiles += 1;
      continue;
    }
    totalBytes += data.byteLength;
    if (totalBytes > MAX_EXTRACTED_BYTES || entries.length >= MAX_FILES) {
      const res: InstallProgress = {
        stage: 'error',
        percent: 0,
        message: 'ไฟล์ในแพตช์มีขนาดหรือจำนวนเกินขีดจำกัด กรุณาติดตั้งผ่านแอป Thai Mod Hub แทนครับ',
      };
      onProgress(res);
      return res;
    }
    entries.push({ parts, data });
  }

  if (entries.length === 0) {
    const res: InstallProgress = {
      stage: 'error',
      percent: 0,
      message: 'ไม่พบไฟล์ม็อดที่ปลอดภัยสำหรับติดตั้งในไฟล์ ZIP นี้',
    };
    onProgress(res);
    return res;
  }

  try {
    let installedFiles = 0;
    const dirCache = new Map<string, FsDirectoryHandle>();
    dirCache.set('', rootDir);

    const ensureDir = async (dirParts: string[]): Promise<FsDirectoryHandle> => {
      let currentKey = '';
      let current = rootDir;
      for (const seg of dirParts) {
        currentKey = currentKey ? `${currentKey}/${seg}` : seg;
        const cached = dirCache.get(currentKey);
        if (cached) {
          current = cached;
        } else {
          current = await current.getDirectoryHandle(seg, { create: true });
          dirCache.set(currentKey, current);
        }
      }
      return current;
    };

    for (const entry of entries) {
      const parentParts = entry.parts.slice(0, -1);
      const fileName = entry.parts[entry.parts.length - 1];
      const targetDir = await ensureDir(parentParts);
      const fileHandle = await targetDir.getFileHandle(fileName, { create: true });
      const writable = await fileHandle.createWritable();
      const copyBuf = new Uint8Array(entry.data.byteLength);
      copyBuf.set(entry.data);
      await writable.write(copyBuf);
      await writable.close();

      installedFiles += 1;
      if (installedFiles === entries.length || installedFiles % 5 === 0) {
        const pct = 68 + Math.round((installedFiles / entries.length) * 32);
        onProgress({
          stage: 'writing',
          percent: pct,
          message: `กำลังติดตั้งไฟล์... (${installedFiles}/${entries.length})`,
          installedFiles,
          totalFiles: entries.length,
          skippedFiles,
        });
      }
    }

    const done: InstallProgress = {
      stage: 'done',
      percent: 100,
      message: `ติดตั้ง "${game.name}" ลงโฟลเดอร์ "${rootDir.name}" เรียบร้อยแล้ว (${installedFiles} ไฟล์)`,
      installedFiles,
      totalFiles: entries.length,
      skippedFiles,
    };
    onProgress(done);
    return done;
  } catch {
    const res: InstallProgress = {
      stage: 'error',
      percent: 0,
      message: 'เขียนไฟล์ลงโฟลเดอร์เกมไม่สำเร็จ กรุณาตรวจสอบสิทธิ์โฟลเดอร์หรือลองเปิดผ่านแอป Thai Mod Hub',
    };
    onProgress(res);
    return res;
  }
}
