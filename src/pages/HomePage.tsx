import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CalendarCheck,
  ChevronLeft,
  ChevronRight,
  Download,
  ExternalLink,
  Eye,
  Gamepad2,
  Gift,
  Heart,
  Megaphone,
  Monitor,
  Pencil,
  Plus,
  Smartphone,
  Sparkles,
  Trophy,
  UserCog,
  Users,
  Zap,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { BGT_ACHIEVEMENTS, OFFICIAL_LINKS, POINT_UNIT, PROFILE_BG_PRESETS, WORKSHOP_CONSTANTS } from '../lib/constants';
import {
  formatCompactLang,
  getAchievementText,
  getLocalizedLevelTitle,
  getLocalizedTitleByThai,
  getRoleTierLabel,
  getThaiModHubText,
  getWorkshopRankLocalized,
  pickLang,
} from '../lib/i18n';
import {
  formatNum,
  getBangkokDateStr,
  getLevelData,
  getRoleTierMeta,
  getWorkshopRankMeta,
  isVerifiedVoteAdmin,
  resolveEffectiveQuizCosmetics,
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
} from '../lib/rules';
import { AvatarFrame } from '../components/AvatarFrame';
import { SmartImage } from '../components/SmartImage';
import { TitleBadge } from '../components/TitleBadge';

