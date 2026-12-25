import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ExternalLink,
  Flame,
  Pin,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { GAMES_LIST, OFFICIAL_LINKS, PROJECT_STATUS_META } from '../lib/constants';
import { formatCompact, isVerifiedVoteAdmin, sanitizeSafeHref } from '../lib/rules';
import type { ProjectStatus } from '../lib/types';
import { SmartImage } from '../components/SmartImage';

type FilterStatus = 'all' | 'translating' | 'updating' | 'qc' | 'testing' | 'paused';

const ACCORDION_ITEMS = [
  {
    title: '🏷️ ความหมายของป้ายสถานะแต่ละแบบ',
    body: '• กำลังแปล: กำลังแปลเนื้อเรื่องและบทสนทนาเป็นภาษาไทย\n• ตรวจคำ / QC: แปลเสร็จแล้ว กำลังเกลาภาษาและเช็กคำผิด\n• ทดสอบบั๊ก: นำเข้าเกมเพื่อตรวจสระลอยและทดสอบการเล่นจริง\n• กำลังอัปเดต: ตัวเกมต้นฉบับออกเวอร์ชันใหม่ กำลังแปลเนื้อหาส่วนเพิ่ม\n• เสร็จแล้ว 100%: ปล่อยให้ดาวน์โหลดฟรีบน itch.io เรียบร้อยแล้ว',
  },
  {
    title: '📥 วิธีดาวน์โหลดบน itch.io (ฟรี 100%)',
    body: '1. กดปุ่ม Download Now บนหน้าเกม itch.io\n2. หากขึ้นหน้าต่างให้ใส่ราคา ให้กด "No thanks, just take me to the downloads"\n3. เลือกไฟล์ให้ตรงระบบปฏิบัติการ (Windows / Mac / Android) แล้วแตกไฟล์เล่นได้เลย',
  },
  {
    title: '📜 นโยบายลิขสิทธิ์ & การแจ้งคำผิด',
    body: 'ทุกโปรเจกต์แปลไทยได้รับอนุญาตจากผู้พัฒนาต้นฉบับอย่างถูกต้อง และเปิดให้เล่นฟรี 100% หากพบคำผิดหรือบั๊กสระลอย สามารถแจ้งได้ที่หน้า "ประเมิน" หรือใน Discord ได้ตลอดครับ',
  },
];

