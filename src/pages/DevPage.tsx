import { useMemo, useState } from 'react';
import { ExternalLink, Heart, MessageCircle, Pencil, Plus, Search, Send, Trash2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { pickLang } from '../lib/i18n';
import { formatNum, isVerifiedVoteAdmin, sanitizeSafeHref } from '../lib/rules';
import { SmartImage } from '../components/SmartImage';

export function DevPage() {
  const {
    siteLang,
    developers,
    currentUser,
    dailyQuotaLimit,
    dailyQuotaRemaining,
    sendDevHeart,
    addDevComment,
    adminDeleteDeveloper,
    openAdminEditor,
    openConfirm,
  } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);

  const [search, setSearch] = useState('');
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const isAdmin = isVerifiedVoteAdmin(currentUser);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q
      ? developers.filter((d) => d.name.toLowerCase().includes(q) || (d.bio || '').toLowerCase().includes(q))
      : developers;
  }, [developers, search]);

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold text-indigo-500 dark:text-indigo-400">ORIGINAL CREATORS</span>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white mt-1">
            {t({ th: 'ผู้พัฒนาเกมต้นฉบับ & พาร์ตเนอร์', en: 'Original Creators & Partners', ja: '原作開発者・パートナー', ko: '원작 개발자 & 파트너', zh: '原作开发者与合作伙伴' })}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t({
              th: 'ส่งหัวใจหรือเขียนคอมเมนต์ให้กำลังใจผู้พัฒนาเกมต้นฉบับได้เลยครับ',
              en: 'Send a heart or leave an encouraging comment for the original creators.',
              ja: '原作開発者へハートや応援コメントを送ることができます。',
              ko: '원작 개발자에게 하트나 응원 댓글을 남겨주세요.',
              zh: '为原作开发者送上爱心或鼓励留言吧。',
            })}
          </p>
          <div className="mt-3 inline-flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs font-semibold text-rose-700 dark:text-rose-300">
            <Heart className="w-3.5 h-3.5 shrink-0" />
            <span>
              {currentUser
                ? t({
                    th: `เหลือสิทธิ์วันนี้ ${dailyQuotaRemaining}/${dailyQuotaLimit} ครั้ง`,
                    en: `${dailyQuotaRemaining}/${dailyQuotaLimit} votes & hearts left today`,
                    ja: `本日の残り回数 ${dailyQuotaRemaining}/${dailyQuotaLimit}`,
                    ko: `오늘 남은 횟수 ${dailyQuotaRemaining}/${dailyQuotaLimit}회`,
                    zh: `今日剩余次数 ${dailyQuotaRemaining}/${dailyQuotaLimit}`,
                  })
                : t({
                    th: `ส่งหัวใจ/โหวตรวมกันได้วันละ ${dailyQuotaLimit} ครั้ง (เข้าสู่ระบบเพื่อใช้งาน)`,
                    en: `${dailyQuotaLimit} shared votes & hearts per day (sign in to use)`,
                    ja: `1日${dailyQuotaLimit}回まで送信可能（要ログイン）`,
                    ko: `하루 최대 ${dailyQuotaLimit}회 투표·하트 가능 (로그인 후 이용)`,
                    zh: `每日共可投票/送心 ${dailyQuotaLimit} 次（登录后可用）`,
                  })}
            </span>
            <span className="text-[11px] font-normal opacity-80">
              • {t({ th: 'รีเซ็ตเที่ยงคืน UTC+7', en: 'Resets midnight UTC+7', ja: 'UTC+7 0時リセット', ko: '매일 자정 초기화 (UTC+7)', zh: '每日零点重置 (UTC+7)' })}
            </span>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t({ th: 'ค้นหาชื่อผู้พัฒนา...', en: 'Search creators...', ja: '開発者検索...', ko: '개발자 검색...', zh: '搜索开发者...' })}
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs w-full sm:w-52"
            />
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => openAdminEditor('devs')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> {t({ th: 'เพิ่ม/จัดการผู้พัฒนา', en: 'Manage Creators', ja: '開発者管理', ko: '개발자 관리', zh: '管理开发者' })}
            </button>
          )}
        </div>
      </section>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
          {t({ th: 'ยังไม่มีข้อมูลผู้พัฒนาต้นฉบับในระบบ', en: 'No creators listed yet.', ja: 'まだ開発者情報はありません。', ko: '등록된 원작 개발자 정보가 아직 없습니다.', zh: '暂无原作开发者信息。' })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map((d) => {
            const comments = Object.entries(d.comments || {})
              .map(([cid, c]) => ({ ...c, id: cid }))
              .sort((a, b) => (b.ts || 0) - (a.ts || 0));
            const expanded = openCommentsId === d.id;
            return (
              <div
                key={d.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden flex flex-col"
              >
                <div className="h-24 relative">
                  <SmartImage src={d.banner} alt={d.name} variant="banner" fallbackLabel={d.name} className="w-full h-full object-cover" />
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-end justify-between -mt-10 mb-3 relative z-10">
                    <SmartImage
                      src={d.avatar}
                      alt={d.name}
                      variant="avatar"
                      fallbackLabel={d.name}
                      className="w-16 h-16 rounded-2xl object-cover ring-4 ring-white dark:ring-[#111A2E]"
                    />
                    {sanitizeSafeHref(d.url) && (
                      <a
                        href={sanitizeSafeHref(d.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium"
                      >
                        <span>{t({ th: 'เยี่ยมชม', en: 'Visit', ja: '訪問', ko: '방문', zh: '访问' })}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">{d.name}</h3>
                  <div className="text-xs font-medium text-indigo-500 dark:text-indigo-400">{d.role}</div>
                  {d.bio && <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">{d.bio}</p>}

                  <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => sendDevHeart(d.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer"
                      >
                        <Heart className="w-3.5 h-3.5 fill-current" />
                        <span className="font-num">{formatNum(d.hearts)}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenCommentsId(expanded ? null : d.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span className="font-num">{comments.length}</span>
                      </button>
                    </div>
                    {isAdmin && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openAdminEditor('devs', d.id)}
                          aria-label={t({ th: 'แก้ไขผู้พัฒนา', en: 'Edit creator', ja: '編集', ko: '개발자 수정', zh: '编辑开发者' })}
                          className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-500/10 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            openConfirm({
                              title: t({ th: 'ลบผู้พัฒนา', en: 'Delete Creator', ja: '開発者削除', ko: '개발자 삭제', zh: '删除开发者' }),
                              message: t({
                                th: `ยืนยันลบ "${d.name}" หรือไม่?`,
                                en: `Delete "${d.name}"?`,
                                ja: `「${d.name}」を削除しますか？`,
                                ko: `"${d.name}" 항목을 삭제할까요?`,
                                zh: `确定删除「${d.name}」吗？`,
                              }),
                              danger: true,
                              confirmText: t({ th: 'ลบเลย', en: 'Delete', ja: '削除', ko: '삭제', zh: '删除' }),
                              onConfirm: () => {
                                adminDeleteDeveloper(d.id);
                              },
                            })
                          }
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  {expanded && (
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                      <form
                        onSubmit={async (e) => {
                          e.preventDefault();
                          if (!commentText.trim()) return;
                          const ok = await addDevComment(d.id, commentText);
                          if (ok) setCommentText('');
                        }}
                        className="flex gap-2"
                      >
                        <input
                          value={commentText}
                          onChange={(e) => setCommentText(e.target.value)}
                          placeholder={t({
                            th: 'เขียนคำขอบคุณหรือกำลังใจ...',
                            en: 'Write a kind note...',
                            ja: '応援メッセージを書く...',
                            ko: '감사나 응원의 메시지를 남겨보세요...',
                            zh: '写下感谢或鼓励的话吧...',
                          })}
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                        />
                        <button
                          type="submit"
                          className="px-3 py-2 rounded-xl bg-emerald-600 text-white cursor-pointer"
                          aria-label={t({ th: 'ส่งคอมเมนต์', en: 'Send comment', ja: '送信', ko: '댓글 보내기', zh: '发送留言' })}
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </form>
                      <div className="max-h-48 overflow-y-auto space-y-2 bgt-scroll">
                        {comments.map((c) => (
                          <div key={c.id} className="rounded-xl bg-slate-50 dark:bg-slate-900/60 p-2.5 text-xs">
                            <div className="font-semibold text-slate-900 dark:text-white">{c.name}</div>
                            <div className="text-slate-600 dark:text-slate-300 mt-0.5">{c.text}</div>
                          </div>
                        ))}
                        {comments.length === 0 && (
                          <div className="text-center text-xs text-slate-400 py-3">
                            {t({ th: 'ยังไม่มีคอมเมนต์', en: 'No comments yet', ja: 'まだコメントはありません', ko: '아직 댓글이 없습니다', zh: '暂无留言' })}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
