import { useEffect, useState } from 'react';
import {
  BellRing,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Megaphone,
  PartyPopper,
  Rocket,
  Send,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  DEFAULT_BGT_LOGO_URL,
  DEFAULT_BGT_PROJECTS_URL,
  DISCORD_ANNOUNCE_CHANNEL_ID,
  DISCORD_ANNOUNCE_TYPE_META,
  DISCORD_BOT_NAME,
  DISCORD_BRAND_NAME,
  DISCORD_EMBED_STATUS_META,
  buildDiscordProgressBar,
  cleanDiscordNote,
  formatDiscordEmbedTitle,
  isPublicHttpsUrl,
  resolveDiscordProjectCategory,
  sendDiscordAnnouncement,
  type DiscordAnnouncePing,
  type DiscordAnnounceType,
} from '../lib/discordAnnounce';
import { sanitizeSafeHref } from '../lib/rules';
import type { ProjectStatus } from '../lib/types';

export interface DiscordAnnounceCandidate {
  title: string;
  status: ProjectStatus;
  progress: number;
  note: string;
  coverUrl: string;
  linkUrl: string;
  genre?: string;
}

interface DiscordAnnounceModalProps {
  candidate: DiscordAnnounceCandidate | null;
  onClose: () => void;
  onSuccess?: (message: string) => void;
}

const STATUS_OPTIONS: { value: ProjectStatus; label: string }[] = [
  { value: 'translating', label: 'กำลังแปล' },
  { value: 'updating', label: 'กำลังอัปเดตเวอร์ชัน' },
  { value: 'qc', label: 'กำลังตรวจทาน (QC)' },
  { value: 'testing', label: 'กำลังทดสอบบั๊ก' },
  { value: 'paused', label: 'พักโปรเจกต์ชั่วคราว' },
  { value: 'completed', label: 'แปลเสร็จแล้ว' },
  { value: 'released', label: 'ปล่อยดาวน์โหลดแล้ว' },
  { value: 'updated', label: 'อัปเดตเสร็จแล้ว' },
];

const ANNOUNCE_TYPE_BUTTONS: {
  type: DiscordAnnounceType;
  label: string;
  activeClass: string;
  icon: typeof Rocket;
}[] = [
  {
    type: 'new_project',
    label: 'เริ่มโปรเจกต์ใหม่',
    activeClass: 'bg-sky-500/15 border-sky-500 text-sky-700 dark:text-sky-300 ring-2 ring-sky-500/20',
    icon: Rocket,
  },
  {
    type: 'progress_update',
    label: 'อัปเดตความคืบหน้า',
    activeClass: 'bg-yellow-400/20 border-yellow-500 text-yellow-800 dark:text-yellow-300 ring-2 ring-yellow-400/25',
    icon: TrendingUp,
  },
  {
    type: 'version_update',
    label: 'อัปเดตเวอร์ชัน',
    activeClass: 'bg-purple-500/15 border-purple-500 text-purple-700 dark:text-purple-300 ring-2 ring-purple-500/20',
    icon: Megaphone,
  },
  {
    type: 'released',
    label: 'พร้อมเล่น / จบแล้ว',
    activeClass: 'bg-emerald-500/15 border-emerald-500 text-emerald-700 dark:text-emerald-300 ring-2 ring-emerald-500/20',
    icon: PartyPopper,
  },
];

function getDefaultAnnounceType(status: ProjectStatus, progress: number): DiscordAnnounceType {
  if (status === 'completed' || status === 'released' || status === 'updated') {
    return 'released';
  }
  if (status === 'updating') {
    return 'version_update';
  }
  if (status === 'qc' || status === 'testing' || (status === 'translating' && progress > 0)) {
    return 'progress_update';
  }
  return 'new_project';
}

