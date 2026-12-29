import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Clock,
  ExternalLink,
  Flame,
  Megaphone,
  Pencil,
  Pin,
  Plus,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { PROJECT_STATUS_META } from '../lib/constants';
import { formatCompactLang, getProjectStatusLabel, pickLang, type SiteLang } from '../lib/i18n';
import { findFallbackGameCover, isVerifiedVoteAdmin, sanitizeSafeHref } from '../lib/rules';
import type { ProjectStatus, TranslationProject } from '../lib/types';
import {
  DiscordAnnounceModal,
  type DiscordAnnounceCandidate,
} from './DiscordAnnounceModal';
import { ProgressCardExportModal } from './ProgressCardExportModal';
import { SmartImage } from './SmartImage';

export const STATUS_BAR_COLORS: Record<ProjectStatus, string> = {
  translating: 'bg-gradient-to-r from-sky-500 to-cyan-400',
  qc: 'bg-gradient-to-r from-indigo-500 to-violet-400',
  testing: 'bg-gradient-to-r from-amber-500 to-yellow-400',
  updating: 'bg-gradient-to-r from-purple-500 to-fuchsia-400',
  paused: 'bg-slate-400 dark:bg-slate-500',
  completed: 'bg-gradient-to-r from-emerald-500 to-teal-400',
  released: 'bg-gradient-to-r from-emerald-500 to-teal-400',
  updated: 'bg-gradient-to-r from-teal-500 to-emerald-400',
};

export const STATUS_DOT_COLORS: Record<ProjectStatus, string> = {
  translating: 'bg-sky-400',
  qc: 'bg-indigo-400',
  testing: 'bg-amber-400',
  updating: 'bg-purple-400',
  paused: 'bg-slate-400',
  completed: 'bg-emerald-400',
  released: 'bg-emerald-400',
  updated: 'bg-teal-400',
};

const ACTIVE_STATUS_PRIORITY: Record<ProjectStatus, number> = {
  translating: 0,
  testing: 1,
  qc: 2,
  updating: 3,
  paused: 4,
  updated: 5,
  completed: 6,
  released: 7,
};

export function isActiveWipStatus(status: ProjectStatus): boolean {
  return status !== 'released' && status !== 'updated' && status !== 'completed';
}

export function isActivelyWorkingStatus(status: ProjectStatus): boolean {
  return status === 'translating' || status === 'qc' || status === 'testing' || status === 'updating';
}

export function formatRelativeUpdate(updatedAt: number | undefined, lang: SiteLang): string {
  if (!updatedAt || !Number.isFinite(updatedAt)) return '';
  const diffMs = Math.max(0, Date.now() - updatedAt);
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return pickLang(lang, { th: 'เมื่อสักครู่', en: 'Just now', ja: 'たった今', ko: '방금 전', zh: '刚刚' });
  if (mins < 60) {
    return pickLang(lang, {
      th: `${mins} นาทีที่แล้ว`,
      en: `${mins}m ago`,
      ja: `${mins}分前`,
      ko: `${mins}분 전`,
      zh: `${mins} 分钟前`,
    });
  }
  const hours = Math.floor(mins / 60);
  if (hours < 24) {
    return pickLang(lang, {
      th: `${hours} ชม. ที่แล้ว`,
      en: `${hours}h ago`,
      ja: `${hours}時間前`,
      ko: `${hours}시간 전`,
      zh: `${hours} 小时前`,
    });
  }
  const days = Math.floor(hours / 24);
  if (days < 30) {
    return pickLang(lang, {
      th: `${days} วันที่แล้ว`,
      en: `${days}d ago`,
      ja: `${days}日前`,
      ko: `${days}일 전`,
      zh: `${days} 天前`,
    });
  }
  const months = Math.floor(days / 30);
  return pickLang(lang, {
    th: `${months} เดือนที่แล้ว`,
    en: `${months}mo ago`,
    ja: `${months}か月前`,
    ko: `${months}개월 전`,
    zh: `${months} 个月前`,
  });
}

export function normalizeProjectMatchTitle(title: string): string {
  return String(title || '')
    .toLowerCase()
    .replace(/\([^)]*(?:thai|แปลไทย)[^)]*\)/gi, '')
    .replace(/\[[^\]]*(?:thai|แปลไทย)[^\]]*\]/gi, '')
    .replace(/[^a-z0-9ก-๙]+/gi, '')
    .trim();
}

