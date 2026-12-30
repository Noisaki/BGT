import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  Calendar,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FileCode2,
  FileText,
  Gamepad2,
  Laptop,
  Megaphone,
  Monitor,
  Newspaper,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Terminal,
  User,
} from 'lucide-react';
import {
  DiscordAnnounceModal,
  type DiscordAnnounceCandidate,
} from '../components/DiscordAnnounceModal';
import { useApp } from '../contexts/AppContext';
import { buildDevlogAnnounceCandidate } from '../lib/discordAnnounce';
import { pickLang } from '../lib/i18n';
import { isVerifiedVoteAdmin } from '../lib/rules';
import {
  consumePendingUpdatesSlug,
  formatDevlogDate,
  markGameUpdatesSeen,
  useGameUpdates,
  type DevlogEntry,
  type GameUpdateRecord,
} from '../lib/updates';

const INITIAL_VISIBLE_DEVLOGS = 5;
const LONG_TEXT_THRESHOLD = 320;

function FileIcon({ filename }: { filename: string }) {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.apk') || lower.includes('android')) {
    return <Smartphone className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />;
  }
  if (lower.endsWith('.exe') || lower.endsWith('.msi') || lower.includes('-pc') || lower.includes('win')) {
    return <Monitor className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />;
  }
  if (lower.endsWith('.dmg') || lower.includes('mac') || lower.includes('osx')) {
    return <Laptop className="w-3.5 h-3.5 text-slate-500 dark:text-slate-300 shrink-0" />;
  }
  if (lower.includes('linux') || lower.endsWith('.tar.gz') || lower.endsWith('.tar.bz2')) {
    return <Terminal className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 shrink-0" />;
  }
  if (lower.endsWith('.zip') || lower.endsWith('.rar') || lower.endsWith('.7z')) {
    return <Archive className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />;
  }
  return <FileCode2 className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />;
}

