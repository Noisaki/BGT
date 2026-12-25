import { useMemo, useState } from 'react';
import {
  ChevronDown,
  Download,
  ExternalLink,
  Flame,
  Monitor,
  Pencil,
  Pin,
  Plus,
  Search,
  Smartphone,
  Trash2,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { OFFICIAL_LINKS, PROJECT_STATUS_META } from '../lib/constants';
import {
  formatCompact,
  isVerifiedVoteAdmin,
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
} from '../lib/rules';
import { SmartImage } from '../components/SmartImage';

type FilterStatus = 'all' | 'translating' | 'updating' | 'qc' | 'testing' | 'paused';

const ACCORDION_ITEMS = [
  {
    title: '🚀 วิธีติดตั้งเกมแปลไทยผ่าน Thai Mod Hub (PC & มือถือ)',
    body: '1. กดปุ่มดาวน์โหลดให้ตรงกับอุปกรณ์ของคุณ (PC Windows หรือ มือถือ Android/iOS)\n2. เปิดตัวโหลด Thai Mod Hub แล้วเลือกเกมแปลไทยที่ต้องการ\n3. ระบบจะติดตั้งและอัปเดตแพตช์ภาษาไทยให้อัตโนมัติ ไม่ต้องแตกไฟล์เอง!',
  },
  {
    title: '🏷️ ความหมายของป้ายสถานะงานแปล',
    body: '• กำลังแปล: กำลังแปลเนื้อเรื่องและบทสนทนาเป็นภาษาไทย\n• ตรวจคำ / QC: แปลเสร็จแล้ว กำลังเกลาภาษาและเช็กคำผิด\n• ทดสอบบั๊ก: นำเข้าเกมเพื่อตรวจสระลอยและทดสอบการเล่นจริง\n• กำลังอัปเดต: ตัวเกมต้นฉบับออกเวอร์ชันใหม่ กำลังแปลเนื้อหาส่วนเพิ่ม',
  },
  {
    title: '📜 นโยบายลิขสิทธิ์ & การแจ้งคำผิด',
    body: 'ทุกโปรเจกต์แปลไทยได้รับอนุญาตจากผู้พัฒนาต้นฉบับอย่างถูกต้อง และเปิดให้เล่นฟรี 100% หากพบคำผิดหรือบั๊กสระลอย สามารถแจ้งได้ที่หน้า "ประเมิน" หรือใน Discord ได้ตลอดครับ',
  },
];

export function ProjectsPage() {
  const {
    projects,
    thaiModHub,
    hypeProject,
    currentUser,
    adminDeleteProject,
    openAdminEditor,
    openConfirm,
  } = useApp();

  const [filter, setFilter] = useState<FilterStatus>('all');
  const [search, setSearch] = useState('');
  const [openAcc, setOpenAcc] = useState<number | null>(0);
  const isAdmin = isVerifiedVoteAdmin(currentUser);

  const wipProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects
      .filter((p) => p.status !== 'released' && p.status !== 'updated')
      .filter((p) => (filter === 'all' ? true : p.status === filter))
      .filter((p) =>
        !q ? true : p.title.toLowerCase().includes(q) || (p.devName || '').toLowerCase().includes(q)
      );
  }, [filter, projects, search]);

  return (
    <div className="space-y-8">
      {/* Thai Mod Hub Hero Downloader (Replaces old released itch.io grid!) */}
      <section className="rounded-3xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/90 via-slate-900 to-sky-950/85 text-white overflow-hidden relative shadow-xl">
        {sanitizeSafeImageSrc(thaiModHub.cover) && (
          <>
            <img
              src={sanitizeSafeImageSrc(thaiModHub.cover)}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 w-full h-full object-cover opacity-25 pointer-events-none"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-slate-950/90 via-slate-950/75 to-slate-950/55 pointer-events-none" />
          </>
        )}
        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-bold">
                <Download className="w-3.5 h-3.5" />
                ศูนย์รวมดาวน์โหลดเกมแปลไทย
              </span>
              {thaiModHub.version && (
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-xs font-num font-semibold text-sky-200">
                  {thaiModHub.version}
                </span>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openAdminEditor('hub')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/25 border border-amber-400/50 text-amber-200 text-[11px] font-bold hover:bg-amber-500/35 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  <span>แก้ไข Thai Mod Hub</span>
                </button>
              )}
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight">
              {thaiModHub.title}
            </h1>
            <p className="text-sm font-semibold text-emerald-300">{thaiModHub.subtitle}</p>
            <p className="text-xs sm:text-sm text-slate-200/85 leading-relaxed">
              {thaiModHub.description}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row lg:flex-col gap-2.5 shrink-0 sm:min-w-[240px]">
            <a
              href={sanitizeSafeHref(thaiModHub.pcUrl) || OFFICIAL_LINKS.itch}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition-colors"
            >
              <Monitor className="w-4 h-4" />
              <span>ดาวน์โหลดสำหรับ PC</span>
            </a>
            <a
              href={sanitizeSafeHref(thaiModHub.mobileUrl) || OFFICIAL_LINKS.itch}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-sky-400/50 bg-sky-500/20 hover:bg-sky-500/30 text-white font-bold text-sm transition-colors"
            >
              <Smartphone className="w-4 h-4" />
              <span>ดาวน์โหลดสำหรับมือถือ</span>
            </a>
          </div>
        </div>
      </section>

      {/* Active WIP Translation Tracker */}
      <section className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold tracking-wide text-emerald-600 dark:text-emerald-400">
              TRANSLATION TRACKER
            </span>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
              ⚡ โปรเจกต์ที่กำลังแปล & อัปเดต ({wipProjects.length})
            </h2>
          </div>
          <div className="flex flex-wrap gap-2 items-center">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="ค้นหาชื่อโปรเจกต์..."
                className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-xs w-52 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
            {isAdmin && (
              <button
                type="button"
                onClick={() => openAdminEditor('projects')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>เพิ่ม/จัดการโปรเจกต์</span>
              </button>
            )}
          </div>
        </div>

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

        {wipProjects.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-sm text-slate-500 dark:text-slate-400">
            ยังไม่มีโปรเจกต์ในสถานะที่เลือกในขณะนี้ เกมที่แปลเสร็จทั้งหมดดาวน์โหลดได้ผ่าน Thai Mod Hub ด้านบนครับ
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
                      <div className="flex items-center gap-1">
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
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openAdminEditor('projects', p.id)}
                              aria-label="แก้ไขโปรเจกต์"
                              className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-500/10 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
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
                          </>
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

      {/* How It Works Accordion */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 space-y-2.5">
        <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-3">
          📌 วิธีโหลดเกมผ่าน Thai Mod Hub & ติดตามสถานะงานแปล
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