export function HomePage() {
  const {
    siteLang,
    currentUser,
    myUserRecord,
    myQuizRank,
    quizTop3Map,
    myEco,
    effectiveTier,
    globalHearts,
    usersCache,
    itchStats,
    thaiModHub,
    posts,
    genkiCharge,
    genkiStage,
    clickCheerHeart,
    claimDailyCheckin,
    setEditProfileOpen,
    setAchievementsOpen,
    openAdminEditor,
    openLoginGate,
    setPage,
    setHoverUser,
    isXmasActive,
    xmasBagCount,
    xmasCraftEndAt,
    xmasStats,
    claimCraftedGift,
    buyXmasUpgrade,
    sendXmasGift,
    openInboxGift,
    openConfirm,
    lkArchive,
  } = useApp();

  const t = <T,>(values: { th: T; en: T; ja: T }) => pickLang(siteLang, values);

  const [podiumPage, setPodiumPage] = useState(0);
  const [heartPulse, setHeartPulse] = useState(false);
  const [floaters, setFloaters] = useState<{ id: number; text: string; x: number }[]>([]);
  const [craftRemainSec, setCraftRemainSec] = useState(0);
  const [giftPickerOpen, setGiftPickerOpen] = useState(false);
  const [giftSearch, setGiftSearch] = useState('');

  useEffect(() => {
    const tick = () => {
      const diff = Math.max(0, xmasCraftEndAt - Date.now());
      setCraftRemainSec(Math.ceil(diff / 1000));
    };
    tick();
    const id = setInterval(tick, 400);
    return () => clearInterval(id);
  }, [xmasCraftEndAt]);

  const isAdmin = isVerifiedVoteAdmin(currentUser);

  const myHearts = Number(myUserRecord.heartsClicked) || 0;
  const lvData = useMemo(() => getLevelData(myHearts), [myHearts]);
  const roleMeta = getRoleTierMeta(effectiveTier);
  const checkedInToday = myUserRecord.lastCheckinDate === getBangkokDateStr(0);
  const displayName =
    myUserRecord.customName ||
    currentUser?.name ||
    t({ th: 'ผู้เยี่ยมชม BGT', en: 'BGT Guest', ja: 'BGTゲスト' });
  const displayAvatar = myUserRecord.customAvatar || currentUser?.avatar || '';
  const pinnedAchs = myEco.achPinned
    .map((id) => BGT_ACHIEVEMENTS.find((a) => a.id === id))
    .filter(Boolean);

  const myCosmetics = resolveEffectiveQuizCosmetics(
    myUserRecord.decoration,
    myUserRecord.equippedTitle,
    myQuizRank
  );
  const localizedLevelTitle = getLocalizedLevelTitle(lvData.level, lvData.title, siteLang);
  const localizedEquippedTitle = myCosmetics.equippedTitle
    ? getLocalizedTitleByThai(myCosmetics.equippedTitle, lvData.level, siteLang)
    : localizedLevelTitle;
  const localizedBadge = myUserRecord.bio || `Lv.${lvData.level} ${localizedLevelTitle}`;
  const localizedHub = getThaiModHubText(thaiModHub, siteLang);

  const userEntries = useMemo(() => {
    return Object.entries(usersCache).map(([uid, u]) => ({
      uid,
      name: u.customName || u.name || t({ th: 'สมาชิก BGT', en: 'BGT Member', ja: 'BGTメンバー' }),
      avatar: u.customAvatar || u.avatar || '',
      decoration: resolveEffectiveQuizCosmetics(u.decoration, u.equippedTitle, quizTop3Map[uid] ?? null).decoration,
      cardFrameStyle: u.cardFrameStyle || 'none',
      donate: Number(u.donateAmount) || 0,
      hearts: Number(u.heartsClicked) || 0,
      vote: Number(u.votePoints) || 0,
      devHearts: Number(u.devHeartsGiven) || 0,
      xmasGifts: Number(u.xmasGiftCountV2) || 0,
    }));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [usersCache, quizTop3Map, siteLang]);

  const podiums = useMemo(() => {
    const list = [
      {
        key: 'donate',
        title: pickLang(siteLang, {
          th: '👑 ผู้สนับสนุนสูงสุด',
          en: '👑 Top Supporters',
          ja: '👑 トップサポーター',
        }),
        unit: '฿',
        rows: [...userEntries].filter((x) => x.donate > 0).sort((a, b) => b.donate - a.donate).slice(0, 3).map((x) => ({ ...x, val: x.donate })),
      },
      {
        key: 'hearts',
        title: pickLang(siteLang, {
          th: '❤️ กองกำลังส่งหัวใจ',
          en: '❤️ Heart Champions',
          ja: '❤️ ハート応援王',
        }),
        unit: pickLang(siteLang, { th: 'ดวง', en: 'hearts', ja: 'ハート' }),
        rows: [...userEntries].filter((x) => x.hearts > 0).sort((a, b) => b.hearts - a.hearts).slice(0, 3).map((x) => ({ ...x, val: x.hearts })),
      },
      {
        key: 'vote',
        title: pickLang(siteLang, {
          th: '🔥 สายเปย์ดันเกม',
          en: '🔥 Top Game Boosters',
          ja: '🔥 ゲーム投票王',
        }),
        unit: POINT_UNIT,
        rows: [...userEntries].filter((x) => x.vote > 0).sort((a, b) => b.vote - a.vote).slice(0, 3).map((x) => ({ ...x, val: x.vote })),
      },
      {
        key: 'dev',
        title: pickLang(siteLang, {
          th: '🤝 ผู้พิทักษ์ผู้สร้าง',
          en: '🤝 Creator Guardians',
          ja: '🤝 開発者サポーター',
        }),
        unit: pickLang(siteLang, { th: 'ครั้ง', en: 'times', ja: '回' }),
        rows: [...userEntries].filter((x) => x.devHearts > 0).sort((a, b) => b.devHearts - a.devHearts).slice(0, 3).map((x) => ({ ...x, val: x.devHearts })),
      },
    ];
    if (isXmasActive) {
      list.push({
        key: 'xmas',
        title: pickLang(siteLang, {
          th: '🎅 ซานต้าคริสต์มาส',
          en: '🎅 Holiday Santas',
          ja: '🎅 クリスマスサンタ',
        }),
        unit: pickLang(siteLang, { th: 'กล่อง', en: 'gifts', ja: '箱' }),
        rows: [...userEntries].filter((x) => x.xmasGifts > 0).sort((a, b) => b.xmasGifts - a.xmasGifts).slice(0, 3).map((x) => ({ ...x, val: x.xmasGifts })),
      });
    }
    if (lkArchive.length > 0) {
      list.push({
        key: 'lk',
        title: pickLang(siteLang, {
          th: '🪷 ตำนานลอยกระทง 2026',
          en: '🪷 Loy Krathong 2026',
          ja: '🪷 ロイクラトン2026',
        }),
        unit: pickLang(siteLang, { th: 'คะแนน', en: 'pts', ja: 'pt' }),
        rows: lkArchive.slice(0, 3).map((x) => ({
          uid: x.id,
          name: x.name,
          avatar: x.avatar || '',
          decoration: 'krathong_supreme',
          cardFrameStyle: 'none',
          val: x.score,
          donate: 0,
          hearts: 0,
          vote: 0,
          devHearts: 0,
          xmasGifts: 0,
        })),
      });
    }
    return list;
  }, [isXmasActive, lkArchive, siteLang, userEntries]);

  const totalPodiumPages = Math.max(1, Math.ceil(podiums.length / 4));
  const visiblePodiums = podiums.slice(podiumPage * 4, podiumPage * 4 + 4);

  const handleHeartPress = () => {
    clickCheerHeart();
    setHeartPulse(true);
    setTimeout(() => setHeartPulse(false), 180);
    const id = Date.now() + Math.random();
    const x = 35 + Math.random() * 30;
    const text = genkiStage.stage >= 3 ? `+1 ⚡${genkiStage.label}` : '+1 ❤️';
    setFloaters((prev) => [...prev.slice(-6), { id, text, x }]);
    setTimeout(() => setFloaters((prev) => prev.filter((f) => f.id !== id)), 900);
  };

  const wsRank = getWorkshopRankMeta(xmasStats.exp);
  const wsRankText = wsRank
    ? getWorkshopRankLocalized(xmasStats.exp, wsRank.name, siteLang)
    : t({
        th: 'ผลิตและแจกของขวัญให้เพื่อนๆ เพื่อรับผลึก BGT & ยศพิเศษ',
        en: 'Craft and share gifts with friends to earn BGT Crystals & special ranks',
        ja: 'ギフトを作ってフレンドに贈り、BGTクリスタルと特別ランクを獲得しよう',
      });

  const inboxList = Object.entries(myUserRecord.xmasInbox || {})
    .map(([id, g]) => ({ ...g, id }))
    .filter((g) => !g.opened)
    .slice(0, 6);

  const filteredGiftTargets = userEntries
    .filter((u) => u.uid !== currentUser?.id)
    .filter((u) => u.name.toLowerCase().includes(giftSearch.trim().toLowerCase()))
    .slice(0, 24);

  const memberCount = itchStats?.memberCount || Object.keys(usersCache).length;
  const totalGames = itchStats?.totalGames || 0;

  const activeBgPreset =
    PROFILE_BG_PRESETS.find((p) => p.id === (myUserRecord.cardFrameStyle || 'none')) ||
    PROFILE_BG_PRESETS[0];
  const safeCardBg = sanitizeSafeImageSrc(myUserRecord.cardBg);
  const hasDarkCardBg = Boolean(safeCardBg || (activeBgPreset.id !== 'none' && activeBgPreset.className));

  const secUnit = t({ th: 'วิ', en: 's', ja: '秒' });

  return (
    <div className="space-y-8">
      {/* 1. Hero + KPI Strip */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5" />
              <span>BGT COMMUNITY HUB</span>
            </div>
            <h1 className="font-display font-bold text-3xl sm:text-4xl tracking-tight text-slate-900 dark:text-white leading-tight">
              Ben the Game Translator
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">
              {t({
                th: 'ศูนย์รวมเกมแปลไทยคุณภาพจากนักแปลอิสระ เปิดให้เล่นฟรี 100% พร้อมระบบติดตามงานแปล กระดานโหวตขอเกม และผลึก BGT ประจำชุมชน',
                en: 'A community hub for quality indie Thai game translations—100% free to play, with live progress tracking, a game request board, and BGT Crystals.',
                ja: '独立系タイ語ゲーム翻訳のコミュニティ拠点。すべて100%無料で、翻訳進捗トラッカー・リクエスト投票・BGTクリスタルを楽しめます。',
              })}
            </p>
            <div className="flex flex-wrap gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setPage('projects')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4" />
                <span>{t({ th: 'ดูโปรเจกต์ทั้งหมด', en: 'Browse Projects', ja: 'プロジェクト一覧' })}</span>
              </button>
              <button
                type="button"
                onClick={() => setPage('vote')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>{t({ th: 'โหวตขอเกมใหม่', en: 'Request a Game', ja: 'ゲームをリクエスト' })}</span>
              </button>
              <a
                href={OFFICIAL_LINKS.itch}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-sm font-medium transition-colors"
              >
                <span>itch.io</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* 4-stat KPI strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-3 shrink-0 lg:w-[320px]">
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <Gamepad2 className="w-3.5 h-3.5 text-emerald-500" />{' '}
                {t({ th: 'เกมที่แปล', en: 'Translated', ja: '翻訳ゲーム数' })}
              </div>
              <div className="font-num font-bold text-xl text-slate-900 dark:text-white mt-1">
                {formatNum(totalGames)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <Download className="w-3.5 h-3.5 text-sky-500" />{' '}
                {t({ th: 'ดาวน์โหลด', en: 'Downloads', ja: 'ダウンロード' })}
              </div>
              <div className="font-num font-bold text-xl text-slate-900 dark:text-white mt-1">
                {itchStats?.totalDownloads ? formatCompactLang(itchStats.totalDownloads, siteLang) : '—'}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <Eye className="w-3.5 h-3.5 text-indigo-400" />{' '}
                {t({ th: 'ยอดเข้าชม', en: 'Views', ja: '閲覧数' })}
              </div>
              <div className="font-num font-bold text-xl text-slate-900 dark:text-white mt-1">
                {itchStats?.totalViews ? formatCompactLang(itchStats.totalViews, siteLang) : '—'}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <Users className="w-3.5 h-3.5 text-amber-500" />{' '}
                {t({ th: 'สมาชิกเว็บ', en: 'Members', ja: 'メンバー数' })}
              </div>
              <div className="font-num font-bold text-xl text-slate-900 dark:text-white mt-1">
                {memberCount > 0 ? formatNum(memberCount) : '—'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Profile Card + Heart Cheer Spotlight */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Profile Card */}
        <div
          className={`relative lg:col-span-7 rounded-3xl border overflow-hidden flex flex-col ${
            activeBgPreset.id !== 'none' && activeBgPreset.className
              ? activeBgPreset.className
              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E]'
          }`}
        >
          {safeCardBg && (
            <>
              <img
                src={safeCardBg}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-35"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-b from-slate-950/35 via-slate-950/65 to-slate-950/88"
              />
            </>
          )}
          <div className="relative z-10 h-28 sm:h-32 overflow-hidden bg-slate-800">
            <SmartImage
              src={myUserRecord.banner}
              alt="Profile Banner"
              fallbackLabel={displayName}
              variant="banner"
              className="w-full h-full object-cover"
            />
            {currentUser && (
              <button
                type="button"
                onClick={() => setEditProfileOpen(true)}
                className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950/65 hover:bg-slate-950/85 text-white text-xs font-medium backdrop-blur-sm cursor-pointer"
              >
                <UserCog className="w-3.5 h-3.5" />
                <span>{t({ th: 'แก้ไขโปรไฟล์', en: 'Edit Profile', ja: 'プロフィール編集' })}</span>
              </button>
            )}
          </div>

          <div className={`relative z-10 px-5 sm:px-6 pb-6 flex-1 flex flex-col ${hasDarkCardBg ? 'text-white' : ''}`}>
            <div className="flex items-start justify-between gap-4 pt-3 mb-4 relative z-10">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="-mt-11 shrink-0">
                  <AvatarFrame
                    src={displayAvatar}
                    name={displayName}
                    decorationId={myCosmetics.decoration}
                    size="lg"
                  />
                </div>
                <div className="min-w-0">
                  <h2 className={`font-display font-bold text-lg sm:text-xl leading-tight truncate ${hasDarkCardBg ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                    {displayName}
                  </h2>
                  <p className={`text-xs mt-0.5 truncate ${hasDarkCardBg ? 'text-slate-200/85' : 'text-slate-500 dark:text-slate-400'}`}>
                    {currentUser
                      ? getRoleTierLabel(effectiveTier, roleMeta?.name || currentUser.roleName, siteLang)
                      : t({
                          th: 'เข้าสู่ระบบเพื่อบันทึกเลเวลและรับผลึก BGT',
                          en: 'Sign in to save your level and earn BGT Crystals',
                          ja: 'ログインしてレベルを保存しBGTクリスタルを受け取ろう',
                        })}
                  </p>
                </div>
              </div>

              <div className="flex flex-col items-center shrink-0">
                <div className={`w-12 h-12 rounded-full border-2 border-emerald-500 flex flex-col items-center justify-center leading-none ${hasDarkCardBg ? 'bg-slate-950/60' : 'bg-emerald-500/10'}`}>
                  <span className="text-[9px] font-bold text-emerald-400">LV</span>
                  <span className={`font-num font-bold text-base ${hasDarkCardBg ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                    {lvData.level}
                  </span>
                </div>
                <span className={`mt-1 px-2 py-0.5 rounded-full text-[9px] font-bold ${lvData.rarity.cls}`}>
                  {lvData.rarity.name}
                </span>
              </div>
            </div>

            {currentUser ? (
              <>
                <div className={`text-xs mb-3 ${hasDarkCardBg ? 'text-slate-100/90' : 'text-slate-600 dark:text-slate-300'}`}>
                  {localizedBadge}
                </div>

                <div className="mb-4">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className={`font-medium min-w-0 truncate ${hasDarkCardBg ? 'text-slate-100' : 'text-slate-600 dark:text-slate-300'}`}>
                      <TitleBadge
                        rawTitle={myCosmetics.equippedTitle}
                        level={lvData.level}
                        lang={siteLang}
                        size="xs"
                        fallback={localizedEquippedTitle}
                      />
                    </span>
                    <span className={`font-num ${hasDarkCardBg ? 'text-slate-200/85' : 'text-slate-500 dark:text-slate-400'}`}>
                      {formatNum(myHearts)} / {formatNum(lvData.nextMin)} ({lvData.progress}%)
                    </span>
                  </div>
                  <div className={`h-2 rounded-full overflow-hidden ${hasDarkCardBg ? 'bg-white/15' : 'bg-slate-100 dark:bg-slate-800'}`}>
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-all duration-300"
                      style={{ width: `${lvData.progress}%` }}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-auto">
                  <div className="rounded-xl border border-sky-500/25 bg-sky-500/8 px-3.5 py-2.5 flex items-center justify-between">
                    <span className="text-xs text-sky-700 dark:text-sky-300 font-medium">
                      {t({ th: 'ผลึก BGT', en: 'Crystals', ja: 'クリスタル' })}
                    </span>
                    <span className="font-num font-bold text-base text-sky-700 dark:text-sky-300">
                      {POINT_UNIT} {formatNum(myEco.points)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={claimDailyCheckin}
                    className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                      checkedInToday
                        ? 'border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50'
                        : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    }`}
                  >
                    <CalendarCheck className="w-4 h-4" />
                    <span>
                      {checkedInToday
                        ? t({ th: 'เช็กอินแล้ว ✓', en: 'Checked In ✓', ja: 'チェックイン済 ✓' })
                        : t({ th: 'เช็กอินรายวัน', en: 'Daily Check-in', ja: '毎日チェックイン' })}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAchievementsOpen(true)}
                    className="rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 px-3.5 py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Award className="w-4 h-4" />
                    <span>
                      {t({ th: 'อชีฟเม้น', en: 'Badges', ja: '実績' })} ({Object.keys(myEco.achUnlocked).length}/{BGT_ACHIEVEMENTS.length})
                    </span>
                  </button>
                </div>

                {pinnedAchs.length > 0 && (
                  <div className="mt-3 pt-3 border-t border-slate-100/25 dark:border-slate-800 flex flex-wrap gap-2">
                    {pinnedAchs.map((ach) => {
                      const info = getAchievementText(ach!.id, ach!.title, ach!.desc, siteLang);
                      return (
                        <span
                          key={ach!.id}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 text-[11px] font-medium text-slate-700 dark:text-slate-200"
                        >
                          <span>{ach!.icon}</span>
                          <span>{info.title}</span>
                        </span>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              <div className="mt-auto pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t({
                    th: 'ล็อกอินด้วย Discord, Google หรือ Facebook เพื่อรับโบนัสเช็กอินรายวันและเก็บสะสมกรอบรูปสุดเท่',
                    en: 'Sign in with Discord, Google, or Facebook to claim daily bonuses and unlock profile frames.',
                    ja: 'Discord / Google / Facebook でログインして毎日ボーナスや限定フレームを獲得しよう。',
                  })}
                </p>
                <button
                  type="button"
                  onClick={openLoginGate}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {t({ th: 'เข้าสู่ระบบทันที', en: 'Sign In Now', ja: '今すぐログイン' })}
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Heart Cheer Spotlight */}
        <div className="lg:col-span-5 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 flex flex-col items-center justify-center text-center relative overflow-hidden">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-600 dark:text-rose-400 mb-2">
            <Heart className="w-3.5 h-3.5 fill-current" />
            <span>
              {t({
                th: 'ส่งหัวใจให้กำลังใจทีมแปล',
                en: 'Send Hearts to Support the Team',
                ja: '翻訳チームにハートを送ろう',
              })}
            </span>
          </div>
          <div className="font-num font-bold text-3xl sm:text-4xl text-slate-900 dark:text-white tracking-tight">
            {formatNum(globalHearts)}
          </div>
          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 mb-5">
            {t({
              th: 'หัวใจรวมจากสมาชิกทั่วประเทศ',
              en: 'Total hearts sent by the community',
              ja: 'コミュニティ累計ハート数',
            })}
          </div>

          <div className="relative">
            {floaters.map((f) => (
              <span
                key={f.id}
                style={{ left: `${f.x}%` }}
                className="pointer-events-none absolute -top-2 font-display font-bold text-sm text-rose-500 animate-float-up whitespace-nowrap"
              >
                {f.text}
              </span>
            ))}
            <button
              type="button"
              id="btnCheerHeart"
              onClick={handleHeartPress}
              className={`w-28 h-28 rounded-full bg-gradient-to-br from-rose-500 to-pink-600 hover:from-rose-400 hover:to-pink-500 text-white shadow-xl shadow-rose-500/30 flex flex-col items-center justify-center gap-1 transition-transform active:scale-90 cursor-pointer ${
                heartPulse ? 'animate-heart-pop' : ''
              }`}
              style={
                genkiCharge > 20
                  ? { boxShadow: `0 0 ${Math.min(48, 16 + genkiCharge / 8)}px ${genkiStage.hex}` }
                  : undefined
              }
            >
              <Heart className="w-10 h-10 fill-current" />
              <span className="font-display text-xs font-bold">
                {t({ th: 'กดส่งใจ', en: 'Send Heart', ja: 'ハート送信' })}
              </span>
            </button>
          </div>

          <div className="w-full max-w-xs mt-5">
            <div className="flex items-center justify-between text-[11px] font-semibold mb-1">
              <span className="flex items-center gap-1 text-slate-600 dark:text-slate-300">
                <Zap className="w-3.5 h-3.5" style={{ color: genkiStage.hex }} />
                {t({ th: 'พลังคอมโบ', en: 'Combo Power', ja: 'コンボパワー' })}
              </span>
              <span className="font-num" style={{ color: genkiStage.hex }}>
                {genkiStage.label}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-150"
                style={{
                  width: `${Math.min(100, (genkiCharge / 300) * 100)}%`,
                  backgroundColor: genkiStage.hex,
                }}
              />
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-2">
              {t({
                th: 'กดรัวๆ เพื่อชาร์จตัวคูณผลึก BGT สูงสุด x2.0 และกระตุ้น PROTO-AI เชียร์!',
                en: 'Tap rapidly to boost your BGT Crystal multiplier up to x2.0 and cheer up PROTO-AI!',
                ja: '連打してクリスタル倍率を最大x2.0までチャージし、PROTO-AIを応援させよう！',
              })}
            </p>
          </div>
        </div>
      </section>

      {/* 3. Christmas 2026 Gift Workshop V3.1 (Seasonal) */}
      {isXmasActive && (
        <section className="rounded-3xl border border-emerald-500/25 bg-white dark:bg-[#111A2E] p-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 mb-1">
                <Gift className="w-4 h-4" />
                <span>SEASONAL EVENT • CHRISTMAS 2026 WORKSHOP</span>
              </div>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
                {t({
                  th: `โรงงานผลิตของขวัญซานต้า (Lv.${xmasStats.lv})`,
                  en: `Santa's Gift Workshop (Lv.${xmasStats.lv})`,
                  ja: `サンタのギフト工房 (Lv.${xmasStats.lv})`,
                })}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {wsRankText} • {t({ th: 'เวลาผลิต', en: 'Craft Time', ja: '作成時間' })} {xmasStats.craftSec} {secUnit} • {t({ th: 'โอกาส Rare', en: 'Rare Rate', ja: 'レア率' })} {xmasStats.rareChance}%
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={claimCraftedGift}
                disabled={craftRemainSec > 0 || xmasBagCount >= xmasStats.maxBag}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {xmasBagCount >= xmasStats.maxBag
                  ? t({
                      th: `กระเป๋าเต็ม (${xmasBagCount}/${xmasStats.maxBag})`,
                      en: `Bag Full (${xmasBagCount}/${xmasStats.maxBag})`,
                      ja: `バッグ満杯 (${xmasBagCount}/${xmasStats.maxBag})`,
                    })
                  : craftRemainSec > 0
                    ? t({
                        th: `กำลังห่อกล่อง... ${craftRemainSec}วิ`,
                        en: `Wrapping... ${craftRemainSec}s`,
                        ja: `作成中... ${craftRemainSec}秒`,
                      })
                    : t({
                        th: '🎁 เก็บกล่อง (+1)',
                        en: '🎁 Collect Gift (+1)',
                        ja: '🎁 ギフト回収 (+1)',
                      })}
              </button>
              <button
                type="button"
                onClick={() => sendXmasGift(null, 1)}
                disabled={xmasBagCount <= 0}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
              >
                {t({
                  th: `สุ่มแจก 1 กล่อง (${xmasBagCount}/${xmasStats.maxBag})`,
                  en: `Random Gift (${xmasBagCount}/${xmasStats.maxBag})`,
                  ja: `ランダム配布 (${xmasBagCount}/${xmasStats.maxBag})`,
                })}
              </button>
              <button
                type="button"
                onClick={() => setGiftPickerOpen(true)}
                disabled={xmasBagCount <= 0}
                className="px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-xs font-semibold cursor-pointer"
              >
                {t({ th: 'เลือกผู้รับ', en: 'Pick Recipient', ja: '送り先を選ぶ' })}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            <button
              type="button"
              onClick={() => buyXmasUpgrade('exp')}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-emerald-500/40 p-3 text-left cursor-pointer transition-colors"
            >
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t({ th: 'เร่งความเร็ว', en: 'Craft Speed', ja: '作成速度' })}
              </div>
              <div className="font-num font-bold text-sm mt-0.5">{xmasStats.craftSec} {secUnit}</div>
              <div className="text-[10px] text-sky-600 dark:text-sky-400 mt-1">
                {xmasStats.exp >= 500 ? 'MAX' : `+20 EXP (${WORKSHOP_CONSTANTS.EXP_BUY_COST} 💠)`}
              </div>
            </button>
            <button
              type="button"
              onClick={() => buyXmasUpgrade('bag')}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-emerald-500/40 p-3 text-left cursor-pointer transition-colors"
            >
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t({ th: 'ขยายกระเป๋า', en: 'Bag Capacity', ja: 'バッグ容量' })}
              </div>
              <div className="font-num font-bold text-sm mt-0.5">
                {t({ th: `จุ ${xmasStats.maxBag} กล่อง`, en: `${xmasStats.maxBag} slots`, ja: `最大 ${xmasStats.maxBag} 箱` })}
              </div>
              <div className="text-[10px] text-sky-600 dark:text-sky-400 mt-1">
                {xmasStats.bagLv >= 5 ? 'MAX' : `Lv.${xmasStats.bagLv + 1} (${WORKSHOP_CONSTANTS.BAG_COSTS[xmasStats.bagLv]} 💠)`}
              </div>
            </button>
            <button
              type="button"
              onClick={() => buyXmasUpgrade('luck')}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-emerald-500/40 p-3 text-left cursor-pointer transition-colors"
            >
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t({ th: 'เครื่องรางดวง', en: 'Luck Charm', ja: '幸運のお守り' })}
              </div>
              <div className="font-num font-bold text-sm mt-0.5">Epic {xmasStats.epicChance}%</div>
              <div className="text-[10px] text-sky-600 dark:text-sky-400 mt-1">
                {xmasStats.luckLv >= 5 ? 'MAX' : `Lv.${xmasStats.luckLv + 1} (${WORKSHOP_CONSTANTS.LUCK_COSTS[xmasStats.luckLv]} 💠)`}
              </div>
            </button>
            <button
              type="button"
              onClick={() => buyXmasUpgrade('elfSpeed')}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-emerald-500/40 p-3 text-left cursor-pointer transition-colors"
            >
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t({ th: 'ความเร็วเอลฟ์', en: 'Elf Speed', ja: 'エルフ速度' })}
              </div>
              <div className="font-num font-bold text-sm mt-0.5">{xmasStats.elfIntervalSec} {secUnit}</div>
              <div className="text-[10px] text-sky-600 dark:text-sky-400 mt-1">
                {xmasStats.elfSpeedLv >= 5 ? 'MAX' : `Lv.${xmasStats.elfSpeedLv + 1} (${WORKSHOP_CONSTANTS.ELF_SPEED_COSTS[xmasStats.elfSpeedLv]} 💠)`}
              </div>
            </button>
            <button
              type="button"
              onClick={() => buyXmasUpgrade('elfCount')}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 hover:border-emerald-500/40 p-3 text-left cursor-pointer transition-colors"
            >
              <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t({ th: 'จำนวนเอลฟ์', en: 'Elf Crew', ja: 'エルフ人数' })}
              </div>
              <div className="font-num font-bold text-sm mt-0.5">
                {t({ th: `${xmasStats.elfBatch} ตัว`, en: `${xmasStats.elfBatch} elves`, ja: `${xmasStats.elfBatch} 人` })}
              </div>
              <div className="text-[10px] text-sky-600 dark:text-sky-400 mt-1">
                {xmasStats.elfCountLv >= 5 ? 'MAX' : `Lv.${xmasStats.elfCountLv + 1} (${WORKSHOP_CONSTANTS.ELF_COUNT_COSTS[xmasStats.elfCountLv]} 💠)`}
              </div>
            </button>
          </div>

          {inboxList.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-200/80 dark:border-slate-800">
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
                {t({
                  th: `📬 กล่องของขวัญจากเพื่อนรอเปิด (${inboxList.length})`,
                  en: `📬 Unopened Gifts from Friends (${inboxList.length})`,
                  ja: `📬 フレンドからの未開封ギフト (${inboxList.length})`,
                })}
              </div>
              <div className="flex flex-wrap gap-2">
                {inboxList.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => g.id && openInboxGift(g.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20 text-xs font-semibold text-amber-800 dark:text-amber-300 cursor-pointer"
                  >
                    <Gift className="w-3.5 h-3.5" />
                    <span>
                      {t({ th: 'จาก', en: 'From', ja: '差出人:' })} {g.fromName} (+{g.pts} 💠)
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* 4. Thai Mod Hub Spotlight */}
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
                AUTO INSTALLER • PC & MOBILE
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
                  {t({ th: 'แก้ไข', en: 'Edit', ja: '編集' })}
                </button>
              )}
            </div>
            <h2 className="font-display font-bold text-2xl sm:text-3xl tracking-tight">
              {localizedHub.title}
            </h2>
            <p className="text-sm font-semibold text-emerald-300">{localizedHub.subtitle}</p>
            <p className="text-xs sm:text-sm text-slate-200/85 leading-relaxed">
              {localizedHub.description}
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
              <span>{t({ th: 'ดาวน์โหลดสำหรับ PC', en: 'Download for PC', ja: 'PC版をダウンロード' })}</span>
            </a>
            <a
              href={sanitizeSafeHref(thaiModHub.mobileUrl) || OFFICIAL_LINKS.itch}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-sky-400/50 bg-sky-500/20 hover:bg-sky-500/30 text-white font-bold text-sm transition-colors"
            >
              <Smartphone className="w-4 h-4" />
              <span>{t({ th: 'ดาวน์โหลดสำหรับมือถือ', en: 'Download for Mobile', ja: 'モバイル版をダウンロード' })}</span>
            </a>
          </div>
        </div>
      </section>

      {/* 4.5 Community Posts & Updates Feed */}
      {(posts.length > 0 || isAdmin) && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-emerald-500" />
              <span>{t({ th: 'ข่าวสาร & โพสต์อัปเดตจากทีมแปล', en: 'News & Team Updates', ja: 'ニュース・翻訳チーム更新情報' })}</span>
            </h2>
            {isAdmin && (
              <button
                type="button"
                onClick={() => openAdminEditor('posts')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t({ th: 'เพิ่มโพสต์', en: 'New Post', ja: '新規投稿' })}</span>
              </button>
            )}
          </div>
          {posts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
              {t({
                th: 'ยังไม่มีโพสต์ข่าวสาร — แอดมินสามารถกดปุ่ม "เพิ่มโพสต์" เพื่อใส่ลิงก์และรูปภาพได้เลย',
                en: 'No announcements yet—Admins can click "New Post" to share updates.',
                ja: 'まだお知らせはありません。管理者は「新規投稿」から追加できます。',
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {posts.map((post) => (
                <article
                  key={post.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden flex flex-col"
                >
                  {sanitizeSafeImageSrc(post.image) && (
                    <div className="aspect-[16/9] overflow-hidden bg-slate-900">
                      <SmartImage src={post.image} alt={post.title} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-4 sm:p-5 flex-1 flex flex-col gap-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                        {post.pinned ? '📌 ' : ''}
                        {post.title}
                      </h3>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => openAdminEditor('posts', post.id)}
                          aria-label={t({ th: 'แก้ไขโพสต์', en: 'Edit post', ja: '投稿を編集' })}
                          className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-500/10 cursor-pointer shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    {post.body && (
                      <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                        {post.body}
                      </p>
                    )}
                    {sanitizeSafeHref(post.linkUrl) && (
                      <div className="mt-auto pt-2">
                        <a
                          href={sanitizeSafeHref(post.linkUrl)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                        >
                          <span>{post.linkLabel || t({ th: 'เปิดลิงก์', en: 'Open Link', ja: 'リンクを開く' })}</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* 5. Top 3 Podiums Carousel */}
      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              <span>{t({ th: 'แท่นเกียรติยศ Top 3 ประจำเว็บ', en: 'Community Top 3 Podium', ja: 'コミュニティ Top 3 表彰台' })}</span>
            </h2>
          </div>
          {totalPodiumPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPodiumPage((p) => (p - 1 + totalPodiumPages) % totalPodiumPages)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Previous podium page"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-num text-xs text-slate-500 px-1">
                {podiumPage + 1}/{totalPodiumPages}
              </span>
              <button
                type="button"
                onClick={() => setPodiumPage((p) => (p + 1) % totalPodiumPages)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                aria-label="Next podium page"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {visiblePodiums.map((pod) => (
            <div
              key={pod.key}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-4"
            >
              <div className="font-display font-bold text-sm text-slate-900 dark:text-white mb-3">
                {pod.title}
              </div>
              {pod.rows.length === 0 ? (
                <div className="text-xs text-slate-400 py-4 text-center">
                  {t({ th: 'ยังไม่มีข้อมูลอันดับ', en: 'No rankings yet', ja: 'ランキングデータがありません' })}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {pod.rows.map((r, i) => {
                    const frameMeta = PROFILE_BG_PRESETS.find((p) => p.id === r.cardFrameStyle && p.id !== 'none');
                    return (
                      <button
                        key={r.uid}
                        type="button"
                        onClick={(e) => setHoverUser({ uid: r.uid, anchorRect: e.currentTarget.getBoundingClientRect() })}
                        className={`w-full flex items-center gap-2.5 p-2 rounded-xl border transition-colors text-left cursor-pointer ${
                          frameMeta
                            ? `${frameMeta.className} hover:opacity-95`
                            : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <span className={`font-num font-bold text-xs w-5 text-center ${i === 0 ? 'text-amber-400' : i === 1 ? 'text-slate-400' : 'text-orange-500'}`}>
                          #{i + 1}
                        </span>
                        <AvatarFrame src={r.avatar} name={r.name} decorationId={r.decoration} size="xs" />
                        <div className="flex-1 min-w-0">
                          <div className={`text-xs font-semibold truncate ${frameMeta ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                            {r.name}
                          </div>
                          <div className={`font-num text-[11px] ${frameMeta ? 'text-slate-200/85' : 'text-slate-500 dark:text-slate-400'}`}>
                            {formatCompactLang(r.val, siteLang)} {pod.unit}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Xmas Gift Target Picker Modal */}
      {giftPickerOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display font-bold text-lg">
                {t({ th: 'เลือกผู้รับของขวัญ', en: 'Choose Gift Recipient', ja: 'ギフトの送り先を選択' })}
              </h3>
              <button
                type="button"
                onClick={() => setGiftPickerOpen(false)}
                className="text-xs font-semibold text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              >
                {t({ th: 'ปิด', en: 'Close', ja: '閉じる' })}
              </button>
            </div>
            <input
              type="text"
              value={giftSearch}
              onChange={(e) => setGiftSearch(e.target.value)}
              placeholder={t({ th: 'ค้นหาชื่อเพื่อน...', en: 'Search member name...', ja: 'メンバー名を検索...' })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs mb-3"
            />
            <div className="max-h-64 overflow-y-auto space-y-1.5 bgt-scroll">
              {filteredGiftTargets.map((u) => (
                <button
                  key={u.uid}
                  type="button"
                  onClick={() => {
                    setGiftPickerOpen(false);
                    openConfirm({
                      title: t({ th: 'ส่งของขวัญคริสต์มาส', en: 'Send Christmas Gift', ja: 'クリスマスギフト送信' }),
                      message: t({
                        th: `ยืนยันส่งของขวัญ 1 กล่องให้ "${u.name}" ใช่ไหมครับ?`,
                        en: `Send 1 gift box to "${u.name}"?`,
                        ja: `「${u.name}」さんにギフトを1箱贈りますか？`,
                      }),
                      confirmText: t({ th: 'ส่งของขวัญ', en: 'Send Gift', ja: '贈る' }),
                      onConfirm: () => {
                        sendXmasGift(u.uid, 1);
                      },
                    });
                  }}
                  className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-emerald-500/10 text-left cursor-pointer"
                >
                  <AvatarFrame src={u.avatar} name={u.name} decorationId={u.decoration} size="xs" />
                  <span className="text-xs font-semibold truncate">{u.name}</span>
                </button>
              ))}
              {filteredGiftTargets.length === 0 && (
                <div className="text-center text-xs text-slate-400 py-6">
                  {t({ th: 'ไม่พบรายชื่อสมาชิก', en: 'No members found', ja: 'メンバーが見つかりません' })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
