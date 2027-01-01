import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AppWindow,
  ArrowLeft,
  ArrowUp,
  ArrowUpDown,
  BookOpen,
  Camera,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Flag,
  FlaskConical,
  Gamepad2,
  Image as ImageIcon,
  ListChecks,
  Lock,
  Megaphone,
  PartyPopper,
  Pencil,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Save,
  Search,
  Settings2,
  ShieldCheck,
  Skull,
  Sparkles,
  Star,
  Target,
  Trash2,
  Trophy,
  Unlock,
  Upload,
  UserCircle2,
  Users,
  Volume2,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { GAMES_LIST, LEGACY_ITCH_EVAL_GAMES, PROJECT_STATUS_META } from '../lib/constants';
import {
  DiscordAnnounceModal,
  type DiscordAnnounceCandidate,
} from './DiscordAnnounceModal';
import {
  buildTeamPostAnnounceCandidate,
  type DiscordAnnounceType,
} from '../lib/discordAnnounce';
import {
  ProjectCompleteModal,
  isProjectCompleteOrReleased,
} from './ProjectCompleteModal';
import { ProgressCardExportModal } from './ProgressCardExportModal';
import {
  ACTIVE_QUIZ_MODES,
  DEFAULT_CHARACTER_POOL,
  DEFAULT_GAME_POOL,
  DEFAULT_QUIZ_QUESTIONS,
  HINT_MAX_CHARS,
  QUIZ_ANSWER_TYPE_META,
  QUIZ_CHARACTER_TIER_META,
  QUIZ_DIFFICULTY_META,
  QUIZ_MODE_META,
  QUIZ_PROMPT_PRESETS,
  QUIZ_REPORT_REASON_META,
  formatCharLabel,
  formatGameLabel,
  getCentralBaseScoreForMode,
  getGameById,
  getQuestionHintsList,
  normalizeQuizMode,
  parseAnswerPoolText,
  parseHintsText,
  parseQuizBackupJson,
  sanitizeSafeAudioSrc,
  serializeQuizBackup,
  validateAudioUploadFile,
  type CgRevealStyle,
  type QuizAnswerType,
  type QuizCharacterItem,
  type QuizCharacterTier,
  type QuizDifficulty,
  type QuizGameItem,
  type QuizMode,
} from '../lib/quiz';
import { slugifyGameId } from '../lib/quizDatabase';
import {
  isDiscordCdnUrlExpired,
  isExpiringDiscordCdnUrl,
  isVerifiedVoteAdmin,
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
  validateImageUploadFile,
} from '../lib/rules';
import {
  isExternalImageUploadConfigured,
  sanitizeExternalImageUrl,
  uploadExternalImage,
} from '../lib/imageUpload';
import {
  formatPostDateTime,
  getPostCategoryMeta,
  getPostTimestamp,
  isPostMeaningfullyEdited,
  POST_CATEGORY_ORDER,
  resolvePostCategory,
  sortCommunityPosts,
  type PostCategoryFilter,
  type PostSortOrder,
} from '../lib/communityPosts';
import type { CommunityPostCategory, ProjectStatus, TranslationProject } from '../lib/types';
import { FirebaseAdminLinkCard } from './FirebaseAdminLinkCard';
import { SmartImage } from './SmartImage';
import { AdminSlipReviewPanel } from './AdminSlipReviewPanel';
import { SupporterAdminForm } from './SupporterAdminForm';

