import { useMemo, useState } from 'react';
import { ExternalLink, Flame, Plus, Search, Sparkles, Trophy } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { POINT_UNIT } from '../lib/constants';
import { formatNum, getNextVoteCost, sanitizeSafeHref } from '../lib/rules';
import { SmartImage } from '../components/SmartImage';

export function VoteWishPage() {
  const { wishes, myEco, voteWish, setWishModalOpen } = useApp();
  const [search, setSearch] = useState('');
  const [pageIdx, setPageIdx] = useState(0);

  const nextVote = getNextVoteCost(myEco.votesToday);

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
      {/* Hero */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>COMMUNITY WISH BOARD</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            กระดานขอเกม & โหวตเกมอยากเล่น
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            ใช้ผลึก BGT โหวตดันเกมที่อยากให้แปลไทย! ค่าโหวตครั้งถัดไปวันนี้:{' '}
            <strong className="text-sky-600 dark:text-sky-400 font-num">
              {nextVote.cost} {POINT_UNIT} ({nextVote.tierLabel})
            </strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageIdx(0);
              }}
              placeholder="ค้นหาชื่อเกม..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs w-52 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
          <button
            type="button"
            onClick={() => setWishModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>ขอเกมใหม่</span>
          </button>
        </div>
      </section>

      {/* Top 3 Spotlight */}
      {top3.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <span>Top 3 เกมคะแนนสูงสุด</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {top3.map((w, i) => (
              <div
                key={w.id}
                className="rounded-2xl border border-amber-500/35 bg-white dark:bg-[#111A2E] overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] relative overflow-hidden">
                  <SmartImage src={w.cover} alt={w.title} className="w-full h-full object-cover" />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-num font-bold text-xs">
                    #{i + 1}
                  </span>
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{w.title}</h3>
                  {w.note && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{w.note}</p>
                  )}
                  <div className="mt-auto pt-4 flex items-center justify-between gap-2">
                    <span className="font-num font-bold text-sm text-amber-600 dark:text-amber-400">
                      {formatNum(w.votes)} โหวต
                    </span>
                    <div className="flex items-center gap-1.5">
                      {sanitizeSafeHref(w.url) && (
                        <a
                          href={sanitizeSafeHref(w.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title={w.hostLabel || 'เปิดลิงก์'}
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
                        <span>โหวต ({nextVote.cost} {POINT_UNIT})</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Rest of Board */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            รายชื่อเกมที่ขอทั้งหมด ({rest.length})
          </h2>
          {totalPages > 1 && (
            <span className="font-num text-xs text-slate-500">
              หน้า {pageIdx + 1} / {totalPages}
            </span>
          )}
        </div>

        {wishes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              ยังไม่มีคำขอเกมในกระดาน กดปุ่มด้านล่างเพื่อเสนอเกมแรกเลย!
            </p>
            <button
              type="button"
              onClick={() => setWishModalOpen(true)}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              + ขอเกมแรก
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {pagedRest.map((w, i) => (
              <div
                key={w.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-3.5 flex gap-3 items-center"
              >
                <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0">
                  <SmartImage src={w.cover} alt={w.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[11px] font-num text-slate-400">#{pageIdx * PER_PAGE + i + 4}</div>
                  <div className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">
                    {w.title}
                  </div>
                  <div className="flex items-center justify-between gap-2 mt-1.5">
                    <span className="font-num text-xs font-bold text-amber-600 dark:text-amber-400">
                      {formatNum(w.votes)} โหวต
                    </span>
                    <button
                      type="button"
                      onClick={() => voteWish(w.id)}
                      className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 text-[11px] font-semibold cursor-pointer"
                    >
                      โหวต ({nextVote.cost})
                    </button>
                  </div>
                </div>
              </div>
            ))}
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
              ก่อนหน้า
            </button>
            <button
              type="button"
              disabled={pageIdx >= totalPages - 1}
              onClick={() => setPageIdx((p) => p + 1)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              ถัดไป
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
