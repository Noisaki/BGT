import { useCallback, useEffect, useRef, useState } from 'react';
import { Bot, Minus, Sparkles } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { audioEngine } from '../lib/audio';
import {
  PROTO_BLUSH_LINES,
  PROTO_CHEER_LINES,
  PROTO_PAGE_SCRIPTS,
  PROTO_SPRITES,
} from '../lib/constants';

type ProtoMode = keyof typeof PROTO_SPRITES;

function ProtoAvatar({ mode, onFailed }: { mode: ProtoMode; onFailed: () => void }) {
  const [failed, setFailed] = useState(false);

  if (!failed) {
    return (
      <img
        src={PROTO_SPRITES[mode]}
        alt="PROTO-AI"
        referrerPolicy="no-referrer"
        onError={() => {
          setFailed(true);
          onFailed();
        }}
        className={`w-16 h-16 object-contain select-none pointer-events-none ${
          mode === 'cheer' ? 'animate-proto-cheer' : ''
        }`}
      />
    );
  }

  // Polished Protogen SVG Companion fallback (supports idle / blink / talk / blush / cheer!)
  const isBlush = mode === 'blush';
  const isCheer = mode === 'cheer';
  const isTalk = mode === 'talk';
  const isBlink = mode === 'blink';

  return (
    <svg
      viewBox="0 0 100 100"
      className={`w-16 h-16 select-none pointer-events-none ${isCheer ? 'animate-proto-cheer' : ''}`}
      aria-label="PROTO-AI"
    >
      {/* Ears / Fins */}
      <polygon points="18,46 10,16 36,28" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points="82,46 90,16 64,28" fill="#0ea5e9" stroke="#0c4a6e" strokeWidth="2.5" strokeLinejoin="round" />
      {/* Helmet Base */}
      <rect x="20" y="24" width="60" height="54" rx="22" fill="#e2e8f0" stroke="#334155" strokeWidth="2.5" />
      {/* Side Ear LED */}
      <circle cx="19" cy="54" r="6" fill={isBlush ? '#f472b6' : isCheer ? '#fde047' : '#38bdf8'} stroke="#0f172a" strokeWidth="2" />
      <circle cx="81" cy="54" r="6" fill={isBlush ? '#f472b6' : isCheer ? '#fde047' : '#38bdf8'} stroke="#0f172a" strokeWidth="2" />
      {/* Visor */}
      <rect x="27" y="34" width="46" height="34" rx="14" fill="#0f172a" />
      {/* Visor Eyes */}
      {isCheer ? (
        <>
          <path d="M35,48 L43,42 L47,50" fill="none" stroke="#fde047" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M65,48 L57,42 L53,50" fill="none" stroke="#fde047" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : isBlush ? (
        <>
          <path d="M35,49 Q41,44 46,49" fill="none" stroke="#f472b6" strokeWidth="3" strokeLinecap="round" />
          <path d="M54,49 Q59,44 65,49" fill="none" stroke="#f472b6" strokeWidth="3" strokeLinecap="round" />
          <line x1="34" y1="54" x2="40" y2="54" stroke="#fb7185" strokeWidth="2.5" strokeLinecap="round" />
          <line x1="60" y1="54" x2="66" y2="54" stroke="#fb7185" strokeWidth="2.5" strokeLinecap="round" />
        </>
      ) : isBlink ? (
        <>
          <line x1="36" y1="48" x2="45" y2="48" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
          <line x1="55" y1="48" x2="64" y2="48" stroke="#38bdf8" strokeWidth="3" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="41" cy="48" rx="4.5" ry="5.5" fill="#38bdf8" />
          <ellipse cx="59" cy="48" rx="4.5" ry="5.5" fill="#38bdf8" />
        </>
      )}
      {/* Visor Mouth */}
      {isTalk ? (
        <rect x="44" y="56" width="12" height="5" rx="2.5" fill="#38bdf8" />
      ) : isCheer ? (
        <path d="M41,56 Q50,65 59,56" fill="none" stroke="#fde047" strokeWidth="2.6" strokeLinecap="round" />
      ) : (
        <path d="M42,58 Q50,62 58,58" fill="none" stroke={isBlush ? '#f472b6' : '#38bdf8'} strokeWidth="2.4" strokeLinecap="round" />
      )}
      {/* Antenna */}
      <line x1="50" y1="24" x2="50" y2="12" stroke="#334155" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="50" cy="10" r="4" fill={isCheer ? '#fde047' : '#38bdf8'} />
    </svg>
  );
}

