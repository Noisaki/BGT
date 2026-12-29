import { useEffect } from 'react';
import {
  Archive,
  Calendar,
  ExternalLink,
  FileCode2,
  Gamepad2,
  Newspaper,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { pickLang } from '../lib/i18n';
import {
  formatDevlogDate,
  markGameUpdatesSeen,
  setPendingUpdatesSlug,
  type GameUpdateRecord,
} from '../lib/updates';

interface GameDevlogsSectionProps {
  record: GameUpdateRecord;
  maxItems?: number;
  onNavigateAll?: () => void;
}

export function GameDevlogsSection({
  record,
  maxItems = 3,
  onNavigateAll,
}: GameDevlogsSectionProps) {
  const { siteLang, setPage } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);

  const logs = record.devlogs.slice(0, maxItems);

  const handleOpenUpdatesPage = () => {
    markGameUpdatesSeen(record.slug, record);
    setPendingUpdatesSlug(record.slug);
    onNavigateAll?.();
    setPage('updates');
  };

  return (
    <div className="rounded-2xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/10 via-slate-50 to-sky-950/10 dark:from-emerald-950/35 dark:via-slate-900/75 dark:to-sky-950/35 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5">
          <Newspaper className="w-4 h-4 shrink-0" />
          <span>
            {t({
              th: 'บันทึกการพัฒนาล่าสุด (itch.io)',
              en: 'Latest Devlogs (itch.io)',
              ja: '最新の開発ログ (itch.io)',
              ko: '최신 개발 로그 (itch.io)',
              zh: '最新开发日志 (itch.io)',
            })}
          </span>
          <span className="font-num text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-700 dark:text-emerald-200">
            {record.devlogs.length}
          </span>
        </div>

        <button
          type="button"
          onClick={handleOpenUpdatesPage}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-sky-400/40 bg-sky-500/15 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 text-[11px] font-semibold transition-colors cursor-pointer"
        >
          <span>
            {t({
              th: 'ดูทั้งหมดในหน้าข่าวสาร',
              en: 'View all in Updates',
              ja: '更新情報で全て見る',
              ko: '소식에서 전체 보기',
              zh: '在动态页查看全部',
            })}
          </span>
          <ExternalLink className="w-3 h-3 shrink-0" />
        </button>
      </div>

      {record.files.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {record.files.map((filename) => (
            <span
              key={filename}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-slate-950/60 text-[10px] font-num text-slate-700 dark:text-slate-200 break-all"
            >
              {/\.(zip|rar|7z)$/i.test(filename) ? (
                <Archive className="w-3 h-3 text-emerald-500 shrink-0" />
              ) : (
                <FileCode2 className="w-3 h-3 text-sky-500 shrink-0" />
              )}
              <span>{filename}</span>
            </span>
          ))}
        </div>
      )}

      {logs.length === 0 ? (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {t({
            th: 'ยังไม่มีโพสต์บันทึกการพัฒนาสำหรับเกมนี้',
            en: 'No devlog posts available for this game yet.',
            ja: 'このゲームの開発ログはまだありません。',
            ko: '이 게임의 개발 로그가 아직 없습니다.',
            zh: '该游戏暂无开发日志。',
          })}
        </p>
      ) : (
        <div className="space-y-2">
          {logs.map((entry) => {
            const dateStr = formatDevlogDate(entry.date, siteLang);
            return (
              <div
                key={entry.id}
                className="rounded-xl border border-slate-200/80 dark:border-slate-700/70 bg-white/80 dark:bg-slate-950/55 p-3 space-y-1.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 dark:text-white leading-snug break-words">
                      {entry.title}
                    </div>
                    {dateStr && (
                      <div className="inline-flex items-center gap-1 text-[10px] font-num text-slate-500 dark:text-slate-400 mt-0.5">
                        <Calendar className="w-3 h-3 text-sky-500 shrink-0" />
                        <span>{dateStr}</span>
                      </div>
                    )}
                  </div>
                  {entry.link && (
                    <a
                      href={entry.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/12 hover:bg-sky-500/22 border border-sky-400/35 text-sky-700 dark:text-sky-300 text-[10px] font-semibold transition-colors"
                    >
                      <span>{t({ th: 'ต้นฉบับ', en: 'Source', ja: '元記事', ko: '원문', zh: '原文' })}</span>
                      <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  )}
                </div>
                {entry.text && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line line-clamp-3 break-words">
                    {entry.text}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface ProjectDevlogModalProps {
  record: GameUpdateRecord | null;
  onClose: () => void;
}

export function ProjectDevlogModal({ record, onClose }: ProjectDevlogModalProps) {
  const { siteLang } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);

  useEffect(() => {
    if (!record) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [record, onClose]);

  if (!record) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl rounded-3xl border border-emerald-500/35 bg-white dark:bg-[#111A2E] overflow-hidden shadow-2xl my-8">
        <div className="p-5 sm:p-6 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-3 bg-gradient-to-r from-emerald-950/15 via-transparent to-sky-950/15 dark:from-emerald-950/45 dark:to-sky-950/45">
          <div className="min-w-0 space-y-1">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
              <Gamepad2 className="w-3.5 h-3.5" />
              <span>{t({ th: 'รายละเอียดอัปเดตเกม', en: 'Game Update Details', ja: 'ゲーム更新詳細', ko: '게임 업데이트 상세', zh: '游戏更新详情' })}</span>
            </div>
            <h3 className="font-display font-bold text-xl text-slate-900 dark:text-white break-words">
              {record.name}
            </h3>
            {record.dev && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t({ th: 'โดย', en: 'By', ja: '制作:', ko: '제작:', zh: '开发者：' })} {record.dev}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t({ th: 'ปิดหน้าต่าง', en: 'Close modal', ja: '閉じる', ko: '창 닫기', zh: '关闭窗口' })}
            className="p-2 rounded-full hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          <GameDevlogsSection record={record} maxItems={5} onNavigateAll={onClose} />

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            {record.url && (
              <a
                href={record.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs transition-colors"
              >
                <span>{t({ th: 'เปิดหน้าเกม itch.io', en: 'Open itch.io Page', ja: 'itch.io を開く', ko: 'itch.io 페이지 열기', zh: '打开 itch.io 页面' })}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
            >
              {t({ th: 'ปิด', en: 'Close', ja: '閉じる', ko: '닫기', zh: '关闭' })}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
