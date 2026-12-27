import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  EyeOff,
  Lock,
  Radio,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { audioEngine } from '../lib/audio';
import { CURSED_TITLES, STORAGE_KEYS } from '../lib/constants';
import {
  ARCHIVE_HIDDEN_TAB_TITLES,
  ARCHIVE_SCRIPTS,
  clearReloadBurst,
  getArchiveLogLines,
  getStageMeta,
  readArchiveState,
  resolveHorrorPath,
  sanitizeEchoQuery,
  writeArchiveState,
  type ArchiveHorrorPath,
  type ArchivePersistedState,
  type ArchivePuzzleStep,
  type ArchiveStage,
} from '../lib/horror';
import { getResolvedHorrorImage } from '../lib/horrorMedia';
import { getLocalizedTitleByThai, pickLang } from '../lib/i18n';

const HIJACK_SCRIPT_IDS = ARCHIVE_SCRIPTS.filter((s) => s.hijack).map((s) => s.id);

function formatCorruptClock(stage: ArchiveStage, tick: number): string {
  if (stage <= 1) {
    const d = new Date();
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  if (stage === 2) {
    return tick % 5 === 0 ? '06:06' : '00:00';
  }
  if (stage === 3) {
    const glitches = ['06:06', '06:66', '00:00', '--:--', '03:33'];
    return glitches[tick % glitches.length];
  }
  const severe = ['99:99', '06:66', 'ERR:0', '00:00', '66:66'];
  return severe[tick % severe.length];
}

/**
 * Intense Dual-Path Psychological Horror System (Username 666 / Archive #000)
 * - Path A ('search'): Cold obsidian/cyan surveillance CRT echoing what you searched.
 * - Path B ('reload'): Classic Username 666 crimson VHS rot, breathing tilt, accelerating heartbeat.
 * - Auto-detects optional images/audio from /images/ with zero 404 console errors.
 * - Full th/en/ja i18n, zero character sprites required, zero loud jumpscare screams.
 * - Safe emergency exit always available (`Esc` ×3 or discreet exit link).
 */
export function HorrorSystem() {
  const {
    currentUser,
    siteLang,
    isHorrorTriggered,
    horrorReason,
    curseCount,
    triggerHorrorMode,
    forgiveAndResetHorror,
    finishCurseKingRoute,
    setProtoCorrupted,
    showToast,
  } = useApp();

  const t = (th: string, en: string, ja: string) => pickLang(siteLang, { th, en, ja });

  const [archiveState, setArchiveState] = useState<ArchivePersistedState>(() => readArchiveState());
  const [puzzleOpen, setPuzzleOpen] = useState(false);
  const [puzzleStep, setPuzzleStep] = useState<ArchivePuzzleStep>(1);
  const [codeInput, setCodeInput] = useState('');
  const [codeError, setCodeError] = useState('');
  const [disabledScripts, setDisabledScripts] = useState<string[]>([]);
  const [safeScriptHint, setSafeScriptHint] = useState('');
  const [soundMuted, setSoundMuted] = useState(!audioEngine.soundEnabled);
  const [whisperKind, setWhisperKind] = useState<'none' | 'reopen' | 'account' | 'tab' | 'breach' | 'locked'>('none');
  const [blockedClicks, setBlockedClicks] = useState(0);
  const [lockShaking, setLockShaking] = useState(false);
  const [escCount, setEscCount] = useState(0);
  const [clockTick, setClockTick] = useState(0);
  const [subliminalWord, setSubliminalWord] = useState<string | null>(null);

  const originalTitleRef = useRef<string>(
    typeof document !== 'undefined' ? document.title : 'Ben Translator — BGT'
  );
  const sealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const escTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stage: ArchiveStage = isHorrorTriggered
    ? (Math.min(4, Math.max(1, archiveState.stage || curseCount || 1)) as ArchiveStage)
    : 0;

  const activePath: ArchiveHorrorPath =
    archiveState.path === 'reload' || horrorReason === 'reload_burst' ? 'reload' : 'search';

  const bgImageSrc = useMemo(
    () => getResolvedHorrorImage(activePath === 'reload' ? 'bgReload' : 'bgSearch'),
    [activePath]
  );
  const frameOverlaySrc = useMemo(() => getResolvedHorrorImage('frameGlitch'), []);

  const persistUpdate = (updater: (prev: ArchivePersistedState) => ArchivePersistedState) => {
    setArchiveState((prev) => {
      const next = updater(prev);
      writeArchiveState(next);
      return next;
    });
  };

  // Sync persisted Archive #000 state whenever horror opens or trigger path changes
  useEffect(() => {
    if (!isHorrorTriggered) {
      audioEngine.stopAllHorrorAudio();
      setPuzzleOpen(false);
      setPuzzleStep(1);
      setCodeInput('');
      setCodeError('');
      setDisabledScripts([]);
      setSafeScriptHint('');
      setEscCount(0);
      setWhisperKind('none');
      setBlockedClicks(0);
      setLockShaking(false);
      setSubliminalWord(null);
      return;
    }

    if (puzzleStep === 'sealing' || puzzleStep === 'done') {
      return;
    }

    setSoundMuted(!audioEngine.soundEnabled);

    const latest = readArchiveState();
    const resolvedPath = latest.active ? latest.path : resolveHorrorPath(horrorReason);
    const nextStage = Math.min(4, Math.max(1, latest.stage || curseCount || 1)) as ArchiveStage;
    const synced: ArchivePersistedState = {
      ...latest,
      active: true,
      stage: nextStage,
      path: resolvedPath,
      lastSeenTs: Date.now(),
    };
    writeArchiveState(synced);
    setArchiveState(synced);

    const curUid = currentUser?.id ?? 'guest';
    if (latest.originUid && latest.originUid !== curUid && !latest.accountSwitched) {
      const prevLabel = latest.originName || latest.originUid;
      const curLabel = currentUser?.name || curUid;
      const note = `${prevLabel} → ${curLabel}`;
      persistUpdate((p) => ({
        ...p,
        accountSwitched: true,
        accountSwitchNote: note,
      }));
      setWhisperKind('account');
      audioEngine.playHorrorWhisper();
    } else if (latest.reopenedMidAnomaly) {
      setWhisperKind('reopen');
      audioEngine.playHorrorWhisper();
    } else if (latest.accountSwitched) {
      setWhisperKind('account');
    }
  }, [isHorrorTriggered, horrorReason, curseCount, currentUser?.id, currentUser?.name, puzzleStep]);

  // Progressive body classes for dual-path CSS corruption + audio drone/heartbeat
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const body = document.body;
    body.classList.remove(
      'archive-stage-1',
      'archive-stage-2',
      'archive-stage-3',
      'archive-stage-4',
      'archive-path-search',
      'archive-path-reload',
      'archive-locked'
    );

    if (stage > 0 && puzzleStep !== 'sealing' && puzzleStep !== 'done') {
      body.classList.add(`archive-stage-${stage}`);
      body.classList.add(activePath === 'reload' ? 'archive-path-reload' : 'archive-path-search');
      if (stage >= 2) {
        body.classList.add('archive-locked');
      }
      if (!soundMuted && audioEngine.soundEnabled) {
        audioEngine.startHorrorDrone(stage, activePath);
      } else {
        audioEngine.stopAllHorrorAudio();
      }
      // Subtle ambient corruption activates PROTO-AI glitch state at Stage 2+
      if (stage >= 2) {
        setProtoCorrupted(true);
      }
    } else {
      audioEngine.stopAllHorrorAudio();
    }

    return () => {
      body.classList.remove(
        'archive-stage-1',
        'archive-stage-2',
        'archive-stage-3',
        'archive-stage-4',
        'archive-path-search',
        'archive-path-reload',
        'archive-locked'
      );
    };
  }, [stage, activePath, soundMuted, puzzleStep, setProtoCorrupted]);

  // Clock tick + periodic static ticks + brief 140ms subliminal ghost-text flash (non-strobe!)
  useEffect(() => {
    if (stage === 0 || puzzleStep === 'sealing' || puzzleStep === 'done') return;
    const meta = getStageMeta(activePath, stage);

    const clockTimer = setInterval(() => {
      setClockTick((n) => n + 1);
    }, stage >= 3 ? 1150 : 2500);

    const staticInterval = setInterval(() => {
      if (!soundMuted && Math.random() < 0.36 + stage * 0.12) {
        audioEngine.playHorrorStaticTick(stage);
      }
      if (stage >= 2 && !puzzleOpen && Math.random() < (stage === 2 ? 0.24 : stage === 3 ? 0.42 : 0.62)) {
        const pool = meta.flashWords[siteLang] || meta.flashWords.th;
        const word = pool[Math.floor(Math.random() * pool.length)];
        setSubliminalWord(word);
        if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
        flashTimerRef.current = setTimeout(() => {
          setSubliminalWord(null);
        }, activePath === 'reload' ? 190 : 150);
      }
    }, Math.max(2100, 5200 - stage * 780));

    return () => {
      clearInterval(clockTimer);
      clearInterval(staticInterval);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, [stage, activePath, soundMuted, puzzleOpen, puzzleStep, siteLang]);

  // Tab title flicker + visibility/reopen bypass tracking (fully localized!)
  useEffect(() => {
    if (stage === 0 || typeof document === 'undefined') return;
    const meta = getStageMeta(activePath, stage);
    const titles = meta.tabTitles[siteLang] || meta.tabTitles.th;
    let titleIdx = 0;

    const flickerTimer = setInterval(() => {
      try {
        if (document.hidden) return;
        titleIdx = (titleIdx + 1) % titles.length;
        document.title = titles[titleIdx];
      } catch {
        // ignore
      }
    }, Math.max(1500, 3900 - stage * 520));

    const heartbeatTimer = setInterval(() => {
      const cur = readArchiveState();
      if (cur.active) {
        writeArchiveState({ ...cur, lastSeenTs: Date.now() });
      }
    }, 3000);

    const onVisibilityChange = () => {
      try {
        if (document.hidden) {
          audioEngine.stopAllHorrorAudio();
          const hiddenPool = ARCHIVE_HIDDEN_TAB_TITLES[siteLang] || ARCHIVE_HIDDEN_TAB_TITLES.th;
          document.title = hiddenPool[Math.floor(Math.random() * hiddenPool.length)];
          persistUpdate((p) => ({
            ...p,
            tabSwitches: p.tabSwitches + 1,
            lastSeenTs: Date.now(),
          }));
        } else {
          document.title = titles[0];
          const latest = readArchiveState();
          if (!soundMuted && audioEngine.soundEnabled && puzzleStep !== 'sealing' && puzzleStep !== 'done') {
            audioEngine.startHorrorDrone(stage, activePath);
          }
          if (latest.tabSwitches > 0) {
            setWhisperKind('tab');
            if (!soundMuted && audioEngine.soundEnabled) {
              audioEngine.playHorrorWhisper();
            }
          }
        }
      } catch {
        // ignore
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
      try {
        document.title = originalTitleRef.current;
      } catch {
        // ignore
      }
    };
  }, [stage, activePath, siteLang, soundMuted, puzzleStep]);

  // Safe emergency exit: press Escape 3 times quickly
  const handleSafeExitRef = useRef<() => void>(() => {});
  useEffect(() => {
    if (stage === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setEscCount((prev) => {
        const next = prev + 1;
        if (escTimerRef.current) clearTimeout(escTimerRef.current);
        escTimerRef.current = setTimeout(() => setEscCount(0), 2200);
        if (next >= 3) {
          handleSafeExitRef.current();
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
  }, [stage]);

  useEffect(() => {
    return () => {
      if (sealTimerRef.current) clearTimeout(sealTimerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      audioEngine.stopAllHorrorAudio();
    };
  }, []);

  const logLines = useMemo(
    () =>
      getArchiveLogLines(
        archiveState.puzzleCode,
        archiveState.reloadCount,
        activePath,
        archiveState.lastQuery,
        siteLang
      ),
    [archiveState.puzzleCode, archiveState.reloadCount, activePath, archiveState.lastQuery, siteLang]
  );

  const handleSafeExit = () => {
    if (sealTimerRef.current) clearTimeout(sealTimerRef.current);
    audioEngine.stopAllHorrorAudio();
    persistUpdate((p) => ({
      ...p,
      active: false,
      reopenedMidAnomaly: false,
      lastSeenTs: Date.now(),
    }));
    forgiveAndResetHorror(true);
    showToast(
      t(
        'ปิดโหมดสัญญาณ #000 และกลับสู่หน้าเว็บปกติแล้ว',
        'Archive #000 closed. Back to normal.',
        'アーカイブ #000 を閉じて通常表示に戻りました'
      )
    );
  };
  handleSafeExitRef.current = handleSafeExit;

  const handleDeepenStage = () => {
    const nextStage = Math.min(4, stage + 1) as ArchiveStage;
    audioEngine.playHorrorGlitch();
    persistUpdate((p) => ({
      ...p,
      stage: nextStage,
      reloadCount: p.reloadCount + 1,
      lastSeenTs: Date.now(),
    }));
    triggerHorrorMode(nextStage, activePath === 'reload' ? 'reload_burst' : 'search_666');
    if (nextStage >= 4) {
      setWhisperKind('breach');
    }
  };

  const handleToggleSound = () => {
    const nextMuted = !soundMuted;
    setSoundMuted(nextMuted);
    if (nextMuted) {
      audioEngine.stopAllHorrorAudio();
    } else if (stage > 0 && puzzleStep !== 'sealing' && audioEngine.soundEnabled) {
      audioEngine.startHorrorDrone(stage, activePath);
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
      audioEngine.playHorrorStaticTick(4);
      setCodeError(
        t(
          'รหัสไม่ตรงกับบรรทัด checksum_fault ในบันทึกด้านบน',
          'Code does not match checksum_fault in the log above',
          '上のログの checksum_fault と一致しません'
        )
      );
    }
  };

  const handleToggleScript = (scriptId: string, isHijack: boolean) => {
    if (!isHijack) {
      setSafeScriptHint(
        t(
          `สคริปต์ ${scriptId} เป็นไฟล์ปกติของเว็บ BGT ไม่จำเป็นต้องปิด`,
          `${scriptId} is a normal BGT script and should stay running.`,
          `${scriptId} はBGTの通常スクリプトです。停止は不要です。`
        )
      );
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
    audioEngine.stopAllHorrorAudio();
    if (sealTimerRef.current) clearTimeout(sealTimerRef.current);
    sealTimerRef.current = setTimeout(() => {
      audioEngine.playHorrorRecover();
      setProtoCorrupted(true);
      clearReloadBurst();
      try {
        localStorage.removeItem(STORAGE_KEYS.cursed);
        localStorage.removeItem(STORAGE_KEYS.curseCount);
        localStorage.setItem(STORAGE_KEYS.secretHorrorUnlocked, '1');
        localStorage.setItem(STORAGE_KEYS.curseKingUnlocked, '1');
        localStorage.setItem(STORAGE_KEYS.horrorTier, '5');
      } catch {
        // ignore
      }
      persistUpdate((p) => ({
        ...p,
        active: false,
        stage: 0,
        sealed: true,
        reopenedMidAnomaly: false,
        accountSwitched: false,
        accountSwitchNote: null,
        tabSwitches: 0,
        reloadCount: 0,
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

  const meta = getStageMeta(activePath, stage);
  const isReloadPath = activePath === 'reload';
  const isSiteLocked = stage >= 2 && puzzleStep !== 'sealing' && puzzleStep !== 'done';
  const vignetteOpacity = isReloadPath
    ? Math.min(0.94, 0.38 + stage * 0.145)
    : Math.min(0.9, 0.34 + stage * 0.14);
  const vignetteColor = isReloadPath ? 'rgba(52, 2, 6,' : 'rgba(3, 8, 14,';
  const edgeGhosts = meta.edgeGhosts[siteLang] || meta.edgeGhosts.th;
  const echoQuery = sanitizeEchoQuery(archiveState.lastQuery) || '666';

  const handleBlockedBackgroundClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const nextCount = blockedClicks + 1;
    setBlockedClicks(nextCount);
    setWhisperKind('locked');
    if (!soundMuted && audioEngine.soundEnabled) {
      audioEngine.playHorrorStaticTick(stage);
    }
    setLockShaking(true);
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = setTimeout(() => setLockShaking(false), 260);
    if (stage >= 3 && nextCount % 3 === 0) {
      const pool = meta.flashWords[siteLang] || meta.flashWords.th;
      setSubliminalWord(pool[Math.floor(Math.random() * pool.length)]);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => setSubliminalWord(null), 160);
    }
  };

  const whisperText =
    whisperKind === 'locked'
      ? blockedClicks >= 4
        ? t(
            `พยายามกดหนีไปแล้ว ${blockedClicks} ครั้ง... ทุกปุ่มถูกตัดสัญญาณหมดแล้ว เปิดแฟ้ม #000 หรือแตะ ✕ เพื่อออก`,
            `${blockedClicks} blocked clicks... the site is frozen. Open #000 or tap ✕ to exit.`,
            `${blockedClicks}回遮断…画面は凍結されています。#000 を開くか ✕ で終了`
          )
        : t(
            `แฟ้ม #000 ล็อกหน้าเว็บไว้ชั่วคราว (กดไม่ได้ ${blockedClicks} ครั้ง) — แตะดูแฟ้ม #000 เพื่อแก้ปริศนา หรือ ✕ เพื่อออก`,
            `Archive #000 locked the page (${blockedClicks} blocked) — open #000 to solve or ✕ to exit.`,
            `アーカイブ #000 が画面をロック中です（${blockedClicks}回）— #000 を開くか ✕ で終了`
          )
      : whisperKind === 'reopen'
        ? t(
            'ปิดแท็บไปแล้วเปิดใหม่เหรอ... มันไม่ได้ถูกล้างหรอกนะ',
            'Closed the tab and came back? Nothing was cleared.',
            '閉じてもう一度開いたのか…消えてはいない'
          )
        : whisperKind === 'account'
          ? t(
              `เปลี่ยนบัญชี (${archiveState.accountSwitchNote || 'device'}) แล้ว... แฟ้มนี้ไม่ได้ผูกกับบัญชีนะ`,
              `Switched account (${archiveState.accountSwitchNote || 'device'})... this file is bound to the screen.`,
              `アカウントを切り替えても (${archiveState.accountSwitchNote || 'device'})…この記録は残っている`
            )
          : whisperKind === 'tab'
            ? t(
                `สลับแท็บหนีไปแล้ว ${Math.max(1, archiveState.tabSwitches)} ครั้ง... กลับมาแล้วสินะ`,
                `Switched away ${Math.max(1, archiveState.tabSwitches)} time(s)... you came back.`,
                `タブを ${Math.max(1, archiveState.tabSwitches)} 回切り替えたな…戻ってきたか`
              )
            : whisperKind === 'breach'
              ? t(
                  'ถึงระดับ 4 แล้ว... เปิดแฟ้ม #000 เพื่อปิดผนึกมันด้วยตัวเอง',
                  'Stage 4 reached. Open Archive #000 and seal it yourself.',
                  '段階4到達。アーカイブ #000 を開いて封印しろ'
                )
              : '';

  // Sealing phase: 2 full seconds of complete silence & dark screen
  if (puzzleStep === 'sealing') {
    return (
      <div
        id="archiveSealingSilence"
        className="fixed inset-0 z-[120] bg-black flex items-center justify-center"
        aria-live="polite"
      >
        <span className="font-mono text-[11px] tracking-[0.38em] text-zinc-700">
          SEALING #000...
        </span>
      </div>
    );
  }

  // Done phase: calm recovery & rare cosmetic unlock
  if (puzzleStep === 'done') {
    return (
      <div
        id="archiveSealedDone"
        className="fixed inset-0 z-[110] bg-zinc-950/95 backdrop-blur-sm text-zinc-100 flex items-center justify-center p-3 sm:p-4 pb-[max(12px,env(safe-area-inset-bottom))]"
      >
        <div className="max-w-md w-full max-h-[90dvh] overflow-y-auto bgt-scroll rounded-2xl border border-zinc-700 bg-zinc-900 p-5 sm:p-6 space-y-4 shadow-2xl text-center">
          <div className="w-11 h-11 rounded-full bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="font-mono text-[11px] tracking-[0.22em] text-emerald-400">
            ARCHIVE #000 // SEALED
          </div>
          <h2 className="font-display font-bold text-xl text-white">
            {t(
              'สัญญาณกลับคืนสู่ความเงียบสงบแล้ว',
              'The signal has gone quiet again',
              '信号は静寂へ戻りました'
            )}
          </h2>
          <p className="text-xs text-zinc-300 leading-relaxed">
            {t(
              'คุณปิดผนึกร่างแปลเก่าที่ตกค้างในแคชสำเร็จแล้ว ปลดล็อกฉายาและกรอบตกแต่งหายาก:',
              'You sealed the forgotten draft inside the cache and unlocked rare cosmetic titles & frames:',
              'キャッシュに残った古い草稿を封印し、レアな装飾称号とフレームを解放しました：'
            )}
          </p>
          <div className="space-y-2 text-left">
            <div className="rounded-xl border border-rose-500/40 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-rose-200 archive-rgb-text">
              {getLocalizedTitleByThai(CURSED_TITLES[0], 1, siteLang)}
            </div>
            <div className="rounded-xl border border-zinc-500/50 bg-zinc-950 px-3.5 py-2.5 font-mono text-xs text-zinc-100">
              {getLocalizedTitleByThai(CURSED_TITLES[1], 1, siteLang)}
            </div>
          </div>
          <p className="text-[11px] text-zinc-400">
            {t(
              'ใช้ตกแต่งโปรไฟล์เท่านั้น ไม่มีสิทธิ์แอดมิน และสามารถเปลี่ยนได้ตลอดในหน้าแก้ไขโปรไฟล์',
              'Cosmetic only — grants no admin rights. Switch anytime in Edit Profile.',
              'プロフィール装飾専用です（管理者権限なし）。編集画面からいつでも変更できます。'
            )}
          </p>
          <button
            type="button"
            onClick={handleClaimAndClose}
            className="w-full py-2.5 rounded-xl bg-zinc-100 hover:bg-white text-zinc-950 font-bold text-xs cursor-pointer transition-colors"
          >
            {t(
              'รับรางวัลตกแต่งและกลับหน้าเว็บปกติ',
              'Claim cosmetic rewards & return',
              '装飾を受け取って戻る'
            )}
          </button>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Stage 2–4 interaction lock veil: freezes background header/nav/buttons while dock, PR0T0#000, puzzle & exit remain active */}
      {isSiteLocked && !puzzleOpen && (
        <div
          id="archiveLockVeil"
          onClick={handleBlockedBackgroundClick}
          className={`fixed inset-0 z-[68] cursor-not-allowed ${
            isReloadPath ? 'bg-[#120103]/22' : 'bg-[#02060a]/24'
          }`}
          aria-label={t(
            'หน้าเว็บถูกล็อกชั่วคราวโดยแฟ้ม #000',
            'Website temporarily locked by Archive #000',
            'アーカイブ #000 により画面がロックされています'
          )}
        />
      )}

      {/* Intense dual-path non-blocking VHS / surveillance atmosphere layer */}
      <div
        className={`pointer-events-none fixed inset-0 z-[70] transition-opacity duration-700 overflow-hidden ${
          lockShaking ? 'archive-lock-shake' : ''
        } ${
          isSiteLocked
            ? isReloadPath
              ? 'archive-corrupt-border-red'
              : 'archive-corrupt-border-cold'
            : ''
        }`}
        aria-hidden="true"
      >
        {/* Optional auto-detected custom backdrop image */}
        {bgImageSrc && (
          <img
            src={bgImageSrc}
            alt=""
            className="absolute inset-0 w-full h-full object-cover mix-blend-multiply dark:mix-blend-normal transition-opacity duration-1000"
            style={{ opacity: Math.min(0.72, 0.16 + stage * 0.14) }}
          />
        )}

        {/* Procedural film grain / analog snow */}
        <div
          className={`absolute -inset-6 archive-noise-grain ${stage >= 2 ? 'archive-grain-shift' : ''}`}
          style={{ opacity: isReloadPath ? 0.1 + stage * 0.055 : 0.07 + stage * 0.04 }}
        />

        {/* Subtle dead-pixel / damaged CRT specks at Stage 3–4 */}
        {stage >= 3 && (
          <div
            className="absolute inset-0 archive-dead-pixels"
            style={{ opacity: stage >= 4 ? 0.36 : 0.2 }}
          />
        )}

        {/* CRT scanlines */}
        <div
          className="absolute inset-0 archive-vhs-scanlines"
          style={{ opacity: isReloadPath ? 0.24 + stage * 0.12 : 0.2 + stage * 0.095 }}
        />

        {/* Claustrophobic closing-in radial vignette */}
        <div
          className="absolute inset-0 transition-all duration-1000"
          style={{
            background: `radial-gradient(ellipse at center, transparent ${Math.max(8, 56 - stage * 12)}%, ${vignetteColor} ${vignetteOpacity}) 100%)`,
          }}
        />

        {/* Moving tracking bar (cold cyan/white for Search, heavy crimson/RGB for Reload) */}
        {stage >= 2 && (
          <div
            className={`absolute left-0 right-0 h-20 ${
              isReloadPath ? 'archive-tracking-drift' : 'archive-tracking-drift-cold'
            }`}
          />
        )}

        {/* Horizontal tape-tear strips on Reload path Stage 3+ (double tear on Stage 4) */}
        {isReloadPath && stage >= 3 && (
          <div
            className="absolute left-0 right-0 h-3.5 archive-tear-bar"
            style={{ top: `${22 + (clockTick % 4) * 16}%` }}
          />
        )}
        {isReloadPath && stage >= 4 && (
          <div
            className="absolute left-0 right-0 h-2 archive-tear-bar"
            style={{ top: `${68 - (clockTick % 3) * 14}%`, animationDelay: '1.6s' }}
          />
        )}

        {/* Optional auto-detected glitch frame PNG overlay */}
        {frameOverlaySrc && stage >= 3 && (
          <img
            src={frameOverlaySrc}
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-42 mix-blend-screen"
          />
        )}

        {/* Top-left eerie HUD stamp (clamped safely on mobile so it never hits PR0T0#000 avatar) */}
        <div className="absolute top-[66px] sm:top-20 left-3 sm:left-5 max-w-[calc(100vw-88px)] sm:max-w-[calc(100vw-40px)] px-2.5 py-1 rounded-md bg-black/68 backdrop-blur-xs border border-white/12 font-mono text-[10px] sm:text-[11px] tracking-[0.12em] sm:tracking-[0.18em] flex items-center gap-2 select-none">
          <span
            className={`inline-block w-2 h-2 rounded-full shrink-0 ${
              isReloadPath ? 'bg-red-600' : 'bg-cyan-400'
            } ${stage >= 2 ? 'animate-pulse' : ''}`}
          />
          <span className={`truncate ${isReloadPath ? 'text-red-400/95 archive-rgb-text' : 'text-cyan-200/85'}`}>
            {stage >= 4 && clockTick % 4 === 0
              ? `ERR_CONNECTION // VIEWER: 1 // ${formatCorruptClock(stage, clockTick)}`
              : isReloadPath
                ? `NO_SIGNAL // RELOAD #${Math.max(6, archiveState.reloadCount || 6)} // ${formatCorruptClock(stage, clockTick)}`
                : `REC // QUERY="${echoQuery}" // ${formatCorruptClock(stage, clockTick)}`}
          </span>
        </div>

        {/* Creeping edge ghost text (visible softly on both desktop and mobile!) */}
        {stage >= 2 && (
          <div>
            {edgeGhosts.slice(0, stage).map((txt, idx) => (
              <div
                key={`${txt}-${idx}`}
                className={`absolute font-mono text-[9.5px] sm:text-[11px] tracking-[0.2em] sm:tracking-[0.28em] uppercase select-none max-w-[46vw] truncate ${
                  isReloadPath ? 'text-red-500/45 archive-rgb-text' : 'text-cyan-100/32'
                } ${idx % 2 === 0 ? 'right-3 sm:right-6 text-right' : 'left-3 sm:left-6'} ${idx >= 2 ? 'hidden sm:block' : ''}`}
                style={{
                  top: `${idx < 2 ? 28 + idx * 14 : 24 + idx * 16}%`,
                  transform: isReloadPath ? `rotate(${idx % 2 === 0 ? -1.8 : 1.8}deg)` : undefined,
                }}
              >
                {txt}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Brief 150-190ms subliminal ghost-text flash (dark/low-contrast, NOT a seizure strobe) */}
      {subliminalWord && !puzzleOpen && (
        <div
          className="pointer-events-none fixed inset-0 z-[78] flex items-center justify-center bg-black/38"
          aria-hidden="true"
        >
          <span
            className={`font-mono font-bold text-3xl sm:text-6xl tracking-[0.28em] uppercase select-none archive-rgb-text ${
              isReloadPath ? 'text-red-600/75' : 'text-zinc-200/58'
            }`}
          >
            {subliminalWord}
          </span>
        </div>
      )}

      {/* Corner anomaly dock — visually distinct per path, mobile safe-area friendly */}
      {!puzzleOpen && (
        <div
          id="archiveAnomalyDock"
          className={`fixed bottom-[max(12px,env(safe-area-inset-bottom))] left-3 right-3 sm:bottom-4 sm:left-4 sm:right-auto sm:w-[372px] max-h-[42dvh] flex flex-col z-[85] rounded-2xl border backdrop-blur-md overflow-hidden shadow-2xl ${
            lockShaking ? 'archive-lock-shake' : ''
          } ${
            isReloadPath
              ? 'border-red-800/90 bg-[#0d0204]/95 text-rose-50 shadow-[0_0_52px_rgba(153,27,27,0.62)]'
              : 'border-cyan-900/80 bg-[#05080c]/95 text-slate-100 shadow-[0_0_46px_rgba(8,51,68,0.58)]'
          }`}
        >
          <div
            className={`shrink-0 flex items-center justify-between gap-2 px-3.5 py-1.5 sm:py-2 border-b ${
              isReloadPath ? 'border-red-950 bg-black/75' : 'border-cyan-950 bg-black/75'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              {isReloadPath ? (
                <Radio className="w-3.5 h-3.5 text-red-500 shrink-0" />
              ) : (
                <Terminal className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              )}
              <span
                className={`font-mono text-[10.5px] tracking-[0.14em] truncate archive-rgb-text ${
                  isReloadPath ? 'text-red-400' : 'text-cyan-300'
                }`}
              >
                {meta.code} // {stage}/4
              </span>
              {isSiteLocked && (
                <span className="shrink-0 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-950/90 border border-red-700/70 font-mono text-[9px] font-bold tracking-[0.1em] text-rose-200">
                  <Lock className="w-2.5 h-2.5" />
                  LOCKED
                </span>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleToggleSound}
                aria-label={t(
                  soundMuted ? 'เปิดเสียงบรรยากาศ' : 'ปิดเสียงบรรยากาศ',
                  soundMuted ? 'Unmute ambience' : 'Mute ambience',
                  soundMuted ? '環境音をオン' : '環境音をオフ'
                )}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 active:bg-white/15 cursor-pointer"
              >
                {soundMuted ? <VolumeX className="w-4 h-4 sm:w-3.5 sm:h-3.5" /> : <Volume2 className="w-4 h-4 sm:w-3.5 sm:h-3.5" />}
              </button>
              <button
                type="button"
                onClick={handleSafeExit}
                title={t('ออกฉุกเฉิน (กด Esc 3 ครั้ง)', 'Emergency exit (press Esc 3x)', '緊急脱出 (Escを3回)')}
                aria-label={t('ออกจากโหมดแฟ้ม #000', 'Exit Archive #000', 'アーカイブ #000 を閉じる')}
                className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-red-900/45 active:bg-red-900/60 cursor-pointer"
              >
                <X className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-3 sm:p-3.5 space-y-2.5 overflow-y-auto bgt-scroll flex-1 min-h-0">
            <div className="space-y-1">
              <div className="font-mono text-xs font-semibold text-white archive-rgb-text">
                {meta.label[siteLang]}
              </div>
              <p className="text-[11px] leading-relaxed text-zinc-400">
                {meta.subtitle[siteLang]}
              </p>
            </div>

            {whisperText && (
              <div
                className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[10.5px] font-mono leading-relaxed ${
                  isReloadPath
                    ? 'border-red-900/70 bg-red-950/35 text-rose-200'
                    : 'border-cyan-900/70 bg-cyan-950/25 text-cyan-100'
                }`}
              >
                <EyeOff className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${isReloadPath ? 'text-red-400' : 'text-cyan-400'}`} />
                <span>{whisperText}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-0.5">
              {stage < 4 ? (
                <button
                  type="button"
                  onClick={handleDeepenStage}
                  className={`flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border font-mono text-[11px] font-semibold cursor-pointer transition-colors ${
                    isReloadPath
                      ? 'border-red-800/80 bg-red-950/60 hover:bg-red-900/70 text-rose-100'
                      : 'border-cyan-800/80 bg-cyan-950/45 hover:bg-cyan-900/55 text-cyan-100'
                  }`}
                >
                  <RefreshCw className="w-3 h-3 shrink-0" />
                  <span>
                    {isReloadPath
                      ? t(`โหลดซ้ำอีก (${stage}/4)`, `Reload deeper (${stage}/4)`, `さらに更新 (${stage}/4)`)
                      : t(`อ่านลึกลงไป (${stage}/4)`, `Read deeper (${stage}/4)`, `さらに読む (${stage}/4)`)}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    audioEngine.playHorrorGlitch();
                    setPuzzleOpen(true);
                  }}
                  className="flex-1 min-h-[40px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-rose-500/80 bg-red-900/80 hover:bg-red-800 text-white font-mono text-[11px] font-bold cursor-pointer transition-colors"
                >
                  <Lock className="w-3 h-3 shrink-0" />
                  <span>
                    {t('เปิดแฟ้ม #000 เพื่อปิดผนึก', 'Open Archive #000 to seal', '#000 を開いて封印する')}
                  </span>
                </button>
              )}
              {stage < 4 && (
                <button
                  type="button"
                  onClick={() => setPuzzleOpen(true)}
                  className="min-h-[40px] px-3 py-2 rounded-lg border border-zinc-700 bg-zinc-900 hover:bg-zinc-800 text-zinc-200 font-mono text-[11px] cursor-pointer transition-colors"
                >
                  {t('ดูแฟ้ม #000', 'Open #000', '#000 を見る')}
                </button>
              )}
            </div>

            <div className="text-[10px] font-mono text-zinc-500 flex items-center justify-between gap-2">
              <span className="truncate">
                <span className="sm:hidden">
                  {t('แตะ ✕ ด้านบนเพื่อออก', 'Tap ✕ above to exit', '上の ✕ で終了')}
                </span>
                <span className="hidden sm:inline">
                  {escCount > 0
                    ? t(`กด Esc อีก ${3 - escCount} ครั้งเพื่อออก`, `Press Esc ${3 - escCount} more time(s)`, `あと ${3 - escCount} 回 Esc で終了`)
                    : t('กด Esc 3 ครั้งเพื่อออกปลอดภัย', 'Press Esc 3x to exit safely', 'Esc 3回で安全に終了')}
                </span>
              </span>
              <span className="shrink-0">
                {isReloadPath
                  ? `F5: ${Math.max(6, archiveState.reloadCount || 6)}`
                  : `VIEWER: 1`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 3-Step Archive #000 Puzzle Modal (fully localized th/en/ja) */}
      {puzzleOpen && (
        <div
          id="archivePuzzleModal"
          className="fixed inset-0 z-[105] bg-black/84 backdrop-blur-xs flex items-end sm:items-center justify-center p-2 sm:p-4 pb-[max(8px,env(safe-area-inset-bottom))] sm:pb-4"
        >
          <div
            className={`max-w-lg w-full max-h-[90dvh] flex flex-col rounded-2xl border text-zinc-100 shadow-2xl overflow-hidden ${
              isReloadPath
                ? 'border-red-900/90 bg-[#0b0405] shadow-[0_0_64px_rgba(153,27,27,0.55)]'
                : 'border-cyan-900/80 bg-[#06090d] shadow-[0_0_64px_rgba(8,51,68,0.5)]'
            }`}
          >
            <div className="shrink-0 px-4 sm:px-5 py-3 border-b border-zinc-800/80 bg-black/80 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <AlertTriangle className={`w-4 h-4 shrink-0 ${isReloadPath ? 'text-red-500' : 'text-cyan-400'}`} />
                <div className="min-w-0">
                  <div className="font-mono text-xs font-bold tracking-[0.12em] sm:tracking-[0.14em] text-zinc-100 truncate archive-rgb-text">
                    {isReloadPath ? 'TAPE_666 // NO_SIGNAL.LOG' : 'ARCHIVE #000 // DRAFT_666.LOG'}
                  </div>
                  <div className="font-mono text-[10px] text-zinc-500 truncate">
                    {t(
                      `ขั้นตอนที่ ${puzzleStep} / 3 — ร่างแปลเก่าที่ยังไม่ถูกปิดผนึก`,
                      `Step ${puzzleStep} / 3 — Unsealed legacy draft`,
                      `ステップ ${puzzleStep} / 3 — 未封印の古い草稿`
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPuzzleOpen(false)}
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
                aria-label={t('ซ่อนหน้าต่าง', 'Minimize', '閉じる')}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto bgt-scroll flex-1 min-h-0">
              <div className="grid grid-cols-3 gap-1.5 font-mono text-[10px]">
                {[
                  { n: 1, label: t('1. อ่านรหัส', '1. Code', '1. コード') },
                  { n: 2, label: t('2. ตัดสคริปต์', '2. Scripts', '2. 停止') },
                  { n: 3, label: t('3. ปิดผนึก', '3. Seal', '3. 封印') },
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

              {puzzleStep === 1 && (
                <form onSubmit={handleSubmitCode} className="space-y-3.5">
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {t(
                      'แฟ้มนี้คือร่างแปลเกมฉบับแรกของ BGT ที่ถูกทิ้งไว้ก่อนย้ายขึ้นเว็บจริง ลองอ่านบันทึกแล้วพิมพ์รหัส 4 หลักที่รั่วอยู่ในบรรทัด checksum_fault',
                      'This is BGT’s first abandoned translation draft. Find and enter the 4-digit code leaked in the checksum_fault line below.',
                      'これは移行前に残された最初の翻訳草稿です。下の checksum_fault に漏れている4桁のコードを入力してください。'
                    )}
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
                      placeholder={t('กรอกรหัส 4 หลัก...', '4-digit code...', '4桁のコード...')}
                      className="flex-1 min-w-0 min-h-[44px] px-3 py-2.5 rounded-xl border border-zinc-700 bg-zinc-950 font-mono text-base sm:text-sm tracking-[0.28em] text-center text-white focus:outline-none focus:border-red-500"
                    />
                    <button
                      type="submit"
                      className="min-h-[44px] px-4 py-2.5 rounded-xl bg-red-900 hover:bg-red-800 text-white font-mono text-xs font-bold cursor-pointer transition-colors shrink-0"
                    >
                      {t('ยืนยันรหัส', 'Verify', '確認')}
                    </button>
                  </div>
                  {codeError && (
                    <div className="font-mono text-[11px] text-rose-400">{codeError}</div>
                  )}
                </form>
              )}

              {puzzleStep === 2 && (
                <div className="space-y-3.5">
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {t(
                      'พบรหัสถูกต้องแล้ว ตอนนี้ปิดเฉพาะสคริปต์แทรกแซงทั้ง 3 ตัวที่ทำให้หน้าเว็บบิดเบี้ยว (ปล่อยไฟล์ปกติของเว็บ BGT ทำงานต่อ)',
                      'Code accepted. Disable only the 3 hijacking scripts distorting the site (leave normal BGT scripts running).',
                      'コード確認済み。サイトを歪ませている割り込みスクリプト3つだけを停止してください。'
                    )}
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
                              {script.desc[siteLang]}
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
                      {t(
                        `ตัดแล้ว ${disabledScripts.length} / ${HIJACK_SCRIPT_IDS.length}`,
                        `Stopped ${disabledScripts.length} / ${HIJACK_SCRIPT_IDS.length}`,
                        `停止済み ${disabledScripts.length} / ${HIJACK_SCRIPT_IDS.length}`
                      )}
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
                      {t('ดำเนินการต่อ', 'Continue', '次へ')}
                    </button>
                  </div>
                </div>
              )}

              {puzzleStep === 3 && (
                <div className="space-y-4 text-center py-2">
                  <div className="font-mono text-xs text-rose-300 tracking-[0.14em]">
                    {t(
                      'สคริปต์แทรกแซงถูกตัดครบทั้ง 3 ตัวแล้ว',
                      'All 3 hijacking scripts are offline',
                      '3つの割り込みスクリプトをすべて停止しました'
                    )}
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {t(
                      'เมื่อกดยืนยัน หน้าจอจะเงียบสนิท 2 วินาทีเพื่อปิดผนึกแฟ้ม #000 กลับเข้าสู่แคชถาวร ไม่มีเสียงดังตกใจใดๆ',
                      'Confirm to silence the screen for 2 seconds and permanently seal Archive #000. No loud scare.',
                      '確定すると2秒間だけ完全な静寂になり、アーカイブ #000 が封印されます。大きな音は鳴りません。'
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={handleSealArchive}
                    className="w-full py-3 rounded-xl bg-rose-900 hover:bg-rose-800 border border-rose-500/60 text-white font-mono text-xs font-bold tracking-[0.12em] cursor-pointer transition-colors"
                  >
                    {t('ปิดผนึกแฟ้ม #000', 'Seal Archive #000', 'アーカイブ #000 を封印')}
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-zinc-900 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-zinc-500">
                <span>
                  {t('ไม่มีข้อมูลบัญชีใดถูกแก้ไขหรือลบ', 'No account data is modified or deleted', 'アカウントデータは変更・削除されません')}
                </span>
                <button
                  type="button"
                  onClick={handleSafeExit}
                  className="min-h-[32px] inline-flex items-center text-zinc-300 hover:text-white underline underline-offset-2 cursor-pointer"
                >
                  {t('ออกจากโหมดนี้ทันที', 'Exit now', '今すぐ終了')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
