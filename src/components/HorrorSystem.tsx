import { useEffect, useState } from 'react';
import { Eye, Skull } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { CURSED_TITLES, HORROR_FLASH_LINES } from '../lib/constants';
import { audioEngine } from '../lib/audio';
import { HORROR_IMAGES } from '../lib/musicConfig';
import { getHorrorRoundConfig } from '../lib/rules';

const CK_LINES = [
  '« ราชาคำสาป » ...กล้าดียังไงถึงปฏิเสธคำสารภาพของผม',
  'ทุกคำแปลที่ผมทุ่มเททั้งคืน คุณกลับกดให้คะแนนน้อยซ้ำๆ อย่างนั้นเหรอ...',
  'เอาล่ะ ในเมื่อคุณเลือกเส้นทางนี้เอง... จงรับยศต้องคำสาปไปซะ!',
];

const CHARA_INTRO_LINES = {
  low_repeat: [
    'เดี๋ยวก่อน...',
    'คุณให้คะแนนน้อย... บ่อยไปแล้วนะ',
    'ทุกดาวที่กด... ฉันจำได้หมดทุกครั้ง',
    'ถึงเวลาที่ฉันจะมอบ "ยศพิเศษ" ให้คุณแล้ว',
  ],
  all_one: [
    'สวัสดี... ผู้เล่นที่น่ารักของฉัน',
    'ให้ 1 ดาวหมดทุกช่อง โดยไม่เขียนเหตุผลเลยงั้นเหรอ?',
    'คุณคงอยากเจอฉัน... มากเลยสินะ',
    'มาเล่นเกมกับฉันหน่อยสิ =)',
  ],
  admin: [
    'โหมดทดสอบคำสาป .EXE เปิดใช้งานแล้ว...',
    'คุณให้คะแนนน้อย... บ่อยไปแล้วนะ',
    'พร้อมรับรอยข่วนและยศต้องคำสาปหรือยัง?',
  ],
};

function ClawScratchOverlay({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <svg
      className="pointer-events-none fixed inset-0 w-full h-full z-[90]"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <filter id="clawGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.1" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>
      {/* 4 diagonal crimson claw scratches */}
      <path d="M8,10 Q48,46 88,92" stroke="#991b1b" strokeWidth="3.8" fill="none" strokeLinecap="round" className="exe-claw" filter="url(#clawGlow)" />
      <path d="M18,5 Q56,42 94,82" stroke="#dc2626" strokeWidth="3.1" fill="none" strokeLinecap="round" className="exe-claw" style={{ animationDelay: '0.06s' }} filter="url(#clawGlow)" />
      <path d="M4,24 Q42,60 76,96" stroke="#ef4444" strokeWidth="2.7" fill="none" strokeLinecap="round" className="exe-claw" style={{ animationDelay: '0.12s' }} filter="url(#clawGlow)" />
      <path d="M26,2 Q64,38 98,68" stroke="#fca5a5" strokeWidth="1.6" fill="none" strokeLinecap="round" className="exe-claw" style={{ animationDelay: '0.16s' }} />
    </svg>
  );
}

function ScaryPortrait({ src, className = '' }: { src: string; className?: string }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!failed && src) {
    return (
      <img
        src={src}
        alt="EXE entity"
        onError={() => setFailed(true)}
        className={`object-contain drop-shadow-[0_0_32px_rgba(220,38,38,0.8)] ${className}`}
      />
    );
  }

  // Fallback eerie silhouette (Chara-inspired glowing eyes & slash smile)
  return (
    <svg
      viewBox="0 0 180 180"
      className={`drop-shadow-[0_0_32px_rgba(220,38,38,0.9)] ${className}`}
      aria-label="Cursed entity"
    >
      <circle cx="90" cy="90" r="80" fill="#140000" stroke="#7f1d1d" strokeWidth="3" />
      <ellipse cx="90" cy="96" rx="52" ry="60" fill="#090000" />
      <ellipse cx="66" cy="80" rx="11" ry="15" fill="#dc2626" />
      <ellipse cx="114" cy="80" rx="11" ry="15" fill="#dc2626" />
      <circle cx="66" cy="82" r="4" fill="#fef2f2" />
      <circle cx="114" cy="82" r="4" fill="#fef2f2" />
      <path
        d="M52,118 Q90,148 128,118"
        stroke="#ef4444"
        strokeWidth="5"
        strokeLinecap="round"
        fill="none"
      />
      <path d="M58,123 L64,132 M74,129 L78,137 M90,132 L90,140 M106,129 L102,137 M122,123 L116,132" stroke="#fca5a5" strokeWidth="2.5" />
    </svg>
  );
}

