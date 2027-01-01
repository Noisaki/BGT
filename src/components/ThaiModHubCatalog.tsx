import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  FileText,
  FolderOpen,
  HardDrive,
  HeartHandshake,
  Laptop,
  Loader2,
  Megaphone,
  MessageCircle,
  Monitor,
  Newspaper,
  RefreshCw,
  Rocket,
  Smartphone,
  Sparkles,
  Tag,
  Terminal,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { OFFICIAL_LINKS } from '../lib/constants';
import {
  installModViaBrowser,
  isFileSystemAccessSupported,
  isZipArchiveUrl,
  type InstallProgress,
} from '../lib/browserModInstaller';
import { pickLang, type SiteLang } from '../lib/i18n';
import { isVerifiedVoteAdmin } from '../lib/rules';
import {
  THAI_MOD_HUB_FALLBACK_NOTES,
  THAI_MOD_HUB_FALLBACK_VERSION,
  THAI_MOD_HUB_PLATFORM_DOWNLOADS,
  resolvePlatformDownloadUrl,
  type ThaiModHubGame,
  type ThaiModHubPlatform,
} from '../lib/thaiModHubCatalog';
import {
  findUpdateForGame,
  hasUnreadGameUpdates,
  markGameUpdatesSeen,
  setPendingUpdatesSlug,
  useGameUpdates,
  useLastSeenUpdates,
} from '../lib/updates';
import { GameDevlogsSection } from './GameDevlogsSection';
import { SmartImage } from './SmartImage';

const PLATFORM_META: Record<
  ThaiModHubPlatform,
  { label: string; Icon: typeof Monitor }
> = {
  windows: { label: 'Windows', Icon: Monitor },
  android: { label: 'Android', Icon: Smartphone },
  macos: { label: 'macOS', Icon: Laptop },
  linux: { label: 'Linux', Icon: Terminal },
};

function PlatformBadges({
  platforms,
  compact = false,
}: {
  platforms: ThaiModHubPlatform[];
  compact?: boolean;
}) {
  if (!platforms || platforms.length === 0) return null;
  return (
    <div className="flex items-center gap-1" aria-label="Supported platforms">
      {platforms.map((plat) => {
        const meta = PLATFORM_META[plat];
        if (!meta) return null;
        const Icon = meta.Icon;
        return (
          <span
            key={plat}
            title={meta.label}
            className={`inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 ${
              compact ? 'w-5 h-5' : 'gap-1 px-1.5 py-0.5 text-[10px] font-medium'
            }`}
          >
            <Icon className="w-3 h-3 shrink-0" />
            {!compact && <span>{meta.label}</span>}
          </span>
        );
      })}
    </div>
  );
}

const DOWNLOAD_BUTTON_STYLES: Record<
  ThaiModHubPlatform,
  { hero: string; modal: string }
> = {
  windows: {
    hero: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border border-emerald-400/80',
    modal: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 border border-emerald-500/80',
  },
  macos: {
    hero: 'bg-white/15 hover:bg-white/25 text-white border border-white/25',
    modal:
      'bg-slate-900 hover:bg-slate-800 dark:bg-white/10 dark:hover:bg-white/20 text-white border border-slate-700 dark:border-white/20',
  },
  linux: {
    hero: 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 border border-amber-400/45',
    modal:
      'bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 border border-amber-400/50',
  },
  android: {
    hero: 'bg-sky-500/20 hover:bg-sky-500/30 text-sky-100 border border-sky-400/50',
    modal:
      'bg-sky-500/15 hover:bg-sky-500/25 text-sky-800 dark:text-sky-200 border border-sky-400/50',
  },
};

