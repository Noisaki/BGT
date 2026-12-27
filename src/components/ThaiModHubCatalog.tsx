import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Download,
  ExternalLink,
  FileText,
  HardDrive,
  HeartHandshake,
  RefreshCw,
  Rocket,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { pickLang } from '../lib/i18n';
import type { ThaiModHubGame } from '../lib/thaiModHubCatalog';
import { SmartImage } from './SmartImage';

function formatCachedTime(ts: number | null, lang: 'th' | 'en' | 'ja'): string {
  if (!ts) return '';
  try {
    return new Intl.DateTimeFormat(lang === 'th' ? 'th-TH' : lang === 'ja' ? 'ja-JP' : 'en-US', {
      hour: '2-digit',
      minute: '2-digit',
      day: 'numeric',
      month: 'short',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

interface CatalogErrorBannerProps {
  error: string;
  stale: boolean;
  cachedAt: number | null;
  loading: boolean;
  onRetry: () => void;
}

export function CatalogErrorBanner({
  error,
  stale,
  cachedAt,
  loading,
  onRetry,
}: CatalogErrorBannerProps) {
  const { siteLang } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T }) => pickLang(siteLang, values);
  const timeLabel = formatCachedTime(cachedAt, siteLang);

  return (
    <div
      role="alert"
      className="rounded-2xl border border-amber-400/50 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900 dark:text-amber-100"
    >
      <div className="flex items-start gap-2.5 text-xs sm:text-sm">
        <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-semibold">
            {stale
              ? t({
                  th: 'อัปเดตรายชื่อเกมล่าสุดไม่สำเร็จ กำลังแสดงข้อมูลที่แคชไว้ชั่วคราว',
                  en: 'Could not refresh the latest game list. Showing cached data.',
                  ja: '最新のゲーム一覧を取得できませんでした。キャッシュデータを表示中です。',
                })
              : t({
                  th: 'ไม่สามารถโหลดคลังเกมจาก Thai Mod Hub ได้ในขณะนี้',
                  en: 'Unable to load the Thai Mod Hub game catalog right now.',
                  ja: '現在、Thai Mod Hub のゲームカタログを読み込めません。',
                })}
          </p>
          <p className="text-[11px] opacity-80">
            {timeLabel
              ? t({
                  th: `ข้อมูลล่าสุดเมื่อ ${timeLabel} (${error})`,
                  en: `Last updated ${timeLabel} (${error})`,
                  ja: `最終取得 ${timeLabel} (${error})`,
                })
              : t({
                  th: `กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่อีกครั้ง (${error})`,
                  en: `Please check your connection and try again (${error})`,
                  ja: `接続を確認してからもう一度お試しください (${error})`,
                })}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRetry}
        disabled={loading}
        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-60 text-slate-950 font-bold text-xs cursor-pointer shrink-0 transition-colors"
      >
        <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
        <span>{t({ th: 'ลองใหม่', en: 'Retry', ja: '再試行' })}</span>
      </button>
    </div>
  );
}

interface GameDetailModalProps {
  game: ThaiModHubGame | null;
  onClose: () => void;
}

export function ThaiModHubGameModal({ game, onClose }: GameDetailModalProps) {
  const { siteLang } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T }) => pickLang(siteLang, values);

  useEffect(() => {
    if (!game) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game, onClose]);

  if (!game) return null;

  const isThai = siteLang === 'th';
  const statusLabel = isThai ? game.status : game.statusEn || game.status;
  const sizeLabel = isThai ? game.size : game.sizeEn || game.size;
  const tags = isThai ? game.tags : game.tagsEn.length > 0 ? game.tagsEn : game.tags;
  const changelog = isThai
    ? game.changelog
    : game.changelogEn || game.changelog;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] overflow-hidden shadow-2xl my-8">
        {/* Banner */}
        <div className="relative aspect-[16/8] w-full overflow-hidden bg-slate-900">
          <SmartImage
            src={game.bannerUrl}
            alt={game.name}
            fallbackLabel={game.name}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label={t({ th: 'ปิดหน้าต่าง', en: 'Close modal', ja: '閉じる' })}
            className="absolute top-3 right-3 p-2 rounded-full bg-slate-950/65 hover:bg-slate-950/85 text-white cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="absolute bottom-4 left-4 right-4 flex items-end gap-3.5 text-white">
            {game.iconUrl && (
              <SmartImage
                src={game.iconUrl}
                alt={game.name}
                fallbackLabel={game.name}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-cover border-2 border-white/30 shadow-lg shrink-0"
              />
            )}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/90 text-slate-950 text-[10px] font-bold">
                  {statusLabel}
                </span>
                {game.isNewUpdate && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-bold">
                    <Sparkles className="w-2.5 h-2.5" />
                    NEW
                  </span>
                )}
                {game.version && (
                  <span className="px-2 py-0.5 rounded-full bg-white/15 backdrop-blur-sm text-[10px] font-num font-semibold">
                    {game.version}
                  </span>
                )}
              </div>
              <h3 className="font-display font-bold text-xl sm:text-2xl truncate drop-shadow">
                {game.name}
              </h3>
              <p className="text-xs text-slate-200/90 truncate">
                {game.developer ? `${t({ th: 'ผู้พัฒนา', en: 'Developer', ja: '開発' })}: ${game.developer}` : ''}
                {game.developer && game.category ? ' • ' : ''}
                {game.category}
              </p>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 space-y-5">
          {/* Meta row */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t({ th: 'เวอร์ชันที่รองรับ', en: 'Supported Version', ja: '対応バージョン' })}
              </div>
              <div className="font-num font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                {game.supportedGameVersion || '-'}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t({ th: 'ขนาดแพตช์', en: 'Patch Size', ja: 'パッチサイズ' })}
              </div>
              <div className="font-num font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1">
                <HardDrive className="w-3.5 h-3.5 text-sky-500" />
                <span>{sizeLabel || '-'}</span>
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 col-span-2 sm:col-span-1">
              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                {t({ th: 'ผู้แปลภาษาไทย', en: 'Translator', ja: '翻訳' })}
              </div>
              <div className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                {game.translator}
              </div>
            </div>
          </div>

          {/* Primary Download Actions */}
          <div className="space-y-2.5">
            <div className="flex flex-col sm:flex-row gap-2.5">
              {game.deepLink && (
                <a
                  href={game.deepLink}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors shadow-sm"
                >
                  <Rocket className="w-4 h-4 shrink-0" />
                  <span>
                    {t({
                      th: 'เปิดและติดตั้งผ่าน Thai Mod Hub',
                      en: 'Open & Install via Thai Mod Hub',
                      ja: 'Thai Mod Hub で開いてインストール',
                    })}
                  </span>
                </a>
              )}
              {game.downloadUrl && (
                <a
                  href={game.downloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold text-sm transition-colors"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>
                    {t({
                      th: 'ดาวน์โหลดไฟล์ตรง',
                      en: 'Direct Download',
                      ja: '直接ダウンロード',
                    })}
                  </span>
                </a>
              )}
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              {t({
                th: 'หากกดเปิดผ่าน Thai Mod Hub แล้วแอปไม่เด้งขึ้นมา สามารถกดปุ่ม "ดาวน์โหลดไฟล์ตรง" เพื่อโหลดแพตช์สำรองได้เลยครับ',
                en: 'If the Thai Mod Hub app does not launch, use the "Direct Download" backup button instead.',
                ja: 'Thai Mod Hub アプリが起動しない場合は「直接ダウンロード」をご利用ください。',
              })}
            </p>
          </div>

          {/* Tags */}
          {tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-500/10 border border-sky-500/25 text-sky-700 dark:text-sky-300 text-[11px] font-medium"
                >
                  <Tag className="w-3 h-3" />
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Changelog */}
          {changelog && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-4 space-y-1.5">
              <div className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-emerald-500" />
                <span>{t({ th: 'รายละเอียดแพตช์ & อัปเดต', en: 'Patch Notes & Details', ja: 'パッチノート・詳細' })}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {changelog}
              </p>
            </div>
          )}

          {/* Original Creator Links */}
          {(game.storeUrl || game.patreonUrl) && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 mr-1">
                {t({ th: 'สนับสนุนผู้พัฒนาต้นฉบับ:', en: 'Support Original Creator:', ja: '原作者を応援:' })}
              </span>
              {game.storeUrl && (
                <a
                  href={game.storeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
                >
                  <ExternalLink className="w-3 h-3" />
                  <span>{t({ th: 'หน้าเกมต้นฉบับ', en: 'Original Game Page', ja: '原作ページ' })}</span>
                </a>
              )}
              {game.patreonUrl && (
                <a
                  href={game.patreonUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-medium text-rose-700 dark:text-rose-300"
                >
                  <HeartHandshake className="w-3 h-3" />
                  <span>Patreon</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface GameCatalogCardProps {
  game: ThaiModHubGame;
  onSelect: (game: ThaiModHubGame) => void;
}

export function ThaiModHubGameCard({ game, onSelect }: GameCatalogCardProps) {
  const { siteLang } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T }) => pickLang(siteLang, values);
  const isThai = siteLang === 'th';
  const statusLabel = isThai ? game.status : game.statusEn || game.status;
  const sizeLabel = isThai ? game.size : game.sizeEn || game.size;
  const tags = (isThai ? game.tags : game.tagsEn.length > 0 ? game.tagsEn : game.tags).slice(0, 2);

  return (
    <article className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden flex flex-col hover:border-emerald-500/50 transition-all shadow-sm hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(game)}
        className="relative aspect-[16/9] w-full overflow-hidden text-left cursor-pointer group bg-slate-900"
      >
        <SmartImage
          src={game.bannerUrl}
          alt={game.name}
          fallbackLabel={game.name}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent pointer-events-none" />
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          {game.isNewUpdate && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[10px] font-bold shadow">
              <Sparkles className="w-2.5 h-2.5" />
              NEW
            </span>
          )}
        </div>
        <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md bg-emerald-500/90 text-slate-950 text-[10px] font-bold shadow backdrop-blur-sm">
          {statusLabel}
        </span>
        <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-[11px] font-num text-white/95">
          {game.version && (
            <span className="px-2 py-0.5 rounded bg-slate-950/70 backdrop-blur-sm font-semibold">
              {game.version}
            </span>
          )}
          {sizeLabel && (
            <span className="px-2 py-0.5 rounded bg-slate-950/70 backdrop-blur-sm opacity-90">
              {sizeLabel}
            </span>
          )}
        </div>
      </button>

      <div className="p-4 flex-1 flex flex-col gap-3">
        <div>
          <button
            type="button"
            onClick={() => onSelect(game)}
            className="font-display font-bold text-base text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 text-left leading-snug cursor-pointer transition-colors"
          >
            {game.name}
          </button>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
            {game.developer ? `${t({ th: 'โดย', en: 'By', ja: '制作:' })} ${game.developer}` : game.category}
          </p>
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {tags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-medium"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        <div className="mt-auto pt-2 space-y-2 border-t border-slate-100 dark:border-slate-800">
          {game.deepLink && (
            <a
              href={game.deepLink}
              className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors"
            >
              <Rocket className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {t({
                  th: 'เปิดและติดตั้งผ่าน Thai Mod Hub',
                  en: 'Open & Install via Thai Mod Hub',
                  ja: 'Thai Mod Hub で開いてインストール',
                })}
              </span>
            </a>
          )}
          <div className="flex items-center gap-1.5">
            {game.downloadUrl && (
              <a
                href={game.downloadUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-[11px] font-semibold transition-colors"
              >
                <Download className="w-3 h-3 shrink-0" />
                <span className="truncate">
                  {t({ th: 'ดาวน์โหลดไฟล์ตรง', en: 'Direct Download', ja: '直接DL' })}
                </span>
              </a>
            )}
            <button
              type="button"
              onClick={() => onSelect(game)}
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-medium cursor-pointer transition-colors"
            >
              <FileText className="w-3 h-3" />
              <span>{t({ th: 'รายละเอียด', en: 'Details', ja: '詳細' })}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}

interface CatalogSkeletonGridProps {
  count?: number;
}

export function CatalogSkeletonGrid({ count = 4 }: CatalogSkeletonGridProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden animate-pulse"
        >
          <div className="aspect-[16/9] bg-slate-200 dark:bg-slate-800" />
          <div className="p-4 space-y-2.5">
            <div className="h-4 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-3 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
            <div className="h-9 w-full rounded-xl bg-slate-200 dark:bg-slate-800 mt-3" />
          </div>
        </div>
      ))}
    </div>
  );
}