export function ProtoAssistant() {
  const {
    page,
    loginGateOpen,
    isHorrorTriggered,
    curseKingStageOpen,
    protoCheerTick,
    protoHintMessage,
  } = useApp();

  const [minimized, setMinimized] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [mode, setMode] = useState<ProtoMode>('idle');
  const [displayedText, setDisplayedText] = useState('');
  const [lineIdx, setLineIdx] = useState(0);
  const [svgFallback, setSvgFallback] = useState(false);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 640) setMinimized(true);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const typeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cheerEndRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCheerLineRef = useRef(0);

  const speakLine = useCallback((text: string, nextMode: ProtoMode = 'talk', holdMs = 2400) => {
    if (typeTimerRef.current) clearInterval(typeTimerRef.current);
    if (stateTimerRef.current) clearTimeout(stateTimerRef.current);

    setMode(nextMode);
    setDisplayedText('');
    let idx = 0;
    typeTimerRef.current = setInterval(() => {
      idx += 1;
      setDisplayedText(text.slice(0, idx));
      if (idx % 3 === 0) audioEngine.playProtoRobotBlip();
      if (idx >= text.length) {
        if (typeTimerRef.current) clearInterval(typeTimerRef.current);
        stateTimerRef.current = setTimeout(() => {
          setMode('idle');
        }, holdMs);
      }
    }, 26);
  }, []);

  // Hidden on Login Gate & Horror/Curse routes (exact original behavior)
  const visible = !loginGateOpen && !isHorrorTriggered && !curseKingStageOpen;

  // Speak page guide on page switch
  useEffect(() => {
    if (!visible) return;
    const cfg = PROTO_PAGE_SCRIPTS[page] || PROTO_PAGE_SCRIPTS.home;
    setLineIdx(0);
    speakLine(cfg.lines[0], 'talk', 1800);
    // Auto rotate lines every 16s
    const auto = setInterval(() => {
      setLineIdx((prev) => {
        const next = (prev + 1) % cfg.lines.length;
        speakLine(cfg.lines[next], 'talk', 1600);
        return next;
      });
    }, 16000);
    return () => {
      clearInterval(auto);
      if (typeTimerRef.current) clearInterval(typeTimerRef.current);
    };
  }, [page, speakLine, visible]);

  // Blinking loop when idle
  useEffect(() => {
    if (!visible) return;
    const blink = setInterval(() => {
      setMode((m) => {
        if (m !== 'idle') return m;
        setTimeout(() => setMode((cur) => (cur === 'blink' ? 'idle' : cur)), 170);
        return 'blink';
      });
    }, 4200);
    return () => clearInterval(blink);
  }, [visible]);

  // React to explicit hint messages
  useEffect(() => {
    if (visible && protoHintMessage && !minimized) {
      speakLine(protoHintMessage, 'talk', 2200);
    }
  }, [minimized, protoHintMessage, speakLine, visible]);

  // React to rapid heart combo cheers
  useEffect(() => {
    if (!visible || minimized || protoCheerTick === 0) return;
    const now = Date.now();
    setMode('cheer');
    if (now - lastCheerLineRef.current > 2200) {
      lastCheerLineRef.current = now;
      const line = PROTO_CHEER_LINES[Math.floor(Math.random() * PROTO_CHEER_LINES.length)];
      setDisplayedText(line);
      audioEngine.playProtoRobotBlip();
    }
    if (cheerEndRef.current) clearTimeout(cheerEndRef.current);
    cheerEndRef.current = setTimeout(() => {
      setMode('idle');
      setDisplayedText('โห สุดยอดไปเลยครับ! พักนิ้วแป๊บนะ~ 💙✨');
    }, 1500);
  }, [minimized, protoCheerTick, visible]);

  if (!visible) return null;

  const cfg = PROTO_PAGE_SCRIPTS[page] || PROTO_PAGE_SCRIPTS.home;

  const handlePoke = () => {
    audioEngine.playClick();
    const blush = PROTO_BLUSH_LINES[Math.floor(Math.random() * PROTO_BLUSH_LINES.length)];
    speakLine(blush, 'blush', 2400);
  };

  if (minimized) {
    return (
      <button
        type="button"
        id="protoFab"
        onClick={() => {
          audioEngine.playClick();
          setMinimized(false);
        }}
        title="เปิดผู้ช่วย PROTO-AI"
        className="fixed bottom-4 right-4 z-30 w-13 h-13 rounded-full bg-sky-600 hover:bg-sky-500 text-white shadow-lg shadow-sky-900/30 border-2 border-white/80 dark:border-slate-700 flex items-center justify-center transition-transform hover:scale-105 cursor-pointer"
      >
        <Bot className="w-6 h-6" />
        <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 border-2 border-white dark:border-slate-900" />
      </button>
    );
  }

  return (
    <aside
      id="bgtProtoWidget"
      aria-label="PROTO-AI Assistant"
      className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-30 w-[calc(100vw-24px)] max-w-[330px] pointer-events-auto"
    >
      <div className="rounded-2xl border border-sky-500/30 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md shadow-xl shadow-slate-900/15 dark:shadow-black/40 p-3 flex items-end gap-2.5">
        <button
          type="button"
          onClick={handlePoke}
          title="จิ้ม PROTO-AI ดูสิ!"
          className={`shrink-0 rounded-xl p-1 transition-transform active:scale-95 cursor-pointer ${
            mode === 'blush'
              ? 'bg-pink-500/15 ring-2 ring-pink-400/50'
              : mode === 'cheer'
                ? 'bg-amber-500/15 ring-2 ring-amber-400/50'
                : 'bg-sky-500/10 hover:bg-sky-500/20'
          }`}
        >
          <ProtoAvatar mode={mode} onFailed={() => setSvgFallback(true)} />
          {svgFallback && <span className="sr-only">PROTO-AI</span>}
        </button>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-display font-bold text-xs text-sky-600 dark:text-sky-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 shrink-0" />
                PROTO-AI
              </span>
              <span className="text-[10px] text-slate-400 truncate">• {cfg.role}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setMinimized(true);
              }}
              title="ย่อ PROTO-AI"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          </div>
          <p
            id="globalProtoText"
            className="text-[12px] leading-relaxed text-slate-700 dark:text-slate-200 min-h-[38px]"
          >
            {displayedText || cfg.lines[lineIdx % cfg.lines.length]}
          </p>
        </div>
      </div>
    </aside>
  );
}
