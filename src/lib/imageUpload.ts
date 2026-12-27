import { sanitizeSafeHref, validateImageUploadFile } from './rules';

/**
 * Optional external image upload endpoint (Cloudflare R2 Worker or server-side ImgBB proxy).
 * Configure `VITE_IMAGE_UPLOAD_ENDPOINT` in `.env` / Cloudflare Pages env vars.
 * Never store private ImgBB / R2 credentials directly in client-side code.
 */
const UPLOAD_ENDPOINT = String(import.meta.env.VITE_IMAGE_UPLOAD_ENDPOINT || '').trim();

/**
 * Strictly allows external image URLs (`https://` / `http://`) or clean local `images/...` paths.
 * Explicitly rejects ALL Base64 `data:image/...` URIs to prevent Firebase RTDB bloat.
 */
export function sanitizeExternalImageUrl(raw: string | undefined | null, maxLen = 2000): string {
  const s = String(raw || '').trim();
  if (!s || s.length > maxLen) return '';
  if (/^data:/i.test(s)) return '';
  if (/^images\/[a-zA-Z0-9._-]+(?:\/[a-zA-Z0-9._-]+)*$/.test(s) && !s.includes('..')) {
    return s;
  }
  return sanitizeSafeHref(s);
}

/** Returns true when an ImgBB/Cloudflare R2 upload endpoint URL is configured. */
export function isExternalImageUploadConfigured(): boolean {
  return Boolean(sanitizeSafeHref(UPLOAD_ENDPOINT));
}

export interface ExternalUploadResult {
  ok: boolean;
  url?: string;
  reason?: string;
}

/**
 * Uploads an image file to the configured external endpoint (Cloudflare R2 Worker or ImgBB proxy).
 * Expects POST `multipart/form-data` with field `file` and JSON response `{ url: "https://..." }`.
 */
export async function uploadExternalImage(file: File): Promise<ExternalUploadResult> {
  const check = validateImageUploadFile(file);
  if (!check.ok) {
    return { ok: false, reason: check.reason || 'ไฟล์รูปภาพไม่รองรับ' };
  }

  const endpoint = sanitizeSafeHref(UPLOAD_ENDPOINT);
  if (!endpoint) {
    return {
      ok: false,
      reason:
        'ยังไม่เปิดใช้ระบบอัปโหลดไฟล์อัตโนมัติ (ImgBB / Cloudflare R2) — กรุณาวางลิงก์รูป https:// แทนครับ',
    };
  }

  try {
    const body = new FormData();
    body.append('file', file);
    const res = await fetch(endpoint, { method: 'POST', body });
    if (!res.ok) {
      return { ok: false, reason: `อัปโหลดรูปไม่สำเร็จ (HTTP ${res.status})` };
    }
    const data = (await res.json()) as { url?: string; data?: { url?: string } };
    const candidate = data?.url || data?.data?.url || '';
    const safeUrl = sanitizeExternalImageUrl(candidate);
    if (!safeUrl) {
      return { ok: false, reason: 'เซิร์ฟเวอร์ไม่ได้ส่งกลับลิงก์รูป https:// ที่ถูกต้อง' };
    }
    return { ok: true, url: safeUrl };
  } catch {
    return { ok: false, reason: 'เชื่อมต่อระบบอัปโหลดรูปไม่สำเร็จ กรุณาลองวางลิงก์ https:// แทนครับ' };
  }
}
