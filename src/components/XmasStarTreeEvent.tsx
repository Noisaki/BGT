import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Gift,
  Package,
  Send,
  Sparkles,
  Star,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { POINT_UNIT, WORKSHOP_CONSTANTS } from '../lib/constants';
import { getWorkshopRankLocalized, pickLang } from '../lib/i18n';
import {
  XMAS_EVENT_CONFIG,
  getWorkshopRankMeta,
  getXmasCommunityMilestone,
} from '../lib/rules';
import { AvatarFrame } from './AvatarFrame';
import { TitleBadge, type TitleRarityTier } from './TitleBadge';

interface GiftTarget {
  uid: string;
  name: string;
  avatar: string;
  decoration: string;
}

interface XmasStarTreeEventProps {
  userEntries: GiftTarget[];
  totalCommunityStars: number;
}

const TIER_TO_RARITY: Record<string, TitleRarityTier> = {
  mythic: 'mythic',
  legend: 'legendary',
  epic: 'epic',
  rare: 'rare',
  common: 'common',
};

const TIER_CARD_STYLE: Record<string, string> = {
  mythic: 'border-fuchsia-400/65 bg-gradient-to-r from-sky-500/18 via-purple-500/20 to-amber-500/18',
  legend: 'border-amber-400/65 bg-gradient-to-r from-amber-500/18 via-yellow-500/12 to-orange-500/12',
  epic: 'border-purple-400/60 bg-gradient-to-r from-purple-500/18 via-fuchsia-500/10 to-transparent',
  rare: 'border-sky-400/55 bg-gradient-to-r from-sky-500/15 via-cyan-500/10 to-transparent',
  common: 'border-emerald-400/45 bg-emerald-500/10',
};

function GlowingChristmasTree({ pct }: { pct: number }) {
  const ornaments = [
    { cx: 60, cy: 48, color: '#fde047', at: 10 },
    { cx: 47, cy: 64, color: '#f43f5e', at: 20 },
    { cx: 73, cy: 64, color: '#38bdf8', at: 30 },
    { cx: 38, cy: 84, color: '#fbbf24', at: 40 },
    { cx: 60, cy: 80, color: '#f472b6', at: 50 },
    { cx: 82, cy: 84, color: '#34d399', at: 60 },
    { cx: 32, cy: 106, color: '#60a5fa', at: 70 },
    { cx: 52, cy: 104, color: '#fb923c', at: 80 },
    { cx: 70, cy: 106, color: '#facc15', at: 90 },
    { cx: 88, cy: 104, color: '#f43f5e', at: 98 },
  ];

  return (
    <svg
      viewBox="0 0 120 132"
      className="w-24 h-28 sm:w-28 sm:h-32 shrink-0 select-none drop-shadow-[0_6px_18px_rgba(16,185,129,0.28)]"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="xTreeGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="55%" stopColor="#059669" />
          <stop offset="100%" stopColor="#065f46" />
        </linearGradient>
        <radialGradient id="xTreeGlow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor={pct >= 75 ? '#fde047' : '#34d399'} stopOpacity="0.3" />
          <stop offset="100%" stopColor="#065f46" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="68" r="54" fill="url(#xTreeGlow)" />
      <rect x="52" y="110" width="16" height="16" rx="3" fill="#78350f" />
      <polygon points="60,22 36,56 84,56" fill="url(#xTreeGrad)" />
      <polygon points="60,40 28,82 92,82" fill="url(#xTreeGrad)" />
      <polygon points="60,60 20,112 100,112" fill="url(#xTreeGrad)" />
      <path d="M40 53 Q60 62 80 53" fill="none" stroke="rgba(254,240,138,0.5)" strokeWidth="1.6" strokeDasharray="3 3" />
      <path d="M32 78 Q60 90 88 78" fill="none" stroke="rgba(254,240,138,0.5)" strokeWidth="1.8" strokeDasharray="3 3" />
      <path d="M24 106 Q60 118 96 106" fill="none" stroke="rgba(254,240,138,0.55)" strokeWidth="2" strokeDasharray="3 3" />
      {ornaments.map((o, idx) => {
        const lit = pct >= o.at;
        return (
          <circle
            key={idx}
            cx={o.cx}
            cy={o.cy}
            r={lit ? 4.2 : 3}
            fill={lit ? o.color : '#334155'}
            stroke={lit ? '#ffffff' : '#475569'}
            strokeWidth={lit ? 1 : 0.6}
            className={lit ? 'xmas-ornament' : ''}
            style={lit ? { animationDelay: `${idx * 0.18}s` } : undefined}
          />
        );
      })}
      <g className={pct >= 10 ? 'xmas-tree-star' : ''}>
        <polygon
          points="60,4 64,14 75,14 66,20 69,30 60,24 51,30 54,20 45,14 56,14"
          fill={pct >= 100 ? '#fef08a' : '#fbbf24'}
          stroke="#fffbeb"
          strokeWidth="1.2"
        />
      </g>
    </svg>
  );
}

