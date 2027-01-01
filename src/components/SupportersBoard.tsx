import { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Clock,
  Crown,
  Heart,
  Medal,
  Search,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { pickLang, type SiteLang } from '../lib/i18n';
import { formatNum, isSafeDbKey } from '../lib/rules';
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

interface SupportersBoardProps {
  siteLang: SiteLang;
  onGoDonate: () => void;
}

export function SupportersBoard({ siteLang, onGoDonate }: SupportersBoardProps) {
  const { setHoverUser } = useApp();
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
                      {s.hasVisibleAmount ? (
                        <span className={`font-num font-extrabold whitespace-nowrap ${visuals.amountClass}`}>
                          {formatNum(s.totalAmount)} ฿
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
                      {hasAmt ? (
                        <span className="text-[11px] font-num font-extrabold text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                          {formatNum(s.amount)} ฿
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
  const t = <T,>(values: { th: T; en: T; ja: T; ko?: T; zh?: T }) =>
    pickLang(siteLang, values);

  const [tab, setTab] = useState<BoardTab>(initialTab);
  const [query, setQuery] = useState('');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const normQuery = normalizeSupporterNameKey(query);

  const filteredTop = useMemo(() => {
    if (!normQuery) return topSupporters;
    return topSupporters.filter(
      (s) =>
        s.key.includes(normQuery) ||
        normalizeSupporterNameKey(s.latestNote).includes(normQuery)
    );
  }, [topSupporters, normQuery]);

  const filteredRecent = useMemo(() => {
    if (!normQuery) return entries;
    return entries.filter(
      (e) =>
        normalizeSupporterNameKey(e.name).includes(normQuery) ||
        normalizeSupporterNameKey(e.note).includes(normQuery)
    );
  }, [entries, normQuery]);

  return (
    <div
      className="fixed inset-0 z-[90] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={t({
        th: 'รายชื่อผู้สนับสนุนทั้งหมด',
        en: 'All Supporters',
        ja: 'サポーター一覧',
        ko: '전체 후원자 목록',
        zh: '全部支持者列表',
      })}
    >
      <div
        className="w-full max-w-3xl max-h-[88vh] rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] shadow-2xl overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="shrink-0 px-5 py-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white flex items-center gap-2">
              <Heart className="w-5 h-5 text-rose-500 shrink-0" />
              <span className="truncate">
                {t({
                  th: 'ทำเนียบผู้สนับสนุน & ประวัติการบริจาค',
                  en: 'Supporters Hall & Donation History',
                  ja: 'サポーター一覧・支援履歴',
                  ko: '후원자 명단 및 후원 내역',
                  zh: '支持者名录与赞助记录',
                })}
              </span>
            </h3>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              {t({
                th: 'แสดงครบทุกคนและทุกประวัติย้อนหลัง — ยอดรวมจัดอันดับอัตโนมัติตามชื่อผู้สนับสนุน',
                en: 'Shows every supporter and full history — totals automatically combine by name.',
                ja: 'すべての支援者と履歴を表示（同名の支援額を自動合算）',
                ko: '모든 후원자와 전체 내역 표시 — 동일 이름은 자동으로 합산됩니다.',
                zh: '显示所有支持者与完整历史——同名赞助金额自动合并统计。',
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
        <div className="shrink-0 px-5 pt-4 pb-3 space-y-3 border-b border-slate-100 dark:border-slate-800/80">
          <div className="grid grid-cols-3 gap-2.5">
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 px-3 py-2.5 text-center">
              <div className="font-num font-extrabold text-base sm:text-lg text-amber-600 dark:text-amber-300 leading-tight">
                {formatNum(totalVisibleAmount)} ฿
              </div>
              <div className="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5">
                {t({
                  th: 'ยอดบริจาครวม (ที่เปิดเผย)',
                  en: 'Total (Public)',
                  ja: '合計額 (公開分)',
                  ko: '총액 (공개)',
                  zh: '总金额 (公开)',
                })}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-400/35 bg-emerald-500/10 px-3 py-2.5 text-center">
              <div className="font-num font-extrabold text-base sm:text-lg text-emerald-600 dark:text-emerald-300 leading-tight">
                {formatNum(topSupporters.length)}
              </div>
              <div className="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5">
                {t({
                  th: 'ผู้สนับสนุนทั้งหมด',
                  en: 'Unique Supporters',
                  ja: '支援者数',
                  ko: '후원자 수',
                  zh: '支持人数',
                })}
              </div>
            </div>
            <div className="rounded-2xl border border-sky-400/35 bg-sky-500/10 px-3 py-2.5 text-center">
              <div className="font-num font-extrabold text-base sm:text-lg text-sky-600 dark:text-sky-300 leading-tight">
                {formatNum(entries.length)}
              </div>
              <div className="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5">
                {t({
                  th: 'จำนวนรายการทั้งหมด',
                  en: 'Total Records',
                  ja: '記録件数',
                  ko: '전체 건수',
                  zh: '总记录数',
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setTab('top')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  tab === 'top'
                    ? 'bg-white dark:bg-slate-800 text-amber-600 dark:text-amber-300 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Trophy className="w-3.5 h-3.5" />
                <span>
                  {t({
                    th: 'อันดับยอดรวม (Top)',
                    en: 'Top Ranking',
                    ja: '合計ランキング',
                    ko: '합계 순위 (Top)',
                    zh: '累计排行 (Top)',
                  })}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab('recent')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  tab === 'recent'
                    ? 'bg-white dark:bg-slate-800 text-emerald-600 dark:text-emerald-300 shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>
                  {t({
                    th: 'ประวัติทั้งหมด (Recent)',
                    en: 'Full History',
                    ja: 'すべての履歴',
                    ko: '전체 내역 (Recent)',
                    zh: '全部记录 (Recent)',
                  })}
                </span>
              </button>
            </div>

            <div className="relative flex-1 min-w-[180px] max-w-xs">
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
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </div>
          </div>
        </div>

        {/* Scrollable Full Table */}
        <div className="flex-1 overflow-y-auto p-5 bgt-scroll">
          {tab === 'top' ? (
            filteredTop.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-400">
                {t({
                  th: 'ไม่พบรายชื่อผู้สนับสนุนที่ตรงกับคำค้นหา',
                  en: 'No matching supporters found.',
                  ja: '該当するサポーターは見つかりませんでした。',
                  ko: '일치하는 후원자가 없습니다.',
                  zh: '未找到匹配的支持者。',
                })}
              </div>
            ) : (
              <div className="space-y-2">
                {filteredTop.map((s) => {
                  const tierMeta = resolveSupporterTier(s.tier);
                  const visuals = getRankVisuals(s.rank);
                  const isExpanded = expandedKey === s.key;
                  const latestLabel = formatSupporterDateTime(s.latestAt, siteLang);

                  return (
                    <div
                      key={s.key}
                      className={`rounded-2xl border overflow-hidden transition-colors ${visuals.cardClass}`}
                    >
                      <div className="px-3.5 py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <RankBadge rank={s.rank} />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <SupporterNameLink
                                name={s.name}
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
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                              <span className="font-num inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 shrink-0" />
                                <span>{latestLabel}</span>
                              </span>
                              <span>•</span>
                              <span>
                                {t({
                                  th: `สนับสนุน ${s.donationCount} ครั้ง`,
                                  en: `${s.donationCount} donation${s.donationCount > 1 ? 's' : ''}`,
                                  ja: `${s.donationCount}回支援`,
                                  ko: `${s.donationCount}회 후원`,
                                  zh: `共 ${s.donationCount} 次`,
                                })}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0 ml-auto">
                          <div className="text-right">
                            {s.hasVisibleAmount ? (
                              <div className={`font-num font-extrabold text-sm sm:text-base whitespace-nowrap ${visuals.amountClass}`}>
                                {formatNum(s.totalAmount)} ฿
                              </div>
                            ) : (
                              <div className="text-xs font-semibold text-slate-400 whitespace-nowrap">
                                {t({
                                  th: 'ไม่ระบุยอด',
                                  en: 'Hidden',
                                  ja: '非公開',
                                  ko: '비공개',
                                  zh: '隐藏',
                                })}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => setExpandedKey(isExpanded ? null : s.key)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-800/80 text-[10px] font-semibold text-slate-600 dark:text-slate-300 cursor-pointer hover:border-emerald-400/50"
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
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-slate-200/70 dark:border-slate-700/60 bg-white/60 dark:bg-slate-950/40 px-3.5 py-2.5 space-y-1.5">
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
                                    <span className="font-num text-slate-500 dark:text-slate-400">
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
                                  {hHasAmt ? (
                                    <span className="text-emerald-600 dark:text-emerald-400">
                                      {formatNum(h.amount)} ฿
                                    </span>
                                  ) : (
                                    <span className="text-slate-400 font-normal">
                                      {t({
                                        th: 'ซ่อนยอด',
                                        en: 'Hidden',
                                        ja: '非公開',
                                        ko: '비공개',
                                        zh: '隐藏',
                                      })}
                                    </span>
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
            )
          ) : filteredRecent.length === 0 ? (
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
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-800">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100/90 dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2.5 px-3 font-bold">
                      {t({ th: 'วันที่ - เวลา', en: 'Date & Time', ja: '日時', ko: '일시', zh: '时间' })}
                    </th>
                    <th className="py-2.5 px-3 font-bold">
                      {t({ th: 'ผู้สนับสนุน', en: 'Supporter', ja: '支援者', ko: '후원자', zh: '支持者' })}
                    </th>
                    <th className="py-2.5 px-3 font-bold">
                      {t({ th: 'ยศ / ตำแหน่ง', en: 'Tier', ja: 'ロール', ko: '등급', zh: '等级' })}
                    </th>
                    <th className="py-2.5 px-3 font-bold text-right">
                      {t({ th: 'จำนวนเงิน', en: 'Amount', ja: '金額', ko: '금액', zh: '金额' })}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {filteredRecent.map((e) => {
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
                          {hasAmt ? (
                            <span className="text-emerald-600 dark:text-emerald-400">
                              {formatNum(e.amount)} ฿
                            </span>
                          ) : (
                            <span className="text-slate-400 font-normal text-[11px]">
                              {t({ th: 'ซ่อนยอด', en: 'Hidden', ja: '非公開', ko: '비공개', zh: '隐藏' })}
                            </span>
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
        <div className="shrink-0 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/80 flex flex-wrap items-center justify-between gap-2">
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
}
