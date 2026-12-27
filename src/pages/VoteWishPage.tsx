import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ExternalLink,
  EyeOff,
  Flame,
  Heart,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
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
import { getProjectStatusLabel, pickLang } from '../lib/i18n';
import { formatNum, sanitizeSafeHref } from '../lib/rules';
import {
  STATUS_DOT_COLORS,
  findMatchingProject,
  isActivelyWorkingStatus,
} from '../components/ActiveTranslationSpotlight';
import { SmartImage } from '../components/SmartImage';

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
    setWishModalOpen,
    openLoginInfo,
    setPage,
  } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T }) => pickLang(siteLang, values);
  const [activeTab, setActiveTab] = useState<'discord' | 'web'>('discord');
  const [search, setSearch] = useState('');
  const [pageIdx, setPageIdx] = useState(0);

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

  const filteredDcItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dcItems.filter((item) => {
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
  }, [dcActiveTag, dcItems, search]);

  const handleOpenWishModal = () => {
    if (!currentUser) {
      openLoginInfo(
        t({
          th: '🔐 กรุณาเข้าสู่ระบบก่อนเสนอชื่อเกมขึ้น Wish Board ครับ',
          en: '🔐 Please sign in before submitting a game request to the Wish Board.',
          ja: '🔐 リクエストを投稿するには先にログインしてください。',
        })
      );
      return;
    }
    setWishModalOpen(true);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? wishes.filter((w) => w.title.toLowerCase().includes(q) || (w.note || '').toLowerCase().includes(q)) : wishes;
  }, [search, wishes]);

  const top3 = filtered.slice(0, 3);
  const rest = filtered.slice(3);
  const PER_PAGE = 9;
  const totalPages = Math.max(1, Math.ceil(rest.length / PER_PAGE));
  const pagedRest = rest.slice(pageIdx * PER_PAGE, pageIdx * PER_PAGE + PER_PAGE);

  return (
    <div className="space-y-8">
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>COMMUNITY WISH BOARD</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            {t({ th: 'กระดานขอเกม & โหวตเกมอยากเล่น', en: 'Game Request & Vote Board', ja: 'ゲームリクエスト・投票ボード' })}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            {t({
              th: 'ร่วมโหวตดันเกมที่อยากให้ทีมแปลภาษาไทยได้ฟรี (ต้องเข้าสู่ระบบก่อนโหวต)',
              en: 'Vote for games you want translated into Thai for free (sign-in required).',
              ja: 'タイ語翻訳してほしいゲームに無料で投票できます（ログイン必須）。',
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
                  })
                : t({
                    th: `โหวตและส่งหัวใจได้วันละ ${dailyQuotaLimit} ครั้ง (เข้าสู่ระบบเพื่อใช้งาน)`,
                    en: `${dailyQuotaLimit} votes & hearts per day (sign in to use)`,
                    ja: `1日${dailyQuotaLimit}回まで投票・ハート送信可能（要ログイン）`,
                  })}
            </span>
            <span className="text-[11px] font-normal opacity-80">
              • {t({ th: 'รีเซ็ตเที่ยงคืน UTC+7', en: 'Resets midnight UTC+7', ja: 'UTC+7 0時リセット' })}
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
              placeholder={t({ th: 'ค้นหาชื่อเกม...', en: 'Search games...', ja: 'ゲームを検索...' })}
              className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs w-full sm:w-52 focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
            />
          </div>
          <button
            type="button"
            onClick={handleOpenWishModal}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t({ th: 'ขอเกมใหม่', en: 'Request Game', ja: '新規リクエスト' })}</span>
          </button>
        </div>
      </section>

      {/* Top Tab Switcher: Discord vs Web Wish Board */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E]">
        <button
          type="button"
          onClick={() => setActiveTab('discord')}
          className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            activeTab === 'discord'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span className="truncate">{t({ th: 'จาก Discord', en: 'From Discord', ja: 'Discordから' })}</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-num shrink-0 ${
              activeTab === 'discord' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            {dcItems.length}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('web')}
          className={`flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
            activeTab === 'web'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
          }`}
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span className="truncate">{t({ th: 'จากหน้าเว็บ', en: 'From Web', ja: 'Webから' })}</span>
          <span
            className={`px-1.5 py-0.5 rounded-md text-[10px] font-num shrink-0 ${
              activeTab === 'web' ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            {wishes.length}
          </span>
        </button>
      </div>

      {/* Synced Discord Forum: # [request] · เสนอเกม */}
      {activeTab === 'discord' && (
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold tracking-wide text-indigo-600 dark:text-indigo-400">
              <MessageCircle className="w-3.5 h-3.5" />
              <span>DISCORD FORUM SYNC • # [request] · เสนอเกม</span>
            </div>
            <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white">
              {t({
                th: `โพสต์เสนอเกมจาก Discord (${filteredDcItems.length})`,
                en: `Discord Game Requests (${filteredDcItems.length})`,
                ja: `Discord ゲームリクエスト (${filteredDcItems.length})`,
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
              <span>{t({ th: 'อัปเดตล่าสุด', en: 'Refresh', ja: '更新' })}</span>
            </button>
            <a
              href={OFFICIAL_LINKS.discord}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>{t({ th: 'ไปห้องเสนอเกม', en: 'Open Discord Forum', ja: 'Discordで開く' })}</span>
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
              {t({ th: 'ทั้งหมด', en: 'All', ja: 'すべて' })} ({dcItems.length})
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
                })}
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {t({
                  th: 'เพิ่ม Environment Variable ชื่อ DISCORD_BOT_TOKEN (Secret) เพื่อซิงก์โพสต์จากห้อง # [request] · เสนอเกม อัตโนมัติ (แคช 10 นาที)',
                  en: 'Add the DISCORD_BOT_TOKEN secret to automatically sync posts from the Discord request forum (cached 10 min).',
                  ja: 'DISCORD_BOT_TOKEN シークレットを追加すると Discord フォーラムの投稿を自動同期できます（10分キャッシュ）。',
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
              <span>{t({ th: 'เปิดดูบน Discord', en: 'View on Discord', ja: 'Discordで見る' })}</span>
            </a>
          </div>
        ) : dcError && dcItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-amber-400/50 bg-amber-500/5 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-amber-800 dark:text-amber-200">
              {t({
                th: 'ดึงข้อมูลจากห้องเสนอเกม Discord ไม่สำเร็จในขณะนี้ กรุณาลองกดรีเฟรชหรือเข้าไปดูใน Discord โดยตรงครับ',
                en: 'Could not load posts from the Discord request forum right now. Please retry or check Discord directly.',
                ja: 'Discord フォーラムからデータを取得できませんでした。再試行するか Discord を直接ご確認ください。',
              })}
            </p>
            <button
              type="button"
              onClick={() => void loadDiscordRequests(true)}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{t({ th: 'ลองใหม่', en: 'Retry', ja: '再試行' })}</span>
            </button>
          </div>
        ) : filteredDcItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
            {t({
              th: 'ไม่พบโพสต์เสนอเกมที่ตรงกับตัวกรองหรือคำค้นหา',
              en: 'No Discord requests match your current filter or search.',
              ja: '条件に一致するリクエストは見つかりませんでした。',
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredDcItems.map((item) => {
              const isBlurred = item.isNsfw && !revealedNsfw[item.id];
              const webVotes = Number(discordRequestVotes[item.id]) || 0;
              const totalVotes = (Number(item.reactionsCount) || 0) + webVotes;
              return (
                <article
                  key={item.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden flex flex-col"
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
                            {t({ th: 'แตะเพื่อแสดงภาพ', en: 'Tap to reveal', ja: 'タップして表示' })}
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

                  <div className="p-4 flex-1 flex flex-col gap-2.5">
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

                    <div className="space-y-1">
                      <h3 className="font-display font-bold text-sm sm:text-base text-slate-900 dark:text-white line-clamp-2">
                        {item.title}
                      </h3>
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {item.authorAvatar ? (
                          <img
                            src={item.authorAvatar}
                            alt=""
                            aria-hidden="true"
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 rounded-full object-cover"
                          />
                        ) : (
                          <User className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span className="truncate">
                          {t({ th: 'เสนอโดย', en: 'By', ja: '投稿:' })} {item.authorName}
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
                        <span className="font-num text-[10.5px] text-slate-400 shrink-0">
                          {t({
                            th: `รวม ${formatNum(totalVotes)} (DC ${formatNum(item.reactionsCount)} + เว็บ ${formatNum(webVotes)})`,
                            en: `Total ${formatNum(totalVotes)} (DC ${formatNum(item.reactionsCount)} + Web ${formatNum(webVotes)})`,
                            ja: `合計 ${formatNum(totalVotes)} (DC ${formatNum(item.reactionsCount)} + Web ${formatNum(webVotes)})`,
                          })}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => void voteDiscordRequest(item.id, item.title)}
                          className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-rose-600 dark:text-rose-300 text-xs font-semibold cursor-pointer transition-colors"
                        >
                          <Heart className="w-3.5 h-3.5" />
                          <span>{t({ th: 'กดใจโหวต', en: 'Heart Vote', ja: '投票' })}</span>
                          <span className="font-num font-bold">{formatNum(totalVotes)}</span>
                        </button>
                        {item.threadUrl && (
                          <a
                            href={item.threadUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-400/35 text-indigo-700 dark:text-indigo-300 text-[11px] font-semibold shrink-0"
                          >
                            <span>{t({ th: 'เปิดใน Discord', en: 'Open Thread', ja: 'Discordで開く' })}</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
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
            <span>{t({ th: 'Top 3 เกมคะแนนสูงสุด', en: 'Top 3 Most Requested', ja: 'Top 3 人気リクエスト' })}</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {top3.map((w, i) => {
              const matched = findMatchingProject(w.title, projects);
              const mMeta = matched ? PROJECT_STATUS_META[matched.status] || PROJECT_STATUS_META.translating : null;
              return (
              <div
                key={w.id}
                className="rounded-2xl border border-amber-500/35 bg-white dark:bg-[#111A2E] overflow-hidden flex flex-col"
              >
                <div className="aspect-[16/9] relative overflow-hidden">
                  <SmartImage src={w.cover} alt={w.title} className="w-full h-full object-cover" />
                  <span className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-amber-500 text-slate-950 font-num font-bold text-xs">
                    #{i + 1}
                  </span>
                  {matched && mMeta && (
                    <button
                      type="button"
                      onClick={() => setPage('projects')}
                      className={`absolute top-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-bold backdrop-blur-sm bg-white/90 dark:bg-slate-950/85 cursor-pointer hover:opacity-90 ${mMeta.badgeCls}`}
                    >
                      {isActivelyWorkingStatus(matched.status) && (
                        <span className={`w-1.5 h-1.5 rounded-full animate-pulse ${STATUS_DOT_COLORS[matched.status]}`} />
                      )}
                      <span>
                        {getProjectStatusLabel(matched.status, mMeta.label, siteLang)}
                        {matched.status !== 'released' && matched.status !== 'updated' ? ` ${matched.progress}%` : ''}
                      </span>
                    </button>
                  )}
                </div>
                <div className="p-4 flex-1 flex flex-col">
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">{w.title}</h3>
                  {w.note && <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">{w.note}</p>}
                  <div className="mt-auto pt-4 flex items-center justify-between gap-2">
                    <span className="font-num font-bold text-sm text-amber-600 dark:text-amber-400">
                      {formatNum(w.votes)} {t({ th: 'โหวต', en: 'votes', ja: '票' })}
                    </span>
                    <div className="flex items-center gap-1.5">
                      {sanitizeSafeHref(w.url) && (
                        <a
                          href={sanitizeSafeHref(w.url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                          title={w.hostLabel || t({ th: 'เปิดลิงก์', en: 'Open link', ja: 'リンクを開く' })}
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
                        <span>{t({ th: 'โหวต +1', en: 'Vote +1', ja: '投票 +1' })}</span>
                      </button>
                    </div>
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
            })}
          </h2>
          {totalPages > 1 && (
            <span className="font-num text-xs text-slate-500">
              {t({ th: 'หน้า', en: 'Page', ja: 'ページ' })} {pageIdx + 1} / {totalPages}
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
              })}
            </p>
            <button
              type="button"
              onClick={handleOpenWishModal}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              {t({ th: '+ ขอเกมแรก', en: '+ Request First Game', ja: '+ 最初の作品を投稿' })}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {pagedRest.map((w, i) => {
              const matched = findMatchingProject(w.title, projects);
              const mMeta = matched ? PROJECT_STATUS_META[matched.status] || PROJECT_STATUS_META.translating : null;
              return (
                <div
                  key={w.id}
                  className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-3.5 flex gap-3 items-center min-w-0"
                >
                  <div className="w-16 h-16 rounded-xl overflow-hidden shrink-0">
                    <SmartImage src={w.cover} alt={w.title} className="w-full h-full object-cover" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="text-[11px] font-num text-slate-400 shrink-0">#{pageIdx * PER_PAGE + i + 4}</span>
                      {matched && mMeta && (
                        <button
                          type="button"
                          onClick={() => setPage('projects')}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border text-[9.5px] font-bold truncate cursor-pointer ${mMeta.badgeCls}`}
                        >
                          {isActivelyWorkingStatus(matched.status) && (
                            <span className={`w-1.5 h-1.5 rounded-full animate-pulse shrink-0 ${STATUS_DOT_COLORS[matched.status]}`} />
                          )}
                          <span className="truncate">
                            {getProjectStatusLabel(matched.status, mMeta.label, siteLang)}
                          </span>
                        </button>
                      )}
                    </div>
                    <div className="font-display font-semibold text-sm text-slate-900 dark:text-white truncate">
                      {w.title}
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-1.5">
                      <span className="font-num text-xs font-bold text-amber-600 dark:text-amber-400">
                        {formatNum(w.votes)} {t({ th: 'โหวต', en: 'votes', ja: '票' })}
                      </span>
                      <button
                        type="button"
                        onClick={() => voteWish(w.id)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-600 dark:text-rose-400 text-[11px] font-semibold cursor-pointer shrink-0"
                      >
                        {t({ th: 'โหวต +1', en: 'Vote +1', ja: '投票 +1' })}
                      </button>
                    </div>
                  </div>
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
              {t({ th: 'ก่อนหน้า', en: 'Previous', ja: '前へ' })}
            </button>
            <button
              type="button"
              disabled={pageIdx >= totalPages - 1}
              onClick={() => setPageIdx((p) => p + 1)}
              className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              {t({ th: 'ถัดไป', en: 'Next', ja: '次へ' })}
            </button>
          </div>
        )}
      </section>
      </>
      )}
    </div>
  );
}
