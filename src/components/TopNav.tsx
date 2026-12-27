import { useEffect, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  CalendarCheck,
  ChevronDown,
  Dices,
  Flame,
  Gift,
  Heart,
  Home,
  Link2,
  LogIn,
  LogOut,
  Menu,
  Moon,
  Music,
  RefreshCw,
  ShieldCheck,
  Snowflake,
  Sparkles,
  Sun,
  Trophy,
  UserCog,
  Users,
  Vote,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { POINT_UNIT } from '../lib/constants';
import { getNavLabel, getRoleShortLabel, pickLang } from '../lib/i18n';
import { formatNum, getBangkokDateStr, isVerifiedVoteAdmin, resolveEffectiveQuizCosmetics } from '../lib/rules';
import type { PageId } from '../lib/types';
import { AvatarFrame } from './AvatarFrame';
import { LanguageSwitcher } from './LanguageSwitcher';
import { SmartImage } from './SmartImage';

const NAV_ITEMS: { id: PageId; icon: typeof Home }[] = [
  { id: 'home', icon: Home },
  { id: 'projects', icon: BookOpen },
  { id: 'vote', icon: Vote },
  { id: 'rank', icon: Trophy },
  { id: 'eval', icon: Flame },
  { id: 'donate', icon: Heart },
  { id: 'dev', icon: Users },
  { id: 'quiz', icon: Dices },
];

export function TopNav() {
  const {
    page,
    setPage,
    copyCurrentPageLink,
    darkMode,
    toggleDarkMode,
    xmasThemeEnabled,
    toggleXmasTheme,
    siteLang,
    genkiFx,
    toggleGenkiFx,
    projects,
    bgmEnabled,
    toggleBgm,
    currentUser,
    firebaseAdminAuth,
    myUserRecord,
    myQuizRank,
    myEco,
    effectiveTier,
    openLoginGate,
    logout,
    refreshRoles,
    claimDailyCheckin,
    setEditProfileOpen,
    setAchievementsOpen,
    openAdminEditor,
    triggerHorrorMode,
  } = useApp();

  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const logoClicksRef = useRef(0);
  const logoResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const displayName = myUserRecord.customName || currentUser?.name || '';
  const displayAvatar = myUserRecord.customAvatar || currentUser?.avatar || '';
  const checkedInToday = myUserRecord.lastCheckinDate === getBangkokDateStr(0);
  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const t = <T,>(values: { th: T; en: T; ja: T }) => pickLang(siteLang, values);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#0B1120]/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 h-15 flex items-center justify-between gap-2">
        {/* Brand */}
        <button
          type="button"
          onClick={() => {
            setPage('home');
            logoClicksRef.current += 1;
            if (logoResetTimerRef.current) clearTimeout(logoResetTimerRef.current);
            logoResetTimerRef.current = setTimeout(() => {
              logoClicksRef.current = 0;
            }, 2500);
            if (logoClicksRef.current >= 6) {
              logoClicksRef.current = 0;
              triggerHorrorMode(1, 'logo_clicks');
            }
          }}
          className="flex items-center gap-2.5 shrink-0 text-left group cursor-pointer"
        >
          <div className="w-9 h-9 rounded-xl overflow-hidden border border-emerald-500/30 bg-emerald-500/10 flex items-center justify-center shrink-0">
            <SmartImage
              src="images/logo.png"
              alt="BGT"
              variant="avatar"
              fallbackLabel="B"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="leading-tight hidden sm:block">
            <div className="font-display font-bold text-sm tracking-tight text-slate-900 dark:text-white group-hover:text-emerald-600 dark:group-hover:text-emerald-400 transition-colors whitespace-nowrap">
              Ben Translator
            </div>
            <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {t({ th: 'ชุมชนเกมแปลไทยฟรี', en: 'Thai Game Hub', ja: 'タイ語ゲーム翻訳ハブ' })}
            </div>
          </div>
        </button>

        {/* Desktop Nav Links */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            const activeWipCount =
              item.id === 'projects'
                ? projects.filter(
                    (p) =>
                      p.status === 'translating' ||
                      p.status === 'qc' ||
                      p.status === 'testing' ||
                      p.status === 'updating'
                  ).length
                : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPage(item.id)}
                title={
                  activeWipCount > 0
                    ? t({
                        th: `กำลังแปล/อัปเดต ${activeWipCount} โปรเจกต์`,
                        en: `${activeWipCount} active translation project(s)`,
                        ja: `${activeWipCount}件の翻訳・更新プロジェクト進行中`,
                      })
                    : undefined
                }
                className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{getNavLabel(item.id, siteLang)}</span>
                {activeWipCount > 0 && (
                  <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => copyCurrentPageLink()}
            aria-label={t({ th: 'คัดลอกลิงก์หน้านี้', en: 'Copy page link', ja: 'リンクをコピー' })}
            title={t({ th: 'คัดลอกลิงก์หน้านี้ไปแชร์', en: 'Copy shareable page link', ja: 'このページのリンクをコピー' })}
            className="hidden sm:inline-flex p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Link2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleBgm}
            aria-label={bgmEnabled ? t({ th: 'ปิดเพลงประกอบ', en: 'Mute BGM', ja: 'BGMをオフ' }) : t({ th: 'เปิดเพลงประกอบ', en: 'Play BGM', ja: 'BGMをオン' })}
            title={bgmEnabled ? t({ th: 'ปิดเพลงประกอบ', en: 'Mute BGM', ja: 'BGMをオフ' }) : t({ th: 'เปิดเพลงประกอบ', en: 'Play BGM', ja: 'BGMをオン' })}
            className={`inline-flex p-2 rounded-lg transition-colors cursor-pointer ${
              bgmEnabled
                ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Music className={`w-4 h-4 ${bgmEnabled ? 'animate-pulse' : ''}`} />
          </button>

          <button
            type="button"
            onClick={toggleXmasTheme}
            aria-label={t({ th: 'สลับโหมดหิมะคริสต์มาส', en: 'Toggle snow theme', ja: '雪エフェクト切替' })}
            title={xmasThemeEnabled ? t({ th: 'ปิดธีมหิมะคริสต์มาส', en: 'Disable snow effect', ja: '雪エフェクトをオフ' }) : t({ th: 'เปิดธีมหิมะคริสต์มาส', en: 'Enable snow effect', ja: '雪エフェクトをオン' })}
            className={`hidden sm:inline-flex p-2 rounded-lg transition-colors cursor-pointer ${
              xmasThemeEnabled
                ? 'bg-sky-500/15 text-sky-500 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Snowflake className="w-4 h-4" />
          </button>

          <LanguageSwitcher variant="dropdown" className="hidden sm:block" />

          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={t({ th: 'สลับธีมสว่าง/มืด', en: 'Toggle theme', ja: 'テーマ切替' })}
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {isAdmin && (
            <button
              type="button"
              id="standaloneAdminBtn"
              onClick={() => openAdminEditor('hub')}
              title={t({ th: 'ศูนย์จัดการแอดมิน', en: 'Admin Center', ja: '管理センター' })}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{t({ th: 'แอดมิน', en: 'Admin', ja: '管理' })}</span>
            </button>
          )}

          {currentUser ? (
            <div className="relative" ref={menuRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((o) => !o)}
                className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-slate-900 hover:border-emerald-500/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <AvatarFrame
                  src={displayAvatar}
                  name={displayName}
                  decorationId={resolveEffectiveQuizCosmetics(myUserRecord.decoration, myUserRecord.equippedTitle, myQuizRank).decoration}
                  size="xs"
                />
                <span className="font-num text-xs font-bold text-sky-600 dark:text-sky-400 hidden sm:inline">
                  {POINT_UNIT} {formatNum(myEco.points)}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-64 rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#111A2E] shadow-xl p-2 z-50">
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 mb-1">
                    <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {displayName}
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {getRoleShortLabel(effectiveTier, currentUser.roleShort, siteLang)}
                    </div>
                    <div className="mt-1 font-num text-xs font-bold text-sky-600 dark:text-sky-400">
                      {POINT_UNIT} {formatNum(myEco.points)}{' '}
                      {t({ th: 'ผลึก BGT', en: 'BGT Crystals', ja: 'BGTクリスタル' })}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold uppercase">
                        {currentUser.provider}
                      </span>
                      {firebaseAdminAuth ? (
                        <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">
                          {isAdmin
                            ? t({ th: 'เชื่อม Firebase แล้ว', en: 'Firebase Linked', ja: 'Firebase連携済' })
                            : t({ th: 'ซิงก์ออนไลน์ปกติ', en: 'Cloud Sync Active', ja: 'オンライン同期中' })}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300 font-semibold">
                          {isAdmin
                            ? t({ th: 'แอดมิน: ต้องเชื่อม Google', en: 'Admin: Link Google', ja: '管理: Google連携要' })
                            : t({ th: 'บันทึกออนไลน์จำกัด', en: 'Limited Sync', ja: '同期制限あり' })}
                        </span>
                      )}
                    </div>
                    {isAdmin && !firebaseAdminAuth && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          openAdminEditor('projects');
                        }}
                        className="mt-2 w-full px-2.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-800 dark:text-amber-200 text-[10px] font-bold text-left cursor-pointer"
                      >
                        {t({
                          th: '→ ไปเชื่อมสิทธิ์ Google ในหน้าแอดมิน',
                          en: '→ Link Google in Admin Center',
                          ja: '→ 管理センターでGoogle連携',
                        })}
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      claimDailyCheckin();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-500/10 cursor-pointer"
                  >
                    <CalendarCheck className="w-4 h-4 text-emerald-500" />
                    <span>
                      {checkedInToday
                        ? t({ th: 'เช็กอินวันนี้แล้ว ✓', en: 'Checked in today ✓', ja: '本日チェックイン済 ✓' })
                        : t({ th: 'เช็กอินรายวัน (+ผลึก)', en: 'Daily Check-in (+Crystals)', ja: '毎日チェックイン (+結晶)' })}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setEditProfileOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <UserCog className="w-4 h-4 text-sky-500" />
                    <span>{t({ th: 'แก้ไขโปรไฟล์ & กรอบรูป', en: 'Edit Profile & Frames', ja: 'プロフィール・フレーム編集' })}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      setAchievementsOpen(true);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Award className="w-4 h-4 text-amber-500" />
                    <span>{t({ th: 'ตู้โชว์อชีฟเม้น', en: 'Achievements Showcase', ja: '実績ショーケース' })}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      refreshRoles();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 text-indigo-400" />
                    <span>
                      {currentUser.provider === 'discord'
                        ? t({ th: 'รีเฟรชยศ Discord', en: 'Refresh Discord Roles', ja: 'Discordロール更新' })
                        : t({ th: 'เช็กยศปัจจุบัน', en: 'Check Current Role', ja: '現在のロール確認' })}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={toggleGenkiFx}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Sparkles className="w-4 h-4 text-purple-400" />
                      {t({ th: 'เอฟเฟกต์บอลพลัง', en: 'Energy FX', ja: 'エネルギーFX' })}
                    </span>
                    <span className={genkiFx ? 'text-emerald-500 font-bold' : 'text-slate-400'}>
                      {genkiFx ? 'ON' : 'OFF'}
                    </span>
                  </button>

                  <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/10 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>{t({ th: 'ออกจากระบบ', en: 'Sign Out', ja: 'ログアウト' })}</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={openLoginGate}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs sm:text-[13px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>{t({ th: 'เข้าสู่ระบบ', en: 'Sign In', ja: 'ログイン' })}</span>
            </button>
          )}

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileDrawer((v) => !v)}
            aria-label={t({ th: 'เปิดเมนู', en: 'Open menu', ja: 'メニューを開く' })}
            className="lg:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {mobileDrawer ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileDrawer && (
        <div className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0F172A] px-3 py-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = page === item.id;
              const activeWipCount =
                item.id === 'projects'
                  ? projects.filter(
                      (p) =>
                        p.status === 'translating' ||
                        p.status === 'qc' ||
                        p.status === 'testing' ||
                        p.status === 'updating'
                    ).length
                  : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPage(item.id);
                    setMobileDrawer(false);
                  }}
                  className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{getNavLabel(item.id, siteLang)}</span>
                  </span>
                  {activeWipCount > 0 && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[10px] font-num font-bold shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      {activeWipCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-2.5 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-2 gap-1.5">
            <div className="col-span-2 flex justify-center pb-1">
              <LanguageSwitcher variant="pills" />
            </div>
            <button
              type="button"
              onClick={() => {
                copyCurrentPageLink();
                setMobileDrawer(false);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>{t({ th: 'คัดลอกลิงก์หน้านี้', en: 'Copy Link', ja: 'リンクをコピー' })}</span>
            </button>
            <button
              type="button"
              onClick={toggleXmasTheme}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                xmasThemeEnabled
                  ? 'bg-sky-500/20 text-sky-600 dark:text-sky-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5" />
              <span>
                {xmasThemeEnabled
                  ? t({ th: 'หิมะ: เปิด', en: 'Snow: ON', ja: '雪: ON' })
                  : t({ th: 'หิมะ: ปิด', en: 'Snow: OFF', ja: '雪: OFF' })}
              </span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPage('home');
                setMobileDrawer(false);
              }}
              className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{t({ th: 'เช็กอินรับผลึก', en: 'Daily Reward', ja: '毎日ボーナス' })}</span>
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  openAdminEditor('hub');
                  setMobileDrawer(false);
                }}
                className="col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-amber-500/50 bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{t({ th: 'ศูนย์จัดการแอดมิน', en: 'Admin Center', ja: '管理センター' })}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
