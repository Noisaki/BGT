import { useEffect, useRef, useState } from 'react';
import { Award, Ban, Check, Link2, Pin, RotateCcw, Shield, Upload, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  AVATAR_DECORATIONS,
  BGT_ACHIEVEMENTS,
  CURSED_TITLES,
  LEVEL_TITLES,
  POINT_UNIT,
  PROFILE_BG_PRESETS,
  STORAGE_KEYS,
} from '../lib/constants';
import {
  formatNum,
  getEffectiveRoleTier,
  getLevelData,
  getRoleTierMeta,
  isDecorationUnlocked,
  isVerifiedVoteAdmin,
  sanitizeSafeImageSrc,
  sanitizeTrustedGameUrl,
  validateImageUploadFile,
} from '../lib/rules';
import { AvatarFrame } from './AvatarFrame';
import { SmartImage } from './SmartImage';

function compressImageFile(file: File, maxDim = 900, quality = 0.78): Promise<string> {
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
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = String(reader.result);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function Modals() {
  const {
    loginInfoMsg,
    closeLoginInfo,
    openLoginGate,
    currentUser,
    myUserRecord,
    myEco,
    usersCache,
    editProfileOpen,
    setEditProfileOpen,
    saveProfileChanges,
    achievementsOpen,
    setAchievementsOpen,
    claimAchievement,
    togglePinAchievement,
    slipModalOpen,
    setSlipModalOpen,
    submitSlip,
    wishModalOpen,
    setWishModalOpen,
    adminAddWish,
    hoverUser,
    setHoverUser,
    adminResetProfile,
    adminToggleBanProfile,
    confirmDialog,
    closeConfirm,
    thankYouModal,
    setThankYouModal,
    showToast,
  } = useApp();

  // Edit Profile State
  const [epName, setEpName] = useState('');
  const [epBio, setEpBio] = useState('');
  const [epAvatar, setEpAvatar] = useState('');
  const [epBanner, setEpBanner] = useState('');
  const [epCardBg, setEpCardBg] = useState('');
  const [epFrameStyle, setEpFrameStyle] = useState('none');
  const [epDeco, setEpDeco] = useState('none');
  const [epTitle, setEpTitle] = useState('');
  const [epZoom, setEpZoom] = useState(1);

  useEffect(() => {
    if (editProfileOpen) {
      setEpName(myUserRecord.customName || currentUser?.name || '');
      setEpBio(myUserRecord.bio || '');
      setEpAvatar(myUserRecord.customAvatar || currentUser?.avatar || '');
      setEpBanner(myUserRecord.banner || '');
      setEpCardBg(myUserRecord.cardBg || '');
      setEpFrameStyle(myUserRecord.cardFrameStyle || 'none');
      setEpDeco(myUserRecord.decoration || 'none');
      setEpTitle(myUserRecord.equippedTitle || '');
      setEpZoom(myUserRecord.bannerZoom || 1);
    }
  }, [currentUser, editProfileOpen, myUserRecord]);

  // Slip Upload State
  const [slipAmt, setSlipAmt] = useState(100);
  const [slipNote, setSlipNote] = useState('');
  const [slipImg, setSlipImg] = useState('');
  const slipFileRef = useRef<HTMLInputElement>(null);

  // Wish Submit State
  const [wTitle, setWTitle] = useState('');
  const [wUrl, setWUrl] = useState('');
  const [wGenre, setWGenre] = useState('VN');
  const [wNote, setWNote] = useState('');
  const [wCover, setWCover] = useState('');

  // Confirm Dialog input
  const [promptVal, setPromptVal] = useState('');
  useEffect(() => {
    if (confirmDialog?.open) {
      setPromptVal(confirmDialog.promptDefault || '');
    }
  }, [confirmDialog]);

  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const localOpts = {
    isVoteAdmin: isAdmin,
    localHorrorUnlocked: (() => {
      try { return localStorage.getItem(STORAGE_KEYS.secretHorrorUnlocked) === '1'; } catch { return false; }
    })(),
    localHorrorTier: (() => {
      try { return Number(localStorage.getItem(STORAGE_KEYS.horrorTier) || 0); } catch { return 0; }
    })(),
    localCurseKingUnlocked: (() => {
      try { return localStorage.getItem(STORAGE_KEYS.curseKingUnlocked) === '1'; } catch { return false; }
    })(),
  };

  const myLv = getLevelData(Number(myUserRecord.heartsClicked) || 0).level;
  const unlockedTitles = LEVEL_TITLES.filter((t) => myLv >= t.minLv);
  const hasHorrorTitle = Boolean(myUserRecord.unlockedHorrorRole || localOpts.localHorrorUnlocked);
  const hasCurseKingTitle = Boolean(myUserRecord.unlockedCurseKing || localOpts.localCurseKingUnlocked);
  const activePreset = PROFILE_BG_PRESETS.find((p) => p.id === epFrameStyle) || PROFILE_BG_PRESETS[0];

  const handleSecureImageUpload = async (
    file: File | undefined,
    maxDim: number,
    quality: number,
    setter: (dataUrl: string) => void
  ) => {
    if (!file) return;
    const check = validateImageUploadFile(file);
    if (!check.ok) {
      showToast(`⚠️ ${check.reason}`);
      return;
    }
    try {
      const dataUrl = await compressImageFile(file, maxDim, quality);
      setter(dataUrl);
    } catch {
      showToast('⚠️ ไม่สามารถอ่านไฟล์รูปภาพได้');
    }
  };

  return (
    <>
      {/* 1. Login Info Modal */}
      {loginInfoMsg && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] p-6 text-center shadow-2xl space-y-4">
            <div className="text-3xl">🔐</div>
            <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">{loginInfoMsg}</p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={closeLoginInfo}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                ปิด
              </button>
              <button
                type="button"
                onClick={() => {
                  closeLoginInfo();
                  openLoginGate();
                }}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                ไปหน้าเข้าสู่ระบบ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Edit Profile Modal */}
      {editProfileOpen && currentUser && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] p-6 shadow-2xl space-y-5 my-8">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-xl">แก้ไขโปรไฟล์ & กรอบรูป</h3>
              <button type="button" onClick={() => setEditProfileOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Live Preview */}
            <div className={`rounded-2xl border overflow-hidden relative ${activePreset.className || 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900'}`}>
              {sanitizeSafeImageSrc(epCardBg) && (
                <>
                  <img
                    src={sanitizeSafeImageSrc(epCardBg)}
                    alt="Card background preview"
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-cover opacity-35 pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-slate-950/45 pointer-events-none" />
                </>
              )}
              <div className="h-24 relative overflow-hidden">
                <SmartImage src={epBanner} alt="Banner preview" variant="banner" fallbackLabel={epName} className="w-full h-full object-cover" />
              </div>
              <div className="px-4 pb-4 flex items-start gap-3 pt-2.5 relative z-10">
                <div className="-mt-10 shrink-0">
                  <AvatarFrame src={epAvatar} name={epName} decorationId={epDeco} size="lg" />
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-base truncate">{epName || currentUser.name}</div>
                  <div className="text-xs opacity-75 truncate max-w-xs">{epBio || 'คำแนะนำตัวของคุณ...'}</div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs">
                <span className="font-semibold">ชื่อแสดงผล</span>
                <input
                  value={epName}
                  maxLength={40}
                  onChange={(e) => setEpName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </label>
              <label className="space-y-1 text-xs">
                <span className="font-semibold">ฉายาที่สวมใส่</span>
                <select
                  value={epTitle}
                  onChange={(e) => setEpTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                >
                  <option value="">ใช้ฉายาตามเลเวลอัตโนมัติ</option>
                  {unlockedTitles.map((t) => (
                    <option key={t.minLv} value={t.title}>{t.title}</option>
                  ))}
                  {hasHorrorTitle && <option value={CURSED_TITLES[0]}>{CURSED_TITLES[0]}</option>}
                  {hasCurseKingTitle && <option value={CURSED_TITLES[1]}>{CURSED_TITLES[1]}</option>}
                </select>
              </label>
              <label className="sm:col-span-2 space-y-1 text-xs">
                <span className="font-semibold">คำแนะนำตัว (Bio)</span>
                <input
                  value={epBio}
                  maxLength={240}
                  onChange={(e) => setEpBio(e.target.value)}
                  placeholder="ทักทายเพื่อนๆ ชุมชน BGT..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
                />
              </label>

              {/* Avatar URL + Upload */}
              <div className="space-y-1.5 text-xs">
                <span className="font-semibold block">รูปโปรไฟล์ (อัปโหลดหรือวางลิงก์)</span>
                <input
                  value={epAvatar.startsWith('data:') ? '' : epAvatar}
                  onChange={(e) => setEpAvatar(e.target.value)}
                  placeholder="https://... (ลิงก์รูป)"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px]"
                />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => handleSecureImageUpload(e.target.files?.[0], 320, 0.8, setEpAvatar)}
                  className="block w-full text-[11px]"
                />
              </div>

              {/* Banner URL + Upload */}
              <div className="space-y-1.5 text-xs">
                <span className="font-semibold block">แบนเนอร์ด้านบน (อัปโหลดหรือวางลิงก์)</span>
                <input
                  value={epBanner.startsWith('data:') ? '' : epBanner}
                  onChange={(e) => setEpBanner(e.target.value)}
                  placeholder="https://... (ลิงก์รูป)"
                  className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-[11px]"
                />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif"
                  onChange={(e) => handleSecureImageUpload(e.target.files?.[0], 820, 0.72, setEpBanner)}
                  className="block w-full text-[11px]"
                />
              </div>

              {/* Custom Card Background Frame (URL + Upload + Presets) */}
              <div className="sm:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-sky-500" />
                    พื้นหลัง & กรอบการ์ดโปรไฟล์ (วางลิงก์ภาพ หรืออัปโหลด)
                  </span>
                  {epCardBg && (
                    <button
                      type="button"
                      onClick={() => setEpCardBg('')}
                      className="text-[11px] text-rose-500 hover:underline cursor-pointer"
                    >
                      ลบรูปพื้นหลัง
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {PROFILE_BG_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setEpFrameStyle(p.id)}
                      className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-semibold truncate cursor-pointer transition-colors ${
                        epFrameStyle === p.id
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={epCardBg.startsWith('data:') ? '' : epCardBg}
                    onChange={(e) => setEpCardBg(e.target.value)}
                    placeholder="วางลิงก์ภาพพื้นหลัง https://..."
                    className="w-full px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px]"
                  />
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    onChange={(e) => handleSecureImageUpload(e.target.files?.[0], 820, 0.7, setEpCardBg)}
                    className="block w-full text-[11px]"
                  />
                </div>
              </div>
            </div>

            {/* Avatar Decorations Picker */}
            <div className="space-y-2">
              <div className="text-xs font-semibold">เลือกกรอบรูปโปรไฟล์</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto bgt-scroll pr-1">
                {AVATAR_DECORATIONS.map((d) => {
                  const unlocked = isDecorationUnlocked(d.id, myUserRecord, localOpts);
                  if (d.isSecret && !unlocked) return null;
                  const active = epDeco === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => setEpDeco(d.id)}
                      className={`p-2 rounded-xl border text-left flex items-center gap-2 transition-colors ${
                        active
                          ? 'border-emerald-500 bg-emerald-500/10'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-400'
                      } ${!unlocked ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer'}`}
                    >
                      <AvatarFrame src={epAvatar} name={epName} decorationId={d.id} size="xs" />
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold truncate">{d.name}</div>
                        <div className="text-[9px] text-slate-400 truncate">{unlocked ? d.rarityLabel : d.reqText}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditProfileOpen(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer">
                ยกเลิก
              </button>
              <button
                type="button"
                onClick={async () => {
                  const ok = await saveProfileChanges({
                    customName: epName,
                    bio: epBio,
                    customAvatar: epAvatar,
                    banner: epBanner,
                    cardBg: epCardBg,
                    cardFrameStyle: epFrameStyle,
                    bannerPosX: 50,
                    bannerPosY: 50,
                    bannerZoom: epZoom,
                    decoration: epDeco,
                    equippedTitle: epTitle,
                  });
                  if (ok) setEditProfileOpen(false);
                }}
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                บันทึกการเปลี่ยนแปลง
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Achievements Hall Modal */}
      {achievementsOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl max-h-[85vh] rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] flex flex-col shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-xl flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-500" />
                  <span>ตู้โชว์อชีฟเม้น BGT</span>
                </h3>
                <p className="text-xs text-slate-500">
                  ปลดล็อกแล้ว {Object.keys(myEco.achUnlocked).length} / {BGT_ACHIEVEMENTS.length} • ปักหมุดโชว์ได้สูงสุด 3 เหรียญ
                </p>
              </div>
              <button type="button" onClick={() => setAchievementsOpen(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto bgt-scroll grid grid-cols-1 sm:grid-cols-2 gap-3">
              {BGT_ACHIEVEMENTS.map((a) => {
                const unlocked = Boolean(myEco.achUnlocked[a.id]);
                const claimed = Boolean(myEco.achClaimed[a.id]);
                const pinned = myEco.achPinned.includes(a.id);
                const hidden = a.secret && !unlocked;
                return (
                  <div
                    key={a.id}
                    className={`rounded-2xl border p-3.5 flex flex-col gap-2 ${
                      unlocked
                        ? 'border-emerald-500/35 bg-emerald-500/5'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl">{hidden ? '❓' : a.icon}</span>
                        <div>
                          <div className="font-display font-bold text-sm">{hidden ? '??? (ความลับ)' : a.title}</div>
                          <div className="text-[11px] text-slate-500">{hidden ? 'ค้นพบเงื่อนไขลับเพื่อปลดล็อก' : a.desc}</div>
                        </div>
                      </div>
                      <span className="font-num text-[11px] font-bold text-sky-600 dark:text-sky-400 shrink-0">
                        +{a.reward} {POINT_UNIT}
                      </span>
                    </div>

                    {unlocked && (
                      <div className="flex items-center gap-2 pt-1">
                        {!claimed ? (
                          <button
                            type="button"
                            onClick={() => claimAchievement(a.id)}
                            className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            รับรางวัล
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                            <Check className="w-3.5 h-3.5" /> รับแล้ว
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => togglePinAchievement(a.id)}
                          className={`ml-auto inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                            pinned
                              ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300'
                              : 'border border-slate-200 dark:border-slate-700 text-slate-500'
                          }`}
                        >
                          <Pin className="w-3 h-3" /> {pinned ? 'ปักแล้ว' : 'ปักหมุด'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* 4. Donate Slip Upload Modal */}
      {slipModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">แนบสลิปเพื่อรับยศหน้าเว็บ</h3>
              <button type="button" onClick={() => setSlipModalOpen(false)} className="p-1 rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold">จำนวนเงิน (บาท)</span>
              <input
                type="number"
                min={1}
                value={slipAmt}
                onChange={(e) => setSlipAmt(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 font-num"
              />
            </label>
            <label className="block space-y-1 text-xs">
              <span className="font-semibold">ข้อความถึงทีมแปล (ไม่บังคับ)</span>
              <input
                value={slipNote}
                onChange={(e) => setSlipNote(e.target.value)}
                placeholder="เช่น สนับสนุนเกม..."
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900"
              />
            </label>
            <div>
              <input
                ref={slipFileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => handleSecureImageUpload(e.target.files?.[0], 800, 0.72, setSlipImg)}
              />
              <button
                type="button"
                onClick={() => slipFileRef.current?.click()}
                className="w-full h-28 rounded-2xl border-2 border-dashed border-slate-300 dark:border-slate-700 flex flex-col items-center justify-center gap-1 text-xs text-slate-500 hover:border-emerald-500 cursor-pointer overflow-hidden"
              >
                {slipImg && sanitizeSafeImageSrc(slipImg, 1_000_000) ? (
                  <img src={sanitizeSafeImageSrc(slipImg, 1_000_000)} alt="Slip preview" className="h-full object-contain" />
                ) : (
                  <>
                    <Upload className="w-5 h-5" />
                    <span>แตะเพื่อเลือกรูปสลิปโอนเงิน</span>
                  </>
                )}
              </button>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!slipImg) {
                  showToast('กรุณาแนบรูปสลิปก่อนกดส่งครับ');
                  return;
                }
                const ok = await submitSlip(slipAmt, slipNote, slipImg);
                if (ok) {
                  setSlipModalOpen(false);
                  setSlipImg('');
                  setSlipNote('');
                }
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer"
            >
              ส่งสลิปให้แอดมินตรวจสอบ
            </button>
          </div>
        </div>
      )}

      {/* 5. New Game Wish Modal */}
      {wishModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] p-6 shadow-2xl space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg">✨ ขอเกมใหม่ลง Wish Board</h3>
              <button type="button" onClick={() => setWishModalOpen(false)} className="p-1 rounded-lg cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <input
              value={wTitle}
              onChange={(e) => setWTitle(e.target.value)}
              placeholder="ชื่อเกม *"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
            <div className="grid grid-cols-3 gap-2">
              <input
                value={wUrl}
                onChange={(e) => setWUrl(e.target.value)}
                placeholder="ลิงก์ (itch.io / Steam / VNDB)"
                className="col-span-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
              <select
                value={wGenre}
                onChange={(e) => setWGenre(e.target.value)}
                className="px-2 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              >
                <option value="VN">VN</option>
                <option value="RPG">RPG</option>
                <option value="Other">อื่นๆ</option>
              </select>
            </div>
            <input
              value={wNote}
              onChange={(e) => setWNote(e.target.value)}
              placeholder="เหตุผลที่อยากให้แปล (ไม่บังคับ)"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
            <label className="block text-xs space-y-1">
              <span className="text-slate-500">รูปปกเกม (ไม่บังคับ)</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => handleSecureImageUpload(e.target.files?.[0], 520, 0.72, setWCover)}
                className="block w-full text-[11px]"
              />
            </label>
            <button
              type="button"
              onClick={async () => {
                if (!wTitle.trim()) {
                  showToast('กรุณากรอกชื่อเกมก่อนครับ');
                  return;
                }
                const checked = sanitizeTrustedGameUrl(wUrl);
                if (!checked.ok) {
                  showToast('⚠️ อนุญาตเฉพาะลิงก์จาก itch.io, Steam, VNDB, BOOTH, DLsite หรือ Game Jolt');
                  return;
                }
                const ok = await adminAddWish({
                  title: wTitle.trim(),
                  url: checked.url,
                  hostLabel: checked.hostLabel,
                  genre: wGenre,
                  note: wNote.trim(),
                  cover: wCover,
                });
                if (ok) {
                  setWishModalOpen(false);
                  setWTitle('');
                  setWUrl('');
                  setWNote('');
                  setWCover('');
                }
              }}
              className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold cursor-pointer"
            >
              ส่งคำขอเกมขึ้นกระดาน
            </button>
          </div>
        </div>
      )}

      {/* 6. Discord-style User Hover/Profile Card */}
      {hoverUser && (() => {
        const u = usersCache[hoverUser.uid];
        const name = u?.customName || u?.name || 'สมาชิก BGT';
        const avatar = u?.customAvatar || u?.avatar || '';
        const lv = getLevelData(Number(u?.heartsClicked) || 0);
        const effTier = getEffectiveRoleTier(u?.roleTier, u?.donateAmount);
        const roleMeta = getRoleTierMeta(effTier);
        const preset = PROFILE_BG_PRESETS.find((p) => p.id === (u?.cardFrameStyle || 'none'));
        const safeBg = sanitizeSafeImageSrc(u?.cardBg);
        const hasDarkCard = Boolean(safeBg) || (preset && preset.id !== 'none');
        return (
          <div
            className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
            onClick={() => setHoverUser(null)}
          >
            <div
              className={`w-full max-w-xs rounded-3xl border overflow-hidden shadow-2xl relative ${
                preset?.className ||
                'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E]'
              }`}
              onClick={(e) => e.stopPropagation()}
            >
              {safeBg && (
                <>
                  <img
                    src={safeBg}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 w-full h-full object-cover pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-slate-950/65 pointer-events-none" />
                </>
              )}
              <div className="h-20 relative z-10">
                <SmartImage src={u?.banner} alt={name} variant="banner" fallbackLabel={name} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => setHoverUser(null)}
                  className="absolute top-2 right-2 p-1 rounded-full bg-slate-950/60 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="px-5 pb-5 relative z-10">
                <div className="-mt-9 mb-2 flex items-end justify-between relative z-10">
                  <AvatarFrame src={avatar} name={name} decorationId={u?.decoration} size="lg" />
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${lv.rarity.cls}`}>
                    Lv.{lv.level}
                  </span>
                </div>
                <div className={`font-display font-bold text-lg ${hasDarkCard ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                  {name}
                </div>
                {u?.equippedTitle && (
                  <div className="inline-block mt-0.5 px-2 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/35 text-[10px] font-bold text-amber-300">
                    {u.equippedTitle}
                  </div>
                )}
                <div className={`text-xs mt-0.5 ${hasDarkCard ? 'text-slate-200/85' : 'text-slate-500'}`}>
                  {roleMeta?.name || 'สมาชิกชุมชน BGT'}
                </div>
                {u?.bio && (
                  <p className={`text-xs mt-2 ${hasDarkCard ? 'text-slate-100/90' : 'text-slate-600 dark:text-slate-300'}`}>
                    {u.bio}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2 mt-4 text-center">
                  <div className={`rounded-xl p-2 ${hasDarkCard ? 'bg-black/40 border border-white/10' : 'bg-slate-50 dark:bg-slate-900'}`}>
                    <div className={`font-num font-bold text-xs ${hasDarkCard ? 'text-white' : ''}`}>{formatNum(u?.heartsClicked)}</div>
                    <div className="text-[10px] text-slate-400">หัวใจ</div>
                  </div>
                  <div className={`rounded-xl p-2 ${hasDarkCard ? 'bg-black/40 border border-white/10' : 'bg-slate-50 dark:bg-slate-900'}`}>
                    <div className={`font-num font-bold text-xs ${hasDarkCard ? 'text-white' : ''}`}>{formatNum(u?.donateAmount)}฿</div>
                    <div className="text-[10px] text-slate-400">สนับสนุน</div>
                  </div>
                  <div className={`rounded-xl p-2 ${hasDarkCard ? 'bg-black/40 border border-white/10' : 'bg-slate-50 dark:bg-slate-900'}`}>
                    <div className={`font-num font-bold text-xs ${hasDarkCard ? 'text-white' : ''}`}>{formatNum(u?.pawPoints)}</div>
                    <div className="text-[10px] text-slate-400">{POINT_UNIT}</div>
                  </div>
                </div>

                {isAdmin && hoverUser.uid !== currentUser?.id && (
                  <div className="mt-4 pt-3 border-t border-slate-100/20 dark:border-slate-800 space-y-2">
                    <div className="text-[10px] font-bold text-amber-500 flex items-center gap-1">
                      <Shield className="w-3 h-3" /> Admin Moderation
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => adminResetProfile(hoverUser.uid)}
                        className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white text-[11px] font-semibold cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" /> ล้างโปรไฟล์
                      </button>
                      <button
                        type="button"
                        onClick={() => adminToggleBanProfile(hoverUser.uid)}
                        className="flex-1 inline-flex items-center justify-center gap-1 py-1.5 rounded-lg bg-rose-500/20 text-rose-500 dark:text-rose-300 text-[11px] font-semibold cursor-pointer"
                      >
                        <Ban className="w-3 h-3" /> {u?.profileBanned ? 'ปลดแบน' : 'แบนแก้ไข'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* 7. Evaluation Thank You Modal */}
      {thankYouModal?.open && (
        <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl border border-emerald-500/35 bg-white dark:bg-[#111A2E] p-6 text-center shadow-2xl space-y-3">
            <div className="text-4xl">🎉</div>
            <h3 className="font-display font-bold text-xl">ขอบคุณสำหรับแบบประเมิน!</h3>
            <p className="text-xs text-slate-500">
              {thankYouModal.gameName} • คะแนนรวม{' '}
              <strong className="font-num text-emerald-500">{thankYouModal.totalScore}/20</strong>
            </p>
            {thankYouModal.bonus > 0 && (
              <div className="inline-block px-3 py-1 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-300 font-num text-xs font-bold">
                รับโบนัส +{thankYouModal.bonus} {POINT_UNIT}
              </div>
            )}
            <button
              type="button"
              onClick={() => setThankYouModal(null)}
              className="w-full py-2.5 rounded-xl bg-emerald-600 text-white text-sm font-semibold mt-2 cursor-pointer"
            >
              ตกลง
            </button>
          </div>
        </div>
      )}

      {/* 8. Reusable In-App Confirm/Prompt Dialog (replaces window.confirm/prompt/alert) */}
      {confirmDialog?.open && (
        <div className="fixed inset-0 z-[60] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] p-5 shadow-2xl space-y-3">
            <h3 className="font-display font-bold text-lg">{confirmDialog.title}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{confirmDialog.message}</p>
            {confirmDialog.promptPlaceholder && (
              <input
                value={promptVal}
                onChange={(e) => setPromptVal(e.target.value)}
                placeholder={confirmDialog.promptPlaceholder}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
              />
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeConfirm}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                {confirmDialog.cancelText || 'ยกเลิก'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const fn = confirmDialog.onConfirm;
                  const val = promptVal;
                  closeConfirm();
                  fn(val);
                }}
                className={`px-4 py-2 rounded-xl text-white text-xs font-semibold cursor-pointer ${
                  confirmDialog.danger ? 'bg-rose-600 hover:bg-rose-500' : 'bg-emerald-600 hover:bg-emerald-500'
                }`}
              >
                {confirmDialog.confirmText || 'ยืนยัน'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
