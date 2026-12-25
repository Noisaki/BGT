import { useEffect, useRef, useState } from 'react';
import { RotateCcw, Skull, X } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { CURSED_TITLES } from '../lib/constants';
import { audioEngine } from '../lib/audio';
import { HORROR_VN_SCRIPT, type HorrorVnChoice } from '../lib/characterConfig';
import { TalkingSprite } from './TalkingSprite';

type VnStep =
  | 'intro'
  | 'choice_1'
  | 'reaction_1'
  | 'choice_2'
  | 'reaction_2'
  | 'final_verdict'
  | 'jumpscare'
  | 'aftermath';

function ClawScratchOverlay({ active }: { active: boolean }) {
  if (!active) return null;
  return (
    <svg
      className="pointer-events-none fixed inset-0 w-full h-full z-[95]"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <path d="M8,10 Q48,46 88,92" stroke="#991b1b" strokeWidth="3.8" fill="none" strokeLinecap="round" className="exe-claw" />
      <path d="M18,5 Q56,42 94,82" stroke="#dc2626" strokeWidth="3.1" fill="none" strokeLinecap="round" className="exe-claw" style={{ animationDelay: '0.06s' }} />
      <path d="M4,24 Q42,60 76,96" stroke="#ef4444" strokeWidth="2.7" fill="none" strokeLinecap="round" className="exe-claw" style={{ animationDelay: '0.12s' }} />
      <path d="M26,2 Q64,38 98,68" stroke="#fca5a5" strokeWidth="1.6" fill="none" strokeLinecap="round" className="exe-claw" style={{ animationDelay: '0.16s' }} />
    </svg>
  );
}

/**
 * Bug-free linear Visual Novel Horror System:
 * intro -> choice_1 -> reaction_1 -> choice_2 -> reaction_2 -> final_verdict -> jumpscare (once) -> aftermath
 * No premature jumpscare, no racing intervals, always has a clean skip/exit button.
 * Completing the verdict sets protoCorrupted = true so PROTO-AI visibly glitches afterward.
 */
