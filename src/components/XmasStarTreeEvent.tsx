import { useMemo, useState } from 'react';
import { Gift, Send, Sparkles, Star, Users, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { POINT_UNIT } from '../lib/constants';
import { pickLang } from '../lib/i18n';
import { XMAS_EVENT_CONFIG, getXmasCommunityMilestone } from '../lib/rules';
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
    <svg viewBox="0 0 120 132" className="w-28 h-32 sm:w-36 sm:h-40 shrink-0 select-none drop-shadow-[0_6px_18px_rgba(16,185,129,0.28)]" aria-hidden="true">
      <defs>
        <linearGradient id="xTreeGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="55%" stopColor="#059669" />
          <stop offset="100%" stopColor="#065f46" />
        </linearGradient>
        <radialGradient id="xTreeGlow" cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor={pct >= 75 ? '#fde047' : '#34d399'} stopOpacity="0.28" />
          <stop offset="100%" stopColor="#065f46" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="60" cy="68" r="54" fill="url(#xTreeGlow)" />
      {/* Trunk */}
      <rect x="52" y="110" width="16" height="16" rx="3" fill="#78350f" />
      {/* Layers */}
      <polygon points="60,22 36,56 84,56" fill="url(#xTreeGrad)" />
      <polygon points="60,40 28,82 92,82" fill="url(#xTreeGrad)" />
      <polygon points="60,60 20,112 100,112" fill="url(#xTreeGrad)" />
      {/* Garland curves */}
      <path d="M40 53 Q60 62 80 53" fill="none" stroke="rgba(254,240,138,0.5)" strokeWidth="1.6" strokeDasharray="3 3" />
      <path d="M32 78 Q60 90 88 78" fill="none" stroke="rgba(254,240,138,0.5)" strokeWidth="1.8" strokeDasharray="3 3" />
      <path d="M24 106 Q60 118 96 106" fill="none" stroke="rgba(254,240,138,0.55)" strokeWidth="2" strokeDasharray="3 3" />
      {/* Dynamic ornaments lighting up as community stars grow */}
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
      {/* Top star */}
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
    xmasLegacyPerk,
    xmasBusy,
    xmasTodaySent,
    xmasAdventClaimedToday,
    xmasLastReveal,
    clearXmasLastReveal,
    claimXmasAdventGift,
    sendXmasGift,
    openInboxGift,
    openAllInboxGifts,
  } = useApp();

  const t = (th: string, en: string, ja: string) => pickLang(siteLang, { th, en, ja });

  const [wishMsg, setWishMsg] = useState('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [search, setSearch] = useState('');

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

  const myStars = Math.max(0, Math.floor(Number(myUserRecord.xmasStars) || 0));
  const sendsLeft = Math.max(0, XMAS_EVENT_CONFIG.DAILY_SEND_CAP - xmasTodaySent);

  const handleSendRandom = async () => {
    const res = await sendXmasGift(null, 1, wishMsg);
    if (res) setWishMsg('');
  };

  const handleSendToUser = async (target: GiftTarget) => {
    setPickerOpen(false);
    const res = await sendXmasGift(target.uid, 1, wishMsg);
    if (res) setWishMsg('');
  };

  return (
    <section className="rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-emerald-950/35 via-white to-sky-950/20 dark:from-[#071f1d] dark:via-[#0f172a] dark:to-[#1a1030] p-4 sm:p-6 space-y-5 shadow-lg shadow-emerald-950/10">
      {/* Header + Glowing Community Tree */}
      <div className="flex flex-col md:flex-row items-center gap-4 md:gap-6">
        <GlowingChristmasTree pct={milestone.pct} />
        <div className="flex-1 w-full space-y-3 text-center md:text-left">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-600 dark:text-emerald-300 text-[10.5px] font-bold tracking-wide">
              <Sparkles className="w-3.5 h-3.5" />
              <span>{t('เทศกาลคริสต์มาส 2026', 'CHRISTMAS 2026 EVENT', 'クリスマス 2026')}</span>
            </span>
            {xmasLegacyPerk.hasLegacyPerk && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-amber-700 dark:text-amber-300 text-[10.5px] font-bold">
                <Star className="w-3 h-3" />
                <span>
                  {t(
                    `โบนัสผู้ร่วมก่อตั้ง +${xmasLegacyPerk.bonusLuckPct}% ดวง`,
                    `Legacy Perk +${xmasLegacyPerk.bonusLuckPct}% Luck`,
                    `既存特典 +${xmasLegacyPerk.bonusLuckPct}% 幸運`
                  )}
                </span>
              </span>
            )}
          </div>

          <div>
            <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
              {t('🎄 ต้นคริสต์มาสชุมชน & Secret Santa', '🎄 Community Star Tree & Secret Santa', '🎄 みんなの星ツリー & シークレットサンタ')}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
              {t(
                'เปิดกล่องรายวันและส่งคำอวยพรให้เพื่อนๆ เพื่อร่วมกันจุดไฟต้นคริสต์มาสทั้งชุมชน (ซิงค์อัตโนมัติทั้งมือถือและคอม)',
                'Open daily gifts and send wishes to friends to light up our community tree together (synced across devices).',
                '毎日のギフト開封とフレンドへの祝福でツリーを輝かせよう！（スマホ・PC自動同期）'
              )}
            </p>
          </div>

          {/* Community Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-num">
              <span className="font-bold text-amber-600 dark:text-amber-300 flex items-center gap-1">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>
                  {milestone.totalStars.toLocaleString()} / {milestone.goal.toLocaleString()} ⭐ ({milestone.pct}%)
                </span>
              </span>
              <span className="text-slate-500 dark:text-slate-400">
                {t(`ดาวของคุณ: ${myStars}`, `Your Stars: ${myStars}`, `あなたの星: ${myStars}`)}
              </span>
            </div>
            <div className="h-3 rounded-full bg-slate-200 dark:bg-slate-800/90 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-amber-400 to-rose-400 transition-all duration-500"
                style={{ width: `${Math.max(milestone.pct > 0 ? 4 : 0, milestone.pct)}%` }}
              />
            </div>
            <div className="grid grid-cols-4 gap-1.5 pt-0.5">
              {milestone.milestones.map((m) => (
                <div
                  key={m.target}
                  className={`text-center py-1 rounded-lg text-[10px] font-num font-bold border ${
                    m.reached
                      ? 'bg-amber-500/20 border-amber-400/50 text-amber-700 dark:text-amber-200'
                      : 'bg-slate-100/70 dark:bg-slate-900/50 border-slate-200 dark:border-slate-800 text-slate-400'
                  }`}
                >
                  {m.reached ? '✨ ' : ''}
                  {m.target}%
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Reveal Banner (Celebrates Advent / Send / Inbox rewards) */}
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
                +{xmasLastReveal.pts} {POINT_UNIT} • +{xmasLastReveal.stars} ⭐
              </span>
            </div>
            {xmasLastReveal.toName && (
              <div className="text-[11px] text-slate-700 dark:text-slate-200 truncate">
                {xmasLastReveal.source === 'send'
                  ? t(`ส่งถึง ${xmasLastReveal.toName}`, `Sent to ${xmasLastReveal.toName}`, `${xmasLastReveal.toName}さんへ送信`)
                  : t(`จาก ${xmasLastReveal.toName}`, `From ${xmasLastReveal.toName}`, `${xmasLastReveal.toName}さんから`)}
                {xmasLastReveal.wishMsg ? ` — "${xmasLastReveal.wishMsg}"` : ''}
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

      {/* Two Clean Core Actions (Advent + Secret Santa) */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {/* Card 1: Daily Advent Gift */}
        <div className="rounded-2xl border border-amber-400/35 bg-white/80 dark:bg-slate-900/65 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Gift className="w-4 h-4 text-amber-500" />
                <span>{t('กล่องเทศกาลรายวัน', 'Daily Advent Gift', 'デイリーホリデーギフト')}</span>
              </div>
              <span className="font-num text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                1/1
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t(
                'เปิดฟรีวันละ 1 ครั้ง ลุ้นผลึก BGT สูงสุด 450 💠 และดาวจุดไฟต้นคริสต์มาส',
                'Claim free once a day for up to 450 💠 crystals and bonus community stars.',
                '1日1回無料開封！最大450💠クリスタルと星の祝福をゲット。'
              )}
            </p>
          </div>
          <button
            type="button"
            disabled={xmasBusy || xmasAdventClaimedToday}
            onClick={claimXmasAdventGift}
            className="w-full min-h-[44px] rounded-xl font-bold text-xs cursor-pointer transition-all disabled:opacity-55 disabled:cursor-not-allowed bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-amber-950 shadow-md shadow-amber-500/20"
          >
            {xmasAdventClaimedToday
              ? t('✅ วันนี้รับกล่องแล้ว — เจอกันพรุ่งนี้!', '✅ Claimed Today — See you tomorrow!', '✅ 本日受取済み — また明日！')
              : xmasBusy
                ? t('กำลังเปิดกล่อง...', 'Opening...', '開封中...')
                : t('🎁 เปิดกล่องเทศกาลวันนี้!', '🎁 Open Today’s Gift!', '🎁 今日のギフトを開ける！')}
          </button>
        </div>

        {/* Card 2: Secret Santa Wish */}
        <div className="rounded-2xl border border-rose-400/35 bg-white/80 dark:bg-slate-900/65 p-4 flex flex-col justify-between gap-3">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="font-display font-bold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <Send className="w-4 h-4 text-rose-500" />
                <span>{t('ส่งคำอวยพร Secret Santa', 'Secret Santa Wish', 'シークレットサンタ')}</span>
              </div>
              <span className="font-num text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-500/30">
                {sendsLeft}/{XMAS_EVENT_CONFIG.DAILY_SEND_CAP}
              </span>
            </div>
            <input
              type="text"
              value={wishMsg}
              maxLength={XMAS_EVENT_CONFIG.MAX_WISH_LEN}
              onChange={(e) => setWishMsg(e.target.value)}
              placeholder={t(
                'เขียนคำอวยพรสั้นๆ (ไม่ใส่ก็ได้)...',
                'Add a short holiday wish (optional)...',
                'ひとことメッセージを添える（任意）...'
              )}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950/70 text-xs focus:outline-none focus:ring-2 focus:ring-rose-500/40"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={xmasBusy || sendsLeft <= 0}
              onClick={handleSendRandom}
              className="min-h-[44px] px-3 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>{t('สุ่มส่งเพื่อน', 'Random Friend', 'ランダム送信')}</span>
            </button>
            <button
              type="button"
              disabled={xmasBusy || sendsLeft <= 0}
              onClick={() => setPickerOpen(true)}
              className="min-h-[44px] px-3 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed text-xs font-bold cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>{t('เลือกผู้รับ', 'Pick Member', '送り先を選ぶ')}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Unopened Gift Inbox (with One-Tap Open All) */}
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
            {inboxList.slice(0, 6).map((g) => {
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

      {/* Recipient Picker Modal (Backdrop-dismissable & Mobile-friendly) */}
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
                  <span className="text-xs font-semibold truncate text-slate-900 dark:text-white">{u.name}</span>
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
