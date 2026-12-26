import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Link2, Plus, Search, Send, Star } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  GAMES_LIST,
  GOOGLE_FORM_ACTION,
  GOOGLE_FORM_ENTRIES,
  POINT_UNIT,
} from '../lib/constants';
import { getEvalTierLocalized, pickLang, type SiteLang } from '../lib/i18n';
import {
  getBangkokDateStr,
  getEvalScoreTier,
  isVerifiedVoteAdmin,
} from '../lib/rules';
import { SmartImage } from '../components/SmartImage';

const RATING_QUESTIONS: {
  key: 'q1' | 'q2' | 'q3' | 'q4';
  entry: string;
  label: Record<SiteLang, string>;
}[] = [
  {
    key: 'q1',
    entry: GOOGLE_FORM_ENTRIES.q1,
    label: {
      th: '1. ความลื่นไหลและเป็นธรรมชาติของภาษาไทย',
      en: '1. Fluency & naturalness of the translation',
      ja: '1. 翻訳の自然さ・読みやすさ',
    },
  },
  {
    key: 'q2',
    entry: GOOGLE_FORM_ENTRIES.q2,
    label: {
      th: '2. ความถูกต้องของคำศัพท์ / ชื่อตัวละคร / บริบท',
      en: '2. Accuracy of terms, names & context',
      ja: '2. 用語・キャラ名・文脈の正確さ',
    },
  },
  {
    key: 'q3',
    entry: GOOGLE_FORM_ENTRIES.q3,
    label: {
      th: '3. การจัดวางฟอนต์ สระลอย และ UI ภายในเกม',
      en: '3. Font readability, spacing & in-game UI',
      ja: '3. フォント表示・レイアウト・UI',
    },
  },
  {
    key: 'q4',
    entry: GOOGLE_FORM_ENTRIES.q4,
    label: {
      th: '4. ความประทับใจโดยรวมต่อคุณภาพงานแปล',
      en: '4. Overall satisfaction with the translation',
      ja: '4. 翻訳品質の総合満足度',
    },
  },
];

