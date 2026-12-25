import { useState } from 'react';
import { Dices, RotateCw, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { audioEngine } from '../lib/audio';
import { CAPSULE_POOL, GACHA_COIN_COST, POINT_UNIT } from '../lib/constants';
import { formatNum, rollOneCapsule } from '../lib/rules';
import type { CapsuleItem, GachaPullLog } from '../lib/types';

const BALL_GRADIENTS: Record<string, string> = {
  rainbow: 'from-yellow-300 via-pink-500 to-cyan-400',
  gold: 'from-amber-200 via-amber-400 to-orange-500',
  purple: 'from-fuchsia-300 via-purple-500 to-indigo-600',
  cyan: 'from-sky-200 via-cyan-400 to-blue-600',
  green: 'from-emerald-200 via-emerald-400 to-teal-600',
  blue: 'from-blue-200 via-sky-400 to-indigo-500',
  gray: 'from-slate-200 via-slate-400 to-slate-600',
};

const DISPLAY_CAPSULES = [
  { color: 'rainbow', label: '100K', left: '14%', bottom: '18%' },
  { color: 'gold', label: 'SSR', left: '30%', bottom: '28%' },
  { color: 'purple', label: 'SR', left: '48%', bottom: '16%' },
  { color: 'cyan', label: 'R+', left: '66%', bottom: '26%' },
  { color: 'green', label: 'R', left: '78%', bottom: '14%' },
  { color: 'blue', label: 'N+', left: '22%', bottom: '44%' },
  { color: 'purple', label: 'SR', left: '54%', bottom: '42%' },
  { color: 'gray', label: 'SALT', left: '40%', bottom: '22%' },
  { color: 'gold', label: 'SSR', left: '68%', bottom: '46%' },
  { color: 'green', label: 'R', left: '10%', bottom: '36%' },
];

export function GachaPage() {
  const {
    currentUser,
    myEco,
    spendPoints,
    addPoints,
    soundOn,
    toggleSound,
    openLoginInfo,
    showToast,
  } = useApp();

  const [isPulling, setIsPulling] = useState(false);
  const [droppedItem, setDroppedItem] = useState<CapsuleItem | null>(null);
  const [results, setResults] = useState<CapsuleItem[] | null>(null);
  const [logs, setLogs] = useState<GachaPullLog[]>([]);

  const handlePull = async (count: 1 | 10) => {
    if (isPulling) return;
    if (!currentUser) {
      openLoginInfo('🔐 กรุณาเข้าสู่ระบบก่อนหมุนตู้กาชาปองผลึกนะครับ 🎰');
      return;
    }
    const cost = count * GACHA_COIN_COST;
    const paid = await spendPoints(cost);
    if (!paid) return;

    setIsPulling(true);
    setDroppedItem(null);
    audioEngine.playGachaSpin();

    setTimeout(async () => {
      const pulled: CapsuleItem[] = [];
      let totalReward = 0;
      for (let i = 0; i < count; i++) {
        const guaranteed = count === 10 && i === 9 && !pulled.some((x) => ['jackpot', 'ssr', 'sr', 'r_plus'].includes(x.id));
        const cap = rollOneCapsule(guaranteed);
        pulled.push(cap);
        totalReward += cap.pts;
      }

      if (totalReward > 0) {
        await addPoints(totalReward);
      }

      const best = [...pulled].sort((a, b) => b.pts - a.pts)[0];
      setDroppedItem(best);
      setIsPulling(false);
      setResults(pulled);

      const now = Date.now();
      setLogs((prev) => [
        ...pulled.slice(0, 6).map((c, idx) => ({
          id: `${now}_${idx}`,
          badge: c.badge,
          name: c.name,
          pts: c.pts,
          group: c.group,
          ts: now,
        })),
        ...prev,
      ].slice(0, 12));

      if (totalReward >= cost) audioEngine.playCoin();
      showToast(`🎰 สุ่ม x${count} ได้รับรวม ${formatNum(totalReward)} ${POINT_UNIT}!`);
    }, 950);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-600 dark:text-sky-400 mb-1">
            <Dices className="w-4 h-4" />
            <span>CRYSTAL CAPSULE MACHINE</span>
          </div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-slate-900 dark:text-white">
            ตู้กาชาปองผลึก BGT
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            ลุ้นรับแจ็กพอตสูงสุด <strong className="font-num text-amber-500">+100,000 {POINT_UNIT}</strong> • หมุน x10 การันตี R+ อย่างน้อย 1 ลูก!
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2 font-num font-bold text-sm text-sky-700 dark:text-sky-300">
            {POINT_UNIT} {formatNum(myEco.points)}
          </div>
          <button
            type="button"
            onClick={toggleSound}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Toggle gacha sound"
          >
            {soundOn ? <Volume2 className="w-4 h-4 text-emerald-500" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 3-Layer Arcade Machine */}
        <div className="lg:col-span-6">
          <div
            className={`rounded-[30px] border-2 border-sky-400/70 bg-gradient-to-b from-slate-800 to-slate-950 p-4 sm:p-5 shadow-2xl ${
              isPulling ? 'gc-shaking' : ''
            }`}
          >
            {/* Roof */}
            <div className="rounded-2xl bg-gradient-to-r from-sky-600 via-indigo-600 to-pink-600 px-4 py-2.5 flex items-center justify-between mb-3">
              <span className="font-display font-bold text-white text-sm tracking-wide">
                BGT CAPSULE ARCADE
              </span>
              <span className="font-num text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-950/70 text-amber-300 border border-amber-300/40">
                100 {POINT_UNIT} / ROLL
              </span>
            </div>

            {/* Layer 1: Glass Globe */}
            <div className="relative h-56 rounded-2xl border-2 border-sky-300/50 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.22),transparent_40%),radial-gradient(circle_at_50%_85%,rgba(56,189,248,0.2),#020617_82%)] overflow-hidden shadow-inner">
              {DISPLAY_CAPSULES.map((c, idx) => (
                <div
                  key={idx}
                  style={{
                    left: c.left,
                    bottom: c.bottom,
                    animationDelay: `${idx * 0.06}s`,
                  }}
                  className={`absolute w-11 h-11 rounded-full bg-gradient-to-b ${BALL_GRADIENTS[c.color]} border-2 border-white/80 flex items-center justify-center font-num text-[10px] font-bold text-white shadow-lg ${
                    isPulling ? 'gc-tumble' : ''
                  }`}
                >
                  <span className="drop-shadow">{c.label}</span>
                </div>
              ))}
              <div className="absolute inset-x-0 bottom-0 h-3 bg-gradient-to-r from-slate-900 via-slate-700 to-slate-900 border-t border-sky-400/50" />
            </div>

            {/* Layer 2: Control Deck (Coin Slot, Dial Knob, Status Lamp) */}
            <div className="my-3 rounded-2xl border border-slate-700 bg-slate-900/90 p-4 flex items-center justify-between gap-4">
              <div className="flex flex-col items-center gap-1">
                <div className="w-4 h-10 rounded-full bg-slate-950 border-2 border-amber-400/70 shadow-inner" />
                <span className="text-[10px] font-semibold text-slate-400">ช่องหยอด</span>
              </div>

              <button
                type="button"
                disabled={isPulling}
                onClick={() => handlePull(1)}
                title="กดหมุนกาชาปอง x1"
                className={`w-20 h-20 rounded-full bg-gradient-to-br from-sky-400 to-indigo-600 border-4 border-white/80 shadow-lg flex items-center justify-center cursor-pointer disabled:opacity-70 ${
                  isPulling ? 'gc-dial-spin' : 'hover:scale-105 transition-transform'
                }`}
              >
                <div className="w-14 h-4 rounded-full bg-white/90 shadow-inner" />
              </button>

              <div className="flex flex-col items-center gap-1">
                <div
                  className={`w-5 h-5 rounded-full border-2 border-white/50 ${
                    isPulling ? 'bg-amber-400 animate-ping' : 'bg-emerald-400 shadow-[0_0_12px_#34d399]'
                  }`}
                />
                <span className="text-[10px] font-semibold text-slate-400">
                  {isPulling ? 'กำลังสุ่ม' : 'พร้อม'}
                </span>
              </div>
            </div>

            {/* Layer 3: Dispenser Chute */}
            <div className="h-20 rounded-2xl border border-slate-700 bg-slate-950 flex items-center justify-center relative overflow-hidden">
              {droppedItem ? (
                <div
                  className={`w-14 h-14 rounded-full bg-gradient-to-b ${BALL_GRADIENTS[droppedItem.ballCls]} border-2 border-white flex flex-col items-center justify-center text-white font-num font-bold shadow-xl gc-drop`}
                >
                  <span className="text-[11px] leading-none">{droppedItem.badge}</span>
                </div>
              ) : (
                <span className="text-xs text-slate-500">ช่องรับลูกบอลกาชาปอง</span>
              )}
            </div>

            {/* Action Buttons */}
            <div className="grid grid-cols-2 gap-3 mt-4">
              <button
                type="button"
                disabled={isPulling}
                onClick={() => handlePull(1)}
                className="h-12 rounded-xl bg-sky-600 hover:bg-sky-500 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCw className={`w-4 h-4 ${isPulling ? 'animate-spin' : ''}`} />
                <span>หมุน x1 (100 {POINT_UNIT})</span>
              </button>
              <button
                type="button"
                disabled={isPulling}
                onClick={() => handlePull(10)}
                className="h-12 rounded-xl bg-gradient-to-r from-amber-500 to-rose-500 hover:opacity-95 disabled:opacity-60 text-white font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span>หมุน x10 (1,000 {POINT_UNIT})</span>
              </button>
            </div>
          </div>
        </div>

        {/* Rates & Recent Logs */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-5">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-3">
              ตารางอัตราการออก (รวม 100%)
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {CAPSULE_POOL.map((c) => (
                <div key={c.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`inline-flex items-center justify-center w-11 py-0.5 rounded-full bg-gradient-to-r ${BALL_GRADIENTS[c.ballCls]} text-white font-num font-bold text-[10px]`}
                    >
                      {c.badge}
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">{c.name}</span>
                  </div>
                  <div className="text-right font-num">
                    <span className="font-bold text-sky-600 dark:text-sky-400">
                      +{formatNum(c.pts)} {POINT_UNIT}
                    </span>
                    <span className="text-slate-400 ml-2">{c.weight.toFixed(2)}%</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2E] p-5">
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mb-3">
              ประวัติการสุ่มล่าสุด
            </h2>
            {logs.length === 0 ? (
              <div className="text-xs text-slate-400 py-4 text-center">ยังไม่มีประวัติการสุ่มในรอบนี้</div>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto bgt-scroll">
                {logs.map((l) => (
                  <div
                    key={l.id}
                    className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-900/60"
                  >
                    <span className="font-medium truncate">
                      [{l.badge}] {l.name}
                    </span>
                    <span className={`font-num font-bold shrink-0 ${l.pts >= 100 ? 'text-emerald-500' : 'text-slate-500'}`}>
                      +{formatNum(l.pts)} {POINT_UNIT}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Results Modal */}
      {results && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#111A2E] p-6 shadow-2xl space-y-4">
            <h3 className="font-display font-bold text-xl text-center text-slate-900 dark:text-white">
              🎉 ผลลัพธ์กาชาปอง x{results.length}
            </h3>
            <div className={`grid gap-2.5 ${results.length === 1 ? 'grid-cols-1 max-w-[200px] mx-auto' : 'grid-cols-2 sm:grid-cols-5'}`}>
              {results.map((c, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-2.5 flex flex-col items-center text-center"
                >
                  <div
                    className={`w-10 h-10 rounded-full bg-gradient-to-b ${BALL_GRADIENTS[c.ballCls]} border-2 border-white flex items-center justify-center font-num text-[10px] font-bold text-white shadow`}
                  >
                    {c.badge}
                  </div>
                  <div className="font-num font-bold text-xs text-sky-600 dark:text-sky-400 mt-1.5">
                    +{formatNum(c.pts)}
                  </div>
                </div>
              ))}
            </div>
            <div className="text-center font-num font-bold text-sm text-emerald-600 dark:text-emerald-400">
              รวมได้รับ +{formatNum(results.reduce((s, r) => s + r.pts, 0))} {POINT_UNIT}
            </div>
            <button
              type="button"
              onClick={() => setResults(null)}
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-sm cursor-pointer"
            >
              ตกลง
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