export function HorrorSystem() {
  const {
    isHorrorTriggered,
    forgiveAndResetHorror,
    setProtoCorrupted,
    curseKingWarningOpen,
    closeCurseKingWarning,
    curseKingStageOpen,
    finishCurseKingRoute,
    startCurseKingRoute,
  } = useApp();

  const [step, setStep] = useState<VnStep>('intro');
  const [lineIdx, setLineIdx] = useState(0);
  const [scriptLines, setScriptLines] = useState<string[]>(HORROR_VN_SCRIPT.intro);
  const [typed, setTyped] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  const typeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const scareTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimers = () => {
    if (typeTimerRef.current) {
      clearInterval(typeTimerRef.current);
      typeTimerRef.current = null;
    }
    if (scareTimerRef.current) {
      clearTimeout(scareTimerRef.current);
      scareTimerRef.current = null;
    }
  };

  // Reset cleanly whenever horror opens
  useEffect(() => {
    if (isHorrorTriggered) {
      clearTimers();
      setStep('intro');
      setScriptLines(HORROR_VN_SCRIPT.intro);
      setLineIdx(0);
      setTyped('');
      setIsTyping(false);
    }
    return () => clearTimers();
  }, [isHorrorTriggered]);

  const currentLine =
    step === 'final_verdict'
      ? HORROR_VN_SCRIPT.finalLine
      : step === 'choice_1'
        ? 'ว่าไง... คุณมีอะไรจะแก้ตัวไหม?'
        : step === 'choice_2'
          ? 'แล้วตอนนี้... คุณอยากจะพูดอะไรอีกไหม?'
          : scriptLines[lineIdx] || '';

  // Typewriter driven cleanly by currentLine
  useEffect(() => {
    if (!isHorrorTriggered || step === 'jumpscare' || step === 'aftermath') return;
    if (typeTimerRef.current) {
      clearInterval(typeTimerRef.current);
      typeTimerRef.current = null;
    }

    const full = currentLine;
    if (!full) {
      setTyped('');
      setIsTyping(false);
      return;
    }

    setTyped('');
    setIsTyping(true);
    let i = 0;
    typeTimerRef.current = setInterval(() => {
      i += 1;
      setTyped(full.slice(0, i));
      if (i % 2 === 1) audioEngine.playCurseVoiceBlip();
      if (i >= full.length) {
        if (typeTimerRef.current) {
          clearInterval(typeTimerRef.current);
          typeTimerRef.current = null;
        }
        setIsTyping(false);
      }
    }, 36);

    return () => {
      if (typeTimerRef.current) {
        clearInterval(typeTimerRef.current);
        typeTimerRef.current = null;
      }
    };
  }, [currentLine, isHorrorTriggered, step]);

  const triggerSingleJumpscare = () => {
    clearTimers();
    setStep('jumpscare');
    audioEngine.playHorrorJumpscare();
    scareTimerRef.current = setTimeout(() => {
      setProtoCorrupted(true);
      setStep('aftermath');
    }, 1500);
  };

  const handleAdvance = () => {
    // If still typing, finish line immediately (standard VN feel!)
    if (isTyping) {
      if (typeTimerRef.current) {
        clearInterval(typeTimerRef.current);
        typeTimerRef.current = null;
      }
      setTyped(currentLine);
      setIsTyping(false);
      return;
    }

    if (step === 'intro') {
      if (lineIdx < scriptLines.length - 1) {
        setLineIdx((i) => i + 1);
      } else {
        setStep('choice_1');
      }
      return;
    }

    if (step === 'reaction_1') {
      if (lineIdx < scriptLines.length - 1) {
        setLineIdx((i) => i + 1);
      } else {
        setStep('choice_2');
      }
      return;
    }

    if (step === 'reaction_2') {
      if (lineIdx < scriptLines.length - 1) {
        setLineIdx((i) => i + 1);
      } else {
        setStep('final_verdict');
      }
      return;
    }

    if (step === 'final_verdict') {
      triggerSingleJumpscare();
    }
  };

  const handleChoice = (choice: HorrorVnChoice) => {
    audioEngine.playClick();
    setScriptLines(choice.replyLines);
    setLineIdx(0);
    setStep(choice.nextStep === 'reaction_1' ? 'reaction_1' : 'reaction_2');
  };

  const handleExit = () => {
    clearTimers();
    forgiveAndResetHorror(step === 'aftermath');
  };

  // Optional Curse King fallback route (if triggered separately)
  if (curseKingStageOpen) {
    return (
      <div className="fixed inset-0 z-[85] bg-[#060001] text-rose-100 flex flex-col items-center justify-center p-6 exe-scanlines">
        <div className="max-w-md w-full rounded-3xl border border-amber-500/40 bg-zinc-950 p-6 text-center space-y-5 shadow-2xl">
          <TalkingSprite character="horror" speaking={false} mood="jumpscare" className="w-40 h-40 mx-auto" />
          <div className="font-mono text-xs tracking-widest text-amber-400">TRUE_CURSE_KING.EXE</div>
          <p className="text-sm leading-relaxed text-rose-100">
            จงรับฉายาตกแต่งลับ <strong>{CURSED_TITLES[1]}</strong> ไปซะ! (เป็นยศตกแต่งเท่านั้น ไม่มีสิทธิ์แอดมิน)
          </p>
          <button
            type="button"
            onClick={() => {
              setProtoCorrupted(true);
              finishCurseKingRoute();
            }}
            className="w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-sm cursor-pointer"
          >
            รับยศตกแต่ง & ปิดหน้าต่าง
          </button>
        </div>
      </div>
    );
  }

  if (curseKingWarningOpen) {
    return (
      <div className="fixed inset-0 z-[85] bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="max-w-md w-full rounded-3xl border-2 border-rose-600 bg-zinc-950 text-rose-100 p-6 text-center space-y-4">
          <Skull className="w-12 h-12 text-rose-500 mx-auto" />
          <h3 className="font-display font-bold text-xl text-rose-400">ปลุกราชาคำสาป?</h3>
          <div className="flex gap-3">
            <button type="button" onClick={closeCurseKingWarning} className="flex-1 py-2.5 rounded-xl border border-zinc-700 text-xs font-semibold cursor-pointer">
              ยกเลิก
            </button>
            <button type="button" onClick={startCurseKingRoute} className="flex-1 py-2.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer">
              ปลุกราชาคำสาป
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isHorrorTriggered) return null;

  // Phase: Single synchronized Jumpscare
  if (step === 'jumpscare') {
    return (
      <div
        id="horrorJumpscare"
        className="fixed inset-0 z-[90] bg-[#090001] flex flex-col items-center justify-center overflow-hidden exe-shake"
      >
        <div className="absolute inset-0 bg-red-700/35 animate-pulse" />
        <TalkingSprite
          character="horror"
          speaking
          mood="jumpscare"
          className="relative z-10 w-[76vw] max-w-md h-[76vw] max-h-[68vh] scale-125"
        />
        <ClawScratchOverlay active />
        <div className="relative z-[96] mt-4 font-display font-bold text-2xl sm:text-4xl text-rose-400 tracking-wider drop-shadow-[0_0_16px_#000]">
          สมควรแล้ว... ลาก่อนนะ
        </div>
      </div>
    );
  }

  // Phase: Aftermath (reward unlocked + PROTO-AI corrupted)
  if (step === 'aftermath') {
    return (
      <div
        id="horrorAftermath"
        className="fixed inset-0 z-[80] bg-[#060001] text-rose-100 flex items-center justify-center p-4 exe-scanlines"
      >
        <div className="max-w-md w-full rounded-3xl border-2 border-rose-600/80 bg-zinc-950 p-6 sm:p-7 text-center space-y-4 shadow-[0_0_60px_rgba(220,38,38,0.45)]">
          <TalkingSprite character="horror" speaking={false} className="w-28 h-28 mx-auto opacity-85" />
          <div className="font-mono text-[11px] tracking-[0.2em] text-rose-400">
            SYSTEM_INFECTED.EXE
          </div>
          <h2 className="font-display font-bold text-2xl text-white">
            ปลดล็อกยศลับแล้ว
          </h2>
          <div className="rounded-2xl border border-rose-500/40 bg-rose-950/45 p-3.5 text-sm font-bold text-rose-200">
            {CURSED_TITLES[0]}
          </div>
          <p className="text-xs text-rose-200/80 leading-relaxed">
            ยศและกรอบนี้ใช้ <strong>ตกแต่งโปรไฟล์เท่านั้น</strong> (ไม่มีสิทธิ์แอดมิน)
            และดูเหมือนว่าคำสาปจะไปรบกวน <strong>PROTO-AI</strong> ด้วย...
          </p>
          <button
            type="button"
            onClick={handleExit}
            className="w-full py-3 rounded-xl bg-rose-700 hover:bg-rose-600 text-white font-bold text-sm cursor-pointer"
          >
            กลับสู่หน้าเว็บปกติ (PROTO-AI จะเปลี่ยนไป)
          </button>
        </div>
      </div>
    );
  }

  // Main Visual Novel Stage
  const showChoices = !isTyping && (step === 'choice_1' || step === 'choice_2');
  const activeChoices = step === 'choice_1' ? HORROR_VN_SCRIPT.choices1 : HORROR_VN_SCRIPT.choices2;

  return (
    <div
      id="horrorVnOverlay"
      className="fixed inset-0 z-[80] bg-[#060001] text-white flex flex-col justify-between p-4 sm:p-6 overflow-y-auto exe-scanlines"
    >
      {/* Top Bar — always provides safe exit */}
      <div className="relative z-10 max-w-2xl w-full mx-auto flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] tracking-[0.2em] text-rose-500">
          BGT_VN_CURSE.EXE
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              clearTimers();
              setStep('intro');
              setScriptLines(HORROR_VN_SCRIPT.intro);
              setLineIdx(0);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-zinc-700 text-zinc-300 hover:text-white text-[11px] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
            <span>เริ่มใหม่</span>
          </button>
          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-zinc-600 bg-zinc-900/90 text-zinc-200 hover:text-white hover:border-rose-500 text-xs font-semibold cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>ข้าม / ออก</span>
          </button>
        </div>
      </div>

      {/* Character Portrait Stage */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center py-4">
        <div
          className={`transition-transform duration-300 ${
            step === 'final_verdict' ? 'scale-110' : step === 'choice_2' ? 'scale-105' : ''
          }`}
        >
          <TalkingSprite
            character="horror"
            speaking={isTyping}
            className="w-48 h-48 sm:w-64 sm:h-64 drop-shadow-[0_0_40px_rgba(220,38,38,0.55)]"
          />
        </div>
      </div>

      {/* Visual Novel Dialogue Box & Choices */}
      <div className="relative z-10 max-w-2xl w-full mx-auto space-y-3 pb-2">
        {showChoices && (
          <div className="grid grid-cols-1 gap-2">
            {activeChoices.map((choice) => (
              <button
                key={choice.id}
                type="button"
                onClick={() => handleChoice(choice)}
                className="w-full text-left px-4 py-3 rounded-xl border-2 border-white/80 bg-black/90 hover:bg-rose-950/90 hover:border-rose-400 text-sm font-semibold text-white transition-colors cursor-pointer"
              >
                ▸ {choice.label}
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={showChoices ? undefined : handleAdvance}
          className={`w-full text-left rounded-2xl border-2 ${
            step === 'final_verdict' ? 'border-rose-500 bg-red-950/90' : 'border-white bg-black/95'
          } p-4 sm:p-5 min-h-[112px] flex flex-col justify-between transition-colors ${
            showChoices ? 'cursor-default' : 'cursor-pointer hover:border-rose-300'
          }`}
        >
          <div>
            <div className="font-mono text-[11px] font-bold text-rose-400 mb-1.5">
              ??? // {step === 'final_verdict' ? 'NO ESCAPE' : 'UNKNOWN'}
            </div>
            <p className="text-base sm:text-lg leading-relaxed text-rose-50">
              {typed}
              {isTyping && (
                <span className="inline-block w-2 h-5 bg-rose-500 ml-1 animate-pulse align-middle" />
              )}
            </p>
          </div>
          {!showChoices && (
            <div className="text-right text-[11px] font-mono text-rose-300/90 mt-2">
              {isTyping
                ? 'แตะเพื่อแสดงข้อความทั้งหมด'
                : step === 'final_verdict'
                  ? '▸ แตะเพื่อรับชะตากรรม...'
                  : '▸ แตะเพื่ออ่านต่อ'}
            </div>
          )}
        </button>
      </div>
    </div>
  );
}