function compressAdminImg(file: File, maxDim = 960, quality = 0.8): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const keepAlpha = file.type === 'image/png' || file.type === 'image/webp';
        resolve(
          keepAlpha
            ? canvas.toDataURL('image/webp', quality)
            : canvas.toDataURL('image/jpeg', quality)
        );
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function ImageField({
  label,
  value,
  onChange,
  showToast,
  externalOnly = false,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  showToast: (msg: string) => void;
  externalOnly?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const externalReady = isExternalImageUploadConfigured();

  const handleUpload = async (file?: File | null) => {
    if (!file) return;
    if (externalOnly) {
      const res = await uploadExternalImage(file);
      if (!res.ok || !res.url) {
        showToast(`⚠️ ${res.reason || 'อัปโหลดรูปไม่สำเร็จ'}`);
        return;
      }
      onChange(res.url);
      showToast('✅ อัปโหลดรูปขึ้นโฮสต์ภายนอกเรียบร้อย กดบันทึกได้เลย');
      return;
    }
    const check = validateImageUploadFile(file);
    if (!check.ok) {
      showToast(`⚠️ ${check.reason}`);
      return;
    }
    try {
      const dataUrl = await compressAdminImg(file);
      onChange(dataUrl);
      showToast('อัปโหลดภาพเรียบร้อยแล้ว กดบันทึกเพื่อนำไปแสดงผล');
    } catch {
      showToast('ไม่สามารถอ่านไฟล์ภาพได้');
    }
  };

  const showUploadButton = !externalOnly || externalReady;
  const previewSrc = externalOnly ? sanitizeExternalImageUrl(value) : sanitizeSafeImageSrc(value);

  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</label>
      <div className="flex gap-2">
        <input
          value={value.startsWith('data:image/') ? '' : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={
            value.startsWith('data:image/')
              ? externalOnly
                ? 'รูปเดิมเป็น Base64 — วางลิงก์ https:// ใหม่เพื่อเปลี่ยน'
                : 'อัปโหลดรูปภาพแล้ว (วางลิงก์ใหม่เพื่อเปลี่ยน)'
              : externalOnly
                ? 'https://... (ImgBB / Cloudflare R2)'
                : 'https://... หรือ images/...'
          }
          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
        />
        {showUploadButton && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => handleUpload(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{externalOnly ? 'อัปโหลด R2/ImgBB' : 'อัปโหลด'}</span>
            </button>
          </>
        )}
      </div>
      {isExpiringDiscordCdnUrl(value) && (
        <p className="text-[11px] font-medium text-amber-700 dark:text-amber-300 bg-amber-500/10 border border-amber-500/35 rounded-lg px-2.5 py-1.5 flex items-start gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <span>
            {isDiscordCdnUrlExpired(value)
              ? 'ลิงก์รูปจาก Discord นี้หมดอายุแล้ว (โหลดไม่ขึ้น) — กรุณาเปลี่ยนเป็นลิงก์ถาวร เช่น รูปปกจาก itch.io, วางไฟล์ใน images/ หรืออัปโหลดรูปใหม่ครับ'
              : 'ลิงก์รูปจาก Discord เป็นลิงก์ชั่วคราว (หมดอายุใน ~24 ชม.) — แนะนำให้เปลี่ยนเป็นลิงก์ถาวร เช่น รูปปกจาก itch.io, images/ หรืออัปโหลดรูปใหม่ครับ'}
          </span>
        </p>
      )}
      {externalOnly && !externalReady && (
        <p className="text-[10px] text-slate-400">
          โหมดไม่เก็บ Base64 — วางลิงก์รูป https:// จาก ImgBB หรือ Cloudflare R2 (ตั้งค่า VITE_IMAGE_UPLOAD_ENDPOINT เพื่อเปิดปุ่มอัปโหลด)
        </p>
      )}
      {previewSrc && (
        <div className="relative w-32 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
          <SmartImage src={previewSrc} alt={label} className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="ลบรูปภาพ"
            className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-white cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}
    </div>
  );
}

function AudioField({
  label,
  value,
  onChange,
  showToast,
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  showToast: (msg: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleUpload = (file?: File | null) => {
    if (!file) return;
    const check = validateAudioUploadFile(file);
    if (!check.ok) {
      showToast(`⚠️ ${check.reason}`);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      onChange(String(reader.result));
      showToast('อัปโหลดไฟล์เสียงเรียบร้อยแล้ว กดบันทึกโจทย์ได้เลย');
    };
    reader.onerror = () => showToast('ไม่สามารถอ่านไฟล์เสียงได้');
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</label>
      <div className="flex gap-2">
        <input
          value={value.startsWith('data:audio/') ? '' : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={value.startsWith('data:audio/') ? 'อัปโหลดไฟล์เสียงแล้ว (วางลิงก์ใหม่เพื่อเปลี่ยน)' : 'images/bgm1.mp3 หรือ https://...mp3'}
          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
        />
        <input
          ref={inputRef}
          type="file"
          accept="audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/x-m4a,audio/webm"
          className="hidden"
          onChange={(e) => handleUpload(e.target.files?.[0])}
        />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>อัปโหลดเสียง</span>
        </button>
      </div>
      {sanitizeSafeAudioSrc(value) && (
        <div className="flex items-center gap-2">
          <audio src={sanitizeSafeAudioSrc(value)} controls className="h-8 flex-1 max-w-sm" />
          <button
            type="button"
            onClick={() => onChange('')}
            aria-label="ลบไฟล์เสียง"
            className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

interface PromptPresetFieldProps {
  value: string;
  onChange: (val: string) => void;
  presets: readonly string[];
  placeholder: string;
}

function PromptPresetField({ value, onChange, presets, placeholder }: PromptPresetFieldProps) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setActiveIdx(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const pickPreset = (preset: string) => {
    onChange(preset);
    setOpen(false);
    setActiveIdx(-1);
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
          ข้อความคำถาม / หัวข้อโจทย์ <span className="text-rose-500">*</span>
        </label>
        <span className="text-[10px] text-slate-400">เลือกคำถามสำเร็จรูปหรือพิมพ์เองได้</span>
      </div>
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={value}
          onFocus={() => setActiveIdx(-1)}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              setActiveIdx(-1);
              return;
            }
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActiveIdx((prev) => (prev + 1) % presets.length);
              return;
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setOpen(true);
              setActiveIdx((prev) => (prev <= 0 ? presets.length - 1 : prev - 1));
              return;
            }
            if (e.key === 'Enter' && open && activeIdx >= 0 && presets[activeIdx]) {
              e.preventDefault();
              pickPreset(presets[activeIdx]);
            }
          }}
          placeholder={placeholder}
          className="w-full pl-3 pr-15 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-500/60"
        />
        <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
          {value && (
            <button
              type="button"
              aria-label="ล้างข้อความคำถาม"
              onClick={() => {
                onChange('');
                setOpen(true);
                inputRef.current?.focus();
              }}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            aria-label="เปิดรายการคำถามสำเร็จรูป"
            onClick={() => {
              setActiveIdx(-1);
              setOpen((prev) => !prev);
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>

        {open && (
          <div className="absolute left-0 right-0 top-full mt-1 z-40 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
            <div className="px-3 py-1.5 bg-slate-50 dark:bg-slate-950/60 text-[10px] font-semibold text-slate-500">
              คำถามสำเร็จรูปตามโหมดนี้ (คลิกเพื่อใส่ทันที หรือพิมพ์แก้เอง)
            </div>
            {presets.map((preset, idx) => {
              const selected = value.trim() === preset;
              const active = idx === activeIdx;
              return (
                <button
                  key={preset}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    pickPreset(preset);
                  }}
                  onMouseEnter={() => setActiveIdx(idx)}
                  className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                    selected
                      ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold'
                      : active
                        ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                  }`}
                >
                  <span>{preset}</span>
                  {selected && <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-sky-500" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {presets.map((preset) => {
          const active = value.trim() === preset;
          return (
            <button
              key={preset}
              type="button"
              onClick={() => pickPreset(preset)}
              className={`px-2 py-0.5 rounded-lg border text-[10.5px] font-medium cursor-pointer transition-colors ${
                active
                  ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-sky-400 hover:text-sky-600 dark:hover:text-sky-300'
              }`}
            >
              {preset}
            </button>
          );
        })}
      </div>
    </div>
  );
}

interface AnswerPickerOption {
  key: string;
  value: string;
  secondary?: string;
  badge?: string;
  badgeCls?: string;
  usedCount?: number;
  group: 'same_game' | 'other_game' | 'game' | 'legacy';
  searchText: string;
  gameId?: string;
  tier?: QuizCharacterTier;
}

function AnswerPickerField({
  value,
  onChange,
  onSelectMeta,
  answerType,
  gameId,
  gamePool,
  characterPool,
  legacyPool,
  usedCharacterCounts,
}: {
  value: string;
  onChange: (val: string) => void;
  onSelectMeta?: (meta: { gameId?: string; tier?: QuizCharacterTier }) => void;
  answerType: QuizAnswerType;
  gameId: string;
  gamePool: QuizGameItem[];
  characterPool: QuizCharacterItem[];
  legacyPool: string[];
  usedCharacterCounts?: Map<string, number>;
}) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [isFiltering, setIsFiltering] = useState(false);
  const [showUsedChars, setShowUsedChars] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setIsFiltering(false);
        setActiveIdx(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const allOptions = useMemo<AnswerPickerOption[]>(() => {
    const items: AnswerPickerOption[] = [];
    const seen = new Set<string>();
    const gameMap = new Map(gamePool.map((g) => [g.id, g]));

    if (answerType === 'character') {
      const sortedChars = [...characterPool].sort((a, b) => {
        const aSame = gameId && a.gameId === gameId ? 0 : 1;
        const bSame = gameId && b.gameId === gameId ? 0 : 1;
        return aSame - bSame;
      });
      for (const c of sortedChars) {
        const label = formatCharLabel(c);
        const gObj = gameMap.get(c.gameId);
        const tMeta = QUIZ_CHARACTER_TIER_META[c.tier];
        const gameText = gObj ? `${gObj.en} ${gObj.th}` : c.gameId;
        const usedCount =
          usedCharacterCounts?.get(`id:${c.id}`) ||
          usedCharacterCounts?.get(label.toLowerCase()) ||
          0;
        items.push({
          key: `char_${c.id}`,
          value: label,
          secondary: gObj ? gObj.en : c.gameId,
          badge: tMeta.shortLabel,
          badgeCls: tMeta.badgeCls,
          usedCount,
          group: gameId && c.gameId === gameId ? 'same_game' : 'other_game',
          searchText: `${c.en} ${c.th} ${label} ${gameText}`.toLowerCase(),
          gameId: c.gameId,
          tier: c.tier,
        });
        seen.add(label.toLowerCase());
      }
    } else {
      for (const g of gamePool) {
        const label = formatGameLabel(g);
        items.push({
          key: `game_${g.id}`,
          value: label,
          secondary: g.th && g.th !== g.en ? g.th : undefined,
          group: 'game',
          searchText: `${g.en} ${g.th} ${label}`.toLowerCase(),
          gameId: g.id,
        });
        seen.add(label.toLowerCase());
      }
    }

    for (const raw of legacyPool) {
      const clean = raw.trim();
      if (!clean || seen.has(clean.toLowerCase())) continue;
      seen.add(clean.toLowerCase());
      const usedCount = answerType === 'character' ? usedCharacterCounts?.get(clean.toLowerCase()) || 0 : 0;
      items.push({
        key: `legacy_${clean.toLowerCase()}`,
        value: clean,
        badge: 'คลังสำรอง',
        badgeCls: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30',
        usedCount,
        group: 'legacy',
        searchText: clean.toLowerCase(),
      });
    }

    return items;
  }, [answerType, gameId, gamePool, characterPool, legacyPool, usedCharacterCounts]);

  const query = isFiltering ? value.trim().toLowerCase() : '';
  const currentValueLower = value.trim().toLowerCase();
  const usedTotalCount = useMemo(
    () => (answerType === 'character' ? allOptions.filter((opt) => (opt.usedCount || 0) > 0).length : 0),
    [allOptions, answerType]
  );
  const filteredOptions = useMemo(() => {
    return allOptions.filter((opt) => {
      if (
        answerType === 'character' &&
        !showUsedChars &&
        (opt.usedCount || 0) > 0 &&
        opt.value.toLowerCase() !== currentValueLower
      ) {
        return false;
      }
      if (!query) return true;
      return opt.searchText.includes(query);
    });
  }, [allOptions, answerType, showUsedChars, currentValueLower, query]);

  const exactMatch = useMemo(() => {
    const clean = value.trim().toLowerCase();
    if (!clean) return undefined;
    return allOptions.find(
      (opt) => opt.value.toLowerCase() === clean
    );
  }, [allOptions, value]);

  const visibleOptions = filteredOptions.slice(0, 60);
  const selectedGameName = gameId ? gamePool.find((g) => g.id === gameId)?.en : '';

  const selectOption = (opt: AnswerPickerOption) => {
    onChange(opt.value);
    if (onSelectMeta && (opt.gameId || opt.tier)) {
      onSelectMeta({ gameId: opt.gameId, tier: opt.tier });
    }
    setOpen(false);
    setIsFiltering(false);
    setActiveIdx(-1);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="flex items-center justify-between gap-2">
        <label className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
          คำตอบที่ถูกต้อง 1 ข้อ
        </label>
        <span className="text-[10px] text-slate-400">
          {exactMatch
            ? `✓ จากฐานข้อมูล${exactMatch.secondary ? ` (${exactMatch.secondary})` : ''}`
            : value.trim()
              ? '✎ พิมพ์เอง'
              : 'เลือกจากคลังหรือพิมพ์เอง'}
        </span>
      </div>

      <div className="relative mt-1">
        <Search className="w-3.5 h-3.5 text-slate-400 pointer-events-none absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onFocus={() => {
            setOpen(true);
            setActiveIdx(-1);
          }}
          onChange={(e) => {
            onChange(e.target.value);
            setIsFiltering(true);
            setOpen(true);
            setActiveIdx(-1);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              setIsFiltering(false);
              setActiveIdx(-1);
              return;
            }
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setOpen(true);
              setActiveIdx((prev) => Math.min(visibleOptions.length - 1, prev + 1));
              return;
            }
            if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIdx((prev) => Math.max(-1, prev - 1));
              return;
            }
            if (e.key === 'Enter' && open && activeIdx >= 0 && visibleOptions[activeIdx]) {
              e.preventDefault();
              selectOption(visibleOptions[activeIdx]);
            }
          }}
          placeholder={
            answerType === 'character'
              ? 'ค้นหา/เลือกตัวละคร หรือพิมพ์คำตอบเอง เช่น Chase Hunter'
              : 'ค้นหา/เลือกเกม หรือพิมพ์คำตอบเอง เช่น Echo'
          }
          className="w-full pl-8 pr-15 py-2 rounded-xl border border-emerald-500/40 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/30"
        />
        <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-0.5">
          {value && (
            <button
              type="button"
              aria-label="ล้างคำตอบ"
              onClick={() => {
                onChange('');
                setIsFiltering(false);
                setOpen(true);
                setActiveIdx(-1);
                inputRef.current?.focus();
              }}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            aria-label="เปิดรายการคำตอบจากฐานข้อมูล"
            onClick={() => {
              setIsFiltering(false);
              setActiveIdx(-1);
              setOpen((prev) => !prev);
              inputRef.current?.focus();
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {answerType === 'character' && usedTotalCount > 0 && (
        <label className="mt-1.5 inline-flex items-center gap-1.5 text-[10.5px] text-slate-600 dark:text-slate-300 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={showUsedChars}
            onChange={(e) => setShowUsedChars(e.target.checked)}
            className="rounded border-slate-300 dark:border-slate-600 accent-emerald-600 cursor-pointer"
          />
          <span>
            แสดงตัวละครที่ใช้ไปแล้วด้วย{' '}
            <span className="text-slate-400 font-num">({usedTotalCount})</span>
          </span>
        </label>
      )}

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-2 text-[10px] text-slate-500">
            <span>
              {answerType === 'character'
                ? `คลังตัวละคร (${filteredOptions.length} รายการ${!showUsedChars && usedTotalCount > 0 ? ` • ซ่อนที่ใช้แล้ว ${usedTotalCount}` : ''})${selectedGameName ? ` • เน้นเกม ${selectedGameName} ก่อน` : ''}`
                : `คลังเกม (${filteredOptions.length} รายการ)`}
            </span>
            <span className="shrink-0">พิมพ์เพื่อกรองหรือใช้คำตอบเอง</span>
          </div>

          <div className="max-h-56 overflow-y-auto bgt-scroll divide-y divide-slate-100 dark:divide-slate-800/70">
            {visibleOptions.length > 0 ? (
              visibleOptions.map((opt, idx) => {
                const isSelected = value.trim().toLowerCase() === opt.value.toLowerCase();
                const isActive = idx === activeIdx;
                const prevOpt = idx > 0 ? visibleOptions[idx - 1] : null;
                const showOtherHeader =
                  answerType === 'character' &&
                  Boolean(gameId) &&
                  opt.group === 'other_game' &&
                  prevOpt?.group === 'same_game';
                const showLegacyHeader = opt.group === 'legacy' && prevOpt?.group !== 'legacy';

                return (
                  <div key={opt.key}>
                    {showOtherHeader && (
                      <div className="px-3 py-1 text-[10px] font-semibold bg-slate-100/80 dark:bg-slate-800/60 text-slate-500">
                        ตัวละครจากเกมอื่น
                      </div>
                    )}
                    {showLegacyHeader && (
                      <div className="px-3 py-1 text-[10px] font-semibold bg-slate-100/80 dark:bg-slate-800/60 text-slate-500">
                        คลังรวมสำรอง
                      </div>
                    )}
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        selectOption(opt);
                      }}
                      onMouseEnter={() => setActiveIdx(idx)}
                      className={`w-full px-3 py-2 text-left flex items-center justify-between gap-2 text-xs cursor-pointer transition-colors ${
                        isSelected
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : isActive
                            ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white'
                            : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold truncate">{opt.value}</div>
                        {answerType === 'character' && opt.secondary && (
                          <div className="text-[10px] text-slate-400 truncate">{opt.secondary}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {(opt.usedCount || 0) > 0 && (
                          <span className="px-1.5 py-0.5 rounded border border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300 text-[9px] font-bold">
                            {opt.usedCount && opt.usedCount > 1 ? `ใช้แล้ว ×${opt.usedCount}` : 'ใช้แล้ว'}
                          </span>
                        )}
                        {opt.badge && opt.badgeCls && (
                          <span className={`px-1.5 py-0.5 rounded border text-[9px] font-bold ${opt.badgeCls}`}>
                            {opt.badge}
                          </span>
                        )}
                        {isSelected && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />}
                      </div>
                    </button>
                  </div>
                );
              })
            ) : (
              <div className="px-3 py-3 text-[11px] text-slate-500 text-center">
                ไม่พบ "{value.trim()}" ในฐานข้อมูล — สามารถใช้เป็นคำตอบที่พิมพ์เองได้ทันที
              </div>
            )}

            {filteredOptions.length > 60 && (
              <div className="px-3 py-1.5 text-center text-[10px] text-slate-400 bg-slate-50/70 dark:bg-slate-950/40">
                แสดง 60 รายการแรก จาก {filteredOptions.length} รายการ (พิมพ์ค้นหาเพื่อกรองเพิ่มเติม)
              </div>
            )}
          </div>

          {value.trim() && !exactMatch && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                setOpen(false);
                setIsFiltering(false);
                setActiveIdx(-1);
              }}
              className="w-full px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-emerald-500/10 hover:bg-emerald-500/20 text-left text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Pencil className="w-3 h-3 shrink-0" />
              <span className="truncate">ใช้คำตอบที่พิมพ์เอง: "{value.trim()}"</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}

const TABS = [
  { id: 'hub', label: 'Thai Mod Hub', icon: Download },
  { id: 'posts', label: 'โพสต์ข่าวสาร', icon: Megaphone },
  { id: 'projects', label: 'โปรเจกต์', icon: BookOpen },
  { id: 'devs', label: 'ผู้พัฒนา', icon: Users },
  { id: 'eval', label: 'เกมประเมิน', icon: Star },
  { id: 'slips', label: 'สลิป & ยศ', icon: ShieldCheck },
  { id: 'system', label: 'ทดสอบระบบ', icon: Wrench },
] as const;

function UserRoleTierAdminCard() {
  const { adminSetUserRoleTier, usersCache } = useApp();
  const [targetUid, setTargetUid] = useState('');
  const [selectedTier, setSelectedTier] = useState<0 | 1 | 99>(1);
  const [saving, setSaving] = useState(false);

  const matchedUser = targetUid.trim() ? usersCache[targetUid.trim()] : undefined;

  return (
    <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-4 space-y-3">
      <div className="font-semibold text-sm flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300">
        <ShieldCheck className="w-4 h-4" />
        <span>กำหนดยศสมาชิก (Google / Facebook / Discord)</span>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        สำหรับอัปเกรดยศให้ผู้ใช้ที่ไม่ได้ล็อกอินด้วย Discord หรือกำหนดสิทธิ์รายบุคคลลง Firebase RTDB (users/$uid/roleTier) โดยตรง
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
        <input
          value={targetUid}
          onChange={(e) => setTargetUid(e.target.value)}
          placeholder="กรอก UID (เช่น g_..., fb_... หรือ Discord ID)"
          className="sm:col-span-6 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
        />
        <select
          value={selectedTier}
          onChange={(e) => setSelectedTier(Number(e.target.value) as 0 | 1 | 99)}
          className="sm:col-span-4 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
        >
          <option value={0}>✨ สมาชิก BGT (Tier 0)</option>
          <option value={1}>💎 ผู้สนับสนุน VIP (Tier 1)</option>
          <option value={99}>👑 แอดมิน / ผู้แปล (Tier 99)</option>
        </select>
        <button
          type="button"
          disabled={saving || !targetUid.trim()}
          onClick={async () => {
            setSaving(true);
            try {
              await adminSetUserRoleTier(targetUid, selectedTier);
            } finally {
              setSaving(false);
            }
          }}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          <span>{saving ? '...' : 'บันทึก'}</span>
        </button>
      </div>
      {matchedUser && (
        <div className="text-[11px] text-slate-600 dark:text-slate-300">
          พบข้อมูลในแคช: <strong>{matchedUser.customName || matchedUser.name || targetUid.trim()}</strong> • ยศปัจจุบัน Tier {matchedUser.roleTier ?? 0}
        </div>
      )}
    </div>
  );
}

export function AdminModal() {
  const {
    currentUser,
    siteLang,
    adminModalOpen,
    setAdminModalOpen,
    adminModalTab,
    setAdminModalTab,
    adminEditProjectId,
    setAdminEditProjectId,
    adminEditDevId,
    setAdminEditDevId,
    adminEditPostId,
    setAdminEditPostId,
    adminEditQuizId,
    setAdminEditQuizId,
    thaiModHub,
    catalogGames,
    adminSaveThaiModHub,
    customEvalGames,
    adminSaveEvalGame,
    adminDeleteEvalGame,
    posts,
    adminSavePost,
    adminDeletePost,
    quizQuestions,
    quizLoadDiagnostics,
    quizSettings,
    quizReports,
    setQuizTestMode,
    adminSaveQuizQuestion,
    adminImportQuizQuestions,
    adminSyncPendingQuizQuestions,
    adminDuplicateQuizQuestion,
    adminSaveQuizSettings,
    adminDeleteQuizQuestion,
    adminDismissQuizReport,
    adminClearQuizReports,
    projects,
    adminSaveProject,
    adminToggleHideProject,
    adminDeleteProject,
    developers,
    adminSaveDeveloper,
    adminDeleteDeveloper,
    donateSlips,
    setPage,
    triggerHorrorMode,
    protoCorrupted,
    setProtoCorrupted,
    resetProtoCorruption,
    showToast,
  } = useApp();

  // Hub form
  const [hubTitle, setHubTitle] = useState('');
  const [hubSubtitle, setHubSubtitle] = useState('');
  const [hubDesc, setHubDesc] = useState('');
  const [hubVersion, setHubVersion] = useState('');
  const [hubPcUrl, setHubPcUrl] = useState('');
  const [hubMobileUrl, setHubMobileUrl] = useState('');
  const [hubCover, setHubCover] = useState('');

  // Post form
  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');
  const [postCategory, setPostCategory] = useState<CommunityPostCategory>('game');
  const [postImage, setPostImage] = useState('');
  const [postLinkUrl, setPostLinkUrl] = useState('');
  const [postLinkLabel, setPostLinkLabel] = useState('');
  const [postPinned, setPostPinned] = useState(false);
  const [postBumpToNow, setPostBumpToNow] = useState(false);
  const [postListFilter, setPostListFilter] = useState<PostCategoryFilter>('all');
  const [postListSort, setPostListSort] = useState<PostSortOrder>('newest');
  const modalBodyScrollRef = useRef<HTMLDivElement | null>(null);

  // Project form
  const [projTitle, setProjTitle] = useState('');
  const [projStatus, setProjStatus] = useState<ProjectStatus>('translating');
  const [projProgress, setProjProgress] = useState(0);
  const [projProgressText, setProjProgressText] = useState('0');
  const [projCover, setProjCover] = useState('');
  const [projUrl, setProjUrl] = useState('');
  const [projDevName, setProjDevName] = useState('');
  const [projNote, setProjNote] = useState('');
  const [projPinned, setProjPinned] = useState(false);
  const [projHidden, setProjHidden] = useState(false);
  const [announceCandidate, setAnnounceCandidate] = useState<DiscordAnnounceCandidate | null>(null);
  const [celebrateProject, setCelebrateProject] = useState<TranslationProject | null>(null);
  const [exportProject, setExportProject] = useState<TranslationProject | null>(null);

  // Dev form
  const [devName, setDevName] = useState('');
  const [devRole, setDevRole] = useState('Original Creator');
  const [devBio, setDevBio] = useState('');
  const [devAvatar, setDevAvatar] = useState('');
  const [devBanner, setDevBanner] = useState('');
  const [devUrl, setDevUrl] = useState('');
  const [devXUrl, setDevXUrl] = useState('');

  // Eval game form
  const [evalEditId, setEvalEditId] = useState<string | null>(null);
  const [evalGameName, setEvalGameName] = useState('');
  const [evalGameTag, setEvalGameTag] = useState<'VN' | 'RPG'>('VN');
  const [evalGameImg, setEvalGameImg] = useState('');
  const [evalSaving, setEvalSaving] = useState(false);

  // Quiz form
  const [quizMode, setQuizMode] = useState<QuizMode>('character');
  const [quizDiff, setQuizDiff] = useState<QuizDifficulty>('medium');
  const [quizGameId, setQuizGameId] = useState<string>('');
  const [quizAnswerType, setQuizAnswerType] = useState<QuizAnswerType>('character');
  const [quizCharTier, setQuizCharTier] = useState<QuizCharacterTier>('main');
  const [quizRevealStyle, setQuizRevealStyle] = useState<CgRevealStyle>('grid');
  const [quizPrompt, setQuizPrompt] = useState('');
  const [quizMedia, setQuizMedia] = useState('');
  const [quizHint, setQuizHint] = useState('');
  const [quizNote, setQuizNote] = useState('');
  const [quizTime, setQuizTime] = useState(10);
  const [quizAudioStart, setQuizAudioStart] = useState(0);
  const [quizUsePool, setQuizUsePool] = useState(false);
  const [quizCorrectAnswer, setQuizCorrectAnswer] = useState('');
  const [quizChoiceCount, setQuizChoiceCount] = useState(4);
  const [quizChoices, setQuizChoices] = useState<string[]>(['', '', '', '', '']);
  const [quizCorrectIdx, setQuizCorrectIdx] = useState(0);
  const [quizClosedMsg, setQuizClosedMsg] = useState('');
  const [quizMaintMsg, setQuizMaintMsg] = useState('');
  const [quizHintPenalty, setQuizHintPenalty] = useState(15);
  const [quizPoolText, setQuizPoolText] = useState('');

  // Separate pool editor UI state
  const [poolTab, setPoolTab] = useState<'games' | 'characters' | 'legacy'>('games');
  const [newGameEn, setNewGameEn] = useState('');
  const [newGameTh, setNewGameTh] = useState('');
  const [newGameModUrl, setNewGameModUrl] = useState('');
  const [charPoolFilterGame, setCharPoolFilterGame] = useState<string>('all');
  const [newCharGameId, setNewCharGameId] = useState<string>('flaming_flagon');
  const [newCharEn, setNewCharEn] = useState('');
  const [newCharTh, setNewCharTh] = useState('');
  const [newCharTier, setNewCharTier] = useState<QuizCharacterTier>('main');
  const importQuizFileRef = useRef<HTMLInputElement | null>(null);
  const [importingQuizJson, setImportingQuizJson] = useState(false);

  // Organized Quiz Manager UI state
  const [quizSubTab, setQuizSubTab] = useState<'questions' | 'settings' | 'pools' | 'reports'>('questions');
  const [quizListModeFilter, setQuizListModeFilter] = useState<'all' | 'character' | 'audio' | 'background'>('all');
  const [quizListGameFilter, setQuizListGameFilter] = useState<string>('all');
  const [quizListSearch, setQuizListSearch] = useState('');
  const [quizMobilePane, setQuizMobilePane] = useState<'list' | 'editor'>('list');
  const [collapsedModeGroups, setCollapsedModeGroups] = useState<Record<'character' | 'audio' | 'background', boolean>>({
    character: false,
    audio: false,
    background: false,
  });
  const [quizListScrolled, setQuizListScrolled] = useState(false);
  const quizListScrollRef = useRef<HTMLDivElement | null>(null);
  const quizEditorScrollRef = useRef<HTMLDivElement | null>(null);
  const quizSec1Ref = useRef<HTMLDivElement | null>(null);
  const quizSec2Ref = useRef<HTMLDivElement | null>(null);
  const quizSec3Ref = useRef<HTMLDivElement | null>(null);
  const quizSec4Ref = useRef<HTMLDivElement | null>(null);

  const jumpToQuizSection = (section: 1 | 2 | 3 | 4) => {
    const targetRef =
      section === 1 ? quizSec1Ref : section === 2 ? quizSec2Ref : section === 3 ? quizSec3Ref : quizSec4Ref;
    const container = quizEditorScrollRef.current;
    const target = targetRef.current;
    if (!container || !target) return;
    const offset = Math.max(0, target.offsetTop - 12);
    container.scrollTo({ top: offset, behavior: 'smooth' });
  };

  const handleExportQuizJson = () => {
    try {
      const jsonText = serializeQuizBackup(quizQuestions);
      const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      a.href = url;
      a.download = `bgt_quiz_backup_${stamp}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast(`✅ สำรองโจทย์ทั้งหมดเรียบร้อยแล้ว (${quizQuestions.length} ข้อ)`);
    } catch {
      showToast('⚠️ ไม่สามารถส่งออกไฟล์ JSON ได้');
    }
  };

  const handleImportQuizJsonFile = async (file: File | null | undefined) => {
    if (!file) return;
    setImportingQuizJson(true);
    try {
      const rawText = await file.text();
      const parsed = parseQuizBackupJson(rawText);
      if (parsed.error) {
        showToast(`⚠️ ${parsed.error}`);
        return;
      }
      if (parsed.valid.length === 0) {
        showToast(`⚠️ ไม่พบโจทย์ที่นำเข้าได้ (ข้าม ${parsed.skippedCount} ข้อ)`);
        return;
      }
      const res = await adminImportQuizQuestions(parsed.valid);
      const totalSkipped = parsed.skippedCount + res.failed;
      if (res.syncError) {
        showToast(
          `⚠️ นำเข้าในเครื่อง ${res.imported} ข้อ แต่ซิงก์ขึ้น Firebase ได้ ${res.synced} ข้อ: ${res.syncError}`
        );
      } else {
        showToast(
          `✅ นำเข้าและซิงก์ขึ้น Firebase สำเร็จ ${res.synced}/${res.imported} ข้อ${totalSkipped > 0 ? ` / ข้าม ${totalSkipped} ข้อ` : ''}`
        );
      }
    } catch {
      showToast('⚠️ อ่านไฟล์ JSON ไม่สำเร็จ กรุณาตรวจสอบไฟล์แล้วลองใหม่');
    } finally {
      setImportingQuizJson(false);
      if (importQuizFileRef.current) importQuizFileRef.current.value = '';
    }
  };

  useEffect(() => {
    if (!adminModalOpen) return;
    setHubTitle(thaiModHub.title);
    setHubSubtitle(thaiModHub.subtitle);
    setHubDesc(thaiModHub.description);
    setHubVersion(thaiModHub.version);
    setHubPcUrl(thaiModHub.pcUrl);
    setHubMobileUrl(thaiModHub.mobileUrl);
    setHubCover(thaiModHub.cover);
    setQuizClosedMsg(quizSettings.closedMessage);
    setQuizMaintMsg(quizSettings.maintenanceMessage);
    setQuizHintPenalty(quizSettings.hintPenaltyPoints);
    setQuizPoolText((quizSettings.answerPool || []).join('\n'));
  }, [adminModalOpen, thaiModHub, quizSettings]);

  useEffect(() => {
    const target = posts.find((p) => p.id === adminEditPostId);
    if (target) {
      setPostTitle(target.title);
      setPostBody(target.body);
      setPostCategory(resolvePostCategory(target));
      setPostImage(target.image || '');
      setPostLinkUrl(target.linkUrl || '');
      setPostLinkLabel(target.linkLabel || '');
      setPostPinned(Boolean(target.pinned));
      setPostBumpToNow(false);
    } else {
      setPostTitle('');
      setPostBody('');
      setPostCategory('game');
      setPostImage('');
      setPostLinkUrl('');
      setPostLinkLabel('');
      setPostPinned(false);
      setPostBumpToNow(false);
    }
  }, [adminEditPostId, posts, adminModalOpen]);

  useEffect(() => {
    const target = projects.find((p) => p.id === adminEditProjectId);
    if (target) {
      const clamped = Math.max(0, Math.min(100, Math.round(Number(target.progress) || 0)));
      setProjTitle(target.title);
      setProjStatus(target.status);
      setProjProgress(clamped);
      setProjProgressText(String(clamped));
      setProjCover(target.cover || '');
      setProjUrl(target.url || '');
      setProjDevName(target.devName || '');
      setProjNote(target.note || '');
      setProjPinned(Boolean(target.pinned));
      setProjHidden(Boolean(target.hidden));
    } else {
      setProjTitle('');
      setProjStatus('translating');
      setProjProgress(0);
      setProjProgressText('0');
      setProjCover('');
      setProjUrl('');
      setProjDevName('');
      setProjNote('');
      setProjPinned(false);
      setProjHidden(false);
    }
  }, [adminEditProjectId, projects, adminModalOpen]);

  useEffect(() => {
    const target = developers.find((d) => d.id === adminEditDevId);
    if (target) {
      setDevName(target.name);
      setDevRole(target.role || 'Original Creator');
      setDevBio(target.bio || '');
      setDevAvatar(target.avatar || '');
      setDevBanner(target.banner || '');
      setDevUrl(target.url || '');
      setDevXUrl(target.xUrl || '');
    } else {
      setDevName('');
      setDevRole('Original Creator');
      setDevBio('');
      setDevAvatar('');
      setDevBanner('');
      setDevUrl('');
      setDevXUrl('');
    }
  }, [adminEditDevId, developers, adminModalOpen]);

  useEffect(() => {
    const target = quizQuestions.find((q) => q.id === adminEditQuizId);
    if (target) {
      const normalizedMode = normalizeQuizMode(target.mode);
      setQuizMode(normalizedMode);
      setQuizDiff(target.difficulty);
      setQuizGameId(target.gameId || '');
      setQuizAnswerType(target.answerType || (normalizedMode === 'character' ? 'character' : 'game'));
      setQuizCharTier(target.characterTier || 'main');
      setQuizRevealStyle(target.revealStyle || 'grid');
      setQuizPrompt(target.prompt);
      setQuizMedia(target.mediaUrl);
      setQuizHint(getQuestionHintsList(target).join('\n'));
      setQuizNote(target.answerNote || '');
      setQuizTime(target.timeLimitSec);
      setQuizAudioStart(Number(target.audioStartSec) || 0);
      setQuizUsePool(target.useAnswerPool === true);
      setQuizCorrectAnswer(target.correctAnswer || target.choices[target.correctIndex] || '');
      setQuizChoiceCount(Math.min(5, Math.max(2, Number(target.choiceCount) || 4)));
      setQuizChoices([
        target.choices[0] || '',
        target.choices[1] || '',
        target.choices[2] || '',
        target.choices[3] || '',
        target.choices[4] || '',
      ]);
      setQuizCorrectIdx(Math.min(4, Math.max(0, target.correctIndex)));
    } else {
      setQuizMode('character');
      setQuizDiff('medium');
      setQuizGameId('');
      setQuizAnswerType('character');
      setQuizCharTier('main');
      setQuizRevealStyle('grid');
      setQuizPrompt('');
      setQuizMedia('');
      setQuizHint('');
      setQuizNote('');
      setQuizTime(QUIZ_DIFFICULTY_META.medium.defaultTimeSec);
      setQuizAudioStart(0);
      setQuizUsePool((quizSettings.answerPool || []).length >= 2);
      setQuizCorrectAnswer('');
      setQuizChoiceCount(4);
      setQuizChoices(['', '', '', '', '']);
      setQuizCorrectIdx(0);
    }
  }, [adminEditQuizId, quizQuestions, adminModalOpen, quizSettings.answerPool]);

  const quizModeCounts = useMemo(() => {
    const counts = { character: 0, audio: 0, background: 0 };
    for (const q of quizQuestions) {
      counts[normalizeQuizMode(q.mode)] += 1;
    }
    return counts;
  }, [quizQuestions]);

  const usedCharacterCounts = useMemo(() => {
    const pool = quizSettings.characterPool || DEFAULT_CHARACTER_POOL;
    const counts = new Map<string, number>();
    const bump = (key: string) => {
      counts.set(key, (counts.get(key) || 0) + 1);
    };
    for (const q of quizQuestions) {
      if (adminEditQuizId && q.id === adminEditQuizId) continue;
      const qMode = normalizeQuizMode(q.mode);
      if (qMode !== 'character' && q.answerType !== 'character') continue;
      const raw = (q.correctAnswer || q.choices?.[q.correctIndex] || '').trim().toLowerCase();
      if (!raw) continue;
      const matches = pool.filter((c) => {
        const label = formatCharLabel(c).trim().toLowerCase();
        const en = c.en.trim().toLowerCase();
        const th = (c.th || '').trim().toLowerCase();
        return label === raw || en === raw || (th && th === raw);
      });
      const sameGameMatch = q.gameId ? matches.find((c) => c.gameId === q.gameId) : undefined;
      const matched = sameGameMatch || (matches.length === 1 ? matches[0] : matches[0]);
      if (matched) {
        bump(`id:${matched.id}`);
        bump(formatCharLabel(matched).trim().toLowerCase());
      } else {
        bump(raw);
      }
    }
    return counts;
  }, [quizQuestions, adminEditQuizId, quizSettings.characterPool]);

  const filteredQuizQuestions = useMemo(() => {
    const needle = quizListSearch.trim().toLowerCase();
    return quizQuestions.filter((q) => {
      const m = normalizeQuizMode(q.mode);
      if (quizListModeFilter !== 'all' && m !== quizListModeFilter) return false;
      if (quizListGameFilter !== 'all') {
        if (quizListGameFilter === '__none__' && q.gameId) return false;
        if (quizListGameFilter !== '__none__' && q.gameId !== quizListGameFilter) return false;
      }
      if (!needle) return true;
      const gObj = getGameById(q.gameId, quizSettings.gamePool || DEFAULT_GAME_POOL);
      const ans = q.correctAnswer || q.choices[q.correctIndex] || '';
      const hay = `${q.prompt} ${ans} ${gObj?.en || ''} ${gObj?.th || ''} ${q.id} ${q.characterTier || ''}`.toLowerCase();
      return hay.includes(needle);
    });
  }, [quizQuestions, quizListModeFilter, quizListGameFilter, quizListSearch, quizSettings.gamePool]);

  const openQuizQuestionForEdit = (id: string) => {
    setAdminEditQuizId(id);
    setQuizSubTab('questions');
    setQuizMobilePane('editor');
    window.setTimeout(() => {
      quizEditorScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }, 30);
  };

  const startNewQuizQuestion = () => {
    setAdminEditQuizId(null);
    setQuizSubTab('questions');
    setQuizMobilePane('editor');
    window.setTimeout(() => {
      quizEditorScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    }, 30);
  };

  // Strict admin-only gate
  if (!adminModalOpen || !isVerifiedVoteAdmin(currentUser)) return null;

  const pendingSlips = donateSlips.filter((s) => s.status === 'pending').length;

  return (
    <div
      id="adminControlModal"
      className="fixed inset-0 z-[70] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      onClick={() => setAdminModalOpen(false)}
    >
      <div
        className={`w-full rounded-3xl border border-amber-500/40 bg-white dark:bg-[#0F172A] shadow-2xl flex flex-col overflow-hidden transition-all ${
          adminModalTab === 'quiz' ? 'max-w-6xl h-[92vh]' : 'max-w-3xl max-h-[90vh]'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-amber-500/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                ศูนย์จัดการแอดมิน BGT
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                แก้ไข Thai Mod Hub, โพสต์, โปรเจกต์, ผู้พัฒนา และทดสอบระบบได้จากที่นี่
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setAdminModalOpen(false)}
            aria-label="ปิดหน้าต่างแอดมิน"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="shrink-0 px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto bgt-scroll">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = adminModalTab === t.id;
            const showReportBadge = false;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setAdminModalTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
                {showReportBadge && (
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-num font-bold ${
                      active ? 'bg-slate-950 text-amber-400' : 'bg-rose-600 text-white'
                    }`}
                  >
                    {quizReports.length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div
          ref={modalBodyScrollRef}
          className={
            adminModalTab === 'quiz'
              ? 'flex-1 min-h-0 flex flex-col overflow-hidden p-3 sm:p-4'
              : 'flex-1 overflow-y-auto bgt-scroll p-5 space-y-4'
          }
        >
          {/* TAB 1: Thai Mod Hub */}
          {adminModalTab === 'hub' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2 space-y-1">
                  <label className="text-[11px] font-semibold text-slate-500">ชื่อหัวข้อ</label>
                  <input
                    value={hubTitle}
                    onChange={(e) => setHubTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-500">เวอร์ชัน</label>
                  <input
                    value={hubVersion}
                    onChange={(e) => setHubVersion(e.target.value)}
                    placeholder="เช่น v2.1"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">คำโปรยสั้น</label>
                <input
                  value={hubSubtitle}
                  onChange={(e) => setHubSubtitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-semibold text-slate-500">รายละเอียด</label>
                <textarea
                  value={hubDesc}
                  onChange={(e) => setHubDesc(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-500">ลิงก์ดาวน์โหลด PC (Windows)</label>
                  <input
                    value={hubPcUrl}
                    onChange={(e) => setHubPcUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-slate-500">ลิงก์ดาวน์โหลดมือถือ (Android)</label>
                  <input
                    value={hubMobileUrl}
                    onChange={(e) => setHubMobileUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>
              </div>
              <ImageField label="ภาพปก Thai Mod Hub" value={hubCover} onChange={setHubCover} showToast={showToast} />
              <button
                type="button"
                onClick={async () => {
                  await adminSaveThaiModHub({
                    title: hubTitle,
                    subtitle: hubSubtitle,
                    description: hubDesc,
                    version: hubVersion,
                    pcUrl: hubPcUrl,
                    mobileUrl: hubMobileUrl,
                    cover: hubCover,
                  });
                }}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer"
              >
                บันทึกข้อมูล Thai Mod Hub
              </button>
            </div>
          )}

          {/* TAB 2: Community Posts */}
          {adminModalTab === 'posts' && (() => {
            const editingPost = adminEditPostId
              ? posts.find((p) => p.id === adminEditPostId) || null
              : null;
            const postCounts: Record<PostCategoryFilter, number> = {
              all: posts.length,
              game: 0,
              app: 0,
              general: 0,
            };
            for (const item of posts) {
              postCounts[resolvePostCategory(item)] += 1;
            }
            const visibleAdminPosts = sortCommunityPosts(
              postListFilter === 'all'
                ? posts
                : posts.filter((item) => resolvePostCategory(item) === postListFilter),
              postListSort
            );

            return (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/70 dark:bg-slate-900/50">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="space-y-0.5">
                      <h3 className="font-semibold text-sm">
                        {editingPost ? 'แก้ไขโพสต์ข่าวสาร' : 'สร้างโพสต์ใหม่'}
                      </h3>
                      {editingPost && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 font-num flex flex-wrap items-center gap-1.5">
                          <Clock className="w-3 h-3 shrink-0" />
                          <span>
                            โพสต์เมื่อ {formatPostDateTime(getPostTimestamp(editingPost), 'th') || '-'}
                          </span>
                          {isPostMeaningfullyEdited(editingPost) && (
                            <span className="text-[10px] text-slate-400">
                              (แก้ไขล่าสุด {formatPostDateTime(editingPost.updatedAt, 'th')})
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                    {adminEditPostId && (
                      <button
                        type="button"
                        onClick={() => setAdminEditPostId(null)}
                        className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                      >
                        + เปลี่ยนเป็นสร้างใหม่
                      </button>
                    )}
                  </div>

                  {/* Category selector */}
                  <div className="space-y-1.5">
                    <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      ประเภทโพสต์
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {POST_CATEGORY_ORDER.map((catId) => {
                        const meta = getPostCategoryMeta(catId);
                        const active = postCategory === catId;
                        return (
                          <button
                            key={catId}
                            type="button"
                            onClick={() => setPostCategory(catId)}
                            className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer flex items-start gap-2 ${
                              active
                                ? `${meta.badgeClass} ring-1 ring-current/40 shadow-sm`
                                : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600'
                            }`}
                          >
                            {catId === 'app' ? (
                              <AppWindow className="w-4 h-4 shrink-0 mt-0.5" />
                            ) : catId === 'game' ? (
                              <Gamepad2 className="w-4 h-4 shrink-0 mt-0.5" />
                            ) : (
                              <Megaphone className="w-4 h-4 shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <div className="text-xs font-bold leading-tight">{meta.shortLabel.th}</div>
                              <div className="text-[10px] opacity-75 leading-snug mt-0.5">
                                {meta.desc.th}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <input
                    value={postTitle}
                    onChange={(e) => setPostTitle(e.target.value)}
                    placeholder="หัวข้อประกาศ / อัปเดต..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                  <textarea
                    value={postBody}
                    onChange={(e) => setPostBody(e.target.value)}
                    rows={3}
                    placeholder="รายละเอียดข่าวสาร..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      value={postLinkUrl}
                      onChange={(e) => setPostLinkUrl(e.target.value)}
                      placeholder="ลิงก์แนบ (https://...)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <input
                      value={postLinkLabel}
                      onChange={(e) => setPostLinkLabel(e.target.value)}
                      placeholder="ข้อความปุ่มลิงก์ (เช่น เปิดดู)"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                  <ImageField label="รูปประกอบโพสต์" value={postImage} onChange={setPostImage} showToast={showToast} />
                  <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input
                        type="checkbox"
                        checked={postPinned}
                        onChange={(e) => setPostPinned(e.target.checked)}
                        className="accent-amber-500"
                      />
                      <span>ปักหมุดโพสต์นี้ไว้ด้านบน</span>
                    </label>
                    {editingPost && (
                      <label
                        className="inline-flex items-center gap-2 text-xs cursor-pointer text-slate-600 dark:text-slate-300"
                        title="ปกติการแก้ไขคำผิดจะไม่เปลี่ยนลำดับเวลาโพสต์ — ติ๊กข้อนี้เฉพาะเมื่อต้องการดันโพสต์นี้ขึ้นมาบนสุดเป็นโพสต์ล่าสุด"
                      >
                        <input
                          type="checkbox"
                          checked={postBumpToNow}
                          onChange={(e) => setPostBumpToNow(e.target.checked)}
                          className="accent-emerald-500"
                        />
                        <span>ดันขึ้นเป็นโพสต์ล่าสุด (อัปเดตเวลาโพสต์)</span>
                      </label>
                    )}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!postTitle.trim()) {
                          showToast('กรุณากรอกหัวข้อโพสต์');
                          return;
                        }
                        const ok = await adminSavePost({
                          id: adminEditPostId || undefined,
                          title: postTitle,
                          body: postBody,
                          category: postCategory,
                          image: postImage,
                          linkUrl: postLinkUrl,
                          linkLabel: postLinkLabel,
                          pinned: postPinned,
                          bumpToNow: editingPost ? postBumpToNow : false,
                        });
                        if (ok) {
                          setAdminEditPostId(null);
                          setPostTitle('');
                          setPostBody('');
                          setPostCategory('game');
                          setPostImage('');
                          setPostLinkUrl('');
                          setPostLinkLabel('');
                          setPostPinned(false);
                          setPostBumpToNow(false);
                        }
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>{adminEditPostId ? 'บันทึกการแก้ไขโพสต์' : 'เผยแพร่โพสต์'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!postTitle.trim()) {
                          showToast('กรุณากรอกหัวข้อโพสต์ก่อนส่งประกาศลง Discord');
                          return;
                        }
                        setAnnounceCandidate(
                          buildTeamPostAnnounceCandidate({
                            id: adminEditPostId || 'draft',
                            title: postTitle.trim(),
                            body: postBody.trim(),
                            category: postCategory,
                            image: postImage.trim(),
                            linkUrl: postLinkUrl.trim(),
                            linkLabel: postLinkLabel.trim(),
                            pinned: postPinned,
                            createdAt: editingPost?.createdAt || Date.now(),
                          })
                        );
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-sm font-bold cursor-pointer transition-colors"
                    >
                      <Megaphone className="w-4 h-4" />
                      <span>ประกาศโพสต์นี้ลง Discord</span>
                    </button>
                  </div>
                </div>

                {/* Existing Posts Manager */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 bgt-scroll">
                      <button
                        type="button"
                        onClick={() => setPostListFilter('all')}
                        className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                          postListFilter === 'all'
                            ? 'bg-emerald-500 text-slate-950'
                            : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <span>ทั้งหมด</span>
                        <span className="font-num opacity-80">({postCounts.all})</span>
                      </button>
                      {POST_CATEGORY_ORDER.map((catId) => {
                        const meta = getPostCategoryMeta(catId);
                        const active = postListFilter === catId;
                        return (
                          <button
                            key={catId}
                            type="button"
                            onClick={() => setPostListFilter(catId)}
                            className={`shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors ${
                              active
                                ? meta.activeTabClass
                                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                            }`}
                          >
                            <span>{meta.shortLabel.th}</span>
                            <span className="font-num opacity-80">({postCounts[catId]})</span>
                          </button>
                        );
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setPostListSort((prev) => (prev === 'newest' ? 'oldest' : 'newest'))
                      }
                      className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer hover:border-emerald-500/40"
                    >
                      <ArrowUpDown className="w-3 h-3 text-emerald-500" />
                      <span>{postListSort === 'newest' ? 'ใหม่ → เก่า' : 'เก่า → ใหม่'}</span>
                    </button>
                  </div>

                  {visibleAdminPosts.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-400">
                      ยังไม่มีโพสต์ในหมวดนี้
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1 bgt-scroll">
                      {visibleAdminPosts.map((p) => {
                        const cat = resolvePostCategory(p);
                        const meta = getPostCategoryMeta(cat);
                        const postedAt = formatPostDateTime(getPostTimestamp(p), 'th');
                        const safeThumb = sanitizeSafeImageSrc(p.image);
                        return (
                          <div
                            key={p.id}
                            className={`flex items-center justify-between gap-2.5 p-2.5 rounded-xl border transition-colors ${
                              adminEditPostId === p.id
                                ? 'border-emerald-500/60 bg-emerald-500/5'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              {safeThumb ? (
                                <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-900 shrink-0 border border-slate-200/50 dark:border-slate-700/50">
                                  <SmartImage src={p.image} alt={p.title} className="w-full h-full object-cover" />
                                </div>
                              ) : (
                                <div
                                  className={`w-12 h-12 rounded-lg shrink-0 flex items-center justify-center border ${meta.badgeClass}`}
                                >
                                  {cat === 'app' ? (
                                    <AppWindow className="w-5 h-5" />
                                  ) : cat === 'game' ? (
                                    <Gamepad2 className="w-5 h-5" />
                                  ) : (
                                    <Megaphone className="w-5 h-5" />
                                  )}
                                </div>
                              )}
                              <div className="min-w-0 flex-1 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span
                                    className={`inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded border text-[9px] font-bold shrink-0 ${meta.badgeClass}`}
                                  >
                                    {meta.shortLabel.th}
                                  </span>
                                  {p.pinned && (
                                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded border border-amber-400/45 bg-amber-500/12 text-amber-700 dark:text-amber-300 text-[9px] font-bold shrink-0">
                                      <Pin className="w-2.5 h-2.5" />
                                      ปักหมุด
                                    </span>
                                  )}
                                  {postedAt && (
                                    <span className="text-[10px] font-num text-slate-400 shrink-0">
                                      {postedAt}
                                    </span>
                                  )}
                                </div>
                                <div className="font-semibold text-xs truncate text-slate-900 dark:text-white">
                                  {p.title}
                                </div>
                                {p.body && (
                                  <div className="text-[11px] text-slate-400 truncate">{p.body}</div>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={async () => {
                                  await adminSavePost({
                                    ...p,
                                    pinned: !p.pinned,
                                  });
                                }}
                                title={p.pinned ? 'ถอนปักหมุด' : 'ปักหมุดไว้ด้านบน'}
                                aria-label={p.pinned ? 'ถอนปักหมุด' : 'ปักหมุดไว้ด้านบน'}
                                className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                                  p.pinned
                                    ? 'bg-amber-500/15 text-amber-600 dark:text-amber-300 hover:bg-amber-500/25'
                                    : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-amber-500'
                                }`}
                              >
                                {p.pinned ? (
                                  <PinOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Pin className="w-3.5 h-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => setAnnounceCandidate(buildTeamPostAnnounceCandidate(p))}
                                title="ประกาศโพสต์นี้ลง Discord"
                                aria-label="ประกาศโพสต์นี้ลง Discord"
                                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#5865F2]/12 hover:bg-[#5865F2]/25 text-indigo-600 dark:text-indigo-300 text-[11px] font-bold cursor-pointer transition-colors"
                              >
                                <Megaphone className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Discord</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setAdminEditPostId(p.id);
                                  modalBodyScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
                                }}
                                aria-label="แก้ไขโพสต์"
                                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-sky-500 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => adminDeletePost(p.id)}
                                aria-label="ลบโพสต์"
                                className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* TAB 3: Projects */}
          {adminModalTab === 'projects' && (() => {
            const clampedProjProgress = Math.max(0, Math.min(100, Math.round(Number(projProgress) || 0)));
            const isFormComplete = isProjectCompleteOrReleased({
              status: projStatus,
              progress: clampedProjProgress,
            });
            const buildDraftProject = (): TranslationProject => {
              const existing = projects.find((item) => item.id === adminEditProjectId);
              return {
                id: existing?.id || `draft_${Date.now()}`,
                title: projTitle.trim(),
                status: projStatus,
                progress: clampedProjProgress,
                cover: projCover || '',
                url: projUrl || '',
                devName: projDevName || '',
                note: projNote || '',
                genre: existing?.genre || '',
                pinned: projPinned,
                hidden: projHidden,
                hypeCount: existing?.hypeCount || 0,
                updatedAt: existing?.updatedAt || Date.now(),
              };
            };
            const openProjectDiscord = (
              p: Pick<TranslationProject, 'title' | 'status' | 'progress' | 'note' | 'cover' | 'url' | 'genre'>,
              pngDataUrl?: string,
              defaultAnnounceType?: DiscordAnnounceType
            ) => {
              setAnnounceCandidate({
                title: p.title,
                status: p.status,
                progress: Math.max(0, Math.min(100, Math.round(Number(p.progress) || 0))),
                note: p.note || '',
                coverUrl: p.cover || '',
                linkUrl: p.url || '',
                genre: p.genre || '',
                exportedPngDataUrl: pngDataUrl,
                defaultAnnounceType,
              });
            };
            return (
              <div className="space-y-4">
                <FirebaseAdminLinkCard />
                <div
                  className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                    isFormComplete
                      ? 'border-amber-400/50 bg-gradient-to-br from-amber-500/10 via-slate-50/80 to-emerald-500/10 dark:from-amber-500/10 dark:via-slate-900/75 dark:to-emerald-500/10 shadow-sm shadow-amber-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm flex items-center gap-2">
                      {isFormComplete && <Trophy className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0" />}
                      <span>{adminEditProjectId ? 'แก้ไขโปรเจกต์แปล' : 'เพิ่มโปรเจกต์แปลใหม่'}</span>
                    </h3>
                    {adminEditProjectId && (
                      <button type="button" onClick={() => setAdminEditProjectId(null)} className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer">
                        + สร้างใหม่
                      </button>
                    )}
                  </div>

                  {/* Celebratory Ready Banner when project is 100% / completed / released / updated */}
                  {isFormComplete && projTitle.trim() && (
                    <div className="relative overflow-hidden rounded-xl border border-amber-400/45 bg-gradient-to-r from-amber-500/15 via-yellow-500/10 to-emerald-500/15 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 bgt-gold-sheen">
                      <div className="relative z-10 flex items-center gap-2 min-w-0">
                        <PartyPopper className="w-4 h-4 text-amber-500 dark:text-amber-300 shrink-0" />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-amber-900 dark:text-amber-200 leading-tight">
                            โปรเจกต์สมบูรณ์พร้อมฉลอง {clampedProjProgress}%!
                          </div>
                          <div className="text-[11px] text-amber-800/80 dark:text-amber-200/80">
                            เปิดหน้าต่างฉลอง สร้างการ์ด PNG ทอง-มรกต หรือประกาศลง Discord ได้ทันที
                          </div>
                        </div>
                      </div>
                      <div className="relative z-10 flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setCelebrateProject(buildDraftProject())}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>ฉลอง</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setExportProject(buildDraftProject())}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          <Camera className="w-3 h-3" />
                          <span>การ์ด PNG</span>
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      value={projTitle}
                      onChange={(e) => setProjTitle(e.target.value)}
                      placeholder="ชื่อเกม"
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <input
                      value={projDevName}
                      onChange={(e) => setProjDevName(e.target.value)}
                      placeholder="ชื่อผู้พัฒนาต้นฉบับ"
                      className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <select
                        value={projStatus}
                        onChange={(e) => {
                          const nextStatus = e.target.value as ProjectStatus;
                          setProjStatus(nextStatus);
                          if (
                            (nextStatus === 'completed' ||
                              nextStatus === 'released' ||
                              nextStatus === 'updated') &&
                            clampedProjProgress < 100
                          ) {
                            setProjProgress(100);
                            setProjProgressText('100');
                            showToast('🎉 ปรับความคืบหน้าเป็น 100% ให้อัตโนมัติแล้ว!');
                          }
                        }}
                        className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      >
                        {Object.entries(PROJECT_STATUS_META).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          value={projProgressText}
                          onChange={(e) => {
                            const cleaned = e.target.value.replace(/[^\d]/g, '').slice(0, 3);
                            setProjProgressText(cleaned);
                            if (cleaned === '') return;
                            const parsed = Math.max(0, Math.min(100, parseInt(cleaned, 10) || 0));
                            setProjProgress(parsed);
                          }}
                          onBlur={() => {
                            const parsed =
                              projProgressText === ''
                                ? 0
                                : Math.max(0, Math.min(100, parseInt(projProgressText, 10) || 0));
                            setProjProgress(parsed);
                            setProjProgressText(String(parsed));
                          }}
                          placeholder="ความคืบหน้า %"
                          aria-label="ความคืบหน้าเปอร์เซ็นต์"
                          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-num"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setProjProgress(100);
                            setProjProgressText('100');
                            if (
                              projStatus === 'translating' ||
                              projStatus === 'qc' ||
                              projStatus === 'testing'
                            ) {
                              setProjStatus('released');
                            }
                            showToast('🏆 ตั้งเป็น 100% พร้อมฉลองแล้ว!');
                          }}
                          title="ตั้งค่าครบ 100%"
                          className="px-3 py-2 rounded-xl border border-amber-400/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-bold font-num cursor-pointer shrink-0 transition-colors"
                        >
                          100%
                        </button>
                      </div>
                    </div>
                    {/* Thin Live Progress Bar Preview */}
                    <div className="relative h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${clampedProjProgress}%`,
                          background: isFormComplete
                            ? 'linear-gradient(90deg, #D4AF37 0%, #FACC15 45%, #10B981 100%)'
                            : 'linear-gradient(90deg, #0ea5e9 0%, #34d399 100%)',
                        }}
                      />
                    </div>
                  </div>
                  <input
                    value={projUrl}
                    onChange={(e) => setProjUrl(e.target.value)}
                    placeholder="ลิงก์หน้าเกม / Thai Mod Hub (https://...)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <textarea
                    value={projNote}
                    onChange={(e) => setProjNote(e.target.value)}
                    rows={2}
                    placeholder="หมายเหตุสั้นๆ..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <ImageField label="ภาพปกโปรเจกต์" value={projCover} onChange={setProjCover} showToast={showToast} />
                  <div className="flex flex-wrap items-center gap-4">
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                      <input type="checkbox" checked={projPinned} onChange={(e) => setProjPinned(e.target.checked)} className="accent-amber-500" />
                      <span>ปักหมุดไว้บนสุด</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs cursor-pointer text-slate-600 dark:text-slate-300">
                      <input type="checkbox" checked={projHidden} onChange={(e) => setProjHidden(e.target.checked)} className="accent-slate-500" />
                      <span>ซ่อนจากหน้าหลัก/แท็บทั้งหมด (เก็บยอดรอเล่นไว้)</span>
                    </label>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!projTitle.trim()) {
                        showToast('กรุณากรอกชื่อเกม');
                        return;
                      }
                      const safeProgress = Math.max(
                        0,
                        Math.min(
                          100,
                          Math.round(
                            projProgressText === ''
                              ? Number(projProgress) || 0
                              : parseInt(projProgressText, 10) || 0
                          )
                        )
                      );
                      const savedSnapshot = buildDraftProject();
                      savedSnapshot.progress = safeProgress;
                      const ok = await adminSaveProject({
                        id: adminEditProjectId || undefined,
                        title: projTitle,
                        status: projStatus,
                        progress: safeProgress,
                        cover: projCover,
                        url: projUrl,
                        devName: projDevName,
                        note: projNote,
                        pinned: projPinned,
                        hidden: projHidden,
                      });
                      if (ok) {
                        setAdminEditProjectId(null);
                        if (isProjectCompleteOrReleased(savedSnapshot)) {
                          setCelebrateProject(savedSnapshot);
                        }
                      }
                    }}
                    className={`w-full py-2.5 rounded-xl text-sm font-bold cursor-pointer transition-colors ${
                      isFormComplete
                        ? 'bg-gradient-to-r from-amber-500 to-emerald-500 hover:from-amber-400 hover:to-emerald-400 text-slate-950 shadow-md shadow-amber-500/20'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    {adminEditProjectId
                      ? isFormComplete
                        ? 'บันทึก & เปิดหน้าต่างฉลอง 100%'
                        : 'บันทึกการแก้ไขโปรเจกต์'
                      : isFormComplete
                        ? 'เพิ่มโปรเจกต์ & เปิดหน้าต่างฉลอง 100%'
                        : 'เพิ่มโปรเจกต์'}
                  </button>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (!projTitle.trim()) {
                          showToast('กรุณากรอกชื่อเกมก่อนสร้างการ์ด PNG');
                          return;
                        }
                        setExportProject(buildDraftProject());
                      }}
                      className="min-h-[42px] inline-flex items-center justify-center gap-2 py-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/12 hover:bg-emerald-500/22 text-emerald-700 dark:text-emerald-300 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                    >
                      <Camera className="w-4 h-4 shrink-0" />
                      <span>{isFormComplete ? 'สร้างการ์ดฉลอง PNG' : 'สร้างการ์ดความคืบหน้า PNG'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!projTitle.trim()) {
                          showToast('กรุณากรอกชื่อเกมก่อนเปิดพรีวิวประกาศ');
                          return;
                        }
                        openProjectDiscord(buildDraftProject());
                      }}
                      className="min-h-[42px] inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#5865F2] hover:bg-[#4752C4] text-white text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                    >
                      <Megaphone className="w-4 h-4 shrink-0" />
                      <span>{isFormComplete ? 'ประกาศฉลองลง Discord' : 'ประกาศลง Discord'}</span>
                    </button>
                  </div>
                  {!isFormComplete && (
                    <button
                      type="button"
                      onClick={() => {
                        if (!projTitle.trim()) {
                          showToast('กรุณากรอกชื่อเกมก่อนเปิดพรีวิวประกาศโปรเจกต์ต่อไป');
                          return;
                        }
                        openProjectDiscord(buildDraftProject(), undefined, 'next_project');
                      }}
                      className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 py-2 rounded-xl border border-violet-500/40 bg-violet-500/12 hover:bg-violet-500/22 text-violet-700 dark:text-violet-200 text-xs sm:text-sm font-bold cursor-pointer transition-colors"
                    >
                      <Target className="w-4 h-4 shrink-0" />
                      <span>ให้บอทประกาศเป็นโปรเจกต์ต่อไป</span>
                    </button>
                  )}
                </div>
                <div className="space-y-1.5">
                  {projects.map((p) => {
                    const rowComplete = isProjectCompleteOrReleased(p);
                    const rowProgress = Math.max(0, Math.min(100, Math.round(Number(p.progress) || 0)));
                    return (
                      <div
                        key={p.id}
                        className={`flex items-center justify-between gap-2 p-2.5 rounded-xl border transition-colors ${
                          rowComplete
                            ? 'border-amber-400/40 bg-gradient-to-r from-amber-500/8 via-white to-emerald-500/8 dark:from-amber-500/10 dark:via-slate-900/70 dark:to-emerald-500/10'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60'
                        } ${p.hidden ? 'opacity-65' : ''}`}
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-xs truncate flex items-center gap-1.5">
                            {rowComplete && (
                              <Trophy className="w-3.5 h-3.5 text-amber-500 dark:text-amber-300 shrink-0" />
                            )}
                            <span className="truncate">{p.title}</span>
                            {p.hidden && (
                              <span className="shrink-0 px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-[9.5px] font-bold text-slate-600 dark:text-slate-300">
                                ซ่อนอยู่
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1.5">
                            <span className={`font-num font-bold ${rowComplete ? 'text-amber-600 dark:text-amber-300' : ''}`}>
                              {rowProgress}%
                            </span>
                            <span>•</span>
                            <span>{PROJECT_STATUS_META[p.status]?.label}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {rowComplete && (
                            <button
                              type="button"
                              onClick={() => setCelebrateProject(p)}
                              title="เปิดหน้าต่างฉลอง 100%"
                              aria-label="เปิดหน้าต่างฉลอง 100%"
                              className="p-1.5 rounded-lg hover:bg-amber-500/15 text-amber-500 dark:text-amber-300 cursor-pointer"
                            >
                              <PartyPopper className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setExportProject(p)}
                            title={rowComplete ? 'สร้างการ์ดฉลอง PNG' : 'สร้างการ์ดความคืบหน้า PNG'}
                            aria-label="สร้างการ์ด PNG"
                            className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5" />
                          </button>
                          {!rowComplete && (
                            <button
                              type="button"
                              onClick={() => openProjectDiscord(p, undefined, 'next_project')}
                              title="ให้บอทประกาศเป็นโปรเจกต์ต่อไป"
                              aria-label="ให้บอทประกาศเป็นโปรเจกต์ต่อไป"
                              className="p-1.5 rounded-lg hover:bg-violet-500/15 text-violet-500 dark:text-violet-300 cursor-pointer"
                            >
                              <Target className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openProjectDiscord(p)}
                            title={rowComplete ? 'ประกาศฉลองลง Discord' : 'ประกาศลง Discord'}
                            aria-label="ประกาศลง Discord"
                            className="p-1.5 rounded-lg hover:bg-indigo-500/15 text-indigo-500 cursor-pointer"
                          >
                            <Megaphone className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void adminToggleHideProject(p.id)}
                            title={p.hidden ? 'แสดงโปรเจกต์อีกครั้ง' : 'ซ่อนโปรเจกต์'}
                            className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-300 cursor-pointer"
                          >
                            {p.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          </button>
                          <button type="button" onClick={() => setAdminEditProjectId(p.id)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-sky-500 cursor-pointer">
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button type="button" onClick={() => adminDeleteProject(p.id)} className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer">
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* TAB 4: Developers */}
          {adminModalTab === 'devs' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/70 dark:bg-slate-900/50">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">
                    {adminEditDevId ? 'แก้ไขข้อมูลผู้พัฒนา' : 'เพิ่มผู้พัฒนาใหม่'}
                  </h3>
                  {adminEditDevId && (
                    <button type="button" onClick={() => setAdminEditDevId(null)} className="text-xs text-slate-500 cursor-pointer">
                      + สร้างใหม่
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input value={devName} onChange={(e) => setDevName(e.target.value)} placeholder="ชื่อผู้พัฒนา / สตูดิโอ" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                  <input value={devRole} onChange={(e) => setDevRole(e.target.value)} placeholder="บทบาท (Original Creator)" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                </div>
                <textarea value={devBio} onChange={(e) => setDevBio(e.target.value)} rows={2} placeholder="คำแนะนำสั้นๆ..." className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input value={devUrl} onChange={(e) => setDevUrl(e.target.value)} placeholder="ลิงก์เว็บไซต์ / itch.io" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                  <input value={devXUrl} onChange={(e) => setDevXUrl(e.target.value)} placeholder="ลิงก์ X / Twitter" className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs" />
                </div>
                <ImageField label="รูปโปรไฟล์ (Avatar)" value={devAvatar} onChange={setDevAvatar} showToast={showToast} externalOnly />
                <ImageField label="รูปแบนเนอร์ (Banner)" value={devBanner} onChange={setDevBanner} showToast={showToast} externalOnly />
                <button
                  type="button"
                  onClick={async () => {
                    if (!devName.trim()) {
                      showToast('กรุณากรอกชื่อผู้พัฒนา');
                      return;
                    }
                    const ok = await adminSaveDeveloper({
                      id: adminEditDevId || undefined,
                      name: devName,
                      role: devRole,
                      bio: devBio,
                      avatar: devAvatar,
                      banner: devBanner,
                      url: devUrl,
                      xUrl: devXUrl,
                    });
                    if (ok) setAdminEditDevId(null);
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer"
                >
                  {adminEditDevId ? 'บันทึกการแก้ไขผู้พัฒนา' : 'เพิ่มผู้พัฒนา'}
                </button>
              </div>
              <div className="space-y-1.5">
                {developers.map((d) => (
                  <div key={d.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
                    <div className="min-w-0 flex items-center gap-2">
                      <SmartImage src={d.avatar} alt={d.name} variant="avatar" fallbackLabel={d.name} className="w-8 h-8 rounded-lg object-cover shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold text-xs truncate">{d.name}</div>
                        <div className="text-[10px] text-slate-400 truncate">{d.role}</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => setAdminEditDevId(d.id)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-sky-500 cursor-pointer">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => adminDeleteDeveloper(d.id)} className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 5: Quiz Minigame Question Manager (Reorganized Split Workbench) */}
          {adminModalTab === 'quiz' && (() => {
            const gamePool = quizSettings.gamePool || DEFAULT_GAME_POOL;
            const charPool = quizSettings.characterPool || DEFAULT_CHARACTER_POOL;
            const normalizedFormMode = normalizeQuizMode(quizMode);
            const activeModeStyle =
              normalizedFormMode === 'character'
                ? 'border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300'
                : normalizedFormMode === 'audio'
                  ? 'border-sky-500/40 bg-sky-500/10 text-sky-700 dark:text-sky-300'
                  : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';

            const handleSaveCurrentQuizQuestion = async () => {
              if (!quizPrompt.trim()) {
                showToast('กรุณากรอกคำถามก่อนบันทึก');
                return;
              }
              const sharedMeta = {
                ...(quizGameId ? { gameId: quizGameId } : {}),
                answerType: quizAnswerType,
                ...(quizAnswerType === 'character' || quizMode === 'character'
                  ? { characterTier: quizCharTier }
                  : {}),
              };
              const parsedHints = parseHintsText(quizHint);
              const saveMode = normalizeQuizMode(quizMode);
              const centralBaseScore = getCentralBaseScoreForMode(saveMode);
              if (quizUsePool) {
                const ans = quizCorrectAnswer.trim();
                if (!ans) {
                  showToast('กรุณากรอกคำตอบที่ถูกต้อง 1 ข้อ');
                  return;
                }
                const ok = await adminSaveQuizQuestion({
                  ...(adminEditQuizId ? { id: adminEditQuizId } : {}),
                  mode: saveMode,
                  difficulty: quizDiff,
                  ...(saveMode === 'background' ? { revealStyle: quizRevealStyle } : {}),
                  prompt: quizPrompt,
                  mediaUrl: quizMedia,
                  hints: parsedHints,
                  hintText: parsedHints[0] || '',
                  answerNote: quizNote,
                  timeLimitSec: quizTime,
                  baseScore: centralBaseScore,
                  ...(saveMode === 'audio' ? { audioStartSec: quizAudioStart } : {}),
                  useAnswerPool: true,
                  correctAnswer: ans,
                  choiceCount: quizChoiceCount,
                  choices: [ans],
                  correctIndex: 0,
                  ...sharedMeta,
                });
                if (ok) {
                  setAdminEditQuizId(null);
                  setQuizMobilePane('list');
                }
                return;
              }
              const validChoices = quizChoices.map((c) => c.trim()).filter(Boolean);
              if (validChoices.length < 2) {
                showToast('กรุณากรอกตัวเลือกอย่างน้อย 2 ข้อ');
                return;
              }
              const chosenText = quizChoices[quizCorrectIdx]?.trim();
              const mappedCorrect = Math.max(0, validChoices.indexOf(chosenText));
              const ok = await adminSaveQuizQuestion({
                ...(adminEditQuizId ? { id: adminEditQuizId } : {}),
                mode: saveMode,
                difficulty: quizDiff,
                ...(saveMode === 'background' ? { revealStyle: quizRevealStyle } : {}),
                prompt: quizPrompt,
                mediaUrl: quizMedia,
                hints: parsedHints,
                hintText: parsedHints[0] || '',
                answerNote: quizNote,
                timeLimitSec: quizTime,
                baseScore: centralBaseScore,
                ...(saveMode === 'audio' ? { audioStartSec: quizAudioStart } : {}),
                useAnswerPool: false,
                correctAnswer: validChoices[mappedCorrect],
                choices: validChoices,
                correctIndex: mappedCorrect,
                ...sharedMeta,
              });
              if (ok) {
                setAdminEditQuizId(null);
                setQuizMobilePane('list');
              }
            };

            const renderQuestionCard = (q: (typeof quizQuestions)[number], orderIdx?: number) => {
              const qMode = normalizeQuizMode(q.mode);
              const qGame = getGameById(q.gameId, gamePool);
              const qTier = q.characterTier ? QUIZ_CHARACTER_TIER_META[q.characterTier] : undefined;
              const isUnsynced = quizLoadDiagnostics.unsyncedIds.includes(q.id);
              const isEditing = adminEditQuizId === q.id;
              const answerPreview = q.correctAnswer || q.choices[q.correctIndex] || '';
              const safeThumb = qMode !== 'audio' ? sanitizeSafeImageSrc(q.mediaUrl) : '';
              const missingMedia = qMode === 'audio' ? !sanitizeSafeAudioSrc(q.mediaUrl) : !safeThumb;
              const leftAccentCls =
                qMode === 'character'
                  ? 'border-l-fuchsia-500'
                  : qMode === 'audio'
                    ? 'border-l-sky-500'
                    : 'border-l-emerald-500';
              return (
                <div
                  key={q.id}
                  onClick={() => openQuizQuestionForEdit(q.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      openQuizQuestionForEdit(q.id);
                    }
                  }}
                  className={`rounded-xl border border-l-4 ${leftAccentCls} p-2.5 flex items-center gap-2.5 text-xs cursor-pointer transition-all ${
                    isEditing
                      ? 'border-amber-500 border-l-amber-500 bg-amber-500/12 ring-2 ring-amber-500/30 shadow-sm'
                      : isUnsynced
                        ? 'border-amber-500/45 bg-amber-500/5 hover:border-amber-500'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 hover:border-slate-400 dark:hover:border-slate-600'
                  }`}
                >
                  {/* Thumbnail preview so admin doesn't have to guess */}
                  {qMode === 'audio' ? (
                    <div className="w-12 h-12 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-600 dark:text-sky-300 flex flex-col items-center justify-center shrink-0">
                      <Volume2 className="w-5 h-5" />
                      <span className="text-[9px] font-bold">เสียง</span>
                    </div>
                  ) : safeThumb ? (
                    <div className="w-12 h-12 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 shrink-0">
                      <SmartImage
                        src={safeThumb}
                        alt={q.prompt}
                        className="w-full h-full object-cover"
                        fallbackLabel={qGame?.en || q.prompt}
                      />
                    </div>
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-rose-500/10 border border-dashed border-rose-400/50 text-rose-500 flex flex-col items-center justify-center shrink-0">
                      <ImageIcon className="w-4 h-4" />
                      <span className="text-[8.5px] font-bold">ขาดรูป</span>
                    </div>
                  )}

                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="font-semibold text-slate-900 dark:text-white flex items-center gap-1.5 min-w-0">
                      {orderIdx !== undefined && (
                        <span className="shrink-0 font-num text-[10px] font-bold text-slate-400">
                          #{orderIdx + 1}
                        </span>
                      )}
                      <span className="truncate">{q.prompt}</span>
                      {isEditing && (
                        <span className="shrink-0 px-1.5 py-0.2 rounded bg-amber-500 text-slate-950 text-[9.5px] font-bold">
                          กำลังแก้
                        </span>
                      )}
                      {missingMedia && (
                        <span className="shrink-0 px-1.5 py-0.2 rounded bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-[9.5px] font-bold">
                          {qMode === 'audio' ? 'ขาดเสียง' : 'ขาดรูป'}
                        </span>
                      )}
                      {isUnsynced && (
                        <span className="shrink-0 px-1.5 py-0.2 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[9.5px] font-bold">
                          รอซิงก์
                        </span>
                      )}
                    </div>
                    {answerPreview && (
                      <div className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400 truncate">
                        เฉลย: {answerPreview}
                      </div>
                    )}
                    <div className="text-[10.5px] text-slate-500 flex flex-wrap items-center gap-1">
                      <span className={`px-1.5 py-0.2 rounded border font-semibold ${QUIZ_MODE_META[qMode].badgeCls}`}>
                        {QUIZ_MODE_META[qMode].shortLabel}
                      </span>
                      {qGame && (
                        <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold truncate max-w-[130px]">
                          {qGame.en}
                        </span>
                      )}
                      {qTier && (
                        <span className={`px-1.5 py-0.2 rounded border font-bold ${qTier.badgeCls}`}>
                          {qTier.shortLabel}
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className="flex flex-col sm:flex-row items-center gap-0.5 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      title="โคลน / คัดลอกคำถามนี้"
                      aria-label={`โคลนคำถาม ${q.prompt}`}
                      onClick={() => adminDuplicateQuizQuestion(q)}
                      className="p-1.5 rounded-lg hover:bg-sky-500/15 text-sky-600 dark:text-sky-400 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="แก้ไขคำถาม"
                      aria-label={`แก้ไขคำถาม ${q.prompt}`}
                      onClick={() => openQuizQuestionForEdit(q.id)}
                      className="p-1.5 rounded-lg hover:bg-amber-500/15 text-amber-600 dark:text-amber-400 cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="ลบคำถาม"
                      aria-label={`ลบคำถาม ${q.prompt}`}
                      onClick={() => adminDeleteQuizQuestion(q.id)}
                      className="p-1.5 rounded-lg hover:bg-rose-500/15 text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            };

            const modeGroups: { mode: 'character' | 'audio' | 'background'; title: string; cls: string; items: typeof quizQuestions }[] = [
              {
                mode: 'character',
                title: 'ทายภาพตัวละคร VN',
                cls: 'bg-fuchsia-500/12 border-fuchsia-500/35 text-fuchsia-700 dark:text-fuchsia-300',
                items: filteredQuizQuestions.filter((q) => normalizeQuizMode(q.mode) === 'character'),
              },
              {
                mode: 'audio',
                title: 'ทายเสียงเพลง / ซาวด์เอฟเฟกต์',
                cls: 'bg-sky-500/12 border-sky-500/35 text-sky-700 dark:text-sky-300',
                items: filteredQuizQuestions.filter((q) => normalizeQuizMode(q.mode) === 'audio'),
              },
              {
                mode: 'background',
                title: 'ทายฉาก / พื้นหลังเกม',
                cls: 'bg-emerald-500/12 border-emerald-500/35 text-emerald-700 dark:text-emerald-300',
                items: filteredQuizQuestions.filter((q) => normalizeQuizMode(q.mode) === 'background'),
              },
            ];

            return (
              <div className="flex-1 min-h-0 flex flex-col gap-3">
                {/* Quiz Sub-Navigation Bar */}
                <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200 dark:border-slate-800">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setQuizSubTab('questions')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border transition-colors ${
                        quizSubTab === 'questions'
                          ? 'border-amber-500 bg-amber-500 text-slate-950 shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:border-amber-400'
                      }`}
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      <span>จัดการโจทย์ ({quizQuestions.length})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuizSubTab('settings')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border transition-colors ${
                        quizSubTab === 'settings'
                          ? 'border-emerald-500 bg-emerald-600 text-white shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:border-emerald-400'
                      }`}
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                      <span>ตั้งค่า &amp; เปิด/ปิด</span>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          quizSettings.maintenanceMode
                            ? 'bg-orange-400'
                            : quizSettings.enabled
                              ? 'bg-emerald-400'
                              : 'bg-amber-400'
                        }`}
                      />
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuizSubTab('pools')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border transition-colors ${
                        quizSubTab === 'pools'
                          ? 'border-sky-500 bg-sky-600 text-white shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:border-sky-400'
                      }`}
                    >
                      <Database className="w-3.5 h-3.5" />
                      <span>คลังเกม/ตัวละคร &amp; JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setQuizSubTab('reports')}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer border transition-colors ${
                        quizSubTab === 'reports'
                          ? 'border-rose-500 bg-rose-600 text-white shadow-sm'
                          : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-slate-700 dark:text-slate-200 hover:border-rose-400'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>แจ้งปัญหา</span>
                      {quizReports.length > 0 && (
                        <span
                          className={`px-1.5 py-0.2 rounded-full text-[10px] font-num font-bold ${
                            quizSubTab === 'reports' ? 'bg-white text-rose-600' : 'bg-rose-600 text-white'
                          }`}
                        >
                          {quizReports.length}
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Quick Test Mode button always handy */}
                  <button
                    type="button"
                    id="btnEnterQuizTestMode"
                    onClick={() => {
                      setQuizTestMode(true);
                      setAdminModalOpen(false);
                      setPage('quiz');
                      showToast('🧪 เข้าสู่โหมดทดสอบมินิเกม (ไม่บันทึกลงตารางคะแนนจริง)');
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    <FlaskConical className="w-3.5 h-3.5" />
                    <span>ทดสอบเล่น</span>
                  </button>
                </div>

                {/* Compact Sync Warning Banner (visible across sub-tabs when unsynced) */}
                {(quizLoadDiagnostics.unsyncedIds.length > 0 || quizLoadDiagnostics.syncError) && (
                  <div className="shrink-0 rounded-xl border border-rose-500/45 bg-rose-500/10 px-3 py-2 text-xs flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-rose-800 dark:text-rose-200 min-w-0">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-500" />
                      <span className="truncate font-semibold">
                        {quizLoadDiagnostics.unsyncedIds.length > 0
                          ? `รอซิงก์ขึ้น Firebase ${quizLoadDiagnostics.unsyncedIds.length} ข้อ`
                          : quizLoadDiagnostics.syncError}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setQuizSubTab('settings')}
                        className="px-2.5 py-1 rounded-lg border border-rose-500/40 text-rose-700 dark:text-rose-200 text-[11px] font-semibold cursor-pointer"
                      >
                        เชื่อมสิทธิ์ Google
                      </button>
                      {quizLoadDiagnostics.unsyncedIds.length > 0 && (
                        <button
                          type="button"
                          id="btnRetrySyncQuizFirebase"
                          onClick={() => {
                            void adminSyncPendingQuizQuestions();
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>ซิงก์เลย</span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* SUB-TAB 1: QUESTIONS (Split 2-Column Workbench) */}
                {quizSubTab === 'questions' && (
                  <div className="flex-1 min-h-0 flex flex-col gap-2.5">
                    {/* Mobile Pane Toggle */}
                    <div className="lg:hidden grid grid-cols-2 gap-1.5 shrink-0 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                      <button
                        type="button"
                        onClick={() => setQuizMobilePane('list')}
                        className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          quizMobilePane === 'list'
                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        📋 รายการโจทย์ ({filteredQuizQuestions.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuizMobilePane('editor')}
                        className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          quizMobilePane === 'editor'
                            ? 'bg-white dark:bg-slate-900 text-amber-600 dark:text-amber-300 shadow-sm'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {adminEditQuizId ? '✏️ แก้ไขโจทย์' : '➕ สร้างโจทย์ใหม่'}
                      </button>
                    </div>

                    {/* Split Workbench Grid */}
                    <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[minmax(0,44%)_minmax(0,56%)] gap-3">
                      {/* LEFT COLUMN: Filterable & Grouped Question Browser */}
                      <div
                        className={`${
                          quizMobilePane === 'list' ? 'flex' : 'hidden'
                        } lg:flex flex-col min-h-0 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 overflow-hidden`}
                      >
                        {/* Browser Filters Header */}
                        <div className="shrink-0 p-3 border-b border-slate-200 dark:border-slate-800 space-y-2 bg-white/80 dark:bg-[#0F172A]">
                          <div className="flex items-center gap-2">
                            <div className="relative flex-1 min-w-0">
                              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                              <input
                                value={quizListSearch}
                                onChange={(e) => setQuizListSearch(e.target.value)}
                                placeholder="ค้นหาคำถาม / เฉลย / ชื่อเกม..."
                                className="w-full pl-8 pr-7 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-slate-100"
                              />
                              {quizListSearch && (
                                <button
                                  type="button"
                                  onClick={() => setQuizListSearch('')}
                                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                                  aria-label="ล้างคำค้นหา"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={startNewQuizQuestion}
                              className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>ข้อใหม่</span>
                            </button>
                          </div>

                          {/* Category Tabs with live counts */}
                          <div className="flex flex-wrap items-center gap-1">
                            {(
                              [
                                { id: 'all', label: `ทั้งหมด (${quizQuestions.length})`, activeCls: 'bg-slate-900 text-white dark:bg-white dark:text-slate-950 border-slate-900 dark:border-white' },
                                { id: 'character', label: `ตัวละคร (${quizModeCounts.character})`, activeCls: 'bg-fuchsia-600 text-white border-fuchsia-600' },
                                { id: 'audio', label: `เสียง (${quizModeCounts.audio})`, activeCls: 'bg-sky-600 text-white border-sky-600' },
                                { id: 'background', label: `ฉาก (${quizModeCounts.background})`, activeCls: 'bg-emerald-600 text-white border-emerald-600' },
                              ] as const
                            ).map((cat) => (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() => setQuizListModeFilter(cat.id)}
                                className={`px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                                  quizListModeFilter === cat.id
                                    ? cat.activeCls
                                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                                }`}
                              >
                                {cat.label}
                              </button>
                            ))}
                          </div>

                          {/* Game Filter */}
                          <div className="flex items-center gap-2">
                            {(() => {
                              const modeScopedQuestions = quizQuestions.filter(
                                (q) => quizListModeFilter === 'all' || normalizeQuizMode(q.mode) === quizListModeFilter
                              );
                              return (
                                <select
                                  value={quizListGameFilter}
                                  onChange={(e) => setQuizListGameFilter(e.target.value)}
                                  aria-label="กรองโจทย์ตามเกม"
                                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px] text-slate-900 dark:text-slate-100"
                                >
                                  <option value="all">🎮 ทุกเกม ({modeScopedQuestions.length} ข้อ)</option>
                                  {gamePool.map((g) => (
                                    <option key={g.id} value={g.id}>
                                      {formatGameLabel(g)} ({modeScopedQuestions.filter((q) => q.gameId === g.id).length})
                                    </option>
                                  ))}
                                  <option value="__none__">
                                    ไม่ระบุเกม ({modeScopedQuestions.filter((q) => !q.gameId).length})
                                  </option>
                                </select>
                              );
                            })()}
                            {(quizListModeFilter !== 'all' || quizListGameFilter !== 'all' || quizListSearch) && (
                              <button
                                type="button"
                                onClick={() => {
                                  setQuizListModeFilter('all');
                                  setQuizListGameFilter('all');
                                  setQuizListSearch('');
                                }}
                                className="shrink-0 text-[11px] font-semibold text-rose-600 dark:text-rose-400 hover:underline cursor-pointer"
                              >
                                ล้างตัวกรอง
                              </button>
                            )}
                            {quizListModeFilter === 'all' && filteredQuizQuestions.length > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  const anyOpen = Object.values(collapsedModeGroups).some((v) => !v);
                                  setCollapsedModeGroups({
                                    character: anyOpen,
                                    audio: anyOpen,
                                    background: anyOpen,
                                  });
                                }}
                                className="shrink-0 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 hover:border-slate-400 cursor-pointer"
                              >
                                {Object.values(collapsedModeGroups).some((v) => !v) ? 'ย่อหมวด' : 'ขยายหมด'}
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Scrollable Grouped List */}
                        <div className="relative flex-1 min-h-0 flex flex-col">
                          <div
                            ref={quizListScrollRef}
                            onScroll={(e) => setQuizListScrolled(e.currentTarget.scrollTop > 180)}
                            className="flex-1 min-h-0 overflow-y-auto overscroll-contain bgt-scroll p-2.5 space-y-3"
                          >
                            {quizQuestions.length === 0 ? (
                              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 space-y-2">
                                <div>ยังไม่มีโจทย์ในระบบ</div>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    for (const item of DEFAULT_QUIZ_QUESTIONS) {
                                      await adminSaveQuizQuestion(item);
                                    }
                                  }}
                                  className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                                >
                                  + โหลดชุดโจทย์ตัวอย่าง (8 ข้อ)
                                </button>
                              </div>
                            ) : filteredQuizQuestions.length === 0 ? (
                              <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
                                ไม่พบโจทย์ที่ตรงกับตัวกรอง
                              </div>
                            ) : quizListModeFilter === 'all' ? (
                              modeGroups
                                .filter((g) => g.items.length > 0)
                                .map((group) => {
                                  const isCollapsed = collapsedModeGroups[group.mode];
                                  const missingCount = group.items.filter((q) =>
                                    group.mode === 'audio'
                                      ? !sanitizeSafeAudioSrc(q.mediaUrl)
                                      : !sanitizeSafeImageSrc(q.mediaUrl)
                                  ).length;
                                  return (
                                    <div key={group.mode} className="space-y-1.5">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setCollapsedModeGroups((prev) => ({
                                            ...prev,
                                            [group.mode]: !prev[group.mode],
                                          }))
                                        }
                                        className={`w-full sticky top-0 z-10 px-2.5 py-1.5 rounded-lg border backdrop-blur-md flex items-center justify-between text-[11px] font-bold cursor-pointer transition-opacity hover:opacity-95 ${group.cls}`}
                                      >
                                        <span className="inline-flex items-center gap-1.5 min-w-0">
                                          {isCollapsed ? (
                                            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                                          ) : (
                                            <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                                          )}
                                          {group.mode === 'character' ? (
                                            <UserCircle2 className="w-3.5 h-3.5 shrink-0" />
                                          ) : group.mode === 'audio' ? (
                                            <Volume2 className="w-3.5 h-3.5 shrink-0" />
                                          ) : (
                                            <ImageIcon className="w-3.5 h-3.5 shrink-0" />
                                          )}
                                          <span className="truncate">{group.title}</span>
                                        </span>
                                        <span className="flex items-center gap-1.5 shrink-0">
                                          {missingCount > 0 && (
                                            <span className="px-1.5 py-0.2 rounded bg-rose-500/20 text-rose-600 dark:text-rose-300 text-[10px] font-num">
                                              ขาดสื่อ {missingCount}
                                            </span>
                                          )}
                                          <span className="font-num">{group.items.length} ข้อ</span>
                                        </span>
                                      </button>
                                      {!isCollapsed && (
                                        <div className="space-y-1.5">
                                          {group.items.map((q, idx) => renderQuestionCard(q, idx))}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })
                            ) : (
                              (() => {
                                const gameMap = new Map<string, { label: string; items: typeof filteredQuizQuestions }>();
                                for (const q of filteredQuizQuestions) {
                                  const key = q.gameId || '__none__';
                                  const gObj = q.gameId ? getGameById(q.gameId, gamePool) : undefined;
                                  const label = gObj ? formatGameLabel(gObj) : 'ไม่ระบุเกม';
                                  const existing = gameMap.get(key);
                                  if (existing) {
                                    existing.items.push(q);
                                  } else {
                                    gameMap.set(key, { label, items: [q] });
                                  }
                                }
                                const gameGroups = Array.from(gameMap.entries());
                                return gameGroups.map(([gKey, group]) => (
                                  <div key={gKey} className="space-y-1.5">
                                    <div className="sticky top-0 z-10 px-2.5 py-1 rounded-lg border border-slate-300/80 dark:border-slate-700 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md flex items-center justify-between text-[11px] font-bold text-slate-700 dark:text-slate-200">
                                      <span className="truncate">🎮 {group.label}</span>
                                      <span className="font-num text-slate-500 shrink-0">{group.items.length} ข้อ</span>
                                    </div>
                                    <div className="space-y-1.5">
                                      {group.items.map((q, idx) => renderQuestionCard(q, idx))}
                                    </div>
                                  </div>
                                ));
                              })()
                            )}
                          </div>
                          {quizListScrolled && (
                            <button
                              type="button"
                              onClick={() => quizListScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' })}
                              className="absolute bottom-3 right-3 z-20 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-slate-900/90 dark:bg-white/95 text-white dark:text-slate-900 text-[10.5px] font-bold shadow-lg cursor-pointer hover:scale-105 transition-transform"
                              aria-label="เลื่อนกลับด้านบน"
                            >
                              <ArrowUp className="w-3 h-3" />
                              <span>ขึ้นบน</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* RIGHT COLUMN: Structured Editor Form with Sticky Header & Save Bar */}
                      <div
                        className={`${
                          quizMobilePane === 'editor' ? 'flex' : 'hidden'
                        } lg:flex flex-col min-h-0 rounded-2xl border border-t-4 ${
                          normalizedFormMode === 'character'
                            ? 'border-slate-200 dark:border-slate-800 border-t-fuchsia-500'
                            : normalizedFormMode === 'audio'
                              ? 'border-slate-200 dark:border-slate-800 border-t-sky-500'
                              : 'border-slate-200 dark:border-slate-800 border-t-emerald-500'
                        } bg-white dark:bg-[#0F172A] overflow-hidden`}
                      >
                        {/* Sticky Form Header */}
                        <div className="shrink-0 px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-900/90">
                          <div className="flex items-center gap-2 min-w-0">
                            <button
                              type="button"
                              onClick={() => setQuizMobilePane('list')}
                              className="lg:hidden p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                              aria-label="กลับไปรายการโจทย์"
                            >
                              <ArrowLeft className="w-4 h-4" />
                            </button>
                            <div className="min-w-0">
                              <div className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2 truncate">
                                <span>{adminEditQuizId ? 'แก้ไขโจทย์ทายปริศนา' : 'สร้างโจทย์ใหม่'}</span>
                                <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold shrink-0 ${activeModeStyle}`}>
                                  {QUIZ_MODE_META[normalizedFormMode].shortLabel}
                                </span>
                              </div>
                            </div>
                          </div>
                          {adminEditQuizId && (
                            <button
                              type="button"
                              onClick={startNewQuizQuestion}
                              className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                              <span>สร้างข้อใหม่</span>
                            </button>
                          )}
                        </div>

                        {/* Sticky Quick-Jump Section Bar */}
                        <div className="shrink-0 px-3 py-1.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex items-center gap-1.5 overflow-x-auto bgt-scroll">
                          <span className="text-[10px] font-bold text-slate-400 shrink-0 mr-0.5">ข้ามไปหัวข้อ:</span>
                          {(
                            [
                              { id: 1, label: '1. ประเภท & เกม' },
                              { id: 2, label: '2. คำถาม & สื่อ' },
                              { id: 3, label: '3. ตัวเลือก & เฉลย' },
                              { id: 4, label: '4. คะแนน & คำอธิบาย' },
                            ] as const
                          ).map((sec) => (
                            <button
                              key={sec.id}
                              type="button"
                              onClick={() => jumpToQuizSection(sec.id)}
                              className="shrink-0 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 hover:border-amber-400 text-[10.5px] font-semibold text-slate-700 dark:text-slate-200 cursor-pointer transition-colors"
                            >
                              {sec.label}
                            </button>
                          ))}
                        </div>

                        {/* Independently Scrollable Form Sections */}
                        <div ref={quizEditorScrollRef} className="relative flex-1 min-h-0 overflow-y-auto overscroll-contain bgt-scroll p-3.5 space-y-3">
                          {/* SECTION 1: Mode & Game Metadata */}
                          <div ref={quizSec1Ref} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <span className="w-5 h-5 rounded-md bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center font-num text-[11px]">
                                  1
                                </span>
                                <span>ประเภทโจทย์ &amp; ข้อมูลเกมอ้างอิง</span>
                              </div>
                              <span className="text-[10px] text-slate-400">เลือกหมวดก่อนกรอกข้อมูล</span>
                            </div>

                            {/* Visual Mode Selector Cards (replaces hard-to-read dropdown) */}
                            <div className="grid grid-cols-3 gap-2">
                              {ACTIVE_QUIZ_MODES.map((m) => {
                                const active = normalizedFormMode === m;
                                const activeCls =
                                  m === 'character'
                                    ? 'border-fuchsia-500 bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-200 ring-2 ring-fuchsia-500/25'
                                    : m === 'audio'
                                      ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-200 ring-2 ring-sky-500/25'
                                      : 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 ring-2 ring-emerald-500/25';
                                return (
                                  <button
                                    key={m}
                                    type="button"
                                    onClick={() => {
                                      setQuizMode(m);
                                      setQuizMedia('');
                                      if (!adminEditQuizId) {
                                        setQuizAnswerType(m === 'character' ? 'character' : 'game');
                                      }
                                    }}
                                    className={`flex flex-col items-center justify-center gap-1 px-2 py-2.5 rounded-xl border text-center cursor-pointer transition-all ${
                                      active
                                        ? activeCls
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:border-slate-400'
                                    }`}
                                  >
                                    {m === 'character' ? (
                                      <UserCircle2 className="w-4 h-4" />
                                    ) : m === 'audio' ? (
                                      <Volume2 className="w-4 h-4" />
                                    ) : (
                                      <ImageIcon className="w-4 h-4" />
                                    )}
                                    <span className="text-[11px] font-bold leading-tight">
                                      {QUIZ_MODE_META[m].shortLabel}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                  เกมต้นทางของโจทย์นี้
                                </label>
                                <select
                                  value={quizGameId}
                                  onChange={(e) => setQuizGameId(e.target.value)}
                                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                                >
                                  <option value="">-- ไม่ระบุเกม --</option>
                                  {gamePool.map((g) => (
                                    <option key={g.id} value={g.id}>
                                      {formatGameLabel(g)}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                  ประเภทคำตอบหลอกที่สุ่มคู่กัน
                                </label>
                                <select
                                  value={quizAnswerType}
                                  onChange={(e) => setQuizAnswerType(e.target.value as QuizAnswerType)}
                                  className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                                >
                                  {(Object.keys(QUIZ_ANSWER_TYPE_META) as QuizAnswerType[]).map((t) => (
                                    <option key={t} value={t}>
                                      {QUIZ_ANSWER_TYPE_META[t].label}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              {(quizAnswerType === 'character' || quizMode === 'character') && (
                                <div className="sm:col-span-2">
                                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                    ป้ายกำกับบทบาทตัวละคร (ใช้จัดหมวดหมู่ — ทุกระดับความยากสุ่มเจอได้หมด)
                                  </label>
                                  <select
                                    value={quizCharTier}
                                    onChange={(e) => setQuizCharTier(e.target.value as QuizCharacterTier)}
                                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                                  >
                                    {(Object.keys(QUIZ_CHARACTER_TIER_META) as QuizCharacterTier[]).map((tier) => (
                                      <option key={tier} value={tier}>
                                        {QUIZ_CHARACTER_TIER_META[tier].label}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                              )}
                            </div>

                            {normalizedFormMode === 'background' && (
                              <div className="pt-1">
                                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                  รูปแบบการเปิดภาพ (ฉาก / พื้นหลังเกม)
                                </label>
                                <div className="flex flex-wrap gap-2 mt-1">
                                  <button
                                    type="button"
                                    onClick={() => setQuizRevealStyle('grid')}
                                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                                      quizRevealStyle === 'grid'
                                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    ตารางจิ๊กซอว์ (Grid)
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setQuizRevealStyle('blur')}
                                    className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                                      quizRevealStyle === 'blur'
                                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                                    }`}
                                  >
                                    เบลอภาพ (Blur)
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* SECTION 2: Question Prompt & Media */}
                          <div ref={quizSec2Ref} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <span className="w-5 h-5 rounded-md bg-sky-500/20 text-sky-600 dark:text-sky-300 flex items-center justify-center font-num text-[11px]">
                                  2
                                </span>
                                <span>คำถาม &amp; ไฟล์สื่อ ({normalizedFormMode === 'audio' ? 'ไฟล์เสียง' : 'รูปภาพ'})</span>
                              </div>
                              <span className="text-[10px] font-semibold text-rose-500">* จำเป็น</span>
                            </div>

                            <PromptPresetField
                              value={quizPrompt}
                              onChange={setQuizPrompt}
                              presets={QUIZ_PROMPT_PRESETS[normalizedFormMode]}
                              placeholder={
                                normalizedFormMode === 'character'
                                  ? 'เช่น ตัวละครอะไร?'
                                  : normalizedFormMode === 'audio'
                                    ? 'เช่น เสียงเพลงนี้มาจากเกมอะไร?'
                                    : 'เช่น ฉาก / พื้นหลังนี้มาจากเกมอะไร?'
                              }
                            />

                            {normalizedFormMode === 'audio' ? (
                              <div className="space-y-2">
                                <AudioField
                                  label="ไฟล์เสียงเพลง / ซาวด์เอฟเฟกต์ (.mp3, .wav, .ogg, .m4a)"
                                  value={quizMedia}
                                  onChange={setQuizMedia}
                                  showToast={showToast}
                                />
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <label className="text-slate-600 dark:text-slate-300">เริ่มเล่นท่อนสั้นที่วินาที (โหมดง่าย):</label>
                                  <input
                                    type="number"
                                    min={0}
                                    max={300}
                                    step={0.5}
                                    value={quizAudioStart}
                                    onChange={(e) => setQuizAudioStart(Math.max(0, Math.min(300, Number(e.target.value) || 0)))}
                                    className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-num"
                                  />
                                  <span className="text-[11px] text-slate-400">
                                    (ง่าย 5 วิ / กลาง 3 วิ / ยาก 1.8 วิ)
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <ImageField
                                label={
                                  normalizedFormMode === 'character'
                                    ? 'ภาพตัวละคร VN (แนะนำ PNG พื้นหลังโปร่งใส)'
                                    : 'ภาพฉาก / พื้นหลังเกม (Event CG)'
                                }
                                value={quizMedia}
                                onChange={setQuizMedia}
                                showToast={showToast}
                              />
                            )}
                          </div>

                          {/* SECTION 3: Choices & Correct Answer */}
                          <div ref={quizSec3Ref} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-2.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                                <span className="w-5 h-5 rounded-md bg-emerald-500/20 text-emerald-600 dark:text-emerald-300 flex items-center justify-center font-num text-[11px]">
                                  3
                                </span>
                                <span>ตัวเลือกคำตอบ &amp; เฉลย <span className="text-rose-500">*</span></span>
                              </div>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setQuizUsePool(true)}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                                    quizUsePool
                                      ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500'
                                  }`}
                                >
                                  สุ่มจากคลัง
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setQuizUsePool(false)}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                                    !quizUsePool
                                      ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                      : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-500'
                                  }`}
                                >
                                  กรอกเอง
                                </button>
                              </div>
                            </div>

                            {quizUsePool ? (
                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                                <div className="sm:col-span-2">
                                    <AnswerPickerField
                                      value={quizCorrectAnswer}
                                      onChange={setQuizCorrectAnswer}
                                      onSelectMeta={({ gameId: pickedGameId, tier: pickedTier }) => {
                                        if (pickedGameId) {
                                          setQuizGameId(pickedGameId);
                                        }
                                        if (pickedTier) {
                                          setQuizCharTier(pickedTier);
                                        }
                                      }}
                                      answerType={quizAnswerType}
                                      gameId={quizGameId}
                                      gamePool={gamePool}
                                      characterPool={charPool}
                                      legacyPool={quizSettings.answerPool || []}
                                      usedCharacterCounts={usedCharacterCounts}
                                    />
                                </div>
                                <div>
                                  <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">จำนวนช้อยส์สำรอง</label>
                                  <select
                                    value={quizChoiceCount}
                                    onChange={(e) => setQuizChoiceCount(Number(e.target.value) || 4)}
                                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-num"
                                  >
                                    <option value={2}>2 ตัวเลือก</option>
                                    <option value={3}>3 ตัวเลือก (ง่าย)</option>
                                    <option value={4}>4 ตัวเลือก (ปานกลาง)</option>
                                    <option value={5}>5 ตัวเลือก (ยาก)</option>
                                  </select>
                                </div>
                                <div className="sm:col-span-3 text-[11px] text-slate-500">
                                  {quizAnswerType === 'character'
                                    ? `สุ่มตัวละครหลอกจากคลัง (${charPool.length} คน) • เวลาเล่นจริงปรับจำนวนช้อยส์ตามความยากอัตโนมัติ (ง่าย 3 / กลาง 4 / ยาก 5)`
                                    : `สุ่มชื่อเกมหลอกจากคลัง (${gamePool.length} เกม) • เวลาเล่นจริงปรับจำนวนช้อยส์ตามความยากอัตโนมัติ (ง่าย 3 / กลาง 4 / ยาก 5)`}
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-2">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                  {quizChoices.map((ch, idx) => (
                                    <div key={idx} className={`flex items-center gap-2 ${idx === 4 ? 'sm:col-span-2' : ''}`}>
                                      <button
                                        type="button"
                                        onClick={() => setQuizCorrectIdx(idx)}
                                        aria-label={`ตั้งข้อ ${idx + 1} เป็นคำตอบที่ถูกต้อง`}
                                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                                          quizCorrectIdx === idx
                                            ? 'border-emerald-500 bg-emerald-500 text-white text-[10px] font-bold'
                                            : 'border-slate-300 dark:border-slate-600'
                                        }`}
                                      >
                                        {quizCorrectIdx === idx ? '✓' : ''}
                                      </button>
                                      <input
                                        value={ch}
                                        onChange={(e) =>
                                          setQuizChoices((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                                        }
                                        placeholder={`ตัวเลือก ${String.fromCharCode(65 + idx)}${idx < 2 ? ' (จำเป็น)' : idx === 4 ? ' (ไม่บังคับ • สำหรับโหมดยาก)' : ''}`}
                                        className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                                      />
                                    </div>
                                  ))}
                                </div>
                                <div className="text-[10.5px] text-slate-500">
                                  เวลาเล่นจริงระบบจะปรับจำนวนช้อยส์ตามระดับที่ผู้เล่นเลือกอัตโนมัติ: ง่าย 3 (A–C) • กลาง 4 (A–D) • ยาก 5 (A–E)
                                </div>
                              </div>
                            )}
                          </div>

                          {/* SECTION 4: Central Score Info & Optional Details */}
                          <div ref={quizSec4Ref} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-2.5">
                            <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                              <span className="w-5 h-5 rounded-md bg-purple-500/20 text-purple-600 dark:text-purple-300 flex items-center justify-center font-num text-[11px]">
                                4
                              </span>
                              <span>คำอธิบายเฉลย &amp; หมายเหตุ (ไม่บังคับ)</span>
                            </div>

                            <div className="px-3 py-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 text-[10.5px] text-slate-600 dark:text-slate-300 space-y-1">
                              <div className="font-semibold text-slate-800 dark:text-slate-100">
                                คะแนนคำนวณจากฐานกลางอัตโนมัติ ({getCentralBaseScoreForMode(normalizedFormMode)} แต้ม • โหมด{QUIZ_MODE_META[normalizedFormMode].shortLabel})
                              </div>
                              <div className="text-slate-500 dark:text-slate-400">
                                ง่าย ×{QUIZ_DIFFICULTY_META.easy.multiplier} ({QUIZ_DIFFICULTY_META.easy.choiceCount} ช้อยส์ • ตัวช่วย {QUIZ_DIFFICULTY_META.easy.maxHints} ครั้ง • {QUIZ_DIFFICULTY_META.easy.defaultTimeSec} วิ) • กลาง ×{QUIZ_DIFFICULTY_META.medium.multiplier} ({QUIZ_DIFFICULTY_META.medium.choiceCount} ช้อยส์ • ตัวช่วย {QUIZ_DIFFICULTY_META.medium.maxHints} ครั้ง • {QUIZ_DIFFICULTY_META.medium.defaultTimeSec} วิ) • ยาก ×{QUIZ_DIFFICULTY_META.hard.multiplier} ({QUIZ_DIFFICULTY_META.hard.choiceCount} ช้อยส์ • ตัวช่วย {QUIZ_DIFFICULTY_META.hard.maxHints} ครั้ง • {QUIZ_DIFFICULTY_META.hard.defaultTimeSec} วิ)
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              <div>
                                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                  คำอธิบายเฉลย (แสดงหลังตอบ)
                                </label>
                                <textarea
                                  rows={2}
                                  value={quizNote}
                                  onChange={(e) => setQuizNote(e.target.value)}
                                  placeholder="แสดงหลังผู้เล่นตอบเสร็จ"
                                  className="w-full mt-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs leading-relaxed"
                                />
                              </div>
                              <div>
                                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                                  หมายเหตุ / คำใบ้เสริม (สูงสุด {HINT_MAX_CHARS} ตัว)
                                </label>
                                <textarea
                                  rows={2}
                                  value={quizHint}
                                  onChange={(e) => setQuizHint(e.target.value)}
                                  placeholder="บันทึกเพิ่มเติมสำหรับโจทย์นี้"
                                  className="w-full mt-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs leading-relaxed"
                                />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Sticky Bottom Save Bar */}
                        <div className="shrink-0 px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/90 flex items-center justify-between gap-2">
                          <div className="text-[11px] text-slate-500 truncate">
                            {adminEditQuizId ? 'กดบันทึกเพื่ออัปเดตโจทย์ข้อนี้' : 'กรอกครบแล้วกดเพิ่มโจทย์ได้เลย'}
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            {adminEditQuizId && (
                              <button
                                type="button"
                                onClick={() => setAdminEditQuizId(null)}
                                className="px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                ยกเลิก
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                void handleSaveCurrentQuizQuestion();
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shadow-sm"
                            >
                              <Save className="w-3.5 h-3.5" />
                              <span>{adminEditQuizId ? 'บันทึกการแก้ไข' : 'เพิ่มโจทย์ใหม่'}</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SUB-TAB 2: SETTINGS & OPEN/CLOSE */}
                {quizSubTab === 'settings' && (
                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bgt-scroll space-y-4 pr-1">
                    <div
                      className={`rounded-2xl border p-4 space-y-3 ${
                        quizSettings.enabled
                          ? 'border-emerald-500/40 bg-emerald-500/10'
                          : 'border-amber-500/40 bg-amber-500/10'
                      }`}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-0.5">
                          <div className="font-semibold text-sm flex items-center gap-1.5 text-slate-900 dark:text-white">
                            {quizSettings.enabled ? (
                              <>
                                <Unlock className="w-4 h-4 text-emerald-500" />
                                <span>สถานะมินิเกม: เปิดให้เล่นแล้ว</span>
                              </>
                            ) : (
                              <>
                                <Lock className="w-4 h-4 text-amber-500" />
                                <span>สถานะมินิเกม: ปิดชั่วคราว (ยังไม่ให้เล่น)</span>
                              </>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300">
                            {quizSettings.enabled
                              ? 'ผู้เล่นสามารถเข้าเริ่มทายปริศนาได้เมื่อมีโจทย์อย่างน้อย 1 ข้อ'
                              : 'ผู้เล่นทั่วไปจะยังไม่สามารถกดเริ่มเล่นได้ จนกว่าแอดมินจะกดเปิดใช้งาน'}
                          </div>
                        </div>
                        <button
                          type="button"
                          id="btnToggleQuizEnabled"
                          onClick={() =>
                            adminSaveQuizSettings({
                              enabled: !quizSettings.enabled,
                              closedMessage: quizClosedMsg,
                            })
                          }
                          className={`shrink-0 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                            quizSettings.enabled
                              ? 'bg-rose-600 hover:bg-rose-500 text-white'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          }`}
                        >
                          {quizSettings.enabled ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                          <span>{quizSettings.enabled ? 'ปิดมินิเกมชั่วคราว' : 'เปิดให้เล่นมินิเกม'}</span>
                        </button>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="text"
                          value={quizClosedMsg}
                          onChange={(e) => setQuizClosedMsg(e.target.value)}
                          maxLength={200}
                          placeholder="ข้อความแจ้งผู้เล่นตอนปิดมินิเกม..."
                          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => adminSaveQuizSettings({ closedMessage: quizClosedMsg })}
                          className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer shrink-0"
                        >
                          บันทึกข้อความ
                        </button>
                      </div>

                      <div className="pt-2.5 border-t border-black/10 dark:border-white/10 space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                            <Wrench className="w-4 h-4 text-orange-500 shrink-0" />
                            <span>
                              โหมดปิดปรับปรุง (Maintenance Mode):{' '}
                              <strong className={quizSettings.maintenanceMode ? 'text-orange-600 dark:text-orange-400' : 'text-slate-500'}>
                                {quizSettings.maintenanceMode ? 'กำลังปิดปรับปรุง' : 'ปกติ'}
                              </strong>
                            </span>
                          </div>
                          <button
                            type="button"
                            id="btnToggleQuizMaintenance"
                            onClick={() =>
                              adminSaveQuizSettings({
                                maintenanceMode: !quizSettings.maintenanceMode,
                                maintenanceMessage: quizMaintMsg,
                              })
                            }
                            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                              quizSettings.maintenanceMode
                                ? 'bg-orange-600 hover:bg-orange-500 text-white'
                                : 'border border-orange-500/40 bg-orange-500/10 hover:bg-orange-500/20 text-orange-700 dark:text-orange-300'
                            }`}
                          >
                            <Wrench className="w-3.5 h-3.5" />
                            <span>{quizSettings.maintenanceMode ? 'ปิดโหมดปรับปรุง' : 'เปิดโหมดปรับปรุง'}</span>
                          </button>
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <input
                            type="text"
                            value={quizMaintMsg}
                            onChange={(e) => setQuizMaintMsg(e.target.value)}
                            maxLength={200}
                            placeholder="ข้อความแจ้งผู้เล่นตอนโหมดปิดปรับปรุง..."
                            className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                          />
                          <button
                            type="button"
                            onClick={() => adminSaveQuizSettings({ maintenanceMessage: quizMaintMsg })}
                            className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer shrink-0"
                          >
                            บันทึกข้อความปรับปรุง
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Hint Penalty Settings */}
                    <div className="rounded-2xl border border-amber-500/30 bg-amber-500/5 p-4 space-y-2.5">
                      <div className="font-semibold text-sm text-slate-900 dark:text-white">
                        คะแนนที่หักเมื่อใช้ตัวช่วย (คำใบ้)
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        • <strong>ล็อคตัวเลือกผิด:</strong> หักตามค่าด้านล่างต่อครั้ง •{' '}
                        <strong>เปิดหมด / เปิดฟังยาว:</strong> คำนวณอัตโนมัติ (~50%–70% ของฐานคะแนนข้อนั้น)
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2 text-xs">
                          <label className="text-slate-600 dark:text-slate-300 shrink-0">
                            หักแต้มต่อการล็อคตัวเลือกผิด 1 ข้อ:
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={500}
                            value={quizHintPenalty}
                            onChange={(e) =>
                              setQuizHintPenalty(Math.max(0, Math.min(500, Math.round(Number(e.target.value) || 0))))
                            }
                            className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs font-num"
                          />
                          <span className="text-slate-500">แต้ม</span>
                        </div>
                        <button
                          type="button"
                          id="btnSaveAnswerPool"
                          onClick={() =>
                            adminSaveQuizSettings({
                              answerPool: parseAnswerPoolText(quizPoolText),
                              hintPenaltyPoints: quizHintPenalty,
                            })
                          }
                          className="px-4 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer shrink-0"
                        >
                          บันทึกค่าคำใบ้
                        </button>
                      </div>
                    </div>

                    {/* Google / Firebase Link Card */}
                    <FirebaseAdminLinkCard />

                    {/* Non-destructive Firebase / Legacy Cache Diagnostics */}
                    {(quizLoadDiagnostics.skipped.length > 0 || quizLoadDiagnostics.legacyCacheCount > 0) && (
                      <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-3 text-xs space-y-1.5">
                        <div className="flex items-start gap-2 text-amber-800 dark:text-amber-200 font-semibold">
                          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                          <div className="space-y-0.5">
                            <div>ตรวจสอบพบข้อมูลโจทย์ที่ต้องระวัง (ระบบไม่ได้ลบหรือเขียนทับฐานข้อมูล Firebase)</div>
                            <div className="text-[11px] font-normal text-amber-700 dark:text-amber-300">
                              แหล่งข้อมูล: <strong>{quizLoadDiagnostics.source === 'firebase' ? 'Firebase' : 'แคชในเครื่อง'}</strong>
                              {' '}• ข้อมูลดิบ <strong>{quizLoadDiagnostics.rawCount}</strong> ข้อ
                              {' '}• แสดงผลได้ <strong>{quizLoadDiagnostics.loadedCount}</strong> ข้อ
                              {quizLoadDiagnostics.skipped.length > 0 && <> • ข้าม <strong>{quizLoadDiagnostics.skipped.length}</strong> ข้อ</>}
                            </div>
                          </div>
                        </div>
                        {quizLoadDiagnostics.skipped.length > 0 && (
                          <details className="text-[11px] text-amber-800 dark:text-amber-200 pl-6">
                            <summary className="cursor-pointer font-semibold hover:underline">
                              ดูรายการที่ถูกข้าม ({quizLoadDiagnostics.skipped.length} ข้อ)
                            </summary>
                            <ul className="mt-1 space-y-0.5 list-disc pl-4 max-h-36 overflow-y-auto bgt-scroll">
                              {quizLoadDiagnostics.skipped.map((item) => (
                                <li key={item.id}>
                                  <span className="font-mono">{item.id}</span> — {item.preview} ({item.reason})
                                </li>
                              ))}
                            </ul>
                          </details>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* SUB-TAB 3: POOLS & JSON BACKUP */}
                {quizSubTab === 'pools' && (
                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bgt-scroll space-y-4 pr-1">
                    {/* Backup & Import JSON */}
                    <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white">
                          สำรอง &amp; นำเข้าโจทย์ (JSON)
                        </div>
                        <div className="text-[11px] text-slate-500">
                          โจทย์ปัจจุบันทั้งหมด {quizQuestions.length} ข้อ
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          ref={importQuizFileRef}
                          type="file"
                          accept=".json,application/json"
                          className="hidden"
                          onChange={(e) => {
                            void handleImportQuizJsonFile(e.target.files?.[0]);
                          }}
                        />
                        <button
                          type="button"
                          id="btnExportQuizJson"
                          onClick={handleExportQuizJson}
                          disabled={quizQuestions.length === 0}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 disabled:opacity-50 text-sky-700 dark:text-sky-300 text-xs font-bold cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>สำรอง JSON</span>
                        </button>
                        <button
                          type="button"
                          id="btnImportQuizJson"
                          disabled={importingQuizJson}
                          onClick={() => importQuizFileRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-50 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{importingQuizJson ? 'กำลังนำเข้า...' : 'นำเข้า JSON'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Separate Answer Pools (gamePool / characterPool / Legacy) */}
                    <div className="rounded-2xl border border-sky-500/30 bg-sky-500/5 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-sm flex items-center gap-1.5 text-slate-900 dark:text-white">
                          <Database className="w-4 h-4 text-sky-500" />
                          <span>คลังคำตอบแยกหมวด (gamePool &amp; characterPool)</span>
                        </div>
                        <div className="flex items-center gap-1 text-[11px] font-num">
                          <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold">
                            {gamePool.length} เกม
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 font-semibold">
                            {charPool.length} ตัวละคร
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPoolTab('games')}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border transition-colors ${
                            poolTab === 'games'
                              ? 'border-sky-500 bg-sky-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          คลังชื่อเกม ({gamePool.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setPoolTab('characters')}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border transition-colors ${
                            poolTab === 'characters'
                              ? 'border-fuchsia-500 bg-fuchsia-600 text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          คลังตัวละคร ({charPool.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setPoolTab('legacy')}
                          className={`px-3 py-1.5 rounded-lg text-[11px] font-bold cursor-pointer border transition-colors ${
                            poolTab === 'legacy'
                              ? 'border-slate-500 bg-slate-700 text-white'
                              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          คลังรวมสำรอง ({parseAnswerPoolText(quizPoolText).length})
                        </button>
                      </div>

                      {poolTab === 'games' && (
                        <div className="space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              value={newGameEn}
                              onChange={(e) => setNewGameEn(e.target.value)}
                              placeholder="ชื่อเกม (EN) เช่น Echo"
                              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                            />
                            <input
                              value={newGameTh}
                              onChange={(e) => setNewGameTh(e.target.value)}
                              placeholder="ชื่อเกม (TH) เช่น เอคโค่"
                              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                            />
                            <input
                              value={newGameModUrl}
                              onChange={(e) => setNewGameModUrl(e.target.value)}
                              placeholder="ลิงก์ม็อดไทย (ไม่บังคับ)"
                              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                const en = newGameEn.trim();
                                if (!en) {
                                  showToast('กรุณากรอกชื่อเกมภาษาอังกฤษก่อนเพิ่ม');
                                  return;
                                }
                                const id = slugifyGameId(en) || `game_${Date.now()}`;
                                if (gamePool.some((g) => g.id === id)) {
                                  showToast('มีเกมนี้อยู่ในคลังแล้ว');
                                  return;
                                }
                                const modUrl = sanitizeSafeHref(newGameModUrl) || undefined;
                                await adminSaveQuizSettings({
                                  gamePool: [
                                    ...gamePool,
                                    { id, en, th: newGameTh.trim() || en, ...(modUrl ? { modDownloadUrl: modUrl } : {}) },
                                  ],
                                });
                                setNewGameEn('');
                                setNewGameTh('');
                                setNewGameModUrl('');
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-bold cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>เพิ่มเกมเข้าคลัง</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => adminSaveQuizSettings({ gamePool: DEFAULT_GAME_POOL.map((g) => ({ ...g })) })}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>รีเซ็ตเป็น 11 เกมหลัก</span>
                            </button>
                          </div>
                          <div className="max-h-60 overflow-y-auto bgt-scroll space-y-1 pr-1">
                            {gamePool.map((g) => {
                              const safeMod = sanitizeSafeHref(g.modDownloadUrl);
                              return (
                                <div
                                  key={g.id}
                                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 text-[11px]"
                                >
                                  <div className="min-w-0">
                                    <div className="font-semibold truncate text-slate-900 dark:text-white">{formatGameLabel(g)}</div>
                                    {safeMod && (
                                      <a
                                        href={safeMod}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[10px] text-sky-600 dark:text-sky-400 hover:underline truncate inline-block max-w-xs"
                                      >
                                        {safeMod}
                                      </a>
                                    )}
                                  </div>
                                  <button
                                    type="button"
                                    aria-label={`ลบเกม ${g.en}`}
                                    onClick={async () => {
                                      if (gamePool.length <= 1) {
                                        showToast('ต้องเหลืออย่างน้อย 1 เกมในคลัง');
                                        return;
                                      }
                                      await adminSaveQuizSettings({ gamePool: gamePool.filter((item) => item.id !== g.id) });
                                    }}
                                    className="p-1 rounded hover:bg-rose-500/10 text-rose-500 cursor-pointer shrink-0"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {poolTab === 'characters' && (() => {
                        const filteredChars =
                          charPoolFilterGame === 'all'
                            ? charPool
                            : charPool.filter((c) => c.gameId === charPoolFilterGame);
                        return (
                          <div className="space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                              <select
                                value={newCharGameId}
                                onChange={(e) => setNewCharGameId(e.target.value)}
                                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                              >
                                {gamePool.map((g) => (
                                  <option key={g.id} value={g.id}>
                                    {g.en}
                                  </option>
                                ))}
                              </select>
                              <input
                                value={newCharEn}
                                onChange={(e) => setNewCharEn(e.target.value)}
                                placeholder="ชื่อตัวละคร (EN)"
                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                              />
                              <input
                                value={newCharTh}
                                onChange={(e) => setNewCharTh(e.target.value)}
                                placeholder="ชื่อตัวละคร (TH)"
                                className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                              />
                              <select
                                value={newCharTier}
                                onChange={(e) => setNewCharTier(e.target.value as QuizCharacterTier)}
                                className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs"
                              >
                                {(Object.keys(QUIZ_CHARACTER_TIER_META) as QuizCharacterTier[]).map((tier) => (
                                  <option key={tier} value={tier}>
                                    {QUIZ_CHARACTER_TIER_META[tier].label}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  const en = newCharEn.trim();
                                  if (!en) {
                                    showToast('กรุณากรอกชื่อตัวละครภาษาอังกฤษก่อนเพิ่ม');
                                    return;
                                  }
                                  const slug = slugifyGameId(en) || String(Date.now());
                                  const id = `${newCharGameId}_${newCharTier}_${slug}`;
                                  if (charPool.some((c) => c.id === id)) {
                                    showToast('มีตัวละครนี้อยู่ในเกมนี้แล้ว');
                                    return;
                                  }
                                  await adminSaveQuizSettings({
                                    characterPool: [
                                      ...charPool,
                                      { id, gameId: newCharGameId, en, th: newCharTh.trim() || en, tier: newCharTier },
                                    ],
                                  });
                                  setNewCharEn('');
                                  setNewCharTh('');
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-[11px] font-bold cursor-pointer"
                              >
                                <Plus className="w-3.5 h-3.5" />
                                <span>เพิ่มตัวละคร</span>
                              </button>
                              <div className="flex items-center gap-2">
                                <select
                                  value={charPoolFilterGame}
                                  onChange={(e) => setCharPoolFilterGame(e.target.value)}
                                  aria-label="กรองตัวละครตามเกม"
                                  className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-[11px]"
                                >
                                  <option value="all">ทุกเกม ({charPool.length})</option>
                                  {gamePool.map((g) => (
                                    <option key={g.id} value={g.id}>
                                      {g.en} ({charPool.filter((c) => c.gameId === g.id).length})
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() =>
                                    adminSaveQuizSettings({
                                      characterPool: DEFAULT_CHARACTER_POOL.map((c) => ({ ...c })),
                                    })
                                  }
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>รีเซ็ต</span>
                                </button>
                              </div>
                            </div>
                            <div className="max-h-60 overflow-y-auto bgt-scroll space-y-1 pr-1">
                              {filteredChars.map((c) => {
                                const gObj = getGameById(c.gameId, gamePool);
                                const tMeta = QUIZ_CHARACTER_TIER_META[c.tier];
                                return (
                                  <div
                                    key={c.id}
                                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 text-[11px]"
                                  >
                                    <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                                      <span className="font-semibold text-slate-900 dark:text-white truncate">{formatCharLabel(c)}</span>
                                      <span className={`px-1.5 py-0.2 rounded border text-[10px] font-bold ${tMeta.badgeCls}`}>
                                        {tMeta.shortLabel}
                                      </span>
                                      {gObj && <span className="text-[10px] text-slate-500">• {gObj.en}</span>}
                                    </div>
                                    <button
                                      type="button"
                                      aria-label={`ลบตัวละคร ${c.en}`}
                                      onClick={() =>
                                        adminSaveQuizSettings({
                                          characterPool: charPool.filter((item) => item.id !== c.id),
                                        })
                                      }
                                      className="p-1 rounded hover:bg-rose-500/10 text-rose-500 cursor-pointer shrink-0"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                    </button>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })()}

                      {poolTab === 'legacy' && (
                        <div className="space-y-2">
                          <textarea
                            rows={5}
                            value={quizPoolText}
                            onChange={(e) => setQuizPoolText(e.target.value)}
                            placeholder={'วางรายชื่อคำตอบสำรอง บรรทัดละ 1 คำตอบ เช่น:\nEcho\nArches\nThe Smoke Room\nTavern of Spear'}
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 text-xs leading-relaxed"
                          />
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() =>
                                adminSaveQuizSettings({
                                  answerPool: parseAnswerPoolText(quizPoolText),
                                  hintPenaltyPoints: quizHintPenalty,
                                })
                              }
                              className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer"
                            >
                              บันทึกคลังสำรอง
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* SUB-TAB 4: REPORTS INBOX */}
                {quizSubTab === 'reports' && (
                  <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain bgt-scroll pr-1">
                    <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-sm flex items-center gap-1.5 text-slate-900 dark:text-white">
                          <Flag className="w-4 h-4 text-rose-500" />
                          <span>กล่องแจ้งปัญหาโจทย์ ({quizReports.length} รายการ)</span>
                        </div>
                        {quizReports.length > 0 && (
                          <button
                            type="button"
                            onClick={() => adminClearQuizReports()}
                            className="px-3 py-1 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 text-[11px] font-bold cursor-pointer"
                          >
                            ล้างทั้งหมด
                          </button>
                        )}
                      </div>
                      {quizReports.length === 0 ? (
                        <div className="text-xs text-slate-500 flex items-center gap-1.5 py-6 justify-center">
                          <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          <span>ยังไม่มีรายงานปัญหาจากผู้เล่นในขณะนี้</span>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {quizReports.map((rep) => (
                            <div
                              key={rep.id}
                              className="rounded-xl border border-rose-500/25 bg-white dark:bg-slate-900/80 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="px-2 py-0.5 rounded-md bg-rose-500/15 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                                    {QUIZ_REPORT_REASON_META[rep.reason]}
                                  </span>
                                  <span className="font-semibold text-slate-900 dark:text-white truncate">{rep.prompt}</span>
                                </div>
                                {rep.detail && (
                                  <p className="text-[11px] text-slate-600 dark:text-slate-300 break-words">
                                    รายละเอียด: {rep.detail}
                                  </p>
                                )}
                                <div className="text-[10px] text-slate-400">
                                  ผู้แจ้ง: {rep.reporterName} •{' '}
                                  {new Date(rep.ts).toLocaleString('th-TH', {
                                    dateStyle: 'short',
                                    timeStyle: 'short',
                                  })}
                                </div>
                              </div>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {quizQuestions.some((q) => q.id === rep.questionId) && (
                                  <button
                                    type="button"
                                    onClick={() => openQuizQuestionForEdit(rep.questionId)}
                                    className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold cursor-pointer"
                                  >
                                    แก้ไขโจทย์
                                  </button>
                                )}
                                <button
                                  type="button"
                                  aria-label={`ปิดรายการแจ้งปัญหา ${rep.prompt}`}
                                  onClick={() => adminDismissQuizReport(rep.id)}
                                  className="p-1.5 rounded-lg hover:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 cursor-pointer"
                                  title="ทำเครื่องหมายว่าแก้ไขแล้ว"
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          {/* TAB: Eval Games Manager */}
          {adminModalTab === 'eval' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-500/35 bg-emerald-500/5 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-display font-bold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
                      <Star className="w-4 h-4 text-emerald-500" />
                      <span>{evalEditId ? 'แก้ไขเกมประเมิน' : 'เพิ่มเกมใหม่เข้าหน้าประเมินคุณภาพงานแปลไทย'}</span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      บันทึกขึ้นฐานข้อมูล Firebase อัตโนมัติ แสดงให้ผู้ใช้เห็นทันทีทั้งคอมและมือถือ
                    </p>
                  </div>
                  {evalEditId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEvalEditId(null);
                        setEvalGameName('');
                        setEvalGameTag('VN');
                        setEvalGameImg('');
                      }}
                      className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer shrink-0"
                    >
                      ยกเลิกแก้ไข
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="sm:col-span-3 space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      ชื่อเกม (ไม่ต้องพิมพ์ [VN] / [RPG] เดี๋ยวระบบเติมให้เอง)
                    </label>
                    <input
                      value={evalGameName}
                      onChange={(e) => setEvalGameName(e.target.value)}
                      placeholder="เช่น My Visual Novel"
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">ประเภท</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['VN', 'RPG'] as const).map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setEvalGameTag(tag)}
                          className={`py-2 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                            evalGameTag === tag
                              ? 'bg-emerald-600 border-emerald-500 text-white'
                              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {evalGameName.trim() && (
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium">
                    ชื่อที่จะส่งเข้าแบบประเมิน: <strong>[{evalGameTag}] {evalGameName.trim().replace(/^\[(VN|RPG)\]\s*/i, '')}</strong>
                  </div>
                )}

                <ImageField
                  label="ภาพปกเกม (วางลิงก์ / images/... หรืออัปโหลดไฟล์)"
                  value={evalGameImg}
                  onChange={setEvalGameImg}
                  showToast={showToast}
                />

                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-200 leading-relaxed">
                  หมายเหตุ: ถ้าช่องชื่อเกมใน Google Form เป็นแบบตัวเลือก (Dropdown/Multiple Choice) อย่าลืมเพิ่มชื่อ{' '}
                  <strong>[{evalGameTag}] {evalGameName.trim().replace(/^\[(VN|RPG)\]\s*/i, '') || 'ชื่อเกม'}</strong>{' '}
                  ลงใน Google Form ด้วยเพื่อให้บันทึกผลตรงกัน
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={evalSaving || !evalGameName.trim()}
                    onClick={async () => {
                      setEvalSaving(true);
                      const ok = await adminSaveEvalGame({
                        id: evalEditId || undefined,
                        name: evalGameName,
                        tag: evalGameTag,
                        img: evalGameImg,
                      });
                      setEvalSaving(false);
                      if (ok) {
                        setEvalEditId(null);
                        setEvalGameName('');
                        setEvalGameTag('VN');
                        setEvalGameImg('');
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                  >
                    {evalEditId ? <Save className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    <span>{evalSaving ? 'กำลังบันทึก...' : evalEditId ? 'บันทึกการแก้ไข' : 'เพิ่มเกมประเมิน'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminModalOpen(false);
                      setPage('eval');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer"
                  >
                    <span>เปิดดูหน้าประเมิน</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700 dark:text-slate-200">
                  เกมที่จัดการใน Firebase ({customEvalGames.length} รายการ — กดซ่อนเพื่อไม่แสดงบนหน้าประเมินโดยไม่ลบข้อมูล)
                </div>
                {customEvalGames.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-5 text-center text-xs text-slate-500">
                    ยังไม่มีรายการปรับแต่งใน Firebase — หน้าประเมินจะรวมเกมจาก Thai Mod Hub และ itch.io ให้โดยอัตโนมัติครับ
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {customEvalGames.map((g) => (
                      <div
                        key={g.id || g.name}
                        className={`rounded-2xl border p-2.5 flex items-center gap-3 ${
                          g.hidden
                            ? 'border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 opacity-75'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70'
                        }`}
                      >
                        <div className="w-16 h-12 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 shrink-0 bg-slate-100 dark:bg-slate-800">
                          {sanitizeSafeImageSrc(g.img) ? (
                            <SmartImage src={g.img} alt={g.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-400">
                              <ImageIcon className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0">
                              {g.tag}
                            </span>
                            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                              {g.name.replace(/^\[(VN|RPG)\]\s*/i, '')}
                            </span>
                          </div>
                          <div className="text-[10px] text-slate-400 truncate mt-0.5">
                            {g.hidden ? 'ซ่อนจากหน้าประเมิน • ' : ''}
                            {g.name}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              if (!g.id) return;
                              void adminSaveEvalGame({
                                id: g.id,
                                name: g.name,
                                tag: g.tag,
                                img: g.img || '',
                                hidden: !g.hidden,
                              });
                            }}
                            aria-label={g.hidden ? 'แสดงเกมบนหน้าประเมิน' : 'ซ่อนเกมจากหน้าประเมิน'}
                            title={g.hidden ? 'แสดงเกมบนหน้าประเมิน' : 'ซ่อนเกมจากหน้าประเมิน'}
                            className={`p-2 rounded-lg cursor-pointer transition-colors ${
                              g.hidden
                                ? 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-emerald-600'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {g.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEvalEditId(g.id || null);
                              setEvalGameName(g.name.replace(/^\[(VN|RPG)\]\s*/i, ''));
                              setEvalGameTag(g.tag);
                              setEvalGameImg(g.img || '');
                            }}
                            aria-label="แก้ไขเกม"
                            className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 hover:text-amber-600 cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (g.id) void adminDeleteEvalGame(g.id);
                              if (evalEditId === g.id) {
                                setEvalEditId(null);
                                setEvalGameName('');
                                setEvalGameImg('');
                              }
                            }}
                            aria-label="ลบเกม"
                            className="p-2 rounded-lg hover:bg-rose-500/10 text-slate-500 hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <details className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 p-3">
                <summary className="text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none">
                  ดึงรายชื่อจาก Thai Mod Hub / itch.io เพื่อแก้ไขหรือกดซ่อน ({catalogGames.length + LEGACY_ITCH_EVAL_GAMES.length} เกม)
                </summary>
                <div className="space-y-3 mt-2.5">
                  {catalogGames.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="text-[10.5px] font-bold text-emerald-600 dark:text-emerald-400">
                        Thai Mod Hub ({catalogGames.length})
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {catalogGames.map((g) => {
                          const tag: 'VN' | 'RPG' =
                            `${g.category} ${g.tags.join(' ')}`.toLowerCase().includes('rpg') ? 'RPG' : 'VN';
                          return (
                            <button
                              key={`tmh_${g.id}`}
                              type="button"
                              onClick={() => {
                                setEvalEditId(null);
                                setEvalGameName(g.name);
                                setEvalGameTag(tag);
                                setEvalGameImg(g.bannerUrl || g.iconUrl || '');
                              }}
                              className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 hover:border-emerald-500/50 text-left text-[11px] text-slate-600 dark:text-slate-300 truncate cursor-pointer"
                            >
                              + [{tag}] {g.name}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <div className="space-y-1.5">
                    <div className="text-[10.5px] font-bold text-rose-600 dark:text-rose-400">
                      itch.io เวอร์ชันเก่า ({LEGACY_ITCH_EVAL_GAMES.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {LEGACY_ITCH_EVAL_GAMES.map((g) => (
                        <button
                          key={`itch_${g.name}`}
                          type="button"
                          onClick={() => {
                            setEvalEditId(null);
                            setEvalGameName(g.name.replace(/^\[(VN|RPG)\]\s*/i, ''));
                            setEvalGameTag(g.tag === 'RPG' ? 'RPG' : 'VN');
                            setEvalGameImg(g.img || '');
                          }}
                          className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 hover:border-emerald-500/50 text-left text-[11px] text-slate-600 dark:text-slate-300 truncate cursor-pointer"
                        >
                          + {g.name}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="text-[10.5px] font-bold text-slate-500 dark:text-slate-400">
                      รายชื่ออ้างอิงเดิม ({GAMES_LIST.length})
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {GAMES_LIST.map((g) => (
                        <button
                          key={g.name}
                          type="button"
                          onClick={() => {
                            setEvalEditId(null);
                            setEvalGameName(g.name.replace(/^\[(VN|RPG)\]\s*/i, ''));
                            setEvalGameTag(g.tag === 'RPG' ? 'RPG' : 'VN');
                            setEvalGameImg(g.img || '');
                          }}
                          className="px-2.5 py-2 rounded-lg bg-white dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 hover:border-emerald-500/50 text-left text-[11px] text-slate-600 dark:text-slate-300 truncate cursor-pointer"
                        >
                          + {g.name}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </details>
            </div>
          )}

          {/* TAB 6: Slips & Ranks */}
          {adminModalTab === 'slips' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-sm">สลิปรอตรวจสอบ &amp; ผู้สนับสนุน</div>
                  <div className="text-xs text-slate-500">มีทั้งหมด {pendingSlips} รายการที่รอการอนุมัติ</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAdminModalOpen(false);
                    setPage('donate');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer"
                >
                  <span>เปิดหน้าโดเนทเต็มจอ</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
              <AdminSlipReviewPanel compact showLockedNotice />
              <SupporterAdminForm />
            </div>
          )}

          {/* TAB 6: System Tests */}
          {adminModalTab === 'system' && (
            <div className="space-y-3">
              <FirebaseAdminLinkCard />
              <UserRoleTierAdminCard />
              <div className="rounded-2xl border border-rose-500/35 bg-rose-500/5 p-4 space-y-3">
                <div className="font-semibold text-sm flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                  <Skull className="w-4 h-4" />
                  <span>ทดสอบโหมดจิตวิทยา ARCHIVE #000 (666)</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  ไม่มีตัวละครและไม่มีจั้มสแกร์ดัง — เลือกทดสอบแยกทั้ง 2 เส้นทางที่บรรยากาศและเสียงต่างกันชัดเจน
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAdminModalOpen(false);
                      triggerHorrorMode(1, 'search_666', '666');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-cyan-900 hover:bg-cyan-800 text-cyan-50 text-xs font-bold cursor-pointer"
                  >
                    ทดสอบสายค้นหา 666 (เฝ้าดู)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdminModalOpen(false);
                      triggerHorrorMode(1, 'reload_burst', 'F5_LOOP');
                    }}
                    className="px-3.5 py-2 rounded-xl bg-rose-800 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    ทดสอบสายรีเฟรช &gt;5 (เทปเน่า)
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm">สถานะ PROTO-AI: {protoCorrupted ? '🩸 โดนคำสาป' : '💙 ปกติ'}</div>
                  <div className="text-xs text-slate-500">สลับสถานะบิดเบี้ยวเพื่อเช็กภาพและข้อความ</div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setProtoCorrupted(!protoCorrupted)}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    {protoCorrupted ? 'เปลี่ยนเป็นปกติ' : 'จำลองโดนคำสาป'}
                  </button>
                  {protoCorrupted && (
                    <button
                      type="button"
                      onClick={resetProtoCorruption}
                      className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>ฟื้นฟู</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
      <ProjectCompleteModal
        project={celebrateProject}
        siteLang={siteLang}
        onClose={() => setCelebrateProject(null)}
        onExportCard={(p) => {
          setCelebrateProject(null);
          setExportProject(p);
        }}
        onAnnounceDiscord={(p) => {
          setCelebrateProject(null);
          setAnnounceCandidate({
            title: p.title,
            status: p.status,
            progress: Math.max(0, Math.min(100, Math.round(Number(p.progress) || 0))),
            note: p.note || '',
            coverUrl: p.cover || '',
            linkUrl: p.url || '',
            genre: p.genre || '',
          });
        }}
      />
      <ProgressCardExportModal
        project={exportProject}
        siteLang={siteLang}
        onClose={() => setExportProject(null)}
        showToast={showToast}
        onPostToDiscord={(pngDataUrl) => {
          const target = exportProject;
          setExportProject(null);
          if (!target) return;
          setAnnounceCandidate({
            title: target.title,
            status: target.status,
            progress: Math.max(0, Math.min(100, Math.round(Number(target.progress) || 0))),
            note: target.note || '',
            coverUrl: target.cover || '',
            linkUrl: target.url || '',
            genre: target.genre || '',
            exportedPngDataUrl: pngDataUrl,
          });
        }}
      />
      <DiscordAnnounceModal
        candidate={announceCandidate}
        onClose={() => setAnnounceCandidate(null)}
        onSuccess={(msg) => showToast(msg)}
      />
    </div>
  );
}
