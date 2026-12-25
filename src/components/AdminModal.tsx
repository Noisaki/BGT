import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  Copy,
  Database,
  Download,
  ExternalLink,
  Flag,
  FlaskConical,
  Gamepad2,
  Lock,
  Megaphone,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Skull,
  Trash2,
  Unlock,
  Upload,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { PROJECT_STATUS_META } from '../lib/constants';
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
  QUIZ_REPORT_REASON_META,
  formatCharLabel,
  formatGameLabel,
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
  isVerifiedVoteAdmin,
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
  validateImageUploadFile,
} from '../lib/rules';
import type { ProjectStatus } from '../lib/types';
import { FirebaseAdminLinkCard } from './FirebaseAdminLinkCard';
import { SmartImage } from './SmartImage';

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
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  showToast: (msg: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleUpload = async (file?: File | null) => {
    if (!file) return;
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

  return (
    <div className="space-y-1.5">
      <label className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{label}</label>
      <div className="flex gap-2">
        <input
          value={value.startsWith('data:image/') ? '' : value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={value.startsWith('data:image/') ? 'อัปโหลดรูปภาพแล้ว (วางลิงก์ใหม่เพื่อเปลี่ยน)' : 'https://... หรือ images/...'}
          className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
        />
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
          <span>อัปโหลด</span>
        </button>
      </div>
      {sanitizeSafeImageSrc(value) && (
        <div className="relative w-32 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
          <SmartImage src={value} alt={label} className="w-full h-full object-cover" />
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
          <audio src={value} controls className="h-8 flex-1 max-w-sm" />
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

interface AnswerPickerOption {
  key: string;
  value: string;
  secondary?: string;
  badge?: string;
  badgeCls?: string;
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
}: {
  value: string;
  onChange: (val: string) => void;
  onSelectMeta?: (meta: { gameId?: string; tier?: QuizCharacterTier }) => void;
  answerType: QuizAnswerType;
  gameId: string;
  gamePool: QuizGameItem[];
  characterPool: QuizCharacterItem[];
  legacyPool: string[];
}) {
  const [open, setOpen] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const [isFiltering, setIsFiltering] = useState(false);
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
        items.push({
          key: `char_${c.id}`,
          value: label,
          secondary: gObj ? gObj.en : c.gameId,
          badge: tMeta.shortLabel,
          badgeCls: tMeta.badgeCls,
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
      items.push({
        key: `legacy_${clean.toLowerCase()}`,
        value: clean,
        badge: 'คลังสำรอง',
        badgeCls: 'bg-slate-500/15 text-slate-600 dark:text-slate-300 border-slate-500/30',
        group: 'legacy',
        searchText: clean.toLowerCase(),
      });
    }

    return items;
  }, [answerType, gameId, gamePool, characterPool, legacyPool]);

  const query = isFiltering ? value.trim().toLowerCase() : '';
  const filteredOptions = useMemo(() => {
    if (!query) return allOptions;
    return allOptions.filter((opt) => opt.searchText.includes(query));
  }, [allOptions, query]);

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

      {open && (
        <div className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden">
          <div className="px-3 py-1.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between gap-2 text-[10px] text-slate-500">
            <span>
              {answerType === 'character'
                ? `คลังตัวละคร (${filteredOptions.length} รายการ)${selectedGameName ? ` • เน้นเกม ${selectedGameName} ก่อน` : ''}`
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
  { id: 'quiz', label: 'มินิเกม', icon: Gamepad2 },
  { id: 'slips', label: 'สลิป & ยศ', icon: ShieldCheck },
  { id: 'system', label: 'ทดสอบระบบ', icon: Wrench },
] as const;

export function AdminModal() {
  const {
    currentUser,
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
    adminSaveThaiModHub,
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
  const [postImage, setPostImage] = useState('');
  const [postLinkUrl, setPostLinkUrl] = useState('');
  const [postLinkLabel, setPostLinkLabel] = useState('');
  const [postPinned, setPostPinned] = useState(false);

  // Project form
  const [projTitle, setProjTitle] = useState('');
  const [projStatus, setProjStatus] = useState<ProjectStatus>('translating');
  const [projProgress, setProjProgress] = useState(0);
  const [projCover, setProjCover] = useState('');
  const [projUrl, setProjUrl] = useState('');
  const [projDevName, setProjDevName] = useState('');
  const [projNote, setProjNote] = useState('');
  const [projPinned, setProjPinned] = useState(false);

  // Dev form
  const [devName, setDevName] = useState('');
  const [devRole, setDevRole] = useState('Original Creator');
  const [devBio, setDevBio] = useState('');
  const [devAvatar, setDevAvatar] = useState('');
  const [devBanner, setDevBanner] = useState('');
  const [devUrl, setDevUrl] = useState('');
  const [devXUrl, setDevXUrl] = useState('');

  // Quiz form
  const [quizMode, setQuizMode] = useState<QuizMode>('character');
  const [quizDiff, setQuizDiff] = useState<QuizDifficulty>('medium');
  const [quizGameId, setQuizGameId] = useState<string>('');
  const [quizAnswerType, setQuizAnswerType] = useState<QuizAnswerType>('character');
  const [quizCharTier, setQuizCharTier] = useState<QuizCharacterTier>('main');
  const [quizModUrl, setQuizModUrl] = useState('');
  const [quizRevealStyle, setQuizRevealStyle] = useState<CgRevealStyle>('grid');
  const [quizPrompt, setQuizPrompt] = useState('');
  const [quizMedia, setQuizMedia] = useState('');
  const [quizHint, setQuizHint] = useState('');
  const [quizNote, setQuizNote] = useState('');
  const [quizTime, setQuizTime] = useState(10);
  const [quizBaseScore, setQuizBaseScore] = useState(100);
  const [quizAudioStart, setQuizAudioStart] = useState(0);
  const [quizUsePool, setQuizUsePool] = useState(false);
  const [quizCorrectAnswer, setQuizCorrectAnswer] = useState('');
  const [quizChoiceCount, setQuizChoiceCount] = useState(4);
  const [quizChoices, setQuizChoices] = useState<string[]>(['', '', '', '']);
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
      setPostImage(target.image || '');
      setPostLinkUrl(target.linkUrl || '');
      setPostLinkLabel(target.linkLabel || '');
      setPostPinned(Boolean(target.pinned));
    } else {
      setPostTitle('');
      setPostBody('');
      setPostImage('');
      setPostLinkUrl('');
      setPostLinkLabel('');
      setPostPinned(false);
    }
  }, [adminEditPostId, posts, adminModalOpen]);

  useEffect(() => {
    const target = projects.find((p) => p.id === adminEditProjectId);
    if (target) {
      setProjTitle(target.title);
      setProjStatus(target.status);
      setProjProgress(target.progress);
      setProjCover(target.cover || '');
      setProjUrl(target.url || '');
      setProjDevName(target.devName || '');
      setProjNote(target.note || '');
      setProjPinned(Boolean(target.pinned));
    } else {
      setProjTitle('');
      setProjStatus('translating');
      setProjProgress(0);
      setProjCover('');
      setProjUrl('');
      setProjDevName('');
      setProjNote('');
      setProjPinned(false);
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
      setQuizModUrl(target.modDownloadUrl || '');
      setQuizRevealStyle(target.revealStyle || 'grid');
      setQuizPrompt(target.prompt);
      setQuizMedia(target.mediaUrl);
      setQuizHint(getQuestionHintsList(target).join('\n'));
      setQuizNote(target.answerNote || '');
      setQuizTime(target.timeLimitSec);
      setQuizBaseScore(target.baseScore);
      setQuizAudioStart(Number(target.audioStartSec) || 0);
      setQuizUsePool(target.useAnswerPool === true);
      setQuizCorrectAnswer(target.correctAnswer || target.choices[target.correctIndex] || '');
      setQuizChoiceCount(Math.min(4, Math.max(2, Number(target.choiceCount) || 4)));
      setQuizChoices([
        target.choices[0] || '',
        target.choices[1] || '',
        target.choices[2] || '',
        target.choices[3] || '',
      ]);
      setQuizCorrectIdx(target.correctIndex);
    } else {
      setQuizMode('character');
      setQuizDiff('medium');
      setQuizGameId('');
      setQuizAnswerType('character');
      setQuizCharTier('main');
      setQuizModUrl('');
      setQuizRevealStyle('grid');
      setQuizPrompt('');
      setQuizMedia('');
      setQuizHint('');
      setQuizNote('');
      setQuizTime(QUIZ_DIFFICULTY_META.medium.defaultTimeSec);
      setQuizBaseScore(QUIZ_DIFFICULTY_META.medium.defaultBaseScore);
      setQuizAudioStart(0);
      setQuizUsePool((quizSettings.answerPool || []).length >= 2);
      setQuizCorrectAnswer('');
      setQuizChoiceCount(4);
      setQuizChoices(['', '', '', '']);
      setQuizCorrectIdx(0);
    }
  }, [adminEditQuizId, quizQuestions, adminModalOpen, quizSettings.answerPool]);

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
        className="w-full max-w-3xl max-h-[90vh] rounded-3xl border border-amber-500/40 bg-white dark:bg-[#0F172A] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-amber-500/10">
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
        <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto bgt-scroll">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = adminModalTab === t.id;
            const showReportBadge = t.id === 'quiz' && quizReports.length > 0;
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
        <div className="flex-1 overflow-y-auto bgt-scroll p-5 space-y-4">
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
                  <label className="text-[11px] font-semibold text-slate-500">ลิงก์ดาวน์โหลดมือถือ (Android / iOS)</label>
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
          {adminModalTab === 'posts' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/70 dark:bg-slate-900/50">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">
                    {adminEditPostId ? 'แก้ไขโพสต์ข่าวสาร' : 'สร้างโพสต์ใหม่'}
                  </h3>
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
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input
                    type="checkbox"
                    checked={postPinned}
                    onChange={(e) => setPostPinned(e.target.checked)}
                    className="accent-amber-500"
                  />
                  <span>ปักหมุดโพสต์นี้ไว้ด้านบน</span>
                </label>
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
                      image: postImage,
                      linkUrl: postLinkUrl,
                      linkLabel: postLinkLabel,
                      pinned: postPinned,
                    });
                    if (ok) {
                      setAdminEditPostId(null);
                      setPostTitle('');
                      setPostBody('');
                      setPostImage('');
                      setPostLinkUrl('');
                      setPostLinkLabel('');
                      setPostPinned(false);
                    }
                  }}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{adminEditPostId ? 'บันทึกการแก้ไขโพสต์' : 'เผยแพร่โพสต์'}</span>
                </button>
              </div>

              <div className="space-y-2">
                {posts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-xs truncate">
                        {p.pinned ? '📌 ' : ''}
                        {p.title}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate">{p.body}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setAdminEditPostId(p.id)}
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-sky-500 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => adminDeletePost(p.id)}
                        className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: Projects */}
          {adminModalTab === 'projects' && (
            <div className="space-y-4">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 bg-slate-50/70 dark:bg-slate-900/50">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm">
                    {adminEditProjectId ? 'แก้ไขโปรเจกต์แปล' : 'เพิ่มโปรเจกต์แปลใหม่'}
                  </h3>
                  {adminEditProjectId && (
                    <button type="button" onClick={() => setAdminEditProjectId(null)} className="text-xs text-slate-500 cursor-pointer">
                      + สร้างใหม่
                    </button>
                  )}
                </div>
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
                <div className="grid grid-cols-2 gap-3">
                  <select
                    value={projStatus}
                    onChange={(e) => setProjStatus(e.target.value as ProjectStatus)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    {Object.entries(PROJECT_STATUS_META).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={projProgress}
                    onChange={(e) => setProjProgress(Number(e.target.value))}
                    placeholder="ความคืบหน้า %"
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-num"
                  />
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
                <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
                  <input type="checkbox" checked={projPinned} onChange={(e) => setProjPinned(e.target.checked)} className="accent-amber-500" />
                  <span>ปักหมุดไว้บนสุด</span>
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    if (!projTitle.trim()) {
                      showToast('กรุณากรอกชื่อเกม');
                      return;
                    }
                    const ok = await adminSaveProject({
                      id: adminEditProjectId || undefined,
                      title: projTitle,
                      status: projStatus,
                      progress: projProgress,
                      cover: projCover,
                      url: projUrl,
                      devName: projDevName,
                      note: projNote,
                      pinned: projPinned,
                    });
                    if (ok) setAdminEditProjectId(null);
                  }}
                  className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer"
                >
                  {adminEditProjectId ? 'บันทึกการแก้ไขโปรเจกต์' : 'เพิ่มโปรเจกต์'}
                </button>
              </div>
              <div className="space-y-1.5">
                {projects.map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60">
                    <div className="min-w-0">
                      <div className="font-semibold text-xs truncate">{p.title}</div>
                      <div className="text-[10px] text-slate-400">{p.progress}% • {PROJECT_STATUS_META[p.status]?.label}</div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button type="button" onClick={() => setAdminEditProjectId(p.id)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-sky-500 cursor-pointer">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => adminDeleteProject(p.id)} className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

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
                <ImageField label="รูปโปรไฟล์ (Avatar)" value={devAvatar} onChange={setDevAvatar} showToast={showToast} />
                <ImageField label="รูปแบนเนอร์ (Banner)" value={devBanner} onChange={setDevBanner} showToast={showToast} />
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

          {/* TAB 5: Quiz Minigame Question Manager */}
          {adminModalTab === 'quiz' && (
            <div className="space-y-4">
              {/* Availability Toggle Control */}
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
                    className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => adminSaveQuizSettings({ closedMessage: quizClosedMsg })}
                    className="px-3.5 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold cursor-pointer shrink-0"
                  >
                    บันทึกข้อความ
                  </button>
                </div>

                {/* Maintenance Mode + Test Mode Row */}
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
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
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
                      <button
                        type="button"
                        id="btnEnterQuizTestMode"
                        onClick={() => {
                          setQuizTestMode(true);
                          setAdminModalOpen(false);
                          setPage('gacha');
                          showToast('🧪 เข้าสู่โหมดทดสอบมินิเกม (ไม่บันทึกลงตารางคะแนนจริง)');
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer transition-colors"
                      >
                        <FlaskConical className="w-3.5 h-3.5" />
                        <span>โหมดทดสอบ (Test Mode)</span>
                      </button>
                    </div>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={quizMaintMsg}
                      onChange={(e) => setQuizMaintMsg(e.target.value)}
                      maxLength={200}
                      placeholder="ข้อความแจ้งผู้เล่นตอนโหมดปิดปรับปรุง..."
                      className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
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

              {/* Separate Answer Pools (gamePool / characterPool / Legacy) & Hint Penalty */}
              <div className="rounded-2xl border border-sky-500/30 bg-sky-500/5 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-semibold text-sm flex items-center gap-1.5 text-slate-900 dark:text-white">
                    <Database className="w-4 h-4 text-sky-500" />
                    <span>คลังคำตอบแยกหมวด (gamePool &amp; characterPool)</span>
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-num">
                    <span className="px-2 py-0.5 rounded-md bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold">
                      {(quizSettings.gamePool || DEFAULT_GAME_POOL).length} เกม
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300 font-semibold">
                      {(quizSettings.characterPool || DEFAULT_CHARACTER_POOL).length} ตัวละคร
                    </span>
                  </div>
                </div>

                {/* Pool sub-tabs */}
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
                    คลังชื่อเกม ({(quizSettings.gamePool || DEFAULT_GAME_POOL).length})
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
                    คลังตัวละคร ({(quizSettings.characterPool || DEFAULT_CHARACTER_POOL).length})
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

                {/* Game Pool Editor */}
                {poolTab === 'games' && (() => {
                  const games = quizSettings.gamePool || DEFAULT_GAME_POOL;
                  return (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          value={newGameEn}
                          onChange={(e) => setNewGameEn(e.target.value)}
                          placeholder="ชื่อเกม (EN) เช่น Echo"
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <input
                          value={newGameTh}
                          onChange={(e) => setNewGameTh(e.target.value)}
                          placeholder="ชื่อเกม (TH) เช่น เอคโค่"
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <input
                          value={newGameModUrl}
                          onChange={(e) => setNewGameModUrl(e.target.value)}
                          placeholder="ลิงก์ม็อดไทย (ไม่บังคับ)"
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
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
                            if (games.some((g) => g.id === id)) {
                              showToast('มีเกมนี้อยู่ในคลังแล้ว');
                              return;
                            }
                            const modUrl = sanitizeSafeHref(newGameModUrl) || undefined;
                            await adminSaveQuizSettings({
                              gamePool: [
                                ...games,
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
                      <div className="max-h-48 overflow-y-auto bgt-scroll space-y-1 pr-1">
                        {games.map((g) => {
                          const safeMod = sanitizeSafeHref(g.modDownloadUrl);
                          return (
                            <div
                              key={g.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 text-[11px]"
                            >
                              <div className="min-w-0">
                                <div className="font-semibold truncate text-slate-900 dark:text-white">
                                  {formatGameLabel(g)}
                                </div>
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
                                  if (games.length <= 1) {
                                    showToast('ต้องเหลืออย่างน้อย 1 เกมในคลัง');
                                    return;
                                  }
                                  await adminSaveQuizSettings({ gamePool: games.filter((item) => item.id !== g.id) });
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
                  );
                })()}

                {/* Character Pool Editor */}
                {poolTab === 'characters' && (() => {
                  const games = quizSettings.gamePool || DEFAULT_GAME_POOL;
                  const chars = quizSettings.characterPool || DEFAULT_CHARACTER_POOL;
                  const filteredChars =
                    charPoolFilterGame === 'all'
                      ? chars
                      : chars.filter((c) => c.gameId === charPoolFilterGame);
                  return (
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
                        <select
                          value={newCharGameId}
                          onChange={(e) => setNewCharGameId(e.target.value)}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        >
                          {games.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.en}
                            </option>
                          ))}
                        </select>
                        <input
                          value={newCharEn}
                          onChange={(e) => setNewCharEn(e.target.value)}
                          placeholder="ชื่อตัวละคร (EN)"
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <input
                          value={newCharTh}
                          onChange={(e) => setNewCharTh(e.target.value)}
                          placeholder="ชื่อตัวละคร (TH)"
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                        />
                        <select
                          value={newCharTier}
                          onChange={(e) => setNewCharTier(e.target.value as QuizCharacterTier)}
                          className="px-2.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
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
                            if (chars.some((c) => c.id === id)) {
                              showToast('มีตัวละครนี้อยู่ในเกมนี้แล้ว');
                              return;
                            }
                            await adminSaveQuizSettings({
                              characterPool: [
                                ...chars,
                                {
                                  id,
                                  gameId: newCharGameId,
                                  en,
                                  th: newCharTh.trim() || en,
                                  tier: newCharTier,
                                },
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
                            className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px]"
                          >
                            <option value="all">ทุกเกม ({chars.length})</option>
                            {games.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.en} ({chars.filter((c) => c.gameId === g.id).length})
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
                      <div className="max-h-52 overflow-y-auto bgt-scroll space-y-1 pr-1">
                        {filteredChars.map((c) => {
                          const gObj = getGameById(c.gameId, games);
                          const tMeta = QUIZ_CHARACTER_TIER_META[c.tier];
                          return (
                            <div
                              key={c.id}
                              className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 text-[11px]"
                            >
                              <div className="min-w-0 flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-slate-900 dark:text-white truncate">
                                  {formatCharLabel(c)}
                                </span>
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
                                    characterPool: chars.filter((item) => item.id !== c.id),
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

                {/* Legacy Master Pool Editor */}
                {poolTab === 'legacy' && (
                  <textarea
                    rows={4}
                    value={quizPoolText}
                    onChange={(e) => setQuizPoolText(e.target.value)}
                    placeholder={'วางรายชื่อคำตอบสำรอง บรรทัดละ 1 คำตอบ เช่น:\nEcho\nArches\nThe Smoke Room\nTavern of Spear'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed"
                  />
                )}

                {/* Always-visible Hint Penalty Setting */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-sky-500/20">
                  <div className="flex items-center gap-2 text-xs">
                    <label className="text-slate-600 dark:text-slate-300 shrink-0">
                      หักคะแนนต่อการใช้คำใบ้ 1 ครั้ง:
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={500}
                      value={quizHintPenalty}
                      onChange={(e) =>
                        setQuizHintPenalty(Math.max(0, Math.min(500, Math.round(Number(e.target.value) || 0))))
                      }
                      className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-num"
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
                    className="px-4 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    บันทึกค่าคำใบ้ &amp; คลังสำรอง
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm">
                    {adminEditQuizId ? 'แก้ไขโจทย์ทายปริศนา' : 'สร้างโจทย์ทายปริศนาใหม่'}
                  </span>
                  {adminEditQuizId && (
                    <button
                      type="button"
                      onClick={() => setAdminEditQuizId(null)}
                      className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                    >
                      + สร้างข้อใหม่
                    </button>
                  )}
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-500">โหมดเกม (3 ประเภท)</label>
                  <select
                    value={normalizeQuizMode(quizMode)}
                    onChange={(e) => {
                      const nextMode = e.target.value as QuizMode;
                      setQuizMode(nextMode);
                      setQuizMedia('');
                      if (!adminEditQuizId) {
                        setQuizAnswerType(nextMode === 'character' ? 'character' : 'game');
                      }
                    }}
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  >
                    {ACTIVE_QUIZ_MODES.map((m) => (
                      <option key={m} value={m}>
                        {QUIZ_MODE_META[m].label}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-slate-400 mt-1">
                    โหมดทายฉาก/พื้นหลังรวมโจทย์ Event CG เก่าเข้าด้วยกันอัตโนมัติ — ระดับความยากและเวลาตอบกำหนดจากฝั่งผู้เล่น
                  </p>
                </div>

                {/* v4 Metadata: gameId, answerType, characterTier, modDownloadUrl */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">เกมอ้างอิง (gameId)</label>
                    <select
                      value={quizGameId}
                      onChange={(e) => {
                        const nextId = e.target.value;
                        setQuizGameId(nextId);
                        const gObj = getGameById(nextId, quizSettings.gamePool || DEFAULT_GAME_POOL);
                        if (gObj?.modDownloadUrl && !quizModUrl.trim()) {
                          setQuizModUrl(gObj.modDownloadUrl);
                        }
                      }}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      <option value="">-- ไม่ระบุเกม --</option>
                      {(quizSettings.gamePool || DEFAULT_GAME_POOL).map((g) => (
                        <option key={g.id} value={g.id}>
                          {formatGameLabel(g)}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">คลังคำตอบหลอก (answerType)</label>
                    <select
                      value={quizAnswerType}
                      onChange={(e) => setQuizAnswerType(e.target.value as QuizAnswerType)}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      {(Object.keys(QUIZ_ANSWER_TYPE_META) as QuizAnswerType[]).map((t) => (
                        <option key={t} value={t}>
                          {QUIZ_ANSWER_TYPE_META[t].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {(quizAnswerType === 'character' || quizMode === 'character') && (
                    <div>
                      <label className="text-[11px] font-semibold text-slate-500">ระดับความสำคัญตัวละคร (characterTier)</label>
                      <select
                        value={quizCharTier}
                        onChange={(e) => setQuizCharTier(e.target.value as QuizCharacterTier)}
                        className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                      >
                        {(Object.keys(QUIZ_CHARACTER_TIER_META) as QuizCharacterTier[]).map((tier) => (
                          <option key={tier} value={tier}>
                            {QUIZ_CHARACTER_TIER_META[tier].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <div className={quizAnswerType === 'character' || quizMode === 'character' ? '' : 'sm:col-span-2'}>
                    <label className="text-[11px] font-semibold text-slate-500">ลิงก์ดาวน์โหลดม็อดไทย (แสดงหลังเฉลย)</label>
                    <input
                      value={quizModUrl}
                      onChange={(e) => setQuizModUrl(e.target.value)}
                      placeholder="https://ben-the-game-translator.itch.io/..."
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                </div>

                {normalizeQuizMode(quizMode) === 'background' && (
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">รูปแบบการเปิดภาพ (ฉาก / พื้นหลังเกม)</label>
                    <div className="flex gap-2 mt-1">
                      <button
                        type="button"
                        onClick={() => setQuizRevealStyle('grid')}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                          quizRevealStyle === 'grid'
                            ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        เปิดภาพแบบตารางจิ๊กซอว์ (Grid)
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuizRevealStyle('blur')}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                          quizRevealStyle === 'blur'
                            ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        เบลอภาพ (Blur)
                      </button>
                    </div>
                  </div>
                )}

                <div>
                  <label className="text-[11px] font-semibold text-slate-500">คำถาม / โจทย์</label>
                  <input
                    value={quizPrompt}
                    onChange={(e) => setQuizPrompt(e.target.value)}
                    placeholder="เช่น ตัวละครนี้มาจากเกมใด? หรือ เพลงนี้ชื่ออะไร?"
                    className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                  />
                </div>

                {quizMode === 'audio' ? (
                  <div className="space-y-2">
                    <AudioField
                      label="ไฟล์เสียงเพลง / ซาวด์เอฟเฟกต์ (.mp3, .wav, .ogg, .m4a)"
                      value={quizMedia}
                      onChange={setQuizMedia}
                      showToast={showToast}
                    />
                    <div className="flex items-center gap-2 text-xs">
                      <label className="text-slate-500">เริ่มตัดเล่นท่อนสั้นที่วินาที:</label>
                      <input
                        type="number"
                        min={0}
                        max={300}
                        step={0.5}
                        value={quizAudioStart}
                        onChange={(e) => setQuizAudioStart(Math.max(0, Math.min(300, Number(e.target.value) || 0)))}
                        className="w-20 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-num"
                      />
                      <span className="text-[11px] text-slate-400">
                        (ความยาวท่อนอัตโนมัติ: ง่าย 5 วิ / ปานกลาง 3 วิ / ยาก 1.8 วิ)
                      </span>
                    </div>
                  </div>
                ) : (
                  <ImageField
                    label={
                      quizMode === 'character'
                        ? 'ไฟล์ภาพตัวละคร VN (ง่าย: เงาดำเต็มตัว 2×2 / กลาง: เงาดำบางส่วน+ซูม 4×4 / ยาก: กล่องปริศนาซ่อนเงา 6×6)'
                        : quizMode === 'background'
                          ? 'ไฟล์ภาพพื้นหลังเกม (แบ่งตารางจิ๊กซอว์เปิดตามเวลา)'
                          : 'ไฟล์ภาพฉากสำคัญ (Event CG)'
                    }
                    value={quizMedia}
                    onChange={setQuizMedia}
                    showToast={showToast}
                  />
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">ฐานคะแนนของข้อนี้</label>
                    <input
                      type="number"
                      min={10}
                      max={10000}
                      value={quizBaseScore}
                      onChange={(e) => setQuizBaseScore(Math.max(10, Math.min(10000, Number(e.target.value) || 100)))}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-num"
                    />
                  </div>
                  <div className="px-3 py-2 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 text-[11px] text-slate-500 dark:text-slate-400">
                    เวลาตอบตามระดับที่ผู้เล่นเลือกอัตโนมัติ: ง่าย {QUIZ_DIFFICULTY_META.easy.defaultTimeSec} วิ • ปานกลาง {QUIZ_DIFFICULTY_META.medium.defaultTimeSec} วิ • ยาก {QUIZ_DIFFICULTY_META.hard.defaultTimeSec} วิ
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">
                      คำใบ้แบบกดเอง (ไม่บังคับ • บรรทัดละ 1 ข้อ, สูงสุด {HINT_MAX_CHARS} ตัวอักษร/บรรทัด)
                    </label>
                    <textarea
                      rows={3}
                      value={quizHint}
                      onChange={(e) => setQuizHint(e.target.value)}
                      placeholder={'เว้นว่างได้ ระบบจะใช้ Fallback อัตโนมัติตามโหมด\n(เปิดช่อง +2 / เพิ่มเสียง +2 วิ / ตัดช้อยส์ผิด)'}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">คำอธิบายเฉลย (ไม่บังคับ)</label>
                    <textarea
                      rows={3}
                      value={quizNote}
                      onChange={(e) => setQuizNote(e.target.value)}
                      placeholder="แสดงหลังผู้เล่นตอบเสร็จ"
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs leading-relaxed"
                    />
                  </div>
                </div>

                {/* Auto-Distractors from Master Answer Pool vs Manual Choices */}
                <div className="space-y-2.5 pt-1 border-t border-slate-200/70 dark:border-slate-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-slate-500">
                      วิธีสร้างตัวเลือกคำตอบ
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setQuizUsePool(true)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          quizUsePool
                            ? 'border-sky-500 bg-sky-500/15 text-sky-700 dark:text-sky-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500'
                        }`}
                      >
                        สุ่มจากคลังคำตอบรวม
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuizUsePool(false)}
                        className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                          !quizUsePool
                            ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-500'
                        }`}
                      >
                        กรอกตัวเลือกเอง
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
                              const gObj = getGameById(
                                pickedGameId,
                                quizSettings.gamePool || DEFAULT_GAME_POOL
                              );
                              if (gObj?.modDownloadUrl && !quizModUrl.trim()) {
                                setQuizModUrl(gObj.modDownloadUrl);
                              }
                            }
                            if (pickedTier) {
                              setQuizCharTier(pickedTier);
                            }
                          }}
                          answerType={quizAnswerType}
                          gameId={quizGameId}
                          gamePool={quizSettings.gamePool || DEFAULT_GAME_POOL}
                          characterPool={quizSettings.characterPool || DEFAULT_CHARACTER_POOL}
                          legacyPool={quizSettings.answerPool || []}
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-semibold text-slate-500">จำนวนช้อยส์</label>
                        <select
                          value={quizChoiceCount}
                          onChange={(e) => setQuizChoiceCount(Number(e.target.value) || 4)}
                          className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-num"
                        >
                          <option value={2}>2 ตัวเลือก</option>
                          <option value={3}>3 ตัวเลือก</option>
                          <option value={4}>4 ตัวเลือก</option>
                        </select>
                      </div>
                      <div className="sm:col-span-3 text-[11px] text-slate-500">
                        {quizAnswerType === 'character'
                          ? `ระบบจะสุ่มตัวละครหลอกจากคลังตัวละคร (${(quizSettings.characterPool || DEFAULT_CHARACTER_POOL).length} คน) โดยเน้นเกมเดียวกันและดึงข้ามเกมอัตโนมัติหากไม่พอ`
                          : `ระบบจะสุ่มชื่อเกมหลอกจากคลังเกม (${(quizSettings.gamePool || DEFAULT_GAME_POOL).length} เกม) มาผสมให้อัตโนมัติทุกครั้งที่เล่น`}
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {quizChoices.map((ch, idx) => (
                        <div key={idx} className="flex items-center gap-2">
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
                            placeholder={`ตัวเลือก ${String.fromCharCode(65 + idx)}${idx < 2 ? ' (จำเป็น)' : ''}`}
                            className="flex-1 min-w-0 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={async () => {
                      if (!quizPrompt.trim()) {
                        showToast('กรุณากรอกคำถามก่อนบันทึก');
                        return;
                      }
                      const safeModUrl = sanitizeSafeHref(quizModUrl);
                      const sharedMeta = {
                        ...(quizGameId ? { gameId: quizGameId } : {}),
                        answerType: quizAnswerType,
                        ...(quizAnswerType === 'character' || quizMode === 'character'
                          ? { characterTier: quizCharTier }
                          : {}),
                        ...(safeModUrl ? { modDownloadUrl: safeModUrl } : {}),
                      };
                      if (quizUsePool) {
                        const ans = quizCorrectAnswer.trim();
                        if (!ans) {
                          showToast('กรุณากรอกคำตอบที่ถูกต้อง 1 ข้อ');
                          return;
                        }
                        const parsedHints = parseHintsText(quizHint);
                        const saveMode = normalizeQuizMode(quizMode);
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
                          baseScore: quizBaseScore,
                          ...(saveMode === 'audio' ? { audioStartSec: quizAudioStart } : {}),
                          useAnswerPool: true,
                          correctAnswer: ans,
                          choiceCount: quizChoiceCount,
                          choices: [ans],
                          correctIndex: 0,
                          ...sharedMeta,
                        });
                        if (ok) setAdminEditQuizId(null);
                        return;
                      }
                      const validChoices = quizChoices.map((c) => c.trim()).filter(Boolean);
                      if (validChoices.length < 2) {
                        showToast('กรุณากรอกตัวเลือกอย่างน้อย 2 ข้อ');
                        return;
                      }
                      const chosenText = quizChoices[quizCorrectIdx]?.trim();
                      const mappedCorrect = Math.max(0, validChoices.indexOf(chosenText));
                      const parsedHints = parseHintsText(quizHint);
                      const saveMode = normalizeQuizMode(quizMode);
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
                        baseScore: quizBaseScore,
                        ...(saveMode === 'audio' ? { audioStartSec: quizAudioStart } : {}),
                        useAnswerPool: false,
                        correctAnswer: validChoices[mappedCorrect],
                        choices: validChoices,
                        correctIndex: mappedCorrect,
                        ...sharedMeta,
                      });
                      if (ok) setAdminEditQuizId(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{adminEditQuizId ? 'บันทึกการแก้ไขโจทย์' : 'เพิ่มโจทย์ใหม่'}</span>
                  </button>
                </div>
              </div>

              {/* Existing Questions List */}
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-500">
                    โจทย์ทั้งหมด ({quizQuestions.length} ข้อ)
                    {quizLoadDiagnostics.source === 'firebase' &&
                      quizLoadDiagnostics.rawCount !== quizQuestions.length && (
                        <span className="ml-2 text-amber-600 dark:text-amber-400">
                          • Firebase ดิบ {quizLoadDiagnostics.rawCount} ข้อ
                        </span>
                      )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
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
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 hover:bg-sky-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-sky-700 dark:text-sky-300 text-[11px] font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>สำรอง JSON</span>
                    </button>
                    <button
                      type="button"
                      id="btnImportQuizJson"
                      disabled={importingQuizJson}
                      onClick={() => importQuizFileRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed text-emerald-700 dark:text-emerald-300 text-[11px] font-bold cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{importingQuizJson ? 'กำลังนำเข้า...' : 'นำเข้า JSON'}</span>
                    </button>
                    {quizQuestions.length === 0 && (
                      <button
                        type="button"
                        onClick={async () => {
                          for (const item of DEFAULT_QUIZ_QUESTIONS) {
                            await adminSaveQuizQuestion(item);
                          }
                        }}
                        className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 hover:underline cursor-pointer"
                      >
                        + โหลดชุดโจทย์ตัวอย่าง (8 ข้อ)
                      </button>
                    )}
                  </div>
                </div>

                {/* Non-destructive Firebase / Legacy Cache Diagnostics */}
                {(quizLoadDiagnostics.skipped.length > 0 || quizLoadDiagnostics.legacyCacheCount > 0) && (
                  <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-3 text-xs space-y-1.5">
                    <div className="flex items-start gap-2 text-amber-800 dark:text-amber-200 font-semibold">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
                      <div className="space-y-0.5">
                        <div>
                          ตรวจสอบพบข้อมูลโจทย์ที่ต้องระวัง (ระบบไม่ได้ลบหรือเขียนทับฐานข้อมูล Firebase)
                        </div>
                        <div className="text-[11px] font-normal text-amber-700 dark:text-amber-300">
                          แหล่งข้อมูล: <strong>{quizLoadDiagnostics.source === 'firebase' ? 'Firebase' : 'แคชในเครื่อง'}</strong>
                          {' '}• ข้อมูลดิบ <strong>{quizLoadDiagnostics.rawCount}</strong> ข้อ
                          {' '}• แสดงผลได้ <strong>{quizLoadDiagnostics.loadedCount}</strong> ข้อ
                          {quizLoadDiagnostics.skipped.length > 0 && (
                            <> • ข้าม <strong>{quizLoadDiagnostics.skipped.length}</strong> ข้อ</>
                          )}
                          {quizLoadDiagnostics.legacyCacheCount > 0 && (
                            <> • พบแคชเก่าในเครื่องอีก <strong>{quizLoadDiagnostics.legacyCacheCount}</strong> รายการ ({quizLoadDiagnostics.legacyCacheKeys.join(', ')})</>
                          )}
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

                {/* One-time Google link for Firebase RTDB write access (keeps Discord admin UI/roles) */}
                <FirebaseAdminLinkCard />

                {/* Firebase Sync Error / Unsynced Local Questions Banner */}
                {(quizLoadDiagnostics.unsyncedIds.length > 0 || quizLoadDiagnostics.syncError) && (
                  <div className="rounded-xl border border-rose-500/45 bg-rose-500/10 p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="flex items-start gap-2 text-rose-800 dark:text-rose-200">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-rose-500" />
                      <div className="space-y-0.5">
                        <div className="font-bold">
                          {quizLoadDiagnostics.unsyncedIds.length > 0
                            ? `มีโจทย์ ${quizLoadDiagnostics.unsyncedIds.length} ข้อที่บันทึกไว้ในเครื่องเท่านั้น (ยังไม่ขึ้น Firebase)`
                            : 'เกิดข้อผิดพลาดในการซิงก์กับ Firebase'}
                        </div>
                        {quizLoadDiagnostics.syncError && (
                          <div className="text-[11px] font-normal break-words">
                            {quizLoadDiagnostics.syncError}
                          </div>
                        )}
                        {/PERMISSION_DENIED|permission denied/i.test(quizLoadDiagnostics.syncError || '') && (
                          <div className="text-[11px] font-normal text-rose-700/90 dark:text-rose-200/90">
                            กดปุ่ม &quot;เชื่อมสิทธิ์ด้วย Google&quot; ด้านบน แล้วนำกฎไปวางใน Firebase Console → Rules แล้วกด Publish จากนั้นกดซิงก์ได้เลยครับ
                          </div>
                        )}
                      </div>
                    </div>
                    {quizLoadDiagnostics.unsyncedIds.length > 0 && (
                      <button
                        type="button"
                        id="btnRetrySyncQuizFirebase"
                        onClick={() => {
                          void adminSyncPendingQuizQuestions();
                        }}
                        className="shrink-0 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>ซิงก์ขึ้น Firebase ตอนนี้</span>
                      </button>
                    )}
                  </div>
                )}

                {quizQuestions.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500">
                    ยังไม่มีโจทย์ในระบบ — กรุณาสร้างโจทย์ใหม่ด้านบนก่อนเปิดให้ผู้เล่นเริ่มเกมครับ
                  </div>
                )}
                {quizQuestions.map((q) => {
                  const qGame = getGameById(q.gameId, quizSettings.gamePool || DEFAULT_GAME_POOL);
                  const qTier = q.characterTier ? QUIZ_CHARACTER_TIER_META[q.characterTier] : undefined;
                  const isUnsynced = quizLoadDiagnostics.unsyncedIds.includes(q.id);
                  return (
                    <div
                      key={q.id}
                      className={`rounded-xl border p-3 flex items-center justify-between gap-2 text-xs ${
                        isUnsynced
                          ? 'border-amber-500/50 bg-amber-500/5'
                          : 'border-slate-200 dark:border-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-semibold truncate text-slate-900 dark:text-white flex items-center gap-1.5">
                          <span className="truncate">{q.prompt}</span>
                          {isUnsynced && (
                            <span className="shrink-0 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                              รอซิงก์ Firebase
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span>{QUIZ_MODE_META[normalizeQuizMode(q.mode)].shortLabel}</span>
                          <span>•</span>
                          <span>{q.baseScore} แต้ม</span>
                          {qGame && (
                            <>
                              <span>•</span>
                              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                                {qGame.en}
                              </span>
                            </>
                          )}
                          {q.answerType && (
                            <>
                              <span>•</span>
                              <span className="text-sky-600 dark:text-sky-400">
                                {q.answerType === 'character' ? 'ตัวละคร' : 'ชื่อเกม'}
                              </span>
                            </>
                          )}
                          {qTier && (
                            <span className={`px-1.5 py-0.2 rounded border text-[10px] font-bold ${qTier.badgeCls}`}>
                              {qTier.shortLabel}
                            </span>
                          )}
                          {q.useAnswerPool && (
                            <span className="text-sky-600 dark:text-sky-400">• สุ่มช้อยส์อัตโนมัติ</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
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
                          onClick={() => setAdminEditQuizId(q.id)}
                          className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          title="ลบคำถาม"
                          aria-label={`ลบคำถาม ${q.prompt}`}
                          onClick={() => adminDeleteQuizQuestion(q.id)}
                          className="p-1.5 rounded-lg hover:bg-rose-500/10 text-rose-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Reports Inbox */}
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
                  <div className="text-xs text-slate-500 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                    <span>ยังไม่มีรายงานปัญหาจากผู้เล่นในขณะนี้</span>
                  </div>
                ) : (
                  <div className="space-y-2 max-h-60 overflow-y-auto bgt-scroll pr-1">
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
                            <span className="font-semibold text-slate-900 dark:text-white truncate">
                              {rep.prompt}
                            </span>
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
                              onClick={() => setAdminEditQuizId(rep.questionId)}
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

          {/* TAB 6: Slips & Ranks Quick Jump */}
          {adminModalTab === 'slips' && (
            <div className="space-y-3">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm">สลิปรอตรวจสอบ</div>
                  <div className="text-xs text-slate-500">มีทั้งหมด {pendingSlips} รายการที่รอการอนุมัติ</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAdminModalOpen(false);
                    setPage('donate');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>ไปตรวจสลิป</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-sm">จัดการยศ & โปรไฟล์ผู้ใช้</div>
                  <div className="text-xs text-slate-500">คลิกที่ชื่อผู้ใช้ในหน้าอันดับเพื่อล้าง/แบนโปรไฟล์</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAdminModalOpen(false);
                    setPage('rank');
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <span>ไปหน้าอันดับ</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* TAB 6: System Tests */}
          {adminModalTab === 'system' && (
            <div className="space-y-3">
              <FirebaseAdminLinkCard />
              <div className="rounded-2xl border border-rose-500/35 bg-rose-500/5 p-4 space-y-2.5">
                <div className="font-semibold text-sm flex items-center gap-1.5 text-rose-600 dark:text-rose-400">
                  <Skull className="w-4 h-4" />
                  <span>ทดสอบโหมดหลอน VN (.EXE)</span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  เปิดเนื้อเรื่องผีแบบ Visual Novel เลือกคำตอบ → จั้มสแกร์ → PROTO-AI บิดเบี้ยว
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setAdminModalOpen(false);
                    triggerHorrorMode(1, 'admin');
                  }}
                  className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
                >
                  เริ่มทดสอบ VN คำสาป .EXE
                </button>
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
    </div>
  );
}
