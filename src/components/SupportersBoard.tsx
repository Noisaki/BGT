import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  Crown,
  Heart,
  Medal,
  Search,
  Shield,
  Sparkles,
  Star,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { formatDonationAmount, formatDonationTooltip } from '../lib/currency';
import { pickLang, type SiteLang } from '../lib/i18n';
import { formatNum, isSafeDbKey, isVerifiedVoteAdmin } from '../lib/rules';
import {
  formatSupporterDateTime,
  normalizeSupporterNameKey,
  resolveSupporterTier,
  useSupporters,
  type AggregatedSupporter,
  type SupporterEntry,
} from '../lib/supporters';

type BoardTab = 'top' | 'recent';

function getRankVisuals(rank: number): {
  cardClass: string;
  badgeClass: string;
  amountClass: string;
} {
  if (rank === 1) {
    return {
      cardClass:
        'border-amber-400/75 bg-gradient-to-br from-amber-500/18 via-yellow-500/10 to-orange-500/10 shadow-[0_0_0_1px_rgba(251,191,36,0.25),0_4px_14px_rgba(245,158,11,0.14)] dark:border-amber-400/65 dark:from-amber-500/20 dark:via-slate-900/80 dark:to-orange-950/35',
      badgeClass:
        'bg-gradient-to-br from-amber-300 to-amber-500 text-amber-950 shadow-sm border border-amber-200/80',
      amountClass: 'text-amber-600 dark:text-amber-300 text-xs sm:text-[13px]',
    };
  }
  if (rank === 2) {
    return {
      cardClass:
        'border-slate-300/90 bg-gradient-to-br from-slate-200/55 via-white/80 to-slate-100/60 dark:border-slate-400/45 dark:from-slate-400/15 dark:via-slate-900/75 dark:to-slate-900/55',
      badgeClass:
        'bg-gradient-to-br from-slate-100 to-slate-300 text-slate-800 border border-slate-300/90',
      amountClass: 'text-slate-700 dark:text-slate-200 text-[11px]',
    };
  }
  if (rank === 3) {
    return {
      cardClass:
        'border-orange-300/75 bg-gradient-to-br from-orange-200/40 via-amber-50/75 to-white/75 dark:border-orange-500/40 dark:from-orange-500/14 dark:via-slate-900/75 dark:to-slate-900/55',
      badgeClass:
        'bg-gradient-to-br from-orange-200 to-amber-600 text-orange-950 border border-orange-300/80',
      amountClass: 'text-orange-700 dark:text-orange-300 text-[11px]',
    };
  }
  return {
    cardClass:
      'border-slate-200/75 dark:border-slate-700/60 bg-slate-50/75 dark:bg-slate-900/55',
    badgeClass:
      'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300/60 dark:border-slate-700',
    amountClass: 'text-emerald-600 dark:text-emerald-400 text-[11px]',
  };
}

function RankBadge({ rank }: { rank: number }) {
  const { badgeClass } = getRankVisuals(rank);
  if (rank === 1) {
    return (
      <span
        className={`inline-flex items-center justify-center gap-0.5 px-1.5 h-5 rounded-md font-num font-extrabold text-[10px] shrink-0 ${badgeClass}`}
        aria-label="#1"
      >
        <Crown className="w-3 h-3 shrink-0" />
        <span>#1</span>
      </span>
    );
  }
  if (rank === 2 || rank === 3) {
    return (
      <span
        className={`inline-flex items-center justify-center gap-0.5 px-1.5 h-5 rounded-md font-num font-bold text-[10px] shrink-0 ${badgeClass}`}
        aria-label={`#${rank}`}
      >
        <Medal className="w-2.5 h-2.5 shrink-0" />
        <span>#{rank}</span>
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center justify-center px-1.5 h-5 rounded-md font-num font-bold text-[10px] shrink-0 ${badgeClass}`}
      aria-label={`#${rank}`}
    >
      #{rank}
    </span>
  );
}

interface SupporterNameLinkProps {
  name: string;
  userId?: string;
  className?: string;
  prefix?: string;
  onOpenProfile: (uid: string) => void;
  titleHint: string;
}

function SupporterNameLink({
  name,
  userId,
  className = '',
  prefix,
  onOpenProfile,
  titleHint,
}: SupporterNameLinkProps) {
  const canLink = Boolean(userId && isSafeDbKey(userId));
  if (!canLink || !userId) {
    return (
      <span className={`truncate ${className}`} title={name}>
        {prefix ? `${prefix} ` : ''}
        {name}
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onOpenProfile(userId);
      }}
      title={titleHint}
      className={`inline-flex items-center gap-1 min-w-0 max-w-full text-left hover:underline decoration-sky-400 underline-offset-2 cursor-pointer group ${className}`}
    >
      <span className="truncate">
        {prefix ? `${prefix} ` : ''}
        {name}
      </span>
      <UserCheck className="w-3 h-3 text-sky-500 dark:text-sky-400 shrink-0 opacity-80 group-hover:opacity-100" />
    </button>
  );
}

export function getSupporterSymbolMeta(tierId: string | undefined | null): {
  level: number;
  icon: 'coffee' | 'star' | 'heart' | 'crown';
  label: Record<SiteLang, string>;
  pillClass: string;
} {
  const resolved = resolveSupporterTier(tierId);
  if (resolved.id === 'special') {
    return {
      level: 4,
      icon: 'crown',
      label: {
        th: 'กระปุกทองคำ',
        en: 'Golden Jar',
        ja: '黄金ジャー',
        ko: '황금 저금통',
        zh: '黄金能量罐',
      },
      pillClass:
        'bg-amber-500/15 border-amber-400/45 text-amber-700 dark:text-amber-200',
    };
  }
  if (resolved.id === 'guardian') {
    return {
      level: 3,
      icon: 'heart',
      label: {
        th: 'หัวใจดวงโต',
        en: 'Big Heart',
        ja: '大きなハート',
        ko: '큰 마음',
        zh: '满满爱心',
      },
      pillClass:
        'bg-pink-500/15 border-pink-400/40 text-pink-700 dark:text-pink-200',
    };
  }
  if (resolved.id === 'chronicle') {
    return {
      level: 2,
      icon: 'star',
      label: {
        th: 'ดาวประกาย',
        en: 'Shining Star',
        ja: '輝く星',
        ko: '빛나는 별',
        zh: '闪亮星光',
      },
      pillClass:
        'bg-sky-500/15 border-sky-400/40 text-sky-700 dark:text-sky-200',
    };
  }
  return {
    level: 1,
    icon: 'coffee',
    label: {
      th: 'กาแฟอุ่นใจ',
      en: 'Warm Coffee',
      ja: '温かいコーヒー',
      ko: '따뜻한 커피',
      zh: '暖心咖啡',
    },
    pillClass:
      'bg-emerald-500/15 border-emerald-400/40 text-emerald-700 dark:text-emerald-200',
  };
}

