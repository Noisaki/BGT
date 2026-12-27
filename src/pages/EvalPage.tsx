import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Check, Clock, ExternalLink, Link2, Plus, Search, Send, Star } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  GOOGLE_FORM_ACTION,
  GOOGLE_FORM_ENTRIES,
  OFFICIAL_LINKS,
  STORAGE_KEYS,
} from '../lib/constants';
import { getEvalTierLocalized, pickLang, type SiteLang } from '../lib/i18n';
import {
  EVAL_COOLDOWN_MS,
  getEvalCooldownRemainingMs,
  getEvalScoreTier,
  hasRepeatedSpamChars,
  isVerifiedVoteAdmin,
  pruneEvalCooldownMap,
} from '../lib/rules';
import { SmartImage } from '../components/SmartImage';

type RatingValue = number | null;
type RatingState = { q1: RatingValue; q2: RatingValue; q3: RatingValue; q4: RatingValue };

const EMPTY_RATINGS: RatingState = { q1: null, q2: null, q3: null, q4: null };

function readEvalCooldowns(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.evalCooldowns);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return {};
    return pruneEvalCooldownMap(parsed as Record<string, number>);
  } catch {
    return {};
  }
}

function writeEvalCooldowns(map: Record<string, number>) {
  try {
    const clean = pruneEvalCooldownMap(map);
    localStorage.setItem(STORAGE_KEYS.evalCooldowns, JSON.stringify(clean));
  } catch {
    // ignore storage quota/privacy mode errors
  }
}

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
    itchStats,
    evalGames,
    openAdminEditor,
    setThankYouModal,
    copyCurrentPageLink,
    showToast,
  } = useApp();
  const t = <T,>(values: { th: T; en: T; ja: T }) => pickLang(siteLang, values);
  const isAdmin = isVerifiedVoteAdmin(currentUser);

  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState<'all' | 'VN' | 'RPG'>('all');
  const [selectedGame, setSelectedGame] = useState(evalGames[0]?.name || '');
  const [ratings, setRatings] = useState<RatingState>(EMPTY_RATINGS);
  const [praise, setPraise] = useState('');
  const [fix, setFix] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [cooldowns, setCooldowns] = useState<Record<string, number>>(() => readEvalCooldowns());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (evalGames.length === 0) {
      if (selectedGame !== '') setSelectedGame('');
    } else if (!evalGames.some((g) => g.name === selectedGame)) {
      setSelectedGame(evalGames[0].name);
    }
  }, [evalGames, selectedGame]);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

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

  const ratedCount = [ratings.q1, ratings.q2, ratings.q3, ratings.q4].filter(
    (v): v is number => v !== null
  ).length;
  const allRated = ratedCount === 4;
  const totalScore =
    (ratings.q1 ?? 0) + (ratings.q2 ?? 0) + (ratings.q3 ?? 0) + (ratings.q4 ?? 0);
  const tier = getEvalScoreTier(allRated ? totalScore : 20);
  const localizedTier = getEvalTierLocalized(totalScore, tier, siteLang);

  const cooldownRemainingMs = getEvalCooldownRemainingMs(
    cooldowns,
    selectedGame,
    nowMs,
    EVAL_COOLDOWN_MS
  );
  const cooldownMinutesLeft = Math.max(1, Math.ceil(cooldownRemainingMs / 60_000));
  const isOnCooldown = cooldownRemainingMs > 0;

  const praiseHasSpam = hasRepeatedSpamChars(praise, 6);
  const fixHasSpam = hasRepeatedSpamChars(fix, 6);
  const hasSpamText = praiseHasSpam || fixHasSpam;

  const canSubmit = !submitting && Boolean(selectedGame) && allRated && !isOnCooldown && !hasSpamText;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedGame) {
      showToast(
        t({
          th: '⚠️ ยังไม่มีเกมที่เปิดให้ประเมินในขณะนี้ครับ',
          en: '⚠️ No games are currently enabled for review.',
          ja: '⚠️ 現在評価可能なゲームがありません。',
        })
      );
      return;
    }

    const freshNow = Date.now();
    setNowMs(freshNow);
    const freshCooldowns = readEvalCooldowns();
    setCooldowns(freshCooldowns);
    const remMs = getEvalCooldownRemainingMs(
      freshCooldowns,
      selectedGame,
      freshNow,
      EVAL_COOLDOWN_MS
    );

    if (remMs > 0) {
      const mins = Math.max(1, Math.ceil(remMs / 60_000));
      showToast(
        t({
          th: `⏳ คุณส่งแบบประเมินเกมนี้ไปแล้ว กรุณารออีกประมาณ ${mins} นาทีครับ`,
          en: `⏳ You already reviewed this game. Please wait about ${mins} min.`,
          ja: `⏳ このゲームは送信済みです。あと約${mins}分お待ちください。`,
        })
      );
      return;
    }

    if (!allRated) {
      showToast(
        t({
          th: '⭐ กรุณากดให้คะแนนให้ครบทั้ง 4 หัวข้อก่อนส่งครับ',
          en: '⭐ Please rate all 4 criteria before submitting.',
          ja: '⭐ 送信前に4項目すべてに評価を付けてください。',
        })
      );
      return;
    }

    if (hasSpamText) {
      showToast(
        t({
          th: '⚠️ พบตัวอักษรหรือตัวเลขซ้ำติดกันเกินกำหนด กรุณาพิมพ์ข้อความที่เหมาะสมหรือเว้นว่างไว้ครับ',
          en: '⚠️ Repeated spam characters detected. Please write meaningful feedback or leave it blank.',
          ja: '⚠️ 同じ文字・数字の連続が検出されました。適切な内容を入力するか空欄にしてください。',
        })
      );
      return;
    }

    const submittedGame = selectedGame;
    const submittedScore = totalScore;

    setSubmitting(true);
    try {
      formRef.current?.submit();
    } catch {
      // ignore cross-origin submit restrictions
    }

    const updatedCooldowns = pruneEvalCooldownMap({
      ...freshCooldowns,
      [submittedGame]: freshNow,
    });
    writeEvalCooldowns(updatedCooldowns);
    setCooldowns(updatedCooldowns);

    setTimeout(() => {
      setSubmitting(false);
      setThankYouModal({
        open: true,
        gameName: submittedGame,
        totalScore: submittedScore,
        bonus: 0,
      });
      setRatings(EMPTY_RATINGS);
      setPraise('');
      setFix('');
      showToast(
        t({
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
                {t({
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
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
            <a
              href={OFFICIAL_LINKS.itch}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-xs font-semibold text-rose-700 dark:text-rose-300 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
              <span>{t({ th: 'หน้าเกมเดิม / เวอร์ชันเก่า (itch.io)', en: 'Legacy Games (itch.io)', ja: '旧版・過去作 (itch.io)' })}</span>
            </a>
            <button
              type="button"
              onClick={() => copyCurrentPageLink('eval')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <Link2 className="w-3.5 h-3.5 shrink-0" />
              <span>{t({ th: 'คัดลอกลิงก์หน้าประเมิน', en: 'Copy Review Link', ja: 'リンクをコピー' })}</span>
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          {[
            t({ th: '1 เลือกเกมที่เล่นจบ', en: '1 Pick a game', ja: '1 ゲームを選ぶ' }),
            t({ th: '2 ให้คะแนน 4 หัวข้อ', en: '2 Rate 4 categories', ja: '2 4項目を採点' }),
            t({ th: '3 ส่งแบบประเมิน', en: '3 Submit review', ja: '3 レビュー送信' }),
          ].map((s) => (
            <span
              key={s}
              className="px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {s}
            </span>
          ))}
        </div>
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
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q1} value={ratings.q1 ?? ''} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q2} value={ratings.q2 ?? ''} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q3} value={ratings.q3 ?? ''} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q4} value={ratings.q4 ?? ''} />

        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              {t({ th: 'ขั้นตอนที่ 1 • เลือกเกมที่ต้องการประเมิน', en: 'Step 1 • Select a Game', ja: 'ステップ1 • 評価するゲームを選択' })}
            </h2>
            <div className="flex flex-wrap gap-2 items-center w-full sm:w-auto">
              <div className="relative flex-1 sm:flex-none min-w-[140px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t({ th: 'ค้นหาชื่อเกม...', en: 'Search games...', ja: 'ゲーム検索...' })}
                  className="pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs w-full sm:w-44"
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

          {evalGames.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center space-y-3">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {t({
                  th: 'ยังไม่มีเกมที่แอดมินเปิดให้ประเมินในขณะนี้ (ระบบแสดงเฉพาะรายชื่อที่กำหนดในหน้าจัดการ Firebase เพื่อกันเกมซ้ำ)',
                  en: 'No games are currently enabled for review. Only games configured by admins in Firebase are shown here.',
                  ja: '現在評価可能なゲームはありません（重複防止のため管理者がFirebaseで設定したゲームのみ表示されます）。',
                })}
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => openAdminEditor('eval')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t({ th: 'เพิ่มเกมเข้าหน้าประเมิน', en: 'Add Game to Review', ja: '評価対象ゲームを追加' })}</span>
                </button>
              )}
            </div>
          ) : (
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
          )}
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
            <div
              className={`font-num font-bold text-5xl mt-2 ${
                allRated ? tier.colorClass : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {allRated ? totalScore : '—'}
              <span className="text-lg text-slate-400">/20</span>
            </div>
            {allRated ? (
              <>
                <div className={`inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 ${tier.colorClass}`}>
                  {t({ th: 'เกรด', en: 'Grade', ja: '評価' })} {tier.badge} • {localizedTier.label}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
                  {localizedTier.message}
                </p>
              </>
            ) : (
              <>
                <div className="inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                  {t({
                    th: `เลือกแล้ว ${ratedCount}/4 หัวข้อ`,
                    en: `Rated ${ratedCount}/4 criteria`,
                    ja: `${ratedCount}/4 項目を選択済み`,
                  })}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
                  {t({
                    th: 'กรุณากดให้คะแนนครบทั้ง 4 หัวข้อก่อนส่งแบบประเมินเพื่อให้ผลคะแนนแม่นยำครับ',
                    en: 'Please select a score for all 4 criteria so the review stays accurate.',
                    ja: '正確な評価のため、4項目すべてを選択してから送信してください。',
                  })}
                </p>
              </>
            )}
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
                className={`w-full rounded-xl border bg-slate-50 dark:bg-slate-900 p-3 text-xs leading-relaxed focus:outline-none focus:ring-2 ${
                  praiseHasSpam
                    ? 'border-rose-500 focus:ring-rose-500/40'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500/40'
                }`}
              />
              {praiseHasSpam && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {t({
                      th: 'พบตัวอักษรหรือตัวเลขซ้ำติดกันเกินกำหนด กรุณาพิมพ์ข้อความที่เหมาะสมหรือเว้นว่างไว้',
                      en: 'Repeated characters detected. Please write proper feedback or leave it blank.',
                      ja: '同じ文字・数字の連続が検出されました。適切な内容を入力するか空欄にしてください。',
                    })}
                  </span>
                </p>
              )}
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
                className={`w-full rounded-xl border bg-slate-50 dark:bg-slate-900 p-3 text-xs leading-relaxed focus:outline-none focus:ring-2 ${
                  fixHasSpam
                    ? 'border-rose-500 focus:ring-rose-500/40'
                    : 'border-slate-200 dark:border-slate-700 focus:ring-emerald-500/40'
                }`}
              />
              {fixHasSpam && (
                <p className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {t({
                      th: 'พบตัวอักษรหรือตัวเลขซ้ำติดกันเกินกำหนด กรุณาพิมพ์ข้อความที่เหมาะสมหรือเว้นว่างไว้',
                      en: 'Repeated characters detected. Please write proper feedback or leave it blank.',
                      ja: '同じ文字・数字の連続が検出されました。適切な内容を入力するか空欄にしてください。',
                    })}
                  </span>
                </p>
              )}
            </label>
          </div>
          {isOnCooldown && (
            <div className="rounded-xl border border-amber-400/45 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
              <Clock className="w-4 h-4 shrink-0" />
              <span>
                {t({
                  th: `คุณส่งแบบประเมินเกมนี้ไปแล้ว สามารถส่งซ้ำได้อีกครั้งในอีกประมาณ ${cooldownMinutesLeft} นาทีครับ`,
                  en: `You have already submitted a review for this game. You can submit again in about ${cooldownMinutesLeft} min.`,
                  ja: `このゲームのレビューは送信済みです。あと約${cooldownMinutesLeft}分後に再送信できます。`,
                })}
              </span>
            </div>
          )}
          <div className="flex items-center justify-between flex-wrap gap-3 pt-2">
            <div className="text-xs text-slate-500 dark:text-slate-400 space-y-0.5">
              <div>
                {t({ th: 'เกมที่เลือก:', en: 'Selected game:', ja: '選択中のゲーム:' })}{' '}
                <strong className="text-slate-900 dark:text-white">{selectedGame}</strong>
              </div>
              {!allRated && !isOnCooldown && (
                <div className="text-[11px] text-amber-600 dark:text-amber-400">
                  {t({
                    th: `ยังให้คะแนนไม่ครบ (${ratedCount}/4 หัวข้อ)`,
                    en: `Please finish rating all 4 criteria (${ratedCount}/4)`,
                    ja: `4項目すべてを選択してください (${ratedCount}/4)`,
                  })}
                </div>
              )}
            </div>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-55 disabled:cursor-not-allowed text-white text-sm font-semibold cursor-pointer"
            >
              {isOnCooldown ? <Clock className="w-4 h-4" /> : <Send className="w-4 h-4" />}
              <span>
                {submitting
                  ? t({ th: 'กำลังส่ง...', en: 'Submitting...', ja: '送信中...' })
                  : isOnCooldown
                    ? t({
                        th: `ส่งได้อีกครั้งใน ${cooldownMinutesLeft} นาที`,
                        en: `Retry in ${cooldownMinutesLeft} min`,
                        ja: `あと${cooldownMinutesLeft}分で送信可能`,
                      })
                    : t({ th: 'ส่งแบบประเมิน', en: 'Submit Review', ja: 'レビューを送信' })}
              </span>
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
