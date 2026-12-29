import { useEffect, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  Flame,
  Megaphone,
  PartyPopper,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import { PROJECT_STATUS_META } from '../lib/constants';
import { formatCompactLang, getProjectStatusLabel, pickLang, type SiteLang } from '../lib/i18n';
import { findFallbackGameCover, sanitizeSafeHref, sanitizeSafeImageSrc } from '../lib/rules';
import type { TranslationProject } from '../lib/types';
import { QuizConfettiCanvas } from './QuizConfettiCanvas';
import { SmartImage } from './SmartImage';

export function isProjectCompleteOrReleased(
  project: Pick<TranslationProject, 'status' | 'progress'> | null | undefined
): boolean {
  if (!project) return false;
  const clamped = Math.max(0, Math.min(100, Math.round(Number(project.progress) || 0)));
  return (
    clamped >= 100 ||
    project.status === 'completed' ||
    project.status === 'released' ||
    project.status === 'updated'
  );
}

interface ProjectCompleteModalProps {
  project: TranslationProject | null;
  siteLang: SiteLang;
  onClose: () => void;
  onExportCard: (project: TranslationProject) => void;
  onAnnounceDiscord: (project: TranslationProject) => void;
}

export function ProjectCompleteModal({
  project,
  siteLang,
  onClose,
  onExportCard,
  onAnnounceDiscord,
}: ProjectCompleteModalProps) {
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);
  const [burstKey, setBurstKey] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  useEffect(() => {
    if (!project) {
      setBurstKey(0);
      return;
    }
    setBurstKey((prev) => prev + 1);
  }, [project]);

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [project, onClose]);

  if (!project) return null;

  const clampedProgress = Math.max(0, Math.min(100, Math.round(Number(project.progress) || 0)));
  const meta = PROJECT_STATUS_META[project.status] || PROJECT_STATUS_META.released;
  const statusLabel = getProjectStatusLabel(project.status, meta.label, siteLang);
  const safeCover = sanitizeSafeImageSrc(project.cover);
  const fallbackCover = findFallbackGameCover(project.title);
  const hasCover = Boolean(safeCover || fallbackCover);
  const safeUrl = sanitizeSafeHref(project.url);

  const isReleased = project.status === 'released';
  const isUpdated = project.status === 'updated';
  const isCompletedStatus = project.status === 'completed';

  const headline = isReleased
    ? t({
        th: 'ปล่อยดาวน์โหลดแล้ว 100%!',
        en: 'Released & Playable 100%!',
        ja: '公開完了 100%！',
        ko: '배포 완료 100%!',
        zh: '已正式发布 100%！',
      })
    : isUpdated
      ? t({
          th: 'อัปเดตเวอร์ชันเสร็จสมบูรณ์!',
          en: 'Version Update Complete!',
          ja: 'アップデート完了！',
          ko: '업데이트 완료!',
          zh: '版本更新完成！',
        })
      : isCompletedStatus
        ? t({
            th: 'แปลเสร็จสมบูรณ์ 100%!',
            en: 'Translation Complete 100%!',
            ja: '翻訳完了 100%！',
            ko: '번역 완료 100%!',
            zh: '翻译圆满完成 100%！',
          })
        : t({
            th: 'ความคืบหน้าครบ 100% แล้ว!',
            en: 'Reached 100% Progress!',
            ja: '進捗 100% 到達！',
            ko: '진행률 100% 달성!',
            zh: '进度已达 100%！',
          });

  const subtext = isReleased
    ? t({
        th: 'ยินดีด้วย! โปรเจกต์นี้พร้อมให้ผู้เล่นทุกคนโหลดและสนุกได้เลย พร้อมส่งการ์ดฉลองและประกาศลง Discord ทันที',
        en: 'Congratulations! Ready for everyone to download. Export a celebration card or announce to Discord.',
        ja: 'おめでとうございます！お祝いカードの作成やDiscordへの告知がすぐに行えます。',
        ko: '축하합니다! 기념 카드를 내보내거나 Discord에 바로 공지할 수 있습니다.',
        zh: '恭喜完成！可以立即导出庆祝卡片 PNG 或发送庆祝公告至 Discord。',
      })
    : isUpdated
      ? t({
          th: 'อัปเดตแพตช์ล่าสุดเรียบร้อยแล้ว! เลือกสร้างการ์ดสรุป PNG หรือประกาศข่าวดีให้สมาชิกใน Discord ทราบได้ทันที',
          en: 'Latest patch update is complete. Export a PNG card or notify the Discord community.',
          ja: '最新パッチの更新が完了しました。カードPNGの作成やDiscord告知が可能です。',
          ko: '최신 패치 업데이트가 완료되었습니다. 카드 PNG를 내보내거나 Discord에 공지하세요.',
          zh: '最新版本更新已完成，可导出 PNG 卡片或通知 Discord 社区。',
        })
      : t({
          th: 'แปลครบ 100% แล้ว! แนะนำให้ตรวจทาน/เปลี่ยนสถานะเป็น "ปล่อยดาวน์โหลดแล้ว" เมื่ออัปโหลดแพตช์เสร็จ และประกาศฉลองให้ทุกคนทราบ',
          en: 'All text is at 100%! Switch status to Released once uploaded, then share the celebration card and announcement.',
          ja: '翻訳が100%に到達しました！アップロード完了後に公開ステータスへ切り替え、告知しましょう。',
          ko: '번역이 100%에 도달했습니다! 업로드 후 배포됨으로 변경하고 공지를 공유해 보세요.',
          zh: '翻译已达 100%！上传完成后可切换为“已发布”，并分享庆祝卡片与公告。',
        });

  return (
    <div
      className="fixed inset-0 z-[92] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="project-complete-title"
      onClick={onClose}
    >
      <div
        className="bgt-celebrate-enter relative w-full max-w-lg rounded-3xl border border-amber-400/50 bg-[#0B1120] text-white shadow-[0_24px_80px_rgba(212,175,55,0.22)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Confetti overlay (disabled under prefers-reduced-motion) */}
        {!reducedMotion && (
          <QuizConfettiCanvas burstKey={burstKey} particleCount={68} durationMs={2600} />
        )}

        {/* Gold to emerald top celebratory bar */}
        <div
          className="relative h-1.5 w-full overflow-hidden bgt-gold-sheen"
          style={{
            background: 'linear-gradient(90deg, #D4AF37 0%, #FDE047 45%, #10B981 100%)',
          }}
        />

        {/* Cover Backdrop Hero */}
        <div className="relative h-48 sm:h-52 overflow-hidden bg-slate-900">
          {hasCover ? (
            <SmartImage
              src={project.cover}
              fallbackSrc={fallbackCover}
              alt={project.title}
              variant="banner"
              className="w-full h-full object-cover scale-[1.03]"
            />
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(circle_at_25%_20%,rgba(212,175,55,0.38),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(16,185,129,0.34),transparent_55%)]"
            />
          )}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#0B1120] via-[#0B1120]/65 to-[#0B1120]/25"
          />

          {/* Top controls */}
          <div className="absolute top-3 left-3 right-3 z-20 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 text-[11px] font-bold backdrop-blur-md">
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span>BGT • {t({ th: 'ฉลองความสำเร็จ', en: 'Milestone', ja: '達成記念' })}</span>
            </span>
            <div className="flex items-center gap-1.5">
              {!reducedMotion && (
                <button
                  type="button"
                  onClick={() => setBurstKey((prev) => prev + 1)}
                  title={t({ th: 'โปรยคอนเฟตติอีกครั้ง', en: 'Replay confetti', ja: '紙吹雪を再生' })}
                  aria-label={t({ th: 'โปรยคอนเฟตติอีกครั้ง', en: 'Replay confetti', ja: '紙吹雪を再生' })}
                  className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-slate-950/60 hover:bg-slate-900/90 border border-white/15 text-amber-300 cursor-pointer backdrop-blur-md transition-colors"
                >
                  <PartyPopper className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={t({ th: 'ปิดหน้าต่างฉลอง', en: 'Close celebration modal', ja: '閉じる' })}
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-xl bg-slate-950/60 hover:bg-slate-900/90 border border-white/15 text-slate-200 hover:text-white cursor-pointer backdrop-blur-md transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Centered Trophy & 100% Metric */}
          <div className="absolute inset-x-0 bottom-3 z-10 px-5 flex items-end justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="bgt-trophy-float w-12 h-12 rounded-2xl border border-amber-300/60 bg-gradient-to-br from-amber-400/30 to-emerald-500/25 backdrop-blur-md flex items-center justify-center shadow-lg shadow-amber-500/20 shrink-0">
                <Trophy className="w-6 h-6 text-amber-300" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold tracking-wide text-amber-300 uppercase">
                  {statusLabel}
                </div>
                <h2
                  id="project-complete-title"
                  className="font-display font-bold text-xl sm:text-2xl text-white leading-tight drop-shadow"
                >
                  {headline}
                </h2>
              </div>
            </div>
            <div className="text-right shrink-0">
              <div className="font-num font-extrabold text-3xl sm:text-4xl leading-none bg-gradient-to-br from-amber-200 via-yellow-300 to-emerald-300 bg-clip-text text-transparent drop-shadow">
                {clampedProgress}%
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="relative z-10 px-5 sm:px-6 pt-4 pb-5 space-y-4">
          {/* Project title card */}
          <div className="rounded-2xl border border-amber-400/25 bg-slate-900/80 p-3.5 space-y-2">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="font-display font-bold text-base sm:text-lg text-white leading-snug">
                  {project.title}
                </div>
                {project.devName && (
                  <div className="text-xs text-slate-400 mt-0.5 truncate">
                    {t({ th: 'โดย', en: 'By', ja: '制作:' })} {project.devName}
                  </div>
                )}
              </div>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-[11px] font-bold shrink-0">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t({ th: 'สมบูรณ์', en: 'Done', ja: '完了' })}</span>
              </span>
            </div>

            {project.note && (
              <p className="text-xs text-slate-300 leading-relaxed line-clamp-2 border-t border-slate-800 pt-2">
                {project.note}
              </p>
            )}

            {/* Golden Emerald 100% Bar */}
            <div className="relative h-2.5 rounded-full bg-slate-800 overflow-hidden bgt-gold-sheen">
              <div
                className="h-full rounded-full"
                style={{
                  width: `${Math.max(4, clampedProgress)}%`,
                  background: 'linear-gradient(90deg, #D4AF37 0%, #FACC15 40%, #10B981 100%)',
                }}
              />
            </div>

            {/* Footer meta inside summary box */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1 text-rose-300">
                <Flame className="w-3.5 h-3.5 fill-rose-400 text-rose-400" />
                <span>{t({ th: 'คนรอเล่น', en: 'Hype', ja: '待機' })}</span>
                <span className="font-num font-bold text-white">
                  {formatCompactLang(project.hypeCount || 0, siteLang)}
                </span>
              </span>
              {safeUrl && (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-sky-300 hover:text-sky-200 hover:underline"
                >
                  <span>{t({ th: 'เปิดลิงก์หน้าเกม', en: 'Open game page', ja: 'リンクを開く' })}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            {subtext}
          </p>

          {/* Actions */}
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onExportCard(project)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-slate-950 text-xs sm:text-sm font-bold shadow-lg shadow-amber-500/20 cursor-pointer transition-all whitespace-nowrap"
              >
                <Camera className="w-4 h-4 shrink-0" />
                <span>{t({ th: 'สร้างการ์ดฉลอง PNG', en: 'Celebration Card PNG', ja: 'お祝いカードPNG' })}</span>
              </button>
              <button
                type="button"
                onClick={() => onAnnounceDiscord(project)}
                className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs sm:text-sm font-bold shadow-lg shadow-indigo-500/25 cursor-pointer transition-colors whitespace-nowrap"
              >
                <Megaphone className="w-4 h-4 shrink-0" />
                <span>{t({ th: 'ประกาศฉลองลง Discord', en: 'Announce to Discord', ja: 'Discordで祝う' })}</span>
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-full min-h-[40px] px-4 py-2 rounded-xl border border-slate-700 hover:bg-slate-800/80 text-xs font-semibold text-slate-300 cursor-pointer transition-colors"
            >
              {t({ th: 'กลับไปหน้าจัดการโปรเจกต์', en: 'Back to projects', ja: '戻る' })}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
