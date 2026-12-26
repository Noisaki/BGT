import { useMemo, useState } from 'react';
import { Award, Shield, Trophy } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { BGT_ACHIEVEMENTS, POINT_UNIT, PROFILE_BG_PRESETS } from '../lib/constants';
import { getLocalizedTitleByThai, getRoleShortLabel, pickLang } from '../lib/i18n';
import { formatNum, getEffectiveRoleTier, getLevelData, getRoleTierMeta, isVerifiedVoteAdmin, resolveEffectiveQuizCosmetics } from '../lib/rules';
import { AvatarFrame } from '../components/AvatarFrame';
import { TitleBadge } from '../components/TitleBadge';

type RankTab = 'all' | 'donate' | 'hearts' | 'vote' | 'devHearts' | 'lkArchive';

export function RankPage() {
  const { siteLang, usersCache, quizTop3Map, lkArchive, setHoverUser, currentUser, adminUpdateDonate } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T }) => pickLang(siteLang, values);

  const [tab, setTab] = useState<RankTab>('donate');
  const [pageIdx, setPageIdx] = useState(0);
  const [admUid, setAdmUid] = useState('');
  const [admAmt, setAdmAmt] = useState(100);
  const [admMode, setAdmMode] = useState<'add' | 'set'>('add');

  const rows = useMemo(() => {
    if (tab === 'lkArchive') {
      return lkArchive.map((e) => ({
        uid: e.id,
        name: e.name,
        avatar: e.avatar || '',
        decoration: 'krathong_supreme',
        cardFrameStyle: 'none',
        equippedTitle: '',
        rawEquippedTitle: '',
        roleTier: 0,
        score: e.score,
        unit: pickLang(siteLang, { th: 'คะแนน', en: 'pts', ja: 'pt' }),
        roleShort: pickLang(siteLang, { th: 'ผู้ร่วมลอยกระทง 2026', en: 'Loy Krathong 2026', ja: 'ロイクラトン2026' }),
        lv: 1,
        pinned: [] as string[],
      }));
    }

    const mapped = Object.entries(usersCache).map(([uid, u]) => {
      const hearts = Number(u.heartsClicked) || 0;
      const donate = Number(u.donateAmount) || 0;
      const vote = Number(u.votePoints) || 0;
      const devHearts = Number(u.devHeartsGiven) || 0;
      const effTier = getEffectiveRoleTier(u.roleTier, donate);
      const roleMeta = getRoleTierMeta(effTier);
      const lv = getLevelData(hearts).level;
      const score =
        tab === 'donate'
          ? donate
          : tab === 'hearts'
            ? hearts
            : tab === 'vote'
              ? vote
              : tab === 'devHearts'
                ? devHearts
                : hearts + vote + donate * 2;
      const unit =
        tab === 'donate'
          ? '฿'
          : tab === 'hearts'
            ? pickLang(siteLang, { th: 'ดวง', en: 'hearts', ja: 'ハート' })
            : tab === 'vote'
              ? POINT_UNIT
              : tab === 'devHearts'
                ? pickLang(siteLang, { th: 'ครั้ง', en: 'times', ja: '回' })
                : 'pts';
      const resolvedCos = resolveEffectiveQuizCosmetics(
        u.decoration,
        u.equippedTitle,
        quizTop3Map[uid] ?? null
      );
      return {
        uid,
        name: u.customName || u.name || pickLang(siteLang, { th: 'สมาชิก BGT', en: 'BGT Member', ja: 'BGTメンバー' }),
        avatar: u.customAvatar || u.avatar || '',
        decoration: resolvedCos.decoration,
        cardFrameStyle: u.cardFrameStyle || 'none',
        equippedTitle: resolvedCos.equippedTitle ? getLocalizedTitleByThai(resolvedCos.equippedTitle, lv, siteLang) : '',
        rawEquippedTitle: resolvedCos.equippedTitle || '',
        roleTier: effTier,
        score,
        unit,
        roleShort: getRoleShortLabel(effTier, roleMeta?.short || 'สมาชิก', siteLang),
        lv,
        pinned: Array.isArray(u.achievements?.pinned) ? u.achievements!.pinned! : [],
      };
    });

    return mapped.filter((r) => r.score > 0).sort((a, b) => b.score - a.score);
  }, [lkArchive, quizTop3Map, siteLang, tab, usersCache]);

  const PER_PAGE = 15;
  const totalPages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const paged = rows.slice(pageIdx * PER_PAGE, pageIdx * PER_PAGE + PER_PAGE);

  const tabs: [RankTab, string][] = [
    ['donate', t({ th: '👑 โดเนท', en: '👑 Donate', ja: '👑 支援' })],
    ['hearts', t({ th: '❤️ กดหัวใจ', en: '❤️ Hearts', ja: '❤️ ハート' })],
    ['vote', t({ th: '🔥 โหวตเกม', en: '🔥 Votes', ja: '🔥 投票' })],
    ['devHearts', t({ th: '🤝 ใจผู้สร้าง', en: '🤝 Creators', ja: '🤝 開発者応援' })],
    ['all', t({ th: '🌟 รวม', en: '🌟 Overall', ja: '🌟 総合' })],
    ['lkArchive', t({ th: '🪷 ลอยกระทง 2026', en: '🪷 Loy Krathong 2026', ja: '🪷 ロイクラトン2026' })],
  ];

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 mb-1">
              <Trophy className="w-3.5 h-3.5" />
              <span>REAL-TIME LEADERBOARDS</span>
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
              {t({ th: 'กระดานจัดอันดับชุมชน BGT', en: 'BGT Community Leaderboards', ja: 'BGTコミュニティランキング' })}
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              {t({
                th: 'แตะที่ชื่อสมาชิกเพื่อเปิดดูการ์ดโปรไฟล์ กรอบรูป และตู้โชว์อชีฟเม้น',
                en: 'Tap any member to view their profile card, frame, and pinned badges.',
                ja: 'メンバーをタップしてプロフィールカードやバッジを確認できます。',
              })}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {tabs.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  setTab(key);
                  setPageIdx(0);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                  tab === key
                    ? 'bg-emerald-600 text-white'
                    : 'border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {isVerifiedVoteAdmin(currentUser) && (
        <section className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-5">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-300 mb-3">
            <Shield className="w-4 h-4" />
            <span>{t({ th: '[Admin] อัปเดตยอดสนับสนุนผู้ใช้', en: '[Admin] Update Supporter Amount', ja: '[管理] 支援金額を更新' })}</span>
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={admUid}
              onChange={(e) => setAdmUid(e.target.value)}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs min-w-[200px]"
            >
              <option value="">{t({ th: '-- เลือกสมาชิก --', en: '-- Select member --', ja: '-- メンバー選択 --' })}</option>
              {Object.entries(usersCache).map(([uid, u]) => (
                <option key={uid} value={uid}>
                  {u.customName || u.name || uid} ({Number(u.donateAmount) || 0}฿)
                </option>
              ))}
            </select>
            <select
              value={admMode}
              onChange={(e) => setAdmMode(e.target.value as 'add' | 'set')}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            >
              <option value="add">{t({ th: 'บวกเพิ่ม (+)', en: 'Add (+)', ja: '加算 (+)' })}</option>
              <option value="set">{t({ th: 'ตั้งค่าใหม่ (=)', en: 'Set (=)', ja: '上書き (=)' })}</option>
            </select>
            <input
              type="number"
              value={admAmt}
              onChange={(e) => setAdmAmt(Number(e.target.value))}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-num w-28"
            />
            <button
              type="button"
              disabled={!admUid}
              onClick={() => adminUpdateDonate(admUid, admAmt, admMode)}
              className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
            >
              {t({ th: 'บันทึกยอด', en: 'Save', ja: '保存' })}
            </button>
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] overflow-hidden">
        {paged.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {t({ th: 'ยังไม่มีข้อมูลอันดับในหมวดนี้', en: 'No rankings in this category yet.', ja: 'このカテゴリの記録はまだありません。' })}
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {paged.map((r, i) => {
              const rankNum = pageIdx * PER_PAGE + i + 1;
              const framePreset = PROFILE_BG_PRESETS.find((p) => p.id === r.cardFrameStyle && p.id !== 'none');
              return (
                <button
                  key={r.uid}
                  type="button"
                  onClick={(e) => setHoverUser({ uid: r.uid, anchorRect: e.currentTarget.getBoundingClientRect() })}
                  className={`w-full px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 transition-colors text-left cursor-pointer ${
                    framePreset ? `${framePreset.className} hover:opacity-95` : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-num font-bold text-sm w-7 text-center shrink-0 ${
                        rankNum === 1
                          ? 'text-amber-400'
                          : rankNum === 2
                            ? 'text-slate-400'
                            : rankNum === 3
                              ? 'text-orange-500'
                              : framePreset
                                ? 'text-slate-200'
                                : 'text-slate-500'
                      }`}
                    >
                      #{rankNum}
                    </span>
                    <AvatarFrame src={r.avatar} name={r.name} decorationId={r.decoration} size="sm" />
                    <div className="min-w-0">
                      <div className={`font-semibold text-sm truncate flex items-center gap-2 ${framePreset ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                        <span className="truncate">{r.name}</span>
                        <span className="font-num text-[10px] px-1.5 py-0.5 rounded bg-slate-900/40 dark:bg-slate-800 text-slate-200 shrink-0">
                          Lv.{r.lv}
                        </span>
                      </div>
                      <div className={`text-[11px] truncate flex items-center gap-1.5 ${framePreset ? 'text-slate-200/85' : 'text-slate-500 dark:text-slate-400'}`}>
                        <TitleBadge
                          rawTitle={r.rawEquippedTitle}
                          level={r.lv}
                          roleTier={r.roleTier}
                          lang={siteLang}
                          size="xs"
                          fallback={r.equippedTitle || r.roleShort}
                        />
                        {r.pinned.length > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-amber-400">
                            <Award className="w-3 h-3" />
                            {r.pinned.map((aid) => BGT_ACHIEVEMENTS.find((a) => a.id === aid)?.icon).join('')}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className={`font-num font-bold text-sm shrink-0 ${framePreset ? 'text-white' : 'text-slate-900 dark:text-white'}`}>
                    {formatNum(r.score)}{' '}
                    <span className={`text-xs font-medium ${framePreset ? 'text-slate-200/80' : 'text-slate-500'}`}>{r.unit}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <button
            type="button"
            disabled={pageIdx === 0}
            onClick={() => setPageIdx((p) => p - 1)}
            className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold disabled:opacity-40 cursor-pointer"
          >
            {t({ th: 'ก่อนหน้า', en: 'Previous', ja: '前へ' })}
          </button>
          <span className="font-num text-xs self-center text-slate-500">
            {pageIdx + 1} / {totalPages}
          </span>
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
    </div>
  );
}
