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
  Sparkles,
  Target,
  Trophy,
  X,
} from 'lucide-react';
import {
  DEFAULT_BGT_HOME_URL,
  DEFAULT_BGT_LOGO_URL,
  DEFAULT_BGT_PROJECTS_URL,
  DISCORD_ANNOUNCE_TYPE_META,
  DISCORD_BOT_NAME,
  DISCORD_BRAND_NAME,
  DISCORD_CHANNELS,
  DISCORD_EMBED_COLORS,
  DISCORD_EMBED_STATUS_META,
  buildDefaultDiscordDescription,
  buildDiscordProgressBar,
  buildNewsDiscordDescription,
  cleanDiscordNote,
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
  bgtUrl?: string;
  genre?: string;
  version?: string;
  /** Optional pre-exported PNG card data URI (e.g. from ProgressCardExportModal) */
  exportedPngDataUrl?: string;
  defaultChannelKey?: DiscordChannelPresetKey;
  defaultAnnounceType?: DiscordAnnounceType;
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
  if (
    status === 'completed' ||
    status === 'released' ||
    status === 'updated' ||
    progress >= 100
  ) {
    return 'released';
  }
  if (status === 'updating') return 'version_update';
  if (status === 'qc' || status === 'testing' || (status === 'translating' && progress > 0)) {
    return 'progress_update';
  }
  return 'new_project';
}

function getDefaultChannelKey(status: ProjectStatus): DiscordChannelPresetKey {
  const preferred: DiscordChannelPresetKey =
    status === 'updating' || status === 'updated' ? 'updates' : 'news';
  const preset = DISCORD_CHANNELS.find((c) => c.key === preferred);
  if (preset && isSnowflakeChannelId(preset.channelId)) return preset.key;
  const firstValid = DISCORD_CHANNELS.find((c) => isSnowflakeChannelId(c.channelId));
  return firstValid ? firstValid.key : 'news';
}

function getDefaultColorHex(
  status: ProjectStatus,
  progress = 0,
  announceType?: DiscordAnnounceType
): string {
  if (announceType === 'news') return '#10B981';
  if (announceType === 'next_project') return '#7C3AED';
  if (announceType === 'version_update') return '#7C3AED';
  if (
    announceType === 'released' ||
    status === 'released' ||
    status === 'completed' ||
    status === 'updated' ||
    progress >= 100
  ) {
    return '#D4AF37';
  }
  if (status === 'updating') return '#7C3AED';
  if (announceType === 'progress_update' || status === 'qc' || status === 'testing') return '#D4AF37';
  return '#38BDF8';
}

const ANNOUNCE_TYPE_ORDER: readonly DiscordAnnounceType[] = [
  'news',
  'next_project',
  'new_project',
  'progress_update',
  'version_update',
  'released',
];

function buildNextProjectDescription(opts: {
  title: string;
  note?: string;
  progress: number;
  statusLabel: string;
  linkUrl?: string;
  bgtUrl?: string;
}): string {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(opts.progress) || 0)));
  const cleanedNote = cleanDiscordNote(opts.note || '');
  const parts: string[] = [
    `🎯 **ประกาศโปรเจกต์ต่อไป!**\nเตรียมพบกับโปรเจกต์แปลไทยเรื่องถัดไป **${opts.title.trim() || 'เกม'}**`,
  ];

  if (cleanedNote) {
    parts.push(cleanedNote);
  }

  if (clamped > 0) {
    const progressBar = buildDiscordProgressBar(clamped);
    parts.push(`**สถานะ:** ${opts.statusLabel}\n**ความคืบหน้า:** \`${progressBar}\` **${clamped}%**`);
  } else {
    parts.push(`**สถานะ:** ${opts.statusLabel}`);
  }

  const targetLink = isPublicHttpsUrl(opts.bgtUrl || '')
    ? String(opts.bgtUrl).trim()
    : DEFAULT_BGT_PROJECTS_URL;
  parts.push(`🌐 ติดตามข่าวสารและความคืบหน้าได้ที่: ${targetLink}`);

  if (isPublicHttpsUrl(opts.linkUrl || '') && opts.linkUrl !== targetLink) {
    parts.push(`🔗 ลิงก์เกม / รายละเอียด: ${String(opts.linkUrl).trim()}`);
  }

  return parts.join('\n\n').slice(0, 3800);
}