export function SupporterSymbolBadge({
  tierId,
  siteLang,
  compact = false,
}: {
  tierId: string | undefined | null;
  siteLang: SiteLang;
  compact?: boolean;
}) {
  const meta = getSupporterSymbolMeta(tierId);
  const IconComp =
    meta.icon === 'crown'
      ? Crown
      : meta.icon === 'heart'
        ? Heart
        : meta.icon === 'star'
          ? Star
          : Coffee;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg border font-semibold whitespace-nowrap ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-[10.5px]'
      } ${meta.pillClass}`}
      title={meta.label[siteLang]}
    >
      <IconComp className={`${compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} shrink-0`} />
      {!compact && <span>{meta.label[siteLang]}</span>}
      <span className="inline-flex items-center gap-0.5 opacity-85" aria-hidden="true">
        {Array.from({ length: meta.level }).map((_, idx) => (
          <Star key={idx} className="w-2.5 h-2.5 fill-current" />
        ))}
      </span>
    </span>
  );
}

const JAR_STEP = 10;

function computeEncouragementJar(recordCount: number, supporterCount: number) {
  const safeRecords = Math.max(0, Number(recordCount) || 0);
  const safeSupporters = Math.max(0, Number(supporterCount) || 0);
  const level = safeRecords === 0 ? 1 : Math.floor((safeRecords - 1) / JAR_STEP) + 1;
  const inCurrentJar = safeRecords === 0 ? 0 : ((safeRecords - 1) % JAR_STEP) + 1;
  const percent = Math.min(100, Math.round((inCurrentJar / JAR_STEP) * 100));
  return {
    level,
    inCurrentJar,
    goal: JAR_STEP,
    percent,
    totalCount: safeRecords,
    supporterCount: safeSupporters,
  };
}

interface EncouragementJarSummaryProps {
  siteLang: SiteLang;
  supporterCount: number;
  recordCount: number;
  totalVisibleAmount: number;
  isAdmin: boolean;
  compact?: boolean;
}

function EncouragementJarSummary({
  siteLang,
  supporterCount,
  recordCount,
  totalVisibleAmount,
  isAdmin,
  compact = false,
}: EncouragementJarSummaryProps) {
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) =>
    pickLang(siteLang, values);
  const jar = computeEncouragementJar(recordCount, supporterCount);

  return (
    <div className="space-y-2.5">
      <div className={`grid grid-cols-1 min-[440px]:grid-cols-12 ${compact ? 'gap-2' : 'gap-2.5'}`}>
        {/* Supporter Count Card */}
        <div
          className={`min-[440px]:col-span-4 rounded-2xl border border-emerald-400/35 bg-emerald-500/10 flex flex-col items-center justify-center text-center min-w-0 ${
            compact ? 'px-3 py-2' : 'px-3.5 py-3'
          }`}
        >
          <div
            className={`font-num font-extrabold text-emerald-600 dark:text-emerald-300 leading-tight ${
              compact ? 'text-base sm:text-lg' : 'text-lg sm:text-xl'
            }`}
          >
            {formatNum(supporterCount)}
          </div>
          <div className={`${compact ? 'text-[10px]' : 'text-[11px]'} text-slate-600 dark:text-slate-300 mt-0.5`}>
            {t({
              th: 'ผู้สนับสนุนใจดี (คน)',
              en: 'Kind Supporters',
              ja: 'サポーター総数',
              ko: '전체 후원자 수',
              zh: '暖心支持者',
            })}
          </div>
        </div>

        {/* Encouragement Jar / Energy Progress Bar */}
        <div
          className={`min-[440px]:col-span-8 rounded-2xl border border-rose-400/35 bg-gradient-to-br from-rose-500/10 via-amber-500/10 to-orange-500/10 flex flex-col justify-center gap-1.5 min-w-0 ${
            compact ? 'px-3 py-2' : 'px-4 py-3'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-1.5 min-w-0">
            <div className="inline-flex items-center gap-1.5 font-display font-bold text-xs text-rose-700 dark:text-rose-200 min-w-0">
              <Coffee className="w-3.5 h-3.5 text-amber-600 dark:text-amber-300 shrink-0" />
              <span className="truncate">
                {t({
                  th: `กระปุกกำลังใจ • ใบที่ ${jar.level}`,
                  en: `Kindness Jar • #${jar.level}`,
                  ja: `応援ジャー • #${jar.level}`,
                  ko: `응원 저금통 • #${jar.level}`,
                  zh: `暖心能量罐 • 第 ${jar.level} 罐`,
                })}
              </span>
            </div>
            <div className="inline-flex items-center gap-1 font-num text-[11px] font-bold text-rose-600 dark:text-rose-300 whitespace-nowrap">
              <Heart className="w-3 h-3 fill-current shrink-0" />
              <span>
                {t({
                  th: `รวม ${formatNum(jar.totalCount)} แก้วใจ`,
                  en: `${formatNum(jar.totalCount)} cheers`,
                  ja: `計 ${formatNum(jar.totalCount)} 回`,
                  ko: `총 ${formatNum(jar.totalCount)}회`,
                  zh: `共 ${formatNum(jar.totalCount)} 份心意`,
                })}
              </span>
            </div>
          </div>

          <div
            className="h-2.5 w-full rounded-full bg-white/80 dark:bg-slate-900/75 border border-rose-300/40 dark:border-rose-500/25 overflow-hidden"
            role="progressbar"
            aria-valuenow={jar.percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={t({
              th: 'หลอดพลังงานกระปุกกำลังใจ',
              en: 'Kindness jar progress',
              ja: '応援ジャー進捗',
              ko: '응원 저금통 진행률',
              zh: '暖心能量罐进度',
            })}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-400 via-amber-400 to-emerald-400 transition-all duration-500"
              style={{ width: `${Math.max(recordCount > 0 ? 8 : 0, jar.percent)}%` }}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
              <span>
                {t({
                  th: `เติมพลังใจได้ ${jar.inCurrentJar}/${jar.goal} ในกระปุกนี้`,
                  en: `${jar.inCurrentJar}/${jar.goal} cheers in this jar`,
                  ja: `このジャーに ${jar.inCurrentJar}/${jar.goal}`,
                  ko: `현재 저금통 ${jar.inCurrentJar}/${jar.goal}`,
                  zh: `本罐进度 ${jar.inCurrentJar}/${jar.goal}`,
                })}
              </span>
            </span>
            <span className="font-num font-bold text-amber-700 dark:text-amber-300">
              {jar.percent}%
            </span>
          </div>
        </div>
      </div>

      {/* Admin-only Real Total THB Bar */}
      {isAdmin && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-300">
            <Shield className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t({
                th: '[Admin] ยอดรวมจริงในระบบ (ซ่อนจากผู้ชมทั่วไป)',
                en: '[Admin] Real public total (hidden from visitors)',
                ja: '[Admin] 実合計額（一般ユーザーには非表示）',
                ko: '[Admin] 실제 합계 금액 (일반 사용자 비공개)',
                zh: '[Admin] 系统真实总额（对普通访客隐藏）',
              })}
            </span>
          </span>
          <span
            className="font-num font-extrabold text-amber-700 dark:text-amber-200 whitespace-nowrap"
            title={formatDonationTooltip(totalVisibleAmount, siteLang)}
          >
            {formatDonationAmount(totalVisibleAmount, siteLang)}
            {siteLang !== 'th' && (
              <span className="ml-1.5 text-[10px] font-semibold opacity-75">
                ({formatDonationAmount(totalVisibleAmount, 'th')})
              </span>
            )}
          </span>
        </div>
      )}
    </div>
  );
}

