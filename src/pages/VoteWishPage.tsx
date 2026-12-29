import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Crown,
  ExternalLink,
  EyeOff,
  Flame,
  Globe,
  Heart,
  LayoutGrid,
  Megaphone,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Trophy,
  User,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { OFFICIAL_LINKS, PROJECT_STATUS_META } from '../lib/constants';
import {
  fetchDiscordRequests,
  getDiscordTagBadgeClass,
  type DiscordRequestItem,
  type DiscordRequestTag,
} from '../lib/discordRequests';
import { getProjectStatusLabel, pickLang, type SiteLang } from '../lib/i18n';
import { formatNum, isVerifiedVoteAdmin, sanitizeSafeHref } from '../lib/rules';
import type { GameWishItem } from '../lib/types';
import {
  STATUS_DOT_COLORS,
  findMatchingProject,
  isActivelyWorkingStatus,
} from '../components/ActiveTranslationSpotlight';
import {
  DiscordAnnounceModal,
  type DiscordAnnounceCandidate,
} from '../components/DiscordAnnounceModal';
import {
  PromoteToTrackerModal,
  type PromoteCandidate,
} from '../components/PromoteToTrackerModal';
import { SmartImage } from '../components/SmartImage';

type TopRank = 1 | 2 | 3;
type ActiveTab = 'all' | 'discord' | 'web';

type UnifiedRequestEntry =
  | {
      key: string;
      source: 'discord';
      item: DiscordRequestItem;
      totalVotes: number;
      excluded: boolean;
      createdAtMs: number;
    }
  | {
      key: string;
      source: 'web';
      wish: GameWishItem;
      totalVotes: number;
      excluded: boolean;
      createdAtMs: number;
    };

const TOP3_FRAME_STYLES: Record<
  TopRank,
  { card: string; badge: string; label: string; voteText: string }
> = {
  1: {
    card: 'border-2 border-amber-400/90 dark:border-amber-400/80 shadow-[0_0_24px_-6px_rgba(245,158,11,0.52)] dark:shadow-[0_0_28px_-6px_rgba(251,191,36,0.42)]',
    badge: 'bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 text-slate-950 shadow-md shadow-amber-500/35',
    label: '#1',
    voteText: 'text-amber-600 dark:text-amber-400',
  },
  2: {
    card: 'border-2 border-slate-300 dark:border-slate-400/80 shadow-[0_0_22px_-6px_rgba(148,163,184,0.55)] dark:shadow-[0_0_26px_-6px_rgba(203,213,225,0.34)]',
    badge: 'bg-gradient-to-r from-slate-200 via-slate-100 to-slate-300 text-slate-900 shadow-md shadow-slate-400/35',
    label: '#2',
    voteText: 'text-slate-600 dark:text-slate-300',
  },
  3: {
    card: 'border-2 border-orange-500/80 dark:border-orange-400/75 shadow-[0_0_22px_-6px_rgba(234,88,12,0.44)] dark:shadow-[0_0_26px_-6px_rgba(251,146,60,0.34)]',
    badge: 'bg-gradient-to-r from-orange-400 via-amber-600 to-orange-700 text-white shadow-md shadow-orange-600/35',
    label: '#3',
    voteText: 'text-orange-600 dark:text-orange-400',
  },
};

function isDcExcludedFromTop3(item: DiscordRequestItem): boolean {
  return item.tags.some((tag) => tag.category === 'dropped' || tag.category === 'translated');
}

function detectGenreFromDiscordTags(tags: DiscordRequestTag[]): string {
  const hasRpg = tags.some((tag) => tag.name.toLowerCase().includes('rpg'));
  return hasRpg ? 'RPG' : 'VN';
}

function isProjectDoneStatus(status: string): boolean {
  return status === 'released' || status === 'completed' || status === 'updated';
}

function parseIsoToMs(raw: string | undefined): number {
  if (!raw) return 0;
  const ms = Date.parse(raw);
  return Number.isFinite(ms) ? ms : 0;
}

