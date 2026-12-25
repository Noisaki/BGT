import { useState } from 'react';
import { Sparkles, Volume2, VolumeX, Wand2 } from 'lucide-react';
import { useApp } from '../contexts/AppContext';

export function AudioToolbar() {
  const { soundOn, toggleSound, genkiFx, toggleGenkiFx, loginGateOpen, isHorrorTriggered } = useApp();
  const [expanded, setExpanded] = useState(false);

  if (loginGateOpen || isHorrorTriggered) return null;

  return (
    <div className="fixed bottom-4 left-3 sm:left-5 z-30 flex items-center gap-1.5">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        title="ตั้งค่าเสียง & เอฟเฟกต์"
        className="w-10 h-10 rounded-full border border-slate-200 dark:border-slate-700 bg-white/90 dark:bg-[#0F172A]/90 backdrop-blur-md shadow-md flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-emerald-500/50 transition-colors cursor-pointer"
      >
        {soundOn ? <Volume2 className="w-4 h-4 text-emerald-500" /> : <VolumeX className="w-4 h-4 text-slate-400" />}
      </button>

      {expanded && (
        <div className="flex items-center gap-1 rounded-full border border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md shadow-lg px-2 py-1.5 text-xs font-medium">
          <button
            type="button"
            onClick={toggleSound}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full cursor-pointer transition-colors ${
              soundOn
                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5" />
            <span>SFX {soundOn ? 'ON' : 'OFF'}</span>
          </button>
          <button
            type="button"
            onClick={toggleGenkiFx}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full cursor-pointer transition-colors ${
              genkiFx
                ? 'bg-sky-500/15 text-sky-700 dark:text-sky-300'
                : 'text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            {genkiFx ? <Sparkles className="w-3.5 h-3.5" /> : <Wand2 className="w-3.5 h-3.5" />}
            <span>FX {genkiFx ? 'ON' : 'OFF'}</span>
          </button>
        </div>
      )}
    </div>
  );
}
