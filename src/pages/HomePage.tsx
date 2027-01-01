import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  ExternalLink,
  Eye,
  Gamepad2,
  Heart,
  Megaphone,
  Newspaper,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  UserCog,
  Users,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { OFFICIAL_LINKS, PROFILE_BG_PRESETS } from '../lib/constants';
import {
  formatCompactLang,
  getLocalizedTitleByThai,
  getRoleTierLabel,
  getThaiModHubText,
  pickLang,
} from '../lib/i18n';
import {
  formatNum,
  getRoleTierMeta,
  isVerifiedVoteAdmin,
  resolveSafeCommunityCosmetics,
  sanitizeSafeHref,
  sanitizeSafeImageSrc,
} from '../lib/rules';
import {
  THAI_MOD_HUB_FALLBACK_VERSION,
  type ThaiModHubGame,
} from '../lib/thaiModHubCatalog';
import { ActiveTranslationSpotlight } from '../components/ActiveTranslationSpotlight';
import { AvatarFrame } from '../components/AvatarFrame';
import {
  DiscordAnnounceModal,
  type DiscordAnnounceCandidate,
} from '../components/DiscordAnnounceModal';
import { SmartImage } from '../components/SmartImage';
import {
  CatalogErrorBanner,
  CatalogSkeletonGrid,
  ThaiModHubDownloadButtons,
  ThaiModHubGameCard,
  ThaiModHubGameModal,
  ThaiModHubReleaseNotesBar,
} from '../components/ThaiModHubCatalog';
import { TitleBadge } from '../components/TitleBadge';
import {
  buildCatalogGameAnnounceCandidate,
  buildTeamPostAnnounceCandidate,
} from '../lib/discordAnnounce';
import { resolveSupporterTier, useRecentSupporters } from '../lib/supporters';
import {
  findUpdateForGame,
  formatDevlogDate,
  getRecentDevlogsAcrossGames,
  markGameUpdatesSeen,
  setPendingUpdatesSlug,
  useGameUpdates,
  type RecentGameDevlogItem,
} from '../lib/updates';

function HomeDevlogCard({
  item,
  siteLang,
  onOpen,
}: {
  item: RecentGameDevlogItem;
  siteLang: string;
  onOpen: (item: RecentGameDevlogItem) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(item.entry.image && !imgFailed);
  const dateLabel = formatDevlogDate(item.entry.date, siteLang);

  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className="group text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] hover:border-sky-400/55 overflow-hidden flex flex-col transition-all shadow-sm hover:shadow-md cursor-pointer"
    >
      {showImage ? (
        <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
          <img
            src={item.entry.image}
            alt={item.entry.title}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/70 via-transparent to-transparent pointer-events-none" />
          <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/75 border border-sky-400/35 text-sky-300 text-[10px] font-bold backdrop-blur-sm max-w-[85%] truncate">
            {item.gameName}
          </span>
        </div>
      ) : (
        <div className="px-4 pt-4">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-sky-500/12 border border-sky-400/30 text-sky-700 dark:text-sky-300 text-[10px] font-bold max-w-full truncate">
            <Newspaper className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">{item.gameName}</span>
          </span>
        </div>
      )}

      <div className="p-4 flex-1 flex flex-col gap-2">
        <h3 className="font-display font-bold text-sm text-slate-900 dark:text-white group-hover:text-sky-600 dark:group-hover:text-sky-300 leading-snug line-clamp-2 transition-colors">
          {item.entry.title}
        </h3>
        {item.entry.text && (
          <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed line-clamp-2">
            {item.entry.text}
          </p>
        )}
        {dateLabel && (
          <div className="mt-auto pt-1 inline-flex items-center gap-1.5 text-[11px] font-num text-slate-500 dark:text-slate-400">
            <Calendar className="w-3 h-3 text-emerald-500 dark:text-emerald-400 shrink-0" />
            <span>{dateLabel}</span>
          </div>
        )}
      </div>
    </button>
  );
}