export function XmasStarTreeEvent({ userEntries, totalCommunityStars }: XmasStarTreeEventProps) {
  const {
    siteLang,
    currentUser,
    myUserRecord,
    xmasBagCount,
    xmasCraftEndAt,
    xmasElfNextAt,
    xmasStats,
    xmasLegacyPerk,
    xmasBusy,
    xmasTodaySent,
    xmasAdventClaimedToday,
    xmasLastReveal,
    clearXmasLastReveal,
    claimCraftedGift,
    buyXmasUpgrade,
    claimXmasAdventGift,
    sendXmasGift,
    openInboxGift,
    openAllInboxGifts,
  } = useApp();

  const t = (th: string, en: string, ja: string) => pickLang(siteLang, { th, en, ja });

  const [wishMsg, setWishMsg] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 500);
    return () => window.clearInterval(timer);
  }, []);

  const milestone = useMemo(
    () => getXmasCommunityMilestone(totalCommunityStars),
    [totalCommunityStars]
  );

  const inboxList = useMemo(
    () =>
      Object.entries(myUserRecord.xmasInbox || {})
        .map(([id, g]) => ({ ...g, id }))
        .filter((g) => !g.opened)
        .sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    [myUserRecord.xmasInbox]
  );

  const filteredTargets = useMemo(
    () =>
      userEntries
        .filter((u) => u.uid !== currentUser?.id)
        .filter((u) => u.name.toLowerCase().includes(search.trim().toLowerCase()))
        .slice(0, 40),
    [currentUser?.id, search, userEntries]
  );

  const isBagFull = xmasBagCount >= xmasStats.maxBag;
  const craftRemainMs = Math.max(0, xmasCraftEndAt - nowMs);
  const craftRemainSec = (craftRemainMs / 1000).toFixed(1);
  const isCrafting = craftRemainMs > 0;
  const craftReady = !isBagFull && !isCrafting;

  const elfIntervalMs = xmasStats.elfIntervalSec * 1000;
  const elfRemainMs = Math.max(0, xmasElfNextAt - nowMs);
  const elfRemainSec = Math.ceil(elfRemainMs / 1000);
  const elfProgressPct = isBagFull
    ? 100
    : Math.min(100, Math.max(0, Math.round(((elfIntervalMs - elfRemainMs) / Math.max(1, elfIntervalMs)) * 100)));

  const wsRankMeta = getWorkshopRankMeta(xmasStats.exp);
  const wsRankText = wsRankMeta
    ? getWorkshopRankLocalized(xmasStats.exp, wsRankMeta.name, siteLang)
    : t('🎄🌱 เอลฟ์ฝึกหัด', '🎄🌱 Apprentice Elf', '🎄🌱 見習いエルフ');

  const myStars = Math.max(0, Math.floor(Number(myUserRecord.xmasStars) || 0));
  const fullRateCap = XMAS_EVENT_CONFIG.DAILY_FULL_REWARD_CAP;
  const isOverFullRate = xmasTodaySent >= fullRateCap;
  const effRare = Math.min(60, xmasStats.rareChance + xmasLegacyPerk.bonusLuckPct);

  const upgrades: {
    key: 'exp' | 'bag' | 'luck' | 'elfSpeed' | 'elfCount';
    label: string;
    value: string;
    sub: string;
    cost: number | null;
    maxed: boolean;
  }[] = [
    {
      key: 'exp',
      label: t('เร่งความเร็ว', 'Craft Speed', '作成スピード'),
      value: t(`${xmasStats.craftSec} วิ`, `${xmasStats.craftSec}s`, `${xmasStats.craftSec}秒`),
      sub: t(`+${WORKSHOP_CONSTANTS.EXP_BUY_STEP} EXP`, `+${WORKSHOP_CONSTANTS.EXP_BUY_STEP} EXP`, `+${WORKSHOP_CONSTANTS.EXP_BUY_STEP} EXP`),
      cost: xmasStats.exp >= WORKSHOP_CONSTANTS.MAX_EXP_FOR_3S ? null : WORKSHOP_CONSTANTS.EXP_BUY_COST,
      maxed: xmasStats.exp >= WORKSHOP_CONSTANTS.MAX_EXP_FOR_3S,
    },
    {
      key: 'bag',
      label: t('ขยายกระเป๋า', 'Bag Size', 'バッグ容量'),
      value: t(`จุ ${xmasStats.maxBag} กล่อง`, `Max ${xmasStats.maxBag}`, `最大 ${xmasStats.maxBag}箱`),
      sub: `Lv.${xmasStats.bagLv}/5`,
      cost: xmasStats.bagLv >= 5 ? null : WORKSHOP_CONSTANTS.BAG_COSTS[xmasStats.bagLv],
      maxed: xmasStats.bagLv >= 5,
    },
    {
      key: 'luck',
      label: t('เครื่องรางดวง', 'Lucky Charm', '幸運のお守り'),
      value: `Epic ${xmasStats.epicChance}%`,
      sub: `Lv.${xmasStats.luckLv}/5`,
      cost: xmasStats.luckLv >= 5 ? null : WORKSHOP_CONSTANTS.LUCK_COSTS[xmasStats.luckLv],
      maxed: xmasStats.luckLv >= 5,
    },
    {
      key: 'elfSpeed',
      label: t('ความเร็วเอลฟ์', 'Elf Speed', 'エルフ速度'),
      value: t(`${xmasStats.elfIntervalSec} วิ`, `${xmasStats.elfIntervalSec}s`, `${xmasStats.elfIntervalSec}秒`),
      sub: `Lv.${xmasStats.elfSpeedLv}/5`,
      cost: xmasStats.elfSpeedLv >= 5 ? null : WORKSHOP_CONSTANTS.ELF_SPEED_COSTS[xmasStats.elfSpeedLv],
      maxed: xmasStats.elfSpeedLv >= 5,
    },
    {
      key: 'elfCount',
      label: t('จำนวนเอลฟ์', 'Elf Squad', 'エルフ人数'),
      value: t(`${xmasStats.elfBatch} ตัว`, `${xmasStats.elfBatch} elves`, `${xmasStats.elfBatch}人`),
      sub: `Lv.${xmasStats.elfCountLv}/5`,
      cost: xmasStats.elfCountLv >= 5 ? null : WORKSHOP_CONSTANTS.ELF_COUNT_COSTS[xmasStats.elfCountLv],
      maxed: xmasStats.elfCountLv >= 5,
    },
  ];

  const handleSendRandom = async () => {
    const res = await sendXmasGift(null, 1, wishMsg);
    if (res) setWishMsg('');
  };

  const handleSendAll = async () => {
    if (xmasBagCount <= 0) return;
    const res = await sendXmasGift(null, xmasBagCount, wishMsg);
    if (res) setWishMsg('');
  };

  const handleSendToUser = async (target: GiftTarget) => {
    setPickerOpen(false);
    const res = await sendXmasGift(target.uid, 1, wishMsg);
    if (res) setWishMsg('');
  };

  return (
    <section className="rounded-3xl border border-emerald-500/35 bg-gradient-to-br from-emerald-950/25 via-white to-sky-950/15 dark:from-[#071f1d] dark:via-[#0e1729] dark:to-[#18102d] p-4 sm:p-6 space-y-4 shadow-lg shadow-emerald-950/10 overflow-hidden">
      {/* Top Row: Compact Community Star Tree + Daily Advent Gift */}
      <div className="flex flex-col lg:flex-row lg:items-center gap-4 pb-4 border-b border-slate-200/70 dark:border-slate-800/90">
        <div className="flex items-center gap-3.5 sm:gap-4 flex-1 min-w-0">
          <GlowingChristmasTree pct={milestone.pct} />
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold tracking-wide">
                <Sparkles className="w-3 h-3" />
                <span>{t('SEASONAL EVENT · CHRISTMAS 2026 REMAKE', 'SEASONAL EVENT · CHRISTMAS 2026 REMAKE', 'SEASONAL EVENT · CHRISTMAS 2026 REMAKE')}</span>
              </span>
              {xmasLegacyPerk.hasLegacyPerk && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-700 dark:text-amber-300 text-[10px] font-bold">
                  <Star className="w-3 h-3" />
                  <span>
                    {t(
                      `ผู้ร่วมก่อตั้ง +${xmasLegacyPerk.bonusLuckPct}% ดวง`,
                      `Legacy +${xmasLegacyPerk.bonusLuckPct}% Luck`,
                      `特典 +${xmasLegacyPerk.bonusLuckPct}% 幸運`
                    )}
                  </span>
                </span>
              )}
            </div>

            <div>
              <h2 className="font-display font-bold text-lg sm:text-2xl text-slate-900 dark:text-white leading-tight">
                {t(
                  `โรงงานผลิตของขวัญซานต้า 2.0 (Lv.${xmasStats.lv})`,
                  `Santa's Gift Workshop 2.0 (Lv.${xmasStats.lv})`,
                  `サンタのギフト工房 2.0 (Lv.${xmasStats.lv})`
                )}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {wsRankText} • {t(`ผลิต ${xmasStats.craftSec} วิ`, `Craft ${xmasStats.craftSec}s`, `作成 ${xmasStats.craftSec}秒`)} •{' '}
                {t(`โอกาส Rare ${effRare}%`, `Rare ${effRare}%`, `Rare確率 ${effRare}%`)} •{' '}
                {t(`ส่งสะสม ${xmasStats.realGifts.toLocaleString()} กล่อง`, `Sent ${xmasStats.realGifts.toLocaleString()}`, `累計 ${xmasStats.realGifts.toLocaleString()}箱`)}
              </p>
            </div>

            {/* Community Star Tree Progress */}
            <div className="space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-num">
                <span className="font-bold text-amber-600 dark:text-amber-300 flex items-center gap-1">
                  <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                  <span>
                    {t('ต้นคริสต์มาสชุมชน', 'Star Tree', 'みんなの星ツリー')}: {milestone.totalStars.toLocaleString()}/{milestone.goal.toLocaleString()} ({milestone.pct}%)
                  </span>
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  {t(`ดาวของคุณ: ${myStars}`, `Your Stars: ${myStars}`, `あなたの星: ${myStars}`)}
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-400 transition-all duration-500"
                  style={{ width: `${Math.max(milestone.pct > 0 ? 4 : 0, milestone.pct)}%` }}
                />
              </div>
              <div className="grid grid-cols-4 gap-1">
                {milestone.milestones.map((m) => (
                  <div
                    key={m.target}
                    className={`text-center py-0.5 rounded-md text-[10px] font-num font-bold border ${
                      m.reached
                        ? 'bg-amber-500/20 border-amber-400/50 text-amber-700 dark:text-amber-200'
                        : 'bg-slate-100/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-400'
                    }`}
                  >
                    {m.reached ? '✨' : ''}
                    {m.target}%
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Daily Advent Gift Compact Card */}
        <button
          type="button"
          disabled={xmasBusy || xmasAdventClaimedToday}
          onClick={claimXmasAdventGift}
          className="lg:w-52 shrink-0 min-h-[48px] px-4 py-2.5 rounded-2xl border border-amber-400/45 bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 disabled:from-slate-200 disabled:to-slate-200 dark:disabled:from-slate-800 dark:disabled:to-slate-800 disabled:border-slate-300 dark:disabled:border-slate-700 disabled:text-slate-500 dark:disabled:text-slate-400 text-amber-950 font-bold text-xs shadow-md shadow-amber-500/20 disabled:shadow-none cursor-pointer disabled:cursor-not-allowed transition-all flex items-center justify-center lg:flex-col gap-1.5 text-center"
        >
          {xmasAdventClaimedToday ? (
            <>
              <Check className="w-4 h-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <span>{t('รับกล่องรายวันแล้ว', 'Daily Gift Claimed', '本日受取済み')}</span>
            </>
          ) : (
            <>
              <span className="flex items-center gap-1.5">
                <Gift className="w-4 h-4 shrink-0" />
                <span>{t('กล่องรายวัน (ฟรี!)', 'Daily Gift (Free!)', '無料デイリーギフト')}</span>
              </span>
              <span className="text-[10px] opacity-85 font-num hidden lg:inline">
                {t('ลุ้นสูงสุด 450 💠 + ⭐', 'Up to 450 💠 + ⭐', '最大450💠 + ⭐')}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Live Workshop Status Strip: Bag + Elf Auto-Craft Bar + Daily Rate */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5">
        {/* Bag Status */}
        <div className="md:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-slate-900/65 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Package className={`w-4 h-4 shrink-0 ${isBagFull ? 'text-amber-500' : 'text-emerald-500'}`} />
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 truncate">
              {t('กระเป๋า', 'Bag', 'バッグ')}
            </span>
          </div>
          <span
            className={`font-num text-sm font-extrabold ${
              isBagFull ? 'text-amber-600 dark:text-amber-300' : 'text-slate-900 dark:text-white'
            }`}
          >
            {xmasBagCount}/{xmasStats.maxBag}
          </span>
        </div>

        {/* Real Working Elf Progress Bar */}
        <div className="md:col-span-6 rounded-2xl border border-emerald-400/30 bg-emerald-50/70 dark:bg-emerald-950/35 px-3.5 py-2.5 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-emerald-700 dark:text-emerald-300 truncate">
              {isBagFull
                ? t(
                    '🧝 กระเป๋าเต็ม — แจกก่อนเพื่อให้เอลฟ์ผลิตต่อ!',
                    '🧝 Bag full — send gifts so elves resume!',
                    '🧝 バッグ満杯！贈るとエルフが再開します'
                  )
                : t(
                    `🧝 เอลฟ์กำลังห่อ +${xmasStats.elfBatch} กล่องใน ${elfRemainSec} วิ`,
                    `🧝 Elves wrapping +${xmasStats.elfBatch} box(es) in ${elfRemainSec}s`,
                    `🧝 エルフが +${xmasStats.elfBatch}箱を作成中（あと${elfRemainSec}秒）`
                  )}
            </span>
            <span className="font-num font-bold text-emerald-600 dark:text-emerald-400 shrink-0">
              {elfProgressPct}%
            </span>
          </div>
          <div className="h-2 rounded-full bg-emerald-200/70 dark:bg-emerald-950 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isBagFull
                  ? 'bg-amber-400'
                  : 'bg-gradient-to-r from-emerald-500 to-teal-300'
              }`}
              style={{ width: `${elfProgressPct}%` }}
            />
          </div>
        </div>

        {/* Soft Daily Full-Rate Counter */}
        <div className="md:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white/75 dark:bg-slate-900/65 px-3.5 py-2.5 flex flex-col justify-center">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
              {t('เรตผลึก 100%', '100% Rate', '100%報酬枠')}
            </span>
            <span className={`font-num text-xs font-extrabold ${isOverFullRate ? 'text-amber-600 dark:text-amber-300' : 'text-sky-600 dark:text-sky-300'}`}>
              {Math.min(xmasTodaySent, fullRateCap)}/{fullRateCap}
            </span>
          </div>
          <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
            {isOverFullRate
              ? t('ส่งต่อได้เรื่อยๆ (20% ผลึก + EXP)', 'Still sendable (20% + EXP)', '継続送信OK（20% + EXP）')
              : t('เกิน 20 ยังส่งไต่อันดับได้!', 'Send freely past 20!', '20箱以降も送信OK！')}
          </div>
        </div>
      </div>

      {/* Reveal Banner */}
      {xmasLastReveal && (
        <div
          className={`rounded-2xl border p-3.5 flex items-center justify-between gap-3 ${
            TIER_CARD_STYLE[xmasLastReveal.tier] || TIER_CARD_STYLE.common
          }`}
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <TitleBadge
                rawTitle={xmasLastReveal.label}
                rarity={TIER_TO_RARITY[xmasLastReveal.tier] || 'common'}
                lang={siteLang}
                size="xs"
                fallback={xmasLastReveal.label}
              />
              <span className="font-num text-xs font-extrabold text-amber-600 dark:text-amber-200">
                +{xmasLastReveal.pts.toLocaleString()} {POINT_UNIT} • +{xmasLastReveal.stars} ⭐
              </span>
            </div>
            {xmasLastReveal.toName && (
              <div className="text-[11px] text-slate-700 dark:text-slate-200 truncate">
                {xmasLastReveal.source === 'send'
                  ? t(`ส่งถึง ${xmasLastReveal.toName}`, `Sent to ${xmasLastReveal.toName}`, `${xmasLastReveal.toName}へ送信`)
                  : t(`จาก ${xmasLastReveal.toName}`, `From ${xmasLastReveal.toName}`, `${xmasLastReveal.toName}より`)}
                {xmasLastReveal.wishMsg ? ` — “${xmasLastReveal.wishMsg}”` : ''}
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={clearXmasLastReveal}
            aria-label={t('ปิด', 'Close', '閉じる')}
            className="p-1.5 rounded-lg hover:bg-black/15 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Optional Wish Input + Core Action Buttons */}
      <div className="space-y-2.5">
        <input
          type="text"
          value={wishMsg}
          maxLength={XMAS_EVENT_CONFIG.MAX_WISH_LEN}
          onChange={(e) => setWishMsg(e.target.value)}
          placeholder={t(
            'เขียนคำอวยพรแนบกล่องของขวัญ (ไม่ใส่ก็ได้)...',
            'Attach a short holiday wish to your gift (optional)...',
            'ギフトにひとこと祝福を添える（任意）...'
          )}
          className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-950/65 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
        />

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {/* Craft / Collect Box */}
          <button
            type="button"
            disabled={!craftReady}
            onClick={claimCraftedGift}
            className={`min-h-[44px] px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:cursor-not-allowed ${
              craftReady
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
            }`}
          >
            <Gift className="w-4 h-4 shrink-0" />
            <span className="truncate font-num">
              {isBagFull
                ? t('กระเป๋าเต็ม', 'Bag Full', 'バッグ満杯')
                : isCrafting
                  ? t(`รอ ${craftRemainSec} วิ`, `Wait ${craftRemainSec}s`, `あと ${craftRemainSec}秒`)
                  : t('เก็บกล่อง (+1)', 'Craft (+1)', '作成 (+1)')}
            </span>
          </button>

          {/* Send Random 1 */}
          <button
            type="button"
            disabled={xmasBusy || xmasBagCount <= 0}
            onClick={handleSendRandom}
            className="min-h-[44px] px-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-rose-600/15"
          >
            <Send className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t('สุ่มแจก 1', 'Send 1', 'ランダム1箱')}</span>
          </button>

          {/* Send All */}
          <button
            type="button"
            disabled={xmasBusy || xmasBagCount <= 0}
            onClick={handleSendAll}
            className="min-h-[44px] px-3 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:from-amber-400 hover:to-rose-400 disabled:opacity-45 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow-md shadow-amber-500/15"
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate font-num">
              {t(`แจกทั้งหมด (${xmasBagCount})`, `Send All (${xmasBagCount})`, `まとめて送信 (${xmasBagCount})`)}
            </span>
          </button>

          {/* Pick Member */}
          <button
            type="button"
            disabled={xmasBusy || xmasBagCount <= 0}
            onClick={() => setPickerOpen(true)}
            className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white/75 dark:bg-slate-900/65 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-45 disabled:cursor-not-allowed text-slate-800 dark:text-slate-100 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{t('เลือกผู้รับ', 'Pick Member', '送り先を選ぶ')}</span>
          </button>
        </div>
      </div>

      {/* 5 Workshop Upgrade Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
        {upgrades.map((up) => (
          <button
            key={up.key}
            type="button"
            disabled={up.maxed || xmasBusy}
            onClick={() => !up.maxed && buyXmasUpgrade(up.key)}
            className={`text-left rounded-2xl border p-3 transition-all flex flex-col justify-between gap-2 min-h-[90px] ${
              up.maxed
                ? 'border-emerald-500/30 bg-emerald-500/5 opacity-80 cursor-default'
                : 'border-slate-200 dark:border-slate-700/80 bg-white/80 dark:bg-slate-900/65 hover:border-sky-400/60 hover:bg-sky-50/70 dark:hover:bg-slate-800/80 cursor-pointer active:scale-[0.98]'
            }`}
          >
            <div className="space-y-0.5 min-w-0">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {up.label}
              </div>
              <div className="font-num font-bold text-sm text-slate-900 dark:text-white truncate">
                {up.value}
              </div>
            </div>
            <div className="flex items-center justify-between gap-1 text-[10.5px] font-num font-bold">
              {up.maxed ? (
                <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                  <Check className="w-3 h-3" />
                  MAX
                </span>
              ) : (
                <>
                  <span className="text-sky-600 dark:text-sky-300 truncate">{up.sub}</span>
                  <span className="text-amber-600 dark:text-amber-300 shrink-0">
                    {up.cost?.toLocaleString()} {POINT_UNIT}
                  </span>
                </>
              )}
            </div>
          </button>
        ))}
      </div>

      {/* Unopened Gift Inbox */}
      {inboxList.length > 0 && (
        <div className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-bold text-slate-800 dark:text-slate-100">
              {t(
                `📬 กล่องของขวัญจากเพื่อนรอเปิด (${inboxList.length})`,
                `📬 Gifts Waiting from Friends (${inboxList.length})`,
                `📬 フレンドからの未開封ギフト (${inboxList.length})`
              )}
            </div>
            {inboxList.length > 1 && (
              <button
                type="button"
                disabled={xmasBusy}
                onClick={openAllInboxGifts}
                className="min-h-[36px] px-3 py-1 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer"
              >
                {t('เปิดทั้งหมดทีเดียว', 'Open All Gifts', 'すべて開封')}
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {inboxList.slice(0, 9).map((g) => {
              const r = TIER_TO_RARITY[g.tier] || 'common';
              return (
                <button
                  key={g.id}
                  type="button"
                  disabled={xmasBusy}
                  onClick={() => g.id && openInboxGift(g.id)}
                  className={`text-left rounded-xl border p-2.5 transition-all hover:scale-[1.01] disabled:opacity-50 cursor-pointer flex flex-col gap-1 ${
                    TIER_CARD_STYLE[g.tier] || TIER_CARD_STYLE.common
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold truncate text-slate-900 dark:text-white">
                      🎁 {g.fromName}
                    </span>
                    <TitleBadge
                      rawTitle={`+${g.pts} ${POINT_UNIT}`}
                      rarity={r}
                      lang={siteLang}
                      size="xs"
                      fallback={`+${g.pts} ${POINT_UNIT}`}
                    />
                  </div>
                  {g.wishMsg && (
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                      “{g.wishMsg}”
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Recipient Picker Modal */}
      {pickerOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPickerOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] p-5 shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                {t('เลือกผู้รับของขวัญ', 'Choose Recipient', '送り先を選択')}
              </h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="p-2 -mr-1 rounded-xl text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-700 dark:hover:text-white cursor-pointer"
                aria-label={t('ปิด', 'Close', '閉じる')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t('ค้นหาชื่อสมาชิก...', 'Search member name...', 'メンバー名を検索...')}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
            <div className="max-h-64 overflow-y-auto space-y-1.5 bgt-scroll">
              {filteredTargets.map((u) => (
                <button
                  key={u.uid}
                  type="button"
                  disabled={xmasBusy}
                  onClick={() => handleSendToUser(u)}
                  className="w-full min-h-[44px] flex items-center gap-2.5 p-2 rounded-xl hover:bg-emerald-500/10 disabled:opacity-50 text-left cursor-pointer"
                >
                  <AvatarFrame src={u.avatar} name={u.name} decorationId={u.decoration} size="xs" />
                  <span className="text-xs font-semibold truncate text-slate-900 dark:text-white">
                    {u.name}
                  </span>
                </button>
              ))}
              {filteredTargets.length === 0 && (
                <div className="text-center text-xs text-slate-400 py-6">
                  {t('ไม่พบรายชื่อสมาชิก', 'No members found', 'メンバーが見つかりません')}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
