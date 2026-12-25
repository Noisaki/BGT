import { useMemo, useState } from 'react';
import { ExternalLink, Heart, MessageCircle, Plus, Search, Send, Trash2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { DEV_HEART_COST, POINT_UNIT } from '../lib/constants';
import { formatNum, isVerifiedVoteAdmin, sanitizeSafeHref } from '../lib/rules';
import { SmartImage } from '../components/SmartImage';

export function DevPage() {
  const {
    developers,
    currentUser,
    sendDevHeart,
    addDevComment,
    adminSaveDeveloper,
    adminDeleteDeveloper,
    openConfirm,
  } = useApp();

  const [search, setSearch] = useState('');
  const [openCommentsId, setOpenCommentsId] = useState<string | null>(null);
  const [commentText, setCommentText] = useState('');
  const [adminOpen, setAdminOpen] = useState(false);

  const [dName, setDName] = useState('');
  const [dRole, setDRole] = useState('Original Creator');
  const [dBio, setDBio] = useState('');
  const [dUrl, setDUrl] = useState('');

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
            ผู้พัฒนาเกมต้นฉบับ & พาร์ตเนอร์
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            ส่งหัวใจให้กำลังใจ (-{DEV_HEART_COST} {POINT_UNIT}) หรือคอมเมนต์ครั้งแรกของวันเพื่อรับโบนัส +100 {POINT_UNIT}!
          </p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ค้นหาชื่อผู้พัฒนา..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs w-52"
            />
          </div>
          {isVerifiedVoteAdmin(currentUser) && (
            <button
              type="button"
              onClick={() => setAdminOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> เพิ่มผู้พัฒนา
            </button>
          )}
        </div>
      </section>

      {adminOpen && isVerifiedVoteAdmin(currentUser) && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!dName.trim()) return;
            await adminSaveDeveloper({ name: dName.trim(), role: dRole.trim(), bio: dBio.trim(), url: dUrl.trim() });
            setDName('');
            setDBio('');
            setDUrl('');
          }}
          className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <input value={dName} onChange={(e) => setDName(e.target.value)} placeholder="ชื่อผู้พัฒนา" required className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          <input value={dRole} onChange={(e) => setDRole(e.target.value)} placeholder="บทบาท" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          <input value={dUrl} onChange={(e) => setDUrl(e.target.value)} placeholder="ลิงก์ itch.io / เว็บไซต์" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
          <button type="submit" className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer">
            บันทึกข้อมูล
          </button>
        </form>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
          ยังไม่มีข้อมูลผู้พัฒนาต้นฉบับในระบบ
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
                        <span>เยี่ยมชม</span>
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
                    {isVerifiedVoteAdmin(currentUser) && (
                      <button
                        type="button"
                        onClick={() =>
                          openConfirm({
                            title: 'ลบผู้พัฒนา',
                            message: `ยืนยันลบ "${d.name}" หรือไม่?`,
                            danger: true,
                            confirmText: 'ลบเลย',
                            onConfirm: () => {
                              adminDeleteDeveloper(d.id);
                            },
                          })
                        }
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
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
                          placeholder="เขียนคำขอบคุณหรือกำลังใจ..."
                          className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                        />
                        <button
                          type="submit"
                          className="px-3 py-2 rounded-xl bg-emerald-600 text-white cursor-pointer"
                          aria-label="Send comment"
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
                          <div className="text-center text-xs text-slate-400 py-3">ยังไม่มีคอมเมนต์</div>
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