export function findMatchingProject(
  wishTitle: string,
  projects: readonly TranslationProject[]
): TranslationProject | null {
  const normWish = normalizeProjectMatchTitle(wishTitle);
  if (!normWish || normWish.length < 3) return null;
  // Match ONLY visible projects with an exact normalized title
  return (
    projects.find((p) => !p.hidden && normalizeProjectMatchTitle(p.title) === normWish) || null
  );
}

export function ActiveTranslationSpotlight() {
  const {
    siteLang,
    projects,
    currentUser,
    hypeProject,
    openAdminEditor,
    setPage,
    showToast,
  } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);
  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const [exportProject, setExportProject] = useState<TranslationProject | null>(null);
  const [announceCandidate, setAnnounceCandidate] = useState<DiscordAnnounceCandidate | null>(null);

  const sortedWip = useMemo(() => {
    return projects
      .filter((p) => !p.hidden && isActiveWipStatus(p.status))
      .sort((a, b) => {
        if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
        const pa = ACTIVE_STATUS_PRIORITY[a.status] ?? 9;
        const pb = ACTIVE_STATUS_PRIORITY[b.status] ?? 9;
        if (pa !== pb) return pa - pb;
        return (b.progress || 0) - (a.progress || 0);
      });
  }, [projects]);

  const counts = useMemo(() => {
    return sortedWip.reduce(
      (acc, p) => {
        if (p.status === 'translating') acc.translating += 1;
        else if (p.status === 'updating') acc.updating += 1;
        else if (p.status === 'qc' || p.status === 'testing') acc.review += 1;
        else if (p.status === 'paused') acc.paused += 1;
        return acc;
      },
      { translating: 0, updating: 0, review: 0, paused: 0 }
    );
  }, [sortedWip]);

  const activeCount = counts.translating + counts.updating + counts.review;
  const visible = sortedWip.slice(0, 4);

  if (sortedWip.length === 0 && !isAdmin) {
    return null;
  }

  return (
    <section
      aria-label={t({
        th: 'โปรเจกต์ที่กำลังแปลตอนนี้',
        en: 'Currently Translating Projects',
        ja: '現在翻訳中のプロジェクト',
        ko: '현재 번역 중인 프로젝트',
        zh: '正在翻译中的项目',
      })}
      className="rounded-3xl border border-sky-500/25 dark:border-sky-400/20 bg-white dark:bg-[#111A2E] overflow-hidden shadow-sm"
    >
      {/* Top Accent Strip */}
      <div
        aria-hidden="true"
        className="h-1 w-full bg-gradient-to-r from-sky-500 via-emerald-400 to-purple-500 opacity-85"
      />

      <div className="p-4 sm:p-6 space-y-4">
        {/* Header Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-sky-600 dark:text-sky-400 uppercase">
                <span className="relative flex h-2 w-2 shrink-0">
                  {activeCount > 0 && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  )}
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                      activeCount > 0 ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                </span>
                <span>
                  {t({
                    th: 'LIVE TRANSLATION TRACKER',
                    en: 'LIVE TRANSLATION TRACKER',
                    ja: 'LIVE TRANSLATION TRACKER',
                    ko: 'LIVE TRANSLATION TRACKER',
                    zh: 'LIVE TRANSLATION TRACKER',
                  })}
                </span>
              </span>
              {sortedWip.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                  {counts.translating > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25">
                      <span>✍️</span>
                      <span className="font-num font-bold">{counts.translating}</span>
                    </span>
                  )}
                  {counts.updating > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/12 text-purple-700 dark:text-purple-300 border border-purple-500/25">
                      <span>🔄</span>
                      <span className="font-num font-bold">{counts.updating}</span>
                    </span>
                  )}
                  {counts.review > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-500/25">
                      <span>🔍</span>
                      <span className="font-num font-bold">{counts.review}</span>
                    </span>
                  )}
                  {counts.paused > 0 && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-500/12 text-slate-600 dark:text-slate-300 border border-slate-500/25">
                      <span>⏸️</span>
                      <span className="font-num font-bold">{counts.paused}</span>
                    </span>
                  )}
                </div>
              )}
            </div>
            <h2 className="font-display font-bold text-lg sm:text-2xl text-slate-900 dark:text-white leading-snug">
              {t({
                th: `กำลังแปล & อัปเดตตอนนี้ (${sortedWip.length})`,
                en: `Translating & Updating Now (${sortedWip.length})`,
                ja: `現在翻訳・更新中の作品 (${sortedWip.length})`,
                ko: `현재 번역 및 업데이트 중 (${sortedWip.length})`,
                zh: `当前翻译与更新中 (${sortedWip.length})`,
              })}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isAdmin && (
              <button
                type="button"
                onClick={() => openAdminEditor('projects')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 hover:bg-amber-500/25 text-xs font-bold cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t({ th: 'จัดการ', en: 'Manage', ja: '管理', ko: '관리', zh: '管理' })}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setPage('projects')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-colors"
            >
              <span>
                {sortedWip.length > visible.length
                  ? t({
                      th: `ดูทั้งหมด (${sortedWip.length})`,
                      en: `View All (${sortedWip.length})`,
                      ja: `すべて見る (${sortedWip.length})`,
                      ko: `전체 보기 (${sortedWip.length})`,
                      zh: `查看全部 (${sortedWip.length})`,
                    })
                  : t({
                      th: 'หน้าโปรเจกต์',
                      en: 'Projects Page',
                      ja: 'プロジェクトへ',
                      ko: '프로젝트 페이지',
                      zh: '项目页面',
                    })}
              </span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Cards Grid */}
        {sortedWip.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            {t({
              th: 'ยังไม่มีโปรเจกต์ที่กำลังแปล — กด "จัดการ" เพื่อเพิ่มเกมที่กำลังทำอยู่ให้คนหน้าเว็บเห็นครับ',
              en: 'No active projects yet — click "Manage" to showcase what you are translating.',
              ja: '現在翻訳中のプロジェクトはありません。「管理」から追加できます。',
              ko: '현재 번역 중인 프로젝트가 없습니다. "관리"를 눌러 진행 중인 게임을 추가하세요.',
              zh: '暂无进行中的翻译项目——点击“管理”添加正在汉化的游戏。',
            })}
          </div>
        ) : (
          <div
            className={`grid grid-cols-1 gap-3 ${
              visible.length === 1
                ? 'md:grid-cols-1'
                : 'md:grid-cols-2'
            }`}
          >
            {visible.map((p) => {
              const meta = PROJECT_STATUS_META[p.status] || PROJECT_STATUS_META.translating;
              const isWorking = isActivelyWorkingStatus(p.status);
              const clampedProgress = Math.max(0, Math.min(100, Math.round(Number(p.progress) || 0)));
              const relTime = formatRelativeUpdate(p.updatedAt, siteLang);
              const safeUrl = sanitizeSafeHref(p.url);

              return (
                <article
                  key={p.id}
                  className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-900/60 hover:border-sky-500/45 dark:hover:border-sky-400/40 transition-colors p-3 sm:p-3.5 flex flex-col sm:flex-row gap-3 min-w-0"
                >
                  {/* Thumbnail: compact on mobile, clean 16:9 block on desktop */}
                  <div className="relative rounded-xl overflow-hidden shrink-0 w-full sm:w-40 md:w-36 lg:w-44 aspect-[16/9] bg-slate-200 dark:bg-slate-800">
                    <SmartImage
                      src={p.cover}
                      fallbackSrc={findFallbackGameCover(p.title)}
                      alt={p.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    {p.pinned && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[10px] font-bold shadow-sm">
                        <Pin className="w-2.5 h-2.5" />
                        <span>{t({ th: 'ปักหมุด', en: 'Pinned', ja: '固定', ko: '고정됨', zh: '已置顶' })}</span>
                      </span>
                    )}
                    <span
                      className={`sm:hidden absolute top-2 right-2 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold backdrop-blur-sm bg-white/90 dark:bg-slate-950/85 ${meta.badgeCls}`}
                    >
                      {isWorking && (
                        <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${STATUS_DOT_COLORS[p.status]}`} />
                      )}
                      <span>{getProjectStatusLabel(p.status, meta.label, siteLang)}</span>
                    </span>
                  </div>

                  {/* Body */}
                  <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 min-w-0">
                        <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white leading-snug truncate">
                          {p.title}
                        </h3>
                        <span
                          className={`hidden sm:inline-flex shrink-0 items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold whitespace-nowrap ${meta.badgeCls}`}
                        >
                          {isWorking && (
                            <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${STATUS_DOT_COLORS[p.status]}`} />
                          )}
                          <span>{getProjectStatusLabel(p.status, meta.label, siteLang)}</span>
                        </span>
                      </div>

                      {p.note ? (
                        <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-1">
                          {p.note}
                        </p>
                      ) : p.devName ? (
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {t({ th: 'โดย', en: 'By', ja: '制作:', ko: '제작:', zh: '作者：' })} {p.devName}
                        </p>
                      ) : null}

                      {relTime && (
                        <div className="inline-flex items-center gap-1 text-[10.5px] text-slate-400 dark:text-slate-500">
                          <Clock className="w-3 h-3" />
                          <span>
                            {t({ th: 'อัปเดต', en: 'Updated', ja: '更新', ko: '업데이트', zh: '更新于' })} {relTime}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Progress Bar */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400">
                          {clampedProgress === 100 && isActiveWipStatus(p.status)
                            ? t({ th: 'แปลครบแล้ว รอปล่อย!', en: 'Ready to release!', ja: '公開準備中!', ko: '공개 준비 중!', zh: '即将发布！' })
                            : t({ th: 'ความคืบหน้า', en: 'Progress', ja: '進捗', ko: '진행률', zh: '进度' })}
                        </span>
                        <span className="font-num font-bold text-slate-800 dark:text-slate-100">
                          {clampedProgress}%
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${STATUS_BAR_COLORS[p.status] || STATUS_BAR_COLORS.translating}`}
                          style={{ width: `${Math.max(clampedProgress > 0 ? 3 : 0, clampedProgress)}%` }}
                        />
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center justify-between gap-2 pt-0.5 flex-wrap">
                      <button
                        type="button"
                        onClick={() => hypeProject(p.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-[11px] font-semibold cursor-pointer transition-colors"
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>
                          {t({ th: 'รอเล่น!', en: 'Hype!', ja: '楽しみ!', ko: '기대돼요!', zh: '期待！' })} ({formatCompactLang(p.hypeCount || 0, siteLang)})
                        </span>
                      </button>
                      <div className="flex items-center gap-1">
                        {safeUrl && (
                          <a
                            href={safeUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={t({ th: 'เปิดลิงก์ต้นฉบับ', en: 'Open source link', ja: 'リンクを開く', ko: '원본 링크 열기', zh: '打开原链接' })}
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setAnnounceCandidate({
                                  title: p.title,
                                  status: p.status,
                                  progress: clampedProgress,
                                  note: p.note || '',
                                  coverUrl: p.cover || '',
                                  linkUrl: safeUrl,
                                  genre: p.genre,
                                })
                              }
                              title={t({
                                th: 'โพสต์ลง Discord',
                                en: 'Post to Discord',
                                ja: 'Discordに投稿',
                                ko: 'Discord에 게시',
                                zh: '发布到 Discord',
                              })}
                              aria-label={t({
                                th: 'โพสต์ลง Discord',
                                en: 'Post to Discord',
                                ja: 'Discordに投稿',
                                ko: 'Discord에 게시',
                                zh: '发布到 Discord',
                              })}
                              className="p-1.5 rounded-lg text-indigo-600 dark:text-indigo-400 hover:bg-indigo-500/10 cursor-pointer transition-colors"
                            >
                              <Megaphone className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setExportProject(p)}
                              title={t({
                                th: 'ส่งออกรูปการ์ดความคืบหน้า (PNG)',
                                en: 'Export progress card (PNG)',
                                ja: '進捗カードをPNG出力',
                                ko: '진행률 카드 PNG 내보내기',
                                zh: '导出进度卡片 (PNG)',
                              })}
                              aria-label={t({
                                th: 'ส่งออกรูปการ์ดความคืบหน้า',
                                en: 'Export progress card',
                                ja: '進捗カードを出力',
                                ko: '진행률 카드 내보내기',
                                zh: '导出进度卡片',
                              })}
                              className="p-1.5 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-500/10 cursor-pointer transition-colors"
                            >
                              <Camera className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openAdminEditor('projects', p.id)}
                              aria-label={t({ th: 'แก้ไขโปรเจกต์', en: 'Edit project', ja: '編集', ko: '편집', zh: '编辑' })}
                              className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-500/10 cursor-pointer transition-colors"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {isAdmin && (
        <>
          <ProgressCardExportModal
            project={exportProject}
            siteLang={siteLang}
            onClose={() => setExportProject(null)}
            showToast={showToast}
            onPostToDiscord={(pngDataUrl) => {
              if (!exportProject) return;
              const current = exportProject;
              setExportProject(null);
              setAnnounceCandidate({
                title: current.title,
                status: current.status,
                progress: Math.max(0, Math.min(100, Math.round(Number(current.progress) || 0))),
                note: current.note || '',
                coverUrl: current.cover || '',
                linkUrl: sanitizeSafeHref(current.url),
                genre: current.genre,
                exportedPngDataUrl: pngDataUrl,
              });
            }}
          />
          <DiscordAnnounceModal
            candidate={announceCandidate}
            onClose={() => setAnnounceCandidate(null)}
            onSuccess={(msg) => showToast(`✅ ${msg}`)}
          />
        </>
      )}
    </section>
  );
}