export function EvalPage() {
  const {
    siteLang,
    currentUser,
    myEco,
    itchStats,
    evalGames,
    openAdminEditor,
    addPoints,
    unlockAchievement,
    setThankYouModal,
    copyCurrentPageLink,
    openLoginGate,
    showToast,
  } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T }) => pickLang(siteLang, values);
  const isAdmin = isVerifiedVoteAdmin(currentUser);

  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState<'all' | 'VN' | 'RPG'>('all');
  const [selectedGame, setSelectedGame] = useState(evalGames[0]?.name || GAMES_LIST[0].name);
  const [ratings, setRatings] = useState<{ q1: number; q2: number; q3: number; q4: number }>({
    q1: 5,
    q2: 5,
    q3: 5,
    q4: 5,
  });
  const [praise, setPraise] = useState('');
  const [fix, setFix] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (evalGames.length > 0 && !evalGames.some((g) => g.name === selectedGame)) {
      setSelectedGame(evalGames[0].name);
    }
  }, [evalGames, selectedGame]);

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return evalGames.map((g) => {
      const clean = g.name.replace(/^\[.*?\]\s*/, '').toLowerCase();
      const matched = itchStats?.games?.find((ig) => {
        const title = (ig.title || '').toLowerCase().replace(/-/g, ' ');
        return title.includes(clean.slice(0, 8)) || clean.includes(title.slice(0, 8));
      });
      return { ...g, img: g.isCustom && g.img ? g.img : matched?.cover || g.img };
    })
      .filter((g) => (genre === 'all' ? true : g.tag === genre))
      .filter((g) => (!q ? true : g.name.toLowerCase().includes(q)));
  }, [evalGames, genre, itchStats?.games, search]);

  const totalScore = ratings.q1 + ratings.q2 + ratings.q3 + ratings.q4;
  const tier = getEvalScoreTier(totalScore);
  const localizedTier = getEvalTierLocalized(totalScore, tier, siteLang);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    setSubmitting(true);
    try {
      formRef.current?.submit();
    } catch {
      // ignore cross-origin submit restrictions
    }

    const bonus = currentUser && !myEco.evalBonusToday ? 100 : 0;
    if (currentUser) {
      unlockAchievement('first_eval');
      if (bonus > 0) {
        addPoints(bonus, {
          [`users/${currentUser.id}/ecoDate`]: getBangkokDateStr(0),
          [`users/${currentUser.id}/ecoEvalBonus`]: true,
        }).catch(() => {});
      }
    }

    setTimeout(() => {
      setSubmitting(false);
      setThankYouModal({
        open: true,
        gameName: selectedGame,
        totalScore,
        bonus,
      });
      setPraise('');
      setFix('');
      showToast(
        bonus > 0
          ? t({
              th: `📝 ส่งแบบประเมินสำเร็จ! รับโบนัส +${bonus} ${POINT_UNIT}`,
              en: `📝 Review submitted! Bonus +${bonus} ${POINT_UNIT}`,
              ja: `📝 レビュー送信完了！ボーナス +${bonus} ${POINT_UNIT}`,
            })
          : t({
              th: '📝 ส่งแบบประเมินเรียบร้อยแล้ว ขอบคุณมากครับ!',
              en: '📝 Review submitted. Thank you!',
              ja: '📝 レビューを送信しました。ありがとうございます！',
            })
      );
    }, 550);
  };

  return (
    <div className="space-y-6">
      <iframe name="bgt_hidden_eval_iframe" title="Google Form submit target" className="hidden" />

      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 mb-1">
              <span>
                {currentUser
                  ? t({
                      th: `📝 TRANSLATION REVIEW • รับโบนัส +100 ${POINT_UNIT}/วัน`,
                      en: `📝 TRANSLATION REVIEW • +100 ${POINT_UNIT}/day bonus`,
                      ja: `📝 翻訳レビュー • 毎日ボーナス +100 ${POINT_UNIT}`,
                    })
                  : t({
                      th: '📝 TRANSLATION REVIEW • ส่งได้โดยไม่ต้องล็อกอิน',
                      en: '📝 TRANSLATION REVIEW • No sign-in required',
                      ja: '📝 翻訳レビュー • ログイン不要で送信可能',
                    })}
              </span>
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
              {t({ th: 'ประเมินคุณภาพงานแปลไทย', en: 'Review Translation Quality', ja: '翻訳品質レビュー' })}
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
              {t({
                th: 'ช่วยติชมงานแปล แจ้งคำผิด หรือจุดสระลอยเพื่อให้ทีมแปลพัฒนาแพตช์เกมต่อไปให้ดียิ่งขึ้น',
                en: 'Share feedback, report typos, or flag font issues to help our team polish future patches.',
                ja: '感想・誤字・表示崩れの報告をお寄せください。今後のパッチ改善に役立てます。',
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyCurrentPageLink('eval')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 self-start cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>{t({ th: 'คัดลอกลิงก์หน้าประเมิน', en: 'Copy Review Link', ja: 'リンクをコピー' })}</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          {[
            t({ th: '1 เลือกเกมที่เล่นจบ', en: '1 Pick a game', ja: '1 ゲームを選ぶ' }),
            t({ th: '2 ให้คะแนน 4 หัวข้อ', en: '2 Rate 4 categories', ja: '2 4項目を採点' }),
            currentUser
              ? t({ th: `3 ส่งรับ +100 ${POINT_UNIT}`, en: `3 Submit for +100 ${POINT_UNIT}`, ja: `3 送信して +100 ${POINT_UNIT}` })
              : t({ th: '3 ส่งแบบประเมิน', en: '3 Submit review', ja: '3 レビュー送信' }),
          ].map((s) => (
            <span
              key={s}
              className="px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {s}
            </span>
          ))}
        </div>
        {!currentUser && (
          <div className="mt-4 rounded-2xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
              {t({
                th: `ผู้เยี่ยมชมสามารถให้คะแนนและส่งข้อเสนอแนะได้ทันทีครับ (หากต้องการรับโบนัส +100 ${POINT_UNIT}/วัน และเหรียญอชีฟเม้น กรุณาเข้าสู่ระบบก่อนส่ง)`,
                en: `Guests can submit reviews right away. Sign in before submitting to earn the daily +100 ${POINT_UNIT} bonus and achievement badge.`,
                ja: `ゲストのままレビュー送信が可能です。毎日の +100 ${POINT_UNIT} ボーナスと実績を受け取るにはログインしてください。`,
              })}
            </p>
            <button
              type="button"
              onClick={openLoginGate}
              className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold shrink-0 self-start sm:self-auto cursor-pointer"
            >
              {t({ th: 'เข้าสู่ระบบ', en: 'Sign In', ja: 'ログイン' })}
            </button>
          </div>
        )}
      </section>

      <form
        ref={formRef}
        action={GOOGLE_FORM_ACTION}
        method="POST"
        target="bgt_hidden_eval_iframe"
        onSubmit={handleSubmit}
        className="space-y-6"
      >
        <input type="hidden" name="pageHistory" value="0,1,2,3" />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.game} value={selectedGame} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q1} value={ratings.q1} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q2} value={ratings.q2} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q3} value={ratings.q3} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q4} value={ratings.q4} />

        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              {t({ th: 'ขั้นตอนที่ 1 • เลือกเกมที่ต้องการประเมิน', en: 'Step 1 • Select a Game', ja: 'ステップ1 • 評価するゲームを選択' })}
            </h2>
            <div className="flex flex-wrap gap-2 items-center">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t({ th: 'ค้นหาชื่อเกม...', en: 'Search games...', ja: 'ゲーム検索...' })}
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs w-44"
                />
              </div>
              {(['all', 'VN', 'RPG'] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGenre(g)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                    genre === g
                      ? 'bg-emerald-600 text-white'
                      : 'border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {g === 'all' ? t({ th: 'ทั้งหมด', en: 'All', ja: 'すべて' }) : g}
                </button>
              ))}
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openAdminEditor('eval')}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{t({ th: 'เพิ่ม/จัดการเกม', en: 'Manage Games', ja: 'ゲーム管理' })}</span>
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            {filteredGames.map((g) => {
              const active = selectedGame === g.name;
              return (
                <button
                  key={g.name}
                  type="button"
                  onClick={() => setSelectedGame(g.name)}
                  className={`relative rounded-2xl border overflow-hidden text-left transition-all cursor-pointer ${
                    active
                      ? 'border-emerald-500 ring-2 ring-emerald-500/35'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <div className="aspect-[4/3] relative">
                    <SmartImage src={g.img} alt={g.name} className="w-full h-full object-cover" />
                    <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded bg-slate-950/70 text-white text-[10px] font-bold">
                      {g.tag}
                    </span>
                    {active && (
                      <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow">
                        <Check className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                  <div className="p-2.5 bg-white dark:bg-[#111A2E]">
                    <div className="font-display font-semibold text-xs text-slate-900 dark:text-white truncate">
                      {g.name.replace(/^\[.*?\]\s*/, '')}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              {t({ th: 'ขั้นตอนที่ 2 • ให้คะแนน 4 หัวข้อ', en: 'Step 2 • Rate 4 Criteria', ja: 'ステップ2 • 4項目を評価' })}
            </h2>
            {RATING_QUESTIONS.map((q) => (
              <div key={q.key} className="space-y-2">
                <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{q.label[siteLang]}</div>
                <div className="grid grid-cols-5 gap-2">
                  {[1, 2, 3, 4, 5].map((val) => {
                    const checked = ratings[q.key] === val;
                    return (
                      <button
                        key={val}
                        type="button"
                        onClick={() => setRatings((prev) => ({ ...prev, [q.key]: val }))}
                        className={`h-11 rounded-xl border font-num font-bold text-sm flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                          checked
                            ? val === 1
                              ? 'border-rose-500 bg-rose-500 text-white'
                              : 'border-emerald-500 bg-emerald-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-emerald-500/40'
                        }`}
                      >
                        <span>{val}</span>
                        {val === 5 && <Star className="w-3.5 h-3.5 fill-current" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-5 text-center">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              {t({ th: 'คะแนนประเมินรวม', en: 'Total Score', ja: '総合スコア' })}
            </div>
            <div className={`font-num font-bold text-5xl mt-2 ${tier.colorClass}`}>
              {totalScore}
              <span className="text-lg text-slate-400">/20</span>
            </div>
            <div className={`inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 ${tier.colorClass}`}>
              {t({ th: 'เกรด', en: 'Grade', ja: '評価' })} {tier.badge} • {localizedTier.label}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
              {localizedTier.message}
            </p>
          </div>
        </section>

        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-5 sm:p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            {t({ th: 'ขั้นตอนที่ 3 • ข้อเสนอแนะเพิ่มเติม', en: 'Step 3 • Additional Feedback', ja: 'ステップ3 • ご感想・改善点' })}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t({ th: 'ความประทับใจ / ฉากที่ชอบ', en: 'What you loved / favorite scenes', ja: '良かった点・好きなシーン' })}
              </span>
              <textarea
                name={GOOGLE_FORM_ENTRIES.praise}
                rows={4}
                value={praise}
                onChange={(e) => setPraise(e.target.value)}
                placeholder={t({
                  th: 'เล่าความประทับใจ หรือฉากที่ชอบให้ทีมแปลชื่นใจหน่อยฮะ...',
                  en: 'Share your favorite moments or lines with the translation team...',
                  ja: '印象に残った場面や翻訳の感想をご記入ください...',
                })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                {t({ th: 'จุดที่ควรแก้ไข / คำผิด / สระลอย', en: 'Typos / font issues / suggestions', ja: '誤字・表示崩れ・改善してほしい点' })}
              </span>
              <textarea
                name={GOOGLE_FORM_ENTRIES.fix}
                rows={4}
                value={fix}
                onChange={(e) => setFix(e.target.value)}
                placeholder={t({
                  th: 'แจ้งจุดที่พบปัญหา (เช่น ชื่อตัวละคร บทพูด หรือสระลอย) ได้เลยฮะ...',
                  en: 'Report any typos, character name errors, or UI bugs...',
                  ja: '誤字やキャラクター名、表示の問題などをお知らせください...',
                })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </label>
          </div>
          <div className="flex items-center justify-between flex-wrap gap-3 pt-2">
            <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
              <div>
                {t({ th: 'เกมที่เลือก:', en: 'Selected game:', ja: '選択中のゲーム:' })}{' '}
                <strong className="text-slate-900 dark:text-white">{selectedGame}</strong>
              </div>
              {!currentUser && (
                <div className="text-[11px] text-amber-600 dark:text-amber-400">
                  {t({
                    th: `ส่งแบบผู้เยี่ยมชม: ไม่ได้รับโบนัส +100 ${POINT_UNIT} และอชีฟเม้น`,
                    en: `Submitting as guest: +100 ${POINT_UNIT} bonus and badge require sign-in`,
                    ja: `ゲスト送信: +100 ${POINT_UNIT} ボーナスと実績は対象外`,
                  })}
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>
                {submitting
                  ? t({ th: 'กำลังส่ง...', en: 'Submitting...', ja: '送信中...' })
                  : t({ th: 'ส่งแบบประเมิน', en: 'Submit Review', ja: 'レビューを送信' })}
              </span>
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
