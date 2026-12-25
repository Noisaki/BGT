import { useMemo, useRef, useState } from 'react';
import { Check, Link2, Search, Send, Star } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import {
  GAMES_LIST,
  GOOGLE_FORM_ACTION,
  GOOGLE_FORM_ENTRIES,
  POINT_UNIT,
} from '../lib/constants';
import {
  checkHorrorEasterEggCondition,
  getBangkokDateStr,
  getEvalScoreTier,
  isLowEvaluationScore,
} from '../lib/rules';
import { SmartImage } from '../components/SmartImage';

const RATING_QUESTIONS = [
  { key: 'q1' as const, entry: GOOGLE_FORM_ENTRIES.q1, label: '1. ความลื่นไหลและเป็นธรรมชาติของภาษาไทย' },
  { key: 'q2' as const, entry: GOOGLE_FORM_ENTRIES.q2, label: '2. ความถูกต้องของคำศัพท์ / ชื่อตัวละคร / บริบท' },
  { key: 'q3' as const, entry: GOOGLE_FORM_ENTRIES.q3, label: '3. การจัดวางฟอนต์ สระลอย และ UI ภายในเกม' },
  { key: 'q4' as const, entry: GOOGLE_FORM_ENTRIES.q4, label: '4. ความประทับใจโดยรวมต่อคุณภาพงานแปล' },
];

export function EvalPage() {
  const {
    currentUser,
    myEco,
    itchStats,
    addPoints,
    unlockAchievement,
    setThankYouModal,
    triggerHorrorMode,
    recordLowRatingStrike,
    resetLowRatingStrikes,
    copyCurrentPageLink,
    showToast,
  } = useApp();

  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState<'all' | 'VN' | 'RPG'>('all');
  const [selectedGame, setSelectedGame] = useState(GAMES_LIST[0].name);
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

  const filteredGames = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GAMES_LIST.map((g) => {
      const clean = g.name.replace(/^\[.*?\]\s*/, '').toLowerCase();
      const matched = itchStats?.games?.find((ig) => {
        const t = (ig.title || '').toLowerCase().replace(/-/g, ' ');
        return t.includes(clean.slice(0, 8)) || clean.includes(t.slice(0, 8));
      });
      return { ...g, img: matched?.cover || g.img };
    })
      .filter((g) => (genre === 'all' ? true : g.tag === genre))
      .filter((g) => (!q ? true : g.name.toLowerCase().includes(q)));
  }, [genre, itchStats?.games, search]);

  const totalScore = ratings.q1 + ratings.q2 + ratings.q3 + ratings.q4;
  const tier = getEvalScoreTier(totalScore);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ratingArr = [ratings.q1, ratings.q2, ratings.q3, ratings.q4];

    // Preserve secret Horror Easter Egg trigger (all 1s empty OR repeated low ratings <= 8)!
    if (checkHorrorEasterEggCondition(ratingArr, praise, fix)) {
      triggerHorrorMode(undefined, 'all_one');
      return;
    }
    if (isLowEvaluationScore(ratingArr)) {
      const strikes = recordLowRatingStrike();
      if (strikes >= 2) {
        triggerHorrorMode(undefined, 'low_repeat');
        return;
      }
    } else if (totalScore >= 14) {
      resetLowRatingStrikes();
    }

    setSubmitting(true);
    try {
      // Submit natively to hidden iframe for real Google Form recording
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
          ? `📝 ส่งแบบประเมินสำเร็จ! รับโบนัส +${bonus} ${POINT_UNIT}`
          : '📝 ส่งแบบประเมินเรียบร้อยแล้ว ขอบคุณมากครับ!'
      );
    }, 550);
  };

  return (
    <div className="space-y-6">
      <iframe name="bgt_hidden_eval_iframe" title="Google Form submit target" className="hidden" />

      {/* Hero */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-600 dark:text-emerald-400 mb-1">
              <span>📝 TRANSLATION REVIEW • รับโบนัส +100 {POINT_UNIT}/วัน</span>
            </div>
            <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
              ประเมินคุณภาพงานแปลไทย
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1 max-w-2xl">
              ช่วยติชมงานแปล แจ้งคำผิด หรือจุดสระลอยเพื่อให้ทีมแปลพัฒนาแพตช์เกมต่อไปให้ดียิ่งขึ้น
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyCurrentPageLink('eval')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0 self-start cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>คัดลอกลิงก์หน้าประเมิน</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          {['1 เลือกเกมที่เล่นจบ', '2 ให้คะแนน 4 หัวข้อ', `3 ส่งรับ +100 ${POINT_UNIT}`].map((s) => (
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
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q1} value={ratings.q1} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q2} value={ratings.q2} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q3} value={ratings.q3} />
        <input type="hidden" name={GOOGLE_FORM_ENTRIES.q4} value={ratings.q4} />

        {/* Step 1: Game Picker */}
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              ขั้นตอนที่ 1 • เลือกเกมที่ต้องการประเมิน
            </h2>
            <div className="flex flex-wrap gap-2 items-center">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ค้นหาชื่อเกม..."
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
                  {g === 'all' ? 'ทั้งหมด' : g}
                </button>
              ))}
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

        {/* Step 2: Ratings + Live Score Summary */}
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
              ขั้นตอนที่ 2 • ให้คะแนน 4 หัวข้อ
            </h2>
            {RATING_QUESTIONS.map((q) => (
              <div key={q.key} className="space-y-2">
                <div className="text-sm font-medium text-slate-800 dark:text-slate-100">{q.label}</div>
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

          {/* Live Score Summary */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 p-5 text-center">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">คะแนนประเมินรวม</div>
            <div className={`font-num font-bold text-5xl mt-2 ${tier.colorClass}`}>
              {totalScore}
              <span className="text-lg text-slate-400">/20</span>
            </div>
            <div className={`inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-bold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 ${tier.colorClass}`}>
              เกรด {tier.badge} • {tier.label}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">
              {tier.message}
            </p>
          </div>
        </section>

        {/* Step 3: Comments + Submit */}
        <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-5 sm:p-6 space-y-4">
          <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
            ขั้นตอนที่ 3 • ข้อเสนอแนะเพิ่มเติม
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                ความประทับใจ / ฉากที่ชอบ
              </span>
              <textarea
                name={GOOGLE_FORM_ENTRIES.praise}
                rows={4}
                value={praise}
                onChange={(e) => setPraise(e.target.value)}
                placeholder="เล่าความประทับใจ หรือฉากที่ชอบให้ทีมแปลชื่นใจหน่อยฮะ..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </label>
            <label className="block space-y-1.5">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                จุดที่ควรแก้ไข / คำผิด / สระลอย
              </span>
              <textarea
                name={GOOGLE_FORM_ENTRIES.fix}
                rows={4}
                value={fix}
                onChange={(e) => setFix(e.target.value)}
                placeholder="แจ้งจุดที่พบปัญหา (เช่น ชื่อตัวละคร บทพูด หรือสระลอย) ได้เลยฮะ..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 text-xs leading-relaxed focus:outline-none focus:ring-2 focus:ring-emerald-500/40"
              />
            </label>
          </div>
          <div className="flex items-center justify-between flex-wrap gap-3 pt-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              เกมที่เลือก: <strong className="text-slate-900 dark:text-white">{selectedGame}</strong>
            </span>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'กำลังส่ง...' : 'ส่งแบบประเมิน'}</span>
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
