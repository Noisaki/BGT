import { useMemo, useState } from 'react';
import { ExternalLink, Flame, Plus, Search, Sparkles, Trophy } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { POINT_UNIT, PROJECT_STATUS_META } from '../lib/constants';
import { getProjectStatusLabel, getVoteTierLocalized, pickLang } from '../lib/i18n';
import { formatNum, getNextVoteCost, sanitizeSafeHref } from '../lib/rules';
import {
  STATUS_DOT_COLORS,
  findMatchingProject,
  isActivelyWorkingStatus,
} from '../components/ActiveTranslationSpotlight';
import { SmartImage } from '../components/SmartImage';

export function VoteWishPage() {
  const { siteLang, currentUser, wishes, projects, myEco, voteWish, setWishModalOpen, openLoginInfo, setPage } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T }) => pickLang(siteLang, values);
  const [search, setSearch] = useState('');
  const [pageIdx, setPageIdx] = useState(0);

  const handleOpenWishModal = () => {
    if (!currentUser) {
      openLoginInfo(
        t({
          th: '🔐 กรุณาเข้าสู่ระบบก่อนเสนอชื่อเกมขึ้น Wish Board ครับ',
          en: '🔐 Please sign in before submitting a game request to the Wish Board.',
          ja: '🔐 リクエストを投稿するには先にログインしてください。',
        })
      );
      return;
    }
    setWishModalOpen(true);
  };

  const nextVote = getNextVoteCost(myEco.votesToday);
  const tierLabel = getVoteTierLocalized(myEco.votesToday, nextVote.tierLabel, siteLang);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? wishes.filter((w) => w.title.toLowerCase().includes(q) || (w.note || '').toLowerCase().includes(q)) : wishes;
  }, [search, wishes]);

  const top3 = filtered.slice(0, 3);
  const rest = filtered.slice(3);
  const PER_PAGE = 9;
  const totalPages = Math.max(1, Math.ceil(rest.length / PER_PAGE));
  const pagedRest = rest.slice(pageIdx * PER_PAGE, pageIdx * PER_PAGE + PER_PAGE);

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>COMMUNITY WISH BOARD</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            {t({ th: 'กระดานขอเกม & โหวตเกมอยากเล่น', en: 'Game Request & Vote Board', ja: 'ゲームリクエスト・投票ボード' })}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t({ th: 'ใช้ผลึก BGT โหวตดันเกมที่อยากให้แปลไทย! ค่าโหวตครั้งถัดไปวันนี้:', en: 'Spend BGT Crystals to boost games you want translated! Next vote cost:', ja: 'BGTクリスタルで翻訳してほしい作品を応援！次回の投票コスト:' })}{' '}
            <strong className="text-sky-600 dark:text-sky-400 font-num">
              {nextVote.cost} {POINT_UNIT} ({tierLabel})
            </strong>
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageIdx(0);
              }}
              placeholder={t({ th: 'ค้นหาชื่อเกม...', en: 'Search games...', ja: 'ゲームを検索...' })}
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs w-full sm:w-52 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
          <button
            type="button"
            onClick={handleOpenWishModal}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t({ th: 'ขอเกมใหม่', en: 'Request Game', ja: '新規リクエスト' })}</span>
          </button>
        </div>
      </section>

      {top3.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <span>{t({ th: 'Top 3 เกมคะแนนสูงสุด', en: 'Top 3 Most Requested', ja: 'Top 3 人気リクエスト' })}</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {top3.map((w, i) => {
              const matched = findMatchingProject(w.title, projects);
              const mMeta = matched ? PROJECT_STATUS_META[matched.status] || PROJECT_STATUS_META.translating : null;
              return (
              <div
                key={w.id}
                className="rounded-2xl border border-amber-500/35 bg-white dark:bg-[#111A2E] overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] relative overflow-hidden">
                  <SmartImage src={w.cover} alt={w.title} className="w-full h-full object-cover" />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-num font-bold text-xs">
                    #{i + 1}
                  </span>
                  {matched && mMeta && (
                    <button
                      type="button"
                      onClick={() => setPage('projects')}
                      className={`absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold backdrop-blur-sm bg-white/90 dark:bg-slate-950/85 cursor-pointer hover:opacity-90 ${mMeta.badgeCls}`}
                    >
                      {isActivelyWorkingStatus(matched.status) && (
                        <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${STATUS_DOT_COLORS[matched.status]}`} />
                      )}
                      <span>
                        {getProjectStatusLabel(matched.status, mMeta.label, siteLang)}
                        {matched.status !== 'released' && matched.status !== 'updated' ? ` ${matched.progress}%` : ''}
                      </span>
                    </button>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{w.title}</h3>
                  {w.note && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{w.note}</p>}
                  <div className="mt-auto pt-4 flex items-center justify-between gap-2">
                    <span className="font-num font-bold text-sm text-amber-600 dark:text-amber-400">
                      {formatNum(w.votes)} {t({ th: 'โหวต', en: 'votes', ja: '票' })}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {sanitizeSafeHref(w.url) && (
                        <a
                          href={sanitizeSafeHref(w.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title={w.hostLabel || t({ th: 'เปิดลิงก์', en: 'Open link', ja: 'リンクを開く' })}
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => voteWish(w.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>{t({ th: 'โหวต', en: 'Vote', ja: '投票' })} ({nextVote.cost} {POINT_UNIT})</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            {t({
              th: `รายชื่อเกมที่ขอทั้งหมด (${rest.length})`,
              en: `All Requested Games (${rest.length})`,
              ja: `その他のリクエスト一覧 (${rest.length})`,
            })}
          </h2>
          {totalPages > 1 && (
            <span className="font-num text-xs text-slate-500">
              {t({ th: 'หน้า', en: 'Page', ja: 'ページ' })} {pageIdx + 1} / {totalPages}
            </span>
          )}
        </div>

        {wishes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t({
                th: 'ยังไม่มีคำขอเกมในกระดาน กดปุ่มด้านล่างเพื่อเสนอเกมแรกเลย!',
                en: 'No game requests yet. Click below to suggest the first one!',
                ja: 'まだリクエストはありません。下のボタンから最初の作品を投稿しよう！',
              })}
            </p>
            <button
              type="button"
              onClick={handleOpenWishModal}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              {t({ th: '+ ขอเกมแรก', en: '+ Request First Game', ja: '+ 最初の作品を投稿' })}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {pagedRest.map((w, i) => {
              const matched = findMatchingProject(w.title, projects);
              const mMeta = matched ? PROJECT_STATUS_META[matched.status] || PROJECT_STATUS_META.translating : null;
              return (
                <div
                  key={w.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-3.5 flex gap-3 items-center min-w-0"
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0">
                    <SmartImage src={w.cover} alt={w.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[11px] font-num text-slate-400 shrink-0">#{pageIdx * PER_PAGE + i + 4}</span>
                      {matched && mMeta && (
                        <button
                          type="button"
                          onClick={() => setPage('projects')}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] font-bold truncate cursor-pointer ${mMeta.badgeCls}`}
                        >
                          {isActivelyWorkingStatus(matched.status) && (
                            <span className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${STATUS_DOT_COLORS[matched.status]}`} />
                          )}
                          <span className="truncate">
                            {getProjectStatusLabel(matched.status, mMeta.label, siteLang)}
                          </span>
                        </button>
                      )}
                    </div>
                    <div className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {w.title}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1.5">
                      <span className="font-num text-xs font-bold text-amber-600 dark:text-amber-400">
                        {formatNum(w.votes)} {t({ th: 'โหวต', en: 'votes', ja: '票' })}
                      </span>
                      <button
                        type="button"
                        onClick={() => voteWish(w.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 text-[11px] font-semibold cursor-pointer shrink-0"
                      >
                        {t({ th: 'โหวต', en: 'Vote', ja: '投票' })} ({nextVote.cost})
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              disabled={pageIdx === 0}
              onClick={() => setPageIdx((p) => p - 1)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              {t({ th: 'ก่อนหน้า', en: 'Previous', ja: '前へ' })}
            </button>
            <button
              type="button"
              disabled={pageIdx >= totalPages - 1}
              onClick={() => setPageIdx((p) => p + 1)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              {t({ th: 'ถัดไป', en: 'Next', ja: '次へ' })}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
