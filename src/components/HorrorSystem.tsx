import { useEffect, useState } from 'react';
import { Eye, Skull } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { HORROR_FLASH_LINES } from '../lib/constants';
import { getHorrorRoundConfig } from '../lib/rules';

const CK_LINES = [
  '« ราชาคำสาป » ...กล้าดียังไงถึงปฏิเสธคำสารภาพของผม',
  'ทุกคำแปลที่ผมทุ่มเททั้งคืน คุณกลับมองไม่เห็นค่ามันเลยเหรอ...',
  'เอาล่ะ ในเมื่อคุณเลือกเส้นทางนี้เอง... จงเลือกว่าจะยอมรับมันไหม!',
];

export function HorrorSystem() {
  const {
    isHorrorTriggered,
    curseCount,
    horrorEyesClosed,
    horrorEyesTarget,
    horrorConfessDone,
    topApologyClicks,
    topApologyTarget,
    bottomApologyClicks,
    curseKingWarningOpen,
    curseKingStageOpen,
    recordHorrorEyeClick,
    recordHorrorConfess,
    recordTopApology,
    recordBottomApology,
    forgiveAndResetHorror,
    openCurseKingWarning,
    closeCurseKingWarning,
    startCurseKingRoute,
    finishCurseKingRoute,
    showToast,
  } = useApp();

  const [confessInput, setConfessInput] = useState('');
  const [flashLine, setFlashLine] = useState(HORROR_FLASH_LINES[0]);
  const [eyePos, setEyePos] = useState({ top: '28%', left: '72%' });
  const [ckIdx, setCkIdx] = useState(0);
  const [slashActive, setSlashActive] = useState(false);

  const cfg = getHorrorRoundConfig(curseCount || 1);
  const allReady =
    topApologyClicks >= topApologyTarget &&
    bottomApologyClicks >= 3 &&
    horrorConfessDone &&
    horrorEyesClosed >= horrorEyesTarget;

  useEffect(() => {
    if (!isHorrorTriggered) return;
    const t = setInterval(() => {
      setFlashLine(HORROR_FLASH_LINES[Math.floor(Math.random() * HORROR_FLASH_LINES.length)]);
      setEyePos({
        top: `${15 + Math.random() * 62}%`,
        left: `${12 + Math.random() * 74}%`,
      });
    }, 2400);
    return () => clearInterval(t);
  }, [isHorrorTriggered]);

  if (!isHorrorTriggered && !curseKingWarningOpen && !curseKingStageOpen) {
    return null;
  }

  // True Curse King VN Stage
  if (curseKingStageOpen) {
    return (
      <div
        id="curseKingStage"
        className="fixed inset-0 z-[80] bg-black text-rose-100 flex flex-col items-center justify-center p-6 overflow-hidden"
      >
        {slashActive && (
          <svg className="pointer-events-none fixed inset-0 w-full h-full z-20" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M10,15 L90,85" stroke="#dc2626" strokeWidth="2.5" className="horror-slash" />
            <path d="M18,8 L96,76" stroke="#ef4444" strokeWidth="1.5" className="horror-slash" />
            <path d="M4,24 L82,94" stroke="#fca5a5" strokeWidth="1" className="horror-slash" />
          </svg>
        )}

        <div className="max-w-xl w-full rounded-3xl border border-amber-500/40 bg-gradient-to-b from-red-950/90 to-black p-8 text-center space-y-6 shadow-[0_0_80px_rgba(220,38,38,0.45)]">
          <div className="text-6xl curse-king-eye">👑</div>
          <div className="font-mono text-xs tracking-widest text-amber-400">
            TRUE_CURSE_KING.EXE
          </div>
          <p className="font-display text-lg sm:text-2xl leading-relaxed min-h-[72px]">
            {CK_LINES[ckIdx]}
          </p>

          {ckIdx < CK_LINES.length - 1 ? (
            <button
              type="button"
              onClick={() => {
                setSlashActive(true);
                setTimeout(() => setSlashActive(false), 600);
                setCkIdx((i) => i + 1);
              }}
              className="px-6 py-3 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-semibold text-sm cursor-pointer"
            >
              ดำเนินต่อ...
            </button>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3 justify-center">
              <button
                type="button"
                onClick={finishCurseKingRoute}
                className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm cursor-pointer"
              >
                ยอมรับบทลงโทษและปลดล็อกยศลับ
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Curse King Warning Modal
  if (curseKingWarningOpen) {
    return (
      <div className="fixed inset-0 z-[75] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl border-2 border-rose-600 bg-zinc-950 text-rose-100 p-6 text-center space-y-4 shadow-[0_0_60px_rgba(220,38,38,0.6)]">
          <Skull className="w-12 h-12 text-rose-500 mx-auto" />
          <h3 className="font-display font-bold text-2xl text-rose-400">คำเตือนจากระบบต้องสาป</h3>
          <p className="text-xs leading-relaxed text-rose-200/80">
            คุณพิมพ์คำว่า <strong>"ไม่ขอโทษ!"</strong> ...แน่ใจแล้วหรือที่จะปลุก <strong>ราชาคำสาป (TRUE CURSE)</strong>?
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={closeCurseKingWarning}
              className="flex-1 py-2.5 rounded-xl border border-zinc-700 text-xs font-semibold cursor-pointer"
            >
              ถอยกลับไปขอโทษ
            </button>
            <button
              type="button"
              onClick={startCurseKingRoute}
              className="flex-1 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer"
            >
              ปลุกราชาคำสาป!
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Main Horror .EXE Ritual Overlay
  return (
    <div className="fixed inset-0 z-[70] bg-[#070000]/96 text-rose-100 overflow-y-auto flex items-center justify-center p-4 horror-flicker">
      {/* Floating Blood Eye Target */}
      {horrorEyesClosed < horrorEyesTarget && (
        <button
          type="button"
          onClick={recordHorrorEyeClick}
          style={{ top: eyePos.top, left: eyePos.left }}
          title="กดปิดดวงตา"
          className="fixed z-20 w-12 h-12 rounded-full bg-black border-2 border-rose-500 shadow-[0_0_24px_#ef4444] flex items-center justify-center animate-pulse cursor-pointer"
        >
          <Eye className="w-6 h-6 text-rose-500" />
        </button>
      )}

      <div className="max-w-lg w-full rounded-3xl border-2 border-rose-700/80 bg-zinc-950/95 p-6 sm:p-8 space-y-5 shadow-[0_0_60px_rgba(220,38,38,0.35)] relative z-10">
        <div className="flex items-center justify-between text-xs font-mono text-rose-400">
          <span>BGT_CURSE // ROUND {cfg.round}</span>
          <span>{flashLine}</span>
        </div>

        <div>
          <h2 className="font-display font-bold text-2xl text-rose-400">{cfg.title}</h2>
          <p className="text-xs text-rose-200/80 mt-1 leading-relaxed">{cfg.sub}</p>
        </div>

        {/* Checklist */}
        <div className="space-y-2 text-xs bg-black/60 rounded-2xl p-4 border border-rose-900/60">
          <div className="flex justify-between">
            <span>1. กดปุ่มขอโทษด้านบน</span>
            <span className="font-num font-bold">{Math.min(topApologyClicks, topApologyTarget)} / {topApologyTarget}</span>
          </div>
          <div className="flex justify-between">
            <span>2. กดปุ่มขอโทษด้านล่าง</span>
            <span className="font-num font-bold">{Math.min(bottomApologyClicks, 3)} / 3</span>
          </div>
          <div className="flex justify-between">
            <span>3. พิมพ์คำสารภาพ (ห้ามวาง)</span>
            <span className="font-bold">{horrorConfessDone ? '✓ ผ่าน' : 'ยังไม่ผ่าน'}</span>
          </div>
          <div className="flex justify-between">
            <span>4. กดปิดดวงตาที่ลอยอยู่</span>
            <span className="font-num font-bold">{Math.min(horrorEyesClosed, horrorEyesTarget)} / {horrorEyesTarget}</span>
          </div>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={recordTopApology}
            className="flex-1 py-2 rounded-xl border border-rose-700 bg-rose-950/60 hover:bg-rose-900 text-xs font-semibold cursor-pointer"
          >
            ขอโทษครับ (บน)
          </button>
          <button
            type="button"
            onClick={recordBottomApology}
            className="flex-1 py-2 rounded-xl border border-rose-700 bg-rose-950/60 hover:bg-rose-900 text-xs font-semibold cursor-pointer"
          >
            ขอโทษจริงๆ (ล่าง)
          </button>
        </div>

        <div className="space-y-1.5">
          <div className="text-[11px] text-rose-300">
            พิมพ์ประโยคนี้: <strong>{cfg.confess}</strong>
          </div>
          <input
            value={confessInput}
            onPaste={(e) => {
              e.preventDefault();
              showToast('👁️ ห้ามก๊อปวางครับ... พิมพ์เองนะ');
            }}
            onChange={(e) => {
              const v = e.target.value;
              setConfessInput(v);
              if (v.trim() === 'ไม่ขอโทษ!') {
                openCurseKingWarning();
              } else if (v.trim() === cfg.confess) {
                recordHorrorConfess();
              }
            }}
            placeholder="พิมพ์คำสารภาพที่นี่..."
            className="w-full px-3 py-2.5 rounded-xl border border-rose-800 bg-black text-rose-100 text-xs"
          />
        </div>

        {allReady && (
          <button
            type="button"
            onClick={forgiveAndResetHorror}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
          >
            🙏 อ้อนวอนขอกลับสู่หน้าปกติ
          </button>
        )}
      </div>
    </div>
  );
}
