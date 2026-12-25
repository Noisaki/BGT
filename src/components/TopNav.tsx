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
  Languages,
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
import { formatNum, getBangkokDateStr, isVerifiedVoteAdmin } from '../lib/rules';
import type { PageId } from '../lib/types';
import { AvatarFrame } from './AvatarFrame';
import { SmartImage } from './SmartImage';

const NAV_ITEMS: { id: PageId; labelTh: string; labelEn: string; icon: typeof Home }[] = [
  { id: 'home', labelTh: 'หน้าหลัก', labelEn: 'Home', icon: Home },
  { id: 'projects', labelTh: 'โปรเจกต์', labelEn: 'Projects', icon: BookOpen },
  { id: 'vote', labelTh: 'ขอเกม', labelEn: 'Wish', icon: Vote },
  { id: 'rank', labelTh: 'อันดับ', labelEn: 'Ranks', icon: Trophy },
  { id: 'eval', labelTh: 'ประเมิน', labelEn: 'Review', icon: Flame },
  { id: 'donate', labelTh: 'สนับสนุน', labelEn: 'Support', icon: Heart },
  { id: 'dev', labelTh: 'ผู้พัฒนา', labelEn: 'Creators', icon: Users },
  { id: 'gacha', labelTh: 'มินิเกม', labelEn: 'Quiz', icon: Dices },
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
    toggleSiteLang,
    genkiFx,
    toggleGenkiFx,
    bgmEnabled,
    toggleBgm,
    currentUser,
    myUserRecord,
    myEco,
    openLoginGate,
    logout,
    refreshRoles,
    claimDailyCheckin,
    setEditProfileOpen,
    setAchievementsOpen,
    openAdminEditor,
  } = useApp();

  const [menuOpen, setMenuOpen] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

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

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/85 dark:bg-[#0B1120]/85 backdrop-blur-md">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 h-15 flex items-center justify-between gap-2">
        {/* Brand */}
        <button
          type="button"
          onClick={() => setPage('home')}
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
              {siteLang === 'en' ? 'Thai Game Hub' : 'ชุมชนเกมแปลไทยฟรี'}
            </div>
          </div>
        </button>

        {/* Desktop Nav Links */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPage(item.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[13px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{siteLang === 'en' ? item.labelEn : item.labelTh}</span>
              </button>
            );
          })}
        </nav>

        {/* Right Actions */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => copyCurrentPageLink()}
            aria-label="คัดลอกลิงก์หน้านี้"
            title="คัดลอกลิงก์หน้านี้ไปแชร์"
            className="hidden sm:inline-flex p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Link2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleBgm}
            aria-label={bgmEnabled ? 'ปิดเพลงประกอบ' : 'เปิดเพลงประกอบ'}
            title={bgmEnabled ? 'ปิดเพลงประกอบ' : 'เปิดเพลงประกอบ'}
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
            aria-label="สลับโหมดหิมะคริสต์มาส"
            title={xmasThemeEnabled ? 'ปิดธีมหิมะคริสต์มาส' : 'เปิดธีมหิมะคริสต์มาส'}
            className={`hidden sm:inline-flex p-2 rounded-lg transition-colors cursor-pointer ${
              xmasThemeEnabled
                ? 'bg-sky-500/15 text-sky-500 dark:text-sky-300'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Snowflake className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={toggleSiteLang}
            title={siteLang === 'en' ? 'Switch to Thai' : 'Switch to English'}
            className="hidden sm:inline-flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Languages className="w-3.5 h-3.5" />
            <span>{siteLang === 'en' ? 'EN' : 'TH'}</span>
          </button>

          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label="Toggle theme"
            className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
          </button>

          {isAdmin && (
            <button
              type="button"
              id="standaloneAdminBtn"
              onClick={() => openAdminEditor('hub')}
              title="ศูนย์จัดการแอดมิน"
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 hover:bg-amber-500/25 text-amber-700 dark:text-amber-300 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>แอดมิน</span>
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
                  decorationId={myUserRecord.decoration}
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
                      {currentUser.roleShort}
                    </div>
                    <div className="mt-1 font-num text-xs font-bold text-sky-600 dark:text-sky-400">
                      {POINT_UNIT} {formatNum(myEco.points)} ผลึก BGT
                    </div>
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
                    <span>{checkedInToday ? 'เช็กอินวันนี้แล้ว ✓' : 'เช็กอินรายวัน (+ผลึก)'}</span>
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
                    <span>แก้ไขโปรไฟล์ & กรอบรูป</span>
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
                    <span>ตู้โชว์อชีฟเม้น</span>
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
                    <span>รีเฟรชยศ Discord</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      toggleGenkiFx();
                    }}
                    className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <Sparkles className="w-4 h-4 text-purple-400" />
                      เอฟเฟกต์บอลพลัง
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
                    <span>ออกจากระบบ</span>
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
              <span>{siteLang === 'en' ? 'Sign In' : 'เข้าสู่ระบบ'}</span>
            </button>
          )}

          {/* Mobile Drawer Trigger */}
          <button
            type="button"
            onClick={() => setMobileDrawer((v) => !v)}
            aria-label="Open menu"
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
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPage(item.id);
                    setMobileDrawer(false);
                  }}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{siteLang === 'en' ? item.labelEn : item.labelTh}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-2.5 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                copyCurrentPageLink();
                setMobileDrawer(false);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-semibold cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>คัดลอกลิงก์หน้านี้</span>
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
              <span>{xmasThemeEnabled ? 'หิมะ: เปิด' : 'หิมะ: ปิด'}</span>
            </button>
            <button
              type="button"
              onClick={toggleSiteLang}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Languages className="w-3.5 h-3.5" />
              <span>{siteLang === 'en' ? 'Language: EN' : 'ภาษา: ไทย (TH)'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setPage('home');
                setMobileDrawer(false);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-semibold cursor-pointer"
            >
              <Gift className="w-3.5 h-3.5" />
              <span>{siteLang === 'en' ? 'Daily Reward' : 'เช็กอินรับผลึก'}</span>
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
                <span>ศูนย์จัดการแอดมิน</span>
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