export function ProjectsPage() {
  const {
    projects,
    itchStats,
    hypeProject,
    currentUser,
    adminSaveProject,
    adminDeleteProject,
    openConfirm,
  } = useApp();

  const [filter, setFilter] = useState<FilterStatus>('all');
  const [search, setSearch] = useState('');
  const [relPage, setRelPage] = useState(0);
  const [openAcc, setOpenAcc] = useState<number | null>(0);
  const [adminOpen, setAdminOpen] = useState(false);

  const [formTitle, setFormTitle] = useState('');
  const [formStatus, setFormStatus] = useState<ProjectStatus>('translating');
  const [formProgress, setFormProgress] = useState(0);
  const [formUrl, setFormUrl] = useState('');
  const [formCover, setFormCover] = useState('');
  const [formNote, setFormNote] = useState('');

  const wipProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter((p) => p.status !== 'released' && p.status !== 'updated')
      .filter((p) => (filter === 'all' ? true : p.status === filter))
      .filter((p) => (!q ? true : p.title.toLowerCase().includes(q) || (p.devName || '').toLowerCase().includes(q)));
  }, [filter, projects, search]);

  const releasedGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    const fromItch =
      itchStats?.games && itchStats.games.length > 0
        ? itchStats.games.map((g) => ({
            id: `itch_${g.id}`,
            title: g.title,
            url: g.url,
            cover: g.cover || '',
            downloads: Number(g.downloads) || 0,
            tag: g.tag || '100% TH',
          }))
        : GAMES_LIST.map((g, i) => ({
            id: `rel_${i}`,
            title: g.name.replace(/^\[.*?\]\s*/, ''),
            url: OFFICIAL_LINKS.itch,
            cover: g.img,
            downloads: 0,
            tag: g.tag,
          }));
    const fromProjects = projects
      .filter((p) => p.status === 'released' || p.status === 'updated')
      .map((p) => ({
        id: p.id,
        title: p.title,
        url: p.url || OFFICIAL_LINKS.itch,
        cover: p.cover || '',
        downloads: p.hypeCount || 0,
        tag: p.status === 'updated' ? 'UPDATED' : '100% TH',
      }));

    const merged = [...fromProjects, ...fromItch];
    const seen = new Set<string>();
    const dedup = merged.filter((g) => {
      const k = g.title.toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    return q ? dedup.filter((g) => g.title.toLowerCase().includes(q)) : dedup;
  }, [itchStats, projects, search]);

  const PER_PAGE = 8;
  const totalRelPages = Math.max(1, Math.ceil(releasedGames.length / PER_PAGE));
  const pagedReleased = releasedGames.slice(relPage * PER_PAGE, relPage * PER_PAGE + PER_PAGE);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    await adminSaveProject({
      title: formTitle.trim(),
      status: formStatus,
      progress: formProgress,
      url: formUrl.trim(),
      cover: formCover.trim(),
      note: formNote.trim(),
    });
    setFormTitle('');
    setFormProgress(0);
    setFormUrl('');
    setFormCover('');
    setFormNote('');
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-bold tracking-wide text-emerald-600 dark:text-emerald-400">
            TRANSLATION TRACKER
          </span>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white mt-1">
            ติดตามสถานะงานแปลไทย
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            กำลังดำเนินการ {wipProjects.length} โปรเจกต์ • เสร็จสมบูรณ์ 100% แล้ว {releasedGames.length} เกม
          </p>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setRelPage(0);
              }}
              placeholder="ค้นหาชื่อเกม..."
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs w-56 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
          {isVerifiedVoteAdmin(currentUser) && (
            <button
              type="button"
              onClick={() => setAdminOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>จัดการโปรเจกต์</span>
            </button>
          )}
        </div>
      </section>

      {/* Admin Form */}
      {adminOpen && isVerifiedVoteAdmin(currentUser) && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3"
        >
          <input
            value={formTitle}
            onChange={(e) => setFormTitle(e.target.value)}
            placeholder="ชื่อโปรเจกต์"
            required
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
          <select
            value={formStatus}
            onChange={(e) => setFormStatus(e.target.value as ProjectStatus)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          >
            {Object.entries(PROJECT_STATUS_META).map(([k, m]) => (
              <option key={k} value={k}>{m.label}</option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            max={100}
            value={formProgress}
            onChange={(e) => setFormProgress(Number(e.target.value))}
            placeholder="เปอร์เซ็นต์ (0-100)"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-num"
          />
          <input
            value={formUrl}
            onChange={(e) => setFormUrl(e.target.value)}
            placeholder="ลิงก์ดาวน์โหลด / itch.io"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
          <input
            value={formCover}
            onChange={(e) => setFormCover(e.target.value)}
            placeholder="URL รูปปก"
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
          >
            บันทึกโปรเจกต์
          </button>
        </form>
      )}

      {/* In Progress Section */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
            ⚡ กำลังแปล & กำลังอัปเดต
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {([
              ['all', '🌟 ทั้งหมด'],
              ['translating', '✍️ กำลังแปล'],
              ['updating', '🔄 อัปเดต'],
              ['qc', '🔍 QC'],
              ['testing', '🧪 ทดสอบ'],
              ['paused', '⏸️ พัก'],
            ] as [FilterStatus, string][]).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                  filter === key
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {wipProjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            ยังไม่มีโปรเจกต์ในสถานะที่เลือกในขณะนี้
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {wipProjects.map((p) => {
              const meta = PROJECT_STATUS_META[p.status] || PROJECT_STATUS_META.translating;
              return (
                <div
                  key={p.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden flex flex-col"
                >
                  <div className="aspect-[16/9] relative overflow-hidden">
                    <SmartImage src={p.cover} alt={p.title} className="w-full h-full object-cover" />
                    {p.pinned && (
                      <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-500 text-white text-[10px] font-bold">
                        <Pin className="w-3 h-3" /> ปักหมุด
                      </span>
                    )}
                    <span className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded-md border text-[10px] font-bold backdrop-blur-sm bg-white/90 dark:bg-slate-950/80 ${meta.badgeCls}`}>
                      {meta.label}
                    </span>
                  </div>
                  <div className="p-4 flex-1 flex flex-col">
                    <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                      {p.title}
                    </h3>
                    {p.note && (
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{p.note}</p>
                    )}
                    <div className="mt-3">
                      <div className="flex justify-between text-[11px] font-num mb-1">
                        <span className="text-slate-500">ความคืบหน้า</span>
                        <span className="font-bold text-emerald-600 dark:text-emerald-400">{p.progress}%</span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-500"
                          style={{ width: `${p.progress}%` }}
                        />
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => hypeProject(p.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/12 hover:bg-rose-500/20 text-rose-600 dark:text-rose-400 text-xs font-semibold cursor-pointer"
                      >
                        <Flame className="w-3.5 h-3.5" />
                        <span>รอเล่น! ({formatCompact(p.hypeCount)})</span>
                      </button>
                      <div className="flex items-center gap-1.5">
                        {sanitizeSafeHref(p.url) && (
                          <a
                            href={sanitizeSafeHref(p.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {isVerifiedVoteAdmin(currentUser) && (
                          <button
                            type="button"
                            onClick={() =>
                              openConfirm({
                                title: 'ลบโปรเจกต์',
                                message: `ต้องการลบ "${p.title}" ใช่ไหม?`,
                                danger: true,
                                confirmText: 'ลบเลย',
                                onConfirm: () => {
                                  adminDeleteProject(p.id);
                                },
                              })
                            }
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Released 100% Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">RELEASED 100% • ITCH.IO</div>
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              ✅ เกมแปลไทยเสร็จแล้ว 100%
            </h2>
          </div>
          <span className="font-num text-xs text-slate-500">
            หน้า {relPage + 1} / {totalRelPages}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {pagedReleased.map((g) => (
            <a
              key={g.id}
              href={sanitizeSafeHref(g.url) || OFFICIAL_LINKS.itch}
              target="_blank"
              rel="noopener noreferrer"
              className="group rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden flex flex-col hover:border-emerald-500/40 transition-colors"
            >
              <div className="aspect-[4/3] overflow-hidden relative">
                <SmartImage src={g.cover} alt={g.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold">
                  {g.tag}
                </span>
              </div>
              <div className="p-3">
                <div className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">
                  {g.title}
                </div>
                <div className="mt-1 inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                  <span>โหลดฟรี (itch.io)</span>
                  <ExternalLink className="w-3 h-3" />
                </div>
              </div>
            </a>
          ))}
        </div>

        {totalRelPages > 1 && (
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              disabled={relPage === 0}
              onClick={() => setRelPage((p) => p - 1)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              ก่อนหน้า
            </button>
            <button
              type="button"
              disabled={relPage >= totalRelPages - 1}
              onClick={() => setRelPage((p) => p + 1)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              ถัดไป
            </button>
          </div>
        )}
      </section>

      {/* How It Works Accordion */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 space-y-2.5">
        <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-3">
          📌 วิธีโหลดเกม & ติดตามสถานะงานแปล
        </h3>
        {ACCORDION_ITEMS.map((item, idx) => (
          <div key={item.title} className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => setOpenAcc(openAcc === idx ? null : idx)}
              className="w-full flex items-center justify-between px-4 py-3 text-left text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800/50 cursor-pointer"
            >
              <span>{item.title}</span>
              <ChevronDown className={`w-4 h-4 transition-transform ${openAcc === idx ? 'rotate-180' : ''}`} />
            </button>
            {openAcc === idx && (
              <div className="px-4 pb-3.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300 whitespace-pre-line border-t border-slate-100 dark:border-slate-800 pt-3">
                {item.body}
              </div>
            )}
          </div>
        ))}
      </section>
    </div>
  );
}
