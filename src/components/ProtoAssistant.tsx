import { useCallback, useEffect, useRef, useState } from 'react';
import { Minus, RotateCcw, Sparkles, TriangleAlert } from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { audioEngine } from '../lib/audio';
import {
  PROTO_CORRUPTED_LINES,
  PROTO_CORRUPTED_LINES_BY_LANG,
  PROTO_HORROR_STAGE_LINES_BY_LANG,
} from '../lib/characterConfig';
import {
  PROTO_BLUSH_LINES,
  PROTO_CHEER_LINES,
  PROTO_PAGE_SCRIPTS,
} from '../lib/constants';
import {
  getProtoBlushLines,
  getProtoCheerLines,
  getProtoScriptLocalized,
  pickLang,
} from '../lib/i18n';
import { TalkingSprite, type SpriteMood } from './TalkingSprite';

export function ProtoAssistant() {
  const {
    page,
    loginGateOpen,
    isHorrorTriggered,
    curseCount,
    curseKingStageOpen,
    protoCheerTick,
    protoHintMessage,
    protoCorrupted,
    resetProtoCorruption,
    siteLang,
  } = useApp();

  const t = (th: string, en: string, ja: string) => pickLang(siteLang, { th, en, ja });

  const activeHorrorStage: (1 | 2 | 3 | 4) | null = isHorrorTriggered
    ? (Math.min(4, Math.max(1, curseCount || 1)) as 1 | 2 | 3 | 4)
    : null;
  const horrorStage = activeHorrorStage ?? 0;
  const effectiveCorrupted = protoCorrupted || horrorStage >= 2;
  const isUneasy = horrorStage === 1 && !effectiveCorrupted;

  const [minimized, setMinimized] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 640 : false
  );
  const [mood, setMood] = useState<SpriteMood>('idle');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [displayedText, setDisplayedText] = useState('');
  const [lineIdx, setLineIdx] = useState(0);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth < 640) setMinimized(true);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Auto-minimize PROTO-AI on Quiz page so it never obscures choices, power-ups, or start bar
  useEffect(() => {
    if (page === 'gacha' && !isHorrorTriggered) setMinimized(true);
  }, [page, isHorrorTriggered]);

  // On desktop, auto-expand when entering Stage 2+ so players immediately see PROTO-AI corrupting
  useEffect(() => {
    if (isHorrorTriggered && horrorStage >= 2 && typeof window !== 'undefined' && window.innerWidth >= 640) {
      setMinimized(false);
    }
  }, [isHorrorTriggered, horrorStage]);

  const typeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stateTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const blinkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const cheerEndRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCheerLineRef = useRef(0);
  const minimizedRef = useRef(minimized);

  const clearAllTimers = useCallback(() => {
    if (typeTimerRef.current) {
      clearInterval(typeTimerRef.current);
      typeTimerRef.current = null;
    }
    if (stateTimerRef.current) {
      clearTimeout(stateTimerRef.current);
      stateTimerRef.current = null;
    }
    if (blinkTimerRef.current) {
      clearTimeout(blinkTimerRef.current);
      blinkTimerRef.current = null;
    }
    if (cheerEndRef.current) {
      clearTimeout(cheerEndRef.current);
      cheerEndRef.current = null;
    }
  }, []);

  useEffect(() => () => clearAllTimers(), [clearAllTimers]);

  useEffect(() => {
    minimizedRef.current = minimized;
    if (minimized) {
      clearAllTimers();
      setIsSpeaking(false);
      setMood('idle');
    }
  }, [clearAllTimers, minimized]);

  const speakLine = useCallback(
    (text: string, nextMood: SpriteMood = 'idle', holdMs = 1800) => {
      if (typeTimerRef.current) clearInterval(typeTimerRef.current);
      if (stateTimerRef.current) clearTimeout(stateTimerRef.current);

      if (minimizedRef.current) {
        setDisplayedText(text);
        setIsSpeaking(false);
        setMood('idle');
        return;
      }

      setMood(nextMood);
      setIsSpeaking(true);
      setDisplayedText('');
      let idx = 0;
      typeTimerRef.current = setInterval(() => {
        if (minimizedRef.current) {
          if (typeTimerRef.current) clearInterval(typeTimerRef.current);
          typeTimerRef.current = null;
          setIsSpeaking(false);
          setMood('idle');
          return;
        }
        idx += 1;
        setDisplayedText(text.slice(0, idx));
        if (idx % 3 === 0 && !minimizedRef.current) {
          if (effectiveCorrupted) audioEngine.playCurseVoiceBlip();
          else audioEngine.playProtoRobotBlip();
        }
        if (idx >= text.length) {
          if (typeTimerRef.current) clearInterval(typeTimerRef.current);
          setIsSpeaking(false);
          stateTimerRef.current = setTimeout(() => {
            setMood('idle');
          }, holdMs);
        }
      }, effectiveCorrupted ? 46 : 26);
    },
    [effectiveCorrupted]
  );

  // Stay visible during horror mode so players witness PROTO-AI corrupting into PR0T0#000!
  const visible = !loginGateOpen && !curseKingStageOpen;

  // Speak page guide, stage-aware horror reactions, OR post-seal corrupted eerie lines
  useEffect(() => {
    if (!visible || minimized) return;

    if (activeHorrorStage) {
      const stagePool =
        PROTO_HORROR_STAGE_LINES_BY_LANG[siteLang]?.[activeHorrorStage] ||
        PROTO_HORROR_STAGE_LINES_BY_LANG.th[activeHorrorStage];
      speakLine(stagePool[0], 'idle', 2600);
      const auto = setInterval(() => {
        const next = stagePool[Math.floor(Math.random() * stagePool.length)];
        speakLine(next, 'idle', 2400);
      }, Math.max(5500, 9500 - activeHorrorStage * 900));
      return () => {
        clearInterval(auto);
        if (typeTimerRef.current) clearInterval(typeTimerRef.current);
      };
    }

    if (protoCorrupted) {
      const corruptLines = PROTO_CORRUPTED_LINES_BY_LANG[siteLang] || PROTO_CORRUPTED_LINES;
      speakLine(corruptLines[0], 'idle', 2400);
      const auto = setInterval(() => {
        const next = corruptLines[Math.floor(Math.random() * corruptLines.length)];
        speakLine(next, 'idle', 2200);
      }, 9000);
      return () => {
        clearInterval(auto);
        if (typeTimerRef.current) clearInterval(typeTimerRef.current);
      };
    }

    const baseCfg = PROTO_PAGE_SCRIPTS[page] || PROTO_PAGE_SCRIPTS.home;
    const cfg = getProtoScriptLocalized(page, baseCfg, siteLang);
    setLineIdx(0);
    speakLine(cfg.lines[0], 'idle', 1800);
    const auto = setInterval(() => {
      setLineIdx((prev) => {
        const next = (prev + 1) % cfg.lines.length;
        speakLine(cfg.lines[next], 'idle', 1600);
        return next;
      });
    }, 16000);
    return () => {
      clearInterval(auto);
      if (typeTimerRef.current) clearInterval(typeTimerRef.current);
    };
  }, [page, activeHorrorStage, horrorStage, protoCorrupted, siteLang, speakLine, visible, minimized]);

  // Blinking loop when idle & not speaking
  useEffect(() => {
    if (!visible || effectiveCorrupted || minimized) return;
    const blink = setInterval(() => {
      if (isSpeaking || minimizedRef.current) return;
      setMood((m) => {
        if (m !== 'idle') return m;
        if (blinkTimerRef.current) clearTimeout(blinkTimerRef.current);
        blinkTimerRef.current = setTimeout(() => {
          setMood((cur) => (cur === 'blink' ? 'idle' : cur));
        }, 160);
        return 'blink';
      });
    }, 4600);
    return () => {
      clearInterval(blink);
      if (blinkTimerRef.current) {
        clearTimeout(blinkTimerRef.current);
        blinkTimerRef.current = null;
      }
    };
  }, [isSpeaking, effectiveCorrupted, visible, minimized]);

  // React to explicit hint messages
  useEffect(() => {
    if (visible && protoHintMessage && !minimized && !effectiveCorrupted && horrorStage === 0) {
      speakLine(protoHintMessage, 'idle', 2200);
    }
  }, [effectiveCorrupted, horrorStage, minimized, protoHintMessage, speakLine, visible]);

  // React to rapid heart combo cheers
  useEffect(() => {
    if (!visible || minimized || protoCheerTick === 0 || effectiveCorrupted || horrorStage > 0) return;
    const now = Date.now();
    if (typeTimerRef.current) {
      clearInterval(typeTimerRef.current);
      typeTimerRef.current = null;
    }
    if (stateTimerRef.current) {
      clearTimeout(stateTimerRef.current);
      stateTimerRef.current = null;
    }
    if (blinkTimerRef.current) {
      clearTimeout(blinkTimerRef.current);
      blinkTimerRef.current = null;
    }
    setMood('cheer');
    setIsSpeaking(true);
    if (now - lastCheerLineRef.current > 2200) {
      lastCheerLineRef.current = now;
      const localizedCheers = getProtoCheerLines(siteLang);
      const lines = localizedCheers.length > 0 ? localizedCheers : PROTO_CHEER_LINES;
      const line = lines[Math.floor(Math.random() * lines.length)];
      setDisplayedText(line);
      if (!minimizedRef.current) audioEngine.playProtoRobotBlip();
    }
    if (cheerEndRef.current) clearTimeout(cheerEndRef.current);
    cheerEndRef.current = setTimeout(() => {
      setMood('idle');
      setIsSpeaking(false);
      setDisplayedText(
        pickLang(siteLang, {
          th: 'โห สุดยอดไปเลยครับ! พักนิ้วแป๊บนะ~ 💙✨',
          en: 'Whoa, amazing combo! Rest your fingers for a sec~ 💙✨',
          ja: 'わあ、すごいコンボだね！少し指を休めてね〜💙✨',
        })
      );
    }, 1500);
  }, [effectiveCorrupted, horrorStage, minimized, protoCheerTick, siteLang, visible]);

  if (!visible) return null;

  const cfg = getProtoScriptLocalized(page, PROTO_PAGE_SCRIPTS[page] || PROTO_PAGE_SCRIPTS.home, siteLang);

  const handlePoke = () => {
    if (activeHorrorStage) {
      audioEngine.playCurseVoiceBlip();
      const stagePool =
        PROTO_HORROR_STAGE_LINES_BY_LANG[siteLang]?.[activeHorrorStage] ||
        PROTO_HORROR_STAGE_LINES_BY_LANG.th[activeHorrorStage];
      const next = stagePool[Math.floor(Math.random() * stagePool.length)];
      speakLine(next, 'idle', 2400);
      return;
    }
    if (protoCorrupted) {
      audioEngine.playCurseVoiceBlip();
      const pool = PROTO_CORRUPTED_LINES_BY_LANG[siteLang] || PROTO_CORRUPTED_LINES;
      const next = pool[Math.floor(Math.random() * pool.length)];
      speakLine(next, 'idle', 2200);
      return;
    }
    audioEngine.playClick();
    const localizedBlush = getProtoBlushLines(siteLang);
    const blushLines = localizedBlush.length > 0 ? localizedBlush : PROTO_BLUSH_LINES;
    const blush = blushLines[Math.floor(Math.random() * blushLines.length)];
    speakLine(blush, 'blush', 2400);
  };

  // During horror mode: float above the lock veil (z-[86]) and avoid overlapping the bottom mobile dock
  const fabPosClass = isHorrorTriggered
    ? 'top-[62px] right-3 sm:top-auto sm:bottom-5 sm:right-5 z-[86]'
    : 'bottom-4 right-4 z-30';

  const widgetPosClass = isHorrorTriggered
    ? 'top-[62px] right-3 left-3 sm:top-auto sm:left-auto sm:bottom-5 sm:right-5 z-[86] sm:w-[372px] max-w-[390px] ml-auto'
    : 'bottom-3 right-3 sm:bottom-5 sm:right-5 z-30 w-[calc(100vw-24px)] max-w-[390px]';

  if (minimized) {
    return (
      <button
        type="button"
        id="protoFab"
        onClick={() => {
          if (effectiveCorrupted) audioEngine.playCurseVoiceBlip();
          else audioEngine.playClick();
          setMinimized(false);
        }}
        title={
          effectiveCorrupted
            ? t('PR0T0#000 ถูกรบกวน...', 'PR0T0#000 is corrupted...', 'PR0T0#000 が干渉中...')
            : t('เปิดผู้ช่วย PROTO-AI', 'Open PROTO-AI assistant', 'PROTO-AIアシスタントを開く')
        }
        className={`fixed ${fabPosClass} w-14 h-14 sm:w-16 sm:h-16 rounded-full shadow-xl border-2 items-center justify-center transition-transform hover:scale-105 cursor-pointer p-1 ${
          page === 'gacha' && !isHorrorTriggered ? 'hidden sm:flex' : 'flex'
        } ${
          effectiveCorrupted
            ? 'bg-[#1a0408] border-rose-500 shadow-rose-900/70 proto-glitch'
            : isUneasy
              ? 'bg-slate-900/95 border-cyan-400/70 shadow-cyan-950/60'
              : 'bg-sky-600/95 hover:bg-sky-500 border-white/85 dark:border-sky-300/60 shadow-sky-900/40'
        }`}
      >
        <TalkingSprite
          character="proto"
          speaking={false}
          corrupted={effectiveCorrupted}
          className={`w-11 h-11 sm:w-13 sm:h-13 ${effectiveCorrupted ? 'proto-corrupt-filter' : ''}`}
        />
        <span
          className={`absolute -top-1 -right-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${
            effectiveCorrupted
              ? 'bg-red-700 text-white border-rose-300 font-mono'
              : isUneasy
                ? 'bg-cyan-700 text-white border-cyan-200 font-mono'
                : 'bg-emerald-500 text-white border-white dark:border-slate-900'
          }`}
        >
          {effectiveCorrupted ? 'ERR' : isUneasy ? '?!' : 'AI'}
        </span>
      </button>
    );
  }

  return (
    <aside
      id="bgtProtoWidget"
      aria-label="PROTO-AI Assistant"
      className={`fixed ${widgetPosClass} pointer-events-auto proto-panel-enter ${
        page === 'gacha' && !isHorrorTriggered ? 'hidden sm:block' : 'block'
      }`}
    >
      <div
        className={`rounded-2xl sm:rounded-3xl border backdrop-blur-md shadow-2xl p-3 sm:p-3.5 flex items-end gap-2.5 sm:gap-3 transition-colors ${
          effectiveCorrupted
            ? 'border-rose-600/85 bg-[#120206]/95 shadow-rose-950/80 proto-glitch'
            : isUneasy
              ? 'border-cyan-700/70 bg-[#071018]/95 text-slate-100 shadow-cyan-950/60'
              : 'border-sky-500/35 bg-white/95 dark:bg-[#0F172A]/95 shadow-slate-900/20 dark:shadow-black/50'
        }`}
      >
        <button
          type="button"
          onClick={handlePoke}
          title={
            effectiveCorrupted
              ? t('PROTO-AI กำลังถูกรบกวน...', 'PROTO-AI is experiencing interference...', 'PROTO-AIが干渉を受けています...')
              : t('จิ้ม PROTO-AI ดูสิ!', 'Poke PROTO-AI!', 'PROTO-AIをつついてみて！')
          }
          className={`shrink-0 rounded-2xl p-1.5 transition-transform active:scale-95 cursor-pointer ${
            effectiveCorrupted
              ? 'bg-rose-950/85 ring-2 ring-rose-500/65'
              : isUneasy
                ? 'bg-cyan-950/70 ring-1 ring-cyan-500/50'
                : mood === 'blush'
                  ? 'bg-pink-500/15 ring-2 ring-pink-400/50'
                  : mood === 'cheer'
                    ? 'bg-amber-500/15 ring-2 ring-amber-400/50 animate-proto-cheer'
                    : 'bg-sky-500/10 hover:bg-sky-500/20'
          }`}
        >
          <TalkingSprite
            character="proto"
            speaking={isSpeaking}
            mood={mood}
            corrupted={effectiveCorrupted}
            className={`w-18 h-18 sm:w-24 sm:h-24 ${effectiveCorrupted ? 'proto-corrupt-filter' : isUneasy ? 'saturate-50 brightness-90' : ''}`}
          />
        </button>

        <div className="flex-1 min-w-0 pb-0.5">
          <div className="flex items-center justify-between gap-2 mb-1">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`font-display font-bold text-xs flex items-center gap-1 ${
                  effectiveCorrupted
                    ? 'text-rose-400 font-mono archive-rgb-text'
                    : isUneasy
                      ? 'text-cyan-300 font-mono'
                      : 'text-sky-600 dark:text-sky-400'
                }`}
              >
                {effectiveCorrupted ? (
                  <TriangleAlert className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5 shrink-0" />
                )}
                {effectiveCorrupted ? 'PR0T0#000' : 'PROTO-AI'}
              </span>
              <span
                className={`text-[10px] truncate ${
                  effectiveCorrupted
                    ? 'text-rose-300/75 font-mono'
                    : isUneasy
                      ? 'text-cyan-200/65 font-mono'
                      : 'text-slate-400'
                }`}
              >
                • {effectiveCorrupted ? (horrorStage >= 4 ? 'OVERRIDE' : 'SIGNAL_ERR') : isUneasy ? 'WARN?' : cfg.role}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                audioEngine.playClick();
                setMinimized(true);
              }}
              title={t('ย่อ PROTO-AI', 'Minimize PROTO-AI', 'PROTO-AIを最小化')}
              className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          </div>
          <p
            id="globalProtoText"
            className={`text-[12px] sm:text-[12.5px] leading-relaxed h-[56px] sm:h-[60px] overflow-y-auto bgt-scroll pr-0.5 ${
              effectiveCorrupted
                ? 'font-mono text-rose-200 tracking-wide'
                : isUneasy
                  ? 'text-cyan-100/90'
                  : 'text-slate-700 dark:text-slate-200'
            }`}
          >
            {displayedText ||
              (activeHorrorStage
                ? PROTO_HORROR_STAGE_LINES_BY_LANG[siteLang]?.[activeHorrorStage]?.[0] ||
                  PROTO_HORROR_STAGE_LINES_BY_LANG.th[activeHorrorStage][0]
                : protoCorrupted
                  ? PROTO_CORRUPTED_LINES_BY_LANG[siteLang]?.[0] || PROTO_CORRUPTED_LINES[0]
                  : cfg.lines[lineIdx % cfg.lines.length])}
          </p>

          {effectiveCorrupted && (
            isHorrorTriggered ? (
              <div className="mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-rose-800/70 bg-black/60 text-rose-300/85 font-mono text-[10px]">
                <TriangleAlert className="w-3 h-3 shrink-0" />
                <span>
                  {t('LOCKED — ปิดผนึก #000 ก่อน', 'LOCKED — seal #000 first', 'LOCKED — 先に #000 を封印')}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={resetProtoCorruption}
                className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-700 hover:bg-rose-600 text-white text-[11px] font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t('ฟื้นฟู PROTO-AI', 'Restore PROTO-AI', 'PROTO-AIを復元')}</span>
              </button>
            )
          )}
        </div>
      </div>
    </aside>
  );
}