export function HorrorSystem() {
  const {
    isHorrorTriggered,
    horrorReason,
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

  // Phase: 'intro' (Chara typewriter) -> 'jumpscare' (flash + claws + shake) -> 'ritual' (apology / curse king)
  const [phase, setPhase] = useState<'intro' | 'jumpscare' | 'ritual'>('intro');
  const [lineIdx, setLineIdx] = useState(0);
  const [typed, setTyped] = useState('');
  const [scareImgIdx, setScareImgIdx] = useState(0);
  const [clawActive, setClawActive] = useState(false);

  const [confessInput, setConfessInput] = useState('');
  const [flashLine, setFlashLine] = useState(HORROR_FLASH_LINES[0]);
  const [eyePos, setEyePos] = useState({ top: '28%', left: '72%' });
  const [ckIdx, setCkIdx] = useState(0);
  const [slashActive, setSlashActive] = useState(false);

  const cfg = getHorrorRoundConfig(curseCount || 1);
  const introLines = CHARA_INTRO_LINES[horrorReason] || CHARA_INTRO_LINES.all_one;
  const allReady =
    topApologyClicks >= topApologyTarget &&
    bottomApologyClicks >= 3 &&
    horrorConfessDone &&
    horrorEyesClosed >= horrorEyesTarget;

  // Reset Chara intro whenever horror triggers
  useEffect(() => {
    if (isHorrorTriggered) {
      setPhase('intro');
      setLineIdx(0);
      setTyped('');
      setScareImgIdx(Math.floor(Math.random() * HORROR_IMAGES.length));
      setClawActive(false);
    }
  }, [isHorrorTriggered, curseCount, horrorReason]);

  // Chara typewriter effect with eerie low voice blip
  useEffect(() => {
    if (!isHorrorTriggered || phase !== 'intro') return;
    const full = introLines[lineIdx] || '';
    setTyped('');
    let i = 0;
    const timer = setInterval(() => {
      i += 1;
      setTyped(full.slice(0, i));
      if (i % 2 === 1) audioEngine.playCurseVoiceBlip();
      if (i >= full.length) clearInterval(timer);
    }, 48);
    return () => clearInterval(timer);
  }, [introLines, isHorrorTriggered, lineIdx, phase]);

  // Glitch flash loop during ritual
  useEffect(() => {
    if (!isHorrorTriggered || phase !== 'ritual') return;
    const t = setInterval(() => {
      setFlashLine(HORROR_FLASH_LINES[Math.floor(Math.random() * HORROR_FLASH_LINES.length)]);
      setScareImgIdx((prev) => (prev + 1) % HORROR_IMAGES.length);
      setEyePos({
        top: `${15 + Math.random() * 62}%`,
        left: `${12 + Math.random() * 74}%`,
      });
    }, 2600);
    return () => clearInterval(t);
  }, [isHorrorTriggered, phase]);

  const launchJumpscare = () => {
    setPhase('jumpscare');
    setClawActive(true);
    setScareImgIdx(Math.floor(Math.random() * HORROR_IMAGES.length));
    audioEngine.playHorrorJumpscare();
    setTimeout(() => {
      setClawActive(false);
      setPhase('ritual');
    }, 1550);
  };

  if (!isHorrorTriggered && !curseKingWarningOpen && !curseKingStageOpen) {
    return null;
  }

  // True Curse King VN Stage
  if (curseKingStageOpen) {
    return (
      <div
        id="curseKingStage"
        className="fixed inset-0 z-[80] bg-black text-rose-100 flex flex-col items-center justify-center p-6 overflow-hidden exe-scanlines"
      >
        <ClawScratchOverlay active={slashActive} />
        <div className="max-w-xl w-full rounded-3xl border border-amber-500/40 bg-gradient-to-b from-red-950/90 to-black p-6 sm:p-8 text-center space-y-5 shadow-[0_0_80px_rgba(220,38,38,0.45)]">
          <div className="flex justify-center">
            <ScaryPortrait src={HORROR_IMAGES[9]} className="w-36 h-36 sm:w-44 sm:h-44 curse-king-eye" />
          </div>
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
                audioEngine.playHorrorJumpscare();
                setTimeout(() => setSlashActive(false), 650);
                setCkIdx((i) => i + 1);
              }}
              className="px-6 py-3 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-semibold text-sm cursor-pointer"
            >
              ดำเนินต่อ...
            </button>
          ) : (
            <button
              type="button"
              onClick={finishCurseKingRoute}
              className="px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm cursor-pointer"
            >
              ยอมรับบทลงโทษและรับยศลับ "{CURSED_TITLES[1]}"
            </button>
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

  // Phase 1: Chara / Undertale-style dark dialogue confrontation
  if (phase === 'intro') {
    const isLast = lineIdx >= introLines.length - 1;
    return (
      <div
        id="charaIntroOverlay"
        className="fixed inset-0 z-[75] bg-black text-white flex flex-col items-center justify-center p-5 exe-scanlines"
      >
        <div className="max-w-lg w-full flex flex-col items-center gap-6 text-center">
          <div className="font-mono text-[11px] tracking-[0.25em] text-rose-500 animate-pulse">
            BGT_SYSTEM_OVERRIDE.EXE
          </div>
          <ScaryPortrait src={HORROR_IMAGES[scareImgIdx]} className="w-48 h-48 sm:w-56 sm:h-56" />
          <div className="w-full min-h-[104px] rounded-2xl border-2 border-white bg-black p-5 flex items-center justify-center">
            <p className="font-mono text-base sm:text-xl text-rose-100 leading-relaxed">
              * {typed}
              <span className="inline-block w-2 h-5 bg-rose-500 ml-1 animate-pulse align-middle" />
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            {!isLast ? (
              <button
                type="button"
                onClick={() => setLineIdx((i) => i + 1)}
                className="px-7 py-2.5 rounded-xl border-2 border-white hover:bg-white hover:text-black font-mono font-bold text-sm transition-colors cursor-pointer"
              >
                [ ต่อไป ]
              </button>
            ) : (
              <button
                type="button"
                onClick={launchJumpscare}
                className="px-7 py-3 rounded-xl border-2 border-rose-500 bg-rose-700 hover:bg-rose-600 text-white font-mono font-bold text-sm shadow-[0_0_28px_rgba(220,38,38,0.65)] cursor-pointer"
              >
                [ = ) ยอมรับชะตากรรม ]
              </button>
            )}
            <button
              type="button"
              onClick={forgiveAndResetHorror}
              className="px-4 py-2.5 rounded-xl border border-zinc-700 text-zinc-400 hover:text-white text-xs cursor-pointer"
            >
              ข้ามเอฟเฟกต์
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Phase 2: Sudden Jumpscare + Claw Scratches + Shake
  if (phase === 'jumpscare') {
    return (
      <div
        id="horrorJumpscare"
        className="fixed inset-0 z-[85] bg-black flex items-center justify-center overflow-hidden exe-shake"
      >
        <div className="absolute inset-0 bg-red-700/35 animate-pulse" />
        <ScaryPortrait
          src={HORROR_IMAGES[scareImgIdx]}
          className="w-[82vw] max-w-md h-[82vw] max-h-[82vh] scale-125"
        />
        <ClawScratchOverlay active={clawActive} />
        <div className="fixed bottom-12 inset-x-0 text-center z-[91]">
          <div className="font-mono font-bold text-2xl sm:text-4xl text-rose-500 tracking-widest drop-shadow-[0_0_16px_#000]">
            ให้คะแนนน้อยบ่อยไปแล้ว...
          </div>
        </div>
      </div>
    );
  }

  // Phase 3: Main Horror .EXE Ritual Overlay + Cosmetic Special Role Reward
  return (
    <div className="fixed inset-0 z-[70] bg-[#060001] text-rose-100 overflow-y-auto flex items-center justify-center p-4 horror-flicker exe-scanlines">
      {/* Floating Blood Eye Target */}
      {horrorEyesClosed < horrorEyesTarget && (
        <button
          type="button"
          onClick={() => {
            setClawActive(true);
            setTimeout(() => setClawActive(false), 450);
            recordHorrorEyeClick();
          }}
          style={{ top: eyePos.top, left: eyePos.left }}
          title="กดปิดดวงตา"
          className="fixed z-20 w-12 h-12 rounded-full bg-black border-2 border-rose-500 shadow-[0_0_24px_#ef4444] flex items-center justify-center animate-pulse cursor-pointer"
        >
          <Eye className="w-6 h-6 text-rose-500" />
        </button>
      )}
      <ClawScratchOverlay active={clawActive} />

      <div className="max-w-lg w-full rounded-3xl border-2 border-rose-700/80 bg-zinc-950/95 p-5 sm:p-7 space-y-4 shadow-[0_0_60px_rgba(220,38,38,0.35)] relative z-10 my-4">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-rose-400">
          <span>BGT_CURSE // ROUND {cfg.round}</span>
          <span className="truncate">{flashLine}</span>
        </div>

        {/* Special Cosmetic Role Unlocked Banner */}
        <div className="rounded-2xl border border-rose-500/40 bg-rose-950/45 p-3 flex items-center gap-3">
          <ScaryPortrait src={HORROR_IMAGES[scareImgIdx]} className="w-12 h-12 shrink-0" />
          <div className="min-w-0">
            <div className="text-[10px] font-mono text-rose-300">ปลดล็อกยศ & กรอบตกแต่งพิเศษแล้ว!</div>
            <div className="font-display font-bold text-sm text-white truncate">
              {CURSED_TITLES[0]}
            </div>
            <div className="text-[10px] text-rose-200/70">
              เป็นยศตกแต่งโปรไฟล์และฉายาลับ (ไม่สามารถใช้สิทธิ์แอดมินได้)
            </div>
          </div>
        </div>

        <div>
          <h2 className="font-display font-bold text-xl sm:text-2xl text-rose-400">{cfg.title}</h2>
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
            className="flex-1 py-2.5 rounded-xl border border-rose-700 bg-rose-950/60 hover:bg-rose-900 text-xs font-semibold cursor-pointer"
          >
            ขอโทษครับ (บน)
          </button>
          <button
            type="button"
            onClick={recordBottomApology}
            className="flex-1 py-2.5 rounded-xl border border-rose-700 bg-rose-950/60 hover:bg-rose-900 text-xs font-semibold cursor-pointer"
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

        <div className="flex flex-col sm:flex-row gap-2">
          {allReady && (
            <button
              type="button"
              onClick={forgiveAndResetHorror}
              className="flex-1 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm cursor-pointer"
            >
              🙏 อ้อนวอนขอกลับสู่หน้าปกติ
            </button>
          )}
          <button
            type="button"
            onClick={forgiveAndResetHorror}
            className="py-2.5 px-4 rounded-xl border border-zinc-700 text-zinc-400 hover:text-white text-xs cursor-pointer"
          >
            ออกจากโหมดหลอน
          </button>
        </div>
      </div>
    </div>
  );
}