function buildCelebrationDescription(opts: {
  title: string;
  note?: string;
  progress: number;
  statusLabel: string;
  linkUrl?: string;
  bgtUrl?: string;
}): string {
  const clamped = Math.max(0, Math.min(100, Math.round(Number(opts.progress) || 0)));
  const base = buildDefaultDiscordDescription(opts);
  if (clamped < 100) return base;
  return `🎉 **ยินดีด้วย! โปรเจกต์แปลไทย "${opts.title.trim() || 'เกม'}" เสร็จสมบูรณ์ 100% แล้ว!**\n\n${base}`;
}

function pickDescriptionBuilder(type: DiscordAnnounceType) {
  if (type === 'news') return buildNewsDiscordDescription;
  if (type === 'next_project') return buildNextProjectDescription;
  if (type === 'released') return buildCelebrationDescription;
  return buildDefaultDiscordDescription;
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
  const [progressText, setProgressText] = useState('0');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [isTextEdited, setIsTextEdited] = useState(false);
  const [syncPending, setSyncPending] = useState(false);
  const [genre, setGenre] = useState('');
  const [version, setVersion] = useState('');
  const [bgtUrl, setBgtUrl] = useState(DEFAULT_BGT_PROJECTS_URL);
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
    const rawProgress = Math.max(0, Math.min(100, Math.round(Number(candidate.progress) || 0)));
    const initProgress =
      (initStatus === 'completed' || initStatus === 'released' || initStatus === 'updated') &&
      rawProgress === 0
        ? 100
        : rawProgress;
    const initType = candidate.defaultAnnounceType || getDefaultAnnounceType(initStatus, initProgress);
    const effectiveStatus =
      initType === 'next_project' &&
      (initStatus === 'completed' || initStatus === 'released' || initStatus === 'updated')
        ? 'translating'
        : initStatus;
    const effectiveProgress =
      initType === 'next_project' && effectiveStatus !== initStatus && initProgress >= 100
        ? 0
        : initProgress;
    const statusLabel = (DISCORD_EMBED_STATUS_META[effectiveStatus] || DISCORD_EMBED_STATUS_META.translating).label;
    const initColor = getDefaultColorHex(effectiveStatus, effectiveProgress, initType);
    const initVersion = String(candidate.version || '').trim().slice(0, 32);
    const initBgtUrl =
      candidate.bgtUrl && isPublicHttpsUrl(candidate.bgtUrl)
        ? candidate.bgtUrl.trim()
        : initType === 'news'
          ? DEFAULT_BGT_HOME_URL
          : DEFAULT_BGT_PROJECTS_URL;
    const initTitle =
      initType === 'news'
        ? `${DISCORD_ANNOUNCE_TYPE_META.news.titlePrefix}: ${(candidate.title || '').trim() || 'ข่าวสารจากทีมแปล BGT'}`.slice(0, 256)
        : formatDiscordEmbedTitle(initType, candidate.title || '', initVersion);
    const resolvedChannelKey =
      candidate.defaultChannelKey &&
      isSnowflakeChannelId(
        DISCORD_CHANNELS.find((c) => c.key === candidate.defaultChannelKey)?.channelId
      )
        ? candidate.defaultChannelKey
        : getDefaultChannelKey(effectiveStatus);

    setChannelKey(resolvedChannelKey);
    setAnnounceType(initType);
    setStatus(effectiveStatus);
    setProgress(effectiveProgress);
    setProgressText(String(effectiveProgress));
    setColorHex(initColor);
    setCustomHexInput(initColor);
    setMention('none');
    setTitle(initTitle);
    const builder = pickDescriptionBuilder(initType);
    setDescription(
      builder({
        title: candidate.title || '',
        note: candidate.note || '',
        progress: effectiveProgress,
        statusLabel,
        linkUrl: candidate.linkUrl || '',
        bgtUrl: initBgtUrl,
      })
    );
    setIsTextEdited(false);
    setSyncPending(false);
    setGenre(candidate.genre || '');
    setVersion(initVersion);
    setBgtUrl(initBgtUrl);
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
      if (e.key === 'Escape' && !sending) {
        e.stopPropagation();
        onClose();
      }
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

  const activeBgtUrl = isPublicHttpsUrl(bgtUrl) ? bgtUrl.trim() : DEFAULT_BGT_PROJECTS_URL;
  const trimmedLink = linkUrl.trim();
  const validLinkHttps = isPublicHttpsUrl(trimmedLink);
  const linkWarning = Boolean(trimmedLink && !validLinkHttps);
  const safeExternalLink = sanitizeSafeHref(trimmedLink);
  const showDownloadButton = Boolean(
    safeExternalLink && validLinkHttps && trimmedLink !== activeBgtUrl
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

  const isNewsMode = announceType === 'news';
  const isNextProjectMode = announceType === 'next_project';
  const isCelebrationMode =
    !isNewsMode &&
    !isNextProjectMode &&
    announceType !== 'version_update' &&
    (announceType === 'released' ||
      clampedProgress >= 100 ||
      status === 'completed' ||
      status === 'released' ||
      status === 'updated');

  const applyTemplateSync = (
    nextType: DiscordAnnounceType,
    nextStatus: ProjectStatus,
    nextProgress: number
  ) => {
    const nextMeta = DISCORD_EMBED_STATUS_META[nextStatus] || DISCORD_EMBED_STATUS_META.translating;
    const nextColor = getDefaultColorHex(nextStatus, nextProgress, nextType);
    const nextBgtUrl =
      candidate.bgtUrl && isPublicHttpsUrl(candidate.bgtUrl)
        ? candidate.bgtUrl.trim()
        : nextType === 'news'
          ? DEFAULT_BGT_HOME_URL
          : DEFAULT_BGT_PROJECTS_URL;
    setAnnounceType(nextType);
    setColorHex(nextColor);
    setCustomHexInput(nextColor);
    setBgtUrl(nextBgtUrl);
    setTitle(
      nextType === 'news'
        ? `${DISCORD_ANNOUNCE_TYPE_META.news.titlePrefix}: ${(candidate.title || '').trim() || 'ข่าวสารจากทีมแปล BGT'}`.slice(0, 256)
        : formatDiscordEmbedTitle(nextType, candidate.title || '', version)
    );
    const builder = pickDescriptionBuilder(nextType);
    setDescription(
      builder({
        title: candidate.title || '',
        note: candidate.note || '',
        progress: nextProgress,
        statusLabel: nextMeta.label,
        linkUrl: trimmedLink,
        bgtUrl: nextBgtUrl,
      })
    );
    setIsTextEdited(false);
    setSyncPending(false);
  };

  const handleSelectAnnounceType = (nextType: DiscordAnnounceType) => {
    let nextStatus = status;
    let nextProgress = clampedProgress;
    if (nextType === 'released') {
      if (status !== 'completed' && status !== 'released' && status !== 'updated') {
        nextStatus = 'released';
        setStatus(nextStatus);
      }
      if (nextProgress < 100) {
        nextProgress = 100;
        setProgress(100);
        setProgressText('100');
      }
    } else if (nextType === 'next_project') {
      if (status === 'completed' || status === 'released' || status === 'updated') {
        nextStatus = 'translating';
        setStatus(nextStatus);
        if (nextProgress >= 100) {
          nextProgress = 0;
          setProgress(0);
          setProgressText('0');
        }
      }
    } else if (nextType === 'new_project' && status === 'released') {
      nextStatus = 'translating';
      setStatus(nextStatus);
    } else if (nextType === 'version_update' && status !== 'updating' && status !== 'updated') {
      nextStatus = 'updating';
      setStatus(nextStatus);
    }
    applyTemplateSync(nextType, nextStatus, nextProgress);
  };

  const handleStatusChange = (nextStatus: ProjectStatus) => {
    setStatus(nextStatus);
    const shouldComplete =
      nextStatus === 'completed' || nextStatus === 'released' || nextStatus === 'updated';
    const nextProgress = shouldComplete && clampedProgress < 100 ? 100 : clampedProgress;
    if (nextProgress !== clampedProgress) {
      setProgress(nextProgress);
      setProgressText(String(nextProgress));
    }
    const nextType =
      announceType === 'next_project' && !shouldComplete
        ? 'next_project'
        : getDefaultAnnounceType(nextStatus, nextProgress);
    if (!isTextEdited) {
      applyTemplateSync(nextType, nextStatus, nextProgress);
    } else {
      setAnnounceType(nextType);
      setSyncPending(true);
    }
  };

  const handleProgressTextChange = (raw: string) => {
    const cleaned = raw.replace(/[^\d]/g, '').slice(0, 3);
    setProgressText(cleaned);
    if (cleaned === '') return;
    const parsed = Math.max(0, Math.min(100, parseInt(cleaned, 10) || 0));
    setProgress(parsed);
    const nextType =
      announceType === 'next_project' && parsed < 100
        ? 'next_project'
        : getDefaultAnnounceType(status, parsed);
    if (!isTextEdited) {
      applyTemplateSync(nextType, status, parsed);
    } else {
      setSyncPending(true);
    }
  };

  const handleProgressBlur = () => {
    const parsed = progressText === '' ? 0 : Math.max(0, Math.min(100, parseInt(progressText, 10) || 0));
    setProgress(parsed);
    setProgressText(String(parsed));
  };

  const handleResetTemplate = () => {
    if (announceType === 'news') {
      applyTemplateSync('news', status, clampedProgress);
      return;
    }
    const shouldComplete =
      status === 'completed' || status === 'released' || status === 'updated' || clampedProgress >= 100;
    const type =
      announceType === 'next_project' && !shouldComplete
        ? 'next_project'
        : announceType === 'version_update'
          ? 'version_update'
          : getDefaultAnnounceType(status, clampedProgress);
    applyTemplateSync(type, status, clampedProgress);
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
      bgtUrl: activeBgtUrl,
      genre: genre.trim(),
      version: version.trim() || undefined,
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
      className="fixed inset-0 z-[96] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/78 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="discord-announce-title"
      onClick={() => {
        if (!sending) onClose();
      }}
    >
      <div
        className={`w-full max-w-5xl max-h-[92vh] flex flex-col rounded-3xl border bg-white dark:bg-[#111A2E] shadow-2xl overflow-hidden ${
          isCelebrationMode
            ? 'border-amber-400/55 shadow-amber-500/15'
            : isNextProjectMode
              ? 'border-violet-400/55 shadow-violet-500/15'
              : isNewsMode
                ? 'border-emerald-400/55 shadow-emerald-500/15'
                : 'border-slate-200 dark:border-slate-700/80'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {isCelebrationMode && (
          <div
            className="relative h-1.5 w-full shrink-0 overflow-hidden bgt-gold-sheen"
            style={{
              background: 'linear-gradient(90deg, #D4AF37 0%, #FDE047 45%, #10B981 100%)',
            }}
          />
        )}
        {isNextProjectMode && (
          <div
            className="relative h-1.5 w-full shrink-0"
            style={{
              background: 'linear-gradient(90deg, #7C3AED 0%, #38BDF8 100%)',
            }}
          />
        )}
        {isNewsMode && (
          <div
            className="relative h-1.5 w-full shrink-0"
            style={{
              background: 'linear-gradient(90deg, #10B981 0%, #38BDF8 100%)',
            }}
          />
        )}

        {/* Header */}
        <div
          className={`flex items-start justify-between gap-3 px-4 sm:px-6 py-4 border-b shrink-0 ${
            isCelebrationMode
              ? 'border-amber-400/25 bg-gradient-to-r from-amber-500/10 via-transparent to-emerald-500/10'
              : isNextProjectMode
                ? 'border-violet-400/25 bg-gradient-to-r from-violet-500/10 via-transparent to-sky-500/10'
                : isNewsMode
                  ? 'border-emerald-400/25 bg-gradient-to-r from-emerald-500/10 via-transparent to-sky-500/10'
                  : 'border-slate-100 dark:border-slate-800'
          }`}
        >
          <div className="min-w-0">
            <div
              className={`inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide ${
                isCelebrationMode
                  ? 'text-amber-600 dark:text-amber-300'
                  : isNextProjectMode
                    ? 'text-violet-600 dark:text-violet-300'
                    : isNewsMode
                      ? 'text-emerald-600 dark:text-emerald-300'
                      : 'text-indigo-600 dark:text-indigo-400'
              }`}
            >
              {isCelebrationMode ? (
                <Trophy className="w-3.5 h-3.5 shrink-0" />
              ) : isNextProjectMode ? (
                <Target className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Megaphone className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {DISCORD_BOT_NAME} •{' '}
                {isCelebrationMode
                  ? 'CELEBRATION PUBLISHER 100%'
                  : isNextProjectMode
                    ? 'NEXT PROJECT PUBLISHER'
                    : isNewsMode
                      ? 'NEWS & UPDATES PUBLISHER'
                      : 'DISCORD PUBLISHER'}
              </span>
            </div>
            <h2
              id="discord-announce-title"
              className="font-display font-bold text-lg sm:text-xl text-slate-900 dark:text-white mt-0.5 leading-snug"
            >
              {isCelebrationMode
                ? `🎉 ประกาศฉลองโปรเจกต์ 100% ลง Discord ผ่าน ${DISCORD_BOT_NAME}`
                : isNextProjectMode
                  ? `🎯 ประกาศโปรเจกต์ต่อไปลง Discord ผ่าน ${DISCORD_BOT_NAME}`
                  : isNewsMode
                    ? `📰 ประกาศข่าวสารลง Discord ผ่าน ${DISCORD_BOT_NAME}`
                    : `📣 โพสต์ลง Discord ผ่านบอท ${DISCORD_BOT_NAME}`}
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
              {/* Quick Announce Type Presets */}
              <div className="space-y-1.5">
                <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                  รูปแบบประกาศ (กดเพื่อซิงก์หัวข้อ สี และข้อความอัตโนมัติ)
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                  {ANNOUNCE_TYPE_ORDER.map((typeKey) => {
                    const meta = DISCORD_ANNOUNCE_TYPE_META[typeKey];
                    const active = announceType === typeKey;
                    const isReleaseTab = typeKey === 'released';
                    const isNextTab = typeKey === 'next_project';
                    const isNewsTab = typeKey === 'news';
                    return (
                      <button
                        key={typeKey}
                        type="button"
                        onClick={() => handleSelectAnnounceType(typeKey)}
                        className={`min-h-[40px] px-1.5 py-1.5 rounded-xl border text-[10.5px] font-bold transition-all cursor-pointer leading-tight ${
                          active
                            ? isReleaseTab
                              ? 'border-amber-400 bg-gradient-to-br from-amber-500/20 to-emerald-500/15 text-amber-800 dark:text-amber-200 ring-2 ring-amber-400/25'
                              : isNextTab
                                ? 'border-violet-400 bg-gradient-to-br from-violet-500/20 to-sky-500/15 text-violet-800 dark:text-violet-200 ring-2 ring-violet-400/25'
                                : isNewsTab
                                  ? 'border-emerald-500 bg-gradient-to-br from-emerald-500/20 to-teal-500/15 text-emerald-800 dark:text-emerald-200 ring-2 ring-emerald-500/25'
                                  : 'border-indigo-500 bg-indigo-500/15 text-indigo-700 dark:text-indigo-200 ring-2 ring-indigo-500/20'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <span className="block text-xs leading-none mb-0.5">{meta.emoji}</span>
                        <span className="block truncate">
                          {typeKey === 'news'
                            ? 'ข่าวสาร'
                            : typeKey === 'next_project'
                              ? 'โปรเจกต์ต่อไป'
                              : typeKey === 'new_project'
                                ? 'เริ่มโปรเจกต์'
                                : typeKey === 'progress_update'
                                  ? 'ความคืบหน้า'
                                  : typeKey === 'version_update'
                                    ? 'อัปเดตเวอร์ชัน'
                                    : 'ฉลอง 100%'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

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

                {!isNewsMode ? (
                  <div className="space-y-1.5">
                    <label htmlFor="dc-ann-status" className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      สถานะ & ความคืบหน้า
                    </label>
                    <div className="flex gap-1.5">
                      <select
                        id="dc-ann-status"
                        value={status}
                        onChange={(e) => handleStatusChange(e.target.value as ProjectStatus)}
                        className="flex-1 min-w-0 min-h-[38px] px-2 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={progressText}
                        onChange={(e) => handleProgressTextChange(e.target.value)}
                        onBlur={handleProgressBlur}
                        aria-label="ความคืบหน้าเปอร์เซ็นต์"
                        className="w-14 min-h-[38px] px-1.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-num text-center"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          setProgress(100);
                          setProgressText('100');
                          if (!isTextEdited) {
                            applyTemplateSync('released', status === 'updating' ? 'updated' : 'released', 100);
                          } else {
                            setSyncPending(true);
                          }
                        }}
                        title="ตั้งเป็น 100%"
                        className="min-h-[38px] px-2 rounded-xl border border-amber-400/50 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10.5px] font-bold font-num cursor-pointer shrink-0"
                      >
                        100%
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <span className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                      หมวดหมู่ประกาศ
                    </span>
                    <input
                      type="text"
                      maxLength={60}
                      value={genre}
                      onChange={(e) => setGenre(e.target.value)}
                      placeholder="เช่น ข่าวสารทีมแปล"
                      className="min-h-[38px] w-full px-2.5 py-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/8 dark:bg-emerald-950/30 text-xs font-semibold text-emerald-800 dark:text-emerald-200"
                    />
                  </div>
                )}
              </div>

              {syncPending && (
                <div className="rounded-xl border border-amber-400/45 bg-amber-500/12 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-800 dark:text-amber-200">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span>คุณแก้ไขสถานะหรือ % แล้ว แต่ข้อความเดิมยังไม่ได้อัปเดตตาม</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleResetTemplate}
                    className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer shrink-0"
                  >
                    ซิงก์หัวข้อ & สีตามสถานะใหม่
                  </button>
                </div>
              )}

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
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setIsTextEdited(true);
                  }}
                  placeholder="เช่น 🎉 พร้อมเล่นแล้ว: The Smoke Room Holiday Specials"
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
                  onChange={(e) => {
                    setDescription(e.target.value);
                    setIsTextEdited(true);
                  }}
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

              {isCelebrationMode && (
                <div className="rounded-xl border border-amber-400/40 bg-gradient-to-r from-amber-500/12 to-emerald-500/12 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200 flex items-center gap-2">
                  <Trophy className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300 shrink-0" />
                  <span>โหมดฉลอง 100% — แถบสีทองแชมเปญและข้อความพร้อมโพสต์ให้สมาชิกเห็นทันที</span>
                </div>
              )}

              {isNextProjectMode && (
                <div className="rounded-xl border border-violet-400/40 bg-gradient-to-r from-violet-500/12 to-sky-500/12 px-3 py-2 text-[11px] text-violet-800 dark:text-violet-200 flex items-center gap-2">
                  <Target className="w-3.5 h-3.5 text-violet-500 dark:text-violet-300 shrink-0" />
                  <span>โหมดโปรเจกต์ต่อไป — แจ้งเกมถัดไปพร้อมสถานะและภาพโปรเจกต์ที่เลือกให้สมาชิกทันที</span>
                </div>
              )}

              <div
                className={`rounded-2xl bg-[#313338] text-[#DBDEE1] p-3.5 sm:p-4 border shadow-inner space-y-3 overflow-hidden ${
                  isCelebrationMode
                    ? 'border-amber-400/45 ring-1 ring-amber-400/20'
                    : isNextProjectMode
                      ? 'border-violet-400/45 ring-1 ring-violet-400/20'
                      : 'border-[#1E1F22]'
                }`}
              >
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
                        href={activeBgtUrl}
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
              className={`flex-1 sm:flex-none min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl text-xs sm:text-sm font-bold shadow-lg cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap transition-colors ${
                isCelebrationMode
                  ? 'bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-slate-950 shadow-amber-500/20'
                  : isNextProjectMode
                    ? 'bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white shadow-violet-500/25'
                    : isNewsMode
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white shadow-emerald-500/25'
                      : 'bg-[#5865F2] hover:bg-[#4752C4] text-white shadow-indigo-500/25'
              }`}
            >
              {sending ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Send className="w-4 h-4 shrink-0" />
              )}
              <span>
                {sending
                  ? 'กำลังส่งผ่าน BGT-Core...'
                  : isCelebrationMode
                    ? '🎉 ส่งประกาศฉลองลง Discord'
                    : isNextProjectMode
                      ? '🎯 ส่งประกาศโปรเจกต์ต่อไป'
                      : isNewsMode
                        ? '📰 ส่งข่าวสารลง Discord'
                        : '📣 ส่งจริงลง Discord'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
