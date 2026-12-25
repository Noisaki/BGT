import { useState } from 'react';
import {
  Minus,
  Music,
  Pause,
  Play,
  Plus,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import { useApp } from '../contexts/AppContext';
import { MUSIC_TRACKS } from '../lib/musicConfig';

export function AudioToolbar() {
  const {
    soundOn,
    toggleSound,
    genkiFx,
    toggleGenkiFx,
    bgmEnabled,
    bgmTrackId,
    bgmVolume,
    bgmStatus,
    toggleBgm,
    selectBgmTrack,
    setBgmVolume,
    xmasThemeEnabled,
    toggleXmasTheme,
    loginGateOpen,
    isHorrorTriggered,
    page,
  } = useApp();
  const [expanded, setExpanded] = useState(false);

  if (loginGateOpen || isHorrorTriggered) return null;

  const visibleTracks = MUSIC_TRACKS.filter((t) => t.visibleInPicker);
  const volPct = Math.round(bgmVolume * 100);

  return (
    <div className="fixed bottom-4 left-3 sm:left-5 z-30 flex flex-col items-start gap-2">
      {expanded && (
        <div className="w-[290px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md shadow-2xl p-3.5 text-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-emerald-500" />
              <span>เพลงประกอบ & ปรับเสียง</span>
            </span>
            <button
              type="button"
              onClick={() => setExpanded(false)}
              aria-label="ปิดแถบเพลง"
              className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Play/Pause + Volume % + -/+ */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={toggleBgm}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold cursor-pointer transition-colors shrink-0 ${
                  bgmEnabled
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100'
                }`}
              >
                {bgmEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{bgmEnabled ? 'หยุดเพลง' : 'เปิดเพลง'}</span>
              </button>
              <span className="font-num font-bold text-emerald-600 dark:text-emerald-400">
                เสียง {volPct}%
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setBgmVolume(Math.max(0, +(bgmVolume - 0.1).toFixed(2)))}
                aria-label="ลดเสียง"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={bgmVolume}
                aria-label="ระดับเสียงเพลง"
                onChange={(e) => setBgmVolume(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <button
                type="button"
                onClick={() => setBgmVolume(Math.min(1, +(bgmVolume + 0.1).toFixed(2)))}
                aria-label="เพิ่มเสียง"
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Track List (driven by single src/lib/musicConfig.ts) */}
          <div className="space-y-1 max-h-36 overflow-y-auto bgt-scroll pr-0.5">
            {visibleTracks.map((t) => {
              const active = bgmTrackId === t.id && bgmEnabled;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => selectBgmTrack(t.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'border-emerald-500/50 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300'
                      : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/80 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <div className="font-semibold truncate">{t.title}</div>
                  <div className="text-[10px] text-slate-400 truncate">{t.subtitle}</div>
                </button>
              );
            })}
          </div>

          {/* Quick Toggles */}
          <div className="grid grid-cols-3 gap-1.5 pt-2 border-t border-slate-200/70 dark:border-slate-800">
            <button
              type="button"
              onClick={toggleSound}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-semibold cursor-pointer ${
                soundOn
                  ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}
            >
              {soundOn ? <Volume2 className="w-3.5 h-3.5 mb-0.5" /> : <VolumeX className="w-3.5 h-3.5 mb-0.5" />}
              <span>SFX</span>
            </button>
            <button
              type="button"
              onClick={toggleGenkiFx}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-semibold cursor-pointer ${
                genkiFx
                  ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}
            >
              {genkiFx ? <Sparkles className="w-3.5 h-3.5 mb-0.5" /> : <Wand2 className="w-3.5 h-3.5 mb-0.5" />}
              <span>FX</span>
            </button>
            <button
              type="button"
              onClick={toggleXmasTheme}
              className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-semibold cursor-pointer ${
                xmasThemeEnabled
                  ? 'bg-sky-500/20 text-sky-600 dark:text-sky-300'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
              }`}
            >
              <Snowflake className="w-3.5 h-3.5 mb-0.5" />
              <span>หิมะ</span>
            </button>
          </div>

          {/* Honest audio status if file isn't present in this preview or blocked by browser */}
          {bgmEnabled && page === 'gacha' && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-2 text-[10.5px] leading-relaxed text-emerald-700 dark:text-emerald-200">
              พักเพลงพื้นหลังเว็บอัตโนมัติขณะอยู่หน้ามินิเกม (จะกลับมาเล่นต่อเมื่อออกจากหน้านี้ครับ)
            </div>
          )}
          {bgmEnabled && page !== 'gacha' && bgmStatus === 'missing' && (
            <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-2 text-[10.5px] leading-relaxed text-amber-700 dark:text-amber-200">
              ยังไม่พบไฟล์เสียงนี้ในหน้าทดสอบปัจจุบัน — บนเว็บจริงที่มีไฟล์ในโฟลเดอร์ <span className="font-mono">images/</span> เพลงจะเล่นอัตโนมัติ (ไม่มีเสียงสังเคราะห์ซ้อนครับ)
            </div>
          )}
          {bgmEnabled && page !== 'gacha' && bgmStatus === 'blocked' && (
            <div className="rounded-xl border border-sky-500/35 bg-sky-500/10 p-2 text-[10.5px] leading-relaxed text-sky-700 dark:text-sky-200">
              เบราว์เซอร์รอบนี้บล็อกการเล่นอัตโนมัติ — กดปุ่มหยุดแล้วกดเปิดเพลงอีกครั้งได้เลยครับ
            </div>
          )}

          {/* Concise Thai Guide */}
          <div className="rounded-xl bg-slate-100 dark:bg-slate-800/70 p-2 text-[10.5px] leading-relaxed text-slate-600 dark:text-slate-300">
            <strong>ใช้เพลงจริงของคุณเท่านั้น:</strong> เพลงหลักคริสต์มาสชี้ไปที่{' '}
            <span className="font-mono">images/bgm1.mp3</span> หากจะเพิ่มเพลงใหม่ในอนาคต วางไฟล์{' '}
            <span className="font-mono">.mp3</span> ใน <span className="font-mono">images/</span> แล้วเพิ่มรายการใน{' '}
            <span className="font-mono">src/lib/musicConfig.ts</span>
          </div>
        </div>
      )}

      {/* Prominent labeled Music Pill */}
      <button
        type="button"
        id="musicToolbarBtn"
        onClick={() => setExpanded((v) => !v)}
        aria-label="เปิดตั้งค่าเพลงและเสียง"
        title="ตั้งค่าเพลงคริสต์มาส เสียง & เอฟเฟกต์"
        className={`h-10 px-3.5 rounded-full border backdrop-blur-md shadow-lg flex items-center gap-2 text-xs font-semibold transition-all cursor-pointer ${
          bgmEnabled
            ? 'border-emerald-400/80 bg-emerald-600 hover:bg-emerald-500 text-white'
            : 'border-slate-300 dark:border-slate-600 bg-white/95 dark:bg-[#0F172A]/95 text-slate-800 dark:text-slate-100 hover:border-emerald-500/60'
        }`}
      >
        {bgmEnabled ? (
          <Music className="w-4 h-4 animate-pulse shrink-0" />
        ) : soundOn ? (
          <Volume2 className="w-4 h-4 text-emerald-500 shrink-0" />
        ) : (
          <VolumeX className="w-4 h-4 text-slate-400 shrink-0" />
        )}
        <span>{bgmEnabled ? `เพลง ${volPct}%` : 'เปิดเพลง'}</span>
      </button>
    </div>
  );
}
