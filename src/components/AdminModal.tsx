import { useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  Download,
  ExternalLink,
  Gamepad2,
  Lock,
  Megaphone,
  Pencil,
  Plus,
  RotateCcw,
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
  DEFAULT_QUIZ_QUESTIONS,
  QUIZ_DIFFICULTY_META,
  QUIZ_MODE_META,
  sanitizeSafeAudioSrc,
  validateAudioUploadFile,
  type CgRevealStyle,
  type QuizDifficulty,
  type QuizMode,
} from '../lib/quiz';
import {
  isVerifiedVoteAdmin,
  sanitizeSafeImageSrc,
  validateImageUploadFile,
} from '../lib/rules';
import type { ProjectStatus } from '../lib/types';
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
    quizSettings,
    adminSaveQuizQuestion,
    adminSaveQuizSettings,
    adminDeleteQuizQuestion,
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
  const [quizRevealStyle, setQuizRevealStyle] = useState<CgRevealStyle>('blur');
  const [quizPrompt, setQuizPrompt] = useState('');
  const [quizMedia, setQuizMedia] = useState('');
  const [quizHint, setQuizHint] = useState('');
  const [quizNote, setQuizNote] = useState('');
  const [quizTime, setQuizTime] = useState(30);
  const [quizBaseScore, setQuizBaseScore] = useState(200);
  const [quizChoices, setQuizChoices] = useState<string[]>(['', '', '', '']);
  const [quizCorrectIdx, setQuizCorrectIdx] = useState(0);
  const [quizClosedMsg, setQuizClosedMsg] = useState('');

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
  }, [adminModalOpen, thaiModHub, quizSettings.closedMessage]);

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
      setQuizMode(target.mode);
      setQuizDiff(target.difficulty);
      setQuizRevealStyle(target.revealStyle || 'blur');
      setQuizPrompt(target.prompt);
      setQuizMedia(target.mediaUrl);
      setQuizHint(target.hintText || '');
      setQuizNote(target.answerNote || '');
      setQuizTime(target.timeLimitSec);
      setQuizBaseScore(target.baseScore);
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
      setQuizRevealStyle('blur');
      setQuizPrompt('');
      setQuizMedia('');
      setQuizHint('');
      setQuizNote('');
      setQuizTime(30);
      setQuizBaseScore(200);
      setQuizChoices(['', '', '', '']);
      setQuizCorrectIdx(0);
    }
  }, [adminEditQuizId, quizQuestions, adminModalOpen]);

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
                    await adminSavePost({
                      id: adminEditPostId || undefined,
                      title: postTitle,
                      body: postBody,
                      image: postImage,
                      linkUrl: postLinkUrl,
                      linkLabel: postLinkLabel,
                      pinned: postPinned,
                    });
                    setAdminEditPostId(null);
                    setPostTitle('');
                    setPostBody('');
                    setPostImage('');
                    setPostLinkUrl('');
                    setPostLinkLabel('');
                    setPostPinned(false);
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
                    await adminSaveProject({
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
                    setAdminEditProjectId(null);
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
                    await adminSaveDeveloper({
                      id: adminEditDevId || undefined,
                      name: devName,
                      role: devRole,
                      bio: devBio,
                      avatar: devAvatar,
                      banner: devBanner,
                      url: devUrl,
                      xUrl: devXUrl,
                    });
                    setAdminEditDevId(null);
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

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">โหมดเกม (4 ประเภท)</label>
                    <select
                      value={quizMode}
                      onChange={(e) => {
                        setQuizMode(e.target.value as QuizMode);
                        setQuizMedia('');
                      }}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      {(Object.keys(QUIZ_MODE_META) as QuizMode[]).map((m) => (
                        <option key={m} value={m}>
                          {QUIZ_MODE_META[m].label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">ระดับความยาก</label>
                    <select
                      value={quizDiff}
                      onChange={(e) => {
                        const next = e.target.value as QuizDifficulty;
                        setQuizDiff(next);
                        if (!adminEditQuizId) {
                          setQuizTime(QUIZ_DIFFICULTY_META[next].defaultTimeSec);
                          setQuizBaseScore(QUIZ_DIFFICULTY_META[next].defaultBaseScore);
                        }
                      }}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    >
                      {(Object.keys(QUIZ_DIFFICULTY_META) as QuizDifficulty[]).map((d) => (
                        <option key={d} value={d}>
                          {QUIZ_DIFFICULTY_META[d].label} ({QUIZ_DIFFICULTY_META[d].gridSize}×{QUIZ_DIFFICULTY_META[d].gridSize})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {quizMode === 'cg' && (
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">รูปแบบการเปิดภาพ (Event CG)</label>
                    <div className="flex gap-2 mt-1">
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
                      <button
                        type="button"
                        onClick={() => setQuizRevealStyle('grid')}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                          quizRevealStyle === 'grid'
                            ? 'border-amber-500 bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        เปิดภาพแบบตาราง (Grid)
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
                  <AudioField
                    label="ไฟล์เสียงเพลง / ซาวด์เอฟเฟกต์ (.mp3, .wav, .ogg, .m4a)"
                    value={quizMedia}
                    onChange={setQuizMedia}
                    showToast={showToast}
                  />
                ) : (
                  <ImageField
                    label={
                      quizMode === 'character'
                        ? 'ไฟล์ภาพตัวละคร VN (ระบบจะทำเป็นเงาดำให้อัตโนมัติ)'
                        : quizMode === 'background'
                          ? 'ไฟล์ภาพพื้นหลังเกม (ระบบจะปิดด้วยตารางอัตโนมัติ)'
                          : 'ไฟล์ภาพฉากสำคัญ (Event CG)'
                    }
                    value={quizMedia}
                    onChange={setQuizMedia}
                    showToast={showToast}
                  />
                )}

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">เวลาตอบ (วินาที)</label>
                    <input
                      type="number"
                      min={5}
                      max={180}
                      value={quizTime}
                      onChange={(e) => setQuizTime(Math.max(5, Math.min(180, Number(e.target.value) || 30)))}
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-num"
                    />
                  </div>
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
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">คำใบ้เสริม (ไม่บังคับ)</label>
                    <input
                      value={quizHint}
                      onChange={(e) => setQuizHint(e.target.value)}
                      placeholder="ข้อความคำใบ้เมื่อผู้เล่นกดเปิดคำใบ้"
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-500">คำอธิบายเฉลย (ไม่บังคับ)</label>
                    <input
                      value={quizNote}
                      onChange={(e) => setQuizNote(e.target.value)}
                      placeholder="แสดงหลังผู้เล่นตอบเสร็จ"
                      className="w-full mt-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
                    />
                  </div>
                </div>

                {/* 4 Multiple Choice options + Correct Answer Selector */}
                <div className="space-y-2 pt-1">
                  <label className="text-[11px] font-semibold text-slate-500">
                    ตัวเลือกคำตอบ (คลิกวงกลมหน้าข้อที่เป็นคำตอบที่ถูกต้อง)
                  </label>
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
                </div>

                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={async () => {
                      const validChoices = quizChoices.map((c) => c.trim()).filter(Boolean);
                      if (!quizPrompt.trim()) {
                        showToast('กรุณากรอกคำถามก่อนบันทึก');
                        return;
                      }
                      if (validChoices.length < 2) {
                        showToast('กรุณากรอกตัวเลือกอย่างน้อย 2 ข้อ');
                        return;
                      }
                      // Keep correctIndex aligned with trimmed choices list
                      const chosenText = quizChoices[quizCorrectIdx]?.trim();
                      const mappedCorrect = Math.max(0, validChoices.indexOf(chosenText));
                      await adminSaveQuizQuestion({
                        id: adminEditQuizId || undefined,
                        mode: quizMode,
                        difficulty: quizDiff,
                        revealStyle: quizMode === 'cg' ? quizRevealStyle : undefined,
                        prompt: quizPrompt,
                        mediaUrl: quizMedia,
                        hintText: quizHint,
                        answerNote: quizNote,
                        timeLimitSec: quizTime,
                        baseScore: quizBaseScore,
                        choices: validChoices,
                        correctIndex: mappedCorrect,
                      });
                      setAdminEditQuizId(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{adminEditQuizId ? 'บันทึกการแก้ไขโจทย์' : 'เพิ่มโจทย์ใหม่'}</span>
                  </button>
                </div>
              </div>

              {/* Existing Questions List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-semibold text-slate-500">
                    โจทย์ทั้งหมด ({quizQuestions.length} ข้อ)
                  </div>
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
                {quizQuestions.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500">
                    ยังไม่มีโจทย์ในระบบ — กรุณาสร้างโจทย์ใหม่ด้านบนก่อนเปิดให้ผู้เล่นเริ่มเกมครับ
                  </div>
                )}
                {quizQuestions.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold truncate text-slate-900 dark:text-white">
                        {q.prompt}
                      </div>
                      <div className="text-[11px] text-slate-500 flex flex-wrap gap-1.5 mt-0.5">
                        <span>{QUIZ_MODE_META[q.mode].shortLabel}</span>
                        <span>•</span>
                        <span>{QUIZ_DIFFICULTY_META[q.difficulty].label}</span>
                        <span>•</span>
                        <span>{q.timeLimitSec} วิ / {q.baseScore} แต้ม</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setAdminEditQuizId(q.id)}
                        className="p-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => adminDeleteQuizQuestion(q.id)}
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
