import { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  Flame,
  Gamepad2,
  ImagePlus,
  Loader2,
  Megaphone,
  RotateCcw,
  X,
} from 'lucide-react';
import { PROJECT_STATUS_META, SITE_URL } from '../lib/constants';
import { formatCompactLang, getProjectStatusLabel, pickLang, type SiteLang } from '../lib/i18n';
import {
  buildFacebookCaption,
  buildProgressExportFilename,
} from '../lib/progressCardExport';
import {
  findFallbackGameCover,
  isDiscordCdnUrlExpired,
  sanitizeSafeImageSrc,
  validateImageUploadFile,
} from '../lib/rules';
import type { ProjectStatus, TranslationProject } from '../lib/types';

const EXPORT_BAR_GRADIENTS: Record<ProjectStatus, string> = {
  translating: 'linear-gradient(90deg, #0ea5e9 0%, #22d3ee 100%)',
  qc: 'linear-gradient(90deg, #6366f1 0%, #a78bfa 100%)',
  testing: 'linear-gradient(90deg, #f59e0b 0%, #facc15 100%)',
  updating: 'linear-gradient(90deg, #a855f7 0%, #e879f9 100%)',
  paused: 'linear-gradient(90deg, #64748b 0%, #94a3b8 100%)',
  completed: 'linear-gradient(90deg, #10b981 0%, #2dd4bf 100%)',
  released: 'linear-gradient(90deg, #10b981 0%, #2dd4bf 100%)',
  updated: 'linear-gradient(90deg, #14b8a6 0%, #34d399 100%)',
};

const EXPORT_DOT_COLORS: Record<ProjectStatus, string> = {
  translating: '#38bdf8',
  qc: '#818cf8',
  testing: '#fbbf24',
  updating: '#c084fc',
  paused: '#94a3b8',
  completed: '#34d399',
  released: '#34d399',
  updated: '#2dd4bf',
};

interface ProgressCardExportModalProps {
  project: TranslationProject | null;
  siteLang: SiteLang;
  onClose: () => void;
  showToast: (msg: string) => void;
  onPostToDiscord?: (pngDataUrl: string) => void;
}