export function DiscordAnnounceModal({
  candidate,
  onClose,
  onSuccess,
}: DiscordAnnounceModalProps) {
  const [announceType, setAnnounceType] = useState<DiscordAnnounceType>('new_project');
  const [title, setTitle] = useState('');
  const [version, setVersion] = useState('');
  const [ping, setPing] = useState<DiscordAnnouncePing>('none');
  const [status, setStatus] = useState<ProjectStatus>('translating');
  const [progress, setProgress] = useState(0);
  const [note, setNote] = useState('');
  const [genre, setGenre] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!candidate) return;
    const clampedInitProgress = Math.max(0, Math.min(100, Math.round(Number(candidate.progress) || 0)));
    setTitle(candidate.title || '');
    setVersion('');
    setPing('none');
    setStatus(candidate.status || 'translating');
    setProgress(clampedInitProgress);
    setNote(candidate.note || '');
    setGenre(candidate.genre || '');
    setCoverUrl(candidate.coverUrl || '');
    setLinkUrl(candidate.linkUrl || '');
    setAnnounceType(getDefaultAnnounceType(candidate.status || 'translating', clampedInitProgress));
    setErrorMsg(null);
    setSuccessMsg(null);
    setSending(false);
  }, [candidate]);

  useEffect(() => {
    if (!candidate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sending) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [candidate, onClose, sending]);

  if (!candidate) return null;

  const cleanTitle = title.trim();
  const cleanVersion = version.trim().slice(0, 32);
  const clampedProgress = Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
  const typeMeta = DISCORD_ANNOUNCE_TYPE_META[announceType] || DISCORD_ANNOUNCE_TYPE_META.new_project;
  const statusMeta = DISCORD_EMBED_STATUS_META[status] || DISCORD_EMBED_STATUS_META.translating;
  const progressBar = buildDiscordProgressBar(clampedProgress);
  const cleanedNote = cleanDiscordNote(note);
  const noteWasAutoCleaned = note.trim() !== '' && cleanedNote !== note.replace(/\r\n/g, '\n').trim();
  const categoryLabel = resolveDiscordProjectCategory(genre, announceType);
  const embedTitle = formatDiscordEmbedTitle(announceType, cleanTitle, cleanVersion);
  const footerIconValid = isPublicHttpsUrl(DEFAULT_BGT_LOGO_URL);

  const trimmedCover = coverUrl.trim();
  const validCoverHttps = isPublicHttpsUrl(trimmedCover);
  const coverWarning = Boolean(trimmedCover && !validCoverHttps);

  const trimmedLink = linkUrl.trim();
  const validLinkHttps = isPublicHttpsUrl(trimmedLink);
  const linkWarning = Boolean(trimmedLink && !validLinkHttps);
  const safeExternalLink = sanitizeSafeHref(trimmedLink);
  const showDownloadButton = Boolean(
    safeExternalLink && validLinkHttps && trimmedLink !== DEFAULT_BGT_PROJECTS_URL
  );

  const handleSend = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!cleanTitle) {
      setErrorMsg('กรุณากรอกชื่อโปรเจกต์ก่อนกดส่งครับ');
      return;
    }
    if (coverWarning) {
      setErrorMsg('รูปปกสำหรับ Discord ต้องเป็นลิงก์ https:// สาธารณะเท่านั้น (หรือเว้นว่างไว้หากยังไม่ใส่รูป)');
      return;
    }
    if (linkWarning) {
      setErrorMsg('ลิงก์หน้าเกม/itch.io ต้องขึ้นต้นด้วย https:// เท่านั้น');
      return;
    }

    setSending(true);
    const res = await sendDiscordAnnouncement({
      type: announceType,
      title: cleanTitle,
      status,
      progress: clampedProgress,
      note: cleanedNote,
      coverUrl: validCoverHttps ? trimmedCover : '',
      linkUrl: validLinkHttps ? trimmedLink : '',
      bgtUrl: DEFAULT_BGT_PROJECTS_URL,
      genre: genre.trim(),
      version: cleanVersion,
      ping,
    });
    setSending(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'ส่งประกาศไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      return;
    }

    const msg = res.message || 'ประกาศลง Discord สำเร็จแล้ว!';
    setSuccessMsg(msg);
    onSuccess?.(msg);
  };

  return (
    <div
      className="fixed inset-0 z-[95] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="discord-announce-title"
      onClick={() => {
        if (!sending) onClose();
      }}
    >
      <div
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-3xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111A2E] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-indigo-600 dark:text-indigo-400">
              <Megaphone className="w-3.5 h-3.5 shrink-0" />
              <span>DISCORD BOT ANNOUNCER</span>
            </div>
            <h2
              id="discord-announce-title"
              className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white mt-0.5 leading-snug"
            >
              📢 ประกาศลง Discord (ตรวจตัวอย่างก่อนส่ง)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ห้องเป้าหมาย: <span className="font-num font-semibold text-slate-700 dark:text-slate-200">{DISCORD_ANNOUNCE_CHANNEL_ID}</span> • ระบบจะไม่ส่งอัตโนมัติจนกว่าจะกด &quot;ส่งจริงลง Discord&quot;
            </p>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            aria-label="ปิดหน้าต่างประกาศ Discord"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body (Scrollable split on desktop, vertical stack on mobile) */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bgt-scroll p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Form Editor */}
            <div className="lg:col-span-6 space-y-4">
              {/* Announcement Type Switch (4 types) */}
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  ประเภทประกาศ (เปลี่ยนสีแถบและหัวข้ออัตโนมัติ)
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ANNOUNCE_TYPE_BUTTONS.map((btn) => {
                    const Icon = btn.icon;
                    const active = announceType === btn.type;
                    const meta = DISCORD_ANNOUNCE_TYPE_META[btn.type];
                    return (
                      <button
                        key={btn.type}
                        type="button"
                        onClick={() => setAnnounceType(btn.type)}
                        className={`min-h-[44px] flex items-center justify-center sm:justify-start gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          active
                            ? btn.activeClass
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="truncate">{btn.label}</span>
                        <span
                          aria-hidden="true"
                          className="ml-auto w-2.5 h-2.5 rounded-full shrink-0 hidden sm:inline-block"
                          style={{ backgroundColor: meta.colorHex }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1.5">
                  <label htmlFor="dc-ann-title" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    ชื่อโปรเจกต์
                  </label>
                  <input
                    id="dc-ann-title"
                    type="text"
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="เช่น The Smoke Room"
                    className="min-h-[42px] w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="dc-ann-version" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    เวอร์ชัน (ไม่บังคับ)
                  </label>
                  <input
                    id="dc-ann-version"
                    type="text"
                    maxLength={32}
                    value={version}
                    onChange={(e) => setVersion(e.target.value)}
                    placeholder="เช่น v1.0"
                    className="min-h-[42px] w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-num text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="dc-ann-status" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    สถานะที่แสดงในการ์ด
                  </label>
                  <select
                    id="dc-ann-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                    className="min-h-[42px] w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  >
                    {STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="dc-ann-progress" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      ความคืบหน้า (%)
                    </label>
                    <span className="font-num text-xs font-bold text-emerald-600 dark:text-emerald-400">
                      {clampedProgress}%
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={clampedProgress}
                      onChange={(e) => setProgress(Number(e.target.value))}
                      className="flex-1 accent-emerald-500 cursor-pointer"
                    />
                    <input
                      id="dc-ann-progress"
                      type="number"
                      min={0}
                      max={100}
                      value={clampedProgress}
                      onChange={(e) => setProgress(Number(e.target.value))}
                      className="w-16 min-h-[38px] px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-num text-center"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor="dc-ann-genre" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    ประเภท / เอนจิ้น
                  </label>
                  <input
                    id="dc-ann-genre"
                    type="text"
                    maxLength={60}
                    value={genre}
                    onChange={(e) => setGenre(e.target.value)}
                    placeholder={announceType === 'version_update' ? 'ประกาศโปรเจกต์' : 'Visual Novel'}
                    className="min-h-[42px] w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="dc-ann-ping" className="flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <BellRing className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>การแจ้งเตือน (Ping)</span>
                  </label>
                  <select
                    id="dc-ann-ping"
                    value={ping}
                    onChange={(e) => setPing(e.target.value === 'everyone' ? 'everyone' : 'none')}
                    className="min-h-[42px] w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  >
                    <option value="none">ไม่แท็ก (ค่าเริ่มต้น)</option>
                    <option value="everyone">แท็ก @everyone</option>
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="dc-ann-note" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  ข้อความรายละเอียด / โน้ตอัปเดต
                </label>
                <textarea
                  id="dc-ann-note"
                  rows={3}
                  maxLength={1000}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="เขียนสรุปความคืบหน้า หรือข้อความแจ้งข่าวให้สมาชิกในเซิร์ฟเวอร์..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-none leading-relaxed"
                />
                {noteWasAutoCleaned && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    ระบบตัดคำนำหน้า &quot;ย้ายจาก Discord:&quot; และลิงก์ URL ดิบออกให้อัตโนมัติในข้อความจริง เพื่อให้การ์ดสะอาดไม่ซ้ำกับปุ่มด้านล่าง
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="dc-ann-cover" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  ลิงก์รูปปก (ต้องเป็น https:// สาธารณะ)
                </label>
                <input
                  id="dc-ann-cover"
                  type="url"
                  value={coverUrl}
                  onChange={(e) => setCoverUrl(e.target.value)}
                  placeholder="https://..."
                  className={`min-h-[42px] w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                    coverWarning
                      ? 'border-amber-500 focus:ring-amber-500/40'
                      : 'border-slate-200 dark:border-slate-700 focus:ring-indigo-500/40'
                  }`}
                />
                {coverWarning && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-1.5 leading-snug">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      Discord Embed รองรับเฉพาะลิงก์รูป https:// สาธารณะครับ (ไม่รองรับ data: หรือ images/...)
                    </span>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="dc-ann-link" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  ลิงก์ดาวน์โหลด / itch.io (ไม่บังคับ)
                </label>
                <input
                  id="dc-ann-link"
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://ben-the-game-translator.itch.io/..."
                  className={`min-h-[42px] w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                    linkWarning
                      ? 'border-amber-500 focus:ring-amber-500/40'
                      : 'border-slate-200 dark:border-slate-700 focus:ring-indigo-500/40'
                  }`}
                />
                {linkWarning && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>ลิงก์ต้องขึ้นต้นด้วย https:// เท่านั้น</span>
                  </p>
                )}
              </div>
            </div>

            {/* Right: Authentic Discord Embed Live Preview */}
            <div className="lg:col-span-6 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  ตัวอย่างโพสต์ (Discord Embed Preview)
                </span>
                <span className="text-[11px] text-slate-400">
                  อัปเดตสดแบบเรียลไทม์
                </span>
              </div>

              {/* Authentic Discord Dark Chat Container */}
              <div className="rounded-2xl bg-[#313338] text-[#DBDEE1] p-3.5 sm:p-4 border border-[#1E1F22] shadow-inner space-y-3 overflow-hidden">
                {/* Bot Message Header */}
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-full overflow-hidden bg-indigo-600 shrink-0 flex items-center justify-center ring-1 ring-white/10">
                    <img
                      src="images/logo.png"
                      alt={DISCORD_BOT_NAME}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center gap-1.5 leading-none">
                      <span className="font-semibold text-[15px] text-white">{DISCORD_BOT_NAME}</span>
                      <span className="px-1.5 py-0.5 rounded bg-[#5865F2] text-white text-[9.5px] font-bold tracking-wide">
                        APP
                      </span>
                      <span className="text-[11px] text-[#949BA4]">วันนี้</span>
                    </div>

                    {ping === 'everyone' && (
                      <div className="text-[13px] leading-snug">
                        <span className="inline-block px-1 py-0.5 rounded bg-[#5865F2]/30 text-[#C9CDFB] font-medium">
                          @everyone
                        </span>
                      </div>
                    )}

                    {/* Embed Card */}
                    <div
                      className="rounded-md bg-[#2B2D31] p-3 sm:p-3.5 space-y-2.5 overflow-hidden max-w-full transition-colors"
                      style={{ borderLeft: `4px solid ${typeMeta.colorHex}` }}
                    >
                      {/* Author */}
                      <div className="text-[12px] font-semibold text-white leading-tight">
                        {DISCORD_BRAND_NAME}
                      </div>

                      {/* Title */}
                      <div className="font-bold text-[15px] text-[#00A8FC] leading-snug break-words">
                        {embedTitle}
                      </div>

                      {/* Description + Clean Progress bar */}
                      <div className="text-[13px] text-[#DBDEE1] leading-relaxed whitespace-pre-line break-words space-y-2.5">
                        {cleanedNote && <p>{cleanedNote}</p>}
                        <div>
                          <div className="font-bold text-white text-[12.5px]">ความคืบหน้า</div>
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <code className="px-1.5 py-0.5 rounded bg-[#1E1F22] text-[#DBDEE1] font-mono text-[13px] tracking-[0.06em] leading-none">
                              {progressBar}
                            </code>
                            <strong className="text-white font-num text-[13px]">{clampedProgress}%</strong>
                          </div>
                        </div>
                      </div>

                      {/* Paired Inline Fields */}
                      <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-1 text-[12.5px]">
                        <div className="min-w-0">
                          <div className="font-bold text-white text-[12px]">📌 สถานะ</div>
                          <div className="text-[#DBDEE1] truncate">{statusMeta.label}</div>
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-white text-[12px]">🏷️ ประเภท</div>
                          <div className="text-[#DBDEE1] truncate">{categoryLabel}</div>
                        </div>
                      </div>

                      {/* Large Cover Image Preview */}
                      {validCoverHttps ? (
                        <div className="rounded-lg overflow-hidden bg-[#1E1F22] aspect-[16/9] mt-1">
                          <img
                            src={trimmedCover}
                            alt={cleanTitle || 'Cover preview'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="rounded-lg border border-dashed border-[#4E5058] bg-[#1E1F22]/70 px-3 py-5 flex flex-col items-center justify-center gap-1 text-[#949BA4] text-[11px] text-center">
                          <ImageIcon className="w-5 h-5 opacity-70" />
                          <span>
                            {coverWarning
                              ? 'ลิงก์รูปต้องขึ้นต้นด้วย https:// จึงจะแสดงใน Discord ได้'
                              : 'ยังไม่ใส่รูปปก (วางลิงก์ https:// เพื่อให้แสดงภาพขนาดใหญ่)'}
                          </span>
                        </div>
                      )}

                      {/* Footer with verified public https BGT logo icon */}
                      <div className="text-[11px] text-[#949BA4] pt-1.5 border-t border-white/5 flex items-center gap-1.5 flex-wrap">
                        {footerIconValid && (
                          <img
                            src="images/logo.png"
                            alt="BGT"
                            className="w-4 h-4 rounded-full object-cover shrink-0 ring-1 ring-white/10"
                          />
                        )}
                        <span>{DISCORD_BRAND_NAME}</span>
                        <span>•</span>
                        <span>วันนี้</span>
                      </div>
                    </div>

                    {/* Simulated Discord Action Row Link Buttons */}
                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <a
                        href={DEFAULT_BGT_PROJECTS_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3.5 py-1.5 rounded bg-[#4E5058] hover:bg-[#6D6F78] text-white text-[12.5px] font-medium transition-colors"
                      >
                        <span aria-hidden="true">🌐</span>
                        <span>เปิดหน้าเว็บ BGT</span>
                        <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
                      </a>
                      {showDownloadButton && (
                        <a
                          href={safeExternalLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-1.5 min-h-[34px] px-3.5 py-1.5 rounded bg-[#4E5058] hover:bg-[#6D6F78] text-white text-[12.5px] font-medium transition-colors"
                        >
                          <span aria-hidden="true">📥</span>
                          <span>หน้าเกม / ดาวน์โหลด</span>
                          <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
                        </a>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/12 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2 leading-relaxed">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {successMsg && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-200 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{successMsg}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 px-4 sm:px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 shrink-0">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center sm:text-left">
            ตรวจสอบตัวอย่างด้านขวาให้เรียบร้อยก่อนกดส่งจริง เพื่อป้องกันการสแปมห้องประกาศครับ
          </p>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              disabled={sending}
              onClick={onClose}
              className="flex-1 sm:flex-none min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50"
            >
              ปิด
            </button>
            <button
              type="button"
              disabled={sending || !cleanTitle || coverWarning || linkWarning}
              onClick={() => void handleSend()}
              className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs sm:text-sm font-bold shadow-lg shadow-indigo-500/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Send className="w-4 h-4 shrink-0" />
              )}
              <span>{sending ? 'กำลังส่งลง Discord...' : 'ส่งจริงลง Discord'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