interface SupportersBoardProps {
  siteLang: SiteLang;
  onGoDonate: () => void;
}

export function SupportersBoard({ siteLang, onGoDonate }: SupportersBoardProps) {
  const { setHoverUser, currentUser } = useApp();
  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) =>
    pickLang(siteLang, values);

  const { entries, topSupporters, totalVisibleAmount, loading } = useSupporters();
  const [tab, setTab] = useState<BoardTab>('top');
  const [modalOpen, setModalOpen] = useState(false);

  const hasAnyData = entries.length > 0;
  const profileHint = t({
    th: 'คลิกเพื่อดูโปรไฟล์ผู้สนับสนุน',
    en: 'Click to view supporter profile',
    ja: 'クリックしてプロフィールを表示',
    ko: '클릭하여 프로필 보기',
    zh: '点击查看支持者资料',
  });
  const handleOpenProfile = (uid: string) => {
    setHoverUser({ uid });
  };

  return (
    <>
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-700/60 bg-white/80 dark:bg-[#111A2E]/75 backdrop-blur-md p-3.5 shadow-sm space-y-2.5">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display font-bold text-xs uppercase tracking-wide text-slate-900 dark:text-white flex items-center gap-1.5 min-w-0">
            <Heart className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400 shrink-0" />
            <span className="truncate">
              {t({
                th: 'ระดับยศ / ผู้สนับสนุน',
                en: 'Roles & Supporters',
                ja: 'ロール・サポーター',
                ko: '등급 / 후원자',
                zh: '等级与支持者',
              })}
            </span>
          </h2>
          {hasAnyData && (
            <span className="font-num text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-rose-500/10 border border-rose-400/30 text-rose-600 dark:text-rose-300 shrink-0">
              {topSupporters.length}
            </span>
          )}
        </div>

        {/* 2-Tab Switcher */}
        <div
          className="grid grid-cols-2 gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-900/90 border border-slate-200/70 dark:border-slate-800"
          role="tablist"
          aria-label={t({
            th: 'มุมมองรายชื่อผู้สนับสนุน',
            en: 'Supporter view tabs',
            ja: 'サポーター表示切替',
            ko: '후원자 보기 전환',
            zh: '支持者视图切换',
          })}
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'top'}
            onClick={() => setTab('top')}
            className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer whitespace-nowrap ${
              tab === 'top'
                ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-300 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Trophy className="w-3 h-3 shrink-0" />
            <span>
              {t({
                th: 'สูงสุด (Top)',
                en: 'Top',
                ja: 'トップ',
                ko: '최고 (Top)',
                zh: '最高 (Top)',
              })}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'recent'}
            onClick={() => setTab('recent')}
            className={`inline-flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-[10.5px] font-bold transition-all cursor-pointer whitespace-nowrap ${
              tab === 'recent'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-300 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Clock className="w-3 h-3 shrink-0" />
            <span>
              {t({
                th: 'ล่าสุด (Recent)',
                en: 'Recent',
                ja: '最新',
                ko: '최신 (Recent)',
                zh: '最新 (Recent)',
              })}
            </span>
          </button>
        </div>

        {/* Scrollable Full List (Never truncates old supporters) */}
        {loading && !hasAnyData ? (
          <div className="py-4 text-center text-[11px] text-slate-400">
            {t({
              th: 'กำลังโหลดรายชื่อ...',
              en: 'Loading supporters...',
              ja: '読み込み中...',
              ko: '불러오는 중...',
              zh: '加载中...',
            })}
          </div>
        ) : !hasAnyData ? (
          <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
            {t({
              th: 'บอร์ดผู้สนับสนุนกำลังเปิดใช้งาน — ร่วมสนับสนุนทีมแปลเพื่อปลดล็อกยศและกรอบโปรไฟล์พิเศษ',
              en: 'The supporter board is active — support the team to unlock special roles and profile frames.',
              ja: 'サポーターボードは稼働中です。チームを支援して特別なロールやフレームを獲得できます。',
              ko: '후원자 보드가 운영 중입니다. 번역 팀을 응원하고 특별 등급과 프로필 프레임을 받아보세요.',
              zh: '支持者榜单已开放，支持翻译团队即可解锁专属身份与头像框。',
            })}
          </p>
        ) : tab === 'top' ? (
          <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1 bgt-scroll">
            {topSupporters.map((s) => {
              const tierMeta = resolveSupporterTier(s.tier);
              const visuals = getRankVisuals(s.rank);
              const dateText = formatSupporterDateTime(s.latestAt, siteLang);

              return (
                <div
                  key={s.key}
                  className={`rounded-xl border px-2.5 py-2 space-y-1 transition-colors ${visuals.cardClass}`}
                >
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <RankBadge rank={s.rank} />
                      <SupporterNameLink
                        name={s.name}
                        userId={s.userId}
                        onOpenProfile={handleOpenProfile}
                        titleHint={profileHint}
                        className={`text-[11px] font-bold ${
                          s.rank === 1
                            ? 'text-amber-900 dark:text-amber-100'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      />
                    </div>
                    <div className="shrink-0 text-right">
                      {isAdmin ? (
                        s.hasVisibleAmount ? (
                          <span
                            className={`font-num font-extrabold whitespace-nowrap ${visuals.amountClass}`}
                            title={formatDonationTooltip(s.totalAmount, siteLang)}
                          >
                            {formatDonationAmount(s.totalAmount, siteLang)}
                          </span>
                        ) : (
                          <span className="text-[9.5px] font-semibold text-slate-400 whitespace-nowrap">
                            {t({
                              th: 'ซ่อนยอด',
                              en: 'Hidden',
                              ja: '非公開',
                              ko: '비공개',
                              zh: '隐藏',
                            })}
                          </span>
                        )
                      ) : (
                        <SupporterSymbolBadge tierId={s.tier} siteLang={siteLang} compact />
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-1.5 text-[10px] min-w-0">
                    <span className="text-slate-600 dark:text-slate-300 truncate">
                      {tierMeta.emoji} {tierMeta.label[siteLang]}
                    </span>
                    {s.donationCount > 1 && (
                      <span className="font-num text-[9.5px] font-semibold px-1.5 py-0.2 rounded bg-slate-900/5 dark:bg-white/10 text-slate-500 dark:text-slate-300 shrink-0">
                        {s.donationCount}x
                      </span>
                    )}
                  </div>

                  <div className="text-[9.5px] font-num text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                    <Clock className="w-2.5 h-2.5 shrink-0 opacity-70" />
                    <span className="truncate">{dateText}</span>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-1.5 max-h-[340px] overflow-y-auto pr-1 bgt-scroll">
            {entries.map((s) => {
              const tierMeta = resolveSupporterTier(s.tier);
              const dateText = formatSupporterDateTime(s.createdAt, siteLang);
              const hasAmt = !s.hideAmount && typeof s.amount === 'number' && s.amount > 0;

              return (
                <div
                  key={s.id}
                  className="rounded-xl border border-slate-200/75 dark:border-slate-700/60 bg-slate-50/75 dark:bg-slate-900/55 px-2.5 py-2 space-y-0.5"
                >
                  <div className="flex items-center justify-between gap-2 min-w-0">
                    <SupporterNameLink
                      name={s.name}
                      prefix={tierMeta.emoji}
                      userId={s.userId}
                      onOpenProfile={handleOpenProfile}
                      titleHint={profileHint}
                      className="text-[11px] font-bold text-slate-900 dark:text-white flex-1"
                    />
                    <div className="shrink-0">
                      {isAdmin ? (
                        hasAmt ? (
                          <span
                            className="text-[11px] font-num font-extrabold text-emerald-600 dark:text-emerald-400 whitespace-nowrap"
                            title={formatDonationTooltip(s.amount ?? 0, siteLang)}
                          >
                            {formatDonationAmount(s.amount ?? 0, siteLang)}
                          </span>
                        ) : (
                          <span className="text-[9.5px] font-semibold text-slate-400 whitespace-nowrap">
                            {t({
                              th: 'ซ่อนยอด',
                              en: 'Hidden',
                              ja: '非公開',
                              ko: '비공개',
                              zh: '隐藏',
                            })}
                          </span>
                        )
                      ) : (
                        <SupporterSymbolBadge tierId={s.tier} siteLang={siteLang} compact />
                      )}
                    </div>
                  </div>

                  <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    {tierMeta.label[siteLang]}
                  </div>

                  <div className="text-[9.5px] font-num text-slate-500 dark:text-slate-400 flex items-center gap-1 truncate">
                    <Clock className="w-2.5 h-2.5 shrink-0 opacity-70" />
                    <span className="truncate">{dateText}</span>
                  </div>

                  {s.note && (
                    <p className="text-[10px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug pt-0.5">
                      {s.note}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Action Button -> Full Modal */}
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold transition-colors cursor-pointer"
        >
          <span>
            {t({
              th: 'ดูรายละเอียดการสนับสนุน',
              en: 'Support Details',
              ja: '支援の詳細を見る',
              ko: '후원 상세 보기',
              zh: '查看支持详情',
            })}
          </span>
        </button>
      </div>

      {modalOpen && (
        <SupportersDetailModal
          siteLang={siteLang}
          initialTab={tab}
          entries={entries}
          topSupporters={topSupporters}
          totalVisibleAmount={totalVisibleAmount}
          onClose={() => setModalOpen(false)}
          onGoDonate={() => {
            setModalOpen(false);
            onGoDonate();
          }}
          onOpenProfile={handleOpenProfile}
          profileHint={profileHint}
        />
      )}
    </>
  );
}

export type SupporterSortMode = 'top' | 'recent';
type DetailModalTab = 'all' | 'history';

function sortAggregatedSupporters(
  list: AggregatedSupporter[],
  sortMode: SupporterSortMode
): AggregatedSupporter[] {
  if (sortMode === 'top') return list;
  return [...list].sort((a, b) => {
    const aTs = Number.isFinite(a.latestAt) && a.latestAt > 0 ? a.latestAt : 0;
    const bTs = Number.isFinite(b.latestAt) && b.latestAt > 0 ? b.latestAt : 0;
    if (bTs !== aTs) return bTs - aTs;
    const aAmt = a.hasVisibleAmount ? Number(a.totalAmount) || 0 : -1;
    const bAmt = b.hasVisibleAmount ? Number(b.totalAmount) || 0 : -1;
    if (bAmt !== aAmt) return bAmt - aAmt;
    return String(a.name || '').localeCompare(String(b.name || ''), 'th');
  });
}

interface AllKindSupportersListProps {
  siteLang: SiteLang;
  supporters: AggregatedSupporter[];
  sortMode: SupporterSortMode;
  query: string;
  loading?: boolean;
  isAdmin: boolean;
  onOpenProfile: (uid: string) => void;
  profileHint: string;
  maxHeightClass?: string;
}

function AllKindSupportersList({
  siteLang,
  supporters,
  sortMode,
  query,
  loading = false,
  isAdmin,
  onOpenProfile,
  profileHint,
  maxHeightClass = 'max-h-[430px] sm:max-h-[448px]',
}: AllKindSupportersListProps) {
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) =>
    pickLang(siteLang, values);
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  const normQuery = normalizeSupporterNameKey(query);

  const visibleSupporters = useMemo(() => {
    const ordered = sortAggregatedSupporters(supporters, sortMode);
    if (!normQuery) return ordered;
    return ordered.filter((s) => {
      const nameKey = normalizeSupporterNameKey(s.name);
      const noteKey = normalizeSupporterNameKey(s.latestNote);
      return (
        (s.key || '').includes(normQuery) ||
        nameKey.includes(normQuery) ||
        noteKey.includes(normQuery)
      );
    });
  }, [supporters, sortMode, normQuery]);

  if (loading && supporters.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-slate-400">
        {t({
          th: 'กำลังโหลดรายชื่อผู้สนับสนุนใจดี...',
          en: 'Loading supporters...',
          ja: 'サポーターを読み込み中...',
          ko: '후원자 명단을 불러오는 중...',
          zh: '正在加载支持者名单...',
        })}
      </div>
    );
  }

  if (supporters.length === 0) {
    return (
      <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-900/40 space-y-1.5">
        <div className="text-2xl">💝</div>
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200">
          {t({
            th: 'ยังไม่มีรายชื่อผู้สนับสนุนในขณะนี้',
            en: 'No supporters listed yet',
            ja: 'まだサポーターが登録されていません',
            ko: '아직 등록된 후원자가 없습니다',
            zh: '暂无支持者名单',
          })}
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {t({
            th: 'ขอบคุณทุกกำลังใจที่คอยติดตามผลงานเกมแปลไทยของทีม BGT ครับ',
            en: 'Thank you for supporting BGT Thai game translations!',
            ja: 'BGTのタイ語翻訳活動を応援いただきありがとうございます。',
            ko: 'BGT 태국어 번역을 응원해 주셔서 감사합니다!',
            zh: '感谢大家一直支持 BGT 的泰语游戏汉化项目！',
          })}
        </p>
      </div>
    );
  }

  if (visibleSupporters.length === 0) {
    return (
      <div className="py-10 text-center text-xs text-slate-400">
        {t({
          th: 'ไม่พบรายชื่อผู้สนับสนุนที่ตรงกับคำค้นหา',
          en: 'No matching supporters found.',
          ja: '該当するサポーターは見つかりませんでした。',
          ko: '일치하는 후원자가 없습니다.',
          zh: '未找到匹配的支持者。',
        })}
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className={`space-y-2 overflow-y-auto pr-1.5 bgt-scroll ${maxHeightClass}`}>
        {visibleSupporters.map((s) => {
          const tierMeta = resolveSupporterTier(s.tier);
          const showRank = sortMode === 'top';
          const visuals = showRank ? getRankVisuals(s.rank) : getRankVisuals(999);
          const isExpanded = expandedKey === s.key;
          const latestLabel = formatSupporterDateTime(s.latestAt, siteLang);
          const hasHistory = Array.isArray(s.history) && s.history.length > 0;
          const donationCount = Number(s.donationCount) || 0;

          return (
            <div
              key={s.key}
              className={`rounded-2xl border overflow-hidden transition-colors ${visuals.cardClass}`}
            >
              <div className="px-3 sm:px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-start sm:items-center gap-2.5 min-w-0 flex-1">
                  {showRank && <RankBadge rank={s.rank} />}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <SupporterNameLink
                        name={s.name || '-'}
                        userId={s.userId}
                        onOpenProfile={onOpenProfile}
                        titleHint={profileHint}
                        className="font-bold text-sm text-slate-900 dark:text-white"
                      />
                      <span
                        className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap ${tierMeta.badgeClass}`}
                      >
                        {tierMeta.emoji} {tierMeta.label[siteLang]}
                      </span>
                    </div>

                    <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="font-num inline-flex items-center gap-1 whitespace-nowrap">
                        <Clock className="w-3 h-3 shrink-0 opacity-75" />
                        <span>{latestLabel}</span>
                      </span>
                      {donationCount > 0 && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-slate-900/5 dark:bg-white/10 text-slate-600 dark:text-slate-300 text-[10px] font-semibold whitespace-nowrap">
                          {t({
                            th: `สนับสนุน ${donationCount} ครั้ง`,
                            en: `${donationCount} ${donationCount > 1 ? 'times' : 'time'}`,
                            ja: `${donationCount}回支援`,
                            ko: `${donationCount}회 후원`,
                            zh: `共 ${donationCount} 次`,
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-0 sm:pl-2 border-t sm:border-t-0 border-slate-200/60 dark:border-slate-700/50 pt-2 sm:pt-0">
                  <div className="text-left sm:text-right flex items-center gap-1.5">
                    {isAdmin ? (
                      s.hasVisibleAmount ? (
                        <div
                          className={`font-num font-extrabold text-sm sm:text-base whitespace-nowrap ${visuals.amountClass}`}
                          title={formatDonationTooltip(s.totalAmount, siteLang)}
                        >
                          {formatDonationAmount(s.totalAmount, siteLang)}
                        </div>
                      ) : (
                        <div className="text-xs font-semibold text-slate-400 whitespace-nowrap">
                          {t({
                            th: 'ซ่อนยอด',
                            en: 'Hidden',
                            ja: '非公開',
                            ko: '비공개',
                            zh: '隐藏',
                          })}
                        </div>
                      )
                    ) : (
                      <SupporterSymbolBadge tierId={s.tier} siteLang={siteLang} />
                    )}
                  </div>

                  {hasHistory && (
                    <button
                      type="button"
                      onClick={() => setExpandedKey(isExpanded ? null : s.key)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/85 dark:bg-slate-800/85 text-[10.5px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer hover:border-emerald-400/50 whitespace-nowrap"
                    >
                      <span>
                        {t({
                          th: 'ประวัติ',
                          en: 'Log',
                          ja: '履歴',
                          ko: '내역',
                          zh: '记录',
                        })}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-3 h-3" />
                      ) : (
                        <ChevronDown className="w-3 h-3" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {isExpanded && hasHistory && (
                <div className="border-t border-slate-200/70 dark:border-slate-700/60 bg-white/65 dark:bg-slate-950/40 px-3 sm:px-4 py-2.5 space-y-1.5">
                  {s.history.map((h) => {
                    const hTier = resolveSupporterTier(h.tier);
                    const hHasAmt = !h.hideAmount && typeof h.amount === 'number' && h.amount > 0;
                    return (
                      <div
                        key={h.id}
                        className="flex flex-wrap items-center justify-between gap-2 text-xs py-1 border-b last:border-b-0 border-slate-200/50 dark:border-slate-800/70"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                            <span className="font-num text-slate-500 dark:text-slate-400 whitespace-nowrap">
                              {formatSupporterDateTime(h.createdAt, siteLang)}
                            </span>
                            <span className="text-slate-400">•</span>
                            <span className="text-slate-700 dark:text-slate-200">
                              {hTier.emoji} {hTier.label[siteLang]}
                            </span>
                          </div>
                          {h.note && (
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 break-words">
                              {h.note}
                            </p>
                          )}
                        </div>
                        <div className="shrink-0 font-num font-bold text-xs">
                          {isAdmin ? (
                            hHasAmt ? (
                              <span
                                className="text-emerald-600 dark:text-emerald-400 whitespace-nowrap"
                                title={formatDonationTooltip(h.amount ?? 0, siteLang)}
                              >
                                {formatDonationAmount(h.amount ?? 0, siteLang)}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-normal whitespace-nowrap">
                                {t({
                                  th: 'ซ่อนยอด',
                                  en: 'Hidden',
                                  ja: '非公開',
                                  ko: '비공개',
                                  zh: '隐藏',
                                })}
                              </span>
                            )
                          ) : (
                            <SupporterSymbolBadge tierId={h.tier} siteLang={siteLang} compact />
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {visibleSupporters.length > 5 && (
        <div className="text-center text-[10.5px] text-slate-400 dark:text-slate-500 pt-0.5">
          {t({
            th: `เลื่อนในกรอบเพื่อดูผู้สนับสนุนใจดีทั้งหมด (${formatNum(visibleSupporters.length)} คน)`,
            en: `Scroll inside the box to view all ${formatNum(visibleSupporters.length)} kind supporters`,
            ja: `ボックス内をスクロールして全 ${formatNum(visibleSupporters.length)} 名を表示`,
            ko: `박스 안을 스크롤하여 전체 ${formatNum(visibleSupporters.length)}명을 확인하세요`,
            zh: `在框内滚动可查看全部 ${formatNum(visibleSupporters.length)} 位暖心支持者`,
          })}
        </div>
      )}
    </div>
  );
}

interface AllKindSupportersSectionProps {
  siteLang: SiteLang;
}

/**
 * Full, untruncated "ผู้สนับสนุนใจดีทั้งหมด" section synced with the live
 * supporters cache and slip approval flow (safe for legacy entries without timestamp/userId).
 */
export function AllKindSupportersSection({ siteLang }: AllKindSupportersSectionProps) {
  const { setHoverUser, currentUser } = useApp();
  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const { entries, topSupporters, totalVisibleAmount, loading } = useSupporters();
  const [sortMode, setSortMode] = useState<SupporterSortMode>('top');
  const [query, setQuery] = useState('');

  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) =>
    pickLang(siteLang, values);

  const profileHint = t({
    th: 'คลิกเพื่อดูโปรไฟล์ผู้สนับสนุน',
    en: 'Click to view supporter profile',
    ja: 'クリックしてプロフィールを表示',
    ko: '클릭하여 프로필 보기',
    zh: '点击查看支持者资料',
  });

  const handleOpenProfile = (uid: string) => {
    setHoverUser({ uid });
  };

  return (
    <section
      id="all-kind-supporters"
      className="rounded-3xl border border-rose-200/80 dark:border-rose-500/25 bg-white dark:bg-[#111A2E] p-5 sm:p-6 shadow-sm space-y-5"
    >
      {/* Warm Thank-You Header */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="space-y-1 min-w-0">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-500 dark:text-rose-400">
            <Heart className="w-3.5 h-3.5 fill-current shrink-0" />
            <span>ALL KIND SUPPORTERS</span>
          </div>
          <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white leading-snug">
            {t({
              th: 'ผู้สนับสนุนใจดีทั้งหมด',
              en: 'All Kind Supporters',
              ja: 'すべての優しいサポーター',
              ko: '모든 따뜻한 후원자분들',
              zh: '全体暖心支持者',
            })}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {t({
              th: 'ขอบคุณทุกท่านจากใจที่ร่วมสนับสนุนทีมแปล BGT แสดงรายชื่อครบทุกคนแบบไม่ตัดทิ้ง คลิกชื่อที่มีเครื่องหมายบัญชีเพื่อดูโปรไฟล์ได้เลยครับ',
              en: 'Heartfelt thanks to everyone supporting the BGT translation team. Every supporter is listed here — click verified account names to view their profile.',
              ja: 'BGT翻訳チームを支援してくださる皆様に心より感謝いたします。すべての支援者を掲載しています。アカウント連携済みの名前はクリックでプロフィールを表示できます。',
              ko: 'BGT 번역팀을 응원해 주시는 모든 분께 진심으로 감사드립니다. 모든 후원자가 빠짐없이 표시되며 계정 연동 이름은 클릭해 프로필을 볼 수 있습니다.',
              zh: '衷心感谢每一位支持 BGT 翻译团队的朋友！此处完整展示所有支持者，点击已绑定账号的名称即可查看个人资料。',
            })}
          </p>
        </div>
      </div>

      {/* Summary Stats: Supporter Count + Encouragement Jar (and Admin-only THB) */}
      <EncouragementJarSummary
        siteLang={siteLang}
        supporterCount={topSupporters.length}
        recordCount={entries.length}
        totalVisibleAmount={totalVisibleAmount}
        isAdmin={isAdmin}
      />

      {/* Sort & Search Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full sm:w-auto"
          role="group"
          aria-label={t({
            th: 'เรียงลำดับผู้สนับสนุน',
            en: 'Sort supporters',
            ja: '並び替え',
            ko: '정렬',
            zh: '排序方式',
          })}
        >
          <button
            type="button"
            onClick={() => setSortMode('top')}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
              sortMode === 'top'
                ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-300 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t({
                th: 'ยอดบริจาครวมสูงสุด',
                en: 'Highest Total',
                ja: '合計額順',
                ko: '최고 누적순',
                zh: '累计最高',
              })}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setSortMode('recent')}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
              sortMode === 'recent'
                ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-300 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {t({
                th: 'ล่าสุด',
                en: 'Latest',
                ja: '最新順',
                ko: '최신순',
                zh: '最新支持',
              })}
            </span>
          </button>
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t({
              th: 'ค้นหาชื่อผู้สนับสนุน...',
              en: 'Search supporter name...',
              ja: 'サポーター名を検索...',
              ko: '후원자 이름 검색...',
              zh: '搜索支持者名称...',
            })}
            className="w-full pl-8 pr-8 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={t({ th: 'ล้างคำค้นหา', en: 'Clear search', ja: '検索をクリア', ko: '검색어 지우기', zh: '清除搜索' })}
              className="p-0.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Compact Scrollable List (5-6 items visible at a time, all accessible via scroll) */}
      <AllKindSupportersList
        siteLang={siteLang}
        supporters={topSupporters}
        sortMode={sortMode}
        query={query}
        loading={loading}
        isAdmin={isAdmin}
        onOpenProfile={handleOpenProfile}
        profileHint={profileHint}
      />
    </section>
  );
}

interface SupportersDetailModalProps {
  siteLang: SiteLang;
  initialTab: BoardTab;
  entries: SupporterEntry[];
  topSupporters: AggregatedSupporter[];
  totalVisibleAmount: number;
  onClose: () => void;
  onGoDonate: () => void;
  onOpenProfile: (uid: string) => void;
  profileHint: string;
}

function SupportersDetailModal({
  siteLang,
  initialTab,
  entries,
  topSupporters,
  totalVisibleAmount,
  onClose,
  onGoDonate,
  onOpenProfile,
  profileHint,
}: SupportersDetailModalProps) {
  const { hoverUser, currentUser } = useApp();
  const isAdmin = isVerifiedVoteAdmin(currentUser);
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) =>
    pickLang(siteLang, values);

  const [tab, setTab] = useState<DetailModalTab>('all');
  const [sortMode, setSortMode] = useState<SupporterSortMode>(initialTab);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !hoverUser) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, hoverUser]);

  const normQuery = normalizeSupporterNameKey(query);

  const filteredHistory = useMemo(() => {
    if (!normQuery) return entries;
    return entries.filter(
      (e) =>
        normalizeSupporterNameKey(e.name).includes(normQuery) ||
        normalizeSupporterNameKey(e.note).includes(normQuery)
    );
  }, [entries, normQuery]);

  const modalContent = (
    <div
      className="fixed inset-0 z-[90] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t({
        th: 'ผู้สนับสนุนใจดีทั้งหมด',
        en: 'All Kind Supporters',
        ja: 'すべての優しいサポーター',
        ko: '모든 따뜻한 후원자분들',
        zh: '全体暖心支持者',
      })}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-rose-50/80 via-slate-50/90 to-amber-50/70 dark:from-rose-950/25 dark:via-slate-900/90 dark:to-amber-950/20 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Heart className="w-5 h-5 text-rose-500 fill-rose-500/20 shrink-0" />
              <span className="truncate">
                {t({
                  th: 'ผู้สนับสนุนใจดีทั้งหมด',
                  en: 'All Kind Supporters',
                  ja: 'すべての優しいサポーター',
                  ko: '모든 따뜻한 후원자분들',
                  zh: '全体暖心支持者',
                })}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t({
                th: 'ขอบคุณทุกท่านที่สนับสนุนทีมแปล BGT • แสดงครบทุกคนและทุกประวัติย้อนหลังแบบไม่ตัดทิ้ง',
                en: 'Thank you for supporting BGT • Every supporter and full history is shown without limits.',
                ja: 'BGTへのご支援ありがとうございます。すべての支援者と履歴を表示しています。',
                ko: 'BGT 후원에 감사드립니다. 모든 후원자와 전체 내역을 빠짐없이 표시합니다.',
                zh: '感谢支持 BGT 翻译团队！完整展示所有支持者与全部历史记录。',
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t({ th: 'ปิด', en: 'Close', ja: '閉じる', ko: '닫기', zh: '关闭' })}
            className="p-2 rounded-full bg-slate-200/70 hover:bg-slate-300 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Stats + Controls */}
        <div className="shrink-0 px-4 sm:px-5 pt-3.5 pb-3 space-y-3 border-b border-slate-100 dark:border-slate-800/80">
          <EncouragementJarSummary
            siteLang={siteLang}
            supporterCount={topSupporters.length}
            recordCount={entries.length}
            totalVisibleAmount={totalVisibleAmount}
            isAdmin={isAdmin}
            compact
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            {/* Primary Modal Tabs */}
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full sm:w-auto">
              <button
                type="button"
                onClick={() => setTab('all')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  tab === 'all'
                    ? 'bg-white dark:bg-slate-800 text-rose-600 dark:text-rose-300 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Heart className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t({
                    th: 'ผู้สนับสนุนใจดีทั้งหมด',
                    en: 'All Supporters',
                    ja: 'サポーター一覧',
                    ko: '전체 후원자',
                    zh: '全部支持者',
                  })}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  tab === 'history'
                    ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-300 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {t({
                    th: 'ประวัติรายครั้งทั้งหมด',
                    en: 'Full Log',
                    ja: '全履歴ログ',
                    ko: '전체 내역',
                    zh: '全部记录',
                  })}
                </span>
              </button>
            </div>

            {/* Search */}
            <div className="relative flex-1 sm:max-w-xs w-full">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t({
                  th: 'ค้นหาชื่อหรือหมายเหตุ...',
                  en: 'Search name or note...',
                  ja: '名前・メモを検索...',
                  ko: '이름 또는 메모 검색...',
                  zh: '搜索名称或备注...',
                })}
                className="w-full pl-8 pr-8 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  aria-label={t({ th: 'ล้างคำค้นหา', en: 'Clear search', ja: 'クリア', ko: '지우기', zh: '清除' })}
                  className="p-0.5 rounded-full text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {tab === 'all' && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                {t({
                  th: 'เรียงตาม:',
                  en: 'Sort by:',
                  ja: '並び替え:',
                  ko: '정렬 기준:',
                  zh: '排序:',
                })}
              </span>
              <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setSortMode('top')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    sortMode === 'top'
                      ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-300 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Trophy className="w-3 h-3 shrink-0" />
                  <span>
                    {t({
                      th: 'ยอดบริจาครวมสูงสุด',
                      en: 'Highest Total',
                      ja: '合計額順',
                      ko: '최고 누적순',
                      zh: '累计最高',
                    })}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setSortMode('recent')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                    sortMode === 'recent'
                      ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-300 shadow-sm'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>
                    {t({
                      th: 'ล่าสุด',
                      en: 'Latest',
                      ja: '最新順',
                      ko: '최신순',
                      zh: '最新支持',
                    })}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 bgt-scroll">
          {tab === 'all' ? (
            <AllKindSupportersList
              siteLang={siteLang}
              supporters={topSupporters}
              sortMode={sortMode}
              query={query}
              isAdmin={isAdmin}
              onOpenProfile={onOpenProfile}
              profileHint={profileHint}
              maxHeightClass="max-h-[400px] sm:max-h-[420px]"
            />
          ) : filteredHistory.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">
              {t({
                th: 'ไม่พบประวัติการบริจาคที่ตรงกับคำค้นหา',
                en: 'No matching donation records found.',
                ja: '該当する支援履歴は見つかりませんでした。',
                ko: '일치하는 후원 내역이 없습니다.',
                zh: '未找到匹配的赞助记录。',
              })}
            </div>
          ) : (
            <div className="overflow-auto max-h-[400px] sm:max-h-[420px] rounded-2xl border border-slate-200 dark:border-slate-800 bgt-scroll">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10">
                  <tr className="bg-slate-100/95 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                      {t({ th: 'วันที่ - เวลา', en: 'Date & Time', ja: '日時', ko: '일시', zh: '时间' })}
                    </th>
                    <th className="py-2.5 px-3 font-bold">
                      {t({ th: 'ผู้สนับสนุน', en: 'Supporter', ja: '支援者', ko: '후원자', zh: '支持者' })}
                    </th>
                    <th className="py-2.5 px-3 font-bold whitespace-nowrap">
                      {t({ th: 'ยศ / ตำแหน่ง', en: 'Tier', ja: 'ロール', ko: '등급', zh: '等级' })}
                    </th>
                    <th className="py-2.5 px-3 font-bold text-right whitespace-nowrap">
                      {isAdmin
                        ? t({ th: 'จำนวนเงิน', en: 'Amount', ja: '金額', ko: '금액', zh: '金额' })
                        : t({ th: 'สัญลักษณ์กำลังใจ', en: 'Badge', ja: 'バッジ', ko: '상징', zh: '心意标志' })}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredHistory.map((e) => {
                    const tierMeta = resolveSupporterTier(e.tier);
                    const hasAmt = !e.hideAmount && typeof e.amount === 'number' && e.amount > 0;
                    return (
                      <tr
                        key={e.id}
                        className="bg-white dark:bg-[#111A2E]/60 hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-2.5 px-3 font-num text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatSupporterDateTime(e.createdAt, siteLang)}
                        </td>
                        <td className="py-2.5 px-3 min-w-[140px]">
                          <SupporterNameLink
                            name={e.name}
                            userId={e.userId}
                            onOpenProfile={onOpenProfile}
                            titleHint={profileHint}
                            className="font-bold text-slate-900 dark:text-white"
                          />
                          {e.note && (
                            <div className="text-[10.5px] text-slate-500 dark:text-slate-400 mt-0.5 break-words">
                              {e.note}
                            </div>
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md border text-[10px] font-semibold ${tierMeta.badgeClass}`}
                          >
                            {tierMeta.emoji} {tierMeta.label[siteLang]}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-num font-extrabold whitespace-nowrap">
                          {isAdmin ? (
                            hasAmt ? (
                              <span
                                className="text-emerald-600 dark:text-emerald-400"
                                title={formatDonationTooltip(e.amount ?? 0, siteLang)}
                              >
                                {formatDonationAmount(e.amount ?? 0, siteLang)}
                              </span>
                            ) : (
                              <span className="text-slate-400 font-normal text-[11px]">
                                {t({ th: 'ซ่อนยอด', en: 'Hidden', ja: '非公開', ko: '비공개', zh: '隐藏' })}
                              </span>
                            )
                          ) : (
                            <SupporterSymbolBadge tierId={e.tier} siteLang={siteLang} compact />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="shrink-0 px-4 sm:px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={onGoDonate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            <Heart className="w-3.5 h-3.5" />
            <span>
              {t({
                th: 'ร่วมสนับสนุนทีมแปล / แนบสลิป',
                en: 'Support Team / Submit Slip',
                ja: 'チームを支援する',
                ko: '팀 후원 / 영수증 제출',
                zh: '支持团队 / 提交凭证',
              })}
            </span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
          >
            {t({ th: 'ปิด', en: 'Close', ja: '閉じる', ko: '닫기', zh: '关闭' })}
          </button>
        </div>
      </div>
    </div>
  );

  if (typeof document === 'undefined') return modalContent;
  return createPortal(modalContent, document.body);
}