function HomeRailDevlogItem({
  item,
  siteLang,
  onOpen,
}: {
  item: RecentGameDevlogItem;
  siteLang: string;
  onOpen: (item: RecentGameDevlogItem) => void;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(item.entry.image && !imgFailed);
  const dateLabel = formatDevlogDate(item.entry.date, siteLang);

  return (
    <button
      type="button"
      onClick={() => onOpen(item)}
      className="w-full text-left rounded-xl border border-slate-200/75 dark:border-slate-700/60 bg-slate-50/75 dark:bg-slate-900/55 hover:border-emerald-400/50 hover:bg-white dark:hover:bg-slate-900/85 p-2.5 flex items-start gap-2.5 transition-colors cursor-pointer group"
    >
      {showImage && (
        <img
          src={item.entry.image}
          alt={item.entry.title}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-12 h-12 rounded-lg object-cover shrink-0 bg-slate-800 border border-slate-200/60 dark:border-slate-700/60"
        />
      )}
      <div className="min-w-0 flex-1 space-y-0.5">
        <div className="text-[10px] font-bold text-sky-600 dark:text-sky-400 truncate">
          {item.gameName}
        </div>
        <div className="text-[11px] font-semibold text-slate-900 dark:text-slate-100 group-hover:text-emerald-600 dark:group-hover:text-emerald-300 leading-snug line-clamp-2 transition-colors">
          {item.entry.title}
        </div>
        {dateLabel && (
          <div className="text-[10px] font-num text-slate-500 dark:text-slate-400">
            {dateLabel}
          </div>
        )}
      </div>
    </button>
  );
}

const DISCORD_INVITE_API_URL = 'https://discord.com/api/v9/invites/xCvMpAcR74?with_counts=true';
const DISCORD_MEMBER_CACHE_KEY = 'bgt_discord_member_count_cache';
const DISCORD_MEMBER_CACHE_TTL_MS = 15 * 60 * 1000;
const DISCORD_FETCH_TIMEOUT_MS = 8_000;

interface DiscordMemberCache {
  count: number;
  fetchedAt: number;
}

function readDiscordMemberCache(): DiscordMemberCache | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(DISCORD_MEMBER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DiscordMemberCache> | null;
    if (
      parsed &&
      typeof parsed.count === 'number' &&
      Number.isFinite(parsed.count) &&
      parsed.count >= 0 &&
      typeof parsed.fetchedAt === 'number' &&
      Number.isFinite(parsed.fetchedAt)
    ) {
      return { count: Math.floor(parsed.count), fetchedAt: parsed.fetchedAt };
    }
    return null;
  } catch {
    return null;
  }
}