function RankBadge({ rank }: { rank: TopRank }) {
  const style = TOP3_FRAME_STYLES[rank];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-num font-extrabold text-[11px] leading-tight shrink-0 ${style.badge}`}
    >
      {rank === 1 ? (
        <Crown className="w-3 h-3 shrink-0" />
      ) : (
        <Trophy className="w-3 h-3 shrink-0" />
      )}
      <span>{style.label}</span>
    </span>
  );
}

function SourceBadge({
  source,
  siteLang,
}: {
  source: 'discord' | 'web';
  siteLang: SiteLang;
}) {
  if (source === 'discord') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-indigo-400/35 bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold shrink-0">
        <MessageCircle className="w-3 h-3 shrink-0" />
        <span>Discord</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-emerald-400/35 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold shrink-0">
      <Globe className="w-3 h-3 shrink-0" />
      <span>{pickLang(siteLang, { th: 'หน้าเว็บ', en: 'Web', ja: 'Web', ko: '웹', zh: '网页' })}</span>
    </span>
  );
}

export function VoteWishPage() {
  const {
    siteLang,
    currentUser,
    wishes,
    discordRequestVotes,
    dailyQuotaLimit,
    dailyQuotaRemaining,
    projects,
    voteWish,
    voteDiscordRequest,
    adminSaveProject,
    adminDeleteWish,
    setWishModalOpen,
    openLoginInfo,
    openConfirm,
    setPage,
  } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) => pickLang(siteLang, values);
  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const [activeTab, setActiveTab] = useState<ActiveTab>('all');
  const [search, setSearch] = useState('');
  const [pageIdx, setPageIdx] = useState(0);
  const [promoteCandidate, setPromoteCandidate] = useState<PromoteCandidate | null>(null);
  const [announceCandidate, setAnnounceCandidate] = useState<DiscordAnnounceCandidate | null>(null);

  // Synced Discord Forum (# [request] · เสนอเกม) state
  const [dcItems, setDcItems] = useState<DiscordRequestItem[]>([]);
  const [dcTags, setDcTags] = useState<DiscordRequestTag[]>([]);
  const [dcLoading, setDcLoading] = useState(true);
  const [dcConfigured, setDcConfigured] = useState(true);
  const [dcError, setDcError] = useState<string | null>(null);
  const [dcActiveTag, setDcActiveTag] = useState<string>('all');
  const [revealedNsfw, setRevealedNsfw] = useState<Record<string, boolean>>({});

  const loadDiscordRequests = useCallback(async (force = false) => {
    setDcLoading(true);
    setDcError(null);
    const res = await fetchDiscordRequests({ forceRefresh: force });
    setDcConfigured(res.configured);
    if (res.ok) {
      setDcItems(res.items);
      setDcTags(res.tags);
    } else {
      if (res.items.length > 0) setDcItems(res.items);
      setDcError(res.error || 'unavailable');
    }
    setDcLoading(false);
  }, []);

  useEffect(() => {
    void loadDiscordRequests(false);
  }, [loadDiscordRequests]);

  const getDcTotalVotes = useCallback(
    (item: DiscordRequestItem) => (Number(item.reactionsCount) || 0) + (Number(discordRequestVotes[item.id]) || 0),
    [discordRequestVotes]
  );

  // Global Top 3 across eligible Discord posts (exclude dropped & translated)
  const dcTop3RankMap = useMemo(() => {
    const map = new Map<string, TopRank>();
    const eligible = dcItems
      .filter((item) => !isDcExcludedFromTop3(item) && getDcTotalVotes(item) > 0)
      .sort((a, b) => {
        const diff = getDcTotalVotes(b) - getDcTotalVotes(a);
        if (diff !== 0) return diff;
        const msgDiff = (b.messageCount || 0) - (a.messageCount || 0);
        if (msgDiff !== 0) return msgDiff;
        return (b.createdAt || '').localeCompare(a.createdAt || '');
      })
      .slice(0, 3);
    eligible.forEach((item, idx) => {
      map.set(item.id, (idx + 1) as TopRank);
    });
    return map;
  }, [dcItems, getDcTotalVotes]);

  const filteredDcItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = dcItems.filter((item) => {
      const matchTag =
        dcActiveTag === 'all' || item.tags.some((tag) => tag.name === dcActiveTag || tag.id === dcActiveTag);
      if (!matchTag) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.authorName.toLowerCase().includes(q) ||
        item.excerpt.toLowerCase().includes(q) ||
        item.tags.some((tag) => tag.name.toLowerCase().includes(q))
      );
    });

    return list.sort((a, b) => {
      if (dcActiveTag === 'all') {
        const aEx = isDcExcludedFromTop3(a) ? 1 : 0;
        const bEx = isDcExcludedFromTop3(b) ? 1 : 0;
        if (aEx !== bEx) return aEx - bEx;
      }
      const voteDiff = getDcTotalVotes(b) - getDcTotalVotes(a);
      if (voteDiff !== 0) return voteDiff;
      const msgDiff = (b.messageCount || 0) - (a.messageCount || 0);
      if (msgDiff !== 0) return msgDiff;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  }, [dcActiveTag, dcItems, getDcTotalVotes, search]);

  const handleOpenWishModal = () => {
    if (!currentUser) {
      openLoginInfo(
        t({
          th: '🔐 กรุณาเข้าสู่ระบบก่อนเสนอชื่อเกมขึ้น Wish Board ครับ',
          en: '🔐 Please sign in before submitting a game request to the Wish Board.',
          ja: '🔐 リクエストを投稿するには先にログインしてください。',
          ko: '🔐 위시보드에 게임을 요청하려면 먼저 로그인해 주세요.',
          zh: '🔐 提交求汉化游戏前请先登录。',
        })
      );
      return;
    }
    setWishModalOpen(true);
  };

  const handleConfirmDeleteWish = (wish: GameWishItem) => {
    openConfirm({
      title: t({
        th: 'ลบคำขอเกมออกจากกระดาน',
        en: 'Delete Game Request',
        ja: 'リクエストを削除',
        ko: '게임 요청 삭제',
        zh: '删除游戏请求',
      }),
      message: t({
        th: `ต้องการลบ "${wish.title}" (${formatNum(wish.votes || 0)} โหวต) ออกจากกระดานขอเกมหน้าเว็บใช่ไหม?\n\nโปรเจกต์ในหน้า Tracker และรายการเกมแปลแล้วจะไม่ถูกลบไปด้วยครับ`,
        en: `Remove "${wish.title}" (${formatNum(wish.votes || 0)} votes) from the web Wish Board?\n\nYour Tracker project and released games will NOT be deleted.`,
        ja: `「${wish.title}」（${formatNum(wish.votes || 0)} 票）をリクエストボードから削除しますか？\n\nトラッカーや公開済みプロジェクトは削除されません。`,
        ko: `"${wish.title}" (${formatNum(wish.votes || 0)}표) 항목을 웹 위시보드에서 삭제할까요?\n\n트래커의 프로젝트와 공개된 게임은 삭제되지 않습니다.`,
        zh: `确定将「${wish.title}」（${formatNum(wish.votes || 0)} 票）从网页求汉化榜单中移除吗？\n\n进度追踪中的项目与已发布游戏不会被删除。`,
      }),
      danger: true,
      confirmText: t({ th: 'ลบคำขอเกม', en: 'Delete', ja: '削除', ko: '삭제', zh: '删除' }),
      onConfirm: () => {
        void adminDeleteWish(wish.id);
      },
    });
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? wishes.filter((w) => w.title.toLowerCase().includes(q) || (w.note || '').toLowerCase().includes(q))
      : wishes;
    return [...list].sort((a, b) => (b.votes || 0) - (a.votes || 0) || (b.createdAt || 0) - (a.createdAt || 0));
  }, [search, wishes]);

  const top3 = useMemo(() => {
    const eligible = filtered.filter((w) => {
      const matched = findMatchingProject(w.title, projects);
      return !(matched && isProjectDoneStatus(matched.status));
    });
    return eligible.slice(0, 3);
  }, [filtered, projects]);

  const top3IdSet = useMemo(() => new Set(top3.map((w) => w.id)), [top3]);
  const rest = useMemo(() => filtered.filter((w) => !top3IdSet.has(w.id)), [filtered, top3IdSet]);
  const PER_PAGE = 9;
  const totalPages = Math.max(1, Math.ceil(rest.length / PER_PAGE));
  const pagedRest = rest.slice(pageIdx * PER_PAGE, pageIdx * PER_PAGE + PER_PAGE);

  // Unified list combining Discord + Web requests
  const allUnifiedEntries = useMemo<UnifiedRequestEntry[]>(() => {
    const dcEntries: UnifiedRequestEntry[] = dcItems.map((item) => {
      const matched = findMatchingProject(item.title, projects);
      const excluded = isDcExcludedFromTop3(item) || Boolean(matched && isProjectDoneStatus(matched.status));
      return {
        key: `dc_${item.id}`,
        source: 'discord',
        item,
        totalVotes: getDcTotalVotes(item),
        excluded,
        createdAtMs: parseIsoToMs(item.createdAt),
      };
    });

    const webEntries: UnifiedRequestEntry[] = wishes.map((wish) => {
      const matched = findMatchingProject(wish.title, projects);
      const excluded = Boolean(matched && isProjectDoneStatus(matched.status));
      return {
        key: `web_${wish.id}`,
        source: 'web',
        wish,
        totalVotes: Number(wish.votes) || 0,
        excluded,
        createdAtMs: Number(wish.createdAt) || 0,
      };
    });

    return [...dcEntries, ...webEntries];
  }, [dcItems, getDcTotalVotes, projects, wishes]);

  const combinedTop3RankMap = useMemo(() => {
    const map = new Map<string, TopRank>();
    const eligible = allUnifiedEntries
      .filter((entry) => !entry.excluded && entry.totalVotes > 0)
      .sort((a, b) => {
        const diff = b.totalVotes - a.totalVotes;
        if (diff !== 0) return diff;
        return b.createdAtMs - a.createdAtMs;
      })
      .slice(0, 3);
    eligible.forEach((entry, idx) => {
      map.set(entry.key, (idx + 1) as TopRank);
    });
    return map;
  }, [allUnifiedEntries]);

  const filteredUnifiedEntries = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? allUnifiedEntries.filter((entry) => {
          if (entry.source === 'discord') {
            const it = entry.item;
            return (
              it.title.toLowerCase().includes(q) ||
              it.authorName.toLowerCase().includes(q) ||
              it.excerpt.toLowerCase().includes(q) ||
              it.tags.some((tag) => tag.name.toLowerCase().includes(q))
            );
          }
          const w = entry.wish;
          return w.title.toLowerCase().includes(q) || (w.note || '').toLowerCase().includes(q);
        })
      : [...allUnifiedEntries];

    return list.sort((a, b) => {
      const aEx = a.excluded ? 1 : 0;
      const bEx = b.excluded ? 1 : 0;
      if (aEx !== bEx) return aEx - bEx;
      const voteDiff = b.totalVotes - a.totalVotes;
      if (voteDiff !== 0) return voteDiff;
      return b.createdAtMs - a.createdAtMs;
    });
  }, [allUnifiedEntries, search]);

  const renderDiscordCard = (
    item: DiscordRequestItem,
    topRank: TopRank | null,
    showSourceBadge: boolean
  ) => {
    const isBlurred = item.isNsfw && !revealedNsfw[item.id];
    const webVotes = Number(discordRequestVotes[item.id]) || 0;
    const totalVotes = (Number(item.reactionsCount) || 0) + webVotes;
    const rankStyle = topRank ? TOP3_FRAME_STYLES[topRank] : null;
    const matched = findMatchingProject(item.title, projects);
    const mMeta = matched ? PROJECT_STATUS_META[matched.status] || PROJECT_STATUS_META.translating : null;
    const isInProgress = Boolean(matched && !isProjectDoneStatus(matched.status));

    return (
      <article
        key={`dc_${item.id}`}
        className={`rounded-2xl bg-white dark:bg-[#111A2E] overflow-hidden flex flex-col min-w-0 transition-shadow ${
          rankStyle ? rankStyle.card : 'border border-slate-200 dark:border-slate-800'
        }`}
      >
        {item.imageUrl ? (
          <div className="aspect-[16/9] relative overflow-hidden bg-slate-900">
            <SmartImage
              src={item.imageUrl}
              alt={item.title}
              className={`w-full h-full object-cover transition-all duration-300 ${
                isBlurred ? 'blur-xl scale-110 brightness-50' : ''
              }`}
            />
            {topRank && (
              <div className="absolute top-2.5 left-2.5 z-10">
                <RankBadge rank={topRank} />
              </div>
            )}
            {isBlurred && (
              <button
                type="button"
                onClick={() => setRevealedNsfw((prev) => ({ ...prev, [item.id]: true }))}
                className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-slate-950/45 text-white cursor-pointer"
              >
                <EyeOff className="w-5 h-5 text-red-400" />
                <span className="px-2.5 py-0.5 rounded-full bg-red-600 text-[10px] font-bold">
                  NSFW 18+
                </span>
                <span className="text-[11px] font-medium opacity-90">
                  {t({ th: 'แตะเพื่อแสดงภาพ', en: 'Tap to reveal', ja: 'タップして表示', ko: '탭하여 보기', zh: '点击显示图片' })}
                </span>
              </button>
            )}
            {totalVotes > 0 && (
              <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/75 text-white text-[11px] font-num font-bold backdrop-blur-sm">
                <Flame className="w-3 h-3 text-amber-400" />
                <span>{formatNum(totalVotes)}</span>
              </span>
            )}
          </div>
        ) : null}

        <div className="p-4 flex-1 flex flex-col gap-2.5 min-w-0">
          {(showSourceBadge || (!item.imageUrl && topRank) || matched) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {!item.imageUrl && topRank && <RankBadge rank={topRank} />}
              {showSourceBadge && <SourceBadge source="discord" siteLang={siteLang} />}
              {matched && mMeta && (
                <button
                  type="button"
                  onClick={() => setPage('projects')}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer hover:opacity-90 max-w-full ${mMeta.badgeCls}`}
                >
                  {isActivelyWorkingStatus(matched.status) && (
                    <span className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${STATUS_DOT_COLORS[matched.status]}`} />
                  )}
                  <span className="truncate">
                    {isInProgress
                      ? t({
                          th: `กำลังดำเนินการอยู่ • ${getProjectStatusLabel(matched.status, mMeta.label, siteLang)} ${matched.progress}%`,
                          en: `In Progress • ${getProjectStatusLabel(matched.status, mMeta.label, siteLang)} ${matched.progress}%`,
                          ja: `進行中 • ${getProjectStatusLabel(matched.status, mMeta.label, siteLang)} ${matched.progress}%`,
                          ko: `진행 중 • ${getProjectStatusLabel(matched.status, mMeta.label, siteLang)} ${matched.progress}%`,
                          zh: `进行中 • ${getProjectStatusLabel(matched.status, mMeta.label, siteLang)} ${matched.progress}%`,
                        })
                      : getProjectStatusLabel(matched.status, mMeta.label, siteLang)}
                  </span>
                </button>
              )}
            </div>
          )}

          {item.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {item.tags.map((tag) => (
                <span
                  key={tag.id}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-semibold ${getDiscordTagBadgeClass(tag.category)}`}
                >
                  {tag.emoji && <span>{tag.emoji}</span>}
                  <span>{tag.name}</span>
                </span>
              ))}
            </div>
          )}

          <div className="space-y-1 min-w-0">
            <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white line-clamp-2 break-words">
              {item.title}
            </h3>
            <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              {item.authorAvatar ? (
                <img
                  src={item.authorAvatar}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-4 h-4 rounded-full object-cover shrink-0"
                />
              ) : (
                <User className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {t({ th: 'เสนอโดย', en: 'By', ja: '投稿:', ko: '요청:', zh: '推荐人：' })} {item.authorName}
              </span>
            </div>
            {item.excerpt && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                {item.excerpt}
              </p>
            )}
          </div>

          <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
              <div className="flex items-center gap-1 flex-wrap">
                {item.topReactions.length > 0 ? (
                  item.topReactions.map((r) => (
                    <span
                      key={r.emoji}
                      className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10.5px] font-num font-semibold text-slate-700 dark:text-slate-200"
                    >
                      <span>{r.emoji}</span>
                      <span>{formatNum(r.count)}</span>
                    </span>
                  ))
                ) : (
                  <span className="font-num">
                    Discord {formatNum(item.reactionsCount)}
                  </span>
                )}
              </div>
              <span className={`font-num text-[10.5px] shrink-0 ${rankStyle ? `font-bold ${rankStyle.voteText}` : 'text-slate-400'}`}>
                {t({
                  th: `รวม ${formatNum(totalVotes)} (DC ${formatNum(item.reactionsCount)} + เว็บ ${formatNum(webVotes)})`,
                  en: `Total ${formatNum(totalVotes)} (DC ${formatNum(item.reactionsCount)} + Web ${formatNum(webVotes)})`,
                  ja: `合計 ${formatNum(totalVotes)} (DC ${formatNum(item.reactionsCount)} + Web ${formatNum(webVotes)})`,
                  ko: `합계 ${formatNum(totalVotes)} (DC ${formatNum(item.reactionsCount)} + 웹 ${formatNum(webVotes)})`,
                  zh: `总计 ${formatNum(totalVotes)} (DC ${formatNum(item.reactionsCount)} + 网页 ${formatNum(webVotes)})`,
                })}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => void voteDiscordRequest(item.id, item.title)}
                className="flex-1 min-w-[120px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-600 dark:text-rose-300 text-xs font-semibold cursor-pointer transition-colors"
              >
                <Heart className="w-3.5 h-3.5 shrink-0" />
                <span>{t({ th: 'กดใจโหวต', en: 'Heart Vote', ja: '投票', ko: '하트 투표', zh: '点赞投票' })}</span>
                <span className="font-num font-bold">{formatNum(totalVotes)}</span>
              </button>
              {item.threadUrl && (
                <a
                  href={item.threadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/35 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold shrink-0"
                >
                  <span>{t({ th: 'เปิดใน Discord', en: 'Open Thread', ja: 'Discordで開く', ko: 'Discord에서 열기', zh: '在 Discord 中打开' })}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {isAdmin && (
              <div className="flex items-center gap-1.5">
                {matched && (isActivelyWorkingStatus(matched.status) || isProjectDoneStatus(matched.status)) ? (
                  <button
                    type="button"
                    onClick={() => setPage('projects')}
                    className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                      isProjectDoneStatus(matched.status)
                        ? 'border-amber-400/45 bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        : 'border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {isProjectDoneStatus(matched.status) ? (
                      <Trophy className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {isProjectDoneStatus(matched.status)
                        ? t({
                            th: 'แปลเสร็จแล้ว (ดูโปรเจกต์)',
                            en: 'Completed (View Project)',
                            ja: '翻訳完了（表示）',
                            ko: '번역 완료 (보기)',
                            zh: '已完结（查看项目）',
                          })
                        : t({
                            th: 'อยู่ใน Tracker แล้ว (ดูโปรเจกต์)',
                            en: 'Already in Tracker (View)',
                            ja: 'トラッカー登録済み（表示）',
                            ko: '트래커 등록됨 (보기)',
                            zh: '已在追踪列表（查看）',
                          })}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setPromoteCandidate({
                        source: 'discord',
                        title: item.title,
                        cover: item.imageUrl || '',
                        url: item.threadUrl || '',
                        genre: detectGenreFromDiscordTags(item.tags),
                        note: item.excerpt
                          ? `ย้ายจาก Discord: ${item.excerpt}`.slice(0, 500)
                          : `ย้ายจากโพสต์เสนอเกมใน Discord โดย ${item.authorName}`.slice(0, 500),
                      })
                    }
                    className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-dashed border-sky-500/45 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {t({
                        th: '+ ย้ายไปกำลังแปล',
                        en: '+ Move to Tracker',
                        ja: '+ 翻訳中へ追加',
                        ko: '+ 번역 중으로 이동',
                        zh: '+ 移至翻译中',
                      })}
                    </span>
                  </button>
                )}
                {!(matched && isProjectDoneStatus(matched.status)) && (
                  <button
                    type="button"
                    onClick={() =>
                      setAnnounceCandidate({
                        title: item.title,
                        status: matched?.status || 'translating',
                        progress: matched ? Math.max(0, Math.min(100, Math.round(Number(matched.progress) || 0))) : 0,
                        note: item.excerpt || `จากคำขอเกมใน Discord โดย ${item.authorName}`,
                        coverUrl: item.imageUrl || '',
                        linkUrl: item.threadUrl || '',
                        genre: detectGenreFromDiscordTags(item.tags),
                        defaultAnnounceType: 'next_project',
                      })
                    }
                    title={t({
                      th: 'ให้บอทประกาศเป็นโปรเจกต์ต่อไป',
                      en: 'Announce as Next Project',
                      ja: '次回プロジェクトとして告知',
                      ko: '다음 프로젝트로 공지',
                      zh: '设为下期项目并公告',
                    })}
                    aria-label={t({
                      th: 'ให้บอทประกาศเป็นโปรเจกต์ต่อไป',
                      en: 'Announce as Next Project',
                      ja: '次回プロジェクトとして告知',
                      ko: '다음 프로젝트로 공지',
                      zh: '设为下期项目并公告',
                    })}
                    className="p-1.5 rounded-lg border border-violet-500/35 bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-300 cursor-pointer shrink-0 transition-colors"
                  >
                    <Megaphone className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </article>
    );
  };

  const renderWebFullCard = (
    w: GameWishItem,
    topRank: TopRank | null,
    showSourceBadge: boolean
  ) => {
    const rankStyle = topRank ? TOP3_FRAME_STYLES[topRank] : null;
    const matched = findMatchingProject(w.title, projects);
    const mMeta = matched ? PROJECT_STATUS_META[matched.status] || PROJECT_STATUS_META.translating : null;
    const isInProgress = Boolean(matched && !isProjectDoneStatus(matched.status));
    const safeUrl = sanitizeSafeHref(w.url);

    return (
      <article
        key={`web_${w.id}`}
        className={`rounded-2xl bg-white dark:bg-[#111A2E] overflow-hidden flex flex-col min-w-0 transition-shadow ${
          rankStyle ? rankStyle.card : 'border border-slate-200 dark:border-slate-800'
        }`}
      >
        <div className="aspect-[16/9] relative overflow-hidden bg-slate-900">
          <SmartImage src={w.cover} alt={w.title} className="w-full h-full object-cover" />
          {topRank && (
            <div className="absolute top-2.5 left-2.5 z-10">
              <RankBadge rank={topRank} />
            </div>
          )}
          {w.votes > 0 && (
            <span className="absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-950/75 text-white text-[11px] font-num font-bold backdrop-blur-sm">
              <Flame className="w-3 h-3 text-amber-400" />
              <span>{formatNum(w.votes)}</span>
            </span>
          )}
        </div>

        <div className="p-4 flex-1 flex flex-col gap-2.5 min-w-0">
          {(showSourceBadge || matched || w.genre) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {showSourceBadge && <SourceBadge source="web" siteLang={siteLang} />}
              {w.genre && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/70 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                  {w.genre}
                </span>
              )}
              {matched && mMeta && (
                <button
                  type="button"
                  onClick={() => setPage('projects')}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold cursor-pointer hover:opacity-90 max-w-full ${mMeta.badgeCls}`}
                >
                  {isActivelyWorkingStatus(matched.status) && (
                    <span className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${STATUS_DOT_COLORS[matched.status]}`} />
                  )}
                  <span className="truncate">
                    {isInProgress
                      ? t({
                          th: `กำลังดำเนินการอยู่ • ${getProjectStatusLabel(matched.status, mMeta.label, siteLang)} ${matched.progress}%`,
                          en: `In Progress • ${getProjectStatusLabel(matched.status, mMeta.label, siteLang)} ${matched.progress}%`,
                          ja: `進行中 • ${getProjectStatusLabel(matched.status, mMeta.label, siteLang)} ${matched.progress}%`,
                          ko: `진행 중 • ${getProjectStatusLabel(matched.status, mMeta.label, siteLang)} ${matched.progress}%`,
                          zh: `进行中 • ${getProjectStatusLabel(matched.status, mMeta.label, siteLang)} ${matched.progress}%`,
                        })
                      : getProjectStatusLabel(matched.status, mMeta.label, siteLang)}
                  </span>
                </button>
              )}
            </div>
          )}

          <div className="space-y-1 min-w-0">
            <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white line-clamp-2 break-words">
              {w.title}
            </h3>
            {w.byName && (
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <User className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {t({ th: 'เสนอโดย', en: 'By', ja: '投稿:', ko: '요청:', zh: '推荐人：' })} {w.byName}
                </span>
              </div>
            )}
            {w.note && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                {w.note}
              </p>
            )}
          </div>

          <div className="mt-auto pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`font-num font-bold text-xs sm:text-sm ${rankStyle ? rankStyle.voteText : 'text-amber-600 dark:text-amber-400'}`}>
                {formatNum(w.votes)} {t({ th: 'โหวต', en: 'votes', ja: '票', ko: '표', zh: '票' })}
              </span>
              <div className="flex items-center gap-1.5">
                {safeUrl && (
                  <a
                    href={safeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 sm:p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                    title={w.hostLabel || t({ th: 'เปิดลิงก์', en: 'Open link', ja: 'リンクを開く', ko: '링크 열기', zh: '打开链接' })}
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => voteWish(w.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                >
                  <Flame className="w-3.5 h-3.5 shrink-0" />
                  <span>{t({ th: 'โหวต +1', en: 'Vote +1', ja: '投票 +1', ko: '투표 +1', zh: '投票 +1' })}</span>
                </button>
              </div>
            </div>

            {isAdmin && (
              <div className="flex items-center gap-1.5">
                {matched && (isActivelyWorkingStatus(matched.status) || isProjectDoneStatus(matched.status)) ? (
                  <button
                    type="button"
                    onClick={() => setPage('projects')}
                    className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                      isProjectDoneStatus(matched.status)
                        ? 'border-amber-400/45 bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                        : 'border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    }`}
                  >
                    {isProjectDoneStatus(matched.status) ? (
                      <Trophy className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {isProjectDoneStatus(matched.status)
                        ? t({
                            th: 'แปลเสร็จแล้ว (ดูโปรเจกต์)',
                            en: 'Completed (View Project)',
                            ja: '翻訳完了（表示）',
                            ko: '번역 완료 (보기)',
                            zh: '已完结（查看项目）',
                          })
                        : t({
                            th: 'อยู่ใน Tracker แล้ว (ดูโปรเจกต์)',
                            en: 'Already in Tracker (View)',
                            ja: 'トラッカー登録済み（表示）',
                            ko: '트래커 등록됨 (보기)',
                            zh: '已在追踪列表（查看）',
                          })}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      setPromoteCandidate({
                        source: 'web',
                        title: w.title,
                        cover: w.cover || '',
                        url: w.url || '',
                        genre: w.genre || 'VN',
                        note: w.note
                          ? `ย้ายจากกระดานขอเกมบนเว็บ: ${w.note}`.slice(0, 500)
                          : 'ย้ายจากกระดานขอเกมบนเว็บ',
                      })
                    }
                    className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-dashed border-sky-500/45 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">
                      {t({
                        th: '+ ย้ายไปกำลังแปล',
                        en: '+ Move to Tracker',
                        ja: '+ 翻訳中へ追加',
                        ko: '+ 번역 중으로 이동',
                        zh: '+ 移至翻译中',
                      })}
                    </span>
                  </button>
                )}
                {!(matched && isProjectDoneStatus(matched.status)) && (
                  <button
                    type="button"
                    onClick={() =>
                      setAnnounceCandidate({
                        title: w.title,
                        status: matched?.status || 'translating',
                        progress: matched ? Math.max(0, Math.min(100, Math.round(Number(matched.progress) || 0))) : 0,
                        note: w.note || '',
                        coverUrl: w.cover || '',
                        linkUrl: w.url || '',
                        genre: w.genre || 'VN',
                        defaultAnnounceType: 'next_project',
                      })
                    }
                    title={t({
                      th: 'ให้บอทประกาศเป็นโปรเจกต์ต่อไป',
                      en: 'Announce as Next Project',
                      ja: '次回プロジェクトとして告知',
                      ko: '다음 프로젝트로 공지',
                      zh: '设为下期项目并公告',
                    })}
                    aria-label={t({
                      th: 'ให้บอทประกาศเป็นโปรเจกต์ต่อไป',
                      en: 'Announce as Next Project',
                      ja: '次回プロジェクトとして告知',
                      ko: '다음 프로젝트로 공지',
                      zh: '设为下期项目并公告',
                    })}
                    className="p-1.5 rounded-lg border border-violet-500/35 bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-300 cursor-pointer shrink-0 transition-colors"
                  >
                    <Megaphone className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleConfirmDeleteWish(w)}
                  title={t({ th: 'ลบคำขอเกมออกจากกระดาน', en: 'Delete request', ja: '削除', ko: '요청 삭제', zh: '删除请求' })}
                  aria-label={t({ th: 'ลบคำขอเกมออกจากกระดาน', en: 'Delete request', ja: '削除', ko: '요청 삭제', zh: '删除请求' })}
                  className="p-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 cursor-pointer shrink-0 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>COMMUNITY WISH BOARD</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            {t({ th: 'กระดานขอเกม & โหวตเกมอยากเล่น', en: 'Game Request & Vote Board', ja: 'ゲームリクエスト・投票ボード', ko: '게임 요청 & 투표 보드', zh: '求汉化与投票榜单' })}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t({
              th: 'ร่วมโหวตดันเกมที่อยากให้ทีมแปลภาษาไทยได้ฟรี (ต้องเข้าสู่ระบบก่อนโหวต)',
              en: 'Vote for games you want translated into Thai for free (sign-in required).',
              ja: 'タイ語翻訳してほしいゲームに無料で投票できます（ログイン必須）。',
              ko: '번역을 원하는 게임에 무료로 투표할 수 있습니다 (로그인 필요).',
              zh: '为您希望汉化的游戏免费投票吧（需先登录）。',
            })}
          </p>
          <div className="mt-3 inline-flex flex-wrap items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs font-semibold text-rose-700 dark:text-rose-300">
            <Heart className="w-3.5 h-3.5 shrink-0" />
            <span>
              {currentUser
                ? t({
                    th: `เหลือสิทธิ์วันนี้ ${dailyQuotaRemaining}/${dailyQuotaLimit} ครั้ง`,
                    en: `${dailyQuotaRemaining}/${dailyQuotaLimit} votes & hearts left today`,
                    ja: `本日の残り回数 ${dailyQuotaRemaining}/${dailyQuotaLimit}`,
                    ko: `오늘 남은 횟수 ${dailyQuotaRemaining}/${dailyQuotaLimit}회`,
                    zh: `今日剩余次数 ${dailyQuotaRemaining}/${dailyQuotaLimit}`,
                  })
                : t({
                    th: `โหวตและส่งหัวใจได้วันละ ${dailyQuotaLimit} ครั้ง (เข้าสู่ระบบเพื่อใช้งาน)`,
                    en: `${dailyQuotaLimit} votes & hearts per day (sign in to use)`,
                    ja: `1日${dailyQuotaLimit}回まで投票・ハート送信可能（要ログイン）`,
                    ko: `하루 최대 ${dailyQuotaLimit}회 투표·하트 가능 (로그인 후 이용)`,
                    zh: `每日共可投票/送心 ${dailyQuotaLimit} 次（登录后可用）`,
                  })}
            </span>
            <span className="text-[11px] font-normal opacity-80">
              • {t({ th: 'รีเซ็ตเที่ยงคืน UTC+7', en: 'Resets midnight UTC+7', ja: 'UTC+7 0時リセット', ko: '매일 자정 초기화 (UTC+7)', zh: '每日零点重置 (UTC+7)' })}
            </span>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPageIdx(0);
              }}
              placeholder={t({ th: 'ค้นหาชื่อเกม...', en: 'Search games...', ja: 'ゲームを検索...', ko: '게임 검색...', zh: '搜索游戏...' })}
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs w-full sm:w-52 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
          <button
            type="button"
            onClick={handleOpenWishModal}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t({ th: 'ขอเกมใหม่', en: 'Request Game', ja: '新規リクエスト', ko: '게임 요청', zh: '求汉化' })}</span>
          </button>
        </div>
      </section>

      {/* Top Tab Switcher: All / Discord / Web */}
      <div className="grid grid-cols-3 gap-1 sm:gap-2 p-1 sm:p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E]">
        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`flex items-center justify-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-2 sm:py-2.5 rounded-xl text-[10.5px] sm:text-sm font-bold transition-colors cursor-pointer min-w-0 ${
            activeTab === 'all'
              ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <LayoutGrid className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden min-[400px]:inline" />
          <span className="truncate">{t({ th: 'ทั้งหมด', en: 'All', ja: 'すべて', ko: '전체', zh: '全部' })}</span>
          <span
            className={`px-1 sm:px-1.5 py-0.5 rounded-md text-[9.5px] sm:text-[10px] font-num shrink-0 ${
              activeTab === 'all'
                ? 'bg-white/20 text-white dark:bg-slate-950/15 dark:text-slate-950'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            {allUnifiedEntries.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('discord')}
          className={`flex items-center justify-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-2 sm:py-2.5 rounded-xl text-[10.5px] sm:text-sm font-bold transition-colors cursor-pointer min-w-0 ${
            activeTab === 'discord'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <MessageCircle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden min-[400px]:inline" />
          <span className="truncate">{t({ th: 'จาก Discord', en: 'Discord', ja: 'Discord', ko: 'Discord', zh: 'Discord' })}</span>
          <span
            className={`px-1 sm:px-1.5 py-0.5 rounded-md text-[9.5px] sm:text-[10px] font-num shrink-0 ${
              activeTab === 'discord' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            {dcItems.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('web')}
          className={`flex items-center justify-center gap-1 sm:gap-2 px-1.5 sm:px-3 py-2 sm:py-2.5 rounded-xl text-[10.5px] sm:text-sm font-bold transition-colors cursor-pointer min-w-0 ${
            activeTab === 'web'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden min-[400px]:inline" />
          <span className="truncate">{t({ th: 'จากหน้าเว็บ', en: 'Web', ja: 'Web', ko: '웹', zh: '网页' })}</span>
          <span
            className={`px-1 sm:px-1.5 py-0.5 rounded-md text-[9.5px] sm:text-[10px] font-num shrink-0 ${
              activeTab === 'web' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            {wishes.length}
          </span>
        </button>
      </div>

      {/* Unified Tab: Combined Discord + Web Requests */}
      {activeTab === 'all' && (
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-amber-600 dark:text-amber-400">
                <Trophy className="w-3.5 h-3.5" />
                <span>{t({ th: 'รวมอันดับทั้งหมด • DISCORD + หน้าเว็บ', en: 'COMBINED RANKING • DISCORD + WEB', ja: '総合ランキング • DISCORD + WEB', ko: '통합 랭킹 • DISCORD + 웹', zh: '综合排行 • DISCORD + 网页' })}</span>
              </div>
              <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
                {t({
                  th: `คำขอเกมทั้งหมด (${filteredUnifiedEntries.length})`,
                  en: `All Game Requests (${filteredUnifiedEntries.length})`,
                  ja: `すべてのゲームリクエスト (${filteredUnifiedEntries.length})`,
                  ko: `전체 게임 요청 (${filteredUnifiedEntries.length})`,
                  zh: `全部游戏请求 (${filteredUnifiedEntries.length})`,
                })}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={dcLoading}
                onClick={() => void loadDiscordRequests(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${dcLoading ? 'animate-spin' : ''}`} />
                <span>{t({ th: 'อัปเดตล่าสุด', en: 'Refresh', ja: '更新', ko: '새로고침', zh: '刷新' })}</span>
              </button>
              <a
                href={OFFICIAL_LINKS.discord}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>{t({ th: 'ไปห้องเสนอเกม', en: 'Open Discord Forum', ja: 'Discordで開く', ko: 'Discord 포럼 열기', zh: '前往 Discord 讨论区' })}</span>
              </a>
            </div>
          </div>

          {dcLoading && dcItems.length === 0 && wishes.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[0, 1, 2].map((idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden animate-pulse"
                >
                  <div className="aspect-[16/9] bg-slate-200 dark:bg-slate-800" />
                  <div className="p-4 space-y-2">
                    <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                    <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                  </div>
                </div>
              ))}
            </div>
          ) : filteredUnifiedEntries.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {search.trim()
                  ? t({
                      th: 'ไม่พบคำขอเกมที่ตรงกับคำค้นหา',
                      en: 'No game requests match your search.',
                      ja: '検索に一致するリクエストは見つかりませんでした。',
                      ko: '검색어와 일치하는 게임 요청이 없습니다.',
                      zh: '未找到符合搜索条件的游戏请求。',
                    })
                  : t({
                      th: 'ยังไม่มีคำขอเกมในขณะนี้ กดปุ่มด้านล่างเพื่อเสนอเกมแรกเลย!',
                      en: 'No game requests yet. Click below to suggest the first one!',
                      ja: 'まだリクエストはありません。下のボタンから最初の作品を投稿しよう！',
                      ko: '아직 등록된 게임 요청이 없습니다. 아래 버튼으로 첫 요청을 올려보세요!',
                      zh: '暂无游戏请求，点击下方按钮提交第一个吧！',
                    })}
              </p>
              {!search.trim() && (
                <button
                  type="button"
                  onClick={handleOpenWishModal}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
                >
                  {t({ th: '+ ขอเกมแรก', en: '+ Request First Game', ja: '+ 最初の作品を投稿', ko: '+ 첫 게임 요청하기', zh: '+ 提交首个请求' })}
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredUnifiedEntries.map((entry) => {
                const topRank = combinedTop3RankMap.get(entry.key) || null;
                if (entry.source === 'discord') {
                  return renderDiscordCard(entry.item, topRank, true);
                }
                return renderWebFullCard(entry.wish, topRank, true);
              })}
            </div>
          )}
        </section>
      )}

      {/* Synced Discord Forum: # [request] · เสนอเกม */}
      {activeTab === 'discord' && (
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-indigo-600 dark:text-indigo-400">
              <MessageCircle className="w-3.5 h-3.5" />
              <span>
                {t({
                  th: 'DISCORD FORUM SYNC • # [request] · เสนอเกม',
                  en: 'DISCORD FORUM SYNC • # [request]',
                  ja: 'DISCORD FORUM SYNC • # [request]',
                  ko: 'DISCORD 포럼 동기화 • # [request]',
                  zh: 'DISCORD 讨论区同步 • # [request]',
                })}
              </span>
            </div>
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              {t({
                th: `โพสต์เสนอเกมจาก Discord (${filteredDcItems.length})`,
                en: `Discord Game Requests (${filteredDcItems.length})`,
                ja: `Discord ゲームリクエスト (${filteredDcItems.length})`,
                ko: `Discord 게임 요청 (${filteredDcItems.length})`,
                zh: `Discord 游戏请求 (${filteredDcItems.length})`,
              })}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={dcLoading}
              onClick={() => void loadDiscordRequests(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${dcLoading ? 'animate-spin' : ''}`} />
              <span>{t({ th: 'อัปเดตล่าสุด', en: 'Refresh', ja: '更新', ko: '새로고침', zh: '刷新' })}</span>
            </button>
            <a
              href={OFFICIAL_LINKS.discord}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{t({ th: 'ไปห้องเสนอเกม', en: 'Open Discord Forum', ja: 'Discordで開く', ko: 'Discord 포럼 열기', zh: '前往 Discord 讨论区' })}</span>
            </a>
          </div>
        </div>

        {/* Tag Filter Chips */}
        {dcTags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setDcActiveTag('all')}
              className={`px-3 py-1 rounded-full border text-[11px] font-semibold cursor-pointer transition-colors ${
                dcActiveTag === 'all'
                  ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-slate-900 dark:border-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] text-slate-600 dark:text-slate-300 hover:border-slate-400'
              }`}
            >
              {t({ th: 'ทั้งหมด', en: 'All', ja: 'すべて', ko: '전체', zh: '全部' })} ({dcItems.length})
            </button>
            {dcTags.map((tag) => {
              const active = dcActiveTag === tag.id || dcActiveTag === tag.name;
              const badgeCls = getDiscordTagBadgeClass(tag.category);
              const count = dcItems.filter((it) => it.tags.some((tg) => tg.id === tag.id)).length;
              return (
                <button
                  key={tag.id}
                  type="button"
                  onClick={() => setDcActiveTag(active ? 'all' : tag.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] font-semibold cursor-pointer transition-all ${badgeCls} ${
                    active ? 'ring-2 ring-offset-1 ring-indigo-500/60 dark:ring-offset-slate-950' : 'opacity-85 hover:opacity-100'
                  }`}
                >
                  {tag.emoji && <span>{tag.emoji}</span>}
                  <span>{tag.name}</span>
                  <span className="opacity-70 font-num">({count})</span>
                </button>
              );
            })}
          </div>
        )}

        {dcLoading && dcItems.length === 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/9] bg-slate-200 dark:bg-slate-800" />
                <div className="p-4 space-y-2">
                  <div className="h-4 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
                  <div className="h-3 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
                </div>
              </div>
            ))}
          </div>
        ) : !dcConfigured ? (
          <div className="rounded-2xl border border-dashed border-indigo-400/45 bg-indigo-500/5 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                {t({
                  th: 'ยังไม่ได้ตั้งค่า DISCORD_BOT_TOKEN ใน Cloudflare Pages',
                  en: 'DISCORD_BOT_TOKEN is not configured yet on Cloudflare Pages',
                  ja: 'Cloudflare Pages に DISCORD_BOT_TOKEN が未設定です',
                  ko: 'Cloudflare Pages에 DISCORD_BOT_TOKEN이 아직 설정되지 않았습니다',
                  zh: 'Cloudflare Pages 尚未配置 DISCORD_BOT_TOKEN',
                })}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t({
                  th: 'เพิ่ม Environment Variable ชื่อ DISCORD_BOT_TOKEN (Secret) เพื่อซิงก์โพสต์จากห้อง # [request] · เสนอเกม อัตโนมัติ (แคช 10 นาที)',
                  en: 'Add the DISCORD_BOT_TOKEN secret to automatically sync posts from the Discord request forum (cached 10 min).',
                  ja: 'DISCORD_BOT_TOKEN シークレットを追加すると Discord フォーラムの投稿を自動同期できます（10分キャッシュ）。',
                  ko: 'DISCORD_BOT_TOKEN 시크릿 환경 변수를 추가하면 Discord 요청 포럼 글을 자동 동기화할 수 있습니다 (10분 캐시).',
                  zh: '添加 DISCORD_BOT_TOKEN 密钥环境变量即可自动同步 Discord 求汉化讨论区帖子（缓存 10 分钟）。',
                })}
              </p>
            </div>
            <a
              href={OFFICIAL_LINKS.discord}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>{t({ th: 'เปิดดูบน Discord', en: 'View on Discord', ja: 'Discordで見る', ko: 'Discord에서 보기', zh: '在 Discord 查看' })}</span>
            </a>
          </div>
        ) : dcError && dcItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-amber-400/50 bg-amber-500/5 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-amber-800 dark:text-amber-200">
              {t({
                th: 'ดึงข้อมูลจากห้องเสนอเกม Discord ไม่สำเร็จในขณะนี้ กรุณาลองกดรีเฟรชหรือเข้าไปดูใน Discord โดยตรงครับ',
                en: 'Could not load posts from the Discord request forum right now. Please retry or check Discord directly.',
                ja: 'Discord フォーラムからデータを取得できませんでした。再試行するか Discord を直接ご確認ください。',
                ko: '현재 Discord 요청 포럼 글을 불러오지 못했습니다. 다시 시도하거나 Discord에서 직접 확인해 주세요.',
                zh: '暂时无法加载 Discord 求汉化讨论区帖子，请点击重试或直接前往 Discord 查看。',
              })}
            </p>
            <button
              type="button"
              onClick={() => void loadDiscordRequests(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t({ th: 'ลองใหม่', en: 'Retry', ja: '再試行', ko: '다시 시도', zh: '重试' })}</span>
            </button>
          </div>
        ) : filteredDcItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            {t({
              th: 'ไม่พบโพสต์เสนอเกมที่ตรงกับตัวกรองหรือคำค้นหา',
              en: 'No Discord requests match your current filter or search.',
              ja: '条件に一致するリクエストは見つかりませんでした。',
              ko: '현재 필터나 검색어와 일치하는 Discord 요청이 없습니다.',
              zh: '未找到符合当前筛选或搜索条件的 Discord 请求。',
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDcItems.map((item) =>
              renderDiscordCard(item, dcTop3RankMap.get(item.id) || null, false)
            )}
          </div>
        )}
      </section>
      )}

      {activeTab === 'web' && (
      <>
      {top3.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-500" />
            <span>{t({ th: 'Top 3 เกมคะแนนสูงสุด', en: 'Top 3 Most Requested', ja: 'Top 3 人気リクエスト', ko: 'Top 3 인기 요청 게임', zh: 'Top 3 热门求汉化游戏' })}</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {top3.map((w, i) => {
              const rank = (i + 1) as TopRank;
              const rankStyle = TOP3_FRAME_STYLES[rank];
              const matched = findMatchingProject(w.title, projects);
              const mMeta = matched ? PROJECT_STATUS_META[matched.status] || PROJECT_STATUS_META.translating : null;
              const isInProgress = Boolean(matched && !isProjectDoneStatus(matched.status));
              return (
              <div
                key={w.id}
                className={`rounded-2xl bg-white dark:bg-[#111A2E] overflow-hidden flex flex-col min-w-0 transition-shadow ${rankStyle.card}`}
              >
                <div className="aspect-[16/9] relative overflow-hidden bg-slate-900">
                  <SmartImage src={w.cover} alt={w.title} className="w-full h-full object-cover" />
                  <div className="absolute top-2.5 left-2.5 z-10">
                    <RankBadge rank={rank} />
                  </div>
                  {matched && mMeta && (
                    <button
                      type="button"
                      onClick={() => setPage('projects')}
                      className={`absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold backdrop-blur-sm bg-white/90 dark:bg-slate-950/85 cursor-pointer hover:opacity-90 max-w-[65%] ${mMeta.badgeCls}`}
                    >
                      {isActivelyWorkingStatus(matched.status) && (
                        <span className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${STATUS_DOT_COLORS[matched.status]}`} />
                      )}
                      <span className="truncate">
                        {isInProgress
                          ? t({
                              th: `กำลังดำเนินการอยู่ ${matched.progress}%`,
                              en: `In Progress ${matched.progress}%`,
                              ja: `進行中 ${matched.progress}%`,
                              ko: `진행 중 ${matched.progress}%`,
                              zh: `进行中 ${matched.progress}%`,
                            })
                          : getProjectStatusLabel(matched.status, mMeta.label, siteLang)}
                      </span>
                    </button>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col gap-2 min-w-0">
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white break-words">{w.title}</h3>
                  {w.note && <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">{w.note}</p>}
                  <div className="mt-auto pt-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className={`font-num font-bold text-sm ${rankStyle.voteText}`}>
                        {formatNum(w.votes)} {t({ th: 'โหวต', en: 'votes', ja: '票', ko: '표', zh: '票' })}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {sanitizeSafeHref(w.url) && (
                          <a
                            href={sanitizeSafeHref(w.url)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                            title={w.hostLabel || t({ th: 'เปิดลิงก์', en: 'Open link', ja: 'リンクを開く', ko: '링크 열기', zh: '打开链接' })}
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => voteWish(w.id)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Flame className="w-3.5 h-3.5" />
                          <span>{t({ th: 'โหวต +1', en: 'Vote +1', ja: '投票 +1', ko: '투표 +1', zh: '投票 +1' })}</span>
                        </button>
                      </div>
                    </div>

                    {isAdmin && (
                      <div className="flex items-center gap-1.5">
                        {matched && (isActivelyWorkingStatus(matched.status) || isProjectDoneStatus(matched.status)) ? (
                          <button
                            type="button"
                            onClick={() => setPage('projects')}
                            className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                              isProjectDoneStatus(matched.status)
                                ? 'border-amber-400/45 bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                                : 'border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {isProjectDoneStatus(matched.status) ? (
                              <Trophy className="w-3.5 h-3.5 shrink-0" />
                            ) : (
                              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            )}
                            <span className="truncate">
                              {isProjectDoneStatus(matched.status)
                                ? t({
                                    th: 'แปลเสร็จแล้ว (ดูโปรเจกต์)',
                                    en: 'Completed (View Project)',
                                    ja: '翻訳完了（表示）',
                                    ko: '번역 완료 (보기)',
                                    zh: '已完结（查看项目）',
                                  })
                                : t({
                                    th: 'อยู่ใน Tracker แล้ว (ดูโปรเจกต์)',
                                    en: 'Already in Tracker (View)',
                                    ja: 'トラッカー登録済み（表示）',
                                    ko: '트래커 등록됨 (보기)',
                                    zh: '已在追踪列表（查看）',
                                  })}
                            </span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              setPromoteCandidate({
                                source: 'web',
                                title: w.title,
                                cover: w.cover || '',
                                url: w.url || '',
                                genre: w.genre || 'VN',
                                note: w.note
                                  ? `ย้ายจากกระดานขอเกมบนเว็บ: ${w.note}`.slice(0, 500)
                                  : 'ย้ายจากกระดานขอเกมบนเว็บ',
                              })
                            }
                            className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-dashed border-sky-500/45 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-[11px] font-bold cursor-pointer transition-colors"
                          >
                            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">
                              {t({
                                th: '+ ย้ายไปกำลังแปล',
                                en: '+ Move to Tracker',
                                ja: '+ 翻訳中へ追加',
                                ko: '+ 번역 중으로 이동',
                                zh: '+ 移至翻译中',
                              })}
                            </span>
                          </button>
                        )}
                        {!(matched && isProjectDoneStatus(matched.status)) && (
                          <button
                            type="button"
                            onClick={() =>
                              setAnnounceCandidate({
                                title: w.title,
                                status: matched?.status || 'translating',
                                progress: matched ? Math.max(0, Math.min(100, Math.round(Number(matched.progress) || 0))) : 0,
                                note: w.note || '',
                                coverUrl: w.cover || '',
                                linkUrl: w.url || '',
                                genre: w.genre || 'VN',
                                defaultAnnounceType: 'next_project',
                              })
                            }
                            title={t({
                              th: 'ให้บอทประกาศเป็นโปรเจกต์ต่อไป',
                              en: 'Announce as Next Project',
                              ja: '次回プロジェクトとして告知',
                              ko: '다음 프로젝트로 공지',
                              zh: '设为下期项目并公告',
                            })}
                            aria-label={t({
                              th: 'ให้บอทประกาศเป็นโปรเจกต์ต่อไป',
                              en: 'Announce as Next Project',
                              ja: '次回プロジェクトとして告知',
                              ko: '다음 프로젝트로 공지',
                              zh: '设为下期项目并公告',
                            })}
                            className="p-1.5 rounded-lg border border-violet-500/35 bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-300 cursor-pointer shrink-0 transition-colors"
                          >
                            <Megaphone className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleConfirmDeleteWish(w)}
                          title={t({ th: 'ลบคำขอเกมออกจากกระดาน', en: 'Delete request', ja: '削除', ko: '요청 삭제', zh: '删除请求' })}
                          aria-label={t({ th: 'ลบคำขอเกมออกจากกระดาน', en: 'Delete request', ja: '削除', ko: '요청 삭제', zh: '删除请求' })}
                          className="p-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 cursor-pointer shrink-0 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            {t({
              th: `รายชื่อเกมที่ขอทั้งหมด (${rest.length})`,
              en: `All Requested Games (${rest.length})`,
              ja: `その他のリクエスト一覧 (${rest.length})`,
              ko: `기타 요청 게임 목록 (${rest.length})`,
              zh: `其余求汉化游戏 (${rest.length})`,
            })}
          </h2>
          {totalPages > 1 && (
            <span className="font-num text-xs text-slate-500">
              {t({ th: 'หน้า', en: 'Page', ja: 'ページ', ko: '페이지', zh: '页' })} {pageIdx + 1} / {totalPages}
            </span>
          )}
        </div>

        {wishes.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center space-y-3">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t({
                th: 'ยังไม่มีคำขอเกมในกระดาน กดปุ่มด้านล่างเพื่อเสนอเกมแรกเลย!',
                en: 'No game requests yet. Click below to suggest the first one!',
                ja: 'まだリクエストはありません。下のボタンから最初の作品を投稿しよう！',
                ko: '아직 등록된 게임 요청이 없습니다. 아래 버튼으로 첫 요청을 올려보세요!',
                zh: '暂无游戏请求，点击下方按钮提交第一个吧！',
              })}
            </p>
            <button
              type="button"
              onClick={handleOpenWishModal}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              {t({ th: '+ ขอเกมแรก', en: '+ Request First Game', ja: '+ 最初の作品を投稿', ko: '+ 첫 게임 요청하기', zh: '+ 提交首个请求' })}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {pagedRest.map((w, i) => {
              const matched = findMatchingProject(w.title, projects);
              const mMeta = matched ? PROJECT_STATUS_META[matched.status] || PROJECT_STATUS_META.translating : null;
              const isInProgress = Boolean(matched && !isProjectDoneStatus(matched.status));
              return (
                <div
                  key={w.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-3.5 flex flex-col gap-2.5 min-w-0"
                >
                  <div className="flex gap-3 items-center min-w-0">
                    <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0 bg-slate-900">
                      <SmartImage src={w.cover} alt={w.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                        <span className="text-[11px] font-num text-slate-400 shrink-0">#{top3.length + pageIdx * PER_PAGE + i + 1}</span>
                        {matched && mMeta && (
                          <button
                            type="button"
                            onClick={() => setPage('projects')}
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] font-bold max-w-full cursor-pointer ${mMeta.badgeCls}`}
                          >
                            {isActivelyWorkingStatus(matched.status) && (
                              <span className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${STATUS_DOT_COLORS[matched.status]}`} />
                            )}
                            <span className="truncate">
                              {isInProgress
                                ? t({
                                    th: 'กำลังดำเนินการอยู่',
                                    en: 'In Progress',
                                    ja: '進行中',
                                    ko: '진행 중',
                                    zh: '进行中',
                                  })
                                : getProjectStatusLabel(matched.status, mMeta.label, siteLang)}
                            </span>
                          </button>
                        )}
                      </div>
                      <div className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate mt-0.5">
                        {w.title}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-1.5">
                        <span className="font-num text-xs font-bold text-amber-600 dark:text-amber-400">
                          {formatNum(w.votes)} {t({ th: 'โหวต', en: 'votes', ja: '票', ko: '표', zh: '票' })}
                        </span>
                        <button
                          type="button"
                          onClick={() => voteWish(w.id)}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 text-[11px] font-semibold cursor-pointer shrink-0"
                        >
                          {t({ th: 'โหวต +1', en: 'Vote +1', ja: '投票 +1', ko: '투표 +1', zh: '投票 +1' })}
                        </button>
                      </div>
                    </div>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1.5">
                      {matched && (isActivelyWorkingStatus(matched.status) || isProjectDoneStatus(matched.status)) ? (
                        <button
                          type="button"
                          onClick={() => setPage('projects')}
                          className={`flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer transition-colors ${
                            isProjectDoneStatus(matched.status)
                              ? 'border-amber-400/45 bg-amber-500/12 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300'
                              : 'border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {isProjectDoneStatus(matched.status) ? (
                            <Trophy className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span className="truncate">
                            {isProjectDoneStatus(matched.status)
                              ? t({
                                  th: 'แปลเสร็จแล้ว (ดูโปรเจกต์)',
                                  en: 'Completed (View Project)',
                                  ja: '翻訳完了（表示）',
                                  ko: '번역 완료 (보기)',
                                  zh: '已完结（查看项目）',
                                })
                              : t({
                                  th: 'อยู่ใน Tracker แล้ว (ดูโปรเจกต์)',
                                  en: 'Already in Tracker (View)',
                                  ja: 'トラッカー登録済み（表示）',
                                  ko: '트래커 등록됨 (보기)',
                                  zh: '已在追踪列表（查看）',
                                })}
                          </span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setPromoteCandidate({
                              source: 'web',
                              title: w.title,
                              cover: w.cover || '',
                              url: w.url || '',
                              genre: w.genre || 'VN',
                              note: w.note
                                ? `ย้ายจากกระดานขอเกมบนเว็บ: ${w.note}`.slice(0, 500)
                                : 'ย้ายจากกระดานขอเกมบนเว็บ',
                            })
                          }
                          className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-dashed border-sky-500/45 bg-sky-500/10 hover:bg-sky-500/20 text-sky-700 dark:text-sky-300 text-[11px] font-bold cursor-pointer transition-colors"
                        >
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">
                            {t({
                              th: '+ ย้ายไปกำลังแปล',
                              en: '+ Move to Tracker',
                              ja: '+ 翻訳中へ追加',
                              ko: '+ 번역 중으로 이동',
                              zh: '+ 移至翻译中',
                            })}
                          </span>
                        </button>
                      )}
                      {!(matched && isProjectDoneStatus(matched.status)) && (
                        <button
                          type="button"
                          onClick={() =>
                            setAnnounceCandidate({
                              title: w.title,
                              status: matched?.status || 'translating',
                              progress: matched ? Math.max(0, Math.min(100, Math.round(Number(matched.progress) || 0))) : 0,
                              note: w.note || '',
                              coverUrl: w.cover || '',
                              linkUrl: w.url || '',
                              genre: w.genre || 'VN',
                              defaultAnnounceType: 'next_project',
                            })
                          }
                          title={t({
                            th: 'ให้บอทประกาศเป็นโปรเจกต์ต่อไป',
                            en: 'Announce as Next Project',
                            ja: '次回プロジェクトとして告知',
                            ko: '다음 프로젝트로 공지',
                            zh: '设为下期项目并公告',
                          })}
                          aria-label={t({
                            th: 'ให้บอทประกาศเป็นโปรเจกต์ต่อไป',
                            en: 'Announce as Next Project',
                            ja: '次回プロジェクトとして告知',
                            ko: '다음 프로젝트로 공지',
                            zh: '设为下期项目并公告',
                          })}
                          className="p-1.5 rounded-lg border border-violet-500/35 bg-violet-500/10 hover:bg-violet-500/20 text-violet-600 dark:text-violet-300 cursor-pointer shrink-0 transition-colors"
                        >
                          <Megaphone className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleConfirmDeleteWish(w)}
                        title={t({ th: 'ลบคำขอเกมออกจากกระดาน', en: 'Delete request', ja: '削除', ko: '요청 삭제', zh: '删除请求' })}
                        aria-label={t({ th: 'ลบคำขอเกมออกจากกระดาน', en: 'Delete request', ja: '削除', ko: '요청 삭제', zh: '删除请求' })}
                        className="p-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 hover:bg-rose-500/20 text-rose-600 dark:text-rose-300 cursor-pointer shrink-0 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex justify-center gap-2 pt-2">
            <button
              type="button"
              disabled={pageIdx === 0}
              onClick={() => setPageIdx((p) => p - 1)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              {t({ th: 'ก่อนหน้า', en: 'Previous', ja: '前へ', ko: '이전', zh: '上一页' })}
            </button>
            <button
              type="button"
              disabled={pageIdx >= totalPages - 1}
              onClick={() => setPageIdx((p) => p + 1)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              {t({ th: 'ถัดไป', en: 'Next', ja: '次へ', ko: '다음', zh: '下一页' })}
            </button>
          </div>
        )}
      </section>
      </>
      )}

      {isAdmin && (
        <>
          <PromoteToTrackerModal
            candidate={promoteCandidate}
            siteLang={siteLang}
            onClose={() => setPromoteCandidate(null)}
            onConfirm={async (payload) => adminSaveProject(payload)}
          />
          <DiscordAnnounceModal
            candidate={announceCandidate}
            onClose={() => setAnnounceCandidate(null)}
          />
        </>
      )}
    </div>
  );
}
