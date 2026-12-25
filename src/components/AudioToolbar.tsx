import { useState } from 'react';
import { Music, Pause, Play, Snowflake, Sparkles, Volume2, VolumeX, Wand2, X } from 'lucide-react';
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
    toggleBgm,
    selectBgmTrack,
    setBgmVolume,
    xmasThemeEnabled,
    toggleXmasTheme,
    loginGateOpen,
    isHorrorTriggered,
  } = useApp();
  const [expanded, setExpanded] = useState(false);

  if (loginGateOpen || isHorrorTriggered) return null;

  const visibleTracks = MUSIC_TRACKS.filter((t) => t.visibleInPicker);

  return (
    <div className="fixed bottom-4 left-3 sm:left-5 z-30 flex flex-col items-start gap-2">
      {expanded && (
        <div className="w-[260px] max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md shadow-2xl p-3 text-xs space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-display font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
              <Music className="w-3.5 h-3.5 text-emerald-500" />
              <span>เพลงประกอบ & เอฟเฟกต์</span>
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

          {/* Play/Pause + Volume */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleBgm}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-semibold cursor-pointer transition-colors shrink-0 ${
                bgmEnabled
                  ? 'bg-emerald-600 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {bgmEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{bgmEnabled ? 'ปิดเพลง' : 'เปิดเพลง'}</span>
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
        </div>
      )}

      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-label="เปิดตั้งค่าเพลงและเสียง"
        title="ตั้งค่าเพลงคริสต์มาส เสียง & เอฟเฟกต์"
        className={`w-10 h-10 rounded-full border backdrop-blur-md shadow-md flex items-center justify-center transition-colors cursor-pointer ${
          bgmEnabled
            ? 'border-emerald-500/70 bg-emerald-600 text-white'
            : 'border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-[#0F172A]/90 text-slate-700 dark:text-slate-200 hover:border-emerald-500/50'
        }`}
      >
        {bgmEnabled ? (
          <Music className="w-4 h-4 animate-pulse" />
        ) : soundOn ? (
          <Volume2 className="w-4 h-4 text-emerald-500" />
        ) : (
          <VolumeX className="w-4 h-4 text-slate-400" />
        )}
      </button>
    </div>
  );
}
