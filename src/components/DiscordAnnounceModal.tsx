import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ExternalLink,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Megaphone,
  Palette,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import {
  DEFAULT_BGT_LOGO_URL,
  DEFAULT_BGT_PROJECTS_URL,
  DISCORD_ANNOUNCE_TYPE_META,
  DISCORD_BOT_NAME,
  DISCORD_BRAND_NAME,
  DISCORD_CHANNELS,
  DISCORD_EMBED_COLORS,
  DISCORD_EMBED_STATUS_META,
  buildDefaultDiscordDescription,
  formatDiscordEmbedTitle,
  isPublicHttpsUrl,
  isSnowflakeChannelId,
  normalizeHexColor,
  sendDiscordAnnouncement,
  type DiscordAnnouncePing,
  type DiscordAnnounceType,
  type DiscordChannelPresetKey,
} from '../lib/discordAnnounce';
import { sanitizeSafeHref, validateImageUploadFile } from '../lib/rules';
import type { ProjectStatus } from '../lib/types';

export interface DiscordAnnounceCandidate {
  title: string;
  status: ProjectStatus;
  progress: number;
  note: string;
  coverUrl: string;
  linkUrl: string;
  genre?: string;
  /** Optional pre-exported PNG card data URI (e.g. from ProgressCardExportModal) */
  exportedPngDataUrl?: string;
  defaultChannelKey?: DiscordChannelPresetKey;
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

function getDefaultAnnounceType(status: ProjectStatus, progress: number): DiscordAnnounceType {
  if (status === 'completed' || status === 'released' || status === 'updated') return 'released';
  if (status === 'updating') return 'version_update';
  if (status === 'qc' || status === 'testing' || (status === 'translating' && progress > 0)) {
    return 'progress_update';
  }
  return 'new_project';
}

function getDefaultChannelKey(status: ProjectStatus): DiscordChannelPresetKey {
  if (status === 'updating' || status === 'updated') return 'updates';
  if (status === 'translating' || status === 'qc' || status === 'testing') return 'news';
  return 'news';
}

function getDefaultColorHex(status: ProjectStatus): string {
  if (status === 'released' || status === 'completed' || status === 'updated') return '#14532D';
  if (status === 'updating') return '#7C3AED';
  if (status === 'qc' || status === 'testing') return '#D4AF37';
  return '#38BDF8';
}

export function DiscordAnnounceModal({
  candidate,
  onClose,
  onSuccess,
}: DiscordAnnounceModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [channelKey, setChannelKey] = useState<DiscordChannelPresetKey>('news');
  const [announceType, setAnnounceType] = useState<DiscordAnnounceType>('progress_update');
  const [colorHex, setColorHex] = useState('#38BDF8');
  const [customHexInput, setCustomHexInput] = useState('#38BDF8');
  const [mention, setMention] = useState<DiscordAnnouncePing>('none');

  const [status, setStatus] = useState<ProjectStatus>('translating');
  const [progress, setProgress] = useState(0);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [genre, setGenre] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  const [imageMode, setImageMode] = useState<'cover' | 'png'>('cover');
  const [coverUrl, setCoverUrl] = useState('');
  const [pngDataUrl, setPngDataUrl] = useState('');

  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [postedUrl, setPostedUrl] = useState<string>('');

  useEffect(() => {
    if (!candidate) return;
    const initStatus = candidate.status || 'translating';
    const initProgress = Math.max(0, Math.min(100, Math.round(Number(candidate.progress) || 0)));
    const initType = getDefaultAnnounceType(initStatus, initProgress);
    const statusLabel = (DISCORD_EMBED_STATUS_META[initStatus] || DISCORD_EMBED_STATUS_META.translating).label;
    const initColor = getDefaultColorHex(initStatus);
    const initTitle = formatDiscordEmbedTitle(initType, candidate.title || '');

    setChannelKey(candidate.defaultChannelKey || getDefaultChannelKey(initStatus));
    setAnnounceType(initType);
    setStatus(initStatus);
    setProgress(initProgress);
    setColorHex(initColor);
    setCustomHexInput(initColor);
    setMention('none');
    setTitle(initTitle);
    setDescription(
      buildDefaultDiscordDescription({
        title: candidate.title || '',
        note: candidate.note || '',
        progress: initProgress,
        statusLabel,
        linkUrl: candidate.linkUrl || '',
        bgtUrl: DEFAULT_BGT_PROJECTS_URL,
      })
    );
    setGenre(candidate.genre || '');
    setLinkUrl(candidate.linkUrl || '');
    setCoverUrl(candidate.coverUrl || '');
    setPngDataUrl(candidate.exportedPngDataUrl || '');
    setImageMode(candidate.exportedPngDataUrl ? 'png' : 'cover');
    setSending(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    setPostedUrl('');
  }, [candidate]);

  useEffect(() => {
    if (!candidate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !sending) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [candidate, onClose, sending]);

  if (!candidate) return null;

  const selectedChannel =
    DISCORD_CHANNELS.find((c) => c.key === channelKey) || DISCORD_CHANNELS[0];
  const channelIdValid = isSnowflakeChannelId(selectedChannel.channelId);

  const cleanTitle = title.trim();
  const cleanDescription = description.trim();
  const activeColor = normalizeHexColor(colorHex, '#38BDF8');
  const clampedProgress = Math.max(0, Math.min(100, Math.round(Number(progress) || 0)));
  const statusMeta = DISCORD_EMBED_STATUS_META[status] || DISCORD_EMBED_STATUS_META.translating;
  const footerIconValid = isPublicHttpsUrl(DEFAULT_BGT_LOGO_URL);

  const trimmedCover = coverUrl.trim();
  const validCoverHttps = isPublicHttpsUrl(trimmedCover);
  const coverWarning = imageMode === 'cover' && Boolean(trimmedCover && !validCoverHttps);
  const pngMissing = imageMode === 'png' && !pngDataUrl;

  const trimmedLink = linkUrl.trim();
  const validLinkHttps = isPublicHttpsUrl(trimmedLink);
  const linkWarning = Boolean(trimmedLink && !validLinkHttps);
  const safeExternalLink = sanitizeSafeHref(trimmedLink);
  const showDownloadButton = Boolean(
    safeExternalLink && validLinkHttps && trimmedLink !== DEFAULT_BGT_PROJECTS_URL
  );

  const previewImageSrc = imageMode === 'png' ? pngDataUrl : validCoverHttps ? trimmedCover : '';

  const handleSelectColorPreset = (hex: string) => {
    const normalized = normalizeHexColor(hex, '#38BDF8');
    setColorHex(normalized);
    setCustomHexInput(normalized);
  };

  const handleCustomHexChange = (val: string) => {
    setCustomHexInput(val);
    if (/^#?[0-9a-f]{6}$/i.test(val.trim())) {
      setColorHex(normalizeHexColor(val, '#38BDF8'));
    }
  };

  const handleResetTemplate = () => {
    const type = getDefaultAnnounceType(status, clampedProgress);
    setAnnounceType(type);
    setTitle(formatDiscordEmbedTitle(type, candidate.title || ''));
    setDescription(
      buildDefaultDiscordDescription({
        title: candidate.title || '',
        note: candidate.note || '',
        progress: clampedProgress,
        statusLabel: statusMeta.label,
        linkUrl: trimmedLink,
        bgtUrl: DEFAULT_BGT_PROJECTS_URL,
      })
    );
  };

  const handlePickPng = (file?: File | null) => {
    if (!file) return;
    const check = validateImageUploadFile(file, 4 * 1024 * 1024);
    if (!check.ok) {
      setErrorMsg(check.reason || 'ไฟล์ภาพไม่รองรับ (รองรับ PNG/JPEG/WebP ไม่เกิน 4 MB)');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (result.startsWith('data:image/')) {
        setPngDataUrl(result);
        setImageMode('png');
        setErrorMsg(null);
      }
    };
    reader.readAsDataURL(file);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSend = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setPostedUrl('');

    if (!channelIdValid) {
      setErrorMsg(
        `ห้อง "${selectedChannel.label}" ยังใช้ Placeholder ID (${selectedChannel.channelId}) — กรุณาใส่ Channel ID จริงใน src/lib/discordAnnounce.ts ก่อนครับ`
      );
      return;
    }
    if (!cleanTitle) {
      setErrorMsg('กรุณากรอกหัวข้อก่อนกดส่งครับ');
      return;
    }
    if (coverWarning) {
      setErrorMsg('รูปปกต้องเป็นลิงก์ https:// สาธารณะเท่านั้น (หรือสลับไปโหมดแนบรูป PNG)');
      return;
    }
    if (pngMissing) {
      setErrorMsg('กรุณาเลือกรูปการ์ดความคืบหน้า PNG ก่อนกดส่ง (หรือสลับไปใช้รูปปกเกมเดิม)');
      return;
    }
    if (linkWarning) {
      setErrorMsg('ลิงก์หน้าเกม/ดาวน์โหลดต้องขึ้นต้นด้วย https:// เท่านั้น');
      return;
    }

    setSending(true);
    const res = await sendDiscordAnnouncement({
      type: announceType,
      channelId: selectedChannel.channelId,
      title: cleanTitle,
      description: cleanDescription,
      color: activeColor,
      mention,
      ping: mention,
      status,
      progress: clampedProgress,
      note: candidate.note || '',
      coverUrl: imageMode === 'cover' && validCoverHttps ? trimmedCover : '',
      imageUrl: imageMode === 'cover' && validCoverHttps ? trimmedCover : '',
      imageBase64: imageMode === 'png' ? pngDataUrl : '',
      linkUrl: validLinkHttps ? trimmedLink : '',
      bgtUrl: DEFAULT_BGT_PROJECTS_URL,
      genre: genre.trim(),
    });
    setSending(false);

    if (!res.ok) {
      setErrorMsg(res.error || 'ส่งโพสต์ลง Discord ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง');
      return;
    }

    const msg = res.message || `โพสต์ไปยังห้อง ${selectedChannel.label} สำเร็จแล้ว!`;
    setSuccessMsg(msg);
    setPostedUrl(sanitizeSafeHref(res.messageUrl));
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
        className="w-full max-w-5xl max-h-[92vh] flex flex-col rounded-3xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111A2E] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-4 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-indigo-600 dark:text-indigo-400">
              <Megaphone className="w-3.5 h-3.5 shrink-0" />
              <span>{DISCORD_BOT_NAME} • DISCORD PUBLISHER</span>
            </div>
            <h2
              id="discord-announce-title"
              className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white mt-0.5 leading-snug"
            >
              📣 โพสต์ลง Discord ผ่านบอท {DISCORD_BOT_NAME}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              ตรวจตัวอย่าง Embed ทางขวาก่อนกดยืนยันส่ง — แสดงเฉพาะแอดมินเท่านั้น
            </p>
          </div>
          <button
            type="button"
            disabled={sending}
            onClick={onClose}
            aria-label="ปิดหน้าต่างโพสต์ Discord"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0 disabled:opacity-50"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bgt-scroll p-4 sm:p-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left: Form */}
            <div className="lg:col-span-6 space-y-4">
              {/* Channel Dropdown */}
              <div className="space-y-1.5">
                <label htmlFor="dc-ann-channel" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  เลือกห้องปลายทางในเซิร์ฟเวอร์ BGT
                </label>
                <select
                  id="dc-ann-channel"
                  value={channelKey}
                  onChange={(e) => setChannelKey(e.target.value as DiscordChannelPresetKey)}
                  className="min-h-[42px] w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                >
                  {DISCORD_CHANNELS.map((ch) => (
                    <option key={ch.key} value={ch.key}>
                      {ch.label} {ch.isPlaceholder ? `(รอใส่ ID: ${ch.channelId})` : `(${ch.channelId})`}
                    </option>
                  ))}
                </select>
                {!channelIdValid && (
                  <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-1.5 leading-snug">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>
                      ห้องนี้ยังใช้ placeholder ID ({selectedChannel.channelId}) — ใส่เลข Channel ID จริงใน <code className="font-mono">src/lib/discordAnnounce.ts</code> ก่อนส่งจริงครับ
                    </span>
                  </p>
                )}
              </div>

              {/* Color Presets + Custom Hex */}
              <div className="space-y-1.5">
                <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-200">
                  <Palette className="w-3.5 h-3.5 text-indigo-500" />
                  <span>สีแถบ Embed</span>
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {DISCORD_EMBED_COLORS.map((preset) => {
                    const active = activeColor === preset.hex.toUpperCase();
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectColorPreset(preset.hex)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold transition-all cursor-pointer ${
                          active
                            ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-200 ring-2 ring-indigo-500/20'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-white/30 shrink-0"
                          style={{ backgroundColor: preset.hex }}
                        />
                        <span>{preset.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 pt-0.5">
                  <input
                    type="color"
                    aria-label="เลือกสีแถบ Embed เอง"
                    value={activeColor}
                    onChange={(e) => handleSelectColorPreset(e.target.value)}
                    className="w-10 h-9 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    maxLength={7}
                    value={customHexInput}
                    onChange={(e) => handleCustomHexChange(e.target.value)}
                    placeholder="#D4AF37"
                    className="w-32 min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-mono text-xs uppercase text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                  />
                  <span className="text-[11px] text-slate-400">กรอกรหัสสี Hex เองได้</span>
                </div>
              </div>

              {/* Mention Options + Status */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="flex items-center gap-1 text-xs font-bold text-slate-700 dark:text-slate-200">
                    <BellRing className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>แท็กแจ้งเตือน</span>
                  </label>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'none', label: 'ไม่แท็ก' },
                        { id: 'everyone', label: '@everyone' },
                        { id: 'here', label: '@here' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setMention(opt.id)}
                        className={`min-h-[38px] px-2 py-1.5 rounded-xl border text-[11px] font-bold transition-all cursor-pointer ${
                          mention === opt.id
                            ? opt.id === 'none'
                              ? 'border-slate-500 bg-slate-500/15 text-slate-800 dark:text-white'
                              : 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300 ring-2 ring-amber-500/20'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="dc-ann-status" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                    สถานะ & ความคืบหน้า
                  </label>
                  <div className="flex gap-2">
                    <select
                      id="dc-ann-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as ProjectStatus)}
                      className="flex-1 min-w-0 min-h-[38px] px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                    >
                      {STATUS_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={clampedProgress}
                      onChange={(e) => setProgress(Number(e.target.value))}
                      aria-label="ความคืบหน้าเปอร์เซ็นต์"
                      className="w-16 min-h-[38px] px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-num text-center"
                    />
                  </div>
                </div>
              </div>

              {/* Editable Title & Description */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="dc-ann-title" className="text-xs font-bold text-slate-700 dark:text-slate-200">
                    หัวข้อโพสต์ (Embed Title)
                  </label>
                  <button
                    type="button"
                    onClick={handleResetTemplate}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>ดึงข้อความเริ่มต้นใหม่</span>
                  </button>
                </div>
                <input
                  id="dc-ann-title"
                  type="text"
                  maxLength={256}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="เช่น 📈 อัปเดตความคืบหน้า: The Smoke Room Holiday Specials"
                  className="min-h-[42px] w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="dc-ann-desc" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  ข้อความรายละเอียด (ดึงชื่อเกม / คำอธิบาย / % / ลิงก์ BGT อัตโนมัติ)
                </label>
                <textarea
                  id="dc-ann-desc"
                  rows={5}
                  maxLength={4000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-[13px] text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/40 resize-y leading-relaxed"
                />
              </div>

              {/* Image Attachment Choice */}
              <div className="space-y-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  รูปภาพแนบในโพสต์
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setImageMode('cover')}
                    className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      imageMode === 'cover'
                        ? 'border-indigo-500 bg-indigo-500/12 text-indigo-700 dark:text-indigo-200 ring-2 ring-indigo-500/20'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    🖼️ ใช้รูปปกเกมเดิม
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageMode('png')}
                    className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                      imageMode === 'png'
                        ? 'border-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-200 ring-2 ring-emerald-500/20'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    📸 การ์ดความคืบหน้า PNG
                  </button>
                </div>

                {imageMode === 'cover' ? (
                  <div className="space-y-1">
                    <input
                      type="url"
                      value={coverUrl}
                      onChange={(e) => setCoverUrl(e.target.value)}
                      placeholder="https://img.itch.zone/..."
                      className={`min-h-[40px] w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                        coverWarning
                          ? 'border-amber-500 focus:ring-amber-500/40'
                          : 'border-slate-200 dark:border-slate-700 focus:ring-indigo-500/40'
                      }`}
                    />
                    {coverWarning && (
                      <p className="text-[11px] text-amber-700 dark:text-amber-300 flex items-start gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>ต้องเป็นลิงก์ https:// สาธารณะ หรือสลับไปแนบรูปการ์ด PNG แทนครับ</span>
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(e) => handlePickPng(e.target.files?.[0])}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-dashed border-emerald-500/50 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                      >
                        <ImagePlus className="w-3.5 h-3.5" />
                        <span>{pngDataUrl ? 'เปลี่ยนไฟล์ PNG ที่แนบ' : 'เลือกไฟล์การ์ด PNG ที่ Export'}</span>
                      </button>
                      {pngDataUrl && (
                        <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
                          ✅ พร้อมส่งไฟล์ภาพแนบแล้ว
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="dc-ann-link" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  ลิงก์หน้าเกม / ดาวน์โหลด (ไม่บังคับ)
                </label>
                <input
                  id="dc-ann-link"
                  type="url"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="https://ben-the-game-translator.itch.io/..."
                  className={`min-h-[40px] w-full px-3 py-2 rounded-xl border bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 ${
                    linkWarning
                      ? 'border-amber-500 focus:ring-amber-500/40'
                      : 'border-slate-200 dark:border-slate-700 focus:ring-indigo-500/40'
                  }`}
                />
              </div>
            </div>

            {/* Right: Authentic Discord Live Preview */}
            <div className="lg:col-span-6 space-y-2.5 lg:sticky lg:top-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  Live Preview • {selectedChannel.label}
                </span>
                <span className="text-[11px] text-slate-400 font-mono">
                  {activeColor}
                </span>
              </div>

              <div className="rounded-2xl bg-[#313338] text-[#DBDEE1] p-3.5 sm:p-4 border border-[#1E1F22] shadow-inner space-y-3 overflow-hidden">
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

                    {mention !== 'none' && (
                      <div className="text-[13px] leading-snug">
                        <span className="inline-block px-1.5 py-0.5 rounded bg-[#5865F2]/30 text-[#C9CDFB] font-medium">
                          @{mention}
                        </span>
                      </div>
                    )}

                    {/* Embed */}
                    <div
                      className="rounded-md bg-[#2B2D31] p-3 sm:p-3.5 space-y-2.5 overflow-hidden max-w-full transition-colors"
                      style={{ borderLeft: `4px solid ${activeColor}` }}
                    >
                      <div className="text-[12px] font-semibold text-white leading-tight">
                        {DISCORD_BRAND_NAME}
                      </div>

                      <div className="font-bold text-[15px] text-[#00A8FC] leading-snug break-words">
                        {cleanTitle || 'หัวข้อประกาศ'}
                      </div>

                      {cleanDescription && (
                        <div className="text-[13px] text-[#DBDEE1] leading-relaxed whitespace-pre-line break-words">
                          {cleanDescription}
                        </div>
                      )}

                      {previewImageSrc ? (
                        <div className="rounded-lg overflow-hidden bg-[#1E1F22] aspect-[16/9] mt-1">
                          <img
                            src={previewImageSrc}
                            alt={cleanTitle || 'Preview'}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="rounded-lg border border-dashed border-[#4E5058] bg-[#1E1F22]/70 px-3 py-5 flex flex-col items-center justify-center gap-1 text-[#949BA4] text-[11px] text-center">
                          <ImageIcon className="w-5 h-5 opacity-70" />
                          <span>
                            {imageMode === 'png'
                              ? 'ยังไม่ได้เลือกไฟล์การ์ด PNG — กด "เลือกไฟล์การ์ด PNG" ด้านซ้าย'
                              : 'ยังไม่ใส่รูปปก (หรือสลับไปโหมดการ์ด PNG)'}
                          </span>
                        </div>
                      )}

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

                    {/* Discord Link Buttons */}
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
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/12 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                  {postedUrl && (
                    <a
                      href={postedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold"
                    >
                      <span>เปิดดูข้อความใน Discord</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-2.5 px-4 sm:px-6 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 shrink-0">
          <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center sm:text-left">
            ระบบจะส่งผ่านเซิร์ฟเวอร์ฝั่งหลังบ้านอย่างปลอดภัย (ไม่เปิดเผย API Secret บนเบราว์เซอร์)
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
              disabled={sending || !cleanTitle || !channelIdValid || coverWarning || pngMissing || linkWarning}
              onClick={() => void handleSend()}
              className="flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs sm:text-sm font-bold shadow-lg shadow-indigo-500/25 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Send className="w-4 h-4 shrink-0" />
              )}
              <span>{sending ? 'กำลังส่งผ่าน BGT-Core...' : '📣 ส่งจริงลง Discord'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