function DevlogRow({
  entry,
  onAnnounceDiscord,
}: {
  entry: DevlogEntry;
  onAnnounceDiscord?: (entry: DevlogEntry) => void;
}) {
  const { siteLang } = useApp();
  const [expanded, setExpanded] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);

  const isLong = entry.text.length > LONG_TEXT_THRESHOLD || entry.text.split('\n').length > 5;
  const formattedDate = formatDevlogDate(entry.date, siteLang);
  const showImage = Boolean(entry.image && !imgFailed);

  return (
    <div className="group rounded-2xl border border-slate-200/80 dark:border-slate-700/60 bg-slate-50/80 dark:bg-slate-900/55 hover:border-emerald-500/45 transition-colors p-4 space-y-3">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <h4 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-snug break-words">
            {entry.title}
          </h4>
          {formattedDate && (
            <div className="inline-flex items-center gap-1.5 text-[11px] font-num text-slate-500 dark:text-slate-400">
              <Calendar className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
              <span>{formattedDate}</span>
            </div>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0 self-start">
          {onAnnounceDiscord && (
            <button
              type="button"
              onClick={() => onAnnounceDiscord(entry)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#5865F2]/12 hover:bg-[#5865F2]/25 border border-indigo-400/45 text-indigo-700 dark:text-indigo-200 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
            >
              <Megaphone className="w-3.5 h-3.5 shrink-0" />
              <span>{t({ th: 'ประกาศ Discord', en: 'Announce', ja: 'Discord告知', ko: 'Discord 공지', zh: '发到Discord' })}</span>
            </button>
          )}
          {entry.link && (
            <a
              href={entry.link}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sky-400/40 bg-sky-500/12 hover:bg-sky-500/22 text-sky-700 dark:text-sky-300 text-xs font-semibold transition-colors whitespace-nowrap"
            >
              <span>
                {t({
                  th: 'เปิดต้นฉบับ',
                  en: 'Original Post',
                  ja: '元記事を開く',
                  ko: '원본 보기',
                  zh: '查看原文',
                })}
              </span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>
          )}
        </div>
      </div>

      {showImage && (
        <div className="overflow-hidden rounded-xl border border-slate-200/70 dark:border-slate-700/60 bg-slate-950/60">
          <img
            src={entry.image}
            alt={entry.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full max-h-80 aspect-video object-cover rounded-lg transition-transform duration-300 group-hover:scale-[1.01]"
          />
        </div>
      )}

      {entry.text && (
        <div className="space-y-1.5">
          <p
            className={`text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-line break-words ${
              isLong && !expanded ? 'line-clamp-4' : ''
            }`}
          >
            {entry.text}
          </p>
          {isLong && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {expanded ? (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>
                    {t({
                      th: 'ย่อข้อความ',
                      en: 'Show less',
                      ja: '折りたたむ',
                      ko: '접기',
                      zh: '收起',
                    })}
                  </span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>
                    {t({
                      th: 'อ่านต่อทั้งหมด',
                      en: 'Read full note',
                      ja: '全文を読む',
                      ko: '전체 보기',
                      zh: '展开全文',
                    })}
                  </span>
                </>
              )}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function GameUpdateCard({
  record,
  onAnnounceDiscord,
}: {
  record: GameUpdateRecord;
  onAnnounceDiscord?: (record: GameUpdateRecord, entry: DevlogEntry) => void;
}) {
  const { siteLang } = useApp();
  const [showAllLogs, setShowAllLogs] = useState(false);
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);

  const visibleLogs = showAllLogs ? record.devlogs : record.devlogs.slice(0, INITIAL_VISIBLE_DEVLOGS);
  const hiddenCount = Math.max(0, record.devlogs.length - visibleLogs.length);

  return (
    <article className="rounded-3xl border border-slate-200/80 dark:border-slate-700/60 bg-white/85 dark:bg-[#111A2E]/85 backdrop-blur-md shadow-sm hover:border-emerald-500/40 transition-colors overflow-hidden">
      {/* Accent bar */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-emerald-500 via-teal-400 to-sky-500 opacity-85"
      />

      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-slate-200/70 dark:border-slate-800/80 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white leading-tight break-words">
                {record.name}
              </h3>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-num font-bold">
                {record.devlogs.length}{' '}
                {t({
                  th: 'โพสต์',
                  en: record.devlogs.length === 1 ? 'post' : 'posts',
                  ja: '件',
                  ko: '건',
                  zh: '条',
                })}
              </span>
            </div>

            {record.dev && (
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                <User className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
                <span>
                  {t({ th: 'ผู้พัฒนา:', en: 'Developer:', ja: '開発:', ko: '개발자:', zh: '开发者：' })}{' '}
                  <strong className="font-semibold text-slate-900 dark:text-white">{record.dev}</strong>
                </span>
              </div>
            )}
          </div>

          {record.url && (
            <a
              href={record.url}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 self-start inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors shadow-sm whitespace-nowrap"
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
              <span>
                {t({
                  th: 'หน้าเกม itch.io',
                  en: 'itch.io Page',
                  ja: 'itch.io ページ',
                  ko: 'itch.io 페이지',
                  zh: 'itch.io 页面',
                })}
              </span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          )}
        </div>

        {/* Latest version files */}
        {record.files.length > 0 && (
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/45 p-3.5 space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              {t({
                th: 'ไฟล์เวอร์ชันล่าสุดบน itch.io',
                en: 'Latest Release Files',
                ja: '最新バージョンファイル',
                ko: '최신 버전 파일',
                zh: '最新版本文件',
              })}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {record.files.map((filename) => (
                <span
                  key={filename}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111A2E] text-[11px] font-num text-slate-700 dark:text-slate-200 break-all"
                >
                  <FileIcon filename={filename} />
                  <span>{filename}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Devlogs body */}
      <div className="p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-300">
            <FileText className="w-4 h-4 shrink-0" />
            <span>
              {t({
                th: 'บันทึกการพัฒนา (ใหม่ → เก่า)',
                en: 'Devlogs (Newest first)',
                ja: '開発ログ（新しい順）',
                ko: '개발 로그 (최신순)',
                zh: '开发日志（最新优先）',
              })}
            </span>
          </div>
          {record.devlogs.length > 0 && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-sky-400/30 bg-sky-500/10 text-sky-700 dark:text-sky-300 text-[11px] font-num font-semibold">
              {t({
                th: `แสดง ${visibleLogs.length} / ${record.devlogs.length} รายการ`,
                en: `Showing ${visibleLogs.length} / ${record.devlogs.length}`,
                ja: `表示 ${visibleLogs.length} / ${record.devlogs.length} 件`,
                ko: `${visibleLogs.length} / ${record.devlogs.length}건 표시`,
                zh: `显示 ${visibleLogs.length} / ${record.devlogs.length} 条`,
              })}
            </span>
          )}
        </div>

        {record.devlogs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            {t({
              th: 'ยังไม่มีบันทึกการพัฒนาสำหรับเกมนี้',
              en: 'No devlog posts recorded for this game yet.',
              ja: 'このゲームの開発ログはまだありません。',
              ko: '이 게임의 개발 로그가 아직 없습니다.',
              zh: '暂无该游戏的开发日志。',
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {visibleLogs.map((entry) => (
              <DevlogRow
                key={entry.id}
                entry={entry}
                onAnnounceDiscord={
                  onAnnounceDiscord ? (it) => onAnnounceDiscord(record, it) : undefined
                }
              />
            ))}
          </div>
        )}

        {record.devlogs.length > INITIAL_VISIBLE_DEVLOGS && (
          <div className="pt-1 flex justify-center">
            <button
              type="button"
              onClick={() => setShowAllLogs((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                showAllLogs
                  ? 'border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800/70 hover:border-sky-400/50 hover:text-sky-600 dark:hover:text-sky-300 text-slate-700 dark:text-slate-200'
                  : 'border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/22 text-emerald-700 dark:text-emerald-300'
              }`}
            >
              {showAllLogs ? (
                <>
                  <ChevronUp className="w-4 h-4 shrink-0" />
                  <span>
                    {t({
                      th: 'ย่อรายการ',
                      en: 'Collapse list',
                      ja: 'リストを折りたたむ',
                      ko: '목록 접기',
                      zh: '收起列表',
                    })}
                  </span>
                </>
              ) : (
                <>
                  <ChevronDown className="w-4 h-4 shrink-0" />
                  <span>
                    {t({
                      th: `ดูเพิ่มเติม (อีก ${hiddenCount} รายการ)`,
                      en: `Show more (${hiddenCount} more)`,
                      ja: `もっと見る（あと ${hiddenCount} 件）`,
                      ko: `더 보기 (${hiddenCount}건 더)`,
                      zh: `查看更多（还有 ${hiddenCount} 条）`,
                    })}
                  </span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </article>
  );
}

function UpdatesSkeleton() {
  return (
    <div className="space-y-5" aria-busy="true">
      {Array.from({ length: 2 }).map((_, idx) => (
        <div
          key={idx}
          className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-[#111A2E]/75 p-6 space-y-4 animate-pulse"
        >
          <div className="space-y-2">
            <div className="h-6 w-52 rounded-lg bg-slate-200 dark:bg-slate-800" />
            <div className="h-3.5 w-32 rounded bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className="h-12 w-full rounded-2xl bg-slate-200/80 dark:bg-slate-800/80" />
          <div className="h-24 w-full rounded-2xl bg-slate-200/70 dark:bg-slate-800/70" />
        </div>
      ))}
    </div>
  );
}

export function UpdatesPage() {
  const { siteLang, currentUser, showToast } = useApp();
  const { status, items, error, fetchedAt, refresh } = useGameUpdates();
  const [selectedSlug, setSelectedSlug] = useState<string>('all');
  const [announceCandidate, setAnnounceCandidate] = useState<DiscordAnnounceCandidate | null>(null);
  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);

  // Pick up any game filter passed when navigating from Projects -> Details
  useEffect(() => {
    const requested = consumePendingUpdatesSlug();
    if (requested) {
      setSelectedSlug(requested);
    }
  }, []);

  // Fall back to 'all' if selected slug is not present in loaded items
  useEffect(() => {
    if (selectedSlug !== 'all' && items.length > 0 && !items.some((i) => i.slug === selectedSlug)) {
      setSelectedSlug('all');
    }
  }, [items, selectedSlug]);

  // Mark the viewed game's devlogs as seen in localStorage so the Home card pulse dot hides
  useEffect(() => {
    if (selectedSlug === 'all') return;
    const matched = items.find((i) => i.slug === selectedSlug);
    if (matched) {
      markGameUpdatesSeen(matched.slug, matched);
    }
  }, [items, selectedSlug]);

  const totalDevlogs = useMemo(
    () => items.reduce((sum, item) => sum + item.devlogs.length, 0),
    [items]
  );

  const visibleItems = useMemo(() => {
    if (selectedSlug === 'all') return items;
    return items.filter((item) => item.slug === selectedSlug);
  }, [items, selectedSlug]);

  const lastCheckedLabel = useMemo(() => {
    if (!fetchedAt) return '';
    try {
      const locale =
        siteLang === 'th'
          ? 'th-TH'
          : siteLang === 'ja'
            ? 'ja-JP'
            : siteLang === 'ko'
              ? 'ko-KR'
              : siteLang === 'zh'
                ? 'zh-CN'
                : 'en-US';
      return new Intl.DateTimeFormat(locale, {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(fetchedAt));
    } catch {
      return '';
    }
  }, [fetchedAt, siteLang]);

  const isLoading = status === 'loading' || status === 'idle';

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Hero Banner */}
      <section className="rounded-3xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/90 via-slate-900 to-sky-950/85 text-white overflow-hidden relative shadow-xl">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(56,189,248,0.2),transparent_55%),radial-gradient(circle_at_bottom_left,rgba(16,185,129,0.24),transparent_55%)] pointer-events-none"
        />
        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold">
                <Newspaper className="w-3.5 h-3.5" />
                <span>DEVLOG UPDATES</span>
              </span>
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
              {t({
                th: 'ข่าวสาร & บันทึกการพัฒนาเกม',
                en: 'Game News & Devlog Updates',
                ja: 'ゲーム更新情報・開発ログ',
                ko: '게임 소식 및 개발 로그',
                zh: '游戏动态与开发日志',
              })}
            </h1>
            <p className="text-xs sm:text-sm text-slate-200/85 leading-relaxed">
              {t({
                th: 'รวมข่าวสารการอัปเดตเวอร์ชันล่าสุดและบันทึกการพัฒนา (Devlog) จากผู้พัฒนาเกมบน itch.io แยกตามรายเกม',
                en: 'Latest version updates and devlog posts from game developers on itch.io, organized by game.',
                ja: 'itch.io のゲーム開発者による最新バージョン情報と開発ログをゲーム別にまとめています。',
                ko: 'itch.io 게임 개발자의 최신 버전 업데이트와 개발 로그를 게임별로 모아 보여드립니다.',
                zh: '按游戏汇总来自 itch.io 游戏开发者的最新版本更新与开发日志 (Devlog)。',
              })}
            </p>
          </div>

          <div className="flex flex-wrap lg:flex-col items-start lg:items-end gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm px-4 py-2 text-center min-w-[84px]">
                <div className="font-num font-bold text-xl text-emerald-300 leading-none">
                  {items.length}
                </div>
                <div className="text-[10px] text-slate-200/80 mt-1">
                  {t({ th: 'เกม', en: 'Games', ja: 'ゲーム', ko: '게임', zh: '游戏' })}
                </div>
              </div>
              <div className="rounded-2xl border border-white/15 bg-white/10 backdrop-blur-sm px-4 py-2 text-center min-w-[84px]">
                <div className="font-num font-bold text-xl text-sky-300 leading-none">
                  {totalDevlogs}
                </div>
                <div className="text-[10px] text-slate-200/80 mt-1">
                  {t({ th: 'บันทึก', en: 'Devlogs', ja: '投稿', ko: '로그', zh: '日志' })}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {lastCheckedLabel && (
                <span className="text-[11px] font-num text-slate-300/80 hidden sm:inline">
                  {lastCheckedLabel}
                </span>
              )}
              <button
                type="button"
                onClick={() => void refresh(true)}
                disabled={status === 'loading'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${status === 'loading' ? 'animate-spin' : ''}`} />
                <span>
                  {t({
                    th: 'รีเฟรชข้อมูล',
                    en: 'Refresh',
                    ja: '更新',
                    ko: '새로고침',
                    zh: '刷新',
                  })}
                </span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Filter Bar (matching ProjectsPage style) */}
      {items.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1 bgt-scroll">
          <button
            type="button"
            onClick={() => setSelectedSlug('all')}
            className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              selectedSlug === 'all'
                ? 'bg-emerald-500 text-slate-950 shadow-sm'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-slate-600 dark:text-slate-300 hover:border-emerald-500/40'
            }`}
          >
            <span>{t({ th: 'ทั้งหมด', en: 'All', ja: 'すべて', ko: '전체', zh: '全部' })}</span>
            <span
              className={`font-num text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                selectedSlug === 'all'
                  ? 'bg-slate-950/15 text-slate-950'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
              }`}
            >
              {items.length}
            </span>
          </button>

          {items.map((item) => {
            const active = selectedSlug === item.slug;
            return (
              <button
                key={item.slug}
                type="button"
                onClick={() => {
                  markGameUpdatesSeen(item.slug, item);
                  setSelectedSlug(item.slug);
                }}
                className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-slate-600 dark:text-slate-300 hover:border-emerald-500/40'
                }`}
              >
                <span>{item.name}</span>
                <span
                  className={`font-num text-[10px] font-bold px-1.5 py-0.2 rounded-full ${
                    active
                      ? 'bg-slate-950/15 text-slate-950'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {item.devlogs.length}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Error banner if refresh failed while cached items exist */}
      {status === 'error' && items.length > 0 && (
        <div
          role="alert"
          className="rounded-2xl border border-amber-400/50 bg-amber-50 dark:bg-amber-950/35 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-900 dark:text-amber-100"
        >
          <div className="flex items-start gap-2.5 text-xs sm:text-sm">
            <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p>
                {t({
                  th: 'อัปเดตข่าวสารล่าสุดไม่สำเร็จ กำลังแสดงข้อมูลที่โหลดไว้ก่อนหน้า',
                  en: 'Could not refresh the latest updates right now. Showing previously loaded entries.',
                  ja: '最新の更新情報を取得できませんでした。前回読み込んだ内容を表示しています。',
                  ko: '최신 소식을 새로고침하지 못했습니다. 이전에 불러온 내용을 표시합니다.',
                  zh: '暂时无法刷新最新动态，正在显示之前加载的内容。',
                })}
              </p>
              {isAdmin && (
                <p className="text-[11px] font-medium text-amber-800/90 dark:text-amber-300/90 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {t({
                      th: `สำหรับแอดมิน: โหลดไฟล์ updates.json ไม่สำเร็จ (${error || 'network_error'})`,
                      en: `Admin notice: failed to load updates.json (${error || 'network_error'})`,
                      ja: `管理者向け: updates.json の読み込みに失敗しました (${error || 'network_error'})`,
                      ko: `관리자 안내: updates.json 로드 실패 (${error || 'network_error'})`,
                      zh: `管理员提示：updates.json 加载失败 (${error || 'network_error'})`,
                    })}
                  </span>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => void refresh(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t({ th: 'ลองใหม่', en: 'Retry', ja: '再試行', ko: '다시 시도', zh: '重试' })}</span>
          </button>
        </div>
      )}

      {/* Main Content */}
      {isLoading && items.length === 0 ? (
        <UpdatesSkeleton />
      ) : status === 'error' && items.length === 0 ? (
        <section className="rounded-3xl border border-rose-500/35 bg-white/80 dark:bg-[#111A2E]/80 backdrop-blur-md p-8 sm:p-12 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center">
            <AlertTriangle className="w-7 h-7 text-rose-500 dark:text-rose-400" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              {t({
                th: 'ไม่สามารถโหลดข้อมูลข่าวสารได้ในขณะนี้',
                en: 'Unable to Load Updates Right Now',
                ja: '現在、更新情報を読み込めません',
                ko: '현재 소식을 불러올 수 없습니다',
                zh: '暂时无法加载更新动态',
              })}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t({
                th: 'โปรดตรวจสอบการเชื่อมต่ออินเทอร์เน็ตแล้วลองใหม่อีกครั้งภายหลัง',
                en: 'Please check your internet connection and try again shortly.',
                ja: 'インターネット接続をご確認のうえ、しばらくしてから再度お試しください。',
                ko: '인터넷 연결을 확인한 뒤 잠시 후 다시 시도해 주세요.',
                zh: '请检查网络连接，稍后再试。',
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refresh(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t({ th: 'ลองโหลดใหม่', en: 'Retry', ja: '再試行', ko: '다시 시도', zh: '重试' })}</span>
          </button>
          {isAdmin && (
            <div className="max-w-xl mx-auto mt-2 rounded-xl border border-amber-400/45 bg-amber-500/10 px-3.5 py-2.5 text-[11px] sm:text-xs text-amber-800 dark:text-amber-200 flex items-start justify-center gap-2 text-left">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                {t({
                  th: `สำหรับแอดมิน: โหลดไฟล์ updates.json ไม่สำเร็จ (${error || 'network_error'}) — กรุณาตรวจสอบไฟล์ที่ root ของรีโปหรือรัน GitHub Actions`,
                  en: `Admin notice: failed to load updates.json (${error || 'network_error'}). Please check the repository root or run GitHub Actions.`,
                  ja: `管理者向け: updates.json の読み込みに失敗しました (${error || 'network_error'})。リポジトリルートを確認するか GitHub Actions を実行してください。`,
                  ko: `관리자 안내: updates.json을 불러오지 못했습니다 (${error || 'network_error'}). 저장소 루트를 확인하거나 GitHub Actions를 실행해 주세요.`,
                  zh: `管理员提示：updates.json 加载失败 (${error || 'network_error'})，请检查仓库根目录或运行 GitHub Actions。`,
                })}
              </span>
            </div>
          )}
        </section>
      ) : (status === 'empty' || status === 'missing' || visibleItems.length === 0) ? (
        <section className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-700 bg-white/75 dark:bg-[#111A2E]/75 backdrop-blur-md p-8 sm:p-12 text-center space-y-4">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-sky-500/12 border border-sky-500/30 flex items-center justify-center">
            <Newspaper className="w-7 h-7 text-sky-500 dark:text-sky-400" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              {t({
                th: 'ยังไม่มีข่าวสารอัปเดตในขณะนี้',
                en: 'No Updates Available Right Now',
                ja: '現在、更新情報はありません',
                ko: '현재 새로운 소식이 없습니다',
                zh: '暂无更新动态',
              })}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {t({
                th: 'ระบบกำลังรอข้อมูลอัปเดตใหม่จากผู้พัฒนาเกม โปรดกลับมาตรวจสอบใหม่อีกครั้งภายหลัง',
                en: 'We are waiting for new updates from game developers. Please check back again later.',
                ja: 'ゲーム開発者からの新しい更新を待機しています。しばらくしてからもう一度ご確認ください。',
                ko: '게임 개발자의 새로운 업데이트 정보를 기다리고 있습니다. 나중에 다시 확인해 주세요.',
                zh: '正在等待游戏开发者发布新的更新，请稍后再回来查看。',
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void refresh(true)}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 font-bold text-xs transition-colors cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t({ th: 'ตรวจสอบอีกครั้ง', en: 'Check Again', ja: '再確認', ko: '다시 확인', zh: '重新检查' })}</span>
          </button>
          {isAdmin && status === 'missing' && (
            <div className="max-w-xl mx-auto mt-2 rounded-xl border border-amber-400/45 bg-amber-500/10 px-3.5 py-2.5 text-[11px] sm:text-xs text-amber-800 dark:text-amber-200 flex items-start justify-center gap-2 text-left">
              <ShieldAlert className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <span>
                {t({
                  th: 'สำหรับแอดมิน: ไม่พบไฟล์ updates.json ในระบบ (กรุณาตรวจสอบที่ root ของรีโปหรือรัน GitHub Actions)',
                  en: 'Admin notice: updates.json was not found (please check the repository root or run GitHub Actions).',
                  ja: '管理者向け: updates.json が見つかりません（リポジトリルートを確認するか GitHub Actions を実行してください）。',
                  ko: '관리자 안내: updates.json 파일을 찾을 수 없습니다 (저장소 루트를 확인하거나 GitHub Actions를 실행해 주세요).',
                  zh: '管理员提示：未找到 updates.json 文件（请检查仓库根目录或运行 GitHub Actions）。',
                })}
              </span>
            </div>
          )}
        </section>
      ) : (
        <div className="space-y-5 sm:space-y-6">
          {visibleItems.map((record) => (
            <GameUpdateCard
              key={record.slug}
              record={record}
              onAnnounceDiscord={
                isAdmin
                  ? (rec, entry) => setAnnounceCandidate(buildDevlogAnnounceCandidate(rec, entry))
                  : undefined
              }
            />
          ))}
        </div>
      )}
      {isAdmin && (
        <DiscordAnnounceModal
          candidate={announceCandidate}
          onClose={() => setAnnounceCandidate(null)}
          onSuccess={(msg) => showToast(`✅ ${msg}`)}
        />
      )}
    </div>
  );
}