function writeDiscordMemberCache(entry: DiscordMemberCache): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DISCORD_MEMBER_CACHE_KEY, JSON.stringify(entry));
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export function HomePage() {
  const {
    siteLang,
    currentUser,
    myUserRecord,
    effectiveTier,
    globalHearts,
    itchStats,
    thaiModHub,
    catalogGames,
    catalogLoading,
    catalogError,
    catalogStale,
    catalogUpdatedAt,
    refreshCatalog,
    hubVersionInfo,
    hubVersionLoading,
    refreshHubVersion,
    isInThaiModHubApp,
    posts,
    clickCheerHeart,
    setEditProfileOpen,
    openAdminEditor,
    openLoginGate,
    setPage,
    showToast,
  } = useApp();

  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);

  const [heartPulse, setHeartPulse] = useState(false);
  const [floaters, setFloaters] = useState<{ id: number; text: string; x: number }[]>([]);
  const [selectedCatalogGame, setSelectedCatalogGame] = useState<ThaiModHubGame | null>(null);
  const [announceCandidate, setAnnounceCandidate] = useState<DiscordAnnounceCandidate | null>(null);

  const { items: updateItems, bySlug: updatesBySlug } = useGameUpdates();
  const { supporters: recentSupporters } = useRecentSupporters(5);
  const recentDevlogs = useMemo(() => getRecentDevlogsAcrossGames(updateItems, 4), [updateItems]);
  const railDevlogs = useMemo(() => recentDevlogs.slice(0, 3), [recentDevlogs]);

  const handleOpenDevlogItem = (selected: RecentGameDevlogItem) => {
    markGameUpdatesSeen(selected.gameSlug, selected.record);
    setPendingUpdatesSlug(selected.gameSlug);
    setPage('updates');
  };

  const isAdmin = isVerifiedVoteAdmin(currentUser);

  const handleAnnounceCatalogGame = (game: ThaiModHubGame) => {
    const matchedUpdate = findUpdateForGame(updatesBySlug, {
      id: game.id,
      title: game.name,
      url: game.storeUrl || game.legacyItchUrl,
      storeUrl: game.storeUrl,
      legacyItchUrl: game.legacyItchUrl,
    });
    setSelectedCatalogGame(null);
    setAnnounceCandidate(buildCatalogGameAnnounceCandidate(game, matchedUpdate));
  };

  const roleMeta = getRoleTierMeta(effectiveTier);
  const displayName =
    myUserRecord.customName ||
    currentUser?.name ||
    t({ th: 'ผู้เยี่ยมชม BGT', en: 'BGT Guest', ja: 'BGTゲスト', ko: 'BGT 게스트', zh: 'BGT 访客' });
  const displayAvatar = myUserRecord.customAvatar || currentUser?.avatar || '';
  const safeCosmetics = resolveSafeCommunityCosmetics(myUserRecord, {
    isVoteAdmin: isAdmin,
    roleTierOverride: currentUser?.roleTier,
  });
  const safeDecoration = safeCosmetics.decoration;
  const safeEquippedTitle = safeCosmetics.equippedTitle;
  const localizedHub = getThaiModHubText(thaiModHub, siteLang);

  const handleHeartPress = () => {
    clickCheerHeart();
    setHeartPulse(true);
    setTimeout(() => setHeartPulse(false), 180);
    const id = Date.now() + Math.random();
    const x = 35 + Math.random() * 30;
    setFloaters((prev) => [...prev.slice(-6), { id, text: '+1 ❤️', x }]);
    setTimeout(() => setFloaters((prev) => prev.filter((f) => f.id !== id)), 900);
  };

  const [discordMemberCount, setDiscordMemberCount] = useState<number | null>(
    () => readDiscordMemberCache()?.count ?? null
  );
  const totalGames = itchStats?.totalGames || 0;

  useEffect(() => {
    const cached = readDiscordMemberCache();
    if (cached && Date.now() - cached.fetchedAt < DISCORD_MEMBER_CACHE_TTL_MS) {
      setDiscordMemberCount(cached.count);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), DISCORD_FETCH_TIMEOUT_MS);

    (async () => {
      try {
        const res = await fetch(DISCORD_INVITE_API_URL, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { approximate_member_count?: unknown } | null;
        const rawCount = data?.approximate_member_count;
        if (typeof rawCount === 'number' && Number.isFinite(rawCount) && rawCount >= 0) {
          const count = Math.floor(rawCount);
          writeDiscordMemberCache({ count, fetchedAt: Date.now() });
          if (!cancelled) {
            setDiscordMemberCount(count);
          }
        }
      } catch {
        // Keep cached value or show fallback dash when API request fails
      } finally {
        window.clearTimeout(timer);
      }
    })();

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const activeBgPreset =
    PROFILE_BG_PRESETS.find((p) => p.id === (myUserRecord.cardFrameStyle || 'none')) ||
    PROFILE_BG_PRESETS[0];
  const safeCardBg = sanitizeSafeImageSrc(myUserRecord.cardBg);
  const hasDarkCardBg = Boolean(safeCardBg || (activeBgPreset.id !== 'none' && activeBgPreset.className));

  return (
    <div className="2xl:grid 2xl:grid-cols-[224px_minmax(0,1fr)_224px] min-[1800px]:grid-cols-[240px_minmax(0,1fr)_240px] 2xl:gap-5 2xl:items-start">
      {/* Left Side Rail (2xl+ only) */}
      <aside
        aria-label={t({
          th: 'อัปเดตล่าสุด',
          en: 'Latest Updates',
          ja: '最新アップデート',
          ko: '최신 업데이트',
          zh: '最新更新',
        })}
        className="hidden 2xl:block sticky top-20 space-y-4"
      >
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/60 bg-white/80 dark:bg-[#111A2E]/75 backdrop-blur-md p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display font-bold text-xs uppercase tracking-wide text-slate-900 dark:text-white flex items-center gap-1.5">
              <Newspaper className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400 shrink-0" />
              <span>
                {t({
                  th: 'อัปเดตล่าสุด',
                  en: 'Latest Updates',
                  ja: '最新更新',
                  ko: '최신 소식',
                  zh: '最新动态',
                })}
              </span>
            </h2>
            {railDevlogs.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-num font-bold">
                {railDevlogs.length}
              </span>
            )}
          </div>

          {railDevlogs.length > 0 ? (
            <div className="space-y-2">
              {railDevlogs.map((item) => (
                <HomeRailDevlogItem
                  key={`rail-${item.gameSlug}-${item.entry.id}`}
                  item={item}
                  siteLang={siteLang}
                  onOpen={handleOpenDevlogItem}
                />
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed py-2">
              {t({
                th: 'ยังไม่มีอัปเดตเกมในขณะนี้',
                en: 'No game updates yet.',
                ja: 'まだ更新はありません。',
                ko: '아직 업데이트 소식이 없습니다.',
                zh: '暂无游戏更新。',
              })}
            </p>
          )}

          <button
            type="button"
            onClick={() => setPage('updates')}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-sky-400/35 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-[11px] font-bold transition-colors cursor-pointer"
          >
            <span>
              {t({
                th: 'ดูข่าวสารทั้งหมด',
                en: 'View All Updates',
                ja: 'すべて見る',
                ko: '전체 소식 보기',
                zh: '查看全部动态',
              })}
            </span>
            <ExternalLink className="w-3 h-3 shrink-0" />
          </button>
        </div>
      </aside>

      {/* Main Center Column */}
      <div className="min-w-0 w-full max-w-7xl mx-auto space-y-8">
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
                th: 'ศูนย์รวมเกมแปลไทยคุณภาพจากนักแปลอิสระ เปิดให้เล่นฟรี 100% พร้อมระบบติดตามงานแปล กระดานโหวตขอเกม และอัปเดตโปรแกรมติดตั้ง',
                en: 'A community hub for quality indie Thai game translations—100% free to play, with translation progress tracking, a game request board, and installer updates.',
                ja: '独立系タイ語ゲーム翻訳のコミュニティ拠点。すべて100%無料で、翻訳進捗・リクエスト投票・インストーラー更新を確認できます。',
                ko: '인디 개발자 및 독립 번역가의 고품질 태국어 게임 번역 커뮤니티 허브입니다. 100% 무료로 플레이하며 번역 진행 상황, 게임 요청 투표, 설치 프로그램 업데이트를 확인할 수 있습니다.',
                zh: '汇聚独立译者高质量泰语游戏汉化作品的社区中心，100% 免费游玩，支持追踪翻译进度、投票求汉化及获取安装器更新。',
              })}
            </p>
            <div className="flex flex-wrap gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setPage('projects')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                <Gamepad2 className="w-4 h-4" />
                <span>{t({ th: 'ดูโปรเจกต์ทั้งหมด', en: 'Browse Projects', ja: 'プロジェクト一覧', ko: '전체 프로젝트 보기', zh: '浏览全部项目' })}</span>
              </button>
              <button
                type="button"
                onClick={() => setPage('vote')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors cursor-pointer"
              >
                <span>{t({ th: 'โหวตขอเกมใหม่', en: 'Request a Game', ja: 'ゲームをリクエスト', ko: '게임 번역 요청', zh: '投票求汉化' })}</span>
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
                {t({ th: 'เกมที่แปล', en: 'Translated', ja: '翻訳ゲーム数', ko: '번역 게임', zh: '已汉化游戏' })}
              </div>
              <div className="font-num font-bold text-xl text-slate-900 dark:text-white mt-1">
                {formatNum(totalGames)}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <Download className="w-3.5 h-3.5 text-sky-500" />{' '}
                {t({ th: 'ดาวน์โหลด', en: 'Downloads', ja: 'ダウンロード', ko: '다운로드', zh: '下载量' })}
              </div>
              <div className="font-num font-bold text-xl text-slate-900 dark:text-white mt-1">
                {itchStats?.totalDownloads ? formatCompactLang(itchStats.totalDownloads, siteLang) : '—'}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <Eye className="w-3.5 h-3.5 text-indigo-400" />{' '}
                {t({ th: 'ยอดเข้าชม', en: 'Views', ja: '閲覧数', ko: '조회수', zh: '浏览量' })}
              </div>
              <div className="font-num font-bold text-xl text-slate-900 dark:text-white mt-1">
                {itchStats?.totalViews ? formatCompactLang(itchStats.totalViews, siteLang) : '—'}
              </div>
            </div>
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <Users className="w-3.5 h-3.5 text-amber-500" />{' '}
                {t({
                  th: 'สมาชิก Discord',
                  en: 'Discord Members',
                  ja: 'Discord メンバー',
                  ko: 'Discord 멤버',
                  zh: 'Discord 成员',
                })}
              </div>
              <div
                className="font-num font-bold text-xl text-slate-900 dark:text-white mt-1"
                title={discordMemberCount !== null && discordMemberCount > 0 ? formatNum(discordMemberCount) : undefined}
              >
                {discordMemberCount !== null && discordMemberCount > 0
                  ? formatCompactLang(discordMemberCount, siteLang)
                  : '—'}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 1.5 Live Active Translation Spotlight */}
      <ActiveTranslationSpotlight />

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
                <span>{t({ th: 'แก้ไขโปรไฟล์', en: 'Edit Profile', ja: 'プロフィール編集', ko: '프로필 편집', zh: '编辑资料' })}</span>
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
                    decorationId={safeDecoration}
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
                          th: 'เข้าสู่ระบบเพื่อตั้งค่าการ์ดโปรไฟล์และกรอบรูปของคุณ',
                          en: 'Sign in to customize your profile card and avatar frame',
                          ja: 'ログインしてプロフィールカードやフレームを設定しよう',
                          ko: '로그인하여 프로필 카드와 프레임 꾸미기',
                          zh: '登录即可自定义个人资料卡与头像框',
                        })}
                  </p>
                </div>
              </div>
            </div>

            {currentUser ? (
              <div className="space-y-3 flex-1 flex flex-col">
                {safeEquippedTitle && (
                  <div>
                    <TitleBadge
                      rawTitle={safeEquippedTitle}
                      level={1}
                      roleTier={effectiveTier}
                      lang={siteLang}
                      size="xs"
                      fallback={getLocalizedTitleByThai(safeEquippedTitle, 1, siteLang)}
                    />
                  </div>
                )}

                <p className={`text-xs sm:text-sm leading-relaxed ${hasDarkCardBg ? 'text-slate-100/90' : 'text-slate-600 dark:text-slate-300'}`}>
                  {myUserRecord.bio ||
                    t({
                      th: 'ยังไม่มีคำแนะนำตัว — กด "แก้ไขโปรไฟล์" เพื่อเพิ่มฉายา Bio และลิงก์รูปภาพ https://',
                      en: 'No bio yet — click "Edit Profile" to add your title, bio, and https:// image links.',
                      ja: '自己紹介が未設定です。「プロフィール編集」から称号・自己紹介・https://画像リンクを設定できます。',
                      ko: '아직 소개가 없습니다. "프로필 편집"에서 칭호, 소개, https:// 이미지 링크를 추가하세요.',
                      zh: '暂无简介——点击“编辑资料”添加称号、简介与 https:// 图片链接。',
                    })}
                </p>

                <div className="mt-auto pt-3 border-t border-slate-200/40 dark:border-slate-800/80 flex items-center justify-between gap-2">
                  <span className={`text-[11px] ${hasDarkCardBg ? 'text-slate-200/80' : 'text-slate-500 dark:text-slate-400'}`}>
                    {t({
                      th: 'การ์ดโปรไฟล์แบบเบา (CSS/SVG + ลิงก์ https://)',
                      en: 'Lightweight profile card (CSS/SVG + https:// URLs)',
                      ja: '軽量プロフィールカード (CSS/SVG + https:// URL)',
                      ko: '경량 프로필 카드 (CSS/SVG + https:// URL)',
                      zh: '轻量资料卡 (CSS/SVG + https:// 链接)',
                    })}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditProfileOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    <UserCog className="w-3.5 h-3.5" />
                    <span>{t({ th: 'ปรับแต่งการ์ด', en: 'Customize', ja: '編集', ko: '꾸미기', zh: '自定义' })}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="mt-auto pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t({
                    th: 'ล็อกอินด้วย Discord, Google หรือ Facebook เพื่อตั้งชื่อ ฉายา Bio และเลือกกรอบรูปสุดเท่',
                    en: 'Sign in with Discord, Google, or Facebook to customize your name, title, bio, and profile frame.',
                    ja: 'Discord / Google / Facebook でログインして名前・称号・自己紹介・フレームを設定しよう。',
                    ko: 'Discord, Google 또는 Facebook으로 로그인하여 이름, 칭호, 소개, 프로필 프레임을 설정하세요.',
                    zh: '使用 Discord、Google 或 Facebook 登录即可自定义昵称、称号、简介和头像框。',
                  })}
                </p>
                <button
                  type="button"
                  onClick={openLoginGate}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                >
                  {t({ th: 'เข้าสู่ระบบทันที', en: 'Sign In Now', ja: '今すぐログイン', ko: '지금 로그인', zh: '立即登录' })}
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
                ko: '번역 팀에 응원 하트 보내기',
                zh: '为翻译团队送出爱心应援',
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
              ko: '커뮤니티 누적 하트 수',
              zh: '社区累计爱心数',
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
            >
              <Heart className="w-10 h-10 fill-current" />
              <span className="font-display text-xs font-bold">
                {t({ th: 'กดส่งใจ', en: 'Send Heart', ja: 'ハート送信', ko: '하트 보내기', zh: '送出爱心' })}
              </span>
            </button>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-5 max-w-xs">
            {t({
              th: 'กดรัวๆ ได้เลยครับ ระบบจะรวมยอดฝั่งหน้าเว็บก่อนแล้วค่อยส่งขึ้น Firebase อัตโนมัติเพื่อประหยัดโควตา',
              en: 'Tap as many times as you like — clicks are batched locally before syncing to Firebase.',
              ja: '連打OKです。クリック数はブラウザ側でまとめてからFirebaseへ送信されます。',
              ko: '마음껏 연타하세요! 클릭 수는 브라우저에서 모은 뒤 Firebase에 자동으로 동기화됩니다.',
              zh: '可以尽情连点！点击次数会在本地汇总后自动同步至 Firebase。',
            })}
          </p>
        </div>
      </section>

      {/* 3. Thai Mod Hub Spotlight */}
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
                AUTO INSTALLER • WIN / MAC / LINUX / ANDROID
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/10 text-xs font-num font-semibold text-sky-200">
                {hubVersionInfo?.version ||
                  (thaiModHub.version && thaiModHub.version !== 'Latest'
                    ? thaiModHub.version
                    : THAI_MOD_HUB_FALLBACK_VERSION)}
              </span>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openAdminEditor('hub')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/25 border border-amber-400/50 text-amber-200 text-[11px] font-bold hover:bg-amber-500/35 cursor-pointer"
                >
                  <Pencil className="w-3 h-3" />
                  {t({ th: 'แก้ไข', en: 'Edit', ja: '編集', ko: '편집', zh: '编辑' })}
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
          <div className="shrink-0 w-full sm:w-auto lg:min-w-[290px]">
            {isInThaiModHubApp ? (
              <button
                type="button"
                disabled={hubVersionLoading}
                onClick={async () => {
                  const info = await refreshHubVersion(true);
                  if (info) {
                    showToast(
                      t({
                        th: `✅ Thai Mod Hub ล่าสุดคือ ${info.version}`,
                        en: `✅ Latest Thai Mod Hub is ${info.version}`,
                        ja: `✅ 最新の Thai Mod Hub は ${info.version} です`,
                        ko: `✅ 최신 Thai Mod Hub 버전은 ${info.version}입니다`,
                        zh: `✅ 最新版 Thai Mod Hub 为 ${info.version}`,
                      })
                    );
                  } else {
                    showToast(
                      t({
                        th: '⚠️ ตรวจสอบเวอร์ชันล่าสุดไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
                        en: '⚠️ Failed to check the latest version. Please try again.',
                        ja: '⚠️ 最新バージョンの確認に失敗しました。もう一度お試しください。',
                        ko: '⚠️ 최신 버전을 확인하지 못했습니다. 다시 시도해 주세요.',
                        zh: '⚠️ 检查最新版本失败，请重试。',
                      })
                    );
                  }
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-bold text-sm transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${hubVersionLoading ? 'animate-spin' : ''}`} />
                <span>{t({ th: 'เช็กอัปเดต', en: 'Check for Updates', ja: '更新を確認', ko: '업데이트 확인', zh: '检查更新' })}</span>
              </button>
            ) : (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-emerald-200/90 lg:text-right">
                  {t({
                    th: 'ดาวน์โหลดตัวติดตั้ง Thai Mod Hub',
                    en: 'Download Thai Mod Hub',
                    ja: 'Thai Mod Hub をダウンロード',
                    ko: 'Thai Mod Hub 설치 프로그램 다운로드',
                    zh: '下载 Thai Mod Hub 安装器',
                  })}
                </p>
                <ThaiModHubDownloadButtons variant="hero" />
              </div>
            )}
          </div>
        </div>
        <ThaiModHubReleaseNotesBar fallbackVersion={thaiModHub.version} />
      </section>

      {/* 3.5 Live Thai Mod Hub Ready-to-Install Games */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[11px] font-bold tracking-wide text-emerald-600 dark:text-emerald-400">
              THAI MOD HUB CATALOG
            </span>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
              {t({
                th: `🎮 เกมแปลไทยพร้อมติดตั้ง (${catalogGames.length})`,
                en: `🎮 Ready-to-Install Thai Games (${catalogGames.length})`,
                ja: `🎮 インストール可能なタイ語ゲーム (${catalogGames.length})`,
                ko: `🎮 바로 설치 가능한 태국어 게임 (${catalogGames.length})`,
                zh: `🎮 一键安装的泰语游戏 (${catalogGames.length})`,
              })}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setPage('projects')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs font-bold cursor-pointer transition-colors"
          >
            <span>{t({ th: 'ดูคลังเกมทั้งหมด', en: 'View Full Catalog', ja: 'すべて見る', ko: '전체 카탈로그 보기', zh: '查看完整目录' })}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>

        {catalogError && (
          <CatalogErrorBanner
            error={catalogError}
            stale={catalogStale}
            cachedAt={catalogUpdatedAt}
            loading={catalogLoading}
            onRetry={() => void refreshCatalog(true)}
          />
        )}

        {catalogLoading && catalogGames.length === 0 ? (
          <CatalogSkeletonGrid count={4} />
        ) : catalogGames.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {catalogGames.slice(0, 4).map((game) => (
              <ThaiModHubGameCard
                key={game.id}
                game={game}
                onSelect={setSelectedCatalogGame}
                onAnnounceDiscord={isAdmin ? handleAnnounceCatalogGame : undefined}
                showUnreadUpdateDot
              />
            ))}
          </div>
        ) : null}
      </section>

      {/* 3.75 Latest Game Devlogs (from static updates.json) */}
      {recentDevlogs.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold tracking-wide text-sky-600 dark:text-sky-400">
                DEVLOG UPDATES
              </span>
              <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white flex items-center gap-2">
                <Newspaper className="w-5 h-5 text-sky-500 shrink-0" />
                <span>
                  {t({
                    th: 'ข่าวสารอัปเดตเกมล่าสุด',
                    en: 'Latest Game Updates',
                    ja: '最新のゲーム更新情報',
                    ko: '최신 게임 업데이트 소식',
                    zh: '最新游戏更新动态',
                  })}
                </span>
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setPage('updates')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-sky-400/40 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-xs font-bold cursor-pointer transition-colors"
            >
              <span>
                {t({
                  th: 'ดูข่าวสารทั้งหมด',
                  en: 'View All Updates',
                  ja: 'すべての更新を見る',
                  ko: '소식 전체 보기',
                  zh: '查看全部动态',
                })}
              </span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentDevlogs.map((item) => (
              <HomeDevlogCard
                key={`${item.gameSlug}-${item.entry.id}`}
                item={item}
                siteLang={siteLang}
                onOpen={handleOpenDevlogItem}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. Community Posts & Updates Feed */}
      {(posts.length > 0 || isAdmin) && (
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white flex items-center gap-2">
              <Megaphone className="w-5 h-5 text-emerald-500" />
              <span>{t({ th: 'ข่าวสาร & โพสต์อัปเดตจากทีมแปล', en: 'News & Team Updates', ja: 'ニュース・翻訳チーム更新情報', ko: '소식 및 번역 팀 업데이트', zh: '新闻与翻译团队动态' })}</span>
            </h2>
            {isAdmin && (
              <button
                type="button"
                onClick={() => openAdminEditor('posts')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-700 dark:text-amber-300 text-xs font-bold cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{t({ th: 'เพิ่มโพสต์', en: 'New Post', ja: '新規投稿', ko: '새 게시물', zh: '发布动态' })}</span>
              </button>
            )}
          </div>
          {posts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500">
              {t({
                th: 'ยังไม่มีโพสต์ข่าวสาร — แอดมินสามารถกดปุ่ม "เพิ่มโพสต์" เพื่อใส่ลิงก์และรูปภาพได้เลย',
                en: 'No announcements yet—Admins can click "New Post" to share updates.',
                ja: 'まだお知らせはありません。管理者は「新規投稿」から追加できます。',
                ko: '아직 공지 게시물이 없습니다. 관리자는 "새 게시물" 버튼으로 소식을 올릴 수 있습니다.',
                zh: '暂无公告动态——管理员可点击“发布动态”分享最新消息。',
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
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => setAnnounceCandidate(buildTeamPostAnnounceCandidate(post))}
                            title={t({
                              th: 'ประกาศโพสต์นี้ลง Discord',
                              en: 'Announce this post to Discord',
                              ja: 'この投稿をDiscordに告知',
                              ko: '이 게시물을 Discord에 공지',
                              zh: '发布此动态到 Discord',
                            })}
                            aria-label={t({
                              th: 'ประกาศโพสต์นี้ลง Discord',
                              en: 'Announce this post to Discord',
                              ja: 'この投稿をDiscordに告知',
                              ko: '이 게시물을 Discord에 공지',
                              zh: '发布此动态到 Discord',
                            })}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#5865F2]/12 hover:bg-[#5865F2]/25 border border-indigo-400/40 text-indigo-600 dark:text-indigo-300 text-[11px] font-bold cursor-pointer transition-colors"
                          >
                            <Megaphone className="w-3.5 h-3.5 shrink-0" />
                            <span className="hidden sm:inline">Discord</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openAdminEditor('posts', post.id)}
                            aria-label={t({ th: 'แก้ไขโพสต์', en: 'Edit post', ja: '投稿を編集', ko: '게시물 편집', zh: '编辑动态' })}
                            className="p-1.5 rounded-lg text-amber-500 hover:bg-amber-500/10 cursor-pointer shrink-0"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </div>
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
                          <span>{post.linkLabel || t({ th: 'เปิดลิงก์', en: 'Open Link', ja: 'リンクを開く', ko: '링크 열기', zh: '打开链接' })}</span>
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

      <ThaiModHubGameModal
        game={selectedCatalogGame}
        onClose={() => setSelectedCatalogGame(null)}
        onAnnounceDiscord={isAdmin ? handleAnnounceCatalogGame : undefined}
      />
      {isAdmin && (
        <DiscordAnnounceModal
          candidate={announceCandidate}
          onClose={() => setAnnounceCandidate(null)}
          onSuccess={(msg) => showToast(`✅ ${msg}`)}
        />
      )}
      </div>

      {/* Right Side Rail (2xl+ only) */}
      <aside
        aria-label={t({
          th: 'ชุมชน Discord และผู้สนับสนุน',
          en: 'Discord Community & Supporters',
          ja: 'Discord コミュニティと支援者',
          ko: 'Discord 커뮤니티 및 후원자',
          zh: 'Discord 社区与支持者',
        })}
        className="hidden 2xl:block sticky top-20 space-y-4"
      >
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/60 bg-white/80 dark:bg-[#111A2E]/75 backdrop-blur-md p-4 shadow-sm space-y-3">
          <h2 className="font-display font-bold text-xs uppercase tracking-wide text-slate-900 dark:text-white flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-sky-500 dark:text-sky-400 shrink-0" />
            <span>
              {t({
                th: 'ชุมชน Discord',
                en: 'Discord Community',
                ja: 'Discord コミュニティ',
                ko: 'Discord 커뮤니티',
                zh: 'Discord 社区',
              })}
            </span>
          </h2>

          <div className="rounded-xl border border-sky-400/25 bg-sky-500/8 dark:bg-sky-950/30 p-3">
            <div className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
              {t({
                th: 'สมาชิกในเซิร์ฟเวอร์',
                en: 'Server Members',
                ja: 'サーバーメンバー',
                ko: '서버 멤버',
                zh: '服务器成员',
              })}
            </div>
            <div
              className="font-num font-bold text-2xl text-slate-900 dark:text-white mt-0.5 leading-tight"
              title={discordMemberCount !== null && discordMemberCount > 0 ? formatNum(discordMemberCount) : undefined}
            >
              {discordMemberCount !== null && discordMemberCount > 0
                ? formatCompactLang(discordMemberCount, siteLang)
                : '—'}
            </div>
          </div>

          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            {t({
              th: 'ร่วมพูดคุย แจ้งบั๊ก ขอเกมแปลไทย และติดตามอัปเดตก่อนใคร',
              en: 'Chat, report bugs, request translations, and follow new releases.',
              ja: '雑談・不具合報告・翻訳リクエストや最新情報の確認ができます。',
              ko: '채팅, 버그 제보, 번역 요청 및 최신 업데이트 소식을 만나보세요.',
              zh: '交流互动、反馈问题、投票求汉化并第一时间获取更新动态。',
            })}
          </p>

          <a
            href={OFFICIAL_LINKS.discord}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors"
          >
            <span>
              {t({
                th: 'เข้าร่วม Discord',
                en: 'Join Discord',
                ja: 'Discord に参加',
                ko: 'Discord 참여하기',
                zh: '加入 Discord',
              })}
            </span>
            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          </a>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/60 bg-white/80 dark:bg-[#111A2E]/75 backdrop-blur-md p-4 shadow-sm space-y-2.5">
          <h2 className="font-display font-bold text-xs uppercase tracking-wide text-slate-900 dark:text-white flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
            <span>
              {t({
                th: 'ระดับยศ / ผู้สนับสนุน',
                en: 'Roles & Supporters',
                ja: 'ロール・サポーター',
                ko: '등급 / 후원자',
                zh: '等级与支持者',
              })}
            </span>
          </h2>
          {recentSupporters.length > 0 ? (
            <div className="space-y-1.5">
              {recentSupporters.map((s) => {
                const tierMeta = resolveSupporterTier(s.tier);
                return (
                  <div
                    key={s.id}
                    className="rounded-xl border border-slate-200/75 dark:border-slate-700/60 bg-slate-50/75 dark:bg-slate-900/55 px-2.5 py-2 space-y-0.5"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-[11px] font-bold text-slate-900 dark:text-white truncate">
                        {tierMeta.emoji} {s.name}
                      </span>
                      {!s.hideAmount && typeof s.amount === 'number' && s.amount > 0 && (
                        <span className="text-[10px] font-num font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
                          {formatNum(s.amount)} ฿
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                      {tierMeta.label[siteLang]}
                    </div>
                    {s.note && (
                      <p className="text-[10px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                        {s.note}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {t({
                th: 'บอร์ดผู้สนับสนุนกำลังเปิดใช้งาน — ร่วมสนับสนุนทีมแปลเพื่อปลดล็อกยศและกรอบโปรไฟล์พิเศษ',
                en: 'The supporter board is active — support the team to unlock special roles and profile frames.',
                ja: 'サポーターボードは稼働中です。チームを支援して特別なロールやフレームを獲得できます。',
                ko: '후원자 보드가 운영 중입니다. 번역 팀을 응원하고 특별 등급과 프로필 프레임을 받아보세요.',
                zh: '支持者榜单已开放，支持翻译团队即可解锁专属身份与头像框。',
              })}
            </p>
          )}
          <button
            type="button"
            onClick={() => setPage('donate')}
            className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold transition-colors cursor-pointer"
          >
            <span>
              {t({
                th: 'ดูรายละเอียดการสนับสนุน',
                en: 'Support Details',
                ja: '支援の詳細を見る',
                ko: '후원 안내 보기',
                zh: '查看支持详情',
              })}
            </span>
          </button>
        </div>
      </aside>
    </div>
  );
}
