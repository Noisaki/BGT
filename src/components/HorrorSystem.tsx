import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  EyeOff,
  Lock,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { audioEngine } from '../lib/audio';
import { CURSED_TITLES } from '../lib/constants';
import {
  ARCHIVE_HIDDEN_TAB_TITLES,
  ARCHIVE_SCRIPTS,
  ARCHIVE_STAGE_META,
  getArchiveLogLines,
  readArchiveState,
  writeArchiveState,
  type ArchivePersistedState,
  type ArchivePuzzleStep,
  type ArchiveStage,
} from '../lib/horror';

const HIJACK_SCRIPT_IDS = ARCHIVE_SCRIPTS.filter((s) => s.hijack).map((s) => s.id);

/**
 * Username 666 / Archive #000 Psychological Horror System
 * - Zero character sprites, zero loud jumpscares.
 * - Progressive site corruption (Stage 1 → 4) with analog scanlines, RGB drift & tab-title flicker.
 * - Non-destructive bypass detection (reopen after close, account switch, tab switch).
 * - Always provides a safe exit (`Esc` ×3 or discreet exit control).
 * - Solvable 3-step Archive #000 puzzle ending in 2s calm silence & cosmetic reward unlock.
 */
export function HorrorSystem() {
  const {
    currentUser,
    isHorrorTriggered,
    curseCount,
    triggerHorrorMode,
    forgiveAndResetHorror,
    finishCurseKingRoute,
    setProtoCorrupted,
    showToast,
  } = useApp();

  const [archiveState, setArchiveState] = useState<ArchivePersistedState>(() => readArchiveState());
  const [puzzleOpen, setPuzzleOpen] = useState(false);
  const [puzzleStep, setPuzzleStep] = useState<ArchivePuzzleStep>(1);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [disabledScripts, setDisabledScripts] = useState<string[]>([]);
  const [safeScriptHint, setSafeScriptHint] = useState('');
  const [soundMuted, setSoundMuted] = useState(!audioEngine.soundEnabled);
  const [whisperLine, setWhisperLine] = useState('');
  const [escCount, setEscCount] = useState(0);

  const originalTitleRef = useRef<string>(typeof document !== 'undefined' ? document.title : 'Ben Translator — BGT');
  const sealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const escTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stage: ArchiveStage = isHorrorTriggered
    ? (Math.min(4, Math.max(1, archiveState.stage || curseCount || 1)) as ArchiveStage)
    : 0;

  const persistUpdate = (updater: (prev: ArchivePersistedState) => ArchivePersistedState) => {
    setArchiveState((prev) => {
      const next = updater(prev);
      writeArchiveState(next);
      return next;
    });
  };

  // Sync persisted Archive #000 state whenever horror opens
  useEffect(() => {
    if (!isHorrorTriggered) {
      audioEngine.stopHorrorDrone(0.4);
      setPuzzleOpen(false);
      setPuzzleStep(1);
      setCodeInput('');
      setCodeError('');
      setDisabledScripts([]);
      setSafeScriptHint('');
      setEscCount(0);
      return;
    }

    const latest = readArchiveState();
    const nextStage = Math.min(4, Math.max(1, latest.stage || curseCount || 1)) as ArchiveStage;
    const synced: ArchivePersistedState = {
      ...latest,
      active: true,
      stage: nextStage,
      lastSeenTs: Date.now(),
    };
    writeArchiveState(synced);
    setArchiveState(synced);

    // Check account switch while anomaly is active
    const curUid = currentUser?.id ?? 'guest';
    if (latest.originUid && latest.originUid !== curUid && !latest.accountSwitched) {
      const prevLabel = latest.originName || (latest.originUid === 'guest' ? 'ผู้เยี่ยมชม' : 'บัญชีเดิม');
      const curLabel = currentUser?.name || (curUid === 'guest' ? 'ผู้เยี่ยมชม' : 'บัญชีใหม่');
      const note = `เปลี่ยนบัญชีจาก "${prevLabel}" → "${curLabel}" บนเครื่องเดิมแล้ว... แฟ้มนี้ไม่ได้ผูกกับบัญชีนะ`;
      persistUpdate((p) => ({
        ...p,
        accountSwitched: true,
        accountSwitchNote: note,
      }));
      setWhisperLine(note);
      audioEngine.playHorrorGlitch();
    } else if (latest.reopenedMidAnomaly) {
      setWhisperLine('ปิดแท็บไปแล้วเปิดใหม่เหรอ... ยังอยู่ที่เดิมนั่นแหละ');
    } else if (latest.accountSwitchNote) {
      setWhisperLine(latest.accountSwitchNote);
    }
  }, [isHorrorTriggered, curseCount, currentUser?.id, currentUser?.name]);

  // Progressive body class corruption & gentle analog audio drone
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const body = document.body;
    body.classList.remove('archive-stage-1', 'archive-stage-2', 'archive-stage-3', 'archive-stage-4');

    if (stage > 0 && puzzleStep !== 'sealing') {
      body.classList.add(`archive-stage-${stage}`);
      if (!soundMuted) {
        audioEngine.startHorrorDrone(stage);
      } else {
        audioEngine.stopHorrorDrone(0.35);
      }
    } else {
      audioEngine.stopHorrorDrone(0.25);
    }

    return () => {
      body.classList.remove('archive-stage-1', 'archive-stage-2', 'archive-stage-3', 'archive-stage-4');
    };
  }, [stage, soundMuted, puzzleStep]);

  // Subtle periodic static tick while corrupted (never loud, never jumpscare)
  useEffect(() => {
    if (stage === 0 || soundMuted || puzzleStep === 'sealing') return;
    const interval = setInterval(() => {
      if (Math.random() < 0.35 + stage * 0.1) {
        audioEngine.playHorrorStaticTick(stage);
      }
    }, Math.max(2600, 6200 - stage * 850));
    return () => clearInterval(interval);
  }, [stage, soundMuted, puzzleStep]);

  // Live document.title flicker + tab-switch / focus detection + heartbeat for close/reopen detection
  useEffect(() => {
    if (stage === 0 || typeof document === 'undefined') return;
    const meta = ARCHIVE_STAGE_META[stage];
    let titleIdx = 0;

    const flickerTimer = setInterval(() => {
      if (document.hidden) return;
      titleIdx = (titleIdx + 1) % meta.tabTitles.length;
      document.title = meta.tabTitles[titleIdx];
    }, Math.max(1800, 4200 - stage * 520));

    const heartbeatTimer = setInterval(() => {
      const cur = readArchiveState();
      if (cur.active) {
        writeArchiveState({ ...cur, lastSeenTs: Date.now() });
      }
    }, 3000);

    const onVisibilityChange = () => {
      if (document.hidden) {
        const hiddenTitle =
          ARCHIVE_HIDDEN_TAB_TITLES[Math.floor(Math.random() * ARCHIVE_HIDDEN_TAB_TITLES.length)];
        document.title = hiddenTitle;
        persistUpdate((p) => ({
          ...p,
          tabSwitches: p.tabSwitches + 1,
          lastSeenTs: Date.now(),
        }));
      } else {
        document.title = meta.tabTitles[0];
        const latest = readArchiveState();
        if (latest.tabSwitches > 0) {
          setWhisperLine(`สลับแท็บหนีไปแล้ว ${latest.tabSwitches} ครั้ง... กลับมาแล้วสินะ`);
          audioEngine.playHorrorStaticTick(Math.min(4, stage + 1));
        }
      }
    };

    const onBeforeUnload = () => {
      const cur = readArchiveState();
      if (cur.active) {
        writeArchiveState({ ...cur, lastSeenTs: Date.now() });
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('beforeunload', onBeforeUnload);

    return () => {
      clearInterval(flickerTimer);
      clearInterval(heartbeatTimer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('beforeunload', onBeforeUnload);
      document.title = originalTitleRef.current;
    };
  }, [stage]);

  // Safe emergency exit: press Escape 3 times quickly
  useEffect(() => {
    if (stage === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setEscCount((prev) => {
        const next = prev + 1;
        if (escTimerRef.current) clearTimeout(escTimerRef.current);
        escTimerRef.current = setTimeout(() => setEscCount(0), 2200);
        if (next >= 3) {
          handleSafeExit();
          return 0;
        }
        return next;
      });
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (escTimerRef.current) clearTimeout(escTimerRef.current);
    };
  });

  useEffect(() => {
    return () => {
      if (sealTimerRef.current) clearTimeout(sealTimerRef.current);
      audioEngine.stopHorrorDrone(0.2);
    };
  }, []);

  const logLines = useMemo(
    () => getArchiveLogLines(archiveState.puzzleCode, archiveState.reloadCount),
    [archiveState.puzzleCode, archiveState.reloadCount]
  );

  const handleSafeExit = () => {
    if (sealTimerRef.current) clearTimeout(sealTimerRef.current);
    audioEngine.stopHorrorDrone(0.25);
    persistUpdate((p) => ({
      ...p,
      active: false,
      reopenedMidAnomaly: false,
      lastSeenTs: Date.now(),
    }));
    forgiveAndResetHorror(true);
    showToast('ปิดโหมดสัญญาณ #000 และกลับสู่หน้าเว็บปกติแล้ว');
  };

  const handleDeepenStage = () => {
    const nextStage = Math.min(4, stage + 1) as ArchiveStage;
    audioEngine.playHorrorGlitch();
    persistUpdate((p) => ({
      ...p,
      stage: nextStage,
      reloadCount: p.reloadCount + 1,
      lastSeenTs: Date.now(),
    }));
    triggerHorrorMode(nextStage, 'admin');
    if (nextStage >= 4) {
      setWhisperLine('ครบระดับ 4 แล้ว... เปิดแฟ้ม #000 เพื่อปิดผนึกมันได้เลย');
    }
  };

  const handleToggleSound = () => {
    const nextMuted = !soundMuted;
    setSoundMuted(nextMuted);
    if (nextMuted) {
      audioEngine.stopHorrorDrone(0.25);
    } else if (stage > 0 && puzzleStep !== 'sealing') {
      audioEngine.startHorrorDrone(stage);
    }
  };

  const handleSubmitCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeInput.trim();
    if (cleaned === archiveState.puzzleCode) {
      setCodeError('');
      audioEngine.playHorrorGlitch();
      setPuzzleStep(2);
    } else {
      audioEngine.playHorrorStaticTick(3);
      setCodeError('รหัสไม่ตรงกับบรรทัด checksum_fault ในบันทึกด้านบน');
    }
  };

  const handleToggleScript = (scriptId: string, isHijack: boolean) => {
    if (!isHijack) {
      setSafeScriptHint(`สคริปต์ ${scriptId} เป็นไฟล์ปกติของเว็บ BGT ไม่จำเป็นต้องปิด`);
      audioEngine.playHorrorStaticTick(1);
      return;
    }
    setSafeScriptHint('');
    audioEngine.playHorrorGlitch();
    setDisabledScripts((prev) =>
      prev.includes(scriptId) ? prev.filter((id) => id !== scriptId) : [...prev, scriptId]
    );
  };

  const allHijacksDisabled = HIJACK_SCRIPT_IDS.every((id) => disabledScripts.includes(id));

  const handleSealArchive = () => {
    setPuzzleStep('sealing');
    audioEngine.stopHorrorDrone(0.12);
    if (sealTimerRef.current) clearTimeout(sealTimerRef.current);
    // Exactly 2 seconds of silence & calm darkness before resolution
    sealTimerRef.current = setTimeout(() => {
      audioEngine.playHorrorRecover();
      setProtoCorrupted(true);
      persistUpdate((p) => ({
        ...p,
        active: false,
        sealed: true,
        reopenedMidAnomaly: false,
        accountSwitched: false,
        accountSwitchNote: null,
        tabSwitches: 0,
        lastSeenTs: Date.now(),
      }));
      setPuzzleStep('done');
    }, 2000);
  };

  const handleClaimAndClose = () => {
    finishCurseKingRoute();
    setPuzzleOpen(false);
    setPuzzleStep(1);
  };

  if (stage === 0) return null;

  const meta = ARCHIVE_STAGE_META[stage];
  const vignetteOpacity = stage === 1 ? 0.28 : stage === 2 ? 0.44 : stage === 3 ? 0.62 : 0.78;

  // Sealing phase: 2 full seconds of silent darkness
  if (puzzleStep === 'sealing') {
    return (
      <div
        id="archiveSealingSilence"
        className="fixed inset-0 z-[120] bg-black transition-opacity duration-500 flex items-center justify-center"
        aria-live="polite"
      >
        <span className="font-mono text-[11px] tracking-[0.35em] text-zinc-700">
          SEALING #000...
        </span>
      </div>
    );
  }

  // Done phase: calm recovery & cosmetic reward unlock
  if (puzzleStep === 'done') {
    return (
      <div
        id="archiveSealedDone"
        className="fixed inset-0 z-[110] bg-zinc-950/95 backdrop-blur-sm text-zinc-100 flex items-center justify-center p-4"
      >
        <div className="max-w-md w-full rounded-2xl border border-zinc-700 bg-zinc-900 p-6 space-y-4 shadow-2xl text-center">
          <div className="w-11 h-11 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="font-mono text-[11px] tracking-[0.22em] text-emerald-400">
            ARCHIVE #000 // SEALED
          </div>
          <h2 className="font-display font-bold text-xl text-white">
            สัญญาณกลับคืนสู่ความเงียบสงบแล้ว
          </h2>
          <p className="text-xs text-zinc-300 leading-relaxed">
            คุณปิดผนึกร่างแปลเก่าที่ตกค้างในแคชสำเร็จแล้ว ปลดล็อกฉายาและกรอบตกแต่งหายาก:
          </p>
          <div className="space-y-2 text-left">
            <div className="rounded-xl border border-rose-500/40 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-rose-200 archive-rgb-text">
              {CURSED_TITLES[0]}
            </div>
            <div className="rounded-xl border border-zinc-500/50 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-zinc-100">
              {CURSED_TITLES[1]}
            </div>
          </div>
          <p className="text-[11px] text-zinc-400">
            ใช้ตกแต่งโปรไฟล์เท่านั้น ไม่มีสิทธิ์แอดมิน และสามารถเปลี่ยนได้ตลอดในหน้าแก้ไขโปรไฟล์
          </p>
          <button
            type="button"
            onClick={handleClaimAndClose}
            className="w-full py-2.5 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 font-bold text-xs cursor-pointer transition-colors"
          >
            รับรางวัลตกแต่งและกลับหน้าเว็บปกติ
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Progressive non-blocking atmospheric VHS overlay */}
      <div
        className="pointer-events-none fixed inset-0 z-[70] transition-opacity duration-700"
        aria-hidden="true"
      >
        <div
          className="absolute inset-0 archive-vhs-scanlines"
          style={{ opacity: 0.14 + stage * 0.08 }}
        />
        <div
          className="absolute inset-0"
          style={{
            background: `radial-gradient(ellipse at center, transparent ${Math.max(22, 68 - stage * 11)}%, rgba(28, 3, 6, ${vignetteOpacity}) 100%)`,
          }}
        />
        {stage >= 2 && (
          <div className="absolute left-0 right-0 h-14 archive-tracking-drift" />
        )}
      </div>

      {/* Subtle corner anomaly dock (lets user keep feeling the site corrupt OR open puzzle / safe exit) */}
      {!puzzleOpen && (
        <div
          id="archiveAnomalyDock"
          className="fixed bottom-4 left-4 right-4 sm:left-4 sm:right-auto sm:w-[360px] z-[85] rounded-2xl border border-red-900/80 bg-[#090405]/95 text-zinc-100 shadow-[0_0_40px_rgba(127,29,29,0.45)] backdrop-blur-sm overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 px-3.5 py-2 border-b border-red-950/90 bg-black/70">
            <div className="flex items-center gap-2 min-w-0">
              <Terminal className="w-3.5 h-3.5 text-red-500 shrink-0" />
              <span className="font-mono text-[10.5px] tracking-[0.14em] text-red-400 truncate archive-rgb-text">
                {meta.code} // ระดับ {stage}/4
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggleSound}
                aria-label={soundMuted ? 'เปิดเสียงบรรยากาศ' : 'ปิดเสียงบรรยากาศ'}
                className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                {soundMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleSafeExit}
                title="ออกฉุกเฉิน (หรือกด Esc 3 ครั้ง)"
                aria-label="ออกจากโหมดแฟ้ม #000"
                className="p-1 rounded-md text-zinc-400 hover:text-white hover:bg-red-900/40 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-3.5 space-y-2.5">
            <div className="space-y-1">
              <div className="font-mono text-xs font-semibold text-rose-100 archive-rgb-text">
                {meta.label}
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-400">
                {meta.subtitle}
              </p>
            </div>

            {/* Bypass detection whisper note */}
            {whisperLine && (
              <div className="flex items-start gap-2 rounded-lg border border-red-900/60 bg-red-950/30 px-2.5 py-2 text-[10.5px] text-rose-200/90 font-mono leading-relaxed">
                <EyeOff className="w-3.5 h-3.5 text-red-400 shrink-0 mt-0.5" />
                <span>{whisperLine}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-0.5">
              {stage < 4 ? (
                <button
                  type="button"
                  onClick={handleDeepenStage}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-red-800/80 bg-red-950/50 hover:bg-red-900/60 text-rose-100 font-mono text-[11px] font-semibold cursor-pointer transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>โหลดซ้ำอีกครั้ง ({stage}/4)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playHorrorGlitch();
                    setPuzzleOpen(true);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-rose-500/80 bg-red-900/75 hover:bg-red-800/80 text-white font-mono text-[11px] font-bold cursor-pointer transition-colors"
                >
                  <Lock className="w-3 h-3" />
                  <span>เปิดแฟ้ม #000 เพื่อปิดผนึก</span>
                </button>
              )}
              {stage < 4 && (
                <button
                  type="button"
                  onClick={() => setPuzzleOpen(true)}
                  className="px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 font-mono text-[11px] cursor-pointer transition-colors"
                >
                  ดูแฟ้ม #000
                </button>
              )}
            </div>

            <div className="text-[10px] font-mono text-zinc-500 flex items-center justify-between">
              <span>{escCount > 0 ? `กด Esc อีก ${3 - escCount} ครั้งเพื่อออก` : 'กด Esc 3 ครั้งเพื่อออกปลอดภัย'}</span>
              <span>โหลด: {Math.max(1, archiveState.reloadCount)}</span>
            </div>
          </div>
        </div>
      )}

      {/* 3-Step Archive #000 Puzzle Modal */}
      {puzzleOpen && (
        <div
          id="archivePuzzleModal"
          className="fixed inset-0 z-[105] bg-black/82 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
        >
          <div className="max-w-lg w-full rounded-2xl border border-red-900/85 bg-[#090506] text-zinc-100 shadow-[0_0_60px_rgba(127,29,29,0.5)] overflow-hidden">
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-red-950 bg-black/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
                <div className="min-w-0">
                  <div className="font-mono text-xs font-bold tracking-[0.14em] text-rose-200 archive-rgb-text">
                    ARCHIVE #000 // DRAFT_666.LOG
                  </div>
                  <div className="font-mono text-[10px] text-zinc-500">
                    ขั้นตอนที่ {puzzleStep} / 3 — ร่างแปลเก่าที่ยังไม่ถูกปิดผนึก
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPuzzleOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label="ซ่อนหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Step progress strip */}
              <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                {[
                  { n: 1, label: '1. อ่านรหัส' },
                  { n: 2, label: '2. ตัดสคริปต์' },
                  { n: 3, label: '3. ปิดผนึก' },
                ].map((s) => {
                  const active = puzzleStep === s.n;
                  const done = typeof puzzleStep === 'number' && puzzleStep > s.n;
                  return (
                    <div
                      key={s.n}
                      className={`px-2 py-1.5 rounded-md border text-center ${
                        active
                          ? 'border-red-600 bg-red-950/60 text-rose-100 font-bold'
                          : done
                            ? 'border-emerald-800 bg-emerald-950/40 text-emerald-300'
                            : 'border-zinc-800 bg-zinc-950 text-zinc-500'
                      }`}
                    >
                      {s.label}
                    </div>
                  );
                })}
              </div>

              {/* STEP 1: Find 4-digit anomaly code from corrupted draft log */}
              {puzzleStep === 1 && (
                <form onSubmit={handleSubmitCode} className="space-y-3.5">
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    แฟ้มนี้คือร่างแปลเกมฉบับแรกของ BGT ที่ถูกทิ้งไว้ก่อนย้ายขึ้นเว็บจริง
                    ลองอ่านบันทึกแล้วพิมพ์ <strong>รหัส 4 หลัก</strong> ที่รั่วอยู่ในบรรทัด <code className="text-red-300">checksum_fault</code>
                  </p>
                  <div className="rounded-xl border border-zinc-800 bg-black p-3.5 font-mono text-[11px] leading-relaxed space-y-1.5 overflow-x-auto">
                    {logLines.map((line, i) => {
                      const isCodeLine = line.includes('checksum_fault');
                      return (
                        <div
                          key={i}
                          className={
                            isCodeLine
                              ? 'text-rose-300 bg-red-950/40 border-l-2 border-red-500 pl-2 py-0.5'
                              : 'text-zinc-400'
                          }
                        >
                          {line}
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={codeInput}
                      onChange={(e) => {
                        setCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4));
                        if (codeError) setCodeError('');
                      }}
                      placeholder="กรอกรหัส 4 หลัก..."
                      className="flex-1 px-3 py-2.5 rounded-xl border border-zinc-700 bg-zinc-950 font-mono text-sm tracking-[0.28em] text-center text-white focus:outline-none focus:border-red-500"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2.5 rounded-xl bg-red-900 hover:bg-red-800 text-white font-mono text-xs font-bold cursor-pointer transition-colors"
                    >
                      ยืนยันรหัส
                    </button>
                  </div>
                  {codeError && (
                    <div className="font-mono text-[11px] text-rose-400">{codeError}</div>
                  )}
                </form>
              )}

              {/* STEP 2: Disable the 3 hijacking scripts */}
              {puzzleStep === 2 && (
                <div className="space-y-3.5">
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    พบรหัสถูกต้องแล้ว ตอนนี้ปิดเฉพาะ <strong>สคริปต์แทรกแซงทั้ง 3 ตัว</strong> ที่ทำให้หน้าเว็บบิดเบี้ยว
                    (ปล่อยไฟล์ปกติของเว็บ BGT ทำงานต่อ)
                  </p>
                  <div className="space-y-2">
                    {ARCHIVE_SCRIPTS.map((script) => {
                      const disabled = disabledScripts.includes(script.id);
                      return (
                        <button
                          key={script.id}
                          type="button"
                          onClick={() => handleToggleScript(script.id, script.hijack)}
                          className={`w-full text-left px-3.5 py-2.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                            disabled
                              ? 'border-emerald-700/70 bg-emerald-950/35 text-emerald-200'
                              : script.hijack
                                ? 'border-red-900/70 bg-zinc-950 hover:bg-red-950/35 text-zinc-100'
                                : 'border-zinc-800 bg-zinc-950/70 hover:bg-zinc-900 text-zinc-300'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-xs font-semibold truncate">
                              {script.label}
                            </div>
                            <div className="text-[11px] text-zinc-400 leading-snug mt-0.5">
                              {script.desc}
                            </div>
                          </div>
                          <span
                            className={`shrink-0 px-2 py-0.5 rounded font-mono text-[10px] font-bold ${
                              disabled
                                ? 'bg-emerald-900/70 text-emerald-300'
                                : 'bg-zinc-800 text-zinc-300'
                            }`}
                          >
                            {disabled ? 'CLOSED' : 'ACTIVE'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {safeScriptHint && (
                    <div className="font-mono text-[11px] text-amber-300/90">{safeScriptHint}</div>
                  )}
                  <div className="flex items-center justify-between pt-1">
                    <span className="font-mono text-[11px] text-zinc-400">
                      ตัดแล้ว {disabledScripts.length} / {HIJACK_SCRIPT_IDS.length}
                    </span>
                    <button
                      type="button"
                      disabled={!allHijacksDisabled}
                      onClick={() => setPuzzleStep(3)}
                      className={`px-4 py-2 rounded-xl font-mono text-xs font-bold transition-colors ${
                        allHijacksDisabled
                          ? 'bg-red-800 hover:bg-red-700 text-white cursor-pointer'
                          : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      }`}
                    >
                      ดำเนินการต่อ
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 3: Confirm Seal */}
              {puzzleStep === 3 && (
                <div className="space-y-4 text-center py-2">
                  <div className="font-mono text-xs text-rose-300 tracking-[0.14em]">
                    สคริปต์แทรกแซงถูกตัดครบทั้ง 3 ตัวแล้ว
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    เมื่อกดยืนยัน หน้าจอจะเงียบสนิทชั่วครู่เพื่อปิดผนึกแฟ้ม <strong className="font-mono">#000</strong> กลับเข้าสู่แคชถาวร
                    ไม่มีเสียงดังตกใจใดๆ
                  </p>
                  <button
                    type="button"
                    onClick={handleSealArchive}
                    className="w-full py-3 rounded-xl bg-rose-900 hover:bg-rose-800 border border-rose-500/60 text-white font-mono text-xs font-bold tracking-[0.12em] cursor-pointer transition-colors"
                  >
                    ปิดผนึกแฟ้ม #000
                  </button>
                </div>
              )}

              {/* Safe discreet exit footer */}
              <div className="pt-2 border-t border-zinc-900 flex items-center justify-between font-mono text-[10px] text-zinc-500">
                <span>ไม่มีข้อมูลบัญชีใดถูกแก้ไขหรือลบ</span>
                <button
                  type="button"
                  onClick={handleSafeExit}
                  className="text-zinc-400 hover:text-white underline underline-offset-2 cursor-pointer"
                >
                  ออกจากโหมดนี้ทันที
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