export function ProgressCardExportModal({
  project,
  siteLang,
  onClose,
  showToast,
  onPostToDiscord,
}: ProgressCardExportModalProps) {
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [exporting, setExporting] = useState(false);
  const [caption, setCaption] = useState('');
  const [copied, setCopied] = useState(false);
  const [customCoverDataUrl, setCustomCoverDataUrl] = useState('');
  const [coverStage, setCoverStage] = useState<'primary' | 'fallback' | 'empty'>('primary');
  const [corsFallbackTriggered, setCorsFallbackTriggered] = useState(false);
  const [logoOk, setLogoOk] = useState(true);

  const meta = project ? PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.translating : null;
  const statusLabel =
    project && meta ? getProjectStatusLabel(project.status, meta.label, siteLang) : '';
  const safePrimary = project ? sanitizeSafeImageSrc(project.cover) : '';
  const fallbackCover = project ? findFallbackGameCover(project.title) : '';
  const primaryUsable = safePrimary && !isDiscordCdnUrlExpired(safePrimary) ? safePrimary : '';

  useEffect(() => {
    if (!project || !meta) return;
    const label = getProjectStatusLabel(project.status, meta.label, siteLang);
    setCaption(buildFacebookCaption(project, label, SITE_URL));
    setCopied(false);
    setCustomCoverDataUrl('');
    setCorsFallbackTriggered(false);
    setLogoOk(true);
    setCoverStage(primaryUsable ? 'primary' : fallbackCover ? 'fallback' : 'empty');
  }, [project, meta, siteLang, primaryUsable, fallbackCover]);

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !exporting) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, exporting, onClose]);

  if (!project || !meta) return null;

  const clampedProgress = Math.max(0, Math.min(100, Math.round(Number(project.progress) || 0)));
  const filename = buildProgressExportFilename(project.title);
  const activeCoverSrc = customCoverDataUrl
    ? customCoverDataUrl
    : coverStage === 'primary'
      ? primaryUsable
      : coverStage === 'fallback'
        ? fallbackCover
        : '';

  const isLocalOrDataCover =
    Boolean(customCoverDataUrl) ||
    activeCoverSrc.startsWith('data:') ||
    activeCoverSrc.startsWith('images/');

  const handleCoverError = () => {
    if (customCoverDataUrl) {
      setCustomCoverDataUrl('');
      return;
    }
    if (coverStage === 'primary') {
      setCorsFallbackTriggered(true);
      setCoverStage(fallbackCover ? 'fallback' : 'empty');
    } else {
      setCoverStage('empty');
    }
  };

  const handlePickLocalCover = (file?: File | null) => {
    if (!file) return;
    const check = validateImageUploadFile(file);
    if (!check.ok) {
      showToast(`⚠️ ${check.reason}`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result.startsWith('data:image/')) {
        setCustomCoverDataUrl(result);
        setCorsFallbackTriggered(false);
        showToast('✅ ใช้รูปปกชั่วคราวสำหรับส่งออกเรียบร้อย');
      }
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const renderCardPng = async (): Promise<string> => {
    const node = cardRef.current;
    if (!node) throw new Error('Card element missing');
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      await document.fonts.ready;
    }
    const baseOptions = {
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: '#0B1120',
    };
    try {
      return await toPng(node, baseOptions);
    } catch {
      return await toPng(node, { ...baseOptions, skipFonts: true });
    }
  };

  const handleExportPng = async () => {
    if (!cardRef.current || exporting) return;
    setExporting(true);
    try {
      const dataUrl = await renderCardPng();
      const link = document.createElement('a');
      link.download = filename;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`✅ ดาวน์โหลดรูปเรียบร้อย: ${filename}`);
    } catch (err) {
      console.error('[BGT] Failed to export progress card PNG:', err);
      showToast(
        t({
          th: '⚠️ สร้างรูปไม่สำเร็จ ลองเปลี่ยนรูปปกชั่วคราวจากเครื่องแล้วกดอีกครั้งครับ',
          en: '⚠️ Failed to export PNG. Try choosing a local cover image and retry.',
          ja: '⚠️ PNG書き出しに失敗しました。ローカル画像を試してください。',
          ko: '⚠️ PNG 내보내기에 실패했습니다. 로컬 표지 이미지를 선택해 다시 시도하세요.',
          zh: '⚠️ 导出 PNG 失败，请尝试选择本地封面图片后重试。',
        })
      );
    } finally {
      setExporting(false);
    }
  };

  const handleSendCardToDiscord = async () => {
    if (!onPostToDiscord || !cardRef.current || exporting) return;
    setExporting(true);
    try {
      const dataUrl = await renderCardPng();
      onPostToDiscord(dataUrl);
    } catch (err) {
      console.error('[BGT] Failed to render PNG for Discord:', err);
      showToast('⚠️ สร้างรูปการ์ดเพื่อส่งลง Discord ไม่สำเร็จ ลองเลือกรูปปกจากเครื่องครับ');
    } finally {
      setExporting(false);
    }
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(caption);
      setCopied(true);
      showToast('✅ คัดลอกข้อความแคปชั่นสำหรับ Facebook แล้ว');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast('⚠️ คัดลอกไม่สำเร็จ กรุณากด Ctrl+C เพื่อคัดลอกเองครับ');
    }
  };

  return (
    <div
      className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-card-title"
      onClick={() => {
        if (!exporting) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[92vh] overflow-y-auto bgt-scroll rounded-3xl border border-slate-700/80 bg-[#0F172A] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header (NOT included in exported PNG) */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-slate-800">
          <div className="min-w-0">
            <h3 id="export-card-title" className="font-display font-bold text-lg text-white">
              {t({
                th: 'ส่งออกการ์ดความคืบหน้า (PNG 2x)',
                en: 'Export Progress Card (PNG 2x)',
                ja: '進捗カードをPNG出力 (2x)',
                ko: '진행률 카드 내보내기 (PNG 2x)',
                zh: '导出进度卡片 (PNG 2x)',
              })}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5 truncate">
              {filename}
            </p>
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={onClose}
            aria-label={t({ th: 'ปิด', en: 'Close', ja: '閉じる', ko: '닫기', zh: '关闭' })}
            className="p-1.5 rounded-xl text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* Export Preview Frame — scrolls horizontally only on very narrow phones */}
          <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3 overflow-x-auto bgt-scroll">
            {/* DEDICATED EXPORT NODE (no edit/action buttons inside!) */}
            <div
              ref={cardRef}
              className="mx-auto relative overflow-hidden rounded-2xl border border-slate-700/80 text-white"
              style={{
                width: '600px',
                backgroundColor: '#0B1120',
                backgroundImage:
                  'radial-gradient(circle at 12% 10%, rgba(14,165,233,0.18), transparent 46%), radial-gradient(circle at 90% 90%, rgba(16,185,129,0.16), transparent 48%)',
              }}
            >
              {/* Top Accent Strip */}
              <div
                style={{
                  height: '5px',
                  width: '100%',
                  background: 'linear-gradient(90deg, #0ea5e9 0%, #34d399 52%, #a855f7 100%)',
                }}
              />

              {/* Body */}
              <div className="p-6 space-y-5">
                <div className="flex gap-5 items-stretch">
                  {/* Cover 16:9 */}
                  <div
                    className="relative rounded-2xl overflow-hidden shrink-0 border border-slate-700/70"
                    style={{ width: '248px', height: '140px', backgroundColor: '#111A2E' }}
                  >
                    {activeCoverSrc ? (
                      <img
                        src={activeCoverSrc}
                        alt={project.title}
                        crossOrigin={isLocalOrDataCover ? undefined : 'anonymous'}
                        referrerPolicy="no-referrer"
                        onError={handleCoverError}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex flex-col items-center justify-center p-3 text-center"
                        style={{
                          background: 'linear-gradient(135deg, #059669 0%, #0284c7 55%, #4338ca 100%)',
                        }}
                      >
                        <Gamepad2 className="w-8 h-8 text-white/90 mb-1.5" />
                        <span className="font-display font-bold text-xs text-white line-clamp-2 leading-snug">
                          {project.title}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Title & Status */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold border"
                          style={{
                            backgroundColor: 'rgba(15, 23, 42, 0.85)',
                            borderColor: 'rgba(56, 189, 248, 0.45)',
                            color: '#e0f2fe',
                          }}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: EXPORT_DOT_COLORS[project.status] || '#38bdf8' }}
                          />
                          <span>{statusLabel}</span>
                        </span>
                        {project.genre && (
                          <span
                            className="px-2 py-1 rounded-lg text-[10px] font-bold tracking-wide uppercase"
                            style={{
                              backgroundColor: 'rgba(148, 163, 184, 0.16)',
                              color: '#cbd5e1',
                            }}
                          >
                            {project.genre}
                          </span>
                        )}
                      </div>

                      <h4 className="font-display font-bold text-xl leading-snug text-white line-clamp-2">
                        {project.title}
                      </h4>
                    </div>

                    {project.note ? (
                      <p className="text-xs text-slate-300 leading-relaxed line-clamp-2 mt-2">
                        {project.note}
                      </p>
                    ) : project.devName ? (
                      <p className="text-xs text-slate-400 mt-2">
                        {t({ th: 'โดย', en: 'By', ja: '制作:', ko: '제작:', zh: '作者：' })} {project.devName}
                      </p>
                    ) : null}
                  </div>
                </div>

                {/* Progress Bar Block */}
                <div
                  className="rounded-2xl border border-slate-700/70 px-5 py-4 space-y-2.5"
                  style={{ backgroundColor: 'rgba(17, 26, 46, 0.85)' }}
                >
                  <div className="flex items-end justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
                        {t({
                          th: 'ความคืบหน้าการแปล',
                          en: 'Translation Progress',
                          ja: '翻訳進捗',
                          ko: '번역 진행률',
                          zh: '翻译进度',
                        })}
                      </div>
                      <div className="text-xs text-emerald-300 font-semibold">
                        {clampedProgress === 100
                          ? t({ th: 'แปลครบแล้ว พร้อมปล่อยเร็วๆ นี้!', en: 'Complete — releasing soon!', ja: '翻訳完了・まもなく公開！', ko: '번역 완료 — 곧 공개!', zh: '已完成 — 即将发布！' })
                          : t({ th: 'กำลังเดินหน้าแปลภาษาไทยอย่างต่อเนื่อง', en: 'Thai localization in active progress', ja: 'タイ語ローカライズ進行中', ko: '태국어 현지화 진행 중', zh: '泰语本地化持续推进中' })}
                      </div>
                    </div>
                    <div className="font-num font-extrabold text-4xl leading-none text-white">
                      {clampedProgress}
                      <span className="text-lg font-bold text-slate-400 ml-0.5">%</span>
                    </div>
                  </div>
                  <div
                    className="h-3.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'rgba(30, 41, 59, 0.95)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(clampedProgress > 0 ? 3 : 0, clampedProgress)}%`,
                        background: EXPORT_BAR_GRADIENTS[project.status] || EXPORT_BAR_GRADIENTS.translating,
                      }}
                    />
                  </div>
                </div>

                {/* Clean Footer: Hype Count + BGT Watermark */}
                <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-800/80">
                  <div className="inline-flex items-center gap-2 text-rose-300">
                    <Flame className="w-4 h-4 fill-rose-400 text-rose-400" />
                    <span className="text-xs font-semibold text-slate-300">
                      {t({ th: 'คนรอเล่น', en: 'Waiting to play', ja: '待機中', ko: '기대 중', zh: '期待人数' })}
                    </span>
                    <span className="font-num font-bold text-sm text-white">
                      {formatCompactLang(project.hypeCount || 0, siteLang)}
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-2">
                    {logoOk && (
                      <img
                        src="images/logo.png"
                        alt=""
                        aria-hidden="true"
                        onError={() => setLogoOk(false)}
                        className="w-5 h-5 rounded-md object-contain"
                      />
                    )}
                    <span className="text-[11px] font-bold tracking-wide text-slate-300">
                      BGT • Ben the Game Translator
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* CORS / Temp Cover Controls */}
          <div className="space-y-2">
            {corsFallbackTriggered && !customCoverDataUrl && (
              <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                <span>
                  {t({
                    th: 'รูปปกต้นฉบับโหลดข้ามโดเมน (CORS) ไม่ได้หรือหมดอายุ ระบบจึงสลับเป็นรูปสำรองในเครื่องให้อัตโนมัติครับ — กดเลือกไฟล์รูปจากเครื่องด้านล่างได้ถ้าต้องการใช้ภาพเฉพาะ',
                    en: 'The original cover failed CORS or expired, so a local fallback is used. You can pick a local image below for this export.',
                    ja: '元のカバー画像はCORS制限または期限切れのためローカル画像に切り替えました。下のボタンから別画像も選択できます。',
                    ko: '원본 표지가 CORS 제한 또는 만료되어 로컬 대체 이미지를 사용 중입니다. 아래에서 다른 이미지를 선택할 수 있습니다.',
                    zh: '原封面因跨域限制或已过期，已自动切换为本地备用图。你也可在下方临时选择本地图片导出。',
                  })}
                </span>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => handlePickLocalCover(e.target.files?.[0])}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-700 bg-slate-800/80 hover:bg-slate-800 text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
              >
                <ImagePlus className="w-3.5 h-3.5" />
                <span>
                  {t({
                    th: 'เปลี่ยนรูปปกชั่วคราว (จากเครื่อง)',
                    en: 'Use Local Cover Image',
                    ja: 'ローカル画像に差し替え',
                    ko: '로컬 표지 이미지 사용',
                    zh: '临时使用本地封面图',
                  })}
                </span>
              </button>
              {customCoverDataUrl && (
                <button
                  type="button"
                  onClick={() => setCustomCoverDataUrl('')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs text-slate-400 hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{t({ th: 'คืนค่ารูปเดิม', en: 'Reset', ja: '戻す', ko: '초기화', zh: '恢复' })}</span>
                </button>
              )}
            </div>
          </div>

          {/* Caption Box */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="export-fb-caption" className="text-xs font-bold text-slate-300">
                {t({
                  th: 'แคปชั่นสำหรับ Facebook / โซเชียลมีเดีย',
                  en: 'Caption for Facebook / Social Media',
                  ja: 'Facebook / SNS用キャプション',
                  ko: 'Facebook / SNS용 캡션',
                  zh: 'Facebook / 社交媒体配文',
                })}
              </label>
              <button
                type="button"
                onClick={() => void handleCopyCaption()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-400/40 text-sky-300 hover:bg-sky-500/25 text-[11px] font-bold cursor-pointer transition-colors"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>
                  {copied
                    ? t({ th: 'คัดลอกแล้ว!', en: 'Copied!', ja: 'コピー済み', ko: '복사됨!', zh: '已复制！' })
                    : t({ th: 'คัดลอกข้อความแคปชั่น', en: 'Copy Caption', ja: 'キャプションをコピー', ko: '캡션 복사', zh: '复制配文' })}
                </span>
              </button>
            </div>
            <textarea
              id="export-fb-caption"
              rows={5}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-700 bg-slate-900 text-xs text-slate-100 leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500/40 resize-y"
            />
          </div>

          {/* Primary Actions */}
          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2 border-t border-slate-800">
            <button
              type="button"
              disabled={exporting}
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              {t({ th: 'ปิด', en: 'Close', ja: '閉じる', ko: '닫기', zh: '关闭' })}
            </button>
            {onPostToDiscord && (
              <button
                type="button"
                disabled={exporting}
                onClick={() => void handleSendCardToDiscord()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60 transition-colors"
              >
                <Megaphone className="w-4 h-4" />
                <span>{t({ th: 'โพสต์รูปนี้ลง Discord', en: 'Post to Discord', ja: 'Discordへ投稿', ko: 'Discord에 게시', zh: '发布到 Discord' })}</span>
              </button>
            )}
            <button
              type="button"
              disabled={exporting}
              onClick={() => void handleExportPng()}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-60 transition-colors"
            >
              {exporting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {exporting
                  ? t({ th: 'กำลังสร้างรูป PNG...', en: 'Exporting PNG...', ja: 'PNG生成中...', ko: 'PNG 생성 중...', zh: '正在生成 PNG...' })
                  : t({ th: 'ดาวน์โหลด PNG (2x)', en: 'Download PNG (2x)', ja: 'PNGをダウンロード (2x)', ko: 'PNG 다운로드 (2x)', zh: '下载 PNG (2x)' })}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