export function ThaiModHubDownloadButtons({
  variant = 'hero',
}: {
  variant?: 'hero' | 'modal';
}) {
  const { hubVersionInfo } = useApp();
  return (
    <div className="grid grid-cols-2 gap-2">
      {THAI_MOD_HUB_PLATFORM_DOWNLOADS.map((item) => {
        const meta = PLATFORM_META[item.id];
        const Icon = meta.Icon;
        const tone = DOWNLOAD_BUTTON_STYLES[item.id][variant];
        const href = resolvePlatformDownloadUrl(item.id, hubVersionInfo);
        const filename = href.split('/').pop() || item.filename;
        return (
          <a
            key={item.id}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl font-bold transition-colors ${
              variant === 'hero' ? 'px-3.5 py-2.5 text-xs sm:text-sm' : 'px-3 py-2.5 text-xs'
            } ${tone}`}
            title={filename}
          >
            <Icon className="w-4 h-4 shrink-0" />
            <span>{item.label}</span>
            <span className="text-[10px] font-num font-semibold opacity-75">
              {item.extLabel}
            </span>
          </a>
        );
      })}
    </div>
  );
}

export function ThaiModHubReleaseNotesBar({
  fallbackVersion,
}: {
  fallbackVersion?: string;
}) {
  const { hubVersionInfo, siteLang } = useApp();
  const [open, setOpen] = useState(false);
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);

  const normalizedFallback =
    fallbackVersion && fallbackVersion.trim() && fallbackVersion.trim() !== 'Latest'
      ? fallbackVersion.trim()
      : THAI_MOD_HUB_FALLBACK_VERSION;
  const versionLabel = hubVersionInfo?.version || normalizedFallback;
  const liveNotes = (hubVersionInfo?.notes || '').trim();
  const androidVersion = hubVersionInfo?.androidVersion;
  const androidChangelog = (hubVersionInfo?.androidChangelog || '').trim();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const highlightLines = [
    t({
      th: `ระบบอัปเดตและดาวน์โหลดเปลี่ยนมาใช้ตัวปล่อยเวอร์ชันใหม่ (${versionLabel}) แล้ว รองรับ Auto-Version ไม่เด้งอัปเดตวนลูป`,
      en: `Updated to the new release channel (${versionLabel}) with Auto-Version support to prevent update loops.`,
      ja: `新リリース配信（${versionLabel}）に移行し、Auto-Version 対応で更新ループを防止しました。`,
      ko: `새 릴리스 배포 방식(${versionLabel})과 Auto-Version을 지원하여 업데이트 루프를 방지합니다.`,
      zh: `已切换至新发布版本（${versionLabel}），支持 Auto-Version 自动版本识别，避免重复更新循环。`,
    }),
    t({
      th: 'เพิ่มหน้าต่างรายละเอียดเกม (บันทึกการอัปเดต, เครดิตผู้พัฒนา/ผู้แปล, ลิงก์ที่เกี่ยวข้อง และป้ายเตือน 18+)',
      en: 'Added game detail modal (changelog, developer/translator credits, related links, and 18+ badge).',
      ja: 'ゲーム詳細ウィンドウを追加（更新履歴、開発/翻訳クレジット、関連リンク、18+表示）。',
      ko: '게임 상세 창 추가 (업데이트 기록, 개발/번역 크레딧, 관련 링크, 18+ 표시).',
      zh: '新增游戏详情窗口（更新日志、开发/译者鸣谢、相关链接及 18+ 提示徽章）。',
    }),
    t({
      th: 'นำธีมคริสต์มาส/หิมะออก กลับสู่หน้าตาปกติของโปรแกรม',
      en: 'Removed the seasonal Christmas/snow theme and restored the default look.',
      ja: 'クリスマス・雪テーマを削除し、通常デザインに戻しました。',
      ko: '크리스마스/눈 테마를 제거하고 기본 화면으로 복원했습니다.',
      zh: '已移除圣诞/飘雪主题，恢复程序默认界面。',
    }),
    t({
      th: `แนะนำให้ผู้ใช้เวอร์ชันเก่าที่ยังเด้งอัปเดตวนลูป ดาวน์โหลดตัวติดตั้ง ${versionLabel} ด้านบนไปติดตั้งทับได้เลย`,
      en: `If an older version is stuck in an update loop, download and install ${versionLabel} above over it.`,
      ja: `旧バージョンで更新ループが出る場合は、上の ${versionLabel} をダウンロードして上書きインストールしてください。`,
      ko: `구버전에서 업데이트 루프가 발생하면 위의 ${versionLabel} 설치 파일을 받아 덮어씌워 설치해 주세요.`,
      zh: `若旧版本仍出现循环提示更新，请直接下载上方 ${versionLabel} 安装包覆盖安装。`,
    }),
  ];

  const isDifferentLiveNotes =
    liveNotes.length > 0 && liveNotes !== THAI_MOD_HUB_FALLBACK_NOTES;

  return (
    <>
      <div className="relative z-10 border-t border-white/10 bg-slate-950/30 px-6 sm:px-8 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <p className="text-[11px] sm:text-xs text-slate-200/85 leading-snug">
          <span className="font-semibold text-emerald-300">
            {t({
              th: `อัปเดต ${versionLabel}:`,
              en: `Updated to ${versionLabel}:`,
              ja: `${versionLabel} 更新:`,
              ko: `${versionLabel} 업데이트:`,
              zh: `${versionLabel} 更新：`,
            })}
          </span>{' '}
          {t({
            th: `แก้ปัญหาเด้งอัปเดตวนลูปด้วย Auto-Version • ผู้ใช้เวอร์ชันเก่าดาวน์โหลด ${versionLabel} ไปติดตั้งทับได้เลย`,
            en: `Fixed update loops with Auto-Version • Older users can install ${versionLabel} directly over it.`,
            ja: `Auto-Versionで更新ループを解消 • 旧版からは${versionLabel}を上書きインストールできます。`,
            ko: `Auto-Version으로 업데이트 루프 해결 • 구버전 사용자는 ${versionLabel}을 덮어씌워 설치하세요.`,
            zh: `已通过 Auto-Version 修复循环更新 • 旧版用户可直接覆盖安装 ${versionLabel}。`,
          })}
        </p>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="self-start sm:self-auto shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[11px] font-semibold text-emerald-200 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Sparkles className="w-3 h-3 shrink-0" />
          <span>
            {t({
              th: `มีอะไรใหม่ใน ${versionLabel}`,
              en: `What's new in ${versionLabel}`,
              ja: `${versionLabel} の新機能`,
              ko: `${versionLabel} 변경 사항`,
              zh: `${versionLabel} 更新内容`,
            })}
          </span>
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tmh-release-notes-title"
            className="w-full max-w-lg rounded-3xl border border-emerald-500/35 bg-white dark:bg-[#111A2E] text-slate-900 dark:text-slate-100 p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto bgt-scroll"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5 text-emerald-500" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4
                      id="tmh-release-notes-title"
                      className="font-display font-bold text-base text-slate-900 dark:text-white leading-tight"
                    >
                      {t({
                        th: `มีอะไรใหม่ใน ${versionLabel}`,
                        en: `What's New in ${versionLabel}`,
                        ja: `${versionLabel} の新機能・変更点`,
                        ko: `${versionLabel} 새로운 기능`,
                        zh: `${versionLabel} 更新内容`,
                      })}
                    </h4>
                    <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-num font-bold text-emerald-600 dark:text-emerald-300">
                      {versionLabel}
                    </span>
                    {androidVersion && (
                      <span className="px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-[10px] font-num font-bold text-sky-600 dark:text-sky-300">
                        Android {androidVersion}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    {t({
                      th: 'Thai Mod Hub • ซิงก์ข้อมูลอัตโนมัติจาก GitHub',
                      en: 'Thai Mod Hub • Auto-synced from GitHub',
                      ja: 'Thai Mod Hub • GitHubから自動同期',
                      ko: 'Thai Mod Hub • GitHub 자동 동기화',
                      zh: 'Thai Mod Hub • 从 GitHub 自动同步',
                    })}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t({ th: 'ปิด', en: 'Close', ja: '閉じる', ko: '닫기', zh: '关闭' })}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
              {highlightLines.map((line, i) => (
                <li
                  key={i}
                  className="flex items-start gap-2 rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-slate-50 dark:bg-slate-900/60 px-3 py-2"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            {isDifferentLiveNotes && (
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/5 p-3 space-y-1">
                <p className="text-[11px] font-bold text-emerald-600 dark:text-emerald-300">
                  {t({
                    th: 'บันทึกจาก version.json ล่าสุด',
                    en: 'Latest notes from version.json',
                    ja: '最新の version.json ノート',
                    ko: '최신 version.json 노트',
                    zh: '最新 version.json 说明',
                  })}
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                  {liveNotes}
                </p>
              </div>
            )}

            {androidChangelog && (
              <div className="rounded-xl border border-sky-500/25 bg-sky-500/5 p-3 space-y-1">
                <p className="text-[11px] font-bold text-sky-600 dark:text-sky-300">
                  {t({
                    th: `บันทึกฝั่ง Android (${androidVersion || 'ล่าสุด'})`,
                    en: `Android notes (${androidVersion || 'Latest'})`,
                    ja: `Android 版ノート (${androidVersion || '最新'})`,
                    ko: `Android 노트 (${androidVersion || '최신'})`,
                    zh: `Android 更新说明（${androidVersion || '最新'}）`,
                  })}
                </p>
                <p className="text-xs text-slate-700 dark:text-slate-200 whitespace-pre-line leading-relaxed">
                  {androidChangelog}
                </p>
              </div>
            )}

            <div className="pt-1 space-y-2">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t({
                  th: 'ดาวน์โหลดเวอร์ชันล่าสุดโดยตรง',
                  en: 'Direct download',
                  ja: '直接ダウンロード',
                  ko: '직접 다운로드',
                  zh: '直接下载最新版本',
                })}
              </p>
              <ThaiModHubDownloadButtons variant="modal" />
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
              >
                {t({ th: 'ปิดหน้าต่าง', en: 'Close', ja: '閉じる', ko: '닫기', zh: '关闭' })}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function formatCachedTime(ts: number | null, lang: SiteLang): string {
  if (!ts) return '';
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
      hour: '2-digit',
      minute: '2-digit',
      day: 'numeric',
      month: 'short',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

/**
 * Triggers a thaimodhub:// deep link and calls onFallback if the browser stays active
 * (meaning the desktop/mobile app is likely not installed yet).
 */
function launchDeepLinkWithFallback(deepLink: string, onFallback: () => void): () => void {
  if (!deepLink) return () => {};
  let appOpened = false;

  const markOpened = () => {
    appOpened = true;
  };
  const onVis = () => {
    if (document.hidden) markOpened();
  };

  window.addEventListener('blur', markOpened, { once: true });
  document.addEventListener('visibilitychange', onVis);

  const link = document.createElement('a');
  link.href = deepLink;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  const timer = window.setTimeout(() => {
    window.removeEventListener('blur', markOpened);
    document.removeEventListener('visibilitychange', onVis);
    if (!appOpened && !document.hidden) {
      onFallback();
    }
  }, 1500);

  return () => {
    window.clearTimeout(timer);
    window.removeEventListener('blur', markOpened);
    document.removeEventListener('visibilitychange', onVis);
  };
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
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);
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
                  ko: '최신 게임 목록을 새로고침하지 못했습니다. 임시 저장된 데이터를 표시합니다.',
                  zh: '无法刷新最新游戏列表，当前显示缓存数据。',
                })
              : t({
                  th: 'ไม่สามารถโหลดคลังเกมจาก Thai Mod Hub ได้ในขณะนี้',
                  en: 'Unable to load the Thai Mod Hub game catalog right now.',
                  ja: '現在、Thai Mod Hub のゲームカタログを読み込めません。',
                  ko: '현재 Thai Mod Hub 게임 목록을 불러올 수 없습니다.',
                  zh: '当前无法加载 Thai Mod Hub 游戏库。',
                })}
          </p>
          <p className="text-[11px] opacity-80">
            {timeLabel
              ? t({
                  th: `ข้อมูลล่าสุดเมื่อ ${timeLabel} กรุณาลองใหม่อีกครั้ง`,
                  en: `Last updated ${timeLabel}. Please try again shortly.`,
                  ja: `最終取得 ${timeLabel}。しばらくしてから再試行してください。`,
                  ko: `마지막 업데이트 ${timeLabel}. 잠시 후 다시 시도해 주세요.`,
                  zh: `最后更新 ${timeLabel}，请稍后重试。`,
                })
              : t({
                  th: 'กรุณาตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่อีกครั้ง',
                  en: 'Please check your connection and try again.',
                  ja: '接続を確認してからもう一度お試しください。',
                  ko: '인터넷 연결을 확인한 뒤 다시 시도해 주세요.',
                  zh: '请检查网络连接后重试。',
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
        <span>{t({ th: 'ลองใหม่', en: 'Retry', ja: '再試行', ko: '다시 시도', zh: '重试' })}</span>
      </button>
    </div>
  );
}

interface MissingAppPromptProps {
  game: ThaiModHubGame;
  onClose: () => void;
  onOpenDetails?: (game: ThaiModHubGame) => void;
}

function MissingAppPromptModal({ game, onClose, onOpenDetails }: MissingAppPromptProps) {
  const { siteLang } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);
  const canBrowserInstall = isFileSystemAccessSupported() && isZipArchiveUrl(game.downloadUrl);

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center shrink-0">
              <Rocket className="w-5 h-5 text-emerald-500" />
            </div>
            <div>
              <h4 className="font-display font-bold text-base text-slate-900 dark:text-white leading-tight">
                {t({
                  th: 'ยังไม่ได้ติดตั้ง Thai Mod Hub?',
                  en: 'Thai Mod Hub not installed yet?',
                  ja: 'Thai Mod Hub が未インストールですか？',
                  ko: '아직 Thai Mod Hub를 설치하지 않으셨나요?',
                  zh: '尚未安装 Thai Mod Hub？',
                })}
              </h4>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {game.name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t({ th: 'ปิด', en: 'Close', ja: '閉じる', ko: '닫기', zh: '关闭' })}
            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
          {t({
            th: 'หากกดเปิดแล้วไม่มีแอปเด้งขึ้นมา กรุณาดาวน์โหลดตัวติดตั้ง Thai Mod Hub ด้านล่าง หรือเปิดหน้ารายละเอียดเพื่อติดตั้งผ่านเบราว์เซอร์ (Chrome/Edge) แทนได้ครับ',
            en: 'If the app did not launch, download Thai Mod Hub below — or open game details to install directly via Chrome/Edge.',
            ja: 'アプリが起動しない場合は下から Thai Mod Hub を入手するか、詳細画面から Chrome/Edge で直接インストールしてください。',
            ko: '앱이 실행되지 않으면 아래에서 Thai Mod Hub를 다운로드하거나 상세 창에서 Chrome/Edge로 직접 설치할 수 있습니다.',
            zh: '如果未能唤起应用，请在下方下载 Thai Mod Hub，或打开详情页通过 Chrome/Edge 直接安装。',
          })}
        </p>

        <ThaiModHubDownloadButtons variant="modal" />

        {canBrowserInstall && onOpenDetails && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenDetails(game);
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-xs cursor-pointer transition-colors"
          >
            <FolderOpen className="w-4 h-4 text-sky-500" />
            <span>
              {t({
                th: 'ติดตั้งผ่านเบราว์เซอร์โดยตรง (เลือกโฟลเดอร์เกม)',
                en: 'Install directly via browser (pick game folder)',
                ja: 'ブラウザから直接インストール（フォルダ選択）',
                ko: '브라우저에서 직접 설치 (게임 폴더 선택)',
                zh: '通过浏览器直接安装（选择游戏目录）',
              })}
            </span>
          </button>
        )}
      </div>
    </div>
  );
}

interface GameDetailModalProps {
  game: ThaiModHubGame | null;
  onClose: () => void;
  onAnnounceDiscord?: (game: ThaiModHubGame) => void;
}

export function ThaiModHubGameModal({
  game,
  onClose,
  onAnnounceDiscord,
}: GameDetailModalProps) {
  const { siteLang, showToast, hubVersionInfo, currentUser } = useApp();
  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const { bySlug: updatesBySlug } = useGameUpdates();
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);
  const [missingAppOpen, setMissingAppOpen] = useState(false);
  const [installProgress, setInstallProgress] = useState<InstallProgress>({
    stage: 'idle',
    percent: 0,
    message: '',
  });
  const cancelFallbackRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    setInstallProgress({ stage: 'idle', percent: 0, message: '' });
    setMissingAppOpen(false);
    return () => {
      cancelFallbackRef.current?.();
      cancelFallbackRef.current = null;
    };
  }, [game?.id]);

  useEffect(() => {
    if (!game) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (missingAppOpen) {
          setMissingAppOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game, missingAppOpen, onClose]);

  if (!game) return null;

  const isThai = siteLang === 'th';
  const statusLabel = isThai ? game.status : game.statusEn || game.status;
  const sizeLabel = isThai ? game.size : game.sizeEn || game.size;
  const tags = isThai ? game.tags : game.tagsEn.length > 0 ? game.tagsEn : game.tags;
  const changelog = isThai ? game.changelog : game.changelogEn || game.changelog;
  const pcHubUrl = resolvePlatformDownloadUrl('windows', hubVersionInfo);
  const fsSupported = isFileSystemAccessSupported();
  const isZip = isZipArchiveUrl(game.downloadUrl);
  const isInstalling =
    installProgress.stage === 'picking' ||
    installProgress.stage === 'downloading' ||
    installProgress.stage === 'extracting' ||
    installProgress.stage === 'writing';
  const matchedUpdate = findUpdateForGame(updatesBySlug, {
    id: game.id,
    title: game.name,
    url: game.storeUrl || game.legacyItchUrl,
    storeUrl: game.storeUrl,
    legacyItchUrl: game.legacyItchUrl,
  });

  const handleOpenInApp = () => {
    if (!game.deepLink) return;
    cancelFallbackRef.current?.();
    cancelFallbackRef.current = launchDeepLinkWithFallback(game.deepLink, () => {
      setMissingAppOpen(true);
    });
  };

  const handleBrowserInstall = async () => {
    if (isInstalling) return;
    const res = await installModViaBrowser(game, (p) => setInstallProgress(p));
    if (res.stage === 'done') {
      showToast(`✅ ${res.message}`);
    } else if (res.stage === 'error') {
      showToast(`⚠️ ${res.message}`);
    }
  };

  return (
    <>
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
              aria-label={t({ th: 'ปิดหน้าต่าง', en: 'Close modal', ja: '閉じる', ko: '창 닫기', zh: '关闭窗口' })}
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
                  {game.developer ? `${t({ th: 'ผู้พัฒนา', en: 'Developer', ja: '開発', ko: '개발자', zh: '开发者' })}: ${game.developer}` : ''}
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
                  {t({ th: 'เวอร์ชันที่รองรับ', en: 'Supported Version', ja: '対応バージョン', ko: '지원 버전', zh: '支持版本' })}
                </div>
                <div className="font-num font-bold text-slate-900 dark:text-white mt-0.5 truncate">
                  {game.supportedGameVersion || '-'}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  {t({ th: 'ขนาดแพตช์', en: 'Patch Size', ja: 'パッチサイズ', ko: '패치 용량', zh: '补丁大小' })}
                </div>
                <div className="font-num font-bold text-slate-900 dark:text-white mt-0.5 flex items-center gap-1">
                  <HardDrive className="w-3.5 h-3.5 text-sky-500" />
                  <span>{sizeLabel || '-'}</span>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 col-span-2 sm:col-span-1">
                <div className="text-[10px] text-slate-500 dark:text-slate-400">
                  {t({ th: 'ผู้แปลภาษาไทย', en: 'Translator', ja: '翻訳', ko: '태국어 번역', zh: '泰语翻译' })}
                </div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                  {game.translator}
                </div>
              </div>
            </div>

            {/* Supported Platforms */}
            {game.platforms?.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium">
                  {t({ th: 'แพลตฟอร์มที่รองรับ:', en: 'Platforms:', ja: '対応プラットフォーム:', ko: '지원 플랫폼:', zh: '支持平台：' })}
                </span>
                <PlatformBadges platforms={game.platforms} />
              </div>
            )}

            {/* Primary Install via Thai Mod Hub */}
            <div className="space-y-2.5">
              {game.deepLink && (
                <button
                  type="button"
                  onClick={handleOpenInApp}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors shadow-sm cursor-pointer"
                >
                  <Rocket className="w-4 h-4 shrink-0" />
                  <span>
                    {t({
                      th: 'เปิดและติดตั้งผ่าน Thai Mod Hub',
                      en: 'Open & Install via Thai Mod Hub',
                      ja: 'Thai Mod Hub で開いてインストール',
                      ko: 'Thai Mod Hub로 열기 및 설치',
                      zh: '通过 Thai Mod Hub 打开并安装',
                    })}
                  </span>
                </button>
              )}

              <p className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-center gap-1.5">
                <span>
                  {t({
                    th: 'ยังไม่ได้ติดตั้ง Thai Mod Hub?',
                    en: 'Haven’t installed Thai Mod Hub?',
                    ja: 'Thai Mod Hub を未インストールですか？',
                    ko: '아직 Thai Mod Hub를 설치하지 않으셨나요?',
                    zh: '尚未安装 Thai Mod Hub？',
                  })}
                </span>
                <button
                  type="button"
                  onClick={() => setMissingAppOpen(true)}
                  className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer"
                >
                  {t({ th: 'ดาวน์โหลดที่นี่', en: 'Download here', ja: 'こちらから入手', ko: '여기서 다운로드', zh: '在此下载' })}
                </button>
              </p>
            </div>

            {/* Browser Direct ZIP Installer (File System Access API) */}
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <FolderOpen className="w-4 h-4 text-sky-500" />
                  <span>
                    {t({
                      th: 'ติดตั้งผ่านเบราว์เซอร์โดยตรง (Chrome / Edge บนคอม)',
                      en: 'Direct Browser Install (Desktop Chrome / Edge)',
                      ja: 'ブラウザから直接インストール（PC版 Chrome / Edge）',
                      ko: '브라우저 직접 설치 (PC Chrome / Edge)',
                      zh: '浏览器直接安装（电脑端 Chrome / Edge）',
                    })}
                  </span>
                </div>
              </div>

              {fsSupported && isZip ? (
                <>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {t({
                      th: 'ยังไม่ได้ลงแอป Thai Mod Hub? กดเลือกโฟลเดอร์หลักของตัวเกมเพื่อให้เว็บดาวน์โหลดและแตกไฟล์ ZIP ไปวางทับให้อัตโนมัติได้เลยครับ',
                      en: 'Pick your game folder and let the browser download and extract the ZIP patch automatically.',
                      ja: 'ゲームフォルダを選択すると、ZIPパッチを自動ダウンロード・展開します。',
                      ko: '게임 폴더를 선택하면 브라우저가 ZIP 패치를 자동으로 다운로드하고 압축을 풀어 적용해 줍니다.',
                      zh: '选择游戏主目录后，浏览器将自动下载并解压 ZIP 补丁覆盖安装。',
                    })}
                  </p>

                  <button
                    type="button"
                    onClick={() => void handleBrowserInstall()}
                    disabled={isInstalling}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-sky-400/50 bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-60 text-sky-700 dark:text-sky-200 font-bold text-xs cursor-pointer transition-colors"
                  >
                    {isInstalling ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FolderOpen className="w-4 h-4" />
                    )}
                    <span>
                      {isInstalling
                        ? installProgress.message
                        : t({
                            th: 'เลือกโฟลเดอร์เกมและติดตั้งเลย',
                            en: 'Select Game Folder & Install',
                            ja: 'ゲームフォルダを選んでインストール',
                            ko: '게임 폴더 선택 및 설치',
                            zh: '选择游戏目录并安装',
                          })}
                    </span>
                  </button>

                  {installProgress.stage !== 'idle' && (
                    <div className="space-y-1.5">
                      {(isInstalling || installProgress.stage === 'done') && (
                        <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              installProgress.stage === 'done'
                                ? 'bg-emerald-500'
                                : 'bg-gradient-to-r from-sky-500 to-emerald-400'
                            }`}
                            style={{ width: `${Math.max(4, Math.min(100, installProgress.percent))}%` }}
                          />
                        </div>
                      )}
                      <div
                        className={`text-[11px] font-medium flex items-start gap-1.5 ${
                          installProgress.stage === 'done'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : installProgress.stage === 'error'
                              ? 'text-amber-700 dark:text-amber-300'
                              : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {installProgress.stage === 'done' && (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        )}
                        {installProgress.stage === 'error' && (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        )}
                        <span>{installProgress.message}</span>
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  {!isZip
                    ? t({
                        th: 'แพตช์ของเกมนี้เป็นไฟล์ระบบเฉพาะ (ไม่ใช่ .zip) กรุณาติดตั้งผ่านแอป Thai Mod Hub ด้านบนครับ',
                        en: 'This patch uses a dedicated binary format (non-ZIP). Please install via the Thai Mod Hub app above.',
                        ja: 'このパッチは専用形式（ZIP以外）のため、上の Thai Mod Hub アプリからインストールしてください。',
                        ko: '이 패치는 전용 형식(ZIP 아님)입니다. 위의 Thai Mod Hub 앱을 통해 설치해 주세요.',
                        zh: '此补丁为专用格式（非 .zip），请通过上方 Thai Mod Hub 应用安装。',
                      })
                    : t({
                        th: 'เบราว์เซอร์ของคุณยังไม่รองรับการเขียนโฟลเดอร์เกมโดยตรง แนะนำให้เปิดผ่านแอป Thai Mod Hub หรือใช้ Chrome/Edge บนคอมพิวเตอร์ครับ',
                        en: 'Your browser does not support direct folder writes. Please use the Thai Mod Hub app or desktop Chrome/Edge.',
                        ja: 'お使いのブラウザは直接フォルダ書き込み非対応です。Thai Mod Hub アプリまたは PC版 Chrome/Edge をご利用ください。',
                        ko: '현재 브라우저는 폴더 직접 쓰기를 지원하지 않습니다. Thai Mod Hub 앱이나 PC Chrome/Edge를 이용해 주세요.',
                        zh: '当前浏览器不支持直接写入游戏目录，请使用 Thai Mod Hub 应用或电脑端 Chrome/Edge。',
                      })}{' '}
                  <a
                    href={pcHubUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline"
                  >
                    {t({ th: 'ดาวน์โหลด Thai Mod Hub', en: 'Get Thai Mod Hub', ja: 'アプリを入手', ko: 'Thai Mod Hub 받기', zh: '获取 Thai Mod Hub' })}
                  </a>
                </p>
              )}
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
                  <span>{t({ th: 'รายละเอียดแพตช์ & อัปเดต', en: 'Patch Notes & Details', ja: 'パッチノート・詳細', ko: '패치 노트 및 상세', zh: '补丁说明与详情' })}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                  {changelog}
                </p>
              </div>
            )}

            {/* Matched itch.io Devlogs from static updates.json */}
            {matchedUpdate && (
              <GameDevlogsSection record={matchedUpdate} maxItems={3} onNavigateAll={onClose} />
            )}

            {/* Original Creator & Community Links */}
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <a
                href={game.legacyItchUrl || OFFICIAL_LINKS.itch}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-800 dark:text-amber-200"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>
                  {t({
                    th: 'หน้าเกมเดิม / เวอร์ชันเก่า (itch.io)',
                    en: 'Legacy Version / Old Page (itch.io)',
                    ja: '旧ページ / 旧バージョン (itch.io)',
                    ko: '구버전 / 이전 페이지 (itch.io)',
                    zh: '旧版本 / 原页面 (itch.io)',
                  })}
                </span>
              </a>
              <a
                href={OFFICIAL_LINKS.discord}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-500/40 bg-indigo-500/10 hover:bg-indigo-500/20 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{t({ th: 'พูดคุย / แจ้งบั๊ก (Discord)', en: 'Discuss / Report Bug (Discord)', ja: '質問・バグ報告 (Discord)', ko: '토론 / 버그 제보 (Discord)', zh: '讨论 / 反馈 Bug (Discord)' })}</span>
              </a>
              {isAdmin && onAnnounceDiscord && (
                <button
                  type="button"
                  onClick={() => onAnnounceDiscord(game)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs font-bold shadow-sm cursor-pointer transition-colors"
                >
                  <Megaphone className="w-3.5 h-3.5 shrink-0" />
                  <span>{t({ th: 'ประกาศอัปเดตลง Discord', en: 'Announce to Discord', ja: 'Discordに告知', ko: 'Discord에 공지', zh: '发布到 Discord' })}</span>
                </button>
              )}
              {(game.storeUrl || game.patreonUrl) && (
                <>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-auto mr-1">
                    {t({ th: 'สนับสนุนผู้พัฒนาต้นฉบับ:', en: 'Original Creator:', ja: '原作者を応援:', ko: '원작자 후원:', zh: '支持原作者：' })}
                  </span>
                  {game.storeUrl && (
                    <a
                      href={game.storeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>{t({ th: 'หน้าเกมต้นฉบับ', en: 'Original Game Page', ja: '原作ページ', ko: '원작 페이지', zh: '原作页面' })}</span>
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
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {missingAppOpen && (
        <MissingAppPromptModal
          game={game}
          onClose={() => setMissingAppOpen(false)}
        />
      )}
    </>
  );
}

interface GameCatalogCardProps {
  game: ThaiModHubGame;
  onSelect: (game: ThaiModHubGame) => void;
  onAnnounceDiscord?: (game: ThaiModHubGame) => void;
  showUnreadUpdateDot?: boolean;
}

export function ThaiModHubGameCard({
  game,
  onSelect,
  onAnnounceDiscord,
  showUnreadUpdateDot = false,
}: GameCatalogCardProps) {
  const { siteLang, setPage, currentUser } = useApp();
  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const { bySlug: updatesBySlug } = useGameUpdates();
  const lastSeenUpdates = useLastSeenUpdates();
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);
  const [missingAppOpen, setMissingAppOpen] = useState(false);
  const cancelFallbackRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    return () => {
      cancelFallbackRef.current?.();
      cancelFallbackRef.current = null;
    };
  }, []);

  const isThai = siteLang === 'th';
  const statusLabel = isThai ? game.status : game.statusEn || game.status;
  const sizeLabel = isThai ? game.size : game.sizeEn || game.size;
  const tags = (isThai ? game.tags : game.tagsEn.length > 0 ? game.tagsEn : game.tags).slice(0, 2);
  const matchedUpdate = findUpdateForGame(updatesBySlug, {
    id: game.id,
    title: game.name,
    url: game.storeUrl || game.legacyItchUrl,
    storeUrl: game.storeUrl,
    legacyItchUrl: game.legacyItchUrl,
  });
  const hasDevlogs = Boolean(matchedUpdate && matchedUpdate.devlogs.length > 0);
  const hasUnreadUpdate = Boolean(
    showUnreadUpdateDot && hasDevlogs && hasUnreadGameUpdates(matchedUpdate, lastSeenUpdates)
  );

  const handleOpenInApp = () => {
    if (!game.deepLink) return;
    cancelFallbackRef.current?.();
    cancelFallbackRef.current = launchDeepLinkWithFallback(game.deepLink, () => {
      setMissingAppOpen(true);
    });
  };

  return (
    <>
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
            {hasDevlogs && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/90 text-slate-950 text-[10px] font-bold shadow backdrop-blur-sm">
                <Newspaper className="w-2.5 h-2.5" />
                <span>{t({ th: 'อัปเดต', en: 'Devlog', ja: '更新', ko: '업데이트', zh: '更新' })}</span>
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
            <div className="flex items-start justify-between gap-2">
              <button
                type="button"
                onClick={() => onSelect(game)}
                className="font-display font-bold text-base text-slate-900 dark:text-white hover:text-emerald-600 dark:hover:text-emerald-400 text-left leading-snug cursor-pointer transition-colors"
              >
                {game.name}
              </button>
              <PlatformBadges platforms={game.platforms} compact />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {game.developer ? `${t({ th: 'โดย', en: 'By', ja: '制作:', ko: '제작:', zh: '开发者：' })} ${game.developer}` : game.category}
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

          {/* Balanced 2-button layout: Open via Thai Mod Hub + Full-width Details */}
          <div className="mt-auto pt-3 space-y-2 border-t border-slate-100 dark:border-slate-800">
            {game.deepLink && (
              <button
                type="button"
                onClick={handleOpenInApp}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
              >
                <Rocket className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {t({
                    th: 'เปิดและติดตั้งผ่าน Thai Mod Hub',
                    en: 'Open & Install via Thai Mod Hub',
                    ja: 'Thai Mod Hub で開いてインストール',
                    ko: 'Thai Mod Hub로 열기 및 설치',
                    zh: '通过 Thai Mod Hub 打开并安装',
                  })}
                </span>
              </button>
            )}
            <div className={hasDevlogs ? 'grid grid-cols-2 gap-1.5' : ''}>
              <button
                type="button"
                onClick={() => onSelect(game)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>{t({ th: 'รายละเอียด', en: 'Details', ja: '詳細', ko: '상세', zh: '详情' })}</span>
              </button>
              {hasDevlogs && matchedUpdate && (
                <button
                  type="button"
                  onClick={() => {
                    markGameUpdatesSeen(matchedUpdate.slug, matchedUpdate);
                    setPendingUpdatesSlug(matchedUpdate.slug);
                    setPage('updates');
                  }}
                  className="relative w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-sky-400/40 bg-sky-500/12 hover:bg-sky-500/22 text-sky-700 dark:text-sky-300 text-xs font-semibold cursor-pointer transition-colors"
                >
                  {hasUnreadUpdate && (
                    <span
                      aria-label={t({
                        th: 'ข่าวใหม่',
                        en: 'New update',
                        ja: '新着',
                        ko: '새 소식',
                        zh: '新动态',
                      })}
                      title={t({
                        th: 'ข่าวใหม่',
                        en: 'New update',
                        ja: '新着',
                        ko: '새 소식',
                        zh: '新动态',
                      })}
                      className="absolute -top-1 -right-1 flex h-2.5 w-2.5 pointer-events-none"
                    >
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400 ring-2 ring-white dark:ring-[#111A2E]" />
                    </span>
                  )}
                  <Newspaper className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{t({ th: 'ข่าวสาร', en: 'Devlogs', ja: '更新情報', ko: '소식', zh: '动态' })}</span>
                </button>
              )}
            </div>
            {isAdmin && onAnnounceDiscord && (
              <button
                type="button"
                onClick={() => onAnnounceDiscord(game)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-indigo-400/45 bg-[#5865F2]/12 hover:bg-[#5865F2]/22 text-indigo-700 dark:text-indigo-200 text-xs font-bold cursor-pointer transition-colors"
              >
                <Megaphone className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {t({
                    th: 'ประกาศอัปเดตลง Discord',
                    en: 'Announce to Discord',
                    ja: 'Discordに告知',
                    ko: 'Discord에 공지',
                    zh: '发布到 Discord',
                  })}
                </span>
              </button>
            )}
          </div>
        </div>
      </article>

      {missingAppOpen && (
        <MissingAppPromptModal
          game={game}
          onClose={() => setMissingAppOpen(false)}
          onOpenDetails={onSelect}
        />
      )}
    </>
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
            <div className="h-8 w-full rounded-xl bg-slate-200 dark:bg-slate-800" />
          </div>
        </div>
      ))}
    </div>
  );
}
