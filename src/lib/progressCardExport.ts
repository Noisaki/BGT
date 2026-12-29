import { SITE_URL } from './constants.ts';
import type { TranslationProject } from './types.ts';

/**
 * Build a clean, filesystem-safe PNG filename for an exported progress card.
 * Example: "The Smoke Room Holiday Specials" -> "BGT-Progress-The-Smoke-Room-Holiday-Specials.png"
 */
export function buildProgressExportFilename(title: string | undefined | null): string {
  const cleaned = String(title || '')
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return `BGT-Progress-${cleaned || 'Project'}.png`;
}

/**
 * Build a ready-to-paste Facebook / social media caption for a translation project.
 */
export function buildFacebookCaption(
  project: Pick<TranslationProject, 'title' | 'status' | 'progress' | 'hypeCount' | 'note' | 'devName'>,
  statusLabel: string,
  siteUrl = SITE_URL
): string {
  const clampedProgress = Math.max(0, Math.min(100, Math.round(Number(project.progress) || 0)));
  const hypeCount = Math.max(0, Math.floor(Number(project.hypeCount) || 0));
  const cleanUrl = `${siteUrl.replace(/\/+$/, '')}/#/projects`;

  const isCelebration =
    clampedProgress >= 100 ||
    project.status === 'completed' ||
    project.status === 'released' ||
    project.status === 'updated';

  const headerLine =
    project.status === 'released'
      ? `🎉 ปล่อยดาวน์โหลดแล้ว! แปลไทย 100%: ${project.title}`
      : project.status === 'updated'
        ? `✨ อัปเดตเวอร์ชันใหม่เสร็จแล้ว: ${project.title}`
        : isCelebration
          ? `🏆 แปลเสร็จสมบูรณ์ 100%: ${project.title}`
          : `📢 อัปเดตความคืบหน้าการแปล: ${project.title}`;

  const lines: string[] = [
    headerLine,
    `📌 สถานะ: ${statusLabel} (${clampedProgress}%)`,
  ];

  if (hypeCount > 0) {
    lines.push(
      isCelebration
        ? `🔥 ขอบคุณแรงสนับสนุนจากผู้รอเล่นกว่า ${hypeCount.toLocaleString()} คน!`
        : `🔥 มีคนรอเล่นแล้ว: ${hypeCount.toLocaleString()} คน`
    );
  }

  const trimmedDev = String(project.devName || '').trim();
  if (trimmedDev) {
    lines.push(`👨‍💻 ผู้พัฒนาต้นฉบับ: ${trimmedDev}`);
  }

  const trimmedNote = String(project.note || '').trim();
  if (trimmedNote) {
    lines.push('', trimmedNote.slice(0, 260));
  }

  lines.push(
    '',
    isCelebration
      ? `เข้าไปโหลดและสนุกกับเวอร์ชันแปลไทยฟรีได้ที่:`
      : `ติดตามความคืบหน้าและดาวน์โหลดเกมแปลไทยฟรีได้ที่:`,
    cleanUrl,
    '',
    isCelebration
      ? '#BGT #BenTheGameTranslator #เกมแปลไทย #แปลไทย #ปล่อยแล้ว'
      : '#BGT #BenTheGameTranslator #เกมแปลไทย #แปลไทย'
  );

  return lines.join('\n');
}
